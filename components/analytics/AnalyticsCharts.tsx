'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  AreaChart,
  Area,
  BarChart,
  Bar,
  Line,
  PieChart,
  Pie,
  Cell,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';

function useRechartsTheme() {
  const [mounted, setMounted] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setMounted(true);
    const root = document.documentElement;
    const sync = () =>
      setIsDark(root.classList.contains('dark') || root.classList.contains('saas-dark'));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  return {
    mounted,
    isDark,
    brand: isDark ? '#00E9A3' : '#007A52',
    brandSoft: isDark ? '#34D59A' : '#00A876',
    secondary: isDark ? '#60A5FA' : '#2563EB',
    mutedBar: isDark ? 'rgba(0, 233, 163, 0.38)' : 'rgba(0, 122, 82, 0.42)',
    grid: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(17,20,15,0.08)',
    tick: isDark ? 'rgba(255,255,255,0.5)' : 'rgba(17,20,15,0.5)',
    label: isDark ? 'rgba(255,255,255,0.8)' : 'rgba(17,20,15,0.78)',
  };
}

/**
 * Builds an evenly spaced, gap-free time series so sparse scan logs render as
 * a real continuous chart instead of 2–3 isolated floating bars.
 * - For windows <= 90 days: continuous daily points covering the full window.
 * - For windows > 90 days (e.g. 365d): continuous weekly buckets (Mon-start)
 *   so older scans are never silently clipped out of the chart.
 */
function buildDenseDailySeries(
  raw: Array<{ date: string; scans: number }>,
  rangeDays: number
): Array<{ date: string; short: string; scans: number; cumulative: number }> {
  const byDate = new Map(raw.map((r) => [r.date, Number(r.scans || 0)]));
  const now = new Date();
  now.setUTCHours(0, 0, 0, 0);

  if (rangeDays > 90) {
    const start = new Date(now);
    start.setUTCDate(start.getUTCDate() - (rangeDays - 1));
    // Align start to Monday (UTC)
    const day = start.getUTCDay();
    const diffToMon = (day + 6) % 7;
    start.setUTCDate(start.getUTCDate() - diffToMon);

    const weekTotals = new Map<string, number>();
    for (const [iso, scans] of Array.from(byDate.entries())) {
      const d = new Date(`${iso}T00:00:00Z`);
      if (Number.isNaN(d.getTime())) continue;
      const wd = d.getUTCDay();
      const m = new Date(d);
      m.setUTCDate(m.getUTCDate() - ((wd + 6) % 7));
      const key = m.toISOString().slice(0, 10);
      weekTotals.set(key, (weekTotals.get(key) || 0) + scans);
    }

    const out: Array<{ date: string; short: string; scans: number; cumulative: number }> = [];
    let running = 0;
    const cursor = new Date(start);
    while (cursor.getTime() <= now.getTime()) {
      const key = cursor.toISOString().slice(0, 10);
      const scans = weekTotals.get(key) || 0;
      running += scans;
      out.push({
        date: `Wk of ${key}`,
        short: key.slice(5),
        scans,
        cumulative: running,
      });
      cursor.setUTCDate(cursor.getUTCDate() + 7);
    }
    return out;
  }

  const windowDays = Math.max(7, rangeDays);
  const start = new Date(now);
  start.setUTCDate(start.getUTCDate() - (windowDays - 1));

  let running = 0;
  const out: Array<{ date: string; short: string; scans: number; cumulative: number }> = [];
  for (let i = 0; i < windowDays; i++) {
    const d = new Date(start.getTime() + i * 86_400_000);
    const iso = d.toISOString().slice(0, 10);
    const scans = byDate.get(iso) || 0;
    running += scans;
    out.push({
      date: iso,
      short: iso.slice(5), // MM-DD
      scans,
      cumulative: running,
    });
  }
  return out;
}

export function EngagementsOverTimeChart({
  dailySeries,
  rangeDays,
  mode = 'composed',
}: {
  dailySeries: Array<{ date: string; scans: number }>;
  rangeDays: number;
  mode?: 'composed' | 'area';
}) {
  const t = useRechartsTheme();
  const data = useMemo(
    () => buildDenseDailySeries(dailySeries, rangeDays),
    [dailySeries, rangeDays]
  );

  const avgDaily = useMemo(() => {
    const sum = data.reduce((a, b) => a + b.scans, 0);
    return data.length ? Number((sum / data.length).toFixed(2)) : 0;
  }, [data]);

  const peakScans = useMemo(
    () => Math.max(0, ...data.map((d) => d.scans)),
    [data]
  );

  if (!t.mounted) {
    return <div className="h-[270px] w-full rounded-xl bg-surface-2/60 animate-pulse" />;
  }

  return (
    <div className="w-full h-[270px] min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        {mode === 'area' ? (
          <AreaChart data={data} margin={{ top: 12, right: 16, left: -16, bottom: 2 }}>
            <defs>
              <linearGradient id="anlAreaFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={t.brand} stopOpacity={t.isDark ? 0.35 : 0.24} />
                <stop offset="95%" stopColor={t.brand} stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={t.grid} vertical={false} />
            <XAxis
              dataKey="short"
              axisLine={false}
              tickLine={false}
              minTickGap={22}
              tick={{ fill: t.tick, fontSize: 10.5, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
              dy={6}
            />
            <YAxis
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              tick={{ fill: t.tick, fontSize: 10.5, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
            />
            {avgDaily > 0 && (
              <ReferenceLine
                y={avgDaily}
                stroke={t.secondary}
                strokeDasharray="4 4"
                strokeOpacity={0.65}
              />
            )}
            <Tooltip
              cursor={{ stroke: t.brand, strokeWidth: 1, strokeDasharray: '4 4' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0]?.payload;
                return (
                  <div className="rounded-xl border border-[#11140F]/12 dark:border-[#00E9A3]/30 bg-white/95 dark:bg-[#0A120E]/95 px-3 py-2 shadow-lg backdrop-blur-md space-y-0.5">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#11140F]/55 dark:text-white/55">
                      {row.date}
                    </div>
                    <div className="text-xs font-bold font-mono text-[#11140F] dark:text-white tabular-nums">
                      {row.scans.toLocaleString()} {row.scans === 1 ? 'scan' : 'scans'}
                    </div>
                    <div className="text-[10px] font-mono text-[#007A52] dark:text-[#00E9A3]">
                      Cumulative: {row.cumulative.toLocaleString()}
                    </div>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="scans"
              stroke={t.brand}
              strokeWidth={2.25}
              fill="url(#anlAreaFill)"
              activeDot={{ r: 5, fill: t.brand, stroke: t.isDark ? '#05120C' : '#FFFFFF', strokeWidth: 2 }}
            />
          </AreaChart>
        ) : (
          <ComposedChart data={data} margin={{ top: 12, right: 8, left: -16, bottom: 2 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={t.grid} vertical={false} />
            <XAxis
              dataKey="short"
              axisLine={false}
              tickLine={false}
              minTickGap={22}
              tick={{ fill: t.tick, fontSize: 10.5, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
              dy={6}
            />
            <YAxis
              yAxisId="daily"
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              tick={{ fill: t.tick, fontSize: 10.5, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
            />
            <YAxis
              yAxisId="cum"
              orientation="right"
              allowDecimals={false}
              axisLine={false}
              tickLine={false}
              tick={{ fill: t.tick, fontSize: 10, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
            />
            {avgDaily > 0 && (
              <ReferenceLine
                yAxisId="daily"
                y={avgDaily}
                stroke={t.brandSoft}
                strokeDasharray="4 4"
                strokeOpacity={0.5}
              />
            )}
            <Tooltip
              cursor={{ fill: t.isDark ? 'rgba(0,233,163,0.06)' : 'rgba(0,122,82,0.05)' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0]?.payload;
                return (
                  <div className="rounded-xl border border-[#11140F]/12 dark:border-[#00E9A3]/30 bg-white/95 dark:bg-[#0A120E]/95 px-3 py-2 shadow-lg backdrop-blur-md space-y-1">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#11140F]/55 dark:text-white/55">
                      {row.date}
                    </div>
                    <div className="flex items-center justify-between gap-4 text-[11px] font-mono">
                      <span className="text-[#007A52] dark:text-[#00E9A3] font-semibold">
                        {rangeDays > 90 ? 'Weekly' : 'Daily'}
                      </span>
                      <span className="font-bold text-[#11140F] dark:text-white tabular-nums">
                        {row.scans.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4 text-[11px] font-mono">
                      <span className="text-[#2563EB] dark:text-[#60A5FA] font-semibold">Running total</span>
                      <span className="font-bold text-[#11140F] dark:text-white tabular-nums">
                        {row.cumulative.toLocaleString()}
                      </span>
                    </div>
                  </div>
                );
              }}
            />
            <Bar yAxisId="daily" dataKey="scans" radius={[5, 5, 1, 1]} maxBarSize={26}>
              {data.map((entry) => (
                <Cell
                  key={entry.date}
                  fill={entry.scans === peakScans && peakScans > 0 ? t.brand : t.mutedBar}
                />
              ))}
            </Bar>
            <Line
              yAxisId="cum"
              type="monotone"
              dataKey="cumulative"
              stroke={t.secondary}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, fill: t.secondary }}
            />
          </ComposedChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

const DEVICE_COLORS = ['#00E9A3', '#3B82F6', '#F5B938', '#A855F7', '#14B8A6', '#F97316'];

export function DevicesDonutChart({
  devices,
}: {
  devices: Array<{ name: string; value: number }>;
}) {
  const t = useRechartsTheme();
  const total = devices.reduce((s, d) => s + d.value, 0);

  if (!devices.length || total === 0) {
    return (
      <div className="h-[175px] flex items-center justify-center text-xs text-muted-foreground">
        No device data yet.
      </div>
    );
  }
  if (!t.mounted) {
    return <div className="h-[175px] w-full rounded-xl bg-surface-2/60 animate-pulse" />;
  }

  return (
    <div className="flex items-center gap-4">
      <div className="relative w-[132px] h-[132px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={devices}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius="64%"
              outerRadius="90%"
              paddingAngle={devices.length > 1 ? 3 : 0}
              strokeWidth={0}
              cornerRadius={4}
            >
              {devices.map((d, idx) => (
                <Cell
                  key={d.name}
                  fill={idx === 0 ? t.brand : DEVICE_COLORS[idx % DEVICE_COLORS.length]}
                />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0]?.payload;
                return (
                  <div className="rounded-xl border border-[#11140F]/12 dark:border-[#00E9A3]/30 bg-white/95 dark:bg-[#0A120E]/95 px-2.5 py-1.5 shadow-lg text-[10.5px] font-mono">
                    <div className="font-semibold text-[#11140F] dark:text-white">{row.name}</div>
                    <div className="text-[#007A52] dark:text-[#00E9A3]">
                      {row.value.toLocaleString()} ({Math.round((row.value / total) * 100)}%)
                    </div>
                  </div>
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-base font-bold font-mono tabular-nums leading-none">
            {total.toLocaleString()}
          </span>
          <span className="text-[8.5px] font-mono uppercase text-muted-foreground mt-0.5">
            scans
          </span>
        </div>
      </div>

      <ul className="flex-1 min-w-0 space-y-1.5 text-xs">
        {devices.slice(0, 5).map((d, idx) => {
          const pct = Math.round((d.value / total) * 100);
          const color = idx === 0 ? t.brand : DEVICE_COLORS[idx % DEVICE_COLORS.length];
          return (
            <li key={d.name} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                <span className="truncate font-medium">{d.name}</span>
              </span>
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums shrink-0">
                {pct}%
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function HourlyActivityChart({ byHour }: { byHour: number[] }) {
  const t = useRechartsTheme();
  const data = useMemo(
    () => byHour.map((scans, hour) => ({ label: `${String(hour).padStart(2, '0')}h`, scans })),
    [byHour]
  );

  if (!t.mounted) {
    return <div className="h-[190px] w-full rounded-xl bg-surface-2/60 animate-pulse" />;
  }

  return (
    <div className="w-full h-[190px] min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="anlHourlyFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={t.brand} stopOpacity={0.32} />
              <stop offset="95%" stopColor={t.brand} stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={t.grid} vertical={false} />
          <XAxis
            dataKey="label"
            interval={3}
            axisLine={false}
            tickLine={false}
            tick={{ fill: t.tick, fontSize: 10, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
          />
          <YAxis
            allowDecimals={false}
            axisLine={false}
            tickLine={false}
            tick={{ fill: t.tick, fontSize: 10, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
          />
          <Tooltip
            cursor={{ stroke: t.brand, strokeDasharray: '3 3' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const row = payload[0]?.payload;
              return (
                <div className="rounded-xl border border-[#11140F]/12 dark:border-[#00E9A3]/30 bg-white/95 dark:bg-[#0A120E]/95 px-2.5 py-1.5 shadow-lg text-[10.5px] font-mono">
                  <div className="text-muted-foreground">{row.label} UTC</div>
                  <div className="font-bold text-[#007A52] dark:text-[#00E9A3]">
                    {row.scans.toLocaleString()} scans
                  </div>
                </div>
              );
            }}
          />
          <Area
            type="monotone"
            dataKey="scans"
            stroke={t.brand}
            strokeWidth={2}
            fill="url(#anlHourlyFill)"
            activeDot={{ r: 4, fill: t.brand }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function WeekdayRadarChart({ byWeekday }: { byWeekday: number[] }) {
  const t = useRechartsTheme();
  const data = useMemo(
    () => DAY_LABELS.map((day, idx) => ({ day, scans: byWeekday[idx] || 0 })),
    [byWeekday]
  );

  if (!t.mounted) {
    return <div className="h-[190px] w-full rounded-xl bg-surface-2/60 animate-pulse" />;
  }

  return (
    <div className="w-full h-[190px] min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="70%">
          <PolarGrid stroke={t.grid} />
          <PolarAngleAxis
            dataKey="day"
            tick={{ fill: t.label, fontSize: 10.5, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const row = payload[0]?.payload;
              return (
                <div className="rounded-xl border border-[#11140F]/12 dark:border-[#00E9A3]/30 bg-white/95 dark:bg-[#0A120E]/95 px-2.5 py-1.5 shadow-lg text-[10.5px] font-mono">
                  <div className="font-semibold text-[#11140F] dark:text-white">{row.day}</div>
                  <div className="text-[#007A52] dark:text-[#00E9A3]">
                    {row.scans.toLocaleString()} scans
                  </div>
                </div>
              );
            }}
          />
          <Radar
            dataKey="scans"
            stroke={t.brand}
            strokeWidth={2}
            fill={t.brand}
            fillOpacity={0.28}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TopCitiesBarChart({
  items,
}: {
  items: Array<{ label: string; scans: number }>;
}) {
  const t = useRechartsTheme();
  if (!items.length) {
    return (
      <div className="h-[175px] flex items-center justify-center text-xs text-muted-foreground">
        No location data yet.
      </div>
    );
  }
  if (!t.mounted) {
    return <div className="h-[175px] w-full rounded-xl bg-surface-2/60 animate-pulse" />;
  }

  return (
    <div className="w-full h-[175px] min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={items.slice(0, 6)} layout="vertical" margin={{ top: 0, right: 14, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={t.grid} horizontal={false} />
          <XAxis
            type="number"
            allowDecimals={false}
            axisLine={false}
            tickLine={false}
            tick={{ fill: t.tick, fontSize: 10, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={92}
            axisLine={false}
            tickLine={false}
            tick={{ fill: t.label, fontSize: 10.5 }}
          />
          <Tooltip
            cursor={{ fill: t.isDark ? 'rgba(0,233,163,0.06)' : 'rgba(0,122,82,0.05)' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const row = payload[0]?.payload;
              return (
                <div className="rounded-xl border border-[#11140F]/12 dark:border-[#00E9A3]/30 bg-white/95 dark:bg-[#0A120E]/95 px-2.5 py-1.5 shadow-lg text-[10.5px] font-mono">
                  <div className="font-semibold text-[#11140F] dark:text-white">{row.label}</div>
                  <div className="text-[#007A52] dark:text-[#00E9A3]">
                    {row.scans.toLocaleString()} scans
                  </div>
                </div>
              );
            }}
          />
          <Bar dataKey="scans" fill={t.brand} radius={[0, 6, 6, 0]} barSize={15} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
