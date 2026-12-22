import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/v1/problem';
import { validateDestinationUrl } from '@/lib/url/validateAndTrack';
import { formatShortUrl, generateBase62Code, validateCustomBackHalf } from '@/lib/short-url';
import { isReservedRootSlug } from '@/lib/short-url-reserved';
import { ENTITLEMENTS, type ActorTier } from '@/lib/entitlements';
import { evaluateQrScannability } from '@/lib/qr/scannability';
import { APP_URL } from '@/lib/config';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/links (Appendix E1)
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return problemResponse({
      code: 'unauthenticated',
      title: 'Authentication required',
      status: 401,
      detail: 'Provide a valid session or Bearer API key.',
    });
  }

  const links = await prisma.qrLink.findMany({
    where: { userId: user.id, isArchived: false },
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
}

/**
 * POST /api/v1/links (Appendix E1)
 */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return problemResponse({
      code: 'unauthenticated',
      title: 'Authentication required',
      status: 401,
      detail: 'Provide a valid session or Bearer API key.',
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

  const tier = ((user.tier || 'free').toLowerCase() as ActorTier);
  const maxLinks = ENTITLEMENTS[tier]?.links_total ?? 5;
  const currentCount = await prisma.qrLink.count({
    where: { userId: user.id, isArchived: false },
  });
  if (maxLinks !== null && currentCount >= maxLinks) {
    return problemResponse({
      code: 'limit_reached',
      title: 'Link limit reached',
      status: 402,
      detail: `Your ${tier} plan includes ${maxLinks} active links.`,
    });
  }

  let code = '';
  if (body?.back_half?.trim()) {
    const bh = validateCustomBackHalf(body.back_half.trim());
    if (!bh.ok) {
      return problemResponse({
        code: 'slug_unavailable',
        title: 'Custom back-half unavailable',
        status: 409,
        detail: bh.message,
      });
    }
    const existing = await prisma.qrLink.findUnique({ where: { shortCode: bh.code } });
    if (existing) {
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
      const clash = await prisma.qrLink.findUnique({ where: { shortCode: candidate } });
      if (!clash) {
        code = candidate;
        break;
      }
    }
  }

  const created = await prisma.qrLink.create({
    data: {
      shortCode: code,
      destinationUrl: urlCheck.url,
      label: body?.title?.trim().slice(0, 80) || code,
      userId: user.id,
      published: true,
    },
  });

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
}
