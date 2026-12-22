'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BarChart3, Globe, Smartphone, Calendar, Download, Sparkles, Table2 } from 'lucide-react';

interface AnalyticsPayload {
  source?: 'daily_rollup' | 'raw_scan';
  isLowSample?: boolean;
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
  rangeDays: 7,
  maxAllowedDays: 30,
  csvMaxRows: 100,
  totalScans: 0,
  dailySeries: [],
  byDevice: {},
  byCountry: [],
};

export default function AnalyticsHubPage() {
  const [tab, setTab] = useState<'overview' | 'insights'>('overview');
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');
  const [rangeDays, setRangeDays] = useState(30);
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setUnauthorized(false);
    setLoadError(null);
    const params = new URLSearchParams(window.location.search);
    const linkId = params.get('link') || undefined;

    const loadAnalytics = async (attempt = 0) => {
      try {
        const res = await fetch('/api/analytics/query', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          cache: 'no-store',
          body: JSON.stringify({ rangeDays, linkId }),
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
  }, [rangeDays, retryTick]);

  const isEmpty = !loading && (!data || data.totalScans === 0);
  const display = data || { ...EMPTY_DATA, rangeDays };
  const maxDayScans = Math.max(1, ...display.dailySeries.map((d) => d.scans));
  const peakDay = display.dailySeries.reduce<{ date: string; scans: number } | null>(
    (best, row) => (!best || row.scans > best.scans ? row : best),
    null
  );
  const topDeviceEntry = Object.entries(display.byDevice).sort((a, b) => b[1] - a[1])[0];

  const handleExportCsv = () => {
    if (isEmpty) return;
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
    a.download = `dynamicqr-analytics-${rangeDays}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-6 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <Link
              href="/#workspace"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3"
              aria-label="Back to workspace"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                Workspace / Analytics
              </p>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Analytics Hub</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/wrapped/2026"
              className="min-h-[44px] px-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-brand" />
              <span>Wrapped Story</span>
            </Link>
            <label className="sr-only" htmlFor="analytics-range">
              Date range
            </label>
            <select
              id="analytics-range"
              value={rangeDays}
              onChange={(e) => setRangeDays(Number(e.target.value))}
              className="min-h-[44px] px-3 rounded-xl bg-surface-2 border border-border text-sm font-medium"
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
              <option value={365}>Last 12 months</option>
            </select>
            <button
              type="button"
              disabled={isEmpty}
              onClick={handleExportCsv}
              className="min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
          </div>
        </header>

        {/* Overview | Insights Tab Row (Workstream T) */}
        <div role="tablist" aria-label="Analytics sections" className="flex items-center gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'overview'}
            onClick={() => setTab('overview')}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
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
            className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'insights'
                ? 'bg-brand text-brand-foreground'
                : 'bg-surface-2 text-muted-foreground hover:text-foreground border border-border'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Insights</span>
          </button>
        </div>

        {unauthorized && (
          <div className="p-4 rounded-2xl bg-surface-2 border border-border flex flex-wrap items-center justify-between gap-3 text-sm">
            <span>Sign in to view your workspace analytics.</span>
            <Link
              href="/#workspace"
              className="min-h-[38px] px-4 rounded-xl bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center"
            >
              Sign in
            </Link>
          </div>
        )}

        {loadError && !unauthorized && (
          <div className="p-4 rounded-2xl bg-destructive/10 border border-destructive/30 flex flex-wrap items-center justify-between gap-3 text-sm">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => setRetryTick((t) => t + 1)}
              className="min-h-[38px] px-4 rounded-xl bg-surface-1 border border-border text-xs font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {isEmpty && !unauthorized && !loadError && (
          <div className="p-4 rounded-2xl bg-surface-2 border border-border flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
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
                  No scans recorded in the last {display.rangeDays} days yet. Live scan telemetry appears here automatically once your QR codes or short links receive traffic.
                </span>
              )}
            </div>
            {display.totalLifetimeEngagements && display.totalLifetimeEngagements > 0 && rangeDays < 365 && (
              <button
                type="button"
                onClick={() => setRangeDays(365)}
                className="min-h-[38px] px-3.5 rounded-xl bg-brand text-brand-foreground text-xs font-semibold shrink-0 cursor-pointer"
              >
                View 12 months
              </button>
            )}
          </div>
        )}

        {display.isLowSample && !isEmpty && (
          <div className="p-3.5 rounded-2xl bg-warning/10 border border-warning/30 text-xs text-foreground">
            Low sample size ({display.totalScans} scans). Percentages and country trends stabilize once you pass 5 scans.
          </div>
        )}

        {tab === 'insights' ? (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-surface-1 border border-border p-5 space-y-2">
              <span className="text-xs font-mono uppercase text-brand font-semibold">Peak Momentum</span>
              <p className="text-base font-bold">
                {peakDay ? `${peakDay.date} (${peakDay.scans} scans)` : 'Waiting for first scans'}
              </p>
              <p className="text-xs text-muted-foreground">
                Schedule time-based routing swaps ahead of your busiest day to capture peak intent.
              </p>
            </div>
            <div className="rounded-2xl bg-surface-1 border border-border p-5 space-y-2">
              <span className="text-xs font-mono uppercase text-brand font-semibold">Device Split</span>
              <p className="text-base font-bold capitalize">
                {topDeviceEntry ? `${topDeviceEntry[0]} (${topDeviceEntry[1]} scans)` : 'No device data yet'}
              </p>
              <p className="text-xs text-muted-foreground">
                Use OS-aware rules to send iOS and Android scanners to their native app or checkout flow.
              </p>
            </div>
            <div className="rounded-2xl bg-surface-1 border border-border p-5 space-y-2">
              <span className="text-xs font-mono uppercase text-brand font-semibold">Data Source</span>
              <p className="text-base font-bold">
                {display.source === 'daily_rollup' ? 'Pre-aggregated rollups' : 'Live scan ledger'}
              </p>
              <p className="text-xs text-muted-foreground">
                Zero-cookie edge telemetry respecting your plan retention window ({display.rangeDays}d).
              </p>
            </div>
          </section>
        ) : (
          <>
            {/* KPI Strip */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-surface-1 border border-border p-5 space-y-1">
                <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5 text-brand" />
                  Period Engagements ({display.rangeDays}d)
                </span>
                <p className="text-3xl font-bold">{display.totalScans.toLocaleString()}</p>
                {typeof display.totalLifetimeEngagements === 'number' && display.totalLifetimeEngagements > 0 && (
                  <p className="text-xs text-muted-foreground font-mono">
                    {display.totalLifetimeEngagements.toLocaleString()} lifetime ({(display.lifetimeLinkScans ?? 0).toLocaleString()} QR &middot; {(display.microSaasScans ?? 0).toLocaleString()} pages)
                  </p>
                )}
              </div>
              <div className="rounded-2xl bg-surface-1 border border-border p-5 space-y-1">
                <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-brand" />
                  Top Location
                </span>
                <p className="text-3xl font-bold">{display.byCountry[0]?.country || '—'}</p>
              </div>
              <div className="rounded-2xl bg-surface-1 border border-border p-5 space-y-1">
                <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-brand" />
                  Active Window
                </span>
                <p className="text-3xl font-bold">{display.rangeDays}d</p>
              </div>
            </section>

            {/* Daily Series with Chart | Table toggle */}
            <section className="rounded-2xl bg-surface-1 border border-border p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">Engagements over time</h2>
                <div className="inline-flex rounded-xl bg-surface-2 border border-border p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('chart')}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                      viewMode === 'chart' ? 'bg-surface-1 text-foreground shadow-2xs' : 'text-muted-foreground'
                    }`}
                  >
                    Chart
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      viewMode === 'table' ? 'bg-surface-1 text-foreground shadow-2xs' : 'text-muted-foreground'
                    }`}
                  >
                    <Table2 className="w-3.5 h-3.5" />
                    <span>Table</span>
                  </button>
                </div>
              </div>

              {viewMode === 'chart' ? (
                display.dailySeries.length === 0 ? (
                  <div className="h-44 flex items-center justify-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                    No daily scan bars for this {display.rangeDays}d window.
                  </div>
                ) : (
                  <div className="grid grid-flow-col auto-cols-fr gap-2 items-end h-44 pt-4">
                    {display.dailySeries.slice(-14).map((pt) => (
                      <div key={pt.date} className="flex flex-col items-center gap-2 h-full justify-end min-w-0">
                        <span className="text-[10px] font-mono text-foreground">{pt.scans}</span>
                        <div
                          className="w-full max-w-[44px] rounded-t-lg bg-brand/85 transition-all"
                          style={{ height: `${Math.max(8, Math.round((pt.scans / maxDayScans) * 100))}%` }}
                          title={`${pt.date}: ${pt.scans} scans`}
                        />
                        <span className="text-[10px] font-mono text-muted-foreground truncate max-w-full">
                          {pt.date.slice(-5)}
                        </span>
                      </div>
                    ))}
                  </div>
                )
              ) : (
                <div className="overflow-x-auto">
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
                          <td className="py-2 text-right font-mono font-semibold">{pt.scans}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Device & Country Grid */}
            <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-surface-1 border border-border p-5 space-y-3">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-brand" />
                  <span>By Device</span>
                </h2>
                <ul className="space-y-2 text-sm">
                  {Object.entries(display.byDevice).map(([dev, count]) => (
                    <li key={dev} className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
                      <span className="capitalize">{dev}</span>
                      <span className="font-mono font-semibold">{count}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl bg-surface-1 border border-border p-5 space-y-3">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <Globe className="w-4 h-4 text-brand" />
                  <span>By Location</span>
                </h2>
                <ul className="space-y-2 text-sm">
                  {display.byCountry.map((row) => (
                    <li key={row.country} className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
                      <span>{row.country}</span>
                      <span className="font-mono font-semibold">{row.scans}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
