'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  GitBranch,
  RotateCcw,
  Sparkles,
  Sprout,
} from 'lucide-react';
import { FluidReveal } from '@/components/motion/FluidReveal';
import { prefersReducedMotion } from '@/lib/motion';
import GrowingTreeCanvas from '@/components/landing/GrowingTreeCanvas';

interface GrowthTreeShowcaseProps {
  onOpenWorkspace: () => void;
}

const PILLARS = [
  {
    id: 'seed',
    targetProgress: 0.35,
    title: 'Instant sprouting',
    description: 'Every campaign starts as one permanent shortcode you print once and redirect anytime.',
    icon: Sprout,
  },
  {
    id: 'branch',
    targetProgress: 0.72,
    title: 'Branch every channel',
    description: 'Expand a single QR scan into smart rules, digital menus, vCards, Wi-Fi cards, and VIP lists.',
    icon: GitBranch,
  },
  {
    id: 'harvest',
    targetProgress: 1,
    title: 'Harvest real outcomes',
    description: 'Turn physical foot traffic into measurable scans, captured emails, and repeat customers.',
    icon: Sparkles,
  },
] as const;

interface ShowcaseCard {
  id: string;
  title: string;
  description: string;
  href: string;
  imageLight: string;
  imageDark: string;
  imageAlt: string;
  offsetClass: string;
  revealPreset: 'slideUp' | 'blurIn' | 'clipUp' | 'slideLeft' | 'slideRight';
  revealDelay: number;
  caption: string;
  stageBg: string;
}

const SHOWCASE_CARDS: ShowcaseCard[] = [
  {
    id: 'dynamic-qr',
    title: 'Dynamic QR.',
    description: 'Editable shortcodes with print-safe vectors and instant 307 redirects.',
    href: '/guides/walkthrough',
    imageLight: '/images/tool-shortener.png',
    imageDark: '/images/tool-shortener.png',
    imageAlt: 'Dynamic QR shortcode studio',
    offsetClass: 'lg:mt-16',
    revealPreset: 'slideUp',
    revealDelay: 0,
    caption: 'Swap destinations · 0 reprints',
    stageBg: 'bg-[#0B0F0D]',
  },
  {
    id: 'smart-routing',
    title: 'Smart Routing.',
    description: 'Route visitors by device OS, country, language, or time of day.',
    href: '/#workspace?section=links',
    imageLight: '/images/mock-iphone.png',
    imageDark: '/images/mock-iphone.png',
    imageAlt: 'Smart device routing preview',
    offsetClass: 'lg:mt-28',
    revealPreset: 'blurIn',
    revealDelay: 70,
    caption: 'iOS · Android · Geo · Time slots',
    stageBg: 'bg-[#F0F4F1] dark:bg-[#0D1310]',
  },
  {
    id: 'business-profiles',
    title: 'Profiles & Menus.',
    description: 'Mobile storefronts with catalogs, orders, and WhatsApp checkout.',
    href: '/pages',
    imageLight: '/images/tool-storefront.jpg',
    imageDark: '/images/tool-storefront.jpg',
    imageAlt: 'Business profiles and digital menu storefront',
    offsetClass: 'lg:mt-40',
    revealPreset: 'clipUp',
    revealDelay: 120,
    caption: 'Visual cards & live orders',
    stageBg: 'bg-[#F6F5F2] dark:bg-[#101311]',
  },
  {
    id: 'vcards-wifi',
    title: 'vCards & Wi-Fi.',
    description: 'One-tap contact saves and camera-scannable guest Wi-Fi cards.',
    href: '/guides/walkthrough',
    imageLight: '/images/tool-vcard.jpg',
    imageDark: '/images/tool-vcard.jpg',
    imageAlt: 'Digital vCard and bio hub preview',
    offsetClass: 'lg:mt-2',
    revealPreset: 'slideLeft',
    revealDelay: 50,
    caption: 'RFC vCard · Bio Hub · Guest Wi-Fi',
    stageBg: 'bg-[#0B0D0C]',
  },
  {
    id: 'live-analytics',
    title: 'Live Analytics.',
    description: 'Recharts velocity graphs, world scan maps, and shareable Wrapped stories.',
    href: '/analytics',
    imageLight: '/images/dashboard-preview-light.jpg',
    imageDark: '/images/dashboard-preview-dark.jpg',
    imageAlt: 'DynamicQR live Recharts analytics dashboard',
    offsetClass: 'lg:mt-44',
    revealPreset: 'slideRight',
    revealDelay: 160,
    caption: 'Real-time charts & street map',
    stageBg: 'bg-white dark:bg-[#080907]',
  },
];

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

export default function GrowthTreeShowcase({ onOpenWorkspace }: GrowthTreeShowcaseProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const rafRef = useRef<number | null>(null);
  const [growth, setGrowth] = useState(0); // 0 = seed -> 1 = full fruiting tree
  const [isReplaying, setIsReplaying] = useState(false);

  // Smooth scroll-driven growth across all 6 phases from seed (0) -> full fruiting tree (1.0)
  useEffect(() => {
    if (prefersReducedMotion()) {
      setGrowth(1);
      return;
    }
    if (isReplaying) return;

    const handleScroll = () => {
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const start = vh * 0.92;
      const end = vh * 0.08;
      const raw = clamp01((start - rect.top) / Math.max(1, start - end));
      setGrowth(raw);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isReplaying]);

  const animateGrowth = (target: number, from = 0) => {
    if (prefersReducedMotion()) {
      setGrowth(target);
      return;
    }
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setIsReplaying(true);
    const startTime = performance.now();
    const duration = Math.max(1200, Math.abs(target - from) * 5200);

    const tick = (now: number) => {
      const t = clamp01((now - startTime) / duration);
      const eased = easeOutCubic(t);
      setGrowth(from + (target - from) * eased);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setIsReplaying(false);
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const easedGrowth = clamp01(growth);
  const activePillarId = growth < 0.36 ? 'seed' : growth < 0.72 ? 'branch' : 'harvest';

  const stageLabel = useMemo(() => {
    if (growth < 0.14) return 'Seed & Roots';
    if (growth < 0.28) return 'Sprouting';
    if (growth < 0.48) return 'Rising Sapling';
    if (growth < 0.68) return 'Branching Out';
    if (growth < 0.84) return 'Blooming Canopy';
    return 'Blossoms & Fruits';
  }, [growth]);

  return (
    <section
      ref={sectionRef}
      id="growth-ecosystem"
      className="relative w-full py-20 sm:py-28 px-4 sm:px-6 lg:px-10 bg-[#F3F6F4] dark:bg-[#030605] border-y border-[#11140F]/8 dark:border-white/[0.06] overflow-x-clip transition-colors duration-200"
    >
      <div className="max-w-[1320px] mx-auto space-y-20 sm:space-y-24">
        {/* TOP 2-COLUMN UNCLUTTERED STAGE: EDITORIAL COPY LEFT | ONE GROWING TREE RIGHT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* LEFT: Clean headline + 3 concise pillars + Neon CTA */}
          <div className="lg:col-span-6 space-y-8">
            <div className="space-y-4">
              <FluidReveal preset="slideRight">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#007A52] dark:text-[#00E9A3] font-semibold">
                  <span className="text-[9px]">▸</span>
                  <span>Grow Every Printed Touchpoint</span>
                </div>
              </FluidReveal>

              <FluidReveal preset="blurIn" delayMs={60}>
                <h2 className="text-3xl sm:text-4xl lg:text-[46px] font-semibold tracking-tight leading-[1.08] text-[#11140F] dark:text-white">
                  From one seed link.{' '}
                  <span className="text-[#11140F]/45 dark:text-white/45 font-medium">
                    Grow every scan into a living ecosystem.
                  </span>
                </h2>
              </FluidReveal>
            </div>

            <div className="space-y-4">
              {PILLARS.map((pillar, idx) => {
                const Icon = pillar.icon;
                const active = activePillarId === pillar.id;
                return (
                  <FluidReveal
                    key={pillar.id}
                    preset={idx === 0 ? 'slideRight' : idx === 1 ? 'slideUp' : 'clipUp'}
                    delayMs={idx * 70}
                  >
                    <button
                      type="button"
                      onClick={() => animateGrowth(pillar.targetProgress, Math.max(0.08, pillar.targetProgress - 0.35))}
                      className={`w-full text-left rounded-2xl p-4 transition-all cursor-pointer border ${
                        active
                          ? 'bg-white dark:bg-white/[0.04] border-[#007A52]/25 dark:border-[#00E9A3]/30 shadow-xs'
                          : 'border-transparent hover:bg-white/60 dark:hover:bg-white/[0.02]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active ? 'text-[#007A52] dark:text-[#00E9A3]' : 'text-[#11140F]/45 dark:text-white/40'
                          }`}
                        />
                        <span className="text-[14.5px] font-semibold text-[#11140F] dark:text-white">
                          {pillar.title}
                        </span>
                      </div>
                      <p className="mt-1 pl-6.5 text-[13px] leading-relaxed text-[#11140F]/60 dark:text-white/55">
                        {pillar.description}
                      </p>
                    </button>
                  </FluidReveal>
                );
              })}
            </div>

            <FluidReveal preset="fade" delayMs={180} className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onOpenWorkspace}
                className="group h-10 px-5 rounded-lg bg-[#00E9A3] hover:bg-[#34D59A] text-[#05120C] text-[13.5px] font-semibold inline-flex items-center gap-2 shadow-[0_1px_0_rgba(255,255,255,0.45)_inset,0_10px_28px_-10px_rgba(0,233,163,0.65)] transition-all cursor-pointer"
              >
                <span>Plant your first link</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
              <button
                type="button"
                onClick={() => animateGrowth(1, 0.06)}
                className="h-10 px-4 rounded-lg border border-[#11140F]/14 dark:border-white/14 bg-white dark:bg-white/[0.05] hover:bg-[#EAEFE9] dark:hover:bg-white/[0.1] text-[#11140F] dark:text-white text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Replay growth</span>
              </button>
            </FluidReveal>
          </div>

          {/* RIGHT: ONE SINGLE UNCLUTTERED PROCEDURAL GROWING TREE (6 CONTINUOUS PHASES) */}
          <FluidReveal preset="scaleIn" delayMs={100} className="lg:col-span-6">
            <div className="w-full max-w-[540px] mx-auto lg:ml-auto space-y-3">
              <div className="relative w-full aspect-square rounded-3xl bg-[#040806] dark:bg-transparent overflow-hidden border border-[#11140F]/12 dark:border-white/[0.08] flex items-center justify-center shadow-[0_24px_70px_-18px_rgba(0,0,0,0.45)] dark:shadow-none">
                <GrowingTreeCanvas progress={easedGrowth} className="w-full h-full block" />

                {/* Quiet minimal live phase indicator */}
                <div className="absolute bottom-4 right-4 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/70 border border-[#00E9A3]/30 backdrop-blur-md text-[10.5px] font-mono text-[#E4F1EB]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00E9A3] animate-pulse" />
                  <span>{stageLabel} · {Math.round(easedGrowth * 100)}%</span>
                </div>
              </div>

              {/* Clean continuous growth scrubber so visitors can inspect every phase smoothly */}
              <div className="px-2 flex items-center gap-3">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#11140F]/50 dark:text-white/45 shrink-0">
                  Seed
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(easedGrowth * 100)}
                  aria-label="Scrub tree growth phase"
                  onChange={(e) => {
                    if (rafRef.current) {
                      cancelAnimationFrame(rafRef.current);
                      rafRef.current = null;
                    }
                    setIsReplaying(true);
                    setGrowth(Number(e.target.value) / 100);
                  }}
                  className="flex-1 h-1.5 accent-[#007A52] dark:accent-[#00E9A3] cursor-pointer"
                />
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#11140F]/50 dark:text-white/45 shrink-0">
                  Fruit
                </span>
              </div>
            </div>
          </FluidReveal>
        </div>

        {/* BOTTOM STAGGERED 5-COLUMN PRODUCT SHOWCASE (CLEAN, BRIGHT, CRISP SCREENSHOTS) */}
        <div className="pt-12 border-t border-[#11140F]/8 dark:border-white/[0.06]">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 lg:gap-5 items-start">
            {SHOWCASE_CARDS.map((card) => (
              <FluidReveal
                key={card.id}
                preset={card.revealPreset}
                delayMs={card.revealDelay}
                className={card.offsetClass}
              >
                <Link href={card.href} className="group flex flex-col">
                  <h3 className="text-[15px] leading-snug text-[#11140F] dark:text-[#EEF0EA] font-semibold">
                    {card.title}{' '}
                    <span className="font-normal text-[#11140F]/55 dark:text-white/50">
                      {card.description}
                    </span>
                  </h3>
                  <span className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-[#11140F]/85 dark:text-white/85 group-hover:text-[#007A52] dark:group-hover:text-[#00E9A3] transition-colors w-fit">
                    <span>Learn more</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </span>

                  {/* Crisp unobstructed product frame (zero muddy overlays!) */}
                  <div className={`mt-4 rounded-2xl overflow-hidden border border-[#11140F]/12 dark:border-white/[0.12] shadow-sm group-hover:shadow-lg group-hover:border-[#007A52]/35 dark:group-hover:border-[#00E9A3]/35 transition-all duration-300 ${card.stageBg}`}>
                    <div className="relative w-full aspect-[4/3] overflow-hidden">
                      {card.imageLight !== card.imageDark ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={card.imageLight}
                            alt={card.imageAlt}
                            loading="lazy"
                            className="w-full h-full object-cover object-top dark:hidden transition-transform duration-700 ease-out group-hover:scale-105"
                          />
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={card.imageDark}
                            alt={card.imageAlt}
                            loading="lazy"
                            className="w-full h-full object-cover object-top hidden dark:block transition-transform duration-700 ease-out group-hover:scale-105"
                          />
                        </>
                      ) : (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={card.imageLight}
                          alt={card.imageAlt}
                          loading="lazy"
                          className={`w-full h-full transition-transform duration-700 ease-out group-hover:scale-105 ${
                            card.id === 'smart-routing' ? 'object-contain p-3' : 'object-cover object-top'
                          }`}
                        />
                      )}
                    </div>

                    {/* Clean minimal caption footer strictly below image */}
                    <div className="px-3 py-2 border-t border-[#11140F]/8 dark:border-white/[0.08] bg-white dark:bg-[#0B0F0D] flex items-center justify-between gap-2">
                      <span className="font-mono text-[10.5px] text-[#11140F]/65 dark:text-white/65 truncate">
                        {card.caption}
                      </span>
                      <span className="w-1.5 h-1.5 rounded-full bg-[#007A52] dark:bg-[#00E9A3] shrink-0" />
                    </div>
                  </div>
                </Link>
              </FluidReveal>
            ))}
          </div>

          <FluidReveal preset="fade" delayMs={160} className="mt-12 flex justify-center">
            <Link
              href="/guides/walkthrough"
              className="inline-flex items-center gap-2 text-[13px] font-medium text-[#11140F]/70 dark:text-white/65 hover:text-[#007A52] dark:hover:text-[#00E9A3] transition-colors group"
            >
              <span>Watch full interactive product walkthrough</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </FluidReveal>
        </div>
      </div>
    </section>
  );
}
