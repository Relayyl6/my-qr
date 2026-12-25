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

  const links = await prisma.qrLink.findMany({
    where: {
      userId: auth.actor.workspaceOwnerId,
      environment: auth.actor.environment,
      isArchived: false,
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  return NextResponse.json({
    data: links.map((l) => ({
      id: l.id,
      title: l.label,
      kind: l.type === 'landing-page' ? 'page' : 'qr_code',
      status: l.published ? 'active' : 'paused',
      code: l.shortCode,
      short_url: formatShortUrl({ code: l.shortCode }, { domain: APP_URL }),
      destination: l.destinationUrl,
      scan_count: l.scanCount,
      created_at: l.createdAt.toISOString(),
      updated_at: l.updatedAt.toISOString(),
    })),
    next_cursor: null,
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

  const body = (await req.json().catch(() => null)) as {
    destination?: string;
    title?: string;
    back_half?: string;
  } | null;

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
  if (body?.back_half?.trim()) {
    if (!ENTITLEMENTS[tier]?.custom_back_half) {
      return problemResponse({
        code: 'entitlement_required',
        title: 'Custom back-half requires Pro or higher',
        status: 403,
        detail: 'Upgrade to Pro, Plus, or Ultra to specify a custom short-link back-half.',
      });
    }
    const bh = validateCustomBackHalf(body.back_half.trim());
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
  const scanCheck = evaluateQrScannability({
    fgHex: '#11140F',
    bgHex: '#FFFFFF',
    quietZoneModules: 4,
    logoCoveragePct: 0,
    errorCorrection: 'M',
  });

  return NextResponse.json(
    {
      id: created.id,
      title: created.label,
      kind: 'qr_code',
      status: 'active',
      code: created.shortCode,
      short_url: shortUrl,
      destination: created.destinationUrl,
      qr: {
        payload: shortUrl,
        scan_check: {
          decodes: scanCheck.grade !== 'risky',
          contrast_ratio: scanCheck.contrastRatio,
        },
      },
      version: 1,
      created_at: created.createdAt.toISOString(),
      updated_at: created.updatedAt.toISOString(),
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    },
    { status: 201 }
  );
});
