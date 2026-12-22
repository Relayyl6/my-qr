// lib/analytics/query.ts — Unified analytics query aggregator for /analytics & item modals

export interface AnalyticsScanEvent {
  scannedAt: string; // ISO
  country?: string | null;
  device?: string | null;
  referrer?: string | null;
  linkId: string;
}

export interface AnalyticsQueryInput {
  events: AnalyticsScanEvent[];
  rangeDays: number;
  linkId?: string;
  now?: Date;
}

export interface AnalyticsQueryResult {
  totalScans: number;
  dailySeries: Array<{ date: string; scans: number }>;
  byDevice: Record<string, number>;
  byCountry: Array<{ country: string; scans: number }>;
}

export function runAnalyticsQuery(input: AnalyticsQueryInput): AnalyticsQueryResult {
  const now = input.now || new Date();
  const cutoffMs = now.getTime() - Math.max(1, input.rangeDays) * 86_400_000;

  const byDay = new Map<string, number>();
  const byDevice: Record<string, number> = {};
  const byCountryMap = new Map<string, number>();
  let totalScans = 0;

  for (const ev of input.events) {
    if (input.linkId && ev.linkId !== input.linkId) continue;
    const ts = Date.parse(ev.scannedAt);
    if (!Number.isFinite(ts) || ts < cutoffMs || ts > now.getTime()) continue;

    totalScans += 1;
    const dayKey = new Date(ts).toISOString().slice(0, 10);
    byDay.set(dayKey, (byDay.get(dayKey) || 0) + 1);

    const dev = (ev.device || 'unknown').trim().toLowerCase() || 'unknown';
    byDevice[dev] = (byDevice[dev] || 0) + 1;

    const rawCountry = (ev.country || '').trim().toUpperCase();
    if (rawCountry && rawCountry !== 'UNKNOWN') {
      byCountryMap.set(rawCountry, (byCountryMap.get(rawCountry) || 0) + 1);
    }
  }

  const dailySeries = Array.from(byDay.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, scans]) => ({ date, scans }));

  const byCountry = Array.from(byCountryMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([country, scans]) => ({ country, scans }));

  return { totalScans, dailySeries, byDevice, byCountry };
}
