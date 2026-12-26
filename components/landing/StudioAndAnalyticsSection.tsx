'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Zap,
  MoreHorizontal,
  Plus,
  Calendar,
  Download,
  Sparkles,
  Check,
  X,
  ArrowUpRight,
  ArrowDownRight,
  Layers,
} from 'lucide-react';
import { FluidReveal } from '@/components/motion/FluidReveal';

interface StudioPreset {
  id: string;
  label: string;
  shortCode: string;
  domainPath: string;
  gaugePct: number;
  filledSegments: number;
  progressLabel: string;
  totalScans: string;
  scanTrend: string;
  aiOps: string;
  aiTrend: string;
  retentionPct: string;
  cachePct: number;
  totalEndpointOps: string;
  highlightIdx: number;
  diffTitle: string;
  diffMeta: string;
}

const STUDIO_PRESETS: StudioPreset[] = [
  {
    id: 'all',
    label: 'Studio Overview',
    shortCode: 'QR',
    domainPath: 'qr.dynamicqr.co/menu',
    gaugePct: 67.1,
    filledSegments: 9,
    progressLabel: '312 of 465 campaigns',
    totalScans: '312',
    scanTrend: '18.2%',
    aiOps: '443',
    aiTrend: '24.6%',
    retentionPct: '68.4%',
    cachePct: 38.4,
    totalEndpointOps: '443k',
    highlightIdx: 2,
    diffTitle: 'Export 300 DPI',
    diffMeta: '+2 SVG · 10% quiet zone',
  },
  {
    id: 'art',
    label: 'AI QR Art Studio',
    shortCode: 'vC',
    domainPath: 'dynamicqr.co/c/yemuel-inc',
    gaugePct: 84.6,
    filledSegments: 11,
    progressLabel: '393 of 465 scans locked',
    totalScans: '418',
    scanTrend: '24.5%',
    aiOps: '512',
    aiTrend: '14.2%',
    retentionPct: '74.2%',
    cachePct: 52.0,
    totalEndpointOps: '512k',
    highlightIdx: 0,
    diffTitle: 'Verify SVG',
    diffMeta: 'Level H · 98% contrast',
  },
  {
    id: 'domains',
    label: 'Custom Domain DNS',
    shortCode: 'DB',
    domainPath: 'qr.brand.com/launch',
    gaugePct: 92.3,
    filledSegments: 12,
    progressLabel: '429 of 465 edge routes',
    totalScans: '540',
    scanTrend: '31.0%',
    aiOps: '389',
    aiTrend: '19.8%',
    retentionPct: '81.6%',
    cachePct: 64.8,
    totalEndpointOps: '389k',
    highlightIdx: 3,
    diffTitle: 'Check SSL',
    diffMeta: 'TLS 1.3 · 7.4ms edge',
  },
];

const ENDPOINT_COLUMNS = [
  { label: 'QR Art', pct: '22%', up: false, count: '98', heightPct: 54 },
  { label: 'Print', pct: '18%', up: false, count: '80', heightPct: 46 },
  { label: 'vCards', pct: '43%', up: true, count: '190', heightPct: 84 },
  { label: 'Domains', pct: '10%', up: false, count: '44', heightPct: 34 },
];

// 7 rows x 16 cols stepped decay heatmap matching the reference card cadence
const HEATMAP_ROWS = 7;
const HEATMAP_COLS = 16;

function getHeatmapCellOpacity(row: number, col: number, tick: number): number {
  const maxActiveForRow = HEATMAP_COLS - Math.floor((row * 1.45) % 10) - (row >= 4 ? 3 : 0);
  if (col > maxActiveForRow) {
    return col % 3 === 0 && row < 4 ? 0.08 : 0.04;
  }
  const waveShift = ((col + row + tick) % 5) * 0.06;
  const decay = 1 - col / (HEATMAP_COLS + 1);
  return Math.max(0.14, Math.min(0.98, decay * 0.92 + 0.16 - waveShift));
}

export default function StudioAndAnalyticsSection() {
  const [presetIdx, setPresetIdx] = useState(0);
  const [selectedEndpoint, setSelectedEndpoint] = useState<number>(2);
  const [pulseTick, setPulseTick] = useState(0);
  const [rangeLabel, setRangeLabel] = useState<'30d' | '7d'>('30d');
  const [diffExpanded, setDiffExpanded] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setPulseTick((t) => (t + 1) % 12);
    }, 2400);
    return () => clearInterval(timer);
  }, []);

  const current = STUDIO_PRESETS[presetIdx];
  const totalGaugeSegments = 13;

  // Build 13 radial arc segments from -180deg (left) to 0deg (right)
  const arcSegments = Array.from({ length: totalGaugeSegments }, (_, i) => {
    const gapDeg = 3.6;
    const sweepDeg = (180 - gapDeg * (totalGaugeSegments - 1)) / totalGaugeSegments;
    const startDeg = 180 + i * (sweepDeg + gapDeg);
    const endDeg = startDeg + sweepDeg;

    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const cx = 160;
    const cy = 158;
    const rOuter = 138;
    const rInner = 92;

    const x1o = cx + rOuter * Math.cos(toRad(startDeg));
    const y1o = cy + rOuter * Math.sin(toRad(startDeg));
    const x2o = cx + rOuter * Math.cos(toRad(endDeg));
    const y2o = cy + rOuter * Math.sin(toRad(endDeg));
    const x2i = cx + rInner * Math.cos(toRad(endDeg));
    const y2i = cy + rInner * Math.sin(toRad(endDeg));
    const x1i = cx + rInner * Math.cos(toRad(startDeg));
    const y1i = cy + rInner * Math.sin(toRad(startDeg));

    const d = [
      `M ${x1o.toFixed(2)} ${y1o.toFixed(2)}`,
      `A ${rOuter} ${rOuter} 0 0 1 ${x2o.toFixed(2)} ${y2o.toFixed(2)}`,
      `L ${x2i.toFixed(2)} ${y2i.toFixed(2)}`,
      `A ${rInner} ${rInner} 0 0 0 ${x1i.toFixed(2)} ${y1i.toFixed(2)}`,
      'Z',
    ].join(' ');

    const isFilled = i < current.filledSegments - 1;
    const isTip = i === current.filledSegments - 1;
    return { d, isFilled, isTip };
  });

  // Circular dial perimeter dots (12 evenly placed dots below/around the dial arc)
  const dialDots = Array.from({ length: 12 }, (_, idx) => {
    const angleDeg = 20 + idx * 18.5; // Bottom/left-right sweep complementing top coral arc
    const rad = (angleDeg * Math.PI) / 180;
    const r = 68;
    return {
      x: 88 + r * Math.cos(rad),
      y: 88 + r * Math.sin(rad),
    };
  });

  const cacheRadius = 68;
  const cacheCircumference = 2 * Math.PI * cacheRadius;
  const cacheDashOffset = cacheCircumference * (1 - current.cachePct / 100);

  return (
    <section
      id="studio"
      className="py-8 lg:py-12 px-4 sm:px-6 md:px-8 max-w-[1120px] mx-auto font-sans"
    >
      {/* Editorial Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-7">
        <FluidReveal preset="blurRise" threshold={0.15} className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-[0.14em] text-[#007A52] dark:text-[#00E9A3]">
            <span className="text-[#11140F]/35 dark:text-white/35">03</span>
            <span aria-hidden="true" className="text-[#11140F]/25 dark:text-white/25">/</span>
            <Layers className="w-3.5 h-3.5" />
            <span>Studio &amp; Telemetry</span>
          </div>
          <h2
            className="text-2xl sm:text-3xl font-bold tracking-[-0.03em] leading-[1.1] text-[#11140F] dark:text-white"
            style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
          >
            Print craft meets live telemetry.{' '}
            <span className="text-[#11140F]/45 dark:text-white/45 font-semibold">
              From studio SVG to city-level scans.
            </span>
          </h2>
        </FluidReveal>

        <FluidReveal preset="glideLeft" delayMs={90} threshold={0.15}>
          <p className="text-[13.5px] text-[#11140F]/60 dark:text-white/60 max-w-[40ch]">
            Branded QR art, 300 DPI print sheets, zero-cookie scan heatmaps, session replays, and edge SSL routing.
          </p>
        </FluidReveal>
      </div>

      {/* Borderless Bento Layout — Each Card Reveals Independently */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 items-stretch">
        {/* MOBILE TOP ACTION STRIP (Shown right at top on mobile for immediate interaction) */}
        <FluidReveal preset="fade" delayMs={60} threshold={0.12} className="lg:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-0.5">
          <div className="flex items-center -space-x-2">
            {STUDIO_PRESETS.map((preset, idx) => {
              const isActive = idx === presetIdx;
              const chipColors = [
                'bg-[#E67E5C] text-white',
                'bg-[#171717] text-white',
                'bg-[#A4988D] text-white',
              ];
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setPresetIdx(idx);
                    setSelectedEndpoint(preset.highlightIdx);
                  }}
                  className={`w-8 h-8 rounded-full border-2 border-[#F7F8F5] dark:border-[#080907] text-[10px] font-bold flex items-center justify-center transition-transform cursor-pointer ${
                    chipColors[idx]
                  } ${isActive ? 'ring-2 ring-[#F25C32] z-10 scale-105' : ''}`}
                  title={preset.label}
                >
                  {preset.shortCode}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <Link
              href="/#workspace"
              className="h-8 px-3 rounded-full bg-[#171717] dark:bg-white text-white dark:text-[#171717] text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3 h-3" />
              <span>Connect</span>
            </Link>
            <button
              type="button"
              onClick={() => setRangeLabel((r) => (r === '30d' ? '7d' : '30d'))}
              className="h-8 px-2.5 rounded-full bg-white dark:bg-[#171A15] text-[#141513] dark:text-white text-[10.5px] font-mono font-semibold inline-flex items-center gap-1 cursor-pointer shadow-xs shrink-0"
            >
              <Calendar className="w-3 h-3" />
              <span>{rangeLabel}</span>
            </button>
            <Link
              href="/#workspace?section=analyst"
              className="h-8 px-3 rounded-full bg-[#F25C32] text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
            >
              <Sparkles className="w-3 h-3" />
              <span>Ask Analyst</span>
            </Link>
          </div>
        </div>
        </FluidReveal>

        {/* LEFT TALL CARD: Studio Overview */}
        <FluidReveal
          preset="glideRight"
          delayMs={80}
          threshold={0.12}
          className="lg:col-span-5 h-full"
          innerClassName="h-full"
        >
        <div className="h-full rounded-[26px] bg-white dark:bg-[#151813] p-5 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5 shadow-[0_14px_36px_-16px_rgba(0,0,0,0.12)] dark:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.65)]">
          <div className="space-y-3.5 sm:space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-[19px] sm:text-[22px] font-bold tracking-tight text-[#141513] dark:text-white">
                {current.label}
              </h3>
              <button
                type="button"
                onClick={() => {
                  const next = (presetIdx + 1) % STUDIO_PRESETS.length;
                  setPresetIdx(next);
                  setSelectedEndpoint(STUDIO_PRESETS[next].highlightIdx);
                }}
                className="w-9 h-9 rounded-full bg-[#F5F3EF] dark:bg-white/[0.07] hover:bg-[#ECE9E2] dark:hover:bg-white/12 flex items-center justify-center text-[#141513]/70 dark:text-white/75 transition-colors cursor-pointer"
                title="Cycle studio view"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#F7F5F2] dark:bg-white/[0.05] px-3.5 py-2.5 flex items-center gap-2 text-[11.5px] sm:text-[12px] text-[#141513]/75 dark:text-white/75">
              <Zap className="w-3.5 h-3.5 text-[#F25C32] shrink-0" />
              <span>
                Your QR routes sit in the top <strong className="text-[#F25C32] font-bold">15%</strong> for scan lock
              </span>
            </div>
          </div>

          {/* Segmented Arc Gauge */}
          <div className="relative pt-1 pb-1.5 flex flex-col items-center">
            <svg viewBox="0 0 320 176" className="w-full max-w-[260px] sm:max-w-[290px] overflow-visible">
              {arcSegments.map((seg, i) => (
                <path
                  key={i}
                  d={seg.d}
                  className="transition-all duration-500"
                  fill={
                    seg.isFilled
                      ? '#F25C32'
                      : seg.isTip
                      ? '#F79D82'
                      : 'rgba(130, 125, 118, 0.16)'
                  }
                />
              ))}
            </svg>

            <div className="absolute bottom-6 sm:bottom-7 inset-x-0 flex flex-col items-center text-center pointer-events-none">
              <div className="text-[32px] sm:text-[40px] font-bold tracking-tight leading-none text-[#141513] dark:text-white tabular-nums">
                {current.gaugePct}%
              </div>
              <div className="text-[10.5px] sm:text-[11px] text-[#141513]/55 dark:text-white/55 mt-1">
                Monthly scan goal
              </div>
              <div className="mt-1.5 sm:mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F25C32]/[0.12] text-[#D94821] dark:text-[#FF8563] text-[10px] sm:text-[10.5px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F25C32]" />
                <span>{current.progressLabel}</span>
              </div>
            </div>

            <div className="w-full max-w-[240px] sm:max-w-[260px] flex items-center justify-between text-[10px] font-mono text-[#141513]/40 dark:text-white/40 -mt-1">
              <span>0</span>
              <span>465 scans</span>
            </div>
          </div>

          {/* Bottom 2 Nested Stat Sub-Cards */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <div className="rounded-2xl bg-[#F7F5F2] dark:bg-white/[0.04] p-3 sm:p-4 space-y-2">
              <div className="flex items-start justify-between gap-1">
                <span className="text-[11px] sm:text-[11.5px] leading-tight text-[#141513]/65 dark:text-white/65 font-medium">
                  Total
                  <br />
                  Requests
                </span>
                <span className="inline-flex items-center gap-0.5 px-1.5 sm:px-2 py-0.5 rounded-full bg-[#F25C32] text-white text-[9.5px] sm:text-[10px] font-semibold shrink-0">
                  {current.scanTrend}
                  <ArrowUpRight className="w-2.5 h-2.5" />
                </span>
              </div>
              <div className="text-[24px] sm:text-[30px] font-bold tracking-tight text-[#141513] dark:text-white leading-none tabular-nums">
                {current.totalScans}
              </div>
            </div>

            <div className="rounded-2xl bg-[#F7F5F2] dark:bg-white/[0.04] p-3 sm:p-4 space-y-2">
              <div className="flex items-start justify-between gap-1">
                <span className="text-[11px] sm:text-[11.5px] leading-tight text-[#141513]/65 dark:text-white/65 font-medium">
                  AI Ops
                  <br />
                  used
                </span>
                <span className="inline-flex items-center gap-0.5 px-1.5 sm:px-2 py-0.5 rounded-full bg-[#141513] dark:bg-white text-white dark:text-[#141513] text-[9.5px] sm:text-[10px] font-semibold shrink-0">
                  {current.aiTrend}
                  <ArrowDownRight className="w-2.5 h-2.5" />
                </span>
              </div>
              <div className="text-[24px] sm:text-[30px] font-bold tracking-tight text-[#141513] dark:text-white leading-none tabular-nums">
                {current.aiOps}
              </div>
            </div>
          </div>
        </div>
        </FluidReveal>

        {/* RIGHT COLUMN: Pill Toolbar (Desktop) + Responsive Side-by-Side Bento Rows */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-3.5 sm:gap-4">
          {/* Desktop Action Pill Strip */}
          <FluidReveal preset="blurRise" delayMs={60} threshold={0.12} className="hidden lg:block">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center -space-x-2">
              {STUDIO_PRESETS.map((preset, idx) => {
                const isActive = idx === presetIdx;
                const chipColors = [
                  'bg-[#E67E5C] text-white',
                  'bg-[#171717] text-white',
                  'bg-[#A4988D] text-white',
                ];
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setPresetIdx(idx);
                      setSelectedEndpoint(preset.highlightIdx);
                    }}
                    className={`w-9 h-9 rounded-full border-2 border-[#F7F8F5] dark:border-[#080907] text-[11px] font-bold flex items-center justify-center transition-transform cursor-pointer ${
                      chipColors[idx]
                    } ${isActive ? 'ring-2 ring-[#F25C32] z-10 scale-105' : 'hover:z-10 hover:scale-105'}`}
                    title={preset.label}
                  >
                    {preset.shortCode}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/#workspace"
                className="h-9 px-3.5 rounded-full bg-[#171717] dark:bg-white text-white dark:text-[#171717] text-[12px] font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Connect</span>
              </Link>

              <button
                type="button"
                onClick={() => setRangeLabel((r) => (r === '30d' ? '7d' : '30d'))}
                className="h-9 px-2.5 rounded-full bg-white dark:bg-[#151813] text-[#141513] dark:text-white text-[11px] font-mono font-semibold inline-flex items-center gap-1 cursor-pointer shadow-xs hover:opacity-90 transition-opacity"
                title="Toggle telemetry window"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>{rangeLabel}</span>
              </button>

              <Link
                href="/#workspace?section=links"
                className="h-9 px-3.5 rounded-full bg-white dark:bg-[#151813] text-[#141513] dark:text-white text-[12px] font-semibold inline-flex items-center gap-1.5 shadow-xs hover:opacity-90 transition-opacity"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Report</span>
              </Link>

              <Link
                href="/#workspace?section=analyst"
                className="h-9 px-4 rounded-full bg-[#F25C32] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 hover:bg-[#E14F26] transition-colors shadow-xs"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Ask Analyst</span>
              </Link>
            </div>
          </div>
          </FluidReveal>

          {/* Middle Row: Side-by-Side EVEN ON MOBILE (7 cols Heatmap + 5 cols Circular Dial) */}
          <div className="grid grid-cols-12 gap-3 sm:gap-4 items-center">
            {/* Heatmap Card */}
            <FluidReveal
              preset="curtainReveal"
              delayMs={150}
              threshold={0.12}
              className="col-span-7 sm:col-span-8 min-w-0"
            >
            <div className="rounded-[22px] sm:rounded-[26px] bg-white dark:bg-[#151813] p-3.5 sm:p-5 space-y-2.5 sm:space-y-3 shadow-[0_12px_30px_-14px_rgba(0,0,0,0.1)] dark:shadow-none min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[11.5px] sm:text-[13.5px] font-semibold text-[#141513] dark:text-white truncate">
                    Scan Retention
                  </span>
                  <span className="hidden xs:inline-flex px-1.5 sm:px-2 py-0.5 rounded-full bg-[#34D399]/20 text-[#1F5E42] dark:text-[#34D399] text-[9px] sm:text-[10px] font-mono font-bold shrink-0">
                    +2.0%
                  </span>
                </div>
                <span className="text-[18px] sm:text-[26px] font-bold tracking-tight text-[#141513] dark:text-white tabular-nums shrink-0">
                  {current.retentionPct}
                </span>
              </div>

              {/* Stepped Activity Tile Matrix */}
              <div className="space-y-1">
                {Array.from({ length: HEATMAP_ROWS }, (_, row) => (
                  <div
                    key={row}
                    className="grid gap-[3px] sm:gap-1"
                    style={{ gridTemplateColumns: `repeat(${HEATMAP_COLS}, minmax(0, 1fr))` }}
                  >
                    {Array.from({ length: HEATMAP_COLS }, (_, col) => {
                      const alpha = getHeatmapCellOpacity(row, col, pulseTick);
                      return (
                        <div
                          key={col}
                          className="h-2 sm:h-2.5 rounded-[2px] sm:rounded-[3px] transition-colors duration-700"
                          style={{
                            backgroundColor: `rgba(242, 92, 50, ${alpha.toFixed(2)})`,
                          }}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-1 text-[9px] sm:text-[10px] text-[#141513]/45 dark:text-white/45 pt-0.5">
                <span>Less</span>
                {[0.18, 0.36, 0.56, 0.78, 0.96].map((op, i) => (
                  <span
                    key={i}
                    className="w-2 sm:w-2.5 h-1.5 sm:h-2 rounded-[2px]"
                    style={{ backgroundColor: `rgba(242, 92, 50, ${op})` }}
                  />
                ))}
                <span>More</span>
              </div>
            </div>
            </FluidReveal>

            {/* Circular Dark Dial (Side-by-Side on Mobile!) */}
            <FluidReveal
              preset="springBloom"
              delayMs={230}
              threshold={0.12}
              className="col-span-5 sm:col-span-4 flex justify-center"
            >
              <div className="w-[132px] h-[132px] sm:w-[176px] sm:h-[176px] rounded-full bg-[#151513] shadow-[0_18px_36px_-14px_rgba(0,0,0,0.45)] relative flex flex-col items-center justify-center shrink-0">
                <svg viewBox="0 0 176 176" className="absolute inset-0 w-full h-full">
                  {dialDots.map((dot, idx) => (
                    <circle
                      key={idx}
                      cx={dot.x}
                      cy={dot.y}
                      r={idx === pulseTick % 12 ? 3.8 : 3}
                      fill={idx === pulseTick % 12 ? '#F25C32' : '#FFFFFF'}
                      opacity={idx === pulseTick % 12 ? 1 : 0.85}
                      className="transition-all duration-500"
                    />
                  ))}
                  <circle
                    cx="88"
                    cy="88"
                    r={cacheRadius}
                    fill="none"
                    stroke="#F25C32"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={cacheCircumference}
                    strokeDashoffset={cacheDashOffset}
                    transform="rotate(-145 88 88)"
                    className="transition-all duration-700"
                  />
                </svg>

                <div className="relative z-10 text-center px-2">
                  <div className="text-[17px] sm:text-[22px] font-bold text-white leading-tight tabular-nums">
                    {current.cachePct}%
                  </div>
                  <div className="text-[9px] sm:text-[10.5px] text-white/60 leading-tight">
                    Cache hit rate
                  </div>
                </div>
              </div>
            </FluidReveal>
          </div>

          {/* Bottom Row: 2-Col Side-by-Side EVEN ON MOBILE! */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 flex-1">
            {/* Left: Coral Action / Print & Diff Card */}
            <FluidReveal
              preset="ghostTrail"
              delayMs={240}
              threshold={0.12}
              className="min-w-0 h-full"
              innerClassName="h-full"
            >
            <div className="h-full rounded-[22px] sm:rounded-[26px] bg-gradient-to-br from-[#F4683D] to-[#EB4F23] p-3.5 sm:p-5 text-white flex flex-col justify-between gap-3 sm:gap-4 relative overflow-hidden shadow-sm min-w-0">
              <span
                aria-hidden="true"
                className="pointer-events-none select-none absolute -right-2 -top-4 text-[90px] sm:text-[120px] font-black leading-none text-white/[0.11] tracking-tighter"
              >
                QR
              </span>

              <div className="relative z-10 space-y-2">
                <div>
                  <div className="text-[13.5px] sm:text-[16.5px] font-bold tracking-tight leading-tight">
                    Print &amp; Route Live
                  </div>
                  <div className="text-[10px] sm:text-[11.5px] font-mono text-white/80 truncate mt-0.5">
                    {current.domainPath}
                  </div>
                </div>

                <div className="space-y-1 pt-0.5 font-mono text-[9px] sm:text-[10px] text-white/75">
                  <div className="flex items-center gap-1.5">
                    <span>+</span>
                    <div className="h-1 sm:h-1.5 w-14 sm:w-24 rounded-full bg-white/35" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span>−</span>
                    <div className="h-1 sm:h-1.5 w-20 sm:w-32 rounded-full bg-white/25" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span>+</span>
                    <div className="h-1 sm:h-1.5 w-12 sm:w-20 rounded-full bg-white/40" />
                  </div>
                </div>
              </div>

              <div className="relative z-10 rounded-[15px] sm:rounded-[18px] bg-white text-[#141513] p-2.5 sm:p-3 shadow-md space-y-1.5 sm:space-y-2">
                <div className="flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDiffExpanded((d) => !d)}
                    className="flex-1 h-7 sm:h-9 px-2 sm:px-3 rounded-full bg-[#F25C32] hover:bg-[#E14F26] text-white text-[10px] sm:text-[12px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer truncate"
                  >
                    <Check className="w-3 h-3 shrink-0" />
                    <span className="truncate">{diffExpanded ? 'Verified' : current.diffTitle}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = (presetIdx + 1) % STUDIO_PRESETS.length;
                      setPresetIdx(next);
                      setSelectedEndpoint(STUDIO_PRESETS[next].highlightIdx);
                    }}
                    className="w-7 h-7 sm:w-9 sm:h-9 rounded-full border border-[#141513]/12 hover:bg-[#F5F3EF] text-[#141513]/70 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    title="Next live preview"
                  >
                    <X className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  </button>
                </div>

                <div className="rounded-lg sm:rounded-xl bg-[#F6F4F0] px-2 sm:px-3 py-1.5 sm:py-2">
                  <div className="text-[10px] sm:text-[11.5px] font-semibold text-[#141513] truncate">
                    {current.diffMeta}
                  </div>
                  <div className="text-[8.5px] sm:text-[10px] text-[#141513]/50 truncate">
                    Synced 4 min ago
                  </div>
                </div>
              </div>
            </div>
            </FluidReveal>

            {/* Right: Scans / Credits by Endpoint Bar Card */}
            <FluidReveal
              preset="blurRise"
              delayMs={320}
              threshold={0.12}
              className="min-w-0 h-full"
              innerClassName="h-full"
            >
            <div className="h-full rounded-[22px] sm:rounded-[26px] bg-white dark:bg-[#151813] p-3.5 sm:p-5 flex flex-col justify-between gap-2.5 sm:gap-3 shadow-[0_12px_30px_-14px_rgba(0,0,0,0.1)] dark:shadow-none min-w-0">
              <div className="flex items-start justify-between gap-1.5">
                <div className="text-[11px] sm:text-[13px] font-medium text-[#141513]/70 dark:text-white/70 leading-tight">
                  Scans by
                  <br />
                  Micro-Tool
                </div>
                <Link
                  href="/#workspace?section=analyst"
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#F5F3EF] dark:bg-white/[0.06] hover:bg-[#ECE9E2] dark:hover:bg-white/12 flex items-center justify-center text-[#141513]/70 dark:text-white/75 transition-colors shrink-0"
                  title="Inspect tool telemetry"
                >
                  <MoreHorizontal className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="text-[22px] sm:text-[28px] font-bold tracking-tight text-[#141513] dark:text-white leading-none tabular-nums">
                  {current.totalEndpointOps}
                </span>
                <span className="text-[10px] sm:text-[11.5px] text-[#141513]/50 dark:text-white/50">
                  this cycle
                </span>
              </div>

              {/* 4-Column Hatched vs Solid Coral Chart */}
              <div className="grid grid-cols-4 gap-1 sm:gap-2 pt-1 items-end h-[112px] sm:h-[132px]">
                {ENDPOINT_COLUMNS.map((col, idx) => {
                  const isActive = idx === selectedEndpoint;
                  return (
                    <button
                      key={col.label}
                      type="button"
                      onClick={() => setSelectedEndpoint(idx)}
                      className="flex flex-col items-center justify-end h-full gap-1 sm:gap-1.5 group cursor-pointer focus:outline-none min-w-0"
                    >
                      <span
                        className={`text-[8.5px] sm:text-[10px] font-mono flex items-center gap-0.5 ${
                          isActive
                            ? 'text-[#141513] dark:text-white font-bold'
                            : 'text-[#141513]/50 dark:text-white/50'
                        }`}
                      >
                        {col.pct}
                        <span>{col.up ? '↗' : '↘'}</span>
                      </span>

                      <div className="w-full h-[72px] sm:h-[86px] rounded-lg sm:rounded-xl bg-[#F6F4F0] dark:bg-white/[0.04] p-0.5 flex items-end overflow-hidden relative">
                        <div
                          className="w-full rounded-[7px] sm:rounded-[10px] transition-all duration-500 flex items-start justify-center pt-1 sm:pt-1.5"
                          style={{
                            height: `${col.heightPct}%`,
                            background: isActive
                              ? 'linear-gradient(180deg, #FF7B54 0%, #EE5428 100%)'
                              : 'repeating-linear-gradient(-45deg, rgba(242, 92, 50, 0.34), rgba(242, 92, 50, 0.34) 3px, rgba(242, 92, 50, 0.08) 3px, rgba(242, 92, 50, 0.08) 6px)',
                          }}
                        >
                          <span
                            className={`px-1 sm:px-1.5 py-0.5 rounded-full text-[8px] sm:text-[9.5px] font-bold tabular-nums shadow-2xs ${
                              isActive
                                ? 'bg-[#171717] text-white'
                                : 'bg-white dark:bg-[#1E221B] text-[#141513] dark:text-white'
                            }`}
                          >
                            {col.count}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`text-[8.5px] sm:text-[10.5px] truncate max-w-full ${
                          isActive
                            ? 'font-bold text-[#141513] dark:text-white'
                            : 'text-[#141513]/55 dark:text-white/55'
                        }`}
                      >
                        {col.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            </FluidReveal>
          </div>
        </div>
      </div>
    </section>
  );
}
