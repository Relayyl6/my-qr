'use client';

import {
  Palette,
  Printer,
  BarChart3,
  Video,
  Globe2,
  ShieldCheck,
  Lock,
  Sparkles,
  Layers,
} from 'lucide-react';

export default function StudioAndAnalyticsSection() {
  return (
    <section
      id="studio"
      className="py-20 lg:py-28 px-4 sm:px-6 md:px-8 max-w-[1280px] mx-auto border-t border-[#11140F]/10 dark:border-white/10"
    >
      {/* Editorial Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-end mb-12">
        <div className="lg:col-span-7 space-y-3">
          <div className="inline-flex items-center gap-2 text-[12px] font-mono font-semibold uppercase tracking-wider text-[#2F6B4F] dark:text-[#34D399]">
            <Layers className="w-3.5 h-3.5" />
            <span>Studio, Analytics &amp; Infrastructure</span>
          </div>
          <h2
            className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-[-0.03em] leading-[1.08] text-[#11140F] dark:text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Print-grade craft backed by live telemetry.
          </h2>
        </div>

        <div className="lg:col-span-5">
          <p className="text-[15.5px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
            Design branded QR artwork, export 300 DPI print sheets, inspect live scan analytics and session replays, and serve links on your own verified domain.
          </p>
        </div>
      </div>

      {/* Architectural Full-Width 12-Col Bento Grid (Zero cramped narrow boxes) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
        {/* 1. AI QR Art Studio (6 cols) */}
        <div className="md:col-span-6 rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-6 sm:p-8 flex flex-col justify-between space-y-6 shadow-xs">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-[#34D399]/15 border border-[#2F6B4F]/20 dark:border-[#34D399]/30 text-[#2F6B4F] dark:text-[#34D399] flex items-center justify-center">
                <Palette className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-mono font-semibold text-[#2F6B4F] dark:text-[#34D399] bg-[#34D399]/15 px-2.5 py-1 rounded-full">
                ISO 18004 Verified
              </span>
            </div>
            <h3 className="text-xl font-bold tracking-tight text-[#11140F] dark:text-white">
              AI QR Art Studio
            </h3>
            <p className="text-[14px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
              Generate multi-stop gradient palettes and Level H (30%) excavated center emblems—Leaf, Star, Shield, Diamond, or your brand initials—while preserving scannability contrast scores.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-2">
            {[
              { name: 'Emerald Botanical', c1: '#064E3B', c2: '#10B981' },
              { name: 'Warm Gold Foil', c1: '#78350F', c2: '#D97706' },
              { name: 'Swiss Minimalist', c1: '#11140F', c2: '#3F473B' },
            ].map((preset) => (
              <div
                key={preset.name}
                className="p-3 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F4F6F2] dark:bg-[#161B13] space-y-2"
              >
                <div
                  className="w-full h-2.5 rounded-full"
                  style={{ background: `linear-gradient(90deg, ${preset.c1}, ${preset.c2})` }}
                />
                <div className="text-[11.5px] font-semibold text-[#11140F] dark:text-white truncate">
                  {preset.name}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Physical Print Studio (6 cols) */}
        <div className="md:col-span-6 rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-6 sm:p-8 flex flex-col justify-between space-y-6 shadow-xs">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-[#11140F]/6 dark:bg-white/10 text-[#11140F] dark:text-white flex items-center justify-center">
                <Printer className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-mono text-[#11140F]/55 dark:text-white/55">
                300 DPI · SVG / PNG / PDF
              </span>
            </div>
            <h3 className="text-xl font-bold tracking-tight text-[#11140F] dark:text-white">
              Physical Print Studio
            </h3>
            <p className="text-[14px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
              Export guaranteed 1-sheet PDF posters, table tents, and pure vector SVGs with mathematical 10% quiet-zone buffers, custom brand accents, and white-label controls.
            </p>
          </div>

          <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F4F6F2] dark:bg-[#161B13] p-4 grid grid-cols-3 gap-3 text-center font-mono">
            <div>
              <div className="text-base font-bold text-[#11140F] dark:text-white">1080×1350</div>
              <div className="text-[10.5px] text-[#11140F]/55 dark:text-white/55">Poster PNG</div>
            </div>
            <div className="border-x border-[#11140F]/10 dark:border-white/10">
              <div className="text-base font-bold text-[#2F6B4F] dark:text-[#34D399]">10% Buffer</div>
              <div className="text-[10.5px] text-[#11140F]/55 dark:text-white/55">Quiet Zone</div>
            </div>
            <div>
              <div className="text-base font-bold text-[#11140F] dark:text-white">Clean SVG</div>
              <div className="text-[10.5px] text-[#11140F]/55 dark:text-white/55">Infinite Scale</div>
            </div>
          </div>
        </div>

        {/* 3. AI Campaign Analyst & Zero-Cookie Telemetry (4 cols) */}
        <div className="md:col-span-4 rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-6 sm:p-7 flex flex-col justify-between space-y-5 shadow-xs">
          <div className="space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#34D399]/15 text-[#2F6B4F] dark:text-[#34D399] flex items-center justify-center">
              <BarChart3 className="w-4.5 h-4.5" />
            </div>
            <h3 className="text-lg font-bold tracking-tight text-[#11140F] dark:text-white">
              AI Campaign Analyst
            </h3>
            <p className="text-[13.5px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
              Ask natural-language questions about scan velocity, peak diurnal hours, device mix, and top routes—all powered by zero-cookie GDPR telemetry.
            </p>
          </div>
          <div className="flex items-center gap-2 text-[11.5px] font-mono text-[#2F6B4F] dark:text-[#34D399] pt-2 border-t border-[#11140F]/8 dark:border-white/10">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>0 cookies · Daily rotating salts</span>
          </div>
        </div>

        {/* 4. Session Replays & Visitor Insights (4 cols) */}
        <div className="md:col-span-4 rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-6 sm:p-7 flex flex-col justify-between space-y-5 shadow-xs">
          <div className="space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#11140F]/6 dark:bg-white/10 text-[#11140F] dark:text-white flex items-center justify-center">
              <Video className="w-4.5 h-4.5" />
            </div>
            <h3 className="text-lg font-bold tracking-tight text-[#11140F] dark:text-white">
              Session Replay &amp; Telemetry
            </h3>
            <p className="text-[13.5px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
              Watch how visitors interact with your hosted storefronts, vCards, and landing pages using built-in rrweb playback to optimize conversion flow.
            </p>
          </div>
          <div className="flex items-center gap-2 text-[11.5px] font-mono text-[#11140F]/60 dark:text-white/60 pt-2 border-t border-[#11140F]/8 dark:border-white/10">
            <Sparkles className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0" />
            <span>Built-in interaction playback</span>
          </div>
        </div>

        {/* 5. Branded Custom Domains & NameLaunch (4 cols) */}
        <div className="md:col-span-4 rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-6 sm:p-7 flex flex-col justify-between space-y-5 shadow-xs">
          <div className="space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#34D399]/15 text-[#2F6B4F] dark:text-[#34D399] flex items-center justify-center">
              <Globe2 className="w-4.5 h-4.5" />
            </div>
            <h3 className="text-lg font-bold tracking-tight text-[#11140F] dark:text-white">
              NameLaunch &amp; Custom Domains
            </h3>
            <p className="text-[13.5px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
              Register or attach your own branded domain (`qr.yourbrand.com`) with automated Cloudflare Edge DNS, free TLS 1.3 SSL, and 1-click hosting presets.
            </p>
          </div>
          <div className="flex items-center justify-between text-[11.5px] font-mono pt-2 border-t border-[#11140F]/8 dark:border-white/10">
            <span className="flex items-center gap-1.5 text-[#11140F] dark:text-white">
              <Lock className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#34D399]" />
              qr.yourbrand.com
            </span>
            <span className="text-[#2F6B4F] dark:text-[#34D399] font-semibold">TLS 1.3</span>
          </div>
        </div>
      </div>
    </section>
  );
}
