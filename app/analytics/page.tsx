'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { HowItWorksButton } from '@/components/ToolWalkthroughOverlay';
import ScanWorldMap, { type CountryScanStat } from '@/components/links/ScanWorldMap';
import TierBlurPreview from '@/components/TierBlurPreview';
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Clock,
  Contact,
  Download,
  ExternalLink,
  GitBranch,
  Globe,
  KeyRound,
  Layers,
  Link2,
  Lock,
  Mail,
  MapPin,
  QrCode,
  Radio,
  Smartphone,
  Sparkles,
  Store,
  Table2,
  Webhook,
  Wifi,
  X,
} from 'lucide-react';

interface TopLinkRow {
  id: string;
  shortCode: string;
  label: string;
  scanCount: number;
  published: boolean;
  isArchived: boolean;
  rulesCount: number;
  aliasesCount: number;
  lastScannedAt: string | null;
}

interface RecentScanRow {
  id: string;
  scannedAt: string;
  country: string | null;
  city: string | null;
  device: string | null;
  referrer: string | null;
  linkId: string;
  linkLabel: string;
  shortCode: string;
  ruleFired: boolean;
}

interface WorkspaceDoings {
  linksTotal: number;
  linksLive: number;
  linksPaused: number;
  routingRules: number;
  aliases: number;
  pagesTotal: number;
  pagesLive: number;
  pagesDraft: number;
  mailLists: number;
  mailSubscribers: number;
  campaignsSent: number;
  emailsSent: number;
  domainsTotal: number;
  domainsVerified: number;
  leadsTotal: number;
  apiKeysActive: number;
  webhooksActive: number;
}

interface ActivityEntry {
  id: string;
  action: string;
  resourceType: string;
  actorType: string;
  actorLabel: string;
  createdAt: string;
}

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
  locations?: CountryScanStat[];
  topCities?: Array<{ city: string; country: string; count: number }>;
  topReferrers?: Array<{ label: string; count: number }>;
  byHour?: number[];
  byWeekday?: number[];
  ruleHits?: { direct: number; routed: number };
  topLinks?: TopLinkRow[];
  recentScans?: RecentScanRow[];
  microSaasBreakdown?: Array<{ type: string; count: number; scans: number }>;
  workspaceDoings?: WorkspaceDoings;
  activityFeed?: ActivityEntry[];
}

const EMPTY_DATA: AnalyticsPayload = {
  rangeDays: 30,
  maxAllowedDays: 30,
  csvMaxRows: 100,
  totalScans: 0,
  dailySeries: [],
  byDevice: {},
  byCountry: [],
  locations: [],
  topCities: [],
  topReferrers: [],
  byHour: Array.from({ length: 24 }, () => 0),
  byWeekday: Array.from({ length: 7 }, () => 0),
  ruleHits: { direct: 0, routed: 0 },
  topLinks: [],
  recentScans: [],
  microSaasBreakdown: [],
  activityFeed: [],
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatDeviceLabel(raw: string): string {
  const k = raw.trim().toLowerCase();
  if (k === 'ios') return 'iOS';
  if (k === 'android') return 'Android';
  if (k === 'desktop') return 'Desktop';
  if (k === 'tablet') return 'Tablet';
  if (k === 'unknown' || !k) return 'Other';
  return k.charAt(0).toUpperCase() + k.slice(1);
}

function formatMsType(raw: string): { label: string; icon: typeof Store } {
  const t = raw.toLowerCase();
  if (t.includes('menu') || t.includes('profile') || t.includes('store')) {
    return { label: 'Business Profiles / Menus', icon: Store };
  }
  if (t.includes('vcard') || t.includes('card')) {
    return { label: 'Digital vCards', icon: Contact };
  }
  if (t.includes('wifi')) {
    return { label: 'Guest Wi-Fi QR', icon: Wifi };
  }
  if (t.includes('short')) {
    return { label: 'Branded Short Links', icon: Link2 };
  }
  return { label: raw.replace(/_/g, ' '), icon: Layers };
}

function formatScans(count: number): string {
  return `${count.toLocaleString()} ${count === 1 ? 'scan' : 'scans'}`;
}

function formatRelative(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleDateString();
}

export default function AnalyticsHubPage() {
  const [tab, setTab] = useState<'overview' | 'activity' | 'scans' | 'insights'>('overview');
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
      window.history.replaceState(
        null,
        '',
        next ? `${window.location.pathname}?${next}` : window.location.pathname
      );
    }
  };

  const display = data || { ...EMPTY_DATA, rangeDays };
  const derivedTier: 'free' | 'pro' | 'plus' | 'ultra' =
    display.maxAllowedDays === null || (display.maxAllowedDays ?? 0) >= 365
      ? 'ultra'
      : (display.maxAllowedDays ?? 0) >= 90
      ? 'plus'
      : (display.maxAllowedDays ?? 0) >= 30
      ? 'pro'
      : 'free';
  const isEmpty = !loading && (!data || data.totalScans === 0);
  const visibleSeries = display.dailySeries.slice(-30);
  const maxVisibleScans = Math.max(1, ...visibleSeries.map((d) => d.scans));
  const totalDeviceScans = useMemo(
    () => Math.max(1, Object.values(display.byDevice).reduce((a, b) => a + b, 0)),
    [display.byDevice]
  );
  const sortedDevices = useMemo(
    () => Object.entries(display.byDevice).sort((a, b) => b[1] - a[1]),
    [display.byDevice]
  );
  const topDeviceEntry = sortedDevices[0];
  const peakDay = display.dailySeries.reduce<{ date: string; scans: number } | null>(
    (best, row) => (!best || row.scans > best.scans ? row : best),
    null
  );

  const byHour = display.byHour || Array.from({ length: 24 }, () => 0);
  const maxHour = Math.max(1, ...byHour);
  const peakHourIdx = byHour.reduce((best, v, i, arr) => (v > arr[best] ? i : best), 0);
  const hasHourlyData = byHour.some((v) => v > 0);

  const byWeekday = display.byWeekday || Array.from({ length: 7 }, () => 0);
  const maxWeekday = Math.max(1, ...byWeekday);
  const peakWeekdayIdx = byWeekday.reduce((best, v, i, arr) => (v > arr[best] ? i : best), 0);

  const mapLocations: CountryScanStat[] = useMemo(() => {
    if (display.locations && display.locations.length > 0) return display.locations;
    return display.byCountry.map((c) => ({ country: c.country, count: c.scans, cities: [] }));
  }, [display.locations, display.byCountry]);

  const doings = display.workspaceDoings;
  const totalLeadsAndSubs = (doings?.leadsTotal || 0) + (doings?.mailSubscribers || 0);
  const totalAssets =
    (doings?.linksTotal || 0) +
    (doings?.pagesTotal || 0) +
    (display.microSaasBreakdown?.reduce((s, m) => s + m.count, 0) || 0);

  const ruleTotal = (display.ruleHits?.direct || 0) + (display.ruleHits?.routed || 0);
  const routedPct = ruleTotal > 0 ? Math.round(((display.ruleHits?.routed || 0) / ruleTotal) * 100) : 0;

  const canExport = !loading && !isEmpty && !unauthorized && !loadError;

  const handleExportCsv = () => {
    if (!canExport) return;
    const cap = display.csvMaxRows;
    const series =
      cap !== null && cap !== undefined ? display.dailySeries.slice(-cap) : display.dailySeries;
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

  const tabBtnClass = (active: boolean) =>
    `h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
      active
        ? 'bg-brand text-brand-foreground'
        : 'bg-surface-2 text-muted-foreground hover:text-foreground border border-border'
    }`;

  return (
    <div className="text-foreground px-4 py-4 sm:px-6 lg:px-8">
      <div className="w-full space-y-4 pb-12">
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
              <h1 className="text-base sm:text-lg font-bold tracking-tight leading-tight">
                Analytics Hub
              </h1>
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
            {display.csvMaxRows !== null && display.csvMaxRows !== undefined && display.csvMaxRows <= 100 && (
              <Link
                href="/pricing?highlight=plus"
                className="h-8 px-2.5 rounded-lg border border-[#007A52]/25 dark:border-[#00E9A3]/30 bg-[#00E9A3]/10 text-[#007A52] dark:text-[#00E9A3] text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-[#00E9A3]/18 transition-colors"
                title="Upgrade to Plus for 1,000+ row CSV exports"
              >
                <Lock className="w-3 h-3" />
                <span>1,000+ rows on Plus</span>
              </Link>
            )}
          </div>
        </header>

        {/* Tab Row + Active Link Filter */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="tablist" aria-label="Analytics sections" className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
            <button type="button" role="tab" aria-selected={tab === 'overview'} onClick={() => setTab('overview')} className={tabBtnClass(tab === 'overview')}>
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Overview &amp; Map</span>
            </button>
            <button type="button" role="tab" aria-selected={tab === 'activity'} onClick={() => setTab('activity')} className={tabBtnClass(tab === 'activity')}>
              <Activity className="w-3.5 h-3.5" />
              <span>Activity &amp; Doings</span>
            </button>
            <button type="button" role="tab" aria-selected={tab === 'scans'} onClick={() => setTab('scans')} className={tabBtnClass(tab === 'scans')}>
              <Radio className="w-3.5 h-3.5" />
              <span>Live Scans ({display.recentScans?.length || 0})</span>
            </button>
            <button type="button" role="tab" aria-selected={tab === 'insights'} onClick={() => setTab('insights')} className={tabBtnClass(tab === 'insights')}>
              <Sparkles className="w-3.5 h-3.5" />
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
              <div className="p-2.5 rounded-xl bg-surface-1 border border-border flex flex-wrap items-center justify-between gap-2 text-xs">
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
              <div className="space-y-3.5 animate-pulse">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="rounded-xl bg-surface-1 border border-border p-3 h-20" />
                  ))}
                </div>
                <div className="rounded-xl bg-surface-1 border border-border p-4 h-72" />
              </div>
            ) : (
              <>
                {isEmpty && tab === 'overview' && (
                  <div className="p-3 rounded-xl bg-surface-1 border border-border flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                    <span>
                      {display.totalLifetimeEngagements && display.totalLifetimeEngagements > 0 ? (
                        <>
                          No scans in the last {display.rangeDays}d. Lifetime:{' '}
                          <strong className="text-foreground">{display.totalLifetimeEngagements.toLocaleString()}</strong>{' '}
                          ({(display.lifetimeLinkScans ?? 0).toLocaleString()} QR · {(display.microSaasScans ?? 0).toLocaleString()} profiles/vCards)
                          {display.latestScanAt ? ` · last scan ${new Date(display.latestScanAt).toLocaleDateString()}` : ''}.
                        </>
                      ) : (
                        <>
                          No scans recorded in the last {display.rangeDays}d yet. Share a QR code to populate the live map and stream.
                        </>
                      )}
                    </span>
                    {display.totalLifetimeEngagements &&
                      display.totalLifetimeEngagements > 0 &&
                      rangeDays < 365 &&
                      (display.maxAllowedDays === null || display.maxAllowedDays > display.rangeDays) && (
                        <button
                          type="button"
                          onClick={() => setRangeDays(365)}
                          className="h-7 px-3 rounded-lg bg-brand text-brand-foreground text-xs font-semibold shrink-0 cursor-pointer"
                        >
                          View 12 months
                        </button>
                      )}
                  </div>
                )}

                {display.isLowSample && !isEmpty && tab === 'overview' && (
                  <div className="p-2.5 rounded-xl bg-warning/10 border border-warning/30 text-[11.5px] text-foreground">
                    Low sample size ({formatScans(display.totalScans)}). Percentages and location trends stabilize past 5 scans.
                  </div>
                )}

                {/* Compact 6-card KPI Strip always visible */}
                <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  <div className="rounded-xl bg-surface-1 border border-border p-3">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
                      Period ({display.rangeDays}d)
                    </span>
                    <strong className="text-xl font-bold tabular-nums mt-0.5 block">
                      {display.totalScans.toLocaleString()}
                    </strong>
                  </div>
                  <div className="rounded-xl bg-surface-1 border border-border p-3">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
                      Lifetime Scans
                    </span>
                    <strong className="text-xl font-bold tabular-nums mt-0.5 block">
                      {(display.totalLifetimeEngagements ?? 0).toLocaleString()}
                    </strong>
                  </div>
                  <div className="rounded-xl bg-surface-1 border border-border p-3">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
                      Countries
                    </span>
                    <strong className="text-xl font-bold tabular-nums mt-0.5 block">
                      {mapLocations.length}
                    </strong>
                  </div>
                  <div className="rounded-xl bg-surface-1 border border-border p-3">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
                      Top Device
                    </span>
                    <strong className="text-sm font-bold mt-1.5 block truncate">
                      {topDeviceEntry ? formatDeviceLabel(topDeviceEntry[0]) : '—'}
                    </strong>
                  </div>
                  <div className="rounded-xl bg-surface-1 border border-border p-3">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
                      Active Assets
                    </span>
                    <strong className="text-xl font-bold tabular-nums mt-0.5 block">
                      {totalAssets}
                    </strong>
                  </div>
                  <div className="rounded-xl bg-surface-1 border border-border p-3">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
                      Leads &amp; Subs
                    </span>
                    <strong className="text-xl font-bold tabular-nums mt-0.5 block">
                      {totalLeadsAndSubs.toLocaleString()}
                    </strong>
                  </div>
                </section>

                {/* TAB 1: OVERVIEW & GLOBAL MAP */}
                {tab === 'overview' && (
                  <div className="space-y-4">
                    {/* Interactive World Scan Map (World open, Street Map blurred for Free) */}
                    <ScanWorldMap
                      locations={mapLocations}
                      cities={display.topCities}
                      totalScans={display.totalScans}
                      userTier={derivedTier}
                    />

                    {/* Daily Series Chart / Table */}
                    <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Engagements over time
                          </h2>
                          {peakDay && peakDay.scans > 0 && (
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              Peak: <strong className="text-foreground font-mono">{peakDay.date}</strong> ({formatScans(peakDay.scans)})
                              {ruleTotal > 0 ? ` · ${routedPct}% via smart rules` : ''}
                            </p>
                          )}
                        </div>
                        <div className="inline-flex rounded-lg bg-surface-2 border border-border p-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setViewMode('chart')}
                            className={`h-7 px-2.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                              viewMode === 'chart' ? 'bg-surface-1 text-foreground shadow-2xs' : 'text-muted-foreground'
                            }`}
                          >
                            Chart
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewMode('table')}
                            className={`h-7 px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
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
                          <div className="h-36 flex items-center justify-center text-xs text-muted-foreground border border-dashed border-border rounded-lg">
                            No daily scan bars for this {display.rangeDays}d window.
                          </div>
                        ) : (
                          <div className="overflow-x-auto pb-1">
                            <div className="flex items-end gap-1.5 h-40 pt-2 min-w-full">
                              {visibleSeries.map((pt) => {
                                const pct = pt.scans > 0 ? Math.max(8, Math.round((pt.scans / maxVisibleScans) * 100)) : 2;
                                return (
                                  <div
                                    key={pt.date}
                                    className="flex-1 min-w-[20px] flex flex-col items-center gap-1 h-full"
                                  >
                                    {pt.scans > 0 && (
                                      <span className="text-[9px] font-mono text-muted-foreground shrink-0">{pt.scans}</span>
                                    )}
                                    <div className="w-full flex-1 flex items-end justify-center min-h-0">
                                      <div
                                        className={`w-full max-w-[28px] rounded-t transition-all ${
                                          pt.scans > 0 ? 'bg-brand/90 hover:bg-brand' : 'bg-border/60'
                                        }`}
                                        style={{ height: `${pct}%` }}
                                        title={`${pt.date}: ${formatScans(pt.scans)}`}
                                      />
                                    </div>
                                    <span className="text-[9px] font-mono text-muted-foreground whitespace-nowrap shrink-0">
                                      {pt.date.slice(-5)}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )
                      ) : display.dailySeries.length === 0 ? (
                        <div className="h-28 flex items-center justify-center text-xs text-muted-foreground border border-dashed border-border rounded-lg">
                          No daily rows recorded for this {display.rangeDays}d window.
                        </div>
                      ) : (
                        <div className="overflow-x-auto max-h-64 overflow-y-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="border-b border-border text-muted-foreground font-mono uppercase text-[10px]">
                              <tr>
                                <th className="py-2 pr-4">Date</th>
                                <th className="py-2 text-right">Scans</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50">
                              {display.dailySeries.map((pt) => (
                                <tr key={pt.date}>
                                  <td className="py-1.5 pr-4 font-mono">{pt.date}</td>
                                  <td className="py-1.5 text-right font-mono font-semibold">{pt.scans.toLocaleString()}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </section>

                    {/* 3-Column Breakdown: Devices, Cities/Locations, Referrers */}
                    <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                      <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                        <h3 className="text-xs font-semibold flex items-center gap-1.5">
                          <Smartphone className="w-3.5 h-3.5 text-brand" />
                          <span>Devices &amp; OS</span>
                        </h3>
                        {sortedDevices.length === 0 ? (
                          <p className="text-xs text-muted-foreground">No device data yet.</p>
                        ) : (
                          <ul className="space-y-2 text-xs">
                            {sortedDevices.slice(0, 6).map(([dev, count]) => {
                              const pct = Math.round((count / totalDeviceScans) * 100);
                              return (
                                <li key={dev} className="space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span>{formatDeviceLabel(dev)}</span>
                                    <span className="font-mono text-[11px] text-muted-foreground">
                                      {count.toLocaleString()} ({pct}%)
                                    </span>
                                  </div>
                                  <div className="h-1.5 rounded-full bg-surface-2 overflow-hidden">
                                    <div className="h-full bg-brand rounded-full" style={{ width: `${pct}%` }} />
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>

                      <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                        <h3 className="text-xs font-semibold flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-brand" />
                          <span>Top Cities</span>
                        </h3>
                        {(display.topCities?.length || 0) === 0 ? (
                          mapLocations.length === 0 ? (
                            <p className="text-xs text-muted-foreground">No location data yet.</p>
                          ) : (
                            <ul className="space-y-1.5 text-xs">
                              {mapLocations.slice(0, 6).map((loc) => (
                                <li key={loc.country} className="flex items-center justify-between py-1 border-b border-border/40 last:border-0">
                                  <span>{loc.country}</span>
                                  <span className="font-mono text-[11px] font-semibold">{loc.count.toLocaleString()}</span>
                                </li>
                              ))}
                            </ul>
                          )
                        ) : (
                          <ul className="space-y-1.5 text-xs">
                            {display.topCities!.slice(0, 6).map((c) => (
                              <li key={`${c.city}-${c.country}`} className="flex items-center justify-between py-1 border-b border-border/40 last:border-0">
                                <span className="truncate">
                                  {c.city} <span className="text-muted-foreground font-mono text-[10px]">{c.country}</span>
                                </span>
                                <span className="font-mono text-[11px] font-semibold shrink-0">{c.count.toLocaleString()}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <TierBlurPreview
                        userTier={derivedTier}
                        requiredTier="plus"
                        title="Traffic referrers & UTM export"
                        description="See full referring sources and export 1,000+ scan rows on Plus."
                        compact
                        className="rounded-xl border border-border"
                      >
                      <div className="h-full rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                        <h3 className="text-xs font-semibold flex items-center gap-1.5">
                          <ExternalLink className="w-3.5 h-3.5 text-brand" />
                          <span>Traffic Referrers</span>
                        </h3>
                        {(display.topReferrers?.length || 0) === 0 ? (
                          <p className="text-xs text-muted-foreground">No referrer data yet.</p>
                        ) : (
                          <ul className="space-y-1.5 text-xs">
                            {display.topReferrers!.slice(0, 6).map((r) => (
                              <li key={r.label} className="flex items-center justify-between py-1 border-b border-border/40 last:border-0 gap-2">
                                <span className="truncate">{r.label}</span>
                                <span className="font-mono text-[11px] font-semibold shrink-0">{r.count.toLocaleString()}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                      </TierBlurPreview>
                    </section>

                    {/* 24-Hour & Day-of-Week Activity Patterns */}
                    <section className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                      <div className="lg:col-span-8 rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-xs font-semibold flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-brand" />
                            <span>Hourly Scan Activity (UTC)</span>
                          </h3>
                          {hasHourlyData && (
                            <span className="text-[10.5px] font-mono text-muted-foreground">
                              Peak: {String(peakHourIdx).padStart(2, '0')}:00 UTC
                            </span>
                          )}
                        </div>
                        <div className="overflow-x-auto pb-0.5 space-y-1.5">
                          <div className="flex gap-1 items-end h-20 min-w-[280px]">
                            {byHour.map((count, h) => {
                              const pct = count > 0 ? Math.max(12, Math.round((count / maxHour) * 100)) : 5;
                              return (
                                <div
                                  key={h}
                                  className="flex-1 min-w-[8px] flex items-end h-full"
                                  title={`${String(h).padStart(2, '0')}:00 UTC — ${formatScans(count)}`}
                                >
                                  <div
                                    className={`w-full rounded-t-sm transition-colors ${
                                      count > 0 ? 'bg-brand' : 'bg-surface-3'
                                    }`}
                                    style={{ height: `${pct}%`, opacity: count > 0 ? 0.45 + (count / maxHour) * 0.55 : 0.7 }}
                                  />
                                </div>
                              );
                            })}
                          </div>
                          <div className="flex gap-1 min-w-[280px]">
                            {byHour.map((_, h) => (
                              <div key={h} className="flex-1 min-w-[8px] text-center">
                                {h % 4 === 0 ? (
                                  <span className="text-[9px] font-mono text-muted-foreground leading-none">
                                    {String(h).padStart(2, '0')}
                                  </span>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="lg:col-span-4 rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                        <h3 className="text-xs font-semibold flex items-center gap-1.5">
                          <BarChart3 className="w-3.5 h-3.5 text-brand" />
                          <span>By Day of Week</span>
                        </h3>
                        <ul className="space-y-1.5">
                          {WEEKDAYS.map((day, idx) => {
                            const count = byWeekday[idx] || 0;
                            const pct = count > 0 ? Math.max(4, Math.round((count / maxWeekday) * 100)) : 0;
                            return (
                              <li key={day} className="flex items-center gap-2 text-[11px]">
                                <span className={`w-7 font-mono ${idx === peakWeekdayIdx && count > 0 ? 'text-brand font-bold' : 'text-muted-foreground'}`}>
                                  {day}
                                </span>
                                <div className="flex-1 h-2 rounded-full bg-surface-2 overflow-hidden">
                                  <div className="h-full bg-brand rounded-full" style={{ width: `${pct}%` }} />
                                </div>
                                <span className="w-7 text-right font-mono text-[10.5px] tabular-nums">{count}</span>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    </section>

                    {/* Top Performing QR Links */}
                    <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold flex items-center gap-1.5">
                          <QrCode className="w-3.5 h-3.5 text-brand" />
                          <span>Top Performing QR Links</span>
                        </h3>
                        <Link href="/#workspace?section=links" className="text-[11px] font-medium text-brand hover:underline">
                          Manage all →
                        </Link>
                      </div>
                      {(display.topLinks?.length || 0) === 0 ? (
                        <p className="text-xs text-muted-foreground">No QR links yet.</p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="border-b border-border text-[10px] font-mono uppercase text-muted-foreground">
                              <tr>
                                <th className="py-2 pr-3">QR Link</th>
                                <th className="py-2 px-3">Status</th>
                                <th className="py-2 px-3">Rules</th>
                                <th className="py-2 px-3">Last Scan</th>
                                <th className="py-2 pl-3 text-right">Scans</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50">
                              {display.topLinks!.map((lnk) => (
                                <tr key={lnk.id} className="hover:bg-surface-2/60 transition-colors">
                                  <td className="py-2 pr-3">
                                    <Link href={`/links/${lnk.id}`} className="font-semibold hover:text-brand inline-flex items-center gap-1">
                                      <span>{lnk.label}</span>
                                      <ArrowUpRight className="w-3 h-3 text-muted-foreground" />
                                    </Link>
                                    <span className="block text-[10px] font-mono text-muted-foreground">/{lnk.shortCode}</span>
                                  </td>
                                  <td className="py-2 px-3">
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${lnk.published && !lnk.isArchived ? 'bg-brand/15 text-brand' : 'bg-surface-2 text-muted-foreground'}`}>
                                      {lnk.isArchived ? 'Archived' : lnk.published ? 'Live' : 'Paused'}
                                    </span>
                                  </td>
                                  <td className="py-2 px-3 font-mono text-[11px]">{lnk.rulesCount}</td>
                                  <td className="py-2 px-3 text-[11px] text-muted-foreground">
                                    {lnk.lastScannedAt ? formatRelative(lnk.lastScannedAt) : 'Never'}
                                  </td>
                                  <td className="py-2 pl-3 text-right font-mono font-semibold tabular-nums">
                                    {lnk.scanCount.toLocaleString()}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </section>
                  </div>
                )}

                {/* TAB 2: ACTIVITY & DOINGS ACROSS ALL TOOLS */}
                {tab === 'activity' && (
                  <div className="space-y-4">
                    <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                      <div className="rounded-xl bg-surface-1 border border-border p-3 space-y-1">
                        <span className="text-[10px] font-mono uppercase text-muted-foreground flex items-center gap-1">
                          <QrCode className="w-3 h-3 text-brand" /> QR Links
                        </span>
                        <strong className="text-lg font-bold block">{doings?.linksTotal ?? 0}</strong>
                        <span className="text-[10.5px] text-muted-foreground block">
                          {doings?.linksLive ?? 0} live · {doings?.routingRules ?? 0} rules · {doings?.aliases ?? 0} aliases
                        </span>
                      </div>
                      <div className="rounded-xl bg-surface-1 border border-border p-3 space-y-1">
                        <span className="text-[10px] font-mono uppercase text-muted-foreground flex items-center gap-1">
                          <Layers className="w-3 h-3 text-brand" /> Pages
                        </span>
                        <strong className="text-lg font-bold block">{doings?.pagesTotal ?? 0}</strong>
                        <span className="text-[10.5px] text-muted-foreground block">
                          {doings?.pagesLive ?? 0} live · {doings?.pagesDraft ?? 0} draft
                        </span>
                      </div>
                      <div className="rounded-xl bg-surface-1 border border-border p-3 space-y-1">
                        <span className="text-[10px] font-mono uppercase text-muted-foreground flex items-center gap-1">
                          <Mail className="w-3 h-3 text-brand" /> Mailing
                        </span>
                        <strong className="text-lg font-bold block">{doings?.mailSubscribers ?? 0}</strong>
                        <span className="text-[10.5px] text-muted-foreground block">
                          {doings?.mailLists ?? 0} lists · {doings?.emailsSent ?? 0} emails sent
                        </span>
                      </div>
                      <div className="rounded-xl bg-surface-1 border border-border p-3 space-y-1">
                        <span className="text-[10px] font-mono uppercase text-muted-foreground flex items-center gap-1">
                          <Globe className="w-3 h-3 text-brand" /> Domains
                        </span>
                        <strong className="text-lg font-bold block">{doings?.domainsTotal ?? 0}</strong>
                        <span className="text-[10.5px] text-muted-foreground block">
                          {doings?.domainsVerified ?? 0} verified · {doings?.leadsTotal ?? 0} leads
                        </span>
                      </div>
                      <div className="rounded-xl bg-surface-1 border border-border p-3 space-y-1">
                        <span className="text-[10px] font-mono uppercase text-muted-foreground flex items-center gap-1">
                          <KeyRound className="w-3 h-3 text-brand" /> Dev &amp; API
                        </span>
                        <strong className="text-lg font-bold block">{(doings?.apiKeysActive ?? 0) + (doings?.webhooksActive ?? 0)}</strong>
                        <span className="text-[10.5px] text-muted-foreground block">
                          {doings?.apiKeysActive ?? 0} keys · {doings?.webhooksActive ?? 0} webhooks
                        </span>
                      </div>
                    </section>

                    {/* Micro-SaaS Tools Breakdown */}
                    {(display.microSaasBreakdown?.length || 0) > 0 && (
                      <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Tool-by-Tool Engagements
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                          {display.microSaasBreakdown!.map((row) => {
                            const meta = formatMsType(row.type);
                            const Icon = meta.icon;
                            return (
                              <div key={row.type} className="rounded-lg bg-surface-2 border border-border p-3 space-y-1">
                                <div className="flex items-center gap-1.5 text-xs font-semibold">
                                  <Icon className="w-3.5 h-3.5 text-brand" />
                                  <span className="truncate">{meta.label}</span>
                                </div>
                                <div className="flex items-baseline justify-between font-mono">
                                  <strong className="text-base">{row.scans.toLocaleString()}</strong>
                                  <span className="text-[10px] text-muted-foreground">{row.count} active</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    )}

                    {/* Audit / Doings Timeline */}
                    <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold flex items-center gap-1.5">
                          <Activity className="w-3.5 h-3.5 text-brand" />
                          <span>Recent Workspace Activity</span>
                        </h3>
                        <Link href="/settings?tab=activity" className="text-[11px] font-medium text-brand hover:underline">
                          Full audit log →
                        </Link>
                      </div>
                      {(display.activityFeed?.length || 0) === 0 ? (
                        <p className="text-xs text-muted-foreground py-2">
                          No recent mutations logged yet. Changes to links, pages, API keys, and webhooks show up here automatically.
                        </p>
                      ) : (
                        <ul className="divide-y divide-border/50 text-xs">
                          {display.activityFeed!.map((ev) => (
                            <li key={ev.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="px-1.5 py-0.5 rounded bg-surface-2 border border-border font-mono text-[10px] text-muted-foreground uppercase shrink-0">
                                  {ev.actorType}
                                </span>
                                <span className="font-mono font-semibold text-foreground truncate">{ev.action}</span>
                                <span className="text-muted-foreground text-[11px] truncate">({ev.resourceType})</span>
                              </div>
                              <span className="text-[10.5px] font-mono text-muted-foreground shrink-0">
                                {formatRelative(ev.createdAt)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  </div>
                )}

                {/* TAB 3: LIVE SCAN STREAM */}
                {tab === 'scans' && (
                  <section className="rounded-xl bg-surface-1 border border-border overflow-hidden">
                    <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold flex items-center gap-1.5">
                        <Radio className="w-3.5 h-3.5 text-brand" />
                        <span>Latest Scans (last {display.rangeDays}d)</span>
                      </h3>
                      <span className="text-[10.5px] font-mono text-muted-foreground">
                        Showing up to 30 most recent hits
                      </span>
                    </div>
                    {(display.recentScans?.length || 0) === 0 ? (
                      <p className="p-6 text-xs text-muted-foreground text-center">
                        No raw scan events recorded inside this {display.rangeDays}d window.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-surface-2/60 border-b border-border text-[10px] font-mono uppercase text-muted-foreground">
                            <tr>
                              <th className="py-2 px-4">Time</th>
                              <th className="py-2 px-3">QR Link</th>
                              <th className="py-2 px-3">Location</th>
                              <th className="py-2 px-3">Device</th>
                              <th className="py-2 px-3">Referrer</th>
                              <th className="py-2 px-4 text-right">Route</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/50">
                            {display.recentScans!.map((s) => (
                              <tr key={s.id} className="hover:bg-surface-2/40">
                                <td className="py-2 px-4 font-mono text-[11px] whitespace-nowrap text-muted-foreground">
                                  {formatRelative(s.scannedAt)}
                                </td>
                                <td className="py-2 px-3">
                                  <Link href={`/links/${s.linkId}`} className="font-medium hover:text-brand whitespace-nowrap">
                                    {s.linkLabel}
                                  </Link>
                                </td>
                                <td className="py-2 px-3 whitespace-nowrap">
                                  {s.city ? `${s.city}, ` : ''}
                                  <span className="font-mono text-[11px] text-muted-foreground">{s.country || '—'}</span>
                                </td>
                                <td className="py-2 px-3 whitespace-nowrap">{formatDeviceLabel(s.device || 'unknown')}</td>
                                <td className="py-2 px-3 truncate max-w-[160px] text-muted-foreground">{s.referrer || 'Direct'}</td>
                                <td className="py-2 px-4 text-right whitespace-nowrap">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${s.ruleFired ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400' : 'bg-surface-2 text-muted-foreground'}`}>
                                    {s.ruleFired ? 'Smart Rule' : 'Direct'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                )}

                {/* TAB 4: ACTIONABLE INSIGHTS */}
                {tab === 'insights' && (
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
                      <span className="text-[10px] font-mono uppercase text-brand font-semibold">Peak Hour &amp; Day</span>
                      <p className="text-sm font-bold">
                        {hasHourlyData
                          ? `${WEEKDAYS[peakWeekdayIdx]} · ${String(peakHourIdx).padStart(2, '0')}:00 UTC`
                          : 'Waiting for hourly hits'}
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Time email broadcasts and promo swaps right before your highest-converting hour.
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
                      <span className="text-[10px] font-mono uppercase text-brand font-semibold inline-flex items-center gap-1">
                        <GitBranch className="w-3 h-3" /> Smart Rule Share
                      </span>
                      <p className="text-sm font-bold">
                        {ruleTotal > 0 ? `${routedPct}% routed via rules` : '0% routed via rules'}
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {display.ruleHits?.routed || 0} rule hits vs {display.ruleHits?.direct || 0} direct redirects in this window.
                      </p>
                    </div>
                    <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-1.5">
                      <span className="text-[10px] font-mono uppercase text-brand font-semibold inline-flex items-center gap-1">
                        <Globe className="w-3 h-3" /> Top Source
                      </span>
                      <p className="text-sm font-bold">
                        {display.topReferrers?.[0]?.label || 'Camera / Direct'}
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Track where scans originate to double down on your strongest print or social placements.
                      </p>
                    </div>
                    <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-1.5">
                      <span className="text-[10px] font-mono uppercase text-brand font-semibold inline-flex items-center gap-1">
                        <Webhook className="w-3 h-3" /> Data Window
                      </span>
                      <p className="text-sm font-bold">
                        {display.source === 'daily_rollup' ? 'Daily rollups + live stream' : 'Live scan stream'}
                      </p>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Privacy-first analytics respecting your plan retention window ({display.rangeDays} days).
                      </p>
                    </div>
                  </section>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
