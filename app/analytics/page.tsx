'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BarChart3, Globe, Smartphone, Calendar, Download } from 'lucide-react';

interface AnalyticsPayload {
  rangeDays: number;
  maxAllowedDays: number;
  totalScans: number;
  dailySeries: Array<{ date: string; scans: number }>;
  byDevice: Record<string, number>;
  byCountry: Array<{ country: string; scans: number }>;
}

const SAMPLE_DATA: AnalyticsPayload = {
  rangeDays: 7,
  maxAllowedDays: 30,
  totalScans: 205,
  dailySeries: [
    { date: 'Day 1', scans: 24 },
    { date: 'Day 2', scans: 31 },
    { date: 'Day 3', scans: 19 },
    { date: 'Day 4', scans: 42 },
    { date: 'Day 5', scans: 35 },
    { date: 'Day 6', scans: 28 },
    { date: 'Day 7', scans: 26 },
  ],
  byDevice: { ios: 112, android: 78, desktop: 15 },
  byCountry: [
    { country: 'NG', scans: 148 },
    { country: 'GB', scans: 34 },
    { country: 'US', scans: 23 },
  ],
};

export default function AnalyticsHubPage() {
  const [rangeDays, setRangeDays] = useState(7);
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams(window.location.search);
    const linkId = params.get('link') || undefined;

    fetch('/api/analytics/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rangeDays, linkId }),
    })
      .then(async (res) => {
        if (res.status === 401) {
          if (!cancelled) setUnauthorized(true);
          return;
        }
        const json = (await res.json()) as AnalyticsPayload;
        if (!cancelled) setData(json);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [rangeDays]);

  const isSample = !loading && (!data || data.totalScans === 0);
  const display = isSample ? SAMPLE_DATA : data!;
  const maxDayScans = Math.max(1, ...display.dailySeries.map((d) => d.scans));

  const handleExportCsv = () => {
    if (isSample) return;
    const rows = [
      ['Date', 'Scans'].join(','),
      ...display.dailySeries.map((d) => `${d.date},${d.scans}`),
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

          <div className="flex items-center gap-2">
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
              disabled={isSample}
              onClick={handleExportCsv}
              className="min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export CSV</span>
            </button>
          </div>
        </header>

        {unauthorized && (
          <div className="p-4 rounded-2xl bg-surface-2 border border-border text-sm">
            Sign in to view your workspace analytics. Showing sample data below.
          </div>
        )}

        {isSample && !unauthorized && (
          <div className="p-3.5 rounded-2xl bg-surface-2 border border-border text-xs text-muted-foreground flex items-center justify-between gap-3">
            <span>
              <strong className="text-foreground">Sample data preview:</strong> No scans recorded in
              this window yet. Real metrics appear automatically after your first scan.
            </span>
          </div>
        )}

        {/* KPI Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-surface-1 border border-border p-5 space-y-1">
            <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-brand" />
              Total Engagements
            </span>
            <p className="text-3xl font-bold">{display.totalScans.toLocaleString()}</p>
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

        {/* Daily Series */}
        <section className="rounded-2xl bg-surface-1 border border-border p-5 space-y-4">
          <h2 className="text-sm font-semibold">Engagements over time</h2>
          <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4">
            {display.dailySeries.slice(-7).map((pt) => (
              <div key={pt.date} className="flex flex-col items-center gap-2 h-full justify-end">
                <div
                  className="w-full max-w-[44px] rounded-t-lg bg-brand/85 transition-all"
                  style={{ height: `${Math.max(8, Math.round((pt.scans / maxDayScans) * 100))}%` }}
                  title={`${pt.date}: ${pt.scans} scans`}
                />
                <span className="text-[11px] font-mono text-muted-foreground truncate max-w-full">
                  {pt.date.slice(-5)}
                </span>
              </div>
            ))}
          </div>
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
      </div>
    </div>
  );
}
