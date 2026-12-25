'use client';

import { ArrowRight } from 'lucide-react';
import { playAudioClick } from '@/lib/theme';
import { FluidStaggerGroup, FluidReveal } from '@/components/motion/FluidReveal';
import HeroHeadline from './HeroHeadline';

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
    <section className="hero-viewport-section relative w-full min-h-[100svh] flex flex-col justify-between overflow-hidden pt-16 sm:pt-20 bg-gradient-to-b from-[#BCE0F4] via-[#DCEEF8] to-[#F7F8F5] dark:from-[#081318] dark:via-[#0A130F] dark:to-[#080907] transition-colors duration-300 font-sans">
      {/* Soft Sky Atmospheric Glow */}
      <div
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[380px] rounded-full blur-[110px] opacity-40 dark:opacity-25"
        style={{
          background:
            'radial-gradient(circle, rgba(255,255,255,0.68) 0%, rgba(52,211,153,0.22) 48%, transparent 78%)',
        }}
      />

      {/* Layered Floating Clouds Layer */}
      <div className="pointer-events-none select-none absolute inset-0 z-10 overflow-hidden dark:opacity-20">
        {/* Top-left cumulus bank */}
        <HeroCloud
          id="tl"
          className="animate-hero-cloud absolute top-[68px] sm:top-[76px] -left-12 sm:left-[2%] lg:left-[5%] w-48 sm:w-72 lg:w-88 opacity-90"
        />
        {/* Top-right sunlit cloud */}
        <HeroCloud
          id="tr"
          flip
          className="animate-hero-cloud-slow absolute top-[64px] sm:top-[72px] -right-14 sm:right-[1%] lg:right-[4%] w-52 sm:w-80 lg:w-96 opacity-90"
        />
        {/* Mid-left lower drift */}
        <HeroCloud
          id="ml"
          flip
          className="animate-hero-cloud-slow hidden sm:block absolute top-[34%] md:top-[32%] left-[-3%] lg:left-[2%] w-64 md:w-80 lg:w-[360px] opacity-80"
        />
        {/* Mid-right cloud behind card/hills horizon */}
        <HeroCloud
          id="mr"
          className="animate-hero-cloud absolute top-[36%] sm:top-[31%] right-[-10%] sm:right-[-2%] lg:right-[2%] w-44 sm:w-72 lg:w-[340px] opacity-80"
        />
        {/* Soft distant cloud haze hovering right above the hills */}
        <HeroCloud
          id="hb"
          className="hidden md:block absolute top-[44%] left-[24%] w-[420px] opacity-55"
        />
      </div>

      {/* Vertically & Horizontally Centered Headline + Dual Pill CTA Lockup */}
      <div className="hero-viewport-copy relative z-30 flex-1 flex items-center justify-center w-full max-w-[1080px] mx-auto px-4 sm:px-6 md:px-8 text-center py-6 sm:py-8">
        <FluidStaggerGroup stepMs={65} className="max-w-5xl mx-auto space-y-3.5 sm:space-y-4">
          <HeroHeadline />

          <p
            data-fluid-item
            className="text-[clamp(0.875rem,0.71rem+0.83vw,1.0625rem)] text-muted-foreground max-w-[54ch] mx-auto leading-relaxed"
          >
            DynamicQR turns physical prints, menus, packaging, and badges into live programmable destinations—with AI routing, hosted micro-sites, vCards, and zero-cookie analytics.
          </p>

          {/* Neon-style High-Contrast Dual CTAs */}
          <div data-fluid-item className="pt-2 sm:pt-2.5 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                playAudioClick();
                onOpenWorkspace();
              }}
              className="group relative h-[clamp(2.75rem,2.65rem+0.25vw,3rem)] inline-flex items-center justify-center gap-2 rounded-lg bg-[#00E9A3] hover:bg-[#34D59A] text-[#05120C] font-semibold text-[13.5px] sm:text-[14.5px] tracking-[-0.01em] px-6 sm:px-7 border border-[#00C489]/60 shadow-[0_1px_0_rgba(255,255,255,0.45)_inset,0_10px_28px_-8px_rgba(0,233,163,0.55)] hover:shadow-[0_1px_0_rgba(255,255,255,0.6)_inset,0_14px_34px_-6px_rgba(0,233,163,0.7)] transition-all duration-200 cursor-pointer"
            >
              <span>Start for free</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>

            <a
              href="#tools"
              onClick={() => playAudioClick()}
              className="h-[clamp(2.75rem,2.65rem+0.25vw,3rem)] inline-flex items-center justify-center gap-2 rounded-lg bg-[#0A0F0D] dark:bg-white/[0.06] text-[#E4F1EB] hover:bg-[#141E1A] dark:hover:bg-white/[0.12] border border-[#0A0F0D]/20 dark:border-white/15 font-semibold text-[13.5px] sm:text-[14.5px] tracking-[-0.01em] px-6 sm:px-7 shadow-sm transition-all duration-200 cursor-pointer"
            >
              <span>Explore all tools</span>
            </a>
          </div>
        </FluidStaggerGroup>
      </div>

      {/* Bottom Composition anchored to viewport base: Dashboard Tucked Inside Lush Rolling Green Hills */}
      <div className="relative z-20 w-full mt-auto overflow-hidden shrink-0 pt-2">
        {/* Workspace Overview Screenshot (z-10, grows upward above mountain horizon without pushing hills down) */}
        <FluidReveal preset="sheet" className="relative z-10 max-w-[920px] xl:max-w-[1040px] mx-auto px-4 sm:px-6 md:px-8 pb-6 sm:pb-10 lg:pb-14">
          <div className="hero-viewport-preview rounded-t-2xl sm:rounded-t-3xl border border-b-0 border-[#11140F]/15 dark:border-white/20 ring-1 ring-black/5 dark:ring-white/10 bg-white dark:bg-[#080907] shadow-[0_32px_95px_-12px_rgba(17,20,15,0.42)] dark:shadow-[0_36px_110px_-10px_rgba(0,0,0,0.95)] overflow-hidden max-h-[210px] sm:max-h-[290px] md:max-h-[340px] lg:max-h-[385px] xl:max-h-[415px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/dashboard-preview-light.jpg"
              alt="DynamicQR Sovereign Workspace Overview Dashboard"
              loading="eager"
              decoding="async"
              className="w-full h-auto block dark:hidden object-cover object-top"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/dashboard-preview-dark.jpg"
              alt="DynamicQR Sovereign Workspace Overview Dashboard"
              loading="eager"
              decoding="async"
              className="w-full h-auto hidden dark:block object-cover object-top"
            />
          </div>
        </FluidReveal>

        {/* Lush Rolling Green Hills PNG Pinned to Viewport Bottom + Seamless Linear Fade */}
        <div className="pointer-events-none select-none absolute inset-x-0 bottom-0 z-20 leading-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-hills.png"
            alt=""
            aria-hidden="true"
            loading="eager"
            decoding="async"
            className="hero-viewport-hills w-full h-[175px] sm:h-[235px] md:h-[275px] lg:h-[310px] xl:h-[340px] block object-cover object-bottom dark:brightness-[0.76] dark:contrast-[1.08]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 sm:h-28 md:h-36 bg-gradient-to-b from-transparent via-[#F7F8F5]/75 to-[#F7F8F5] dark:via-[#080907]/75 dark:to-[#080907]"
          />
        </div>
      </div>
    </section>
  );
}
