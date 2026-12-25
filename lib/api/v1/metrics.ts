// lib/api/v1/metrics.ts — Shared granular engagement metrics helper for REST API v1
import { prisma } from '@/lib/prisma';
import { safeDecodeGeoLabel } from '@/lib/geo/countryCoords';
import { parseUserAgent } from '@/lib/telemetry/trackVisit';

export const METRIC_DIMENSIONS = [
  'summary',
  'daily',
  'countries',
  'cities',
  'devices',
  'os',
  'browsers',
  'referrers',
  'referring_domains',
  'hours',
] as const;

export type MetricDimension = (typeof METRIC_DIMENSIONS)[number];

const DIMENSION_SET = new Set<string>(METRIC_DIMENSIONS);
const MAX_SCAN_SAMPLE = 25_000;

export function isValidMetricDimension(raw: string): raw is MetricDimension {
  return DIMENSION_SET.has(raw.trim().toLowerCase());
}

/**
 * Clamp requested range days strictly to 1..365 (default 30).
 */
export function parseRangeDays(raw: string | null | undefined): number {
  if (raw === null || raw === undefined || raw.trim() === '') return 30;
  const n = Number(raw);
  if (!Number.isFinite(n)) return 30;
  return Math.min(365, Math.max(1, Math.floor(n)));
}

/**
 * Clamp bucket limit strictly to 1..100 (default 25).
 */
export function parseMetricLimit(raw: string | null | undefined, fallback = 25): number {
  if (raw === null || raw === undefined || raw.trim() === '') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(1, Math.floor(n)));
}

export interface MetricBucket {
  value: string;
  count: number;
  share: number;
}

export interface DailySeriesPoint {
  date: string;
  scans: number;
}

export interface RawScanRow {
  scannedAt: Date;
  country: string | null;
  city: string | null;
  device: string | null;
  userAgent: string | null;
  referrer: string | null;
}

/** Nigeria (Africa/Lagos) is UTC+1 year-round with no DST. */
function toLagosDateKey(d: Date): string {
  return new Date(d.getTime() + 3_600_000).toISOString().slice(0, 10);
}

function toLagosHourKey(d: Date): string {
  const hour = (d.getUTCHours() + 1) % 24;
  return String(hour).padStart(2, '0');
}

function cleanCountry(raw: string | null | undefined): string {
  const decoded = safeDecodeGeoLabel(raw).toUpperCase();
  if (!decoded || decoded === 'UNKNOWN') return 'Unknown';
  return decoded;
}

function cleanCity(raw: string | null | undefined): string {
  const decoded = safeDecodeGeoLabel(raw);
  if (!decoded || decoded.toLowerCase() === 'unknown') return 'Unknown';
  return decoded;
}

function cleanDevice(raw: string | null | undefined, ua: string | null | undefined): string {
  const direct = (raw || '').trim().toLowerCase();
  if (direct && direct !== 'unknown') return direct;
  if (ua) {
    const parsed = parseUserAgent(ua);
    if (parsed.device) return parsed.device;
  }
  return 'unknown';
}

function cleanReferrer(raw: string | null | undefined): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return 'Direct';
  return trimmed.split('#')[0].slice(0, 200);
}

function extractReferringDomain(raw: string | null | undefined): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return 'Direct';
  try {
    const host = new URL(trimmed).hostname.replace(/^www\./i, '').toLowerCase();
    return host || 'Direct';
  } catch {
    return (
      trimmed
        .replace(/^www\./i, '')
        .split(/[/?#]/)[0]
        .toLowerCase()
        .slice(0, 100) || 'Direct'
    );
  }
}

function toSortedBuckets(counts: Map<string, number>, total: number, limit: number): MetricBucket[] {
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([value, count]) => ({
      value,
      count,
      share: total > 0 ? Math.round((count / total) * 10_000) / 100 : 0,
    }));
}

function tally(map: Map<string, number>, key: string) {
  map.set(key, (map.get(key) || 0) + 1);
}

export interface AggregatedMetrics {
  totalScans: number;
  dailySeries: DailySeriesPoint[];
  countries: Map<string, number>;
  cities: Map<string, number>;
  devices: Map<string, number>;
  os: Map<string, number>;
  browsers: Map<string, number>;
  referrers: Map<string, number>;
  referringDomains: Map<string, number>;
  hours: Map<string, number>;
}

/**
 * Pure aggregator over raw scan rows (easy to unit test without DB).
 */
export function aggregateScanRows(rows: RawScanRow[]): AggregatedMetrics {
  const dailyMap = new Map<string, number>();
  const countries = new Map<string, number>();
  const cities = new Map<string, number>();
  const devices = new Map<string, number>();
  const os = new Map<string, number>();
  const browsers = new Map<string, number>();
  const referrers = new Map<string, number>();
  const referringDomains = new Map<string, number>();
  const hours = new Map<string, number>();

  for (let h = 0; h < 24; h += 1) {
    hours.set(String(h).padStart(2, '0'), 0);
  }

  let validScans = 0;
  for (const row of rows) {
    const dt = row.scannedAt instanceof Date ? row.scannedAt : new Date(row.scannedAt);
    if (!Number.isFinite(dt.getTime())) continue;
    validScans += 1;

    tally(dailyMap, toLagosDateKey(dt));
    tally(hours, toLagosHourKey(dt));
    tally(countries, cleanCountry(row.country));
    tally(cities, cleanCity(row.city));
    tally(devices, cleanDevice(row.device, row.userAgent));

    const parsedUa = row.userAgent ? parseUserAgent(row.userAgent) : { os: 'unknown', browser: 'unknown' };
    tally(os, parsedUa.os || 'unknown');
    tally(browsers, parsedUa.browser || 'unknown');

    tally(referrers, cleanReferrer(row.referrer));
    tally(referringDomains, extractReferringDomain(row.referrer));
  }

  const dailySeries = Array.from(dailyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, scans]) => ({ date, scans }));

  return {
    totalScans: validScans,
    dailySeries,
    countries,
    cities,
    devices,
    os,
    browsers,
    referrers,
    referringDomains,
    hours,
  };
}

function topKey(map: Map<string, number>): string | null {
  let bestKey: string | null = null;
  let bestCount = 0;
  for (const [k, c] of Array.from(map.entries())) {
    if (c > bestCount) {
      bestKey = k;
      bestCount = c;
    }
  }
  return bestKey;
}

export async function loadScopedScans(params: {
  workspaceOwnerId: string;
  environment: 'live' | 'sandbox';
  linkId?: string;
  days: number;
}): Promise<{
  found: boolean;
  link: {
    id: string;
    shortCode: string;
    label: string | null;
    destinationUrl: string;
    published: boolean;
    scanCount: number;
  } | null;
  activeLinks: number;
  lifetimeScans: number;
  rows: RawScanRow[];
  since: Date;
  until: Date;
  truncated: boolean;
}> {
  const until = new Date();
  const since = new Date(until.getTime() - params.days * 86_400_000);

  if (params.linkId) {
    const link = await prisma.qrLink.findFirst({
      where: {
        id: params.linkId,
        userId: params.workspaceOwnerId,
        environment: params.environment,
        isArchived: false,
      },
      select: {
        id: true,
        shortCode: true,
        label: true,
        destinationUrl: true,
        published: true,
        scanCount: true,
      },
    });
    if (!link) {
      return {
        found: false,
        link: null,
        activeLinks: 0,
        lifetimeScans: 0,
        rows: [],
        since,
        until,
        truncated: false,
      };
    }

    const rows = await prisma.scan.findMany({
      where: {
        qrLinkId: link.id,
        scannedAt: { gte: since, lte: until },
      },
      select: {
        scannedAt: true,
        country: true,
        city: true,
        device: true,
        userAgent: true,
        referrer: true,
      },
      orderBy: { scannedAt: 'desc' },
      take: MAX_SCAN_SAMPLE,
    });

    return {
      found: true,
      link,
      activeLinks: 1,
      lifetimeScans: link.scanCount,
      rows,
      since,
      until,
      truncated: rows.length === MAX_SCAN_SAMPLE,
    };
  }

  const links = await prisma.qrLink.findMany({
    where: {
      userId: params.workspaceOwnerId,
      environment: params.environment,
      isArchived: false,
    },
    select: { id: true, scanCount: true },
    take: 5000,
  });

  const lifetimeScans = links.reduce((sum, l) => sum + l.scanCount, 0);
  if (links.length === 0) {
    return {
      found: true,
      link: null,
      activeLinks: 0,
      lifetimeScans: 0,
      rows: [],
      since,
      until,
      truncated: false,
    };
  }

  const linkIds = links.map((l) => l.id);
  const rows = await prisma.scan.findMany({
    where: {
      qrLinkId: { in: linkIds },
      scannedAt: { gte: since, lte: until },
    },
    select: {
      scannedAt: true,
      country: true,
      city: true,
      device: true,
      userAgent: true,
      referrer: true,
    },
    orderBy: { scannedAt: 'desc' },
    take: MAX_SCAN_SAMPLE,
  });

  return {
    found: true,
    link: null,
    activeLinks: links.length,
    lifetimeScans,
    rows,
    since,
    until,
    truncated: rows.length === MAX_SCAN_SAMPLE,
  };
}

export function buildDimensionPayload(params: {
  dimension: MetricDimension;
  days: number;
  limit: number;
  environment: 'live' | 'sandbox';
  activeLinks: number;
  lifetimeScans: number;
  since: Date;
  until: Date;
  truncated: boolean;
  agg: AggregatedMetrics;
}) {
  const { dimension, days, limit, environment, activeLinks, lifetimeScans, since, until, truncated, agg } = params;
  const total = agg.totalScans;

  if (dimension === 'summary') {
    return {
      dimension,
      range_days: days,
      environment,
      since: since.toISOString(),
      until: until.toISOString(),
      total_scans: total,
      lifetime_scans: lifetimeScans,
      active_links: activeLinks,
      top_country: topKey(agg.countries),
      top_city: topKey(agg.cities),
      top_device: topKey(agg.devices),
      top_os: topKey(agg.os),
      top_browser: topKey(agg.browsers),
      top_referring_domain: topKey(agg.referringDomains),
      peak_hour: topKey(agg.hours),
      timezone: 'Africa/Lagos',
      ...(truncated ? { truncated: true } : {}),
    };
  }

  if (dimension === 'daily') {
    return {
      dimension,
      range_days: days,
      environment,
      since: since.toISOString(),
      until: until.toISOString(),
      total_scans: total,
      timezone: 'Africa/Lagos',
      series: agg.dailySeries,
      buckets: agg.dailySeries.map((pt) => ({
        value: pt.date,
        count: pt.scans,
        share: total > 0 ? Math.round((pt.scans / total) * 10_000) / 100 : 0,
      })),
      ...(truncated ? { truncated: true } : {}),
    };
  }

  if (dimension === 'hours') {
    const orderedHours: MetricBucket[] = Array.from(agg.hours.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([value, count]) => ({
        value,
        count,
        share: total > 0 ? Math.round((count / total) * 10_000) / 100 : 0,
      }));
    return {
      dimension,
      range_days: days,
      environment,
      since: since.toISOString(),
      until: until.toISOString(),
      total_scans: total,
      timezone: 'Africa/Lagos',
      buckets: orderedHours,
      ...(truncated ? { truncated: true } : {}),
    };
  }

  const mapByDim: Record<
    Exclude<MetricDimension, 'summary' | 'daily' | 'hours'>,
    Map<string, number>
  > = {
    countries: agg.countries,
    cities: agg.cities,
    devices: agg.devices,
    os: agg.os,
    browsers: agg.browsers,
    referrers: agg.referrers,
    referring_domains: agg.referringDomains,
  };

  return {
    dimension,
    range_days: days,
    limit,
    environment,
    since: since.toISOString(),
    until: until.toISOString(),
    total_scans: total,
    buckets: toSortedBuckets(mapByDim[dimension], total, limit),
    ...(truncated ? { truncated: true } : {}),
  };
}
