import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/v1/problem';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { validateDestinationUrl } from '@/lib/url/validateAndTrack';
import { formatShortUrl, generateBase62Code, validateCustomBackHalf } from '@/lib/short-url';
import { isReservedRootSlug } from '@/lib/short-url-reserved';
import { ENTITLEMENTS } from '@/lib/entitlements';
import { evaluateQrScannability } from '@/lib/qr/scannability';
import { APP_URL } from '@/lib/config';
import { emitWebhookEventAsync } from '@/lib/webhooks/dispatch';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
import {
  buildQrImageUrls,
  DEFAULT_STORED_QR_STYLE,
  evaluateStoredQrScannability,
  parseQrStyleInput,
  serializeQrStyle,
  validateQrStyleForTier,
} from '@/lib/qr/apiStyle';
import {
  hashCanonicalPayload,
  parseIdempotencyKey,
  readIdempotencyRecord,
  storeIdempotencyRecord,
} from '@/lib/api/v1/idempotency';
import { decodeLinkCursor, encodeLinkCursor, parseListLimit } from '@/lib/api/v1/pagination';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/links (Appendix E1)
 */
export const GET = withProblemHandler('v1/links GET', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'links:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const sp = req.nextUrl.searchParams;
  const limit = parseListLimit(sp.get('limit'), 50, 100);
  const rawCursor = sp.get('cursor');
  const decodedCursor = rawCursor ? decodeLinkCursor(rawCursor) : null;
  if (rawCursor && !decodedCursor) {
    return problemResponse({
      code: 'invalid_request',
      title: 'Invalid pagination cursor',
      status: 400,
      detail: 'The provided cursor query parameter is malformed or expired.',
      errors: [{ field: 'cursor', message: 'Pass the opaque next_cursor value returned by a previous GET /api/v1/links response.' }],
    });
  }

  const fetched = await prisma.qrLink.findMany({
    where: {
      userId: auth.actor.workspaceOwnerId,
      environment: auth.actor.environment,
      isArchived: false,
      ...(decodedCursor
        ? {
            OR: [
              { createdAt: { lt: decodedCursor.createdAt } },
              { createdAt: decodedCursor.createdAt, id: { lt: decodedCursor.id } },
            ],
          }
        : {}),
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
  });

  const hasMore = fetched.length > limit;
  const links = hasMore ? fetched.slice(0, limit) : fetched;
  const lastLink = links[links.length - 1];
  const nextCursor =
    hasMore && lastLink
      ? encodeLinkCursor({ createdAt: lastLink.createdAt, id: lastLink.id })
      : null;

  return NextResponse.json({
    data: links.map((l) => {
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
        scan_count: l.scanCount,
        created_at: l.createdAt.toISOString(),
        updated_at: l.updatedAt.toISOString(),
      };
    }),
    next_cursor: nextCursor,
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});

/**
 * POST /api/v1/links (Appendix E1)
 */
export const POST = withProblemHandler('v1/links POST', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'links:write');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const parsedIdem = parseIdempotencyKey(req.headers.get('idempotency-key'));
  if (!parsedIdem.ok) {
    return problemResponse({
      code: 'invalid_request',
      title: 'Invalid Idempotency-Key',
      status: 400,
      detail: parsedIdem.message,
    });
  }
  const idempotencyKey = parsedIdem.key;

  const body = (await req.json().catch(() => null)) as {
    destination?: string;
    title?: string;
    back_half?: string;
    preset?: string;
    auto_fix?: boolean;
    qr_style?: unknown;
  } | null;

  const requestBodyHash = idempotencyKey
    ? hashCanonicalPayload({
        destination: typeof body?.destination === 'string' ? body.destination.trim() : body?.destination ?? null,
        title: typeof body?.title === 'string' ? body.title.trim() : null,
        back_half: typeof body?.back_half === 'string' ? body.back_half.trim() : null,
        preset: typeof body?.preset === 'string' ? body.preset.trim() : null,
        auto_fix: Boolean(body?.auto_fix),
        qr_style: body?.qr_style ?? null,
        environment: auth.actor.environment,
      })
    : null;

  if (idempotencyKey && requestBodyHash) {
    const lookup = await readIdempotencyRecord({
      workspaceId: auth.actor.workspaceId,
      key: idempotencyKey,
      method: 'POST',
      path: `/api/v1/links:${auth.actor.environment}`,
      requestBodyHash,
    });
    if (lookup.hit === 'conflict') {
      return problemResponse({
        code: 'idempotency_conflict',
        title: 'Idempotency key conflict',
        status: 409,
        detail: 'This Idempotency-Key was already used with a different request payload. Use a new key for a different link.',
      });
    }
    if (lookup.hit === 'replay') {
      return NextResponse.json(lookup.responseBody, {
        status: lookup.statusCode,
        headers: { ...lookup.responseHeaders, 'X-Idempotent-Replay': 'true' },
      });
    }
  }

  const urlCheck = validateDestinationUrl(body?.destination || '');
  if (!urlCheck.ok) {
    return problemResponse({
      code: 'invalid_request',
      title: 'Invalid destination URL',
      status: 400,
      detail: urlCheck.message,
      errors: [{ field: 'destination', message: urlCheck.message }],
    });
  }

  const tier = auth.actor.tier;

  // Validate optional preset / qr_style BEFORE allocating short code or inserting link
  const hasStyleInput = Boolean(body?.preset || (body?.qr_style !== undefined && body.qr_style !== null));
  let validatedStyle = DEFAULT_STORED_QR_STYLE;
  let scanCheck = evaluateStoredQrScannability(validatedStyle);
  let autoFixApplied = false;
  if (hasStyleInput) {
    const parsedStyle = parseQrStyleInput(body?.qr_style, undefined, body?.preset);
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
      tier,
      autoFix: Boolean(body?.auto_fix),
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
    validatedStyle = checkedStyle.style;
    scanCheck = checkedStyle.scanCheck;
    autoFixApplied = checkedStyle.autoFixApplied;
  }

  // Preserve `null` (unlimited) — never use `?? 5` because `null ?? 5 === 5`.
  const entLinks = ENTITLEMENTS[tier]?.links_total;
  const maxLinks = entLinks === undefined ? 5 : entLinks;
  const currentCount = await prisma.qrLink.count({
    where: {
      userId: auth.actor.workspaceOwnerId,
      environment: auth.actor.environment,
      isArchived: false,
    },
  });
  if (auth.actor.environment === 'live' && maxLinks !== null && currentCount >= maxLinks) {
    return problemResponse({
      code: 'limit_reached',
      title: 'Link limit reached',
      status: 402,
      detail: `Your ${tier} plan includes ${maxLinks} active links.`,
    });
  }

  let code = '';
  const requestedBackHalf = typeof body?.back_half === 'string' ? body.back_half.trim() : '';
  if (requestedBackHalf) {
    if (!ENTITLEMENTS[tier]?.custom_back_half) {
      return problemResponse({
        code: 'entitlement_required',
        title: 'Custom back-half requires an account',
        status: 403,
        detail: 'Sign in with a Free, Pro, Plus, or Ultra plan to specify a custom short-link back-half.',
      });
    }
    const bh = validateCustomBackHalf(requestedBackHalf);
    if (!bh.ok) {
      return problemResponse({
        code: 'slug_unavailable',
        title: 'Custom back-half unavailable',
        status: 409,
        detail: bh.message,
      });
    }
    const fold = bh.code.toLowerCase();
    const [existing, aliasClash] = await Promise.all([
      prisma.qrLink.findFirst({ where: { slugFold: fold }, select: { id: true } }),
      prisma.linkAlias.findUnique({ where: { slugFold: fold }, select: { id: true } }),
    ]);
    if (existing || aliasClash) {
      return problemResponse({
        code: 'slug_unavailable',
        title: 'Custom back-half already taken',
        status: 409,
        detail: `The code "${bh.code}" is already in use.`,
      });
    }
    code = bh.code;
  } else {
    for (let i = 0; i < 8; i++) {
      const candidate = generateBase62Code(5);
      if (isReservedRootSlug(candidate)) continue;
      const fold = candidate.toLowerCase();
      const [clash, aliasClash] = await Promise.all([
        prisma.qrLink.findFirst({ where: { slugFold: fold }, select: { id: true } }),
        prisma.linkAlias.findUnique({ where: { slugFold: fold }, select: { id: true } }),
      ]);
      if (!clash && !aliasClash) {
        code = candidate;
        break;
      }
    }
  }

  if (!code) {
    code = generateBase62Code(7);
  }

  let created;
  try {
    created = await prisma.qrLink.create({
      data: {
        shortCode: code,
        slugFold: code.toLowerCase(),
        environment: auth.actor.environment,
        rootAllowed: true,
        qrPayloadKind: 'root',
        destinationUrl: urlCheck.url,
        label: body?.title?.trim().slice(0, 80) || code,
        userId: auth.actor.workspaceOwnerId,
        published: true,
        ...(hasStyleInput ? { qrStyle: validatedStyle as any } : {}),
      },
    });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      return problemResponse({
        code: 'slug_unavailable',
        title: 'Custom back-half already taken',
        status: 409,
        detail: `The code "${code}" is already in use.`,
      });
    }
    throw err;
  }

  if (auth.actor.environment === 'live') {
    emitWebhookEventAsync({
      workspaceId: auth.actor.workspaceId,
      eventType: 'link.created',
      payload: {
        id: created.id,
        short_code: created.shortCode,
        destination: created.destinationUrl,
        source: 'api_v1',
      },
    });
  }

  const shortUrl = formatShortUrl({ code: created.shortCode }, { domain: APP_URL });
  const qrUrls = buildQrImageUrls({
    origin: APP_URL,
    linkId: created.id,
    shortCode: created.shortCode,
    version: created.version,
  });

  const responseBody = {
    id: created.id,
    title: created.label,
    kind: 'qr_code',
    status: 'active',
    code: created.shortCode,
    short_url: shortUrl,
    destination: created.destinationUrl,
    qr: {
      payload: shortUrl,
      ...qrUrls,
      style: serializeQrStyle(validatedStyle),
      ...(autoFixApplied ? { auto_fix_applied: true } : {}),
      scan_check: {
        decodes: scanCheck.grade !== 'risky',
        score: scanCheck.score,
        grade: scanCheck.grade,
        contrast_ratio: scanCheck.contrastRatio,
        issues: scanCheck.issues,
      },
    },
    version: created.version,
    created_at: created.createdAt.toISOString(),
    updated_at: created.updatedAt.toISOString(),
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  };

  if (idempotencyKey && requestBodyHash) {
    await storeIdempotencyRecord({
      workspaceId: auth.actor.workspaceId,
      key: idempotencyKey,
      method: 'POST',
      path: `/api/v1/links:${auth.actor.environment}`,
      requestBodyHash,
      statusCode: 201,
      responseBody,
    });
  }

  return NextResponse.json(responseBody, { status: 201 });
});
