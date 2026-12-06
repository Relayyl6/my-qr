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
  ipHash?: string | null;
  referrer: string | null;
}

const recentHitsMap = new Map<string, number>();

export function shouldIgnoreHit(headerList: { get: (k: string) => string | null; has?: (k: string) => boolean }, isPreviewParam = false): boolean {
  const purpose = (headerList.get('purpose') || '').toLowerCase().trim();
  const secPurpose = (headerList.get('sec-purpose') || '').toLowerCase().trim();
  const xPurpose = (headerList.get('x-purpose') || '').toLowerCase().trim();
  const xMoz = (headerList.get('x-moz') || '').toLowerCase().trim();
  const isRsc =
    headerList.get('rsc') === '1' ||
    Boolean(headerList.has && (headerList.has('next-router-prefetch') || headerList.has('next-router-state-tree')));

  const isPrefetch =
    purpose === 'prefetch' ||
    secPurpose === 'prefetch' ||
    xPurpose === 'preview' ||
    xMoz === 'prefetch' ||
    isRsc ||
    isPreviewParam;

  const userAgent = (headerList.get('user-agent') || '').toLowerCase();
  const isBot =
    /bot|crawler|spider|crawling|facebookexternalhit|twitterbot|whatsapp|telegrambot|slackbot|linkedinbot|discordbot|applebot|googlebot|bingbot|yahoo|duckduckbot|baiduspider|yandex/i.test(
      userAgent
    );

  return isPrefetch || isBot;
}

/**
 * Records a scan/click on a MicroSaasItem (/s/, /c/, /m/, /w/), atomically incrementing
 * scansCount and appending a compact telemetry event (device, geo, referrer, timestamp) into spec.scanEvents.
 */
export async function recordMicroSaasScan(
  item: { id: string; spec: any },
  headerList: { get: (k: string) => string | null; has?: (k: string) => boolean },
  isPreviewParam = false
): Promise<boolean> {
  if (shouldIgnoreHit(headerList, isPreviewParam)) {
    return false;
  }

  const userAgent = headerList.get('user-agent') || '';
  const clientIp =
    headerList.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    headerList.get('x-real-ip') ||
    'ip';
  const dedupeKey = `${item.id}:${clientIp}:${userAgent.slice(0, 24)}`;
  const now = Date.now();
  const lastHit = recentHitsMap.get(dedupeKey);

  // 5-second debounce prevents accidental double-firing without dropping real repeat tests/visits
  if (lastHit && now - lastHit < 5000) {
    return false;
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
    ipHash: ctx.ipHash,
    referrer,
  };

  // Re-read fresh scanEvents after async geo resolution & update only `spec.scanEvents` via atomic jsonb_set
  // so concurrent user edits in Card/Menu/Wi-Fi settings are never clobbered.
  try {
    const fresh = await prisma.microSaasItem.findUnique({
      where: { id: item.id },
      select: { spec: true },
    });
    const freshSpec = fresh?.spec && typeof fresh.spec === 'object' ? (fresh.spec as any) : {};
    const existingEvents: MicroSaasScanEvent[] = Array.isArray(freshSpec.scanEvents)
      ? freshSpec.scanEvents
      : [];
    const nextEvents = [event, ...existingEvents].slice(0, 250);

    await prisma.$executeRaw`
      UPDATE "MicroSaasItem"
      SET "scansCount" = "scansCount" + 1,
          "spec" = jsonb_set(COALESCE("spec"::jsonb, '{}'::jsonb), '{scanEvents}', ${JSON.stringify(nextEvents)}::jsonb, true),
          "updatedAt" = NOW()
      WHERE "id" = ${item.id}
    `;
    return true;
  } catch (err) {
    await prisma.microSaasItem
      .update({
        where: { id: item.id },
        data: { scansCount: { increment: 1 } },
      })
      .catch(() => {});
    return true;
  }
}
