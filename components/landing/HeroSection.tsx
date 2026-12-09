'use client';

import { ArrowRight } from 'lucide-react';
import { playAudioClick } from '@/lib/theme';

interface HeroSectionProps {
  onOpenWorkspace: () => void;
}

function HeroCloud({
  id,
  className = '',
  flip = false,
}: {
  id: string;
  className?: string;
  flip?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 360 130"
      fill="none"
      aria-hidden="true"
      className={`${flip ? '-scale-x-100' : ''} ${className}`}
    >
      <defs>
        <linearGradient id={`cloud-body-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
          <stop offset="68%" stopColor="#F4FAFD" stopOpacity="0.86" />
          <stop offset="100%" stopColor="#DCEEF8" stopOpacity="0.35" />
        </linearGradient>
        <filter id={`cloud-soft-${id}`} x="-12%" y="-15%" width="124%" height="135%">
          <feGaussianBlur stdDeviation="2.5" />
        </filter>
      </defs>
      <path
        filter={`url(#cloud-soft-${id})`}
        fill={`url(#cloud-body-${id})`}
        d="M52 104h244c22.5 0 40-15.4 40-34.8 0-17.8-14.6-32.4-34-34.5-6.2-19.8-26-34.2-49.6-34.2-16.4 0-31 7.2-40.4 18.4-7.6-4.8-16.8-7.6-26.8-7.6-25.2 0-45.8 18.4-48.4 41.8-4.5-1.4-9.4-2.2-14.6-2.2-22.2 0-40.2 16.2-41.8 36.8-16.2 1.2-29.2 7.5-30.2 16.3C50 103.6 50.9 104 52 104Z"
      />
    </svg>
  );
}

export default function HeroSection({ onOpenWorkspace }: HeroSectionProps) {
  return (
    <section className="relative w-full min-h-[100svh] flex flex-col justify-between overflow-hidden pt-20 sm:pt-24 lg:pt-24 bg-gradient-to-b from-[#BCE0F4] via-[#DCEEF8] to-[#ECF4EE] dark:from-[#081318] dark:via-[#0A130F] dark:to-[#080907] transition-colors duration-300 font-sans">
      {/* Soft Sky Atmospheric Glow */}
      <div
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[360px] rounded-full blur-[110px] opacity-40 dark:opacity-25"
        style={{
          background:
            'radial-gradient(circle, rgba(255,255,255,0.65) 0%, rgba(52,211,153,0.22) 48%, transparent 78%)',
        }}
      />

      {/* Layered Floating Clouds Layer */}
      <div className="pointer-events-none select-none absolute inset-0 z-10 overflow-hidden dark:opacity-20">
        {/* Top-left cumulus bank */}
        <HeroCloud
          id="tl"
          className="animate-hero-cloud absolute top-[72px] sm:top-[78px] -left-12 sm:left-[2%] lg:left-[5%] w-48 sm:w-72 lg:w-88 opacity-90"
        />
        {/* Top-right sunlit cloud */}
        <HeroCloud
          id="tr"
          flip
          className="animate-hero-cloud-slow absolute top-[68px] sm:top-[74px] -right-14 sm:right-[1%] lg:right-[4%] w-52 sm:w-80 lg:w-96 opacity-90"
        />
        {/* Mid-left lower drift behind card edge */}
        <HeroCloud
          id="ml"
          flip
          className="animate-hero-cloud-slow hidden sm:block absolute top-[38%] md:top-[36%] left-[-3%] lg:left-[2%] w-64 md:w-80 lg:w-[360px] opacity-75"
        />
        {/* Mid-right cloud behind card/hills horizon */}
        <HeroCloud
          id="mr"
          className="animate-hero-cloud absolute top-[43%] sm:top-[35%] right-[-10%] sm:right-[-2%] lg:right-[2%] w-44 sm:w-72 lg:w-[340px] opacity-75"
        />
        {/* Soft distant cloud haze hovering right above the hills */}
        <HeroCloud
          id="hb"
          className="hidden md:block absolute top-[50%] left-[22%] w-[420px] opacity-55"
        />
      </div>

      {/* Centered Editorial Headline + Dual Pill CTA Lockup (sits cleanly in the upper sky) */}
      <div className="relative z-20 max-w-[1080px] w-full mx-auto px-4 sm:px-6 md:px-8 text-center pb-4 sm:pb-6">
        <div className="max-w-3xl mx-auto space-y-3.5 sm:space-y-4">
          <h1
            className="text-[2.1rem] sm:text-[3.1rem] lg:text-[3.65rem] font-bold tracking-[-0.035em] leading-[1.06] text-[#11140F] dark:text-white"
            style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
          >
            The fastest platform to route every printed QR code
          </h1>

          <p className="text-[14.5px] sm:text-[16.5px] text-[#11140F]/75 dark:text-white/70 max-w-[54ch] mx-auto leading-relaxed">
            DynamicQR turns physical prints, menus, packaging, and badges into live programmable destinations—with AI routing, hosted micro-sites, vCards, and zero-cookie analytics.
          </p>

          {/* Dual Pill CTAs matching Reference UI Guide */}
          <div className="pt-1 sm:pt-1.5 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                playAudioClick();
                onOpenWorkspace();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#34D399] hover:bg-[#29C58D] text-[#080907] font-semibold text-[13.5px] sm:text-[14.5px] px-5 sm:px-6 py-2.5 sm:py-3 shadow-md shadow-emerald-600/15 transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
            >
              <span>Start for free</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <a
              href="#tools"
              onClick={() => playAudioClick()}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#11140F] dark:bg-white text-white dark:text-[#080907] hover:bg-[#23281F] dark:hover:bg-[#EEF0EA] font-semibold text-[13.5px] sm:text-[14.5px] px-5 sm:px-6 py-2.5 sm:py-3 shadow-md transition-all cursor-pointer"
            >
              <span>Explore all tools</span>
            </a>
          </div>
        </div>
      </div>

      {/* Bottom Composition anchored to viewport base: Dashboard Tucked Inside Lush Rolling Green Hills */}
      <div className="relative mt-auto pt-3 sm:pt-5 lg:pt-6 w-full overflow-hidden">
        {/* Workspace Overview Screenshot (z-10, bottom nestled cleanly behind the green hills) */}
        <div className="relative z-10 max-w-[820px] xl:max-w-[900px] mx-auto px-4 sm:px-6 md:px-8">
          <div className="rounded-t-2xl sm:rounded-t-3xl border border-b-0 border-[#11140F]/15 dark:border-white/15 bg-[#0A0C09] shadow-[0_26px_80px_-15px_rgba(17,20,15,0.35)] dark:shadow-[0_30px_90px_-15px_rgba(0,0,0,0.9)] overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/workspace-overview-real.jpg"
              alt="DynamicQR Sovereign Workspace Overview Dashboard"
              loading="eager"
              decoding="async"
              className="w-full h-auto block object-cover object-top"
            />
          </div>
        </div>

        {/* Lush Rolling Green Hills PNG Overlapping the Lower Half of the Dashboard (z-20, always visible on initial screen) */}
        <div className="relative z-20 w-full -mt-[78px] sm:-mt-[155px] md:-mt-[210px] lg:-mt-[255px] xl:-mt-[275px] pointer-events-none select-none leading-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-hills.png"
            alt=""
            aria-hidden="true"
            loading="eager"
            decoding="async"
            className="w-full min-h-[175px] sm:min-h-[225px] md:min-h-0 md:max-h-[300px] lg:max-h-[325px] block object-cover object-top dark:brightness-[0.55] dark:contrast-[1.08]"
          />
        </div>
      </div>
    </section>
  );
}
