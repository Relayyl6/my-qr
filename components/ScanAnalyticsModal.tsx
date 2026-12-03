'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  BarChart3,
  Smartphone,
  Globe,
  ExternalLink,
  RefreshCw,
  Download,
  Clock,
  TrendingUp,
  Activity,
  Loader2,
} from 'lucide-react';

interface BreakdownRow {
  label: string;
  count: number;
  pct: number;
}

interface ScanEventRow {
  scannedAt: string;
  device: string;
  country: string | null;
  city: string | null;
  referrer: string | null;
  ruleLabel?: string | null;
}

interface AnalyticsPayload {
  item: {
    id: string;
    kind: string;
    subType: string;
    title: string;
    code: string;
    publicUrl: string;
    targetUrl: string;
    totalScans: number;
    createdAt: string;
    lastScannedAt: string | null;
  };
  summary: {
    totalInRange: number;
    todayScans: number;
    last7dScans: number;
    topDevice: string;
    topCountry: string;
    untrackedLegacyCount: number;
  };
  dailySeries: { date: string; label: string; count: number }[];
  deviceBreakdown: BreakdownRow[];
  countryBreakdown: BreakdownRow[];
  referrerBreakdown: BreakdownRow[];
  recentEvents: ScanEventRow[];
}

interface ScanAnalyticsModalProps {
  isOpen: boolean;
  kind: 'qrlink' | 'microsaas';
  itemId: string;
  initialTitle?: string;
  onClose: () => void;
}

function formatEventTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function ScanAnalyticsModal({
  isOpen,
  kind,
  itemId,
  initialTitle,
  onClose,
}: ScanAnalyticsModalProps) {
  const [mounted, setMounted] = useState(false);
  const [days, setDays] = useState<7 | 14 | 30 | 90>(14);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AnalyticsPayload | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const loadAnalytics = async (selectedDays = days) => {
    if (!itemId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/analytics/item?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(itemId)}&days=${selectedDays}`,
        { cache: 'no-store' }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load analytics');
      setData(json);
    } catch (err: any) {
      setError(err.message || 'Could not load analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    loadAnalytics(days);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, itemId, kind, days]);

  const handleExportCsv = () => {
    if (!data) return;
    const headers = ['Scanned At', 'Device', 'Country', 'City', 'Referrer', 'Routing Rule'];
    const rows = data.recentEvents.map((ev) => [
      `"${ev.scannedAt}"`,
      `"${ev.device || ''}"`,
      `"${ev.country || ''}"`,
      `"${ev.city || ''}"`,
      `"${(ev.referrer || 'Direct').replace(/"/g, '""')}"`,
      `"${(ev.ruleLabel || 'Default Target').replace(/"/g, '""')}"`,
    ]);
    const csv = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const a = document.createElement('a');
    a.href = encodeURI(csv);
    a.download = `analytics-${data.item.code.replace(/[^a-z0-9]/gi, '-')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (!mounted || !isOpen) return null;

  const peakCount = Math.max(1, ...(data?.dailySeries.map((d) => d.count) || [1]));

  return createPortal(
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      style={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0 }}
      className="z-[9999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto overscroll-contain"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl my-auto rounded-3xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#0E1017] text-[#11140F] dark:text-white shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col animate-in zoom-in-95 fade-in duration-150"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#11140F]/10 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-[#34D399] flex items-center justify-center shrink-0">
              <BarChart3 className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold truncate">
                {data?.item.title || initialTitle || 'Scan & Click Analytics'}
              </h3>
              <div className="flex items-center gap-2 text-[11px] font-mono text-[#11140F]/55 dark:text-white/55 truncate">
                <span className="text-emerald-700 dark:text-[#34D399] font-semibold">
                  {data?.item.code || '...'}
                </span>
                {data?.item.targetUrl && (
                  <>
                    <span>&rarr;</span>
                    <span className="truncate max-w-[260px]">{data.item.targetUrl}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => loadAnalytics(days)}
              disabled={loading}
              className="p-2 rounded-xl border border-[#11140F]/12 dark:border-white/12 hover:bg-[#EEF0EA] dark:hover:bg-white/10 text-[#11140F]/70 dark:text-white/70 cursor-pointer"
              title="Refresh live analytics"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            {data && data.recentEvents.length > 0 && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-2.5 py-1.5 rounded-xl border border-[#11140F]/12 dark:border-white/12 hover:bg-[#EEF0EA] dark:hover:bg-white/10 text-[11.5px] font-semibold flex items-center gap-1 cursor-pointer"
                title="Download scan history CSV"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">CSV</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white hover:bg-[#EEF0EA] dark:hover:bg-white/10 cursor-pointer"
              aria-label="Close analytics"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {loading && !data ? (
            <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-[#11140F]/60 dark:text-white/60">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-500" />
              <span>Loading real-time scan telemetry...</span>
            </div>
          ) : error ? (
            <div className="p-4 rounded-2xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300 flex items-center justify-between">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => loadAnalytics(days)}
                className="font-semibold underline cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : data ? (
            <>
              {/* Range Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#11140F]/50 dark:text-white/50">
                  Real-time telemetry ({data.item.kind === 'microsaas' ? data.item.subType.toUpperCase() : 'QR CODE'})
                </span>
                <div className="flex items-center gap-1 p-0.5 rounded-xl bg-[#EEF0EA] dark:bg-white/[0.06] text-[11px] font-semibold">
                  {([7, 14, 30, 90] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDays(d)}
                      className={`px-2.5 py-1 rounded-lg cursor-pointer transition-colors ${
                        days === d
                          ? 'bg-white dark:bg-white/15 text-[#11140F] dark:text-white shadow-2xs'
                          : 'text-[#11140F]/55 dark:text-white/55 hover:text-[#11140F] dark:hover:text-white'
                      }`}
                    >
                      {d}D
                    </button>
                  ))}
                </div>
              </div>

              {/* KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03]">
                  <span className="text-[10px] font-mono uppercase text-[#11140F]/50 dark:text-white/50 flex items-center gap-1">
                    <Activity className="w-3 h-3 text-emerald-500" />
                    Total Scans / Clicks
                  </span>
                  <div className="text-xl sm:text-2xl font-black font-mono mt-1 tabular-nums">
                    {data.item.totalScans.toLocaleString()}
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03]">
                  <span className="text-[10px] font-mono uppercase text-[#11140F]/50 dark:text-white/50 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-blue-500" />
                    Today / 7D
                  </span>
                  <div className="text-xl sm:text-2xl font-black font-mono mt-1 tabular-nums">
                    {data.summary.todayScans}{' '}
                    <span className="text-xs font-medium text-[#11140F]/45 dark:text-white/45">
                      / {data.summary.last7dScans}
                    </span>
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03]">
                  <span className="text-[10px] font-mono uppercase text-[#11140F]/50 dark:text-white/50 flex items-center gap-1">
                    <Smartphone className="w-3 h-3 text-purple-500" />
                    Top Platform
                  </span>
                  <div className="text-xs sm:text-sm font-bold mt-2 truncate">
                    {data.summary.topDevice}
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03]">
                  <span className="text-[10px] font-mono uppercase text-[#11140F]/50 dark:text-white/50 flex items-center gap-1">
                    <Globe className="w-3 h-3 text-amber-500" />
                    Top Location
                  </span>
                  <div className="text-xs sm:text-sm font-bold mt-2 truncate">
                    {data.summary.topCountry}
                  </div>
                </div>
              </div>

              {/* Daily Activity Chart */}
              <div className="p-4 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03] space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                    Daily Scan Velocity ({days} Days)
                  </span>
                  <span className="text-[11px] font-mono text-[#11140F]/50 dark:text-white/50">
                    {data.summary.totalInRange} in window
                  </span>
                </div>

                <div className="h-32 flex items-end gap-1 pt-4">
                  {data.dailySeries.map((bucket) => {
                    const pct = bucket.count > 0 ? Math.max(10, Math.round((bucket.count / peakCount) * 100)) : 0;
                    return (
                      <div
                        key={bucket.date}
                        title={`${bucket.label}: ${bucket.count} scan${bucket.count === 1 ? '' : 's'}`}
                        className="flex-1 h-full flex flex-col justify-end items-center group relative"
                      >
                        {bucket.count > 0 ? (
                          <div
                            style={{ height: `${pct}%` }}
                            className="w-full max-w-[22px] rounded-t-md bg-emerald-500/85 hover:bg-emerald-400 transition-colors"
                          />
                        ) : (
                          <div className="w-full max-w-[22px] h-[2px] rounded-full bg-[#11140F]/10 dark:bg-white/10" />
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-[#11140F]/45 dark:text-white/45">
                  <span>{data.dailySeries[0]?.label}</span>
                  <span>{data.dailySeries[Math.floor(data.dailySeries.length / 2)]?.label}</span>
                  <span>{data.dailySeries[data.dailySeries.length - 1]?.label}</span>
                </div>
              </div>

              {/* Breakdown Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { title: 'Devices', rows: data.deviceBreakdown },
                  { title: 'Locations', rows: data.countryBreakdown },
                  { title: 'Sources / Referrers', rows: data.referrerBreakdown },
                ].map((section) => (
                  <div
                    key={section.title}
                    className="p-3.5 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-white/[0.02] space-y-2.5"
                  >
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#11140F]/60 dark:text-white/60">
                      {section.title}
                    </h4>
                    {section.rows.length === 0 ? (
                      <p className="text-[11px] text-[#11140F]/45 dark:text-white/45 italic">
                        No detailed events recorded yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {section.rows.map((r) => (
                          <div key={r.label} className="space-y-1 text-[11px]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate font-medium">{r.label}</span>
                              <span className="font-mono text-[#11140F]/60 dark:text-white/60 shrink-0">
                                {r.count} ({r.pct}%)
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#11140F]/8 dark:bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-emerald-500"
                                style={{ width: `${r.pct}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Recent Scan Activity Log */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#11140F]/60 dark:text-white/60">
                    Recent Scan &amp; Click Activity
                  </h4>
                  {data.summary.untrackedLegacyCount > 0 && (
                    <span className="text-[10.5px] font-mono text-[#11140F]/45 dark:text-white/45">
                      +{data.summary.untrackedLegacyCount} earlier count{data.summary.untrackedLegacyCount === 1 ? '' : 's'}
                    </span>
                  )}
                </div>
                {data.recentEvents.length === 0 ? (
                  <div className="p-4 rounded-2xl border border-dashed border-[#11140F]/15 dark:border-white/15 text-center text-xs text-[#11140F]/55 dark:text-white/55">
                    No detailed scan logs captured in this range yet. Test scanning or opening{' '}
                    <a
                      href={data.item.publicUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-600 dark:text-[#34D399] font-mono underline inline-flex items-center gap-0.5"
                    >
                      {data.item.code}
                      <ExternalLink className="w-3 h-3" />
                    </a>{' '}
                    and click Refresh above!
                  </div>
                ) : (
                  <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 overflow-x-auto">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-[#F7F8F5] dark:bg-white/[0.04] border-b border-[#11140F]/10 dark:border-white/10 font-mono text-[10px] uppercase text-[#11140F]/55 dark:text-white/55">
                        <tr>
                          <th className="py-2 px-3">Time</th>
                          <th className="py-2 px-3">Device</th>
                          <th className="py-2 px-3">Location</th>
                          <th className="py-2 px-3">Source</th>
                          {data.item.kind === 'qrlink' && <th className="py-2 px-3">Rule</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#11140F]/5 dark:divide-white/5">
                        {data.recentEvents.slice(0, 20).map((ev, i) => (
                          <tr key={`${ev.scannedAt}-${i}`} className="hover:bg-[#F7F8F5]/60 dark:hover:bg-white/[0.03]">
                            <td className="py-2 px-3 font-mono whitespace-nowrap">
                              {formatEventTime(ev.scannedAt)}
                            </td>
                            <td className="py-2 px-3 uppercase font-mono">{ev.device || 'unknown'}</td>
                            <td className="py-2 px-3">
                              {ev.country ? (ev.city ? `${ev.city}, ${ev.country}` : ev.country) : '—'}
                            </td>
                            <td className="py-2 px-3 truncate max-w-[160px] text-[#11140F]/65 dark:text-white/65">
                              {ev.referrer ? ev.referrer.replace(/^https?:\/\//, '') : 'Direct QR Scan'}
                            </td>
                            {data.item.kind === 'qrlink' && (
                              <td className="py-2 px-3 font-mono text-emerald-700 dark:text-[#34D399]">
                                {ev.ruleLabel || 'Default URL'}
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>,
    document.body
  );
}
