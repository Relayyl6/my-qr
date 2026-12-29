import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { evaluateRules } from '@/lib/routing/evaluate';
import { recordQrLinkScan, shouldIgnoreHit } from '@/lib/analytics/microSaasScan';
import { normalizePlanTier } from '@/lib/plans';
import { getCurrentUser, isPlatformAdminEmail } from '@/lib/auth';
import { applyTracking, type LinkRecordTracking } from '@/lib/url/validateAndTrack';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function HEAD() {
  return new NextResponse(null, {
    status: 204,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function GET(
  request: NextRequest,
  { params }: { params: { shortCode: string } }
) {
  const rawShortCode = params.shortCode;

  if (!rawShortCode) {
    return NextResponse.redirect(new URL('/not-found', request.url));
  }

  // Sanitize and decode the incoming shortCode strictly (preserve original case for Base62!)
  let rawDecoded: string;
  try {
    rawDecoded = decodeURIComponent(rawShortCode).trim();
  } catch {
    return NextResponse.redirect(new URL('/not-found', request.url));
  }
  if (!rawDecoded) {
    return NextResponse.redirect(new URL('/not-found', request.url));
  }
  const folded = rawDecoded.toLowerCase();

  // 1. Find link: exact Base62 match first, then case-folded slugFold / case-insensitive match
  const linkInclude = {
    user: {
      select: { tier: true },
    },
    routingRules: {
      orderBy: { priority: 'desc' as const },
    },
    landingPage: true,
    customDomain: true,
    anonymousOwner: { select: { blockedAt: true } },
  };
  let link = await prisma.qrLink.findUnique({
    where: { shortCode: rawDecoded },
    include: linkInclude,
  });
  if (!link) {
    link = await prisma.qrLink.findFirst({
      where: {
        OR: [
          { slugFold: folded },
          { shortCode: { equals: folded, mode: 'insensitive' } },
        ],
      },
      include: linkInclude,
    });
  }

  if (!link) {
    return NextResponse.redirect(new URL('/not-found', request.url));
  }

  // Enforce anonymous abuse block and 30-day unclaimed expiry separately
  if (link.anonymousOwner?.blockedAt) {
    return NextResponse.redirect(new URL('/inactive', request.url));
  }
  if (link.unclaimedExpiresAt && link.unclaimedExpiresAt.getTime() <= Date.now()) {
    return NextResponse.redirect(new URL('/expired', request.url));
  }

  // Drafts / unpublished QR codes stay inactive for visitors, while the signed-in owner/admin can preview them
  let isOwnerDraftPreview = false;
  if (!link.published) {
    const viewer = await getCurrentUser().catch(() => null);
    const canPreview = Boolean(
      viewer && (viewer.id === link.userId || isPlatformAdminEmail(viewer.email))
    );
    if (!canPreview) {
      return NextResponse.redirect(new URL('/preview-required', request.url));
    }
    isOwnerDraftPreview = true;
  }

  // If the owner archived the link, send to the graceful paused page
  if (link.isArchived) {
    return NextResponse.redirect(new URL('/inactive', request.url));
  }

  // Check if link is a prompt-to-page mobile landing page
  const isLandingPage =
    link.type === 'landing-page' &&
    (Boolean(link.landingPage?.published) || isOwnerDraftPreview);

  // 2. Ignore camera background prefetch, browser prerender, bots, and owner draft previews
  const isIgnoredTelemetry =
    isOwnerDraftPreview ||
    shouldIgnoreHit(
      request.headers,
      request.nextUrl.searchParams.get('preview') === 'true'
    );

  // Extract contextual headers for condition evaluation
  const userAgent = request.headers.get('user-agent') || '';
  const country =
    request.headers.get('x-vercel-ip-country') ||
    request.headers.get('cf-ipcountry') ||
    null;
  const city = request.headers.get('x-vercel-ip-city') || null;
  const referrer = request.headers.get('referer') || null;
  const acceptLanguage = request.headers.get('accept-language') || null;

  // Enforce tier entitlement per /pricing matrix (normalize legacy/unknown tiers fail-closed)
  const userTier = normalizePlanTier(link.user?.tier);
  let activeRoutingRules = link.routingRules;

  if (userTier === 'free') {
    // Free plan has no conditional routing rules
    activeRoutingRules = [];
  } else if (userTier === 'pro') {
    // Pro plan: max 3 rules, device & schedule conditions only (no geo/country or referrer routing)
    activeRoutingRules = link.routingRules
      .filter((r) => {
        const conds = Array.isArray(r.conditions) ? r.conditions : [];
        return !conds.some((c: any) => c.type === 'country' || c.type === 'referrer' || c.type === 'language');
      })
      .slice(0, 3);
  } else if (userTier === 'plus') {
    // Plus plan: up to 10 rules
    activeRoutingRules = link.routingRules.slice(0, 10);
  } else if (userTier !== 'ultra') {
    activeRoutingRules = [];
  }

  // 3. Evaluate conditional rules (Smart Destination Router)
  const evaluation = evaluateRules(activeRoutingRules, link.destinationUrl, {
    userAgent,
    country,
    referrer,
    acceptLanguage,
    now: new Date(),
  });

  const savedTracking =
    link.tracking && typeof link.tracking === 'object' && !Array.isArray(link.tracking)
      ? (link.tracking as unknown as LinkRecordTracking)
      : null;

  const finalDestination = isLandingPage
    ? new URL(`/page/${link.shortCode}`, request.url).toString()
    : applyTracking(evaluation.destination, savedTracking);
  const ruleFiredId = isLandingPage ? null : evaluation.ruleFiredId;

  // 4. Log detailed scan and increment count via shared deduped helper (cross-instance DB + memory debounce)
  if (!isIgnoredTelemetry) {
    try {
      await recordQrLinkScan(link, request.headers, {
        ruleFiredId,
        dedupeWindowMs: 5000,
        isPreviewParam: request.nextUrl.searchParams.get('preview') === 'true',
      });
    } catch (err) {
      console.error('Failed to log scan analytics for link:', link.id, err);
    }
  }

  // 5. Serve OpenGraph preview HTML for social crawlers when custom metadata is set
  const ogMeta = savedTracking?.og;
  const hasCustomOg = Boolean(ogMeta && (ogMeta.title || ogMeta.description || ogMeta.image));
  const isSocialCrawler = /bot|crawler|spider|crawling|facebookexternalhit|twitterbot|whatsapp|telegrambot|slackbot|linkedinbot|discordbot|applebot|googlebot|bingbot/i.test(
    userAgent
  );
  if (
    !isLandingPage &&
    hasCustomOg &&
    (isSocialCrawler || request.nextUrl.searchParams.get('preview') === 'true')
  ) {
    const escapeHtml = (value: unknown) =>
      String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const safeTargetUrl = (() => {
      try {
        const parsed = new URL(finalDestination);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : '';
      } catch {
        return '';
      }
    })();

    const safeOgImageUrl = (() => {
      const rawImg = ogMeta?.image;
      if (!rawImg || typeof rawImg !== 'string') return '';
      if (rawImg.startsWith('/') && !rawImg.startsWith('//')) {
        try {
          return new URL(rawImg, request.url).toString();
        } catch {
          return '';
        }
      }
      try {
        const parsed = new URL(rawImg);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : '';
      } catch {
        return '';
      }
    })();

    if (safeTargetUrl) {
      const escTitle = escapeHtml(ogMeta?.title || link.label || 'DynamicQR Link');
      const escDesc = escapeHtml(ogMeta?.description || `Visit ${finalDestination}`);
      const escImage = escapeHtml(safeOgImageUrl);
      const escUrl = escapeHtml(request.url);
      const escTarget = escapeHtml(safeTargetUrl);

      return new NextResponse(
        `<!DOCTYPE html>
        <html lang="en">
          <head>
            <meta charset="utf-8" />
            <title>${escTitle}</title>
            <meta name="description" content="${escDesc}" />
            <meta property="og:type" content="website" />
            <meta property="og:title" content="${escTitle}" />
            <meta property="og:description" content="${escDesc}" />
            ${safeOgImageUrl ? `<meta property="og:image" content="${escImage}" />` : ''}
            <meta property="og:url" content="${escUrl}" />
            <meta name="twitter:card" content="summary_large_image" />
            <meta name="twitter:title" content="${escTitle}" />
            <meta name="twitter:description" content="${escDesc}" />
            ${safeOgImageUrl ? `<meta name="twitter:image" content="${escImage}" />` : ''}
            <meta http-equiv="refresh" content="0;url=${escTarget}" />
          </head>
          <body style="font-family: sans-serif; background: #0c0f0d; color: #fff; padding: 40px; text-align: center;">
            <p>Redirecting to <a href="${escTarget}" style="color: #10b981;">${escTarget}</a>...</p>
            <script>window.location.replace(${JSON.stringify(safeTargetUrl).replace(/</g, '\\u003c')});</script>
          </body>
        </html>`,
        {
          status: 200,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-cache, no-store',
          },
        }
      );
    }
  }

  // 6. Return a 307 Temporary Redirect with strict no-cache headers
  const response = NextResponse.redirect(finalDestination, 307);

  response.headers.set(
    'Cache-Control',
    'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0'
  );
  response.headers.set('Pragma', 'no-cache');
  response.headers.set('Expires', '0');
  response.headers.set('Surrogate-Control', 'no-store');

  return response;
}
