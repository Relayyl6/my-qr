'use client';

import Link from 'next/link';
import { ArrowRight, Infinity as InfinityIcon, Layers, QrCode, ShieldCheck } from 'lucide-react';
import { FluidReveal } from '@/components/motion/FluidReveal';
import { playAudioClick } from '@/lib/theme';

const VALUE_TILES = [
  {
    icon: QrCode,
    title: '5 Free Dynamic QR Codes',
    body: 'Up to 1,000 monthly scans, custom back-halves, UTM tracking, and 300 DPI PNG exports.',
  },
  {
    icon: ShieldCheck,
    title: 'Starts at $0',
    body: 'Launch without a credit card. Upgrade only when you need custom domains, vectors, or more seats.',
  },
  {
    icon: Layers,
    title: '14 Hosted Templates',
    body: 'Includes a 30-day Business Page trial, digital vCards, contactless menus, and Wi-Fi cards.',
  },
  {
    icon: InfinityIcon,
    title: 'Printed Codes Never Die',
    body: 'Your /id/ shortcodes keep redirecting reliably forever, even if you pause or change plans.',
  },
] as const;

interface FreeTierValueSectionProps {
  onOpenWorkspace: () => void;
}

/**
 * Full-bleed soft-emerald pricing & free-tier bridge band (grounded in verified ENTITLEMENTS)
 * connecting the Ecosystem Comparison table to the Changelog and Closing CTA.
 */
export default function FreeTierValueSection({ onOpenWorkspace }: FreeTierValueSectionProps) {
  return (
    <section
      id="start-free"
      aria-label="Free tier and pricing overview"
      className="w-full bg-[#E8F2EC] dark:bg-[#0B1611] py-12 lg:py-16 px-4 sm:px-6 lg:px-10 transition-colors duration-200 font-sans"
    >
      <div className="max-w-[1280px] mx-auto space-y-8 lg:space-y-10">
        {/* Two-tone editorial lead + compact action pair */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <FluidReveal preset="fade" threshold={0.2}>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#007A52] dark:text-[#00E9A3] font-semibold">
                ▸ Start Free · Scale Anytime
              </p>
            </FluidReveal>
            <FluidReveal preset="blurRise" delayMs={60} threshold={0.18}>
              <h2
                className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-[-0.03em] leading-[1.08] text-[#11140F] dark:text-white"
                style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
              >
                Start free with real codes.{' '}
                <span className="text-[#11140F]/50 dark:text-white/50 font-semibold">
                  Pay only when campaigns outgrow the free tier.
                </span>
              </h2>
            </FluidReveal>
          </div>

          <FluidReveal preset="glideLeft" delayMs={110} threshold={0.18}>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  playAudioClick();
                  onOpenWorkspace();
                }}
                className="h-11 px-5 rounded-full bg-[#11140F] dark:bg-[#00E9A3] text-white dark:text-[#05120C] text-[13.5px] font-semibold inline-flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
              >
                <span>Create free code</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                href="/pricing"
                onClick={() => playAudioClick()}
                className="h-11 px-5 rounded-full bg-white/80 dark:bg-white/[0.06] border border-[#11140F]/15 dark:border-white/15 text-[#11140F] dark:text-white text-[13.5px] font-semibold inline-flex items-center gap-1.5 hover:border-[#007A52]/40 dark:hover:border-[#00E9A3]/45 transition-colors"
              >
                <span>View pricing</span>
              </Link>
            </div>
          </FluidReveal>
        </div>

        {/* 4 Equal-Height Verified Value Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 items-stretch">
          {VALUE_TILES.map((tile, idx) => {
            const Icon = tile.icon;
            return (
              <FluidReveal
                key={tile.title}
                preset="blurRise"
                delayMs={idx * 70}
                threshold={0.12}
                className="h-full"
                innerClassName="h-full"
              >
                <div className="h-full rounded-2xl bg-white/85 dark:bg-[#0F1C16] border border-[#007A52]/10 dark:border-[#00E9A3]/15 p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-xs">
                  <div className="space-y-3">
                    <span className="w-9 h-9 rounded-xl bg-[#007A52]/10 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </span>
                    <h3
                      className="text-[17px] font-bold tracking-tight text-[#11140F] dark:text-white"
                      style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
                    >
                      {tile.title}
                    </h3>
                  </div>
                  <p className="text-[13px] leading-relaxed text-[#11140F]/70 dark:text-white/65">
                    {tile.body}
                  </p>
                </div>
              </FluidReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
