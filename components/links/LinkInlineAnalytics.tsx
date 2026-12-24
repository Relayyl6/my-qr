'use client';

import React from 'react';
import { BarChart3, Clock, Compass, Globe, Smartphone } from 'lucide-react';
import ScanWorldMap, { type CountryScanStat } from './ScanWorldMap';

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

export default function LinkInlineAnalytics({
  totalScans,
  dailySeries,
  devices,
  countries,
  referrers,
  recentScans,
}: {
  totalScans: number;
  dailySeries: DailyBucket[];
  devices: NamedCount[];
  countries: CountryScanStat[];
  referrers: NamedCount[];
  recentScans: RecentScanRow[];
}) {
  const maxDaily = Math.max(1, ...dailySeries.map((d) => d.count));
  const totalDevices = Math.max(
    1,
    devices.reduce((s, d) => s + d.count, 0)
  );

  return (
    <section
      id="inline-analytics"
      data-tour="ld-analytics"
      className="space-y-5 pt-4 border-t border-border"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-brand font-semibold">
            Inline Analytics
          </p>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-brand" />
            <span>Where &amp; how this QR is scanned</span>
          </h2>
        </div>
        <span className="text-xs font-mono text-muted-foreground">
          Last 30 days · Cookie-free telemetry
        </span>
      </div>

      {/* Real Interactive Vector World Map */}
      <ScanWorldMap locations={countries} totalScans={totalScans} />

      {/* Daily Activity Bar Chart */}
      <div className="rounded-xl border border-border bg-surface-1 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Daily Scan Activity (30 Days)</h3>
          <span className="text-[11px] font-mono text-muted-foreground">
            Peak: {Math.max(0, ...dailySeries.map((d) => d.count))} scans/day
          </span>
        </div>

        <div className="h-36 flex items-end gap-1 pt-4">
          {dailySeries.map((bucket) => {
            const pct = bucket.count > 0 ? Math.max(6, (bucket.count / maxDaily) * 100) : 2;
            return (
              <div
                key={bucket.date}
                title={`${bucket.date}: ${bucket.count} scan${bucket.count === 1 ? '' : 's'}`}
                className="flex-1 flex flex-col items-center justify-end h-full group"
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
          <span>{dailySeries[0]?.date || ''}</span>
          <span>{dailySeries[dailySeries.length - 1]?.date || ''}</span>
        </div>
      </div>

      {/* 3 Breakdown Panels: Devices, Countries, Referrers */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Device OS */}
        <div className="rounded-xl border border-border bg-surface-1 p-4 space-y-2.5">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-brand" />
            <span>Device OS</span>
          </h3>
          {devices.length === 0 ? (
            <p className="text-xs text-muted-foreground">No device data yet.</p>
          ) : (
            <div className="space-y-2.5">
              {devices.map((d) => {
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
          {countries.length === 0 ? (
            <p className="text-xs text-muted-foreground">No country data yet.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {countries.slice(0, 6).map((c) => (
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

        {/* Top Referrers */}
        <div className="rounded-xl border border-border bg-surface-1 p-4 space-y-2.5">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Compass className="w-4 h-4 text-brand" />
            <span>Referrers</span>
          </h3>
          {referrers.length === 0 ? (
            <p className="text-xs text-muted-foreground">Direct camera scans will appear here.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {referrers.slice(0, 6).map((r) => (
                <li key={r.label} className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{r.label}</span>
                  <span className="font-mono text-muted-foreground shrink-0">{r.count}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Recent Scan Log Table (zero raw IPs) */}
      <div className="rounded-xl border border-border bg-surface-1 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Clock className="w-4 h-4 text-brand" />
            <span>Recent Scans ({recentScans.length})</span>
          </h3>
          <span className="text-[11px] font-mono text-muted-foreground">Latest 20 events</span>
        </div>

        {recentScans.length === 0 ? (
          <p className="p-6 text-xs text-muted-foreground text-center">
            No scans recorded yet. Share or scan this QR code to populate live activity and map pins.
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
                {recentScans.map((row) => (
                  <tr key={row.id} className="hover:bg-surface-2/60 transition-colors">
                    <td className="py-2.5 px-4 font-mono text-muted-foreground whitespace-nowrap">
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
