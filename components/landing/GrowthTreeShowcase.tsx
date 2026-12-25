'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  GitBranch,
  RotateCcw,
  Sparkles,
  Sprout,
  Flower2,
} from 'lucide-react';
import { FluidReveal } from '@/components/motion/FluidReveal';
import { prefersReducedMotion } from '@/lib/motion';

interface GrowthTreeShowcaseProps {
  onOpenWorkspace: () => void;
}

interface TreePhase {
  id: string;
  num: string;
  label: string;
  title: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
  icon: React.ComponentType<{ className?: string }>;
  targetProgress: number;
  baseScale: number;
}

const TREE_PHASES: TreePhase[] = [
  {
    id: 'seed',
    num: '01',
    label: 'Seed & Roots',
    title: 'Plant one permanent shortcode',
    description: 'Every physical touchpoint takes root in a single editable /id/ link you never have to reprint.',
    imageSrc: '/images/tree-stage-1-seed.jpg',
    imageAlt: 'Macro photograph of a germinating seed with delicate roots and fresh green sprout',
    icon: Sprout,
    targetProgress: 0.1,
    baseScale: 0.9,
  },
  {
    id: 'sapling',
    num: '02',
    label: 'Young Sapling',
    title: 'Branch into every channel',
    description: 'Split a single scan out into smart device rules, digital menus, vCards, and guest Wi-Fi cards.',
    imageSrc: '/images/tree-stage-2-sapling.jpg',
    imageAlt: 'Studio photograph of a graceful young woody sapling with glossy emerald leaves and roots',
    icon: GitBranch,
    targetProgress: 0.4,
    baseScale: 0.95,
  },
  {
    id: 'young',
    num: '03',
    label: 'Blooming Crown',
    title: 'Build your live audience',
    description: 'Capture VIP subscribers, launch custom pages, and track city-level telemetry across every scan.',
    imageSrc: '/images/tree-stage-3-young.jpg',
    imageAlt: 'Studio photograph of a young adult broadleaf tree with furrowed bark and white blossom buds',
    icon: Flower2,
    targetProgress: 0.72,
    baseScale: 0.98,
  },
  {
    id: 'mature',
    num: '04',
    label: 'Mature Fruit',
    title: 'Harvest lasting outcomes',
    description: 'Turn foot traffic into measurable orders, bookings, repeat visits, and shareable Wrapped stories.',
    imageSrc: '/images/tree-stage-4-mature.jpg',
    imageAlt: 'Studio photograph of a mature full-grown fruiting citrus tree with blossoms and ripe golden, coral, and lime fruits',
    icon: Sparkles,
    targetProgress: 1.0,
    baseScale: 1.0,
  },
];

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

/**
 * Smoothly blends between the 4 hyper-realistic studio growth plates.
 * Returns normalized opacity [0..1] for each stage index 0..3.
 */
function stageWeights(p: number): [number, number, number, number] {
  const scaled = clamp01(p) * 3; // 0..3
  const out: [number, number, number, number] = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    const dist = Math.abs(scaled - i);
    out[i] = Math.max(0, 1 - dist);
  }
  // Sharpen cross-fade slightly so each stage holds crisply while still melting seamlessly
  return out.map((w) => Math.pow(w, 0.85)) as [number, number, number, number];
}

export default function GrowthTreeShowcase({ onOpenWorkspace }: GrowthTreeShowcaseProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const rafRef = useRef<number | null>(null);
  const [progress, setProgress] = useState(0); // 0 = seed, 1 = mature fruiting tree
  const [manualLock, setManualLock] = useState(false);

  // Scroll-linked transition smoothly sweeping through all 4 hyper-realistic plates
  useEffect(() => {
    if (prefersReducedMotion()) {
      setProgress(1);
      return;
    }
    if (manualLock) return;

    const handleScroll = () => {
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const start = vh * 0.86;
      const end = vh * 0.08;
      const raw = clamp01((start - rect.top) / Math.max(1, start - end));
      setProgress(raw);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [manualLock]);

  const animateTo = (target: number, from?: number, durationMs = 1100) => {
    if (prefersReducedMotion()) {
      setProgress(target);
      return;
    }
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setManualLock(true);
    const startVal = from ?? progress;
    const startTime = performance.now();

    const tick = (now: number) => {
      const t = clamp01((now - startTime) / durationMs);
      setProgress(startVal + (target - startVal) * easeOutCubic(t));
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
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

  const weights = stageWeights(progress);
  const activeIdx =
    progress < 0.22 ? 0 : progress < 0.54 ? 1 : progress < 0.82 ? 2 : 3;
  const activePhase = TREE_PHASES[activeIdx];

  return (
    <section
      ref={sectionRef}
      id="growth-ecosystem"
      className="relative w-full py-20 sm:py-28 px-4 sm:px-6 lg:px-10 bg-[#F3F6F4] dark:bg-[#030605] border-y border-[#11140F]/8 dark:border-white/[0.06] overflow-x-clip transition-colors duration-200"
    >
      <div className="max-w-[1320px] mx-auto space-y-16 sm:space-y-24">
        {/* TOP ARCHITECTURAL HEADER WITH OVERSIZED 01 (RESTORED!) */}
        <div className="space-y-6">
          <FluidReveal preset="slideRight">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#007A52] dark:text-[#00E9A3] font-semibold">
              <span className="text-[9px]">▸</span>
              <span>Grow Every Printed Touchpoint</span>
            </div>
          </FluidReveal>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <FluidReveal preset="scaleIn" delayMs={70} className="lg:col-span-2">
              <span className="block font-mono text-6xl sm:text-7xl lg:text-[86px] font-medium leading-none tracking-tight text-[#11140F]/[0.1] dark:text-white/[0.14] select-none">
                01
              </span>
            </FluidReveal>

            <FluidReveal preset="blurIn" delayMs={110} className="lg:col-span-10">
              <h2 className="text-3xl sm:text-4xl lg:text-[50px] font-semibold tracking-tight leading-[1.08] text-[#11140F] dark:text-white max-w-4xl">
                From one seed link.{' '}
                <span className="text-[#11140F]/45 dark:text-white/45 font-medium">
                  Grow every QR code, short URL, profile, and audience channel into a living ecosystem.
                </span>
              </h2>
            </FluidReveal>
          </div>
        </div>

        {/* CLEAN 2-COLUMN STAGE: 4 PHASE PILLARS LEFT | ONE HYPER-REALISTIC GROWING TREE RIGHT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* LEFT: Pure bare editorial typography — ZERO cards, ZERO boxes, communicating the core intent */}
          <div className="lg:col-span-5 flex flex-col justify-center space-y-10">
            <div className="space-y-8">
              {[
                {
                  title: 'One code, forever',
                  body: 'Print once on packaging, menus, or flyers. Change where any scan lands anytime without reprinting.',
                  phaseIdx: 0,
                  target: 0.1,
                },
                {
                  title: 'Route every visitor',
                  body: 'Send iOS, Android, country, and time-of-day scans to the right destination, storefront, or vCard automatically.',
                  phaseIdx: 1,
                  target: 0.4,
                },
                {
                  title: 'Own the outcome',
                  body: 'Turn foot traffic into captured emails, WhatsApp orders, and live city-level analytics you actually control.',
                  phaseIdx: 3,
                  target: 1.0,
                },
              ].map((item) => {
                const isLit =
                  (item.phaseIdx === 0 && activeIdx === 0) ||
                  (item.phaseIdx === 1 && (activeIdx === 1 || activeIdx === 2)) ||
                  (item.phaseIdx === 3 && activeIdx === 3);
                return (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => animateTo(item.target, undefined, 900)}
                    className="block w-full text-left group cursor-pointer focus:outline-none"
                  >
                    <h3
                      className={`text-[15.5px] font-semibold tracking-tight transition-colors duration-300 ${
                        isLit
                          ? 'text-[#11140F] dark:text-white'
                          : 'text-[#11140F]/70 dark:text-white/70 group-hover:text-[#11140F] dark:group-hover:text-white'
                      }`}
                    >
                      {item.title}
                    </h3>
                    <p
                      className={`mt-2 max-w-[36ch] text-[13.5px] leading-[1.6] transition-colors duration-300 ${
                        isLit
                          ? 'text-[#11140F]/68 dark:text-white/62'
                          : 'text-[#11140F]/45 dark:text-white/42 group-hover:text-[#11140F]/65 dark:group-hover:text-white/58'
                      }`}
                    >
                      {item.body}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-2">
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
                onClick={() => animateTo(1, 0, 5200)}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#11140F]/55 dark:text-white/50 hover:text-[#007A52] dark:hover:text-[#00E9A3] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Replay growth</span>
              </button>
            </div>
          </div>

          {/* RIGHT: ONE HYPER-REALISTIC 4-STAGE PHOTOGRAPHIC TREE (NO SLIDER!) */}
          <FluidReveal preset="scaleIn" delayMs={100} className="lg:col-span-7">
            <div className="relative w-full max-w-[600px] mx-auto lg:ml-auto aspect-square rounded-3xl bg-[#000000] dark:bg-[#030605] overflow-hidden border border-[#11140F]/12 dark:border-white/[0.06] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.5)] dark:shadow-none">
              {/* Subtle studio rim glow rising with maturity */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-[34%] -translate-x-1/2 w-[78%] h-[68%] rounded-full blur-3xl transition-opacity duration-700"
                style={{
                  background: 'radial-gradient(circle, rgba(0,233,163,0.16) 0%, transparent 70%)',
                  opacity: 0.25 + progress * 0.75,
                }}
              />

              {/* Stacked hyper-realistic Hasselblad photographs cross-fading seamlessly */}
              {TREE_PHASES.map((phase, idx) => {
                const w = weights[idx];
                // Subtle upward breathing scale as each stage enters
                const scale = phase.baseScale + w * 0.05;
                return (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    key={phase.id}
                    src={phase.imageSrc}
                    alt={phase.imageAlt}
                    loading={idx === 0 || idx === 3 ? 'eager' : 'lazy'}
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-contain object-bottom mix-blend-screen select-none pointer-events-none will-change-[opacity,transform]"
                    style={{
                      opacity: w,
                      transformOrigin: 'bottom center',
                      transform: `scale(${scale})`,
                      transition: 'opacity 180ms linear, transform 240ms ease-out',
                    }}
                  />
                );
              })}

              {/* Ultra-minimal floating stage readout + clickable dot indicators */}
              <div className="absolute bottom-4 inset-x-4 z-20 flex items-center justify-between gap-3 pointer-events-auto">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/72 border border-white/12 backdrop-blur-md text-[11px] font-mono text-[#E4F1EB]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00E9A3]" />
                  <span>{activePhase.num} · {activePhase.label}</span>
                </div>

                <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/72 border border-white/12 backdrop-blur-md">
                  {TREE_PHASES.map((phase, idx) => (
                    <button
                      key={phase.id}
                      type="button"
                      onClick={() => animateTo(phase.targetProgress, undefined, 800)}
                      aria-label={`Jump to ${phase.label}`}
                      className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                        activeIdx === idx
                          ? 'w-5 bg-[#00E9A3]'
                          : 'w-1.5 bg-white/30 hover:bg-white/60'
                      }`}
                    />
                  ))}
                </div>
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
