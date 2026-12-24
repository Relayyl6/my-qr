'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { HowItWorksButton } from '@/components/ToolWalkthroughOverlay';
import {
  ArrowLeft,
  BarChart3,
  Globe,
  Smartphone,
  Calendar,
  Download,
  Sparkles,
  Table2,
  X,
  Lock,
} from 'lucide-react';

interface AnalyticsPayload {
  source?: 'daily_rollup' | 'raw_scan';
  isLowSample?: boolean;
  requestedDays?: number;
  clamped?: boolean;
  rangeDays: number;
  maxAllowedDays: number | null;
  csvMaxRows?: number | null;
  totalScans: number;
  lifetimeLinkScans?: number;
  microSaasScans?: number;
  totalLifetimeEngagements?: number;
  latestScanAt?: string | null;
  dailySeries: Array<{ date: string; scans: number }>;
  byDevice: Record<string, number>;
  byCountry: Array<{ country: string; scans: number }>;
}

const EMPTY_DATA: AnalyticsPayload = {
  rangeDays: 30,
  maxAllowedDays: 30,
  csvMaxRows: 100,
  totalScans: 0,
  dailySeries: [],
  byDevice: {},
  byCountry: [],
};

function formatDeviceLabel(raw: string): string {
  const k = raw.trim().toLowerCase();
  if (k === 'ios') return 'iOS';
  if (k === 'android') return 'Android';
  if (k === 'desktop') return 'Desktop';
  if (k === 'tablet') return 'Tablet';
  if (k === 'unknown' || !k) return 'Other';
  return k.charAt(0).toUpperCase() + k.slice(1);
}

function formatScans(count: number): string {
  return `${count.toLocaleString()} ${count === 1 ? 'scan' : 'scans'}`;
}

export default function AnalyticsHubPage() {
  const [tab, setTab] = useState<'overview' | 'insights'>('overview');
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');
  const [rangeDays, setRangeDays] = useState(30);
  const [linkIdFilter, setLinkIdFilter] = useState<string | null>(null);
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);


  useEffect(() => {
    if (typeof window === 'undefined') return;
    const link = new URLSearchParams(window.location.search).get('link');
    if (link) setLinkIdFilter(link);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setUnauthorized(false);
    setLoadError(null);

    const loadAnalytics = async (attempt = 0) => {
      try {
        const res = await fetch('/api/analytics/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          cache: 'no-store',
          body: JSON.stringify({ rangeDays, linkId: linkIdFilter || undefined }),
        });
        if (res.status === 401) {
          if (!cancelled) setUnauthorized(true);
          return;
        }
        if (!res.ok) {
          if (attempt === 0 && (res.status >= 500 || res.status === 429)) {
            await new Promise((r) => setTimeout(r, 450));
            if (!cancelled) await loadAnalytics(1);
            return;
          }
          const errJson = await res.json().catch(() => ({}));
          if (!cancelled) setLoadError(errJson.error || 'Could not load analytics right now.');
          return;
        }
        const json = (await res.json()) as AnalyticsPayload;
        if (!cancelled) {
          setUnauthorized(false);
          setLoadError(null);
          setData(json);
        }
      } catch {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 450));
          if (!cancelled) await loadAnalytics(1);
          return;
        }
        if (!cancelled) setLoadError('Network error loading analytics.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadAnalytics(0);

    return () => {
      cancelled = true;
    };
  }, [rangeDays, linkIdFilter, retryTick]);

  const clearLinkFilter = () => {
    setLinkIdFilter(null);
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      params.delete('link');
      const next = params.toString();
      window.history.replaceState(null, '', next ? `${window.location.pathname}?${next}` : window.location.pathname);
    }
  };

  const isEmpty = !loading && (!data || data.totalScans === 0);
  const display = data || { ...EMPTY_DATA, rangeDays };
  const visibleSeries = display.dailySeries.slice(-14);
  const maxVisibleScans = Math.max(1, ...visibleSeries.map((d) => d.scans));
  const peakDay = display.dailySeries.reduce<{ date: string; scans: number } | null>(
    (best, row) => (!best || row.scans > best.scans ? row : best),
    null
  );
  const sortedDevices = Object.entries(display.byDevice).sort((a, b) => b[1] - a[1]);
  const topDeviceEntry = sortedDevices[0];
  const canExport = !loading && !isEmpty && !unauthorized && !loadError;

  const handleExportCsv = () => {
    if (!canExport) return;
    const cap = display.csvMaxRows;
    const series = cap !== null && cap !== undefined ? display.dailySeries.slice(-cap) : display.dailySeries;
    const rows = [
      ['Date', 'Scans'].join(','),
      ...series.map((d) => `${d.date},${d.scans}`),
    ].join('\r\n');
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dynamicqr-analytics-${display.rangeDays}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="text-foreground px-4 py-4 sm:px-6 lg:px-8">
      <div className="w-full space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-border">
          <div className="flex items-center gap-2.5">
            <Link
              href="/#workspace"
              className="w-8 h-8 rounded-lg bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3 shrink-0"
              aria-label="Back to workspace"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground leading-none mb-0.5">
                Workspace / Analytics
              </p>
              <h1 className="text-lg font-bold tracking-tight leading-tight">Analytics Hub</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <HowItWorksButton toolId="analytics" />
            <Link
              href="/wrapped/me"
              className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3 h-3 text-brand" />
              <span>Your Wrapped</span>
            </Link>
            <label className="sr-only" htmlFor="analytics-range">
              Date range
            </label>
            <select
              id="analytics-range"
              value={rangeDays}
              onChange={(e) => setRangeDays(Number(e.target.value))}
              className="h-8 px-2.5 rounded-lg bg-surface-2 border border-border text-xs font-medium"
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
              <option value={365}>Last 12 months</option>
            </select>
            <button
              type="button"
              disabled={!canExport}
              onClick={handleExportCsv}
              className="h-8 px-3 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </header>

        {/* Overview | Insights Tab Row + Active Link Filter */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="tablist" aria-label="Analytics sections" className="flex items-center gap-1.5">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'overview'}
              onClick={() => setTab('overview')}
              className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'overview'
                  ? 'bg-brand text-brand-foreground'
                  : 'bg-surface-2 text-muted-foreground hover:text-foreground border border-border'
              }`}
            >
              Overview
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'insights'}
              onClick={() => setTab('insights')}
              className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                tab === 'insights'
                  ? 'bg-brand text-brand-foreground'
                  : 'bg-surface-2 text-muted-foreground hover:text-foreground border border-border'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>Insights</span>
            </button>
          </div>

          {linkIdFilter && (
            <div className="inline-flex items-center gap-1.5 px-2.5 h-7 rounded-full bg-brand/10 border border-brand/30 text-[11px] font-mono text-brand">
              <span>Link filter active</span>
              <button
                type="button"
                onClick={clearLinkFilter}
                aria-label="Clear link filter"
                className="p-0.5 rounded-full hover:bg-brand/20 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>

        {unauthorized && (
          <div className="p-4 rounded-xl bg-surface-1 border border-border flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-muted-foreground">Sign in to view your workspace analytics.</span>
            <Link
              href="/#workspace"
              className="h-8 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center"
            >
              Sign in
            </Link>
          </div>
        )}

        {loadError && !unauthorized && (
          <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-destructive font-medium">{loadError}</span>
            <button
              type="button"
              onClick={() => setRetryTick((t) => t + 1)}
              className="h-8 px-3 rounded-lg bg-surface-1 border border-border text-xs font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {!unauthorized && !loadError && (
          <>
            {data && (data.clamped || data.rangeDays < rangeDays) && (
              <div className="p-3 rounded-xl bg-surface-1 border border-border flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <Lock className="w-3.5 h-3.5 text-brand shrink-0" />
                  <span>
                    Showing the last <strong className="text-foreground">{data.rangeDays} days</strong> included on your current plan.
                  </span>
                </span>
                <Link href="/pricing" className="text-brand font-semibold hover:underline">
                  Upgrade for longer history →
                </Link>
              </div>
            )}

            {loading && !data ? (
              <div className="space-y-4 animate-pulse">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="rounded-xl bg-surface-1 border border-border p-4 h-24" />
                  ))}
                </div>
                <div className="rounded-xl bg-surface-1 border border-border p-4 h-56" />
              </div>
            ) : (
              <>
                {isEmpty && (
                  <div className="p-3.5 rounded-xl bg-surface-1 border border-border flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                    <div>
                      {display.totalLifetimeEngagements && display.totalLifetimeEngagements > 0 ? (
                        <span>
                          No scans recorded in the last {display.rangeDays} days. You have{' '}
                          <strong className="text-foreground">{display.totalLifetimeEngagements.toLocaleString()} lifetime engagements</strong>{' '}
                          ({(display.lifetimeLinkScans ?? 0).toLocaleString()} QR links &middot; {(display.microSaasScans ?? 0).toLocaleString()} storefronts/vCards)
                          {display.latestScanAt ? ` · last scan ${new Date(display.latestScanAt).toLocaleDateString()}` : ''}.
                        </span>
                      ) : (
                        <span>
                          No scans recorded in the last {display.rangeDays} days yet. Scan activity appears here automatically once your QR codes or short links receive traffic.
                        </span>
                      )}
                    </div>
                    {display.totalLifetimeEngagements &&
                      display.totalLifetimeEngagements > 0 &&
                      rangeDays < 365 &&
                      (display.maxAllowedDays === null || display.maxAllowedDays > display.rangeDays) && (
                        <button
                          type="button"
                          onClick={() => setRangeDays(365)}
                          className="h-8 px-3 rounded-lg bg-brand text-brand-foreground text-xs font-semibold shrink-0 cursor-pointer"
                        >
                          View 12 months
                        </button>
                      )}
                  </div>
                )}

                {display.isLowSample && !isEmpty && (
                  <div className="p-3 rounded-xl bg-warning/10 border border-warning/30 text-xs text-foreground">
                    Low sample size ({formatScans(display.totalScans)}). Percentages and location trends stabilize once you pass 5 scans.
                  </div>
                )}

                {tab === 'insights' ? (
                  <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-1.5">
                      <span className="text-[10px] font-mono uppercase text-brand font-semibold">Peak Momentum</span>
                      <p className="text-sm font-bold">
                        {peakDay ? `${peakDay.date} (${formatScans(peakDay.scans)})` : 'Waiting for first scans'}
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Schedule time-based routing swaps ahead of your busiest day to capture peak intent.
                      </p>
                    </div>
                    <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-1.5">
                      <span className="text-[10px] font-mono uppercase text-brand font-semibold">Device Split</span>
                      <p className="text-sm font-bold">
                        {topDeviceEntry
                          ? `${formatDeviceLabel(topDeviceEntry[0])} (${formatScans(topDeviceEntry[1])})`
                          : 'No device data yet'}
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Use OS-aware rules to send iOS and Android scanners to their native app or checkout flow.
                      </p>
                    </div>
                    <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-1.5">
                      <span className="text-[10px] font-mono uppercase text-brand font-semibold">Data Window</span>
                      <p className="text-sm font-bold">
                        {display.source === 'daily_rollup' ? 'Daily scan rollups' : 'Live scan stream'}
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Privacy-first analytics respecting your plan retention window ({display.rangeDays} days).
                      </p>
                    </div>
                  </section>
                ) : (
                  <>
                    {/* KPI Strip */}
                    <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-1">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                          <BarChart3 className="w-3.5 h-3.5 text-brand" />
                          Period Engagements ({display.rangeDays}d)
                        </span>
                        <p className="text-2xl font-bold">{display.totalScans.toLocaleString()}</p>
                        {typeof display.totalLifetimeEngagements === 'number' && display.totalLifetimeEngagements > 0 && (
                          <p className="text-[11px] text-muted-foreground font-mono">
                            {display.totalLifetimeEngagements.toLocaleString()} lifetime ({(display.lifetimeLinkScans ?? 0).toLocaleString()} QR &middot; {(display.microSaasScans ?? 0).toLocaleString()} pages)
                          </p>
                        )}
                      </div>
                      <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-1">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 text-brand" />
                          Top Location
                        </span>
                        <p className="text-2xl font-bold">{display.byCountry[0]?.country || '—'}</p>
                      </div>
                      <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-1">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-brand" />
                          Active Window
                        </span>
                        <p className="text-2xl font-bold">{display.rangeDays}d</p>
                      </div>
                    </section>

                    {/* Daily Series with Chart | Table toggle */}
                    <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h2 className="text-sm font-bold">Engagements over time</h2>
                          {viewMode === 'chart' && display.dailySeries.length > 14 && (
                            <p className="text-[11px] text-muted-foreground">Showing the latest 14 active days. Switch to Table for the full series.</p>
                          )}
                        </div>
                        <div className="inline-flex rounded-lg bg-surface-2 border border-border p-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setViewMode('chart')}
                            className={`h-7 px-2.5 rounded-md text-xs font-semibold cursor-pointer ${
                              viewMode === 'chart' ? 'bg-surface-1 text-foreground shadow-2xs' : 'text-muted-foreground'
                            }`}
                          >
                            Chart
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewMode('table')}
                            className={`h-7 px-2.5 rounded-md text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                              viewMode === 'table' ? 'bg-surface-1 text-foreground shadow-2xs' : 'text-muted-foreground'
                            }`}
                          >
                            <Table2 className="w-3 h-3" />
                            <span>Table</span>
                          </button>
                        </div>
                      </div>

                      {viewMode === 'chart' ? (
                        visibleSeries.length === 0 ? (
                          <div className="h-40 flex items-center justify-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                            No daily scan bars for this {display.rangeDays}d window.
                          </div>
                        ) : (
                          <div className="overflow-x-auto pb-1">
                            <div className="flex items-end gap-2 h-44 pt-2 min-w-full">
                              {visibleSeries.map((pt) => {
                                const pct = Math.max(8, Math.round((pt.scans / maxVisibleScans) * 100));
                                return (
                                  <div
                                    key={pt.date}
                                    className="flex-1 min-w-[28px] flex flex-col items-center gap-1.5 h-full"
                                  >
                                    <span className="text-[10px] font-mono text-foreground shrink-0">{pt.scans}</span>
                                    <div className="w-full flex-1 flex items-end justify-center min-h-0">
                                      <div
                                        className="w-full max-w-[36px] rounded-t-md bg-brand/85 transition-all"
                                        style={{ height: `${pct}%` }}
                                        title={`${pt.date}: ${formatScans(pt.scans)}`}
                                      />
                                    </div>
                                    <span className="text-[10px] font-mono text-muted-foreground whitespace-nowrap shrink-0">
                                      {pt.date.slice(-5)}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )
                      ) : display.dailySeries.length === 0 ? (
                        <div className="h-32 flex items-center justify-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                          No daily rows recorded for this {display.rangeDays}d window.
                        </div>
                      ) : (
                        <div className="overflow-x-auto max-h-72 overflow-y-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="border-b border-border text-muted-foreground font-mono uppercase">
                              <tr>
                                <th className="py-2 pr-4">Date</th>
                                <th className="py-2 text-right">Scans</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/60">
                              {display.dailySeries.map((pt) => (
                                <tr key={pt.date}>
                                  <td className="py-2 pr-4 font-mono">{pt.date}</td>
                                  <td className="py-2 text-right font-mono font-semibold">{pt.scans.toLocaleString()}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </section>

                    {/* Device & Country Grid */}
                    <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                        <h2 className="text-sm font-bold flex items-center gap-1.5">
                          <Smartphone className="w-3.5 h-3.5 text-brand" />
                          <span>By Device</span>
                        </h2>
                        {sortedDevices.length === 0 ? (
                          <p className="text-xs text-muted-foreground py-2">No device breakdown recorded in this window.</p>
                        ) : (
                          <ul className="space-y-1.5 text-xs">
                            {sortedDevices.map(([dev, count]) => (
                              <li key={dev} className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
                                <span>{formatDeviceLabel(dev)}</span>
                                <span className="font-mono font-semibold">{count.toLocaleString()}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                        <h2 className="text-sm font-bold flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 text-brand" />
                          <span>By Location</span>
                        </h2>
                        {display.byCountry.length === 0 ? (
                          <p className="text-xs text-muted-foreground py-2">No country breakdown recorded in this window.</p>
                        ) : (
                          <ul className="space-y-1.5 text-xs">
                            {display.byCountry.map((row) => (
                              <li key={row.country} className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
                                <span>{row.country}</span>
                                <span className="font-mono font-semibold">{row.scans.toLocaleString()}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </section>
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
