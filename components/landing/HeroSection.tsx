'use client';

import { ArrowRight } from 'lucide-react';
import { playAudioClick } from '@/lib/theme';

interface HeroSectionProps {
  onOpenWorkspace: () => void;
}

export default function HeroSection({ onOpenWorkspace }: HeroSectionProps) {
  return (
    <section className="relative w-full overflow-hidden pt-12 sm:pt-16 lg:pt-20 bg-gradient-to-b from-[#DCECF4] via-[#E9F1EC] to-[#EEF0EA] dark:from-[#0C1511] dark:via-[#0A0F0C] dark:to-[#080907] transition-colors duration-300 font-sans">
      {/* Subtle Daylight / Twilight Atmospheric Glow */}
      <div
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[380px] rounded-full blur-[110px] opacity-35 dark:opacity-25"
        style={{
          background:
            'radial-gradient(circle, rgba(52,211,153,0.35) 0%, rgba(47,107,79,0.12) 55%, transparent 78%)',
        }}
      />

      {/* Centered Editorial Headline + Dual Pill CTA Lockup */}
      <div className="relative z-20 max-w-[1080px] mx-auto px-4 sm:px-6 md:px-8 text-center">
        <div className="max-w-3xl mx-auto space-y-5 sm:space-y-6">
          <h1
            className="text-[2.3rem] sm:text-[3.35rem] lg:text-[4.1rem] font-bold tracking-[-0.035em] leading-[1.06] text-[#11140F] dark:text-white"
            style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
          >
            The fastest platform to route every printed QR code
          </h1>

          <p className="text-[15.5px] sm:text-[17px] text-[#11140F]/70 dark:text-white/70 max-w-[54ch] mx-auto leading-relaxed">
            DynamicQR turns physical prints, menus, packaging, and badges into live programmable destinations—with AI routing, hosted micro-sites, vCards, and zero-cookie analytics.
          </p>

          {/* Dual Pill CTAs matching Reference UI Guide */}
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                playAudioClick();
                onOpenWorkspace();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#34D399] hover:bg-[#29C58D] text-[#080907] font-semibold text-[14.5px] px-6 py-3 shadow-md shadow-emerald-600/15 transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
            >
              <span>Start for free</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <a
              href="#tools"
              onClick={() => playAudioClick()}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#11140F] dark:bg-white text-white dark:text-[#080907] hover:bg-[#23281F] dark:hover:bg-[#EEF0EA] font-semibold text-[14.5px] px-6 py-3 shadow-md transition-all cursor-pointer"
            >
              <span>Explore all tools</span>
            </a>
          </div>
        </div>
      </div>

      {/* Real Full-Height Workspace Screenshot Tucked Behind Rolling Botanical Hills */}
      <div className="relative mt-12 sm:mt-16 overflow-hidden">
        {/* Distant Misty Back Ridge BEHIND the Screenshot */}
        <svg
          viewBox="0 0 1440 360"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-x-0 bottom-0 w-full h-[260px] sm:h-[340px] lg:h-[400px] z-0"
        >
          <defs>
            <linearGradient id="heroRidgeFar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#9ECBA1" />
              <stop offset="100%" stopColor="#5B9462" />
            </linearGradient>
          </defs>
          <path
            d="M0,120 C220,30 430,150 700,95 C980,40 1210,15 1440,85 L1440,360 L0,360 Z"
            fill="url(#heroRidgeFar)"
            className="opacity-65 dark:opacity-30"
          />
        </svg>

        {/* Full-Height Real Workspace Overview Screenshot (z-10, bottom portion naturally hidden behind hills) */}
        <div className="relative z-10 max-w-[1040px] mx-auto px-4 sm:px-6 md:px-8">
          <div className="rounded-t-2xl sm:rounded-t-3xl border border-b-0 border-[#11140F]/15 dark:border-white/15 bg-[#0A0C09] shadow-[0_30px_90px_-15px_rgba(17,20,15,0.35)] dark:shadow-[0_30px_90px_-15px_rgba(0,0,0,0.9)] overflow-hidden">
            {/* Full-height image — bottom portion tucks behind the foreground rolling hills */}
            <img
              src="/images/workspace-overview-real.jpg"
              alt="DynamicQR Sovereign Workspace Overview Dashboard"
              className="w-full h-auto block object-cover object-top"
            />
          </div>
        </div>

        {/* Foreground Rolling Grass Hills OVERLAPPING the Lower Portion of the Screenshot (z-20) */}
        <div className="relative z-20 -mt-[140px] sm:-mt-[220px] md:-mt-[260px] lg:-mt-[310px] pt-[150px] sm:pt-[220px] md:pt-[255px] lg:pt-[295px] pb-10 sm:pb-12 pointer-events-none">
          <svg
            viewBox="0 0 1440 340"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full select-none"
          >
            <defs>
              <linearGradient id="hillMidHero" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#65A847" />
                <stop offset="55%" stopColor="#3B7A34" />
                <stop offset="100%" stopColor="#1D4722" />
              </linearGradient>
              <linearGradient id="hillFrontHero" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#346B2E" />
                <stop offset="55%" stopColor="#1F4A23" />
                <stop offset="100%" stopColor="#0E2413" />
              </linearGradient>
            </defs>
            {/* Left & Right Sweeping Mid Hills Framing the Screenshot */}
            <path
              d="M0,105 C260,40 480,175 740,155 C1020,132 1230,35 1440,80 L1440,340 L0,340 Z"
              fill="url(#hillMidHero)"
              className="opacity-95 dark:opacity-75"
            />
            {/* Deep Foreground Meadow Wave */}
            <path
              d="M0,175 C320,115 620,235 980,175 C1210,138 1340,148 1440,170 L1440,340 L0,340 Z"
              fill="url(#hillFrontHero)"
              className="opacity-100 dark:opacity-92"
            />
          </svg>

          {/* Clean Social Proof Strip Seated Over Foreground Green Canopy */}
          <div className="relative z-30 max-w-[1040px] mx-auto px-4 sm:px-6 text-center space-y-4 pointer-events-auto">
            <p className="text-[12px] font-medium text-white/80 tracking-wide">
              Used by operations &amp; marketing teams from
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-8 sm:gap-x-12 gap-y-3 text-[15px] sm:text-[17px] font-semibold text-white/95 tracking-tight">
              {['Vercel', 'Stripe', 'Shopify', 'Paystack', 'Airbnb', 'Revolut', 'Google'].map(
                (brand) => (
                  <span key={brand} className="hover:text-white transition-colors cursor-default">
                    {brand}
                  </span>
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
