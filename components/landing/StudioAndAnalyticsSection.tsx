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
      className="py-16 lg:py-24 px-4 sm:px-6 md:px-10 max-w-[1380px] mx-auto border-t border-[#11140F]/10 dark:border-white/10 font-sans"
    >
      {/* Editorial Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end mb-10">
        <div className="lg:col-span-7 space-y-2.5">
          <div className="inline-flex items-center gap-2 text-[11.5px] font-mono font-semibold uppercase tracking-wider text-[#2F6B4F] dark:text-[#34D399]">
            <Layers className="w-3.5 h-3.5" />
            <span>Studio, Analytics &amp; Infrastructure</span>
          </div>
          <h2
            className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.08] text-[#11140F] dark:text-white"
            style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
          >
            Print-grade craft backed by live telemetry.
          </h2>
        </div>

        <div className="lg:col-span-5">
          <p className="text-[15px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
            Design branded QR artwork, export 300 DPI print sheets, inspect live scan analytics and session replays, and serve links on your own verified domain.
          </p>
        </div>
      </div>

      {/* Exact 1 Big Left Card + 2x2 Square Grid of 4 Cards on the Right with Generous Gaps */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* LEFT BIG FEATURE CARD (5 Cols, Full Height Spanning Both Right Rows) */}
        <div className="lg:col-span-5 rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-6 sm:p-8 flex flex-col justify-between space-y-6 shadow-xs">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="w-11 h-11 rounded-2xl bg-[#34D399]/15 border border-[#2F6B4F]/20 dark:border-[#34D399]/30 text-[#2F6B4F] dark:text-[#34D399] flex items-center justify-center">
                <Palette className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-mono font-semibold text-[#2F6B4F] dark:text-[#34D399] bg-[#34D399]/15 px-2.5 py-1 rounded-full">
                ISO 18004 Verified
              </span>
            </div>

            <div className="space-y-2">
              <h3 className="text-2xl font-bold tracking-tight text-[#11140F] dark:text-white">
                AI QR Art Studio
              </h3>
              <p className="text-[14.5px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
                Generate multi-stop gradient artwork and Level H (30%) excavated center emblems—Leaf, Star, Shield, Diamond, or your brand initials—while preserving guaranteed camera scannability contrast scores.
              </p>
            </div>
          </div>

          {/* Curated Palette Swatches Preview */}
          <div className="space-y-2.5 pt-2">
            {[
              { name: 'Emerald Botanical', c1: '#064E3B', c2: '#10B981', score: '98% Contrast' },
              { name: 'Warm Gold Foil', c1: '#78350F', c2: '#D97706', score: '96% Contrast' },
              { name: 'Swiss Minimalist', c1: '#11140F', c2: '#3F473B', score: '99% Contrast' },
            ].map((preset) => (
              <div
                key={preset.name}
                className="p-3 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F4F6F2] dark:bg-[#161B13] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-7 h-7 rounded-lg shrink-0 shadow-2xs"
                    style={{ background: `linear-gradient(135deg, ${preset.c1}, ${preset.c2})` }}
                  />
                  <span className="text-[13px] font-semibold text-[#11140F] dark:text-white truncate">
                    {preset.name}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-[#2F6B4F] dark:text-[#34D399] font-semibold shrink-0">
                  {preset.score}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT 2×2 SQUARE ASSEMBLY OF 4 EQUAL CARDS (7 Cols) */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 grid-rows-2 gap-5">
          {/* Square 1: Physical Print Studio */}
          <div className="rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-6 flex flex-col justify-between space-y-4 shadow-xs">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-[#11140F]/5 dark:bg-white/10 text-[#11140F] dark:text-white flex items-center justify-center">
                  <Printer className="w-4.5 h-4.5" />
                </div>
                <span className="text-[10.5px] font-mono text-[#11140F]/50 dark:text-white/50">300 DPI</span>
              </div>
              <h3 className="text-[17px] font-bold tracking-tight text-[#11140F] dark:text-white">
                Physical Print Studio
              </h3>
              <p className="text-[13px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
                1-sheet PDF posters, table tents, and clean SVG vectors with mandatory 10% quiet-zone buffers.
              </p>
            </div>
            <div className="pt-2.5 border-t border-[#11140F]/10 dark:border-white/10 flex items-center justify-between text-[11px] font-mono text-[#2F6B4F] dark:text-[#34D399] font-semibold">
              <span>SVG · PNG · PDF</span>
              <span>White-Label Ready</span>
            </div>
          </div>

          {/* Square 2: AI Campaign Analyst */}
          <div className="rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-6 flex flex-col justify-between space-y-4 shadow-xs">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-[#34D399]/15 text-[#2F6B4F] dark:text-[#34D399] flex items-center justify-center">
                  <BarChart3 className="w-4.5 h-4.5" />
                </div>
                <span className="text-[10.5px] font-mono text-[#2F6B4F] dark:text-[#34D399]">GDPR</span>
              </div>
              <h3 className="text-[17px] font-bold tracking-tight text-[#11140F] dark:text-white">
                AI Campaign Analyst
              </h3>
              <p className="text-[13px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
                Query scan velocity, peak hours, and device mix in plain English with zero-cookie telemetry.
              </p>
            </div>
            <div className="pt-2.5 border-t border-[#11140F]/10 dark:border-white/10 flex items-center gap-1.5 text-[11px] font-mono text-[#2F6B4F] dark:text-[#34D399] font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>0 cookies · Daily salts</span>
            </div>
          </div>

          {/* Square 3: Session Replay & Telemetry */}
          <div className="rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-6 flex flex-col justify-between space-y-4 shadow-xs">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-[#11140F]/5 dark:bg-white/10 text-[#11140F] dark:text-white flex items-center justify-center">
                  <Video className="w-4.5 h-4.5" />
                </div>
                <span className="text-[10.5px] font-mono text-[#11140F]/50 dark:text-white/50">rrweb</span>
              </div>
              <h3 className="text-[17px] font-bold tracking-tight text-[#11140F] dark:text-white">
                Session Replays
              </h3>
              <p className="text-[13px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
                Watch real visitor interactions across your storefronts, vCards, and landing pages to optimize conversion.
              </p>
            </div>
            <div className="pt-2.5 border-t border-[#11140F]/10 dark:border-white/10 flex items-center gap-1.5 text-[11px] font-mono text-[#11140F]/60 dark:text-white/60">
              <Sparkles className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#34D399] shrink-0" />
              <span>Live interaction playback</span>
            </div>
          </div>

          {/* Square 4: NameLaunch & Custom Domains */}
          <div className="rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-6 flex flex-col justify-between space-y-4 shadow-xs">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-[#34D399]/15 text-[#2F6B4F] dark:text-[#34D399] flex items-center justify-center">
                  <Globe2 className="w-4.5 h-4.5" />
                </div>
                <span className="text-[10.5px] font-mono text-[#2F6B4F] dark:text-[#34D399]">TLS 1.3</span>
              </div>
              <h3 className="text-[17px] font-bold tracking-tight text-[#11140F] dark:text-white">
                NameLaunch Domains
              </h3>
              <p className="text-[13px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
                Register or connect branded domains with automated Cloudflare Edge DNS, free SSL, and Vercel presets.
              </p>
            </div>
            <div className="pt-2.5 border-t border-[#11140F]/10 dark:border-white/10 flex items-center justify-between text-[11px] font-mono">
              <span className="flex items-center gap-1.5 text-[#11140F] dark:text-white truncate">
                <Lock className="w-3 h-3 text-[#2F6B4F] dark:text-[#34D399] shrink-0" />
                qr.brand.com
              </span>
              <span className="text-[#2F6B4F] dark:text-[#34D399] font-semibold">Free SSL</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
