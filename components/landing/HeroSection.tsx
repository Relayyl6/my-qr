'use client';

import { ArrowRight } from 'lucide-react';
import { playAudioClick } from '@/lib/theme';

interface HeroSectionProps {
  onOpenWorkspace: () => void;
}

export default function HeroSection({ onOpenWorkspace }: HeroSectionProps) {
  return (
    <section className="relative w-full overflow-hidden pt-24 sm:pt-28 lg:pt-32 bg-gradient-to-b from-[#DCECF4] via-[#E9F1EC] to-[#EEF0EA] dark:from-[#0C1511] dark:via-[#0A0F0C] dark:to-[#080907] transition-colors duration-300 font-sans">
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

      {/* Real Full-Height Workspace Screenshot Tucked Behind Lush Rolling Hills */}
      <div className="relative mt-12 sm:mt-16 overflow-hidden">
        {/* Full-Height Real Workspace Overview Screenshot (z-10, bottom portion naturally tucked behind hills) */}
        <div className="relative z-10 max-w-[1040px] mx-auto px-4 sm:px-6 md:px-8">
          <div className="rounded-t-2xl sm:rounded-t-3xl border border-b-0 border-[#11140F]/15 dark:border-white/15 bg-[#0A0C09] shadow-[0_30px_90px_-15px_rgba(17,20,15,0.35)] dark:shadow-[0_30px_90px_-15px_rgba(0,0,0,0.9)] overflow-hidden">
            <img
              src="/images/workspace-overview-real.jpg"
              alt="DynamicQR Sovereign Workspace Overview Dashboard"
              className="w-full h-auto block object-cover object-top"
            />
          </div>
        </div>

        {/* Lush Rolling Green Hills PNG Overlapping the Lower Portion of the Screenshot (z-20) */}
        <div className="relative z-20 w-full -mt-[150px] sm:-mt-[255px] md:-mt-[335px] lg:-mt-[415px] pointer-events-none select-none leading-none">
          <img
            src="/images/hero-hills.png"
            alt=""
            aria-hidden="true"
            className="w-full h-auto block object-cover object-top dark:brightness-[0.55] dark:contrast-[1.08]"
          />
        </div>
      </div>
    </section>
  );
}
