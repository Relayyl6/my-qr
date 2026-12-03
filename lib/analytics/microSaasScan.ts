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

  const currentSpec = item.spec && typeof item.spec === 'object' ? { ...item.spec } : {};
  const existingEvents: MicroSaasScanEvent[] = Array.isArray(currentSpec.scanEvents)
    ? currentSpec.scanEvents
    : [];
  const nextEvents = [event, ...existingEvents].slice(0, 250);
  currentSpec.scanEvents = nextEvents;

  try {
    await prisma.microSaasItem.update({
      where: { id: item.id },
      data: {
        scansCount: { increment: 1 },
        spec: currentSpec,
      },
    });
    return true;
  } catch (err) {
    // Fallback to pure count increment if concurrent spec update occurred
    await prisma.microSaasItem
      .update({
        where: { id: item.id },
        data: { scansCount: { increment: 1 } },
      })
      .catch(() => {});
    return true;
  }
}
