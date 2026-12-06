import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { evaluateRules, detectDevice } from '@/lib/routing/evaluate';
import { resolveScanContext } from '@/lib/analytics/resolveScanContext';
import { shouldIgnoreHit } from '@/lib/analytics/microSaasScan';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const recentQrHitsMap = new Map<string, number>();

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

  // Sanitize and decode the incoming shortCode strictly
  const shortCode = decodeURIComponent(rawShortCode).toLowerCase().trim();

  // 1. Find link with its ordered conditional routing rules and landing page
  const link = await prisma.qrLink.findUnique({
    where: { shortCode },
    include: {
      user: {
        select: { tier: true },
      },
      routingRules: {
        orderBy: { priority: 'desc' },
      },
      landingPage: true,
      customDomain: true,
    },
  });

  if (!link) {
    return NextResponse.redirect(new URL('/not-found', request.url));
  }

  // If the owner archived the link, send to the graceful paused page
  if (link.isArchived) {
    return NextResponse.redirect(new URL('/inactive', request.url));
  }

  // Check if link is a prompt-to-page mobile landing page
  const isLandingPage = link.type === 'landing-page' && Boolean(link.landingPage?.published);

  // 2. Ignore camera background prefetch, browser prerender, and link-preview bots/crawlers
  const isIgnoredTelemetry = shouldIgnoreHit(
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

  // Enforce tier entitlement per /pricing matrix
  const userTier = (link.user?.tier || 'free').toLowerCase();
  let activeRoutingRules = link.routingRules;

  if (userTier === 'free') {
    // Free plan has no conditional routing rules
    activeRoutingRules = [];
  } else if (userTier === 'pro') {
    // Pro plan: max 3 rules, device & schedule conditions only (no geo/country or referrer routing)
    activeRoutingRules = link.routingRules
      .slice(0, 3)
      .filter((r) => {
        const conds = Array.isArray(r.conditions) ? r.conditions : [];
        return !conds.some((c: any) => c.type === 'country' || c.type === 'referrer' || c.type === 'language');
      });
  } else if (userTier === 'plus') {
    // Plus plan: up to 10 rules
    activeRoutingRules = link.routingRules.slice(0, 10);
  }

  // 3. Evaluate conditional rules (Smart Destination Router)
  const evaluation = evaluateRules(activeRoutingRules, link.destinationUrl, {
    userAgent,
    country,
    referrer,
    acceptLanguage,
    now: new Date(),
  });

  const finalDestination = isLandingPage
    ? new URL(`/page/${shortCode}`, request.url).toString()
    : evaluation.destination;
  const ruleFiredId = isLandingPage ? null : evaluation.ruleFiredId;

  // 4. Log detailed scan and increment count (skipping bots/prefetches and 8s duplicate hits from same client)
  if (!isIgnoredTelemetry) {
    try {
      const ctx = await resolveScanContext(request.headers);
      const now = Date.now();
      const dedupeKey = `${link.id}:${ctx.ipHash || ctx.ip || 'ip'}:${userAgent.slice(0, 24)}`;
      const lastHit = recentQrHitsMap.get(dedupeKey);
      const isDuplicate = Boolean(lastHit && now - lastHit < 8000);

      if (!isDuplicate) {
        recentQrHitsMap.set(dedupeKey, now);
        if (recentQrHitsMap.size > 3000) {
          recentQrHitsMap.forEach((ts, k) => {
            if (now - ts > 60000) recentQrHitsMap.delete(k);
          });
        }

        const device = ctx.device || detectDevice(userAgent);

        await prisma.$transaction([
          prisma.qrLink.update({
            where: { id: link.id },
            data: {
              scanCount: { increment: 1 },
              lastScannedAt: new Date(),
            },
          }),
          prisma.scan.create({
            data: {
              qrLinkId: link.id,
              device,
              country: ctx.country || country,
              city: ctx.city || city,
              userAgent: userAgent.slice(0, 500),
              referrer: referrer?.slice(0, 500) || null,
              ruleFiredId,
            },
          }),
        ]);
      }
    } catch (err) {
      console.error('Failed to log scan analytics for link:', link.id, err);
    }
  }

  // 5. Return a 307 Temporary Redirect with strict no-cache headers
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
