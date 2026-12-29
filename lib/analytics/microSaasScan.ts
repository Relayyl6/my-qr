import { prisma } from '@/lib/prisma';
import { detectDevice } from '@/lib/routing/evaluate';
import { resolveScanContext, type LocationSource } from '@/lib/analytics/resolveScanContext';

export interface MicroSaasScanEvent {
  scannedAt: string;
  device: string;
  os?: string | null;
  browser?: string | null;
  country: string | null;
  region?: string | null;
  city: string | null;
  rawCity?: string | null;
  locality?: string | null;
  isp?: string | null;
  timezone?: string | null;
  lat?: number | null;
  lng?: number | null;
  locationSource?: LocationSource | null;
  geoConfidence?: 'high' | 'moderate' | 'low' | null;
  geoVerifiedVotes?: number | null;
  geoTotalSources?: number | null;
  geoSpreadKm?: number | null;
  geoCarrierCgnat?: boolean | null;
  geoRegionCorrected?: boolean | null;
  geoAlternatives?: string[] | null;
  geoConsensusNote?: string | null;
  ipHash?: string | null;
  referrer: string | null;
}

const recentHitsMap = new Map<string, number>();

export function shouldIgnoreHit(headerList: { get: (k: string) => string | null; has?: (k: string) => boolean }, isPreviewParam = false): boolean {
  const purpose = (headerList.get('purpose') || '').toLowerCase().trim();
  const secPurpose = (headerList.get('sec-purpose') || '').toLowerCase().trim();
  const secFetchPurpose = (headerList.get('sec-fetch-purpose') || '').toLowerCase().trim();
  const xPurpose = (headerList.get('x-purpose') || '').toLowerCase().trim();
  const xMoz = (headerList.get('x-moz') || '').toLowerCase().trim();
  const isRsc =
    headerList.get('rsc') === '1' ||
    headerList.get('x-middleware-prefetch') === '1' ||
    Boolean(
      headerList.has &&
        (headerList.has('next-router-prefetch') ||
          headerList.has('next-router-state-tree') ||
          headerList.has('x-nextjs-data'))
    );

  const isPrefetch =
    purpose.includes('prefetch') ||
    purpose.includes('preview') ||
    secPurpose.includes('prefetch') ||
    secPurpose.includes('prerender') ||
    secFetchPurpose.includes('prefetch') ||
    xPurpose.includes('preview') ||
    xMoz.includes('prefetch') ||
    isRsc ||
    isPreviewParam;

  const userAgent = (headerList.get('user-agent') || '').toLowerCase().trim();
  const isBrowserLike = /mozilla\/5\.0|applewebkit|gecko\/|chrome\/|safari\//i.test(userAgent);
  const isKnownCrawler =
    /bot|crawler|spider|crawling|facebookexternalhit|twitterbot|telegrambot|slackbot|linkedinbot|discordbot|applebot|googlebot|bingbot|yahoo|duckduckbot|baiduspider|yandex|headlesschrome|headless|lighthouse|vercel|uptimerobot|pingdom|petalbot|bytespider|semrush|ahrefs|mj12bot|skypeuripreview|embedly|redditbot|kakaotalk|curl|wget|python-requests|python-urllib|axios|node-fetch|go-http-client|postmanruntime/i.test(
      userAgent
    );
  const isPreviewAppBot =
    !isBrowserLike && /whatsapp|snapchat|pinterest|line\//i.test(userAgent);
  const isBot = !userAgent || isKnownCrawler || isPreviewAppBot;

  return isPrefetch || isBot;
}

export type ScanRecordStatus = 'recorded' | 'debounced' | 'ignored';

/**
 * Records a scan/click on a MicroSaasItem (/s/, /c/, /m/, /w/), atomically incrementing
 * scansCount and appending a compact telemetry event (device, geo, referrer, timestamp) into spec.scanEvents.
 */
export async function recordMicroSaasScanStatus(
  item: { id: string; spec: any },
  headerList: { get: (k: string) => string | null; has?: (k: string) => boolean },
  isPreviewParam = false
): Promise<ScanRecordStatus> {
  if (shouldIgnoreHit(headerList, isPreviewParam)) {
    return 'ignored';
  }

  const userAgent = headerList.get('user-agent') || '';
  const clientIp =
    headerList.get('cf-connecting-ip')?.trim() ||
    headerList.get('x-real-ip')?.trim() ||
    headerList.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'ip';
  const dedupeKey = `${item.id}:${clientIp}:${userAgent.slice(0, 24)}`;
  const now = Date.now();
  const lastHit = recentHitsMap.get(dedupeKey);

  // 5-second in-memory debounce prevents accidental camera double-firing without dropping real repeat visits
  if (lastHit && now - lastHit < 5000) {
    return 'debounced';
  }
  recentHitsMap.set(dedupeKey, now);

  if (recentHitsMap.size > 3000) {
    recentHitsMap.forEach((ts, k) => {
      if (now - ts > 60000) recentHitsMap.delete(k);
    });
  }

  const ctx = await resolveScanContext(headerList);
  const referrer = ctx.referrer?.slice(0, 300) || null;
  const device = ctx.device || detectDevice(userAgent);

  const event: MicroSaasScanEvent = {
    scannedAt: new Date(now).toISOString(),
    device,
    os: ctx.os,
    browser: ctx.browser,
    country: ctx.country,
    region: ctx.region,
    city: ctx.city,
    rawCity: ctx.rawCity,
    locality: ctx.locality,
    isp: ctx.isp,
    timezone: ctx.timezone,
    lat: ctx.lat,
    lng: ctx.lng,
    locationSource: ctx.locationSource,
    geoConfidence: ctx.geoConfidence ?? null,
    geoVerifiedVotes: ctx.geoVerifiedVotes ?? null,
    geoTotalSources: ctx.geoTotalSources ?? null,
    geoSpreadKm: ctx.geoSpreadKm ?? null,
    geoCarrierCgnat: ctx.geoCarrierCgnat ?? null,
    geoRegionCorrected: ctx.geoRegionCorrected ?? null,
    geoAlternatives: ctx.geoAlternatives ?? null,
    geoConsensusNote: ctx.geoConsensusNote ?? null,
    ipHash: ctx.ipHash,
    referrer,
  };

  // Re-read fresh scanEvents after async geo resolution & enforce cross-instance 10s DB debounce
  // before updating ONLY `spec.scanEvents` via atomic jsonb_set.
  try {
    const fresh = await prisma.microSaasItem.findUnique({
      where: { id: item.id },
      select: { spec: true },
    });
    const freshSpec = fresh?.spec && typeof fresh.spec === 'object' ? (fresh.spec as any) : {};
    const existingEvents: MicroSaasScanEvent[] = Array.isArray(freshSpec.scanEvents)
      ? freshSpec.scanEvents
      : [];

    const latest = existingEvents[0];
    if (latest?.scannedAt) {
      const ageMs = now - new Date(latest.scannedAt).getTime();
      const sameVisitor =
        ctx.ipHash && latest.ipHash
          ? latest.ipHash === ctx.ipHash
          : (latest.os || '') === (ctx.os || '') &&
            (latest.browser || '') === (ctx.browser || '') &&
            (latest.device || '') === (device || '');

      if (ageMs >= 0 && ageMs < 5_000 && sameVisitor) {
        return 'debounced';
      }
    }

    const nextEvents = [event, ...existingEvents].slice(0, 250);

    await prisma.$executeRaw`
      UPDATE "MicroSaasItem"
      SET "scansCount" = "scansCount" + 1,
          "spec" = jsonb_set(COALESCE("spec"::jsonb, '{}'::jsonb), '{scanEvents}', ${JSON.stringify(nextEvents)}::jsonb, true),
          "updatedAt" = NOW()
      WHERE "id" = ${item.id}
    `;
    return 'recorded';
  } catch (err) {
    await prisma.microSaasItem
      .update({
        where: { id: item.id },
        data: { scansCount: { increment: 1 } },
      })
      .catch(() => {});
    return 'recorded';
  }
}

export async function recordMicroSaasScan(
  item: { id: string; spec: any },
  headerList: { get: (k: string) => string | null; has?: (k: string) => boolean },
  isPreviewParam = false
): Promise<boolean> {
  const status = await recordMicroSaasScanStatus(item, headerList, isPreviewParam);
  return status === 'recorded';
}

/**
 * Shared server-side tracker for Dynamic QR Links (/id/[shortCode] and direct /page/[shortCode] visits).
 * Uses both fast in-memory debounce and cross-instance DB dedupe so camera bursts and /id/ -> /page/
 * 307 redirects never double-count across serverless workers.
 */
export async function recordQrLinkScan(
  link: { id: string; lastScannedAt?: Date | null },
  headerList: { get: (k: string) => string | null; has?: (k: string) => boolean },
  options: {
    ruleFiredId?: string | null;
    dedupeWindowMs?: number;
    isPreviewParam?: boolean;
  } = {}
): Promise<ScanRecordStatus> {
  const { ruleFiredId = null, dedupeWindowMs = 5000, isPreviewParam = false } = options;

  if (shouldIgnoreHit(headerList, isPreviewParam)) {
    return 'ignored';
  }

  const userAgent = headerList.get('user-agent') || '';
  const referrer = headerList.get('referer') || null;
  const ctx = await resolveScanContext(headerList);
  const now = Date.now();
  const dedupeKey = `qr:${link.id}:${ctx.ipHash || ctx.ip || 'ip'}:${userAgent.slice(0, 24)}`;
  const lastHit = recentHitsMap.get(dedupeKey);

  if (lastHit && now - lastHit < dedupeWindowMs) {
    return 'debounced';
  }

  // Cross-instance DB dedupe check (important for Serverless + /id/[code] -> /page/[code] redirects)
  if (link.lastScannedAt && now - new Date(link.lastScannedAt).getTime() < Math.max(dedupeWindowMs, 8000)) {
    const windowStart = new Date(now - Math.max(dedupeWindowMs, 8000));
    const recentSameScan = await prisma.scan
      .findFirst({
        where: {
          qrLinkId: link.id,
          scannedAt: { gte: windowStart },
          OR: [{ ruleFiredId: null }, { NOT: { ruleFiredId: { startsWith: 'click:' } } }],
        },
        orderBy: { scannedAt: 'desc' },
        select: { userAgent: true, country: true },
      })
      .catch(() => null);

    if (
      recentSameScan &&
      (recentSameScan.userAgent || '').slice(0, 120) === userAgent.slice(0, 120) &&
      (!ctx.country || !recentSameScan.country || recentSameScan.country === ctx.country)
    ) {
      recentHitsMap.set(dedupeKey, now);
      return 'debounced';
    }
  }

  recentHitsMap.set(dedupeKey, now);
  if (recentHitsMap.size > 3000) {
    recentHitsMap.forEach((ts, k) => {
      if (now - ts > 60000) recentHitsMap.delete(k);
    });
  }

  const device = ctx.device || detectDevice(userAgent);
  await prisma.$transaction([
    prisma.qrLink.update({
      where: { id: link.id },
      data: {
        scanCount: { increment: 1 },
        lastScannedAt: new Date(now),
      },
    }),
    prisma.scan.create({
      data: {
        qrLinkId: link.id,
        device,
        country: ctx.country,
        city: ctx.city,
        userAgent: userAgent.slice(0, 500),
        referrer: referrer?.slice(0, 500) || null,
        ruleFiredId,
      },
    }),
  ]);

  return 'recorded';
}
