import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/v1/problem';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import {
  isValidTrackingValue,
  sanitizeTrackingValue,
  validateDestinationUrl,
  type LinkRecordTracking,
} from '@/lib/url/validateAndTrack';
import { formatShortUrl, validateCustomBackHalf } from '@/lib/short-url';
import { APP_URL } from '@/lib/config';
import { emitWebhookEventAsync } from '@/lib/webhooks/dispatch';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
import {
  buildQrImageUrls,
  parseQrStyleInput,
  serializeQrStyle,
  validateQrStyleForTier,
} from '@/lib/qr/apiStyle';

export const dynamic = 'force-dynamic';

function sanitizeOgImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > 500_000) return undefined;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {}
  return undefined;
}

function normalizeOgInput(raw: unknown): LinkRecordTracking['og'] | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 120) : '';
  const description = typeof obj.description === 'string' ? obj.description.trim().slice(0, 280) : '';
  const image = sanitizeOgImageUrl(obj.image);
  if (!title && !description && !image) return undefined;
  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    ...(image ? { image } : {}),
  };
}

function normalizeTrackingInput(raw: unknown): LinkRecordTracking | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as {
    params?: Record<string, unknown>;
    conflictPolicy?: unknown;
    og?: unknown;
  };
  const paramsObj = obj.params && typeof obj.params === 'object' ? obj.params : {};
  const keys = ['source', 'medium', 'campaign', 'term', 'content'] as const;
  const cleanParams: Record<string, string> = {};
  for (const key of keys) {
    const val = sanitizeTrackingValue(typeof paramsObj[key] === 'string' ? paramsObj[key] : undefined);
    if (val && isValidTrackingValue(val)) {
      cleanParams[key] = val;
    }
  }
  const og = normalizeOgInput(obj.og);
  if (Object.keys(cleanParams).length === 0 && !og) return null;
  return {
    params: cleanParams,
    conflictPolicy: obj.conflictPolicy === 'overwrite' ? 'overwrite' : 'keep_existing',
    ...(og ? { og } : {}),
  };
}

function serializeLink(l: {
  id: string;
  label: string | null;
  type: string;
  published: boolean;
  shortCode: string;
  destinationUrl: string;
  tracking?: unknown;
  qrStyle?: unknown;
  notes?: string | null;
  tags?: string[] | null;
  scanCount: number;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}) {
  const shortUrl = formatShortUrl({ code: l.shortCode }, { domain: APP_URL });
  const qrUrls = buildQrImageUrls({
    origin: APP_URL,
    linkId: l.id,
    shortCode: l.shortCode,
    version: l.version,
  });
  return {
    id: l.id,
    title: l.label,
    kind: l.type === 'landing-page' ? 'page' : 'qr_code',
    status: l.published ? 'active' : 'paused',
    code: l.shortCode,
    short_url: shortUrl,
    destination: l.destinationUrl,
    qr: {
      payload: shortUrl,
      ...qrUrls,
      style: serializeQrStyle(l.qrStyle),
    },
    tracking: normalizeTrackingInput(l.tracking),
    notes: l.notes ?? null,
    tags: Array.isArray(l.tags) ? l.tags : [],
    scan_count: l.scanCount,
    version: l.version,
    created_at: l.createdAt.toISOString(),
    updated_at: l.updatedAt.toISOString(),
  };
}

export const GET = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/links/[id] GET',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const auth = await resolveV1Auth(req, 'links:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const { id } = await params;
  const link = await prisma.qrLink.findFirst({
    where: {
      id,
      userId: auth.actor.workspaceOwnerId,
      environment: auth.actor.environment,
      isArchived: false,
    },
  });
  if (!link) {
    return problemResponse({
      code: 'not_found',
      title: 'Link not found',
      status: 404,
      detail: `Link "${id}" does not exist in this ${auth.actor.environment} workspace.`,
    });
  }

  return NextResponse.json(
    {
      data: serializeLink(link),
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    },
    { headers: { ETag: `"${link.version}"` } }
  );
});

export const PATCH = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/links/[id] PATCH',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const auth = await resolveV1Auth(req, 'links:write');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const { id } = await params;
  const existing = await prisma.qrLink.findFirst({
    where: {
      id,
      userId: auth.actor.workspaceOwnerId,
      environment: auth.actor.environment,
      isArchived: false,
    },
  });
  if (!existing) {
    return problemResponse({
      code: 'not_found',
      title: 'Link not found',
      status: 404,
      detail: `Link "${id}" does not exist in this ${auth.actor.environment} workspace.`,
    });
  }

  const ifMatch = req.headers.get('if-match');
  if (ifMatch) {
    const cleaned = ifMatch.replace(/^W\//i, '').replace(/"/g, '').replace(/^v/i, '').trim();
    if (cleaned !== String(existing.version)) {
      return problemResponse({
        code: 'stale_version',
        title: 'Version conflict',
        status: 412,
        detail: `Expected version "${existing.version}", received ${ifMatch}.`,
      });
    }
  }

  const body = (await req.json().catch(() => null)) as {
    destination?: string;
    title?: string;
    short_code?: string;
    status?: 'active' | 'paused';
    tracking?: LinkRecordTracking | null;
    preset?: string;
    auto_fix?: boolean;
    qr_style?: unknown;
    notes?: string | null;
    tags?: string[];
  } | null;

  const data: {
    destinationUrl?: string;
    label?: string;
    shortCode?: string;
    slugFold?: string;
    published?: boolean;
    tracking?: any;
    qrStyle?: any;
    notes?: string | null;
    tags?: string[];
    version: number;
  } = {
    version: existing.version + 1,
  };

  if (body && ('qr_style' in body || body.preset)) {
    if (body.qr_style === null && !body.preset) {
      data.qrStyle = null;
    } else {
      const parsedStyle = parseQrStyleInput(body.qr_style, existing.qrStyle, body.preset);
      if (!parsedStyle.ok) {
        return problemResponse({
          code: parsedStyle.code,
          title: parsedStyle.title,
          status: 400,
          detail: parsedStyle.detail,
          errors: [{ field: parsedStyle.field, message: parsedStyle.detail }],
        });
      }
      const checkedStyle = validateQrStyleForTier({
        style: parsedStyle.style,
        tier: auth.actor.tier,
        autoFix: Boolean(body.auto_fix),
      });
      if (!checkedStyle.ok) {
        return NextResponse.json(
          {
            type: 'https://my-qr-sandy.vercel.app/docs#errors',
            code: checkedStyle.code,
            title: checkedStyle.title,
            status: checkedStyle.status,
            detail: checkedStyle.detail,
            ...(checkedStyle.autoFix ? { auto_fix: checkedStyle.autoFix } : {}),
            request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
          },
          { status: checkedStyle.status, headers: { 'Content-Type': 'application/problem+json' } }
        );
      }
      data.qrStyle = checkedStyle.style;
    }
  }

  let previousShortCodeToAlias: string | null = null;
  let reclaimOwnAliasId: string | null = null;

  if (typeof body?.short_code === 'string') {
    const requested = body.short_code.trim();
    if (requested && requested !== existing.shortCode) {
      const slugCheck = validateCustomBackHalf(requested);
      if (!slugCheck.ok) {
        return problemResponse({
          code: 'slug_unavailable',
          title: 'Invalid short code',
          status: 400,
          detail: slugCheck.message,
          errors: [{ field: 'short_code', message: slugCheck.message }],
        });
      }

      if (slugCheck.slugFold !== existing.slugFold) {
        const [linkClash, aliasClash] = await Promise.all([
          prisma.qrLink.findFirst({
            where: { slugFold: slugCheck.slugFold, NOT: { id: existing.id } },
            select: { id: true },
          }),
          prisma.linkAlias.findUnique({
            where: { slugFold: slugCheck.slugFold },
            select: { id: true, qrLinkId: true },
          }),
        ]);

        if (linkClash || (aliasClash && aliasClash.qrLinkId !== existing.id)) {
          return problemResponse({
            code: 'slug_unavailable',
            title: 'Short code already taken',
            status: 409,
            detail: `"/${slugCheck.code}" is already in use. Please choose another short code.`,
            errors: [{ field: 'short_code', message: 'This short code is already taken.' }],
          });
        }

        if (aliasClash && aliasClash.qrLinkId === existing.id) {
          reclaimOwnAliasId = aliasClash.id;
        }
        previousShortCodeToAlias = existing.shortCode;
      }

      data.shortCode = slugCheck.code;
      data.slugFold = slugCheck.slugFold;
    }
  }

  if (typeof body?.destination === 'string') {
    const check = validateDestinationUrl(body.destination);
    if (!check.ok) {
      return problemResponse({
        code: 'invalid_request',
        title: 'Invalid destination URL',
        status: 400,
        detail: check.message,
        errors: [{ field: 'destination', message: check.message }],
      });
    }
    data.destinationUrl = check.url;
  }

  if (typeof body?.title === 'string') {
    data.label = body.title.trim().slice(0, 80);
  }
  if (body?.status === 'active' || body?.status === 'paused') {
    data.published = body.status === 'active';
  }
  if (body && 'tracking' in body) {
    if (body.tracking === null) {
      data.tracking = null;
    } else if (body.tracking && typeof body.tracking === 'object') {
      const paramsObj =
        body.tracking.params && typeof body.tracking.params === 'object'
          ? (body.tracking.params as Record<string, unknown>)
          : {};
      const keys = ['source', 'medium', 'campaign', 'term', 'content'] as const;
      const cleanParams: Record<string, string> = {};
      for (const key of keys) {
        const rawVal = typeof paramsObj[key] === 'string' ? paramsObj[key].trim() : '';
        if (!rawVal) continue;
        const cleaned = sanitizeTrackingValue(rawVal);
        if (!cleaned || !isValidTrackingValue(cleaned)) {
          return problemResponse({
            code: 'invalid_request',
            title: 'Invalid UTM parameter',
            status: 400,
            detail: `utm_${key} may only contain letters, numbers, and _.+~- characters (max 100 chars).`,
            errors: [{ field: `tracking.params.${key}`, message: `Invalid characters in utm_${key}.` }],
          });
        }
        cleanParams[key] = cleaned;
      }
      const cleanOg = normalizeOgInput(body.tracking.og);
      data.tracking =
        Object.keys(cleanParams).length > 0 || cleanOg
          ? {
              params: cleanParams,
              conflictPolicy: body.tracking.conflictPolicy === 'overwrite' ? 'overwrite' : 'keep_existing',
              ...(cleanOg ? { og: cleanOg } : {}),
            }
          : null;
    }
  }
  if (body && 'notes' in body) {
    data.notes = typeof body.notes === 'string' ? body.notes.replace(/\r\n/g, '\n').trim().slice(0, 500) || null : null;
  }
  if (Array.isArray(body?.tags)) {
    const dedup = new Set<string>();
    for (const rawTag of body.tags) {
      if (typeof rawTag !== 'string') continue;
      const clean = rawTag.replace(/[\r\n\0]/g, '').trim().slice(0, 32);
      if (clean && dedup.size < 12) dedup.add(clean);
    }
    data.tags = Array.from(dedup);
  }

  try {
    const updatedCount = await prisma.$transaction(async (tx) => {
      const updateRes = await tx.qrLink.updateMany({
        where: {
          id: existing.id,
          userId: auth.actor.workspaceOwnerId,
          version: existing.version,
        },
        data,
      });

      if (updateRes.count !== 1) return 0;

      if (reclaimOwnAliasId) {
        await tx.linkAlias.delete({ where: { id: reclaimOwnAliasId } });
      }

      if (previousShortCodeToAlias) {
        const oldFold = previousShortCodeToAlias.toLowerCase();
        await tx.linkAlias.upsert({
          where: { slugFold: oldFold },
          update: {},
          create: {
            qrLinkId: existing.id,
            code: previousShortCodeToAlias,
            slugFold: oldFold,
            createdById: auth.actor.userId,
          },
        });
      }

      return 1;
    });

    if (updatedCount !== 1) {
      return problemResponse({
        code: 'stale_version',
        title: 'Version conflict',
        status: 412,
        detail: 'This link was modified concurrently. Refetch to obtain the latest ETag and retry.',
      });
    }
  } catch (err: any) {
    if (err?.code === 'P2002') {
      return problemResponse({
        code: 'slug_unavailable',
        title: 'Short code already taken',
        status: 409,
        detail: 'That short code is already in use. Please choose another.',
      });
    }
    throw err;
  }

  revalidatePath(`/links/${existing.id}`);

  const updated = await prisma.qrLink.findUnique({ where: { id: existing.id } });
  if (!updated) {
    return problemResponse({
      code: 'not_found',
      title: 'Link not found',
      status: 404,
      detail: `Link "${id}" no longer exists.`,
    });
  }

  if (auth.actor.environment === 'live') {
    emitWebhookEventAsync({
      workspaceId: auth.actor.workspaceId,
      eventType: 'link.updated',
      payload: {
        id: updated.id,
        short_code: updated.shortCode,
        destination: updated.destinationUrl,
        status: updated.published ? 'active' : 'paused',
        version: updated.version,
      },
    });
  }

  return NextResponse.json(
    {
      data: serializeLink(updated),
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    },
    { headers: { ETag: `"${updated.version}"` } }
  );
});

export const DELETE = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/links/[id] DELETE',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const auth = await resolveV1Auth(req, 'links:delete');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const { id } = await params;
  const existing = await prisma.qrLink.findFirst({
    where: {
      id,
      userId: auth.actor.workspaceOwnerId,
      environment: auth.actor.environment,
      isArchived: false,
    },
  });
  if (!existing) {
    return problemResponse({
      code: 'not_found',
      title: 'Link not found',
      status: 404,
      detail: `Link "${id}" does not exist in this workspace.`,
    });
  }

  await prisma.qrLink.update({
    where: { id: existing.id },
    data: { isArchived: true, published: false, version: existing.version + 1 },
  });

  if (auth.actor.environment === 'live') {
    emitWebhookEventAsync({
      workspaceId: auth.actor.workspaceId,
      eventType: 'link.deleted',
      payload: { id: existing.id, short_code: existing.shortCode },
    });
  }

  return NextResponse.json({
    deleted: true,
    id: existing.id,
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
