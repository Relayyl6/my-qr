'use client';

import { useEffect, useState } from 'react';
import {
  Palette,
  Printer,
  BarChart3,
  Video,
  Globe2,
  ShieldCheck,
  Lock,
  Layers,
  MousePointer2,
} from 'lucide-react';

const ART_PRESETS = [
  { name: 'Emerald Botanical', c1: '#064E3B', c2: '#10B981', score: '98%' },
  { name: 'Warm Gold Foil', c1: '#78350F', c2: '#D97706', score: '96%' },
  { name: 'Swiss Minimalist', c1: '#11140F', c2: '#3F473B', score: '99%' },
];

const SPARK_BARS = [38, 62, 48, 84, 70, 96, 78, 92];

export default function StudioAndAnalyticsSection() {
  const [activePreset, setActivePreset] = useState(0);
  const [pulseTick, setPulseTick] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setPulseTick((t) => t + 1);
      setActivePreset((p) => (p + 1) % ART_PRESETS.length);
    }, 2200);
    return () => clearInterval(timer);
  }, []);

  const currentPreset = ART_PRESETS[activePreset];
  const cursorPositions = [
    { left: '22%', top: '34%' },
    { left: '62%', top: '42%' },
    { left: '46%', top: '66%' },
  ];
  const cursorPos = cursorPositions[pulseTick % cursorPositions.length];

  return (
    <section
      id="studio"
      className="py-12 lg:py-16 px-4 sm:px-6 md:px-8 max-w-[1040px] mx-auto border-t border-[#11140F]/10 dark:border-white/10 font-sans"
    >
      {/* Editorial Header — Concise */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-wider text-[#2F6B4F] dark:text-[#34D399]">
            <Layers className="w-3.5 h-3.5" />
            <span>Studio &amp; Telemetry</span>
          </div>
          <h2
            className="text-2xl sm:text-3xl font-bold tracking-[-0.03em] leading-[1.1] text-[#11140F] dark:text-white"
            style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
          >
            Print craft meets live telemetry.
          </h2>
        </div>

        <p className="text-[13.5px] text-[#11140F]/60 dark:text-white/60 max-w-[38ch]">
          Branded QR art, 300 DPI print sheets, zero-cookie analytics, session playback, and edge SSL domains.
        </p>
      </div>

      {/* Bento Grid: Animated Showcase Left + 2x2 Animated Micro-Tools Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* LEFT FEATURE CARD: Animated AI QR Art Studio */}
        <div className="lg:col-span-5 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-xs group hover:border-[#2F6B4F]/40 dark:hover:border-[#34D399]/40 transition-colors">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#34D399]/15 border border-[#2F6B4F]/20 dark:border-[#34D399]/30 text-[#2F6B4F] dark:text-[#34D399] flex items-center justify-center">
                  <Palette className="w-4 h-4" />
                </div>
                <h3 className="text-[17px] font-bold tracking-tight text-[#11140F] dark:text-white">
                  AI QR Art Studio
                </h3>
              </div>
              <p className="text-[12.5px] text-[#11140F]/60 dark:text-white/60">
                Custom gradients &amp; Level H emblems tuned for fast scan lock.
              </p>
            </div>
            <span className="text-[10px] font-mono font-semibold text-[#2F6B4F] dark:text-[#34D399] bg-[#34D399]/15 px-2.5 py-0.5 rounded-full shrink-0">
              {currentPreset.score} Scan
            </span>
          </div>

          {/* Interactive Animated QR Gradient Preview */}
          <div className="relative rounded-2xl bg-[#F4F6F2] dark:bg-[#0B0D0A] border border-[#11140F]/10 dark:border-white/10 p-5 flex items-center justify-center overflow-hidden">
            <div
              className="relative w-28 h-28 rounded-2xl p-2.5 bg-white shadow-md transition-all duration-700 flex items-center justify-center"
              style={{
                boxShadow: `0 16px 36px -10px ${currentPreset.c2}55`,
              }}
            >
              {/* Styled SVG Module Grid shifting color gradient smoothly */}
              <svg viewBox="0 0 21 21" className="w-full h-full">
                <defs>
                  <linearGradient id="studio-qr-grad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={currentPreset.c1} />
                    <stop offset="100%" stopColor={currentPreset.c2} />
                  </linearGradient>
                </defs>
                <rect x="0" y="0" width="7" height="7" rx="1.6" fill="none" stroke="url(#studio-qr-grad)" strokeWidth="1.5" />
                <rect x="2" y="2" width="3" height="3" rx="0.8" fill="url(#studio-qr-grad)" />
                <rect x="14" y="0" width="7" height="7" rx="1.6" fill="none" stroke="url(#studio-qr-grad)" strokeWidth="1.5" />
                <rect x="16" y="2" width="3" height="3" rx="0.8" fill="url(#studio-qr-grad)" />
                <rect x="0" y="14" width="7" height="7" rx="1.6" fill="none" stroke="url(#studio-qr-grad)" strokeWidth="1.5" />
                <rect x="2" y="16" width="3" height="3" rx="0.8" fill="url(#studio-qr-grad)" />
                <rect x="9" y="1" width="2" height="2" rx="0.6" fill="url(#studio-qr-grad)" />
                <rect x="1" y="9" width="2" height="2" rx="0.6" fill="url(#studio-qr-grad)" />
                <rect x="17" y="10" width="2" height="2" rx="0.6" fill="url(#studio-qr-grad)" />
                <rect x="10" y="17" width="2" height="2" rx="0.6" fill="url(#studio-qr-grad)" />
                <rect x="15" y="15" width="4" height="4" rx="1" fill="url(#studio-qr-grad)" />
                <circle cx="10.5" cy="10.5" r="3" fill="url(#studio-qr-grad)" className="transition-transform duration-500" />
                <path d="M10.5 8.8 L11.8 11.7 L9.2 11.7 Z" fill="#FFFFFF" />
              </svg>

              {/* Animated Scan Sweep Laser */}
              <div
                className="pointer-events-none absolute inset-x-1.5 h-0.5 rounded-full transition-all duration-700"
                style={{
                  backgroundColor: currentPreset.c2,
                  boxShadow: `0 0 10px ${currentPreset.c2}`,
                  top: pulseTick % 2 === 0 ? '20%' : '78%',
                }}
              />
            </div>
          </div>

          {/* Clickable Preset Chips */}
          <div className="grid grid-cols-3 gap-2">
            {ART_PRESETS.map((preset, idx) => {
              const isSelected = idx === activePreset;
              return (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => setActivePreset(idx)}
                  className={`px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#2F6B4F] dark:border-[#34D399] bg-[#34D399]/10'
                      : 'border-[#11140F]/10 dark:border-white/10 bg-[#F4F6F2] dark:bg-[#161B13] hover:border-[#11140F]/25'
                  }`}
                >
                  <div
                    className="w-4 h-4 rounded-md mb-1"
                    style={{ background: `linear-gradient(135deg, ${preset.c1}, ${preset.c2})` }}
                  />
                  <div className="text-[11px] font-semibold text-[#11140F] dark:text-white truncate">
                    {preset.name.split(' ')[0]}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT 2x2 ANIMATED CARDS */}
        <div className="lg:col-span-7 grid grid-cols-2 grid-rows-2 gap-3 sm:gap-4">
          {/* Card 1: Physical Print Studio */}
          <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-3.5 sm:p-5 flex flex-col justify-between gap-3 shadow-xs group hover:-translate-y-0.5 transition-all min-w-0">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#11140F]/5 dark:bg-white/10 text-[#11140F] dark:text-white flex items-center justify-center shrink-0">
                    <Printer className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <h3 className="text-[13.5px] sm:text-[15px] font-bold leading-tight text-[#11140F] dark:text-white">
                    Print Studio
                  </h3>
                </div>
                <span className="text-[9.5px] sm:text-[10px] font-mono text-[#2F6B4F] dark:text-[#34D399] font-semibold shrink-0">
                  300 DPI
                </span>
              </div>
              <p className="text-[11px] sm:text-[12px] leading-snug text-[#11140F]/60 dark:text-white/60">
                Table tents &amp; posters with auto safe margins.
              </p>
            </div>

            <div className="rounded-xl bg-[#F4F6F2] dark:bg-[#0B0D0A] border border-[#11140F]/10 dark:border-white/10 px-2.5 sm:px-3 py-2 sm:py-2.5 flex items-center justify-between gap-1.5 min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-white border border-dashed border-[#2F6B4F]/60 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
                  <div className="w-3 h-3 sm:w-4 sm:h-4 rounded-sm bg-[#11140F]" />
                </div>
                <span className="text-[10px] sm:text-[11px] font-mono text-[#11140F]/70 dark:text-white/70 truncate">
                  10% quiet zone
                </span>
              </div>
              <span className="text-[9.5px] sm:text-[10px] font-mono text-[#2F6B4F] dark:text-[#34D399] font-semibold shrink-0">
                SVG · PDF
              </span>
            </div>
          </div>

          {/* Card 2: AI Campaign Analyst */}
          <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-3.5 sm:p-5 flex flex-col justify-between gap-3 shadow-xs group hover:-translate-y-0.5 transition-all min-w-0">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#34D399]/15 text-[#2F6B4F] dark:text-[#34D399] flex items-center justify-center shrink-0">
                    <BarChart3 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <h3 className="text-[13.5px] sm:text-[15px] font-bold leading-tight text-[#11140F] dark:text-white">
                    Campaign Analyst
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1 text-[9.5px] sm:text-[10px] font-mono text-[#2F6B4F] dark:text-[#34D399] font-semibold shrink-0">
                  <ShieldCheck className="w-3 h-3" />
                  0 Cookies
                </span>
              </div>
              <p className="text-[11px] sm:text-[12px] leading-snug text-[#11140F]/60 dark:text-white/60">
                Ask scan metrics &amp; peak hours in plain English.
              </p>
            </div>

            <div className="rounded-xl bg-[#F4F6F2] dark:bg-[#0B0D0A] border border-[#11140F]/10 dark:border-white/10 px-2.5 sm:px-3 py-2 flex items-end justify-between gap-1 sm:gap-1.5 h-11 sm:h-12">
              {SPARK_BARS.map((baseH, idx) => {
                const wave = ((pulseTick + idx) % 3) * 10;
                const heightPct = Math.min(100, Math.max(24, baseH - (idx % 2 === 0 ? wave : -wave / 2)));
                return (
                  <div
                    key={idx}
                    className="flex-1 rounded-t-sm bg-[#34D399]/75 dark:bg-[#34D399]/80 transition-all duration-700"
                    style={{ height: `${heightPct}%` }}
                  />
                );
              })}
            </div>
          </div>

          {/* Card 3: Session Replays */}
          <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-3.5 sm:p-5 flex flex-col justify-between gap-3 shadow-xs group hover:-translate-y-0.5 transition-all min-w-0">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#11140F]/5 dark:bg-white/10 text-[#11140F] dark:text-white flex items-center justify-center shrink-0">
                    <Video className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <h3 className="text-[13.5px] sm:text-[15px] font-bold leading-tight text-[#11140F] dark:text-white">
                    Session Replays
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1 text-[9.5px] sm:text-[10px] font-mono text-[#11140F]/55 dark:text-white/55 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#34D399] animate-pulse" />
                  Last 250
                </span>
              </div>
              <p className="text-[11px] sm:text-[12px] leading-snug text-[#11140F]/60 dark:text-white/60">
                Replay visitor taps across storefronts &amp; pages.
              </p>
            </div>

            <div className="relative rounded-xl bg-[#F4F6F2] dark:bg-[#0B0D0A] border border-[#11140F]/10 dark:border-white/10 px-2.5 sm:px-3 py-2 sm:py-2.5 h-11 sm:h-12 overflow-hidden flex flex-col justify-end">
              <MousePointer2
                className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#34D399] absolute transition-all duration-700 ease-in-out"
                style={{ left: cursorPos.left, top: cursorPos.top }}
              />
              <div className="w-full h-1 rounded-full bg-[#11140F]/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#34D399] rounded-full transition-all duration-700"
                  style={{ width: `${30 + ((pulseTick % 3) * 30)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Card 4: NameLaunch Domains */}
          <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-3.5 sm:p-5 flex flex-col justify-between gap-3 shadow-xs group hover:-translate-y-0.5 transition-all min-w-0">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#34D399]/15 text-[#2F6B4F] dark:text-[#34D399] flex items-center justify-center shrink-0">
                    <Globe2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <h3 className="text-[13.5px] sm:text-[15px] font-bold leading-tight text-[#11140F] dark:text-white">
                    NameLaunch DNS
                  </h3>
                </div>
                <span className="text-[9.5px] sm:text-[10px] font-mono text-[#2F6B4F] dark:text-[#34D399] font-semibold shrink-0">
                  TLS 1.3
                </span>
              </div>
              <p className="text-[11px] sm:text-[12px] leading-snug text-[#11140F]/60 dark:text-white/60">
                Branded domains with auto Cloudflare DNS &amp; SSL.
              </p>
            </div>

            <div className="rounded-xl bg-[#F4F6F2] dark:bg-[#0B0D0A] border border-[#11140F]/10 dark:border-white/10 px-2.5 sm:px-3 py-2 sm:py-2.5 flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px] font-mono min-w-0">
              <span className="flex items-center gap-1 sm:gap-1.5 text-[#11140F] dark:text-white truncate min-w-0">
                <Lock className="w-3 h-3 text-[#2F6B4F] dark:text-[#34D399] shrink-0" />
                <span className="truncate">qr.brand.com</span>
              </span>
              <span className="inline-flex items-center gap-1 text-[#2F6B4F] dark:text-[#34D399] font-semibold shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-[#34D399] animate-ping" />
                SSL Live
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
