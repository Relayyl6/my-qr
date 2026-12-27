'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { BarChart3, Clock, Compass, Globe, Loader2, Lock, Smartphone, Sparkles } from 'lucide-react';
import ScanWorldMap, { type CityScanStat, type CountryScanStat } from './ScanWorldMap';
import TierBlurPreview, { hasRequiredTier } from '@/components/TierBlurPreview';

interface DailyBucket {
  date: string;
  count: number;
}

interface NamedCount {
  label: string;
  count: number;
}

interface RecentScanRow {
  id: string;
  scannedAt: string;
  country: string | null;
  city: string | null;
  device: string | null;
  referrer: string | null;
}

const RANGE_OPTIONS: Array<{ days: number; short: string; label: string }> = [
  { days: 7, short: '7D', label: '7 Days' },
  { days: 14, short: '14D', label: '14 Days' },
  { days: 30, short: '30D', label: '30 Days' },
  { days: 90, short: '90D', label: '90 Days' },
  { days: 365, short: '1Y', label: '12 Months' },
];

function fillDenseSeries(
  rows: Array<{ date: string; scans: number }>,
  days: number
): DailyBucket[] {
  const byDate = new Map(rows.map((r) => [r.date, r.scans]));
  const out: DailyBucket[] = [];
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - (days - 1));
  for (let i = 0; i < days; i += 1) {
    const d = new Date(start.getTime() + i * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    out.push({ date: key, count: byDate.get(key) || 0 });
  }
  return out;
}

export default function LinkInlineAnalytics({
  linkId,
  totalScans,
  dailySeries,
  devices,
  countries,
  cities = [],
  referrers,
  recentScans,
  userTier = 'ultra',
  isAdmin = false,
  olderScansCount = 0,
}: {
  linkId?: string;
  totalScans: number;
  dailySeries: DailyBucket[];
  devices: NamedCount[];
  countries: CountryScanStat[];
  cities?: CityScanStat[];
  referrers: NamedCount[];
  recentScans: RecentScanRow[];
  userTier?: string;
  isAdmin?: boolean;
  olderScansCount?: number;
}) {
  const isProOrAbove = hasRequiredTier(userTier, 'pro', isAdmin);
  const [rangeDays, setRangeDays] = useState(30);
  const [loading, setLoading] = useState(false);
  const [clampedDays, setClampedDays] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [state, setState] = useState<{
    totalScans: number;
    dailySeries: DailyBucket[];
    devices: NamedCount[];
    countries: CountryScanStat[];
    cities: CityScanStat[];
    referrers: NamedCount[];
    recentScans: RecentScanRow[];
  }>({
    totalScans,
    dailySeries,
    devices,
    countries,
    cities,
    referrers,
    recentScans,
  });

  const rangeAbortRef = React.useRef<AbortController | null>(null);
  React.useEffect(() => {
    return () => {
      rangeAbortRef.current?.abort();
    };
  }, []);

  const handleRangeChange = async (nextDays: number) => {
    rangeAbortRef.current?.abort();
    setRangeDays(nextDays);
    setErrorMsg(null);

    // Return cleanly to initial SSR 30D snapshot when switching back without linkId
    if (!linkId && nextDays === 30) {
      setClampedDays(null);
      setState({ totalScans, dailySeries, devices, countries, cities, referrers, recentScans });
      return;
    }

    if (!linkId) return;

    const controller = new AbortController();
    rangeAbortRef.current = controller;
    setLoading(true);
    try {
      const res = await fetch('/api/analytics/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        cache: 'no-store',
        signal: controller.signal,
        body: JSON.stringify({ rangeDays: nextDays, linkId }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.error || 'Could not load range.');
        return;
      }
      const json = await res.json();
      const effectiveDays = Number(json.rangeDays || nextDays);
      setClampedDays(json.clamped || effectiveDays < nextDays ? effectiveDays : null);

      const dense = fillDenseSeries(
        Array.isArray(json.dailySeries) ? json.dailySeries : [],
        Math.min(effectiveDays, 365)
      );
      const nextDevices: NamedCount[] = Object.entries(
        (json.byDevice || {}) as Record<string, number>
      )
        .map(([label, count]) => ({ label, count: Number(count || 0) }))
        .sort((a, b) => b.count - a.count);

      const nextCountries: CountryScanStat[] = Array.isArray(json.locations)
        ? json.locations
        : Array.isArray(json.byCountry)
          ? json.byCountry.map((c: { country: string; scans: number }) => ({
              country: c.country,
              count: c.scans,
              cities: [],
            }))
          : [];

      const nextReferrers: NamedCount[] = Array.isArray(json.topReferrers)
        ? json.topReferrers
        : [];

      const nextRecent: RecentScanRow[] = Array.isArray(json.recentScans)
        ? json.recentScans.map((r: any) => ({
            id: r.id,
            scannedAt: r.scannedAt,
            country: r.country,
            city: r.city,
            device: r.device,
            referrer: r.referrer,
          }))
        : [];

      setState({
        totalScans: Number(json.totalScans ?? 0),
        dailySeries: dense,
        devices: nextDevices,
        countries: nextCountries,
        cities: Array.isArray(json.topCities) ? json.topCities : [],
        referrers: nextReferrers,
        recentScans: nextRecent,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setErrorMsg('Network error updating date range.');
    } finally {
      if (rangeAbortRef.current === controller) {
        setLoading(false);
      }
    }
  };

  const activeRangeMeta = useMemo(
    () => RANGE_OPTIONS.find((r) => r.days === (clampedDays ?? rangeDays)) || RANGE_OPTIONS[2],
    [rangeDays, clampedDays]
  );

  // For 90D / 1Y, aggregate into weekly/clean bars so the chart stays crisp & readable
  const displayBars = useMemo(() => {
    const src = state.dailySeries;
    if (src.length <= 45) return src;
    const chunkSize = src.length > 150 ? 7 : 3;
    const buckets: DailyBucket[] = [];
    for (let i = 0; i < src.length; i += chunkSize) {
      const slice = src.slice(i, i + chunkSize);
      buckets.push({
        date:
          slice.length > 1
            ? `${slice[0].date} → ${slice[slice.length - 1].date}`
            : slice[0].date,
        count: slice.reduce((sum, b) => sum + b.count, 0),
      });
    }
    return buckets;
  }, [state.dailySeries]);

  const maxDaily = Math.max(1, ...displayBars.map((d) => d.count));
  const peakDaily = Math.max(0, ...state.dailySeries.map((d) => d.count));
  const totalDevices = Math.max(
    1,
    state.devices.reduce((s, d) => s + d.count, 0)
  );

  return (
    <section
      id="inline-analytics"
      data-tour="ld-analytics"
      className="space-y-4 pt-4 border-t border-border"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="space-y-0.5">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-brand font-semibold">
            Inline Analytics
          </p>
          <h2 className="text-base sm:text-lg font-bold tracking-tight flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-brand" />
            <span>Where &amp; how this QR is scanned</span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-brand" />}
          {linkId && (
            <div
              role="group"
              aria-label="Analytics date range"
              className="inline-flex rounded-lg bg-surface-2 border border-border p-0.5"
            >
              {RANGE_OPTIONS.map((opt) => {
                const active = rangeDays === opt.days;
                return (
                  <button
                    key={opt.days}
                    type="button"
                    disabled={loading}
                    onClick={() => void handleRangeChange(opt.days)}
                    className={`h-7 px-2.5 rounded-md font-mono text-[10.5px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                      active
                        ? 'bg-brand text-brand-foreground shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {opt.short}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {clampedDays !== null && (
        <div className="px-3 py-2 rounded-lg bg-surface-1 border border-border flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <Lock className="w-3 h-3 text-brand shrink-0" />
            <span>
              Your plan includes up to <strong className="text-foreground">{clampedDays} days</strong> of history.
            </span>
          </span>
          <Link href="/pricing" className="text-brand font-semibold hover:underline">
            Upgrade for longer history →
          </Link>
        </div>
      )}

      {errorMsg && (
        <p className="text-xs text-destructive font-medium">{errorMsg}</p>
      )}

      {/* Real-data Upgrade Nudges for Free Users (zero fake locks) */}
      {!isProOrAbove && (() => {
        const hasIos = state.devices.some((d) => d.label.toLowerCase().includes('ios') && d.count > 0);
        const hasAndroid = state.devices.some((d) => d.label.toLowerCase().includes('android') && d.count > 0);
        const multiCountry = state.countries.length >= 2;
        if (!hasIos || !hasAndroid) {
          if (olderScansCount <= 0 && !multiCountry) return null;
        }
        return (
          <div className="space-y-2">
            {hasIos && hasAndroid && (
              <div className="px-3.5 py-2.5 rounded-xl bg-[#00E9A3]/10 border border-[#007A52]/25 dark:border-[#00E9A3]/30 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span className="inline-flex items-center gap-2 text-foreground">
                  <Sparkles className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3] shrink-0" />
                  <span>
                    Scanned on <strong>both iOS and Android</strong> — auto-route them to separate App Stores with Pro.
                  </span>
                </span>
                <Link href="/pricing?highlight=pro" className="text-[#007A52] dark:text-[#00E9A3] font-semibold hover:underline shrink-0">
                  Unlock Pro →
                </Link>
              </div>
            )}
            {olderScansCount > 0 && (
              <div className="px-3.5 py-2.5 rounded-xl bg-surface-1 border border-border flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span className="inline-flex items-center gap-2 text-muted-foreground">
                  <Lock className="w-3.5 h-3.5 text-brand shrink-0" />
                  <span>
                    You have <strong className="text-foreground">{olderScansCount.toLocaleString()} older scans</strong> waiting past your 7-day history window.
                  </span>
                </span>
                <Link href="/pricing?highlight=pro" className="text-[#007A52] dark:text-[#00E9A3] font-semibold hover:underline shrink-0">
                  Unlock 30 days →
                </Link>
              </div>
            )}
          </div>
        );
      })()}

      {/* Hybrid Vector World + OpenStreetMap State/Street Map */}
      <ScanWorldMap
        locations={state.countries}
        cities={state.cities}
        totalScans={state.totalScans}
        userTier={userTier}
        isAdmin={isAdmin}
      />

      {/* Daily Activity Bar Chart */}
      <div className="rounded-xl border border-border bg-surface-1 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">
            Daily Scan Activity ({activeRangeMeta.label})
          </h3>
          <div className="flex items-center gap-2.5 text-[11px] font-mono text-muted-foreground">
            <span>
              Total: <strong className="text-foreground">{state.totalScans.toLocaleString()}</strong>
            </span>
            <span>·</span>
            <span>Peak: {peakDaily} scans/day</span>
          </div>
        </div>

        <div className="h-36 flex items-end gap-1 pt-4">
          {displayBars.map((bucket) => {
            const pct = bucket.count > 0 ? Math.max(6, (bucket.count / maxDaily) * 100) : 2;
            return (
              <div
                key={bucket.date}
                title={`${bucket.date}: ${bucket.count} scan${bucket.count === 1 ? '' : 's'}`}
                className="flex-1 flex flex-col items-center justify-end h-full group min-w-0"
              >
                <div
                  style={{ height: `${pct}%` }}
                  className={`w-full rounded-t-sm transition-colors ${
                    bucket.count > 0
                      ? 'bg-[#2F6B4F] dark:bg-[#34D399] group-hover:opacity-80'
                      : 'bg-border/70'
                  }`}
                />
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground">
          <span>{state.dailySeries[0]?.date || ''}</span>
          <span>{state.dailySeries[state.dailySeries.length - 1]?.date || ''}</span>
        </div>
      </div>

      {/* 3 Breakdown Panels: Devices, Countries, Referrers */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {/* Device OS */}
        <div className="rounded-xl border border-border bg-surface-1 p-4 space-y-2.5">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-brand" />
            <span>Device OS</span>
          </h3>
          {state.devices.length === 0 ? (
            <p className="text-xs text-muted-foreground">No device data yet.</p>
          ) : (
            <div className="space-y-2.5">
              {state.devices.map((d) => {
                const pct = Math.round((d.count / totalDevices) * 100);
                return (
                  <div key={d.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="capitalize font-medium">{d.label}</span>
                      <span className="font-mono text-muted-foreground">
                        {d.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-surface-2 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#2F6B4F] dark:bg-[#34D399]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top Countries */}
        <div className="rounded-xl border border-border bg-surface-1 p-4 space-y-2.5">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Globe className="w-4 h-4 text-brand" />
            <span>Top Countries</span>
          </h3>
          {state.countries.length === 0 ? (
            <p className="text-xs text-muted-foreground">No country data yet.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {state.countries.slice(0, 6).map((c) => (
                <li key={c.country} className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">
                    {c.country}
                    {c.cities && c.cities.length > 0 && (
                      <span className="text-[10.5px] text-muted-foreground ml-1">
                        ({c.cities[0]})
                      </span>
                    )}
                  </span>
                  <span className="font-mono text-muted-foreground shrink-0">{c.count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Top Referrers (Plus+ attribution preview on lower tiers) */}
        <TierBlurPreview
          userTier={userTier}
          isAdmin={isAdmin}
          requiredTier="plus"
          title="Referrer attribution"
          description="See which websites, socials, and campaigns drive scans to this link."
          compact
          className="rounded-xl border border-border"
        >
        <div className="h-full rounded-xl border border-border bg-surface-1 p-4 space-y-2.5">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Compass className="w-4 h-4 text-brand" />
            <span>Referrers</span>
          </h3>
          {state.referrers.length === 0 ? (
            <p className="text-xs text-muted-foreground">Direct camera scans will appear here.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {state.referrers.slice(0, 6).map((r) => (
                <li key={r.label} className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{r.label}</span>
                  <span className="font-mono text-muted-foreground shrink-0">{r.count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        </TierBlurPreview>
      </div>

      {/* Recent Scan Log Table (zero raw IPs) */}
      <div className="rounded-xl border border-border bg-surface-1 overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex flex-wrap items-center justify-between gap-1.5">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Clock className="w-4 h-4 text-brand" />
            <span>Recent Scans ({state.recentScans.length})</span>
          </h3>
          <span className="text-[11px] font-mono text-muted-foreground">
            Latest {Math.max(20, state.recentScans.length)} events
          </span>
        </div>

        {state.recentScans.length === 0 ? (
          <p className="p-6 text-xs text-muted-foreground text-center">
            No scans recorded in this window. Share or scan this QR code to populate live activity and map pins.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-2 text-[10.5px] font-mono uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="py-2.5 px-4">Time</th>
                  <th className="py-2.5 px-4">Location</th>
                  <th className="py-2.5 px-4">Device</th>
                  <th className="py-2.5 px-4">Referrer</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {state.recentScans.map((row) => (
                  <tr key={row.id} className="hover:bg-surface-2/60 transition-colors">
                    <td suppressHydrationWarning className="py-2.5 px-4 font-mono text-muted-foreground whitespace-nowrap">
                      {new Date(row.scannedAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 font-medium whitespace-nowrap">
                      {[row.city, row.country].filter(Boolean).join(', ') || 'Unknown'}
                    </td>
                    <td className="py-2.5 px-4 capitalize text-muted-foreground whitespace-nowrap">
                      {row.device || 'Direct'}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-muted-foreground truncate max-w-[220px]">
                      {row.referrer || 'Camera / Direct'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
