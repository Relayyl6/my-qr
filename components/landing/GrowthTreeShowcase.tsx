'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { FluidReveal } from '@/components/motion/FluidReveal';
import { prefersReducedMotion } from '@/lib/motion';

interface GrowthTreeShowcaseProps {
  onOpenWorkspace: () => void;
}

const TOTAL_FRAMES = 66;

interface GrowthStage {
  id: string;
  num: string;
  act: string;
  label: string;
  headline: string;
  body: string;
  imageSrc: string;
  imageAlt: string;
  /** Frame range (0-indexed inclusive) where this stage is the primary focus */
  startFrame: number;
  endFrame: number;
  /** Horizontal midpoint fraction of the ground horizon line beneath the roots */
  rootWidthPct: number;
  /** Slight upward scale growth as this plate emerges */
  scaleFrom: number;
  scaleTo: number;
  /** Slight Y offset lift while emerging from the ground plane (px) */
  risePx: number;
}

const GROWTH_STAGES: GrowthStage[] = [
  {
    id: 'seed',
    num: '01',
    act: 'Act I · Germination',
    label: 'Cracking Seed',
    headline: 'Rooted once.',
    body: 'Plant one permanent /id/ shortcode on packaging, menus, or signs. Never reprint again.',
    imageSrc: '/images/tree-growth-1-seed.webp',
    imageAlt: 'Transparent macro photograph of a citrus seed cracking open with a tiny root and green shoot',
    startFrame: 0,
    endFrame: 10,
    rootWidthPct: 22,
    scaleFrom: 0.72,
    scaleTo: 1.04,
    risePx: 14,
  },
  {
    id: 'sprout',
    num: '02',
    act: 'Act II · Emergence',
    label: 'First Sprout',
    headline: 'Wakes on first scan.',
    body: 'Twin leaves break the surface. Every camera opens an instant route you can redirect live.',
    imageSrc: '/images/tree-growth-2-sprout.webp',
    imageAlt: 'Transparent studio photograph of a sprouting citrus seed with twin cotyledon leaves and white roots',
    startFrame: 11,
    endFrame: 21,
    rootWidthPct: 30,
    scaleFrom: 0.78,
    scaleTo: 1.02,
    risePx: 12,
  },
  {
    id: 'seedling',
    num: '03',
    act: 'Act III · Reaching',
    label: 'Young Seedling',
    headline: 'Takes shape fast.',
    body: 'Grow one simple link into mobile storefronts, digital menus, vCards, and guest Wi-Fi.',
    imageSrc: '/images/tree-growth-3-seedling.webp',
    imageAlt: 'Transparent studio photograph of a slender bare-root citrus seedling with glossy emerald leaves',
    startFrame: 22,
    endFrame: 32,
    rootWidthPct: 36,
    scaleFrom: 0.8,
    scaleTo: 1.01,
    risePx: 10,
  },
  {
    id: 'sapling',
    num: '04',
    act: 'Act IV · Branching',
    label: 'Woody Sapling',
    headline: 'Splits every crowd.',
    body: 'Route iOS, Android, country, language, and time-of-day scans automatically from one code.',
    imageSrc: '/images/tree-growth-4-sapling.webp',
    imageAlt: 'Transparent studio photograph of a forked young citrus sapling with lush emerald leaves',
    startFrame: 33,
    endFrame: 43,
    rootWidthPct: 48,
    scaleFrom: 0.84,
    scaleTo: 1.0,
    risePx: 8,
  },
  {
    id: 'bloom',
    num: '05',
    act: 'Act V · Blossom',
    label: 'Blooming Crown',
    headline: 'Draws a real audience.',
    body: 'Capture VIP subscribers, leads, and city-level heatmaps as every scan compounds.',
    imageSrc: '/images/tree-growth-5-bloom.webp',
    imageAlt: 'Transparent studio photograph of a full broadleaf citrus tree crowned in white blossoms',
    startFrame: 44,
    endFrame: 54,
    rootWidthPct: 62,
    scaleFrom: 0.88,
    scaleTo: 1.0,
    risePx: 6,
  },
  {
    id: 'fruit',
    num: '06',
    act: 'Act VI · Harvest',
    label: 'Mature Fruit',
    headline: 'Outcomes you own.',
    body: 'Turn foot traffic into orders, bookings, repeat visits, and shareable Wrapped stories.',
    imageSrc: '/images/tree-growth-6-fruit.webp',
    imageAlt: 'Transparent studio photograph of a mature fruiting citrus tree with golden, coral, and lime fruit',
    startFrame: 55,
    endFrame: 65,
    rootWidthPct: 74,
    scaleFrom: 0.94,
    scaleTo: 1.0,
    risePx: 2,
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
  revealPreset:
    | 'ghostTrail'
    | 'blurRise'
    | 'curtainReveal'
    | 'glideLeft'
    | 'springBloom';
  revealDelay: number;
  stageBg: string;
}

const SHOWCASE_CARDS: ShowcaseCard[] = [
  {
    id: 'dynamic-qr',
    title: 'Dynamic QR.',
    description: 'Editable shortcodes with print-safe vectors and instant 307 redirects.',
    href: '/#workspace?section=links',
    imageLight: '/images/tool-shortener.png',
    imageDark: '/images/tool-shortener.png',
    imageAlt: 'Dynamic QR shortcode studio',
    offsetClass: 'mt-0',
    revealPreset: 'ghostTrail',
    revealDelay: 0,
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
    offsetClass: 'mt-4 lg:mt-6',
    revealPreset: 'blurRise',
    revealDelay: 80,
    stageBg: 'bg-transparent',
  },
  {
    id: 'business-profiles',
    title: 'Profiles & Menus.',
    description: 'Mobile storefronts with catalogs, orders, and WhatsApp checkout.',
    href: '/pages',
    imageLight: '/images/tool-storefront.jpg',
    imageDark: '/images/tool-storefront.jpg',
    imageAlt: 'Business profiles and digital menu storefront',
    offsetClass: 'mt-8 lg:mt-12',
    revealPreset: 'curtainReveal',
    revealDelay: 140,
    stageBg: 'bg-[#F6F5F2] dark:bg-[#101311]',
  },
  {
    id: 'vcards-wifi',
    title: 'vCards & Wi-Fi.',
    description: 'One-tap contact saves and camera-scannable guest Wi-Fi cards.',
    href: '/#workspace?section=vcard',
    imageLight: '/images/tool-vcard.jpg',
    imageDark: '/images/tool-vcard.jpg',
    imageAlt: 'Digital vCard and bio hub preview',
    offsetClass: 'mt-4 lg:mt-6',
    revealPreset: 'glideLeft',
    revealDelay: 110,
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
    offsetClass: 'mt-0',
    revealPreset: 'springBloom',
    revealDelay: 170,
    stageBg: 'bg-white dark:bg-[#080907]',
  },
];

// Subtle floating sunlight/pollen motes drifting gently only around mature canopy frames
const MOTES = [
  { left: '24%', top: '26%', size: 5, delay: 0, dur: 6.5 },
  { left: '72%', top: '20%', size: 4, delay: 1.4, dur: 7.4 },
  { left: '61%', top: '36%', size: 6, delay: 2.2, dur: 6.0 },
  { left: '34%', top: '42%', size: 3.5, delay: 0.7, dur: 8.1 },
  { left: '78%', top: '48%', size: 4.5, delay: 3.1, dur: 6.8 },
  { left: '19%', top: '50%', size: 4, delay: 1.9, dur: 7.2 },
];

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t: number) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/**
 * Computes exact per-plate opacity, organic upward reveal clip-path, scale, and Y-lift
 * for any continuous frame value f in [0..TOTAL_FRAMES - 1].
 */
function computeStageVisual(idx: number, frameFloat: number, stage: GrowthStage) {
  const n = GROWTH_STAGES.length;
  // Center position of each stage across the 66-frame timeline
  const span = (TOTAL_FRAMES - 1) / (n - 1); // 13 frames between stage centers
  const center = idx * span;
  const dist = (frameFloat - center) / span; // negative = entering, 0 = peak, positive = exiting

  // Smooth overlap across neighboring stages so transitions never stall or flash
  let opacity = 0;
  if (idx === 0 && frameFloat <= center) {
    opacity = 1;
  } else if (idx === n - 1 && frameFloat >= center) {
    opacity = 1;
  } else if (dist >= -1.05 && dist <= 1.05) {
    const t = clamp01(1 - Math.abs(dist) / 1.05);
    opacity = Math.pow(t, 0.72);
  }

  // Growth emergence progress within this stage (0 as it enters, 1 at/past peak)
  const growT = clamp01((frameFloat - (center - span)) / span);
  const easedGrow = easeOutCubic(growT);

  // Botanical emergence: stages 0..4 shoot upward out of the ground line via soft bottom-anchored inset
  const revealTopPct =
    idx === 0
      ? Math.max(0, (1 - easeOutCubic(clamp01(frameFloat / 6))) * 58)
      : idx === n - 1
      ? Math.max(0, (1 - easedGrow) * 14)
      : Math.max(0, (1 - easedGrow) * 46);

  const scale =
    stage.scaleFrom + (stage.scaleTo - stage.scaleFrom) * easedGrow + (dist > 0 ? Math.min(dist, 1) * 0.055 : 0);

  const liftY = (1 - easedGrow) * stage.risePx;

  return {
    opacity,
    revealTopPct,
    scale,
    liftY,
  };
}

export default function GrowthTreeShowcase({ onOpenWorkspace }: GrowthTreeShowcaseProps) {
  const runwayRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef(0);
  const smoothRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const replayRef = useRef<number | null>(null);
  const isReplayingRef = useRef(false);
  const studioRailRef = useRef<HTMLDivElement>(null);
  const studioCardRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [frame, setFrame] = useState(0); // 0..65 (66 discrete biological frames)
  const [activeStudioIdx, setActiveStudioIdx] = useState(0);

  // Sync active studio dot indicator as mobile/tablet users scroll horizontally
  useEffect(() => {
    const rail = studioRailRef.current;
    if (!rail) return;
    let rafId = 0;

    const updateActiveStudio = () => {
      rafId = 0;
      const railRect = rail.getBoundingClientRect();
      const railCenter = railRect.left + railRect.width / 2;
      let bestIdx = 0;
      let bestDist = Number.POSITIVE_INFINITY;

      studioCardRefs.current.forEach((card, idx) => {
        if (!card) return;
        const rect = card.getBoundingClientRect();
        const center = rect.left + rect.width / 2;
        const dist = Math.abs(center - railCenter);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      });

      setActiveStudioIdx((prev) => (prev !== bestIdx ? bestIdx : prev));
    };

    const onRailScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(updateActiveStudio);
    };

    rail.addEventListener('scroll', onRailScroll, { passive: true });
    window.addEventListener('resize', onRailScroll, { passive: true });
    updateActiveStudio();

    return () => {
      rail.removeEventListener('scroll', onRailScroll);
      window.removeEventListener('resize', onRailScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const scrollToStudioCard = (idx: number) => {
    const card = studioCardRefs.current[idx];
    if (!card) return;
    setActiveStudioIdx(idx);
    card.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  };

  const stageCenters = useMemo(
    () => GROWTH_STAGES.map((_, i) => (i / (GROWTH_STAGES.length - 1)) * (TOTAL_FRAMES - 1)),
    []
  );

  // Smooth spring-damped scroll-linked 66-frame playback (happens automatically on scroll!)
  useEffect(() => {
    if (prefersReducedMotion()) {
      setFrame(TOTAL_FRAMES - 1);
      smoothRef.current = TOTAL_FRAMES - 1;
      targetRef.current = TOTAL_FRAMES - 1;
      return;
    }

    const updateTargetFromScroll = () => {
      if (isReplayingRef.current) return;
      const el = runwayRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const scrollable = Math.max(1, el.offsetHeight - vh);
      // Start sprouting slightly before the sticky box locks, finish right at the end of the runway
      const raw = clamp01(-rect.top / scrollable);
      targetRef.current = raw * (TOTAL_FRAMES - 1);
    };

    const tick = () => {
      const diff = targetRef.current - smoothRef.current;
      if (Math.abs(diff) > 0.008) {
        smoothRef.current += diff * 0.085;
        const nextFrame = Math.round(smoothRef.current);
        setFrame((prev) => (prev !== nextFrame ? nextFrame : prev));
      } else if (smoothRef.current !== targetRef.current) {
        smoothRef.current = targetRef.current;
        setFrame(Math.round(targetRef.current));
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    const cancelReplayOnUserScroll = () => {
      if (isReplayingRef.current) {
        if (replayRef.current) cancelAnimationFrame(replayRef.current);
        replayRef.current = null;
        isReplayingRef.current = false;
        updateTargetFromScroll();
      }
    };

    updateTargetFromScroll();
    smoothRef.current = targetRef.current;
    setFrame(Math.round(targetRef.current));

    window.addEventListener('scroll', updateTargetFromScroll, { passive: true });
    window.addEventListener('wheel', cancelReplayOnUserScroll, { passive: true });
    window.addEventListener('touchmove', cancelReplayOnUserScroll, { passive: true });
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('scroll', updateTargetFromScroll);
      window.removeEventListener('wheel', cancelReplayOnUserScroll);
      window.removeEventListener('touchmove', cancelReplayOnUserScroll);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (replayRef.current) cancelAnimationFrame(replayRef.current);
    };
  }, []);

  const jumpToFrame = (targetFrame: number, durationMs = 700) => {
    const clamped = Math.max(0, Math.min(TOTAL_FRAMES - 1, targetFrame));
    if (prefersReducedMotion()) {
      smoothRef.current = clamped;
      targetRef.current = clamped;
      setFrame(clamped);
      return;
    }
    if (replayRef.current) cancelAnimationFrame(replayRef.current);
    isReplayingRef.current = true;
    const startVal = smoothRef.current;
    const startTime = performance.now();

    const step = (now: number) => {
      const t = clamp01((now - startTime) / durationMs);
      const val = startVal + (clamped - startVal) * easeInOutQuad(t);
      targetRef.current = val;
      smoothRef.current = val;
      setFrame(Math.round(val));
      if (t < 1) {
        replayRef.current = requestAnimationFrame(step);
      } else {
        replayRef.current = null;
      }
    };
    replayRef.current = requestAnimationFrame(step);
  };

  const replayGrowth = () => {
    if (prefersReducedMotion()) {
      setFrame(TOTAL_FRAMES - 1);
      return;
    }
    if (replayRef.current) cancelAnimationFrame(replayRef.current);
    isReplayingRef.current = true;
    smoothRef.current = 0;
    targetRef.current = 0;
    setFrame(0);
    const startTime = performance.now();
    const durationMs = 8500;

    const step = (now: number) => {
      const t = clamp01((now - startTime) / durationMs);
      const val = easeInOutQuad(t) * (TOTAL_FRAMES - 1);
      targetRef.current = val;
      smoothRef.current = val;
      setFrame(Math.round(val));
      if (t < 1) {
        replayRef.current = requestAnimationFrame(step);
      } else {
        replayRef.current = null;
      }
    };
    replayRef.current = requestAnimationFrame(step);
  };

  const progress = frame / (TOTAL_FRAMES - 1); // 0..1
  const activeStageIdx = Math.max(
    0,
    GROWTH_STAGES.findIndex((s) => frame >= s.startFrame && frame <= s.endFrame)
  );
  const activeStage = GROWTH_STAGES[activeStageIdx] ?? GROWTH_STAGES[GROWTH_STAGES.length - 1];

  // Smooth ground horizon width expanding outward beneath the growing roots
  const lowerIdx = Math.min(
    GROWTH_STAGES.length - 1,
    Math.floor(progress * (GROWTH_STAGES.length - 1))
  );
  const upperIdx = Math.min(GROWTH_STAGES.length - 1, lowerIdx + 1);
  const localT = progress * (GROWTH_STAGES.length - 1) - lowerIdx;
  const rootWidthPct =
    GROWTH_STAGES[lowerIdx].rootWidthPct +
    (GROWTH_STAGES[upperIdx].rootWidthPct - GROWTH_STAGES[lowerIdx].rootWidthPct) * localT;

  const moteOpacity = clamp01((progress - 0.62) / 0.25);

  return (
    <section
      id="growth-ecosystem"
      className="relative w-full bg-[#F7F8F5] dark:bg-[#080907] overflow-x-clip transition-colors duration-200"
    >
      {/* SCROLL-DRIVEN 66-FRAME STICKY THEATER — tree sprouts automatically as you scroll! */}
      <div
        ref={runwayRef}
        className="relative w-full min-h-[340vh] lg:min-h-[460vh]"
      >
        <div className="sticky top-0 min-h-[100dvh] flex flex-col justify-center px-4 sm:px-6 lg:px-10 py-14 sm:py-16">
          {/* Whisper-soft radial atmospheric light directly on the page canvas (NO box, NO border!) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-[6%] top-1/2 -translate-y-1/2 w-[58vw] max-w-[760px] aspect-square rounded-full blur-[120px] transition-opacity duration-700"
            style={{
              background:
                'radial-gradient(circle, rgba(0,233,163,0.14) 0%, rgba(0,122,82,0.05) 45%, transparent 72%)',
              opacity: 0.25 + progress * 0.65,
            }}
          />

          <div className="relative z-10 max-w-[1340px] w-full mx-auto space-y-6 sm:space-y-8">
            {/* Single-line architectural top bar: eyebrow LEFT | centered heading | frame readout RIGHT */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4">
              <div className="inline-flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.18em] text-[#007A52] dark:text-[#00E9A3] font-semibold shrink-0 whitespace-nowrap">
                <span className="text-[9px]">▸</span>
                <span>From Seed to Ecosystem</span>
              </div>

              <h2 className="text-[12.5px] lg:text-[14.5px] font-semibold tracking-tight leading-snug text-[#11140F] dark:text-white sm:text-center sm:flex-1 sm:px-3 min-w-0">
                From one seed link.{' '}
                <span className="text-[#11140F]/55 dark:text-white/50 font-normal">
                  Grow every QR code, short URL, profile, and audience channel into a living ecosystem.
                </span>
              </h2>

              <span className="font-mono text-[10.5px] tracking-[0.14em] text-[#11140F]/45 dark:text-white/40 tabular-nums shrink-0 whitespace-nowrap">
                FRAME {String(frame + 1).padStart(2, '0')} / {TOTAL_FRAMES}
              </span>
            </div>

            {/* 2-Column Open Canvas: Dynamic Editorial Act LEFT | Naked Transparent Tree RIGHT */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
              {/* LEFT: Single-focus kinetic editorial narrative (ZERO cards, ZERO boring list!) */}
              <div className="lg:col-span-5 order-2 lg:order-1 flex flex-col justify-center space-y-8 lg:pl-10 xl:pl-16">
                {/* Dynamic Ghost Number + Morphing Chapter Headline */}
                <div className="relative min-h-[175px] sm:min-h-[195px]">
                  <span
                    aria-hidden="true"
                    className="block font-mono text-[76px] sm:text-[98px] lg:text-[116px] font-medium leading-[0.85] tracking-tighter text-[#11140F]/[0.07] dark:text-white/[0.08] select-none transition-all duration-300"
                  >
                    {activeStage.num}
                  </span>

                  <div className="-mt-7 sm:-mt-9 relative z-10 space-y-3">
                    <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#007A52] dark:text-[#00E9A3] font-semibold">
                      {activeStage.act}
                    </p>

                    <div className="relative min-h-[100px] sm:min-h-[112px]">
                      {GROWTH_STAGES.map((s, idx) => {
                        const isActive = idx === activeStageIdx;
                        return (
                          <div
                            key={s.id}
                            aria-hidden={!isActive}
                            className={`transition-all duration-500 ease-out ${
                              isActive
                                ? 'relative opacity-100 translate-y-0 blur-0 pointer-events-auto'
                                : 'absolute inset-0 opacity-0 translate-y-3 blur-[2px] pointer-events-none'
                            }`}
                          >
                            <h2 className="text-3xl sm:text-4xl lg:text-[46px] font-semibold tracking-tight leading-[1.05] text-[#11140F] dark:text-white">
                              {s.headline}
                            </h2>
                            <p className="mt-3 max-w-[38ch] text-[14.5px] sm:text-[15.5px] leading-[1.6] text-[#11140F]/65 dark:text-white/60">
                              {s.body}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Creative 66-Tick Botanical Aperture Ruler — click any tick to scrub! */}
                <div className="space-y-2.5 max-w-[420px]">
                  <div
                    role="slider"
                    tabIndex={0}
                    aria-label="Tree growth frame scrubber"
                    aria-valuemin={1}
                    aria-valuemax={TOTAL_FRAMES}
                    aria-valuenow={frame + 1}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                        e.preventDefault();
                        jumpToFrame(frame + 4, 240);
                      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                        e.preventDefault();
                        jumpToFrame(frame - 4, 240);
                      }
                    }}
                    className="flex items-end justify-between gap-[2px] h-7 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007A52] dark:focus-visible:ring-[#00E9A3] rounded"
                  >
                    {Array.from({ length: TOTAL_FRAMES }).map((_, i) => {
                      const isMajor = stageCenters.some((c) => Math.round(c) === i);
                      const isPassed = i <= frame;
                      const isCurrent = i === frame;
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => jumpToFrame(i, 620)}
                          aria-label={`Jump to frame ${i + 1}`}
                          className="flex-1 h-full flex items-end justify-center cursor-pointer group"
                        >
                          <span
                            className={`block w-[1.5px] rounded-full transition-all duration-150 ${
                              isCurrent
                                ? 'h-7 bg-[#007A52] dark:bg-[#00E9A3]'
                                : isMajor
                                ? isPassed
                                  ? 'h-5 bg-[#007A52]/85 dark:bg-[#00E9A3]/85'
                                  : 'h-4 bg-[#11140F]/22 dark:bg-white/24 group-hover:bg-[#007A52]/60 dark:group-hover:bg-[#00E9A3]/60'
                                : isPassed
                                ? 'h-3 bg-[#007A52]/55 dark:bg-[#00E9A3]/50'
                                : 'h-2 bg-[#11140F]/12 dark:bg-white/14 group-hover:h-3'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>

                  {/* Subtle chapter labels directly beneath the ruler */}
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#11140F]/45 dark:text-white/40">
                    <button
                      type="button"
                      onClick={() => jumpToFrame(0, 600)}
                      className="hover:text-[#007A52] dark:hover:text-[#00E9A3] transition-colors cursor-pointer"
                    >
                      Seed
                    </button>
                    <span className="text-[#007A52] dark:text-[#00E9A3] font-semibold">
                      {activeStage.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => jumpToFrame(TOTAL_FRAMES - 1, 750)}
                      className="hover:text-[#007A52] dark:hover:text-[#00E9A3] transition-colors cursor-pointer"
                    >
                      Harvest
                    </button>
                  </div>
                </div>

                {/* Single Crisp Action Row */}
                <div className="flex flex-wrap items-center gap-5 pt-1">
                  <button
                    type="button"
                    onClick={onOpenWorkspace}
                    className="group h-10 px-5 rounded-lg bg-[#00E9A3] hover:bg-[#34D59A] text-[#05120C] text-[13.5px] font-semibold inline-flex items-center gap-2 shadow-[0_1px_0_rgba(255,255,255,0.45)_inset,0_10px_28px_-10px_rgba(0,233,163,0.58)] transition-all cursor-pointer"
                  >
                    <span>Plant your first link</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </button>
                  <button
                    type="button"
                    onClick={replayGrowth}
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#11140F]/55 dark:text-white/50 hover:text-[#007A52] dark:hover:text-[#00E9A3] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Replay 66 frames</span>
                  </button>
                </div>
              </div>

              {/* RIGHT: NAKED, 100% TRANSPARENT TREE FLOATING DIRECTLY ON THE TOUR BACKGROUND */}
              <div className="lg:col-span-7 order-1 lg:order-2 flex flex-col items-center justify-end">
                <div className="relative w-full max-w-[600px] aspect-square mx-auto lg:ml-auto bg-transparent">
                  {/* Soft ambient sunlight/pollen motes (only visible near blossom & harvest frames) */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 transition-opacity duration-700"
                    style={{ opacity: moteOpacity }}
                  >
                    {MOTES.map((m, i) => (
                      <span
                        key={i}
                        className="absolute rounded-full bg-[#00E9A3]/60 dark:bg-[#00E9A3]/70 blur-[1px] animate-pulse"
                        style={{
                          left: m.left,
                          top: m.top,
                          width: m.size,
                          height: m.size,
                          animationDelay: `${m.delay}s`,
                          animationDuration: `${m.dur}s`,
                        }}
                      />
                    ))}
                  </div>

                  {/* All 6 RGBA transparent Hasselblad plates pre-mounted for zero-flicker 66-frame scrubbing */}
                  {GROWTH_STAGES.map((stage, idx) => {
                    const vis = computeStageVisual(idx, frame, stage);
                    const hidden = vis.opacity <= 0.005;
                    // Gentle living breeze sway once the tree reaches blooming/fruiting maturity
                    const swayDeg =
                      idx >= 4
                        ? Math.sin(frame * 0.16) * (0.25 + (idx - 3) * 0.12)
                        : 0;

                    return (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        key={stage.id}
                        src={stage.imageSrc}
                        alt={stage.imageAlt}
                        loading="eager"
                        decoding="async"
                        aria-hidden={hidden}
                        className="absolute inset-0 w-full h-full object-contain object-bottom bg-transparent select-none pointer-events-none will-change-[opacity,transform,clip-path]"
                        style={{
                          opacity: vis.opacity,
                          visibility: hidden ? 'hidden' : 'visible',
                          clipPath: `inset(${vis.revealTopPct.toFixed(1)}% 0% 0% 0%)`,
                          transformOrigin: '50% 96%',
                          transform: `translate3d(0, ${vis.liftY.toFixed(1)}px, 0) scale(${vis.scale.toFixed(4)}) rotate(${swayDeg.toFixed(2)}deg)`,
                        }}
                      />
                    );
                  })}

                  {/* Organic ground-contact shadow + hairline horizon anchoring the roots to the canvas */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-[3.2%] left-1/2 -translate-x-1/2 flex flex-col items-center transition-[width] duration-150"
                    style={{ width: `${rootWidthPct}%` }}
                  >
                    <div className="w-full h-4 rounded-full bg-[#11140F]/[0.14] dark:bg-[#000000]/70 blur-lg" />
                    <div className="w-full h-px bg-gradient-to-r from-transparent via-[#11140F]/22 dark:via-[#00E9A3]/30 to-transparent" />
                  </div>
                </div>

                {/* Quiet scroll hint that softly fades away once scrolling begins */}
                <p
                  className={`mt-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#11140F]/40 dark:text-white/35 transition-opacity duration-500 ${
                    frame < 4 ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                >
                  Scroll to grow ↓
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* BOTTOM 5-COLUMN PRODUCT SHOWCASE — HORIZONTAL SNAP SCROLL ON MOBILE, 5-COL WAVE ON DESKTOP */}
      <div className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-10 pb-10 sm:pb-14 pt-6 sm:pt-8 space-y-6 sm:space-y-8">
        <FluidReveal preset="blurIn" threshold={0.25}>
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div className="space-y-2">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-[#007A52] dark:text-[#00E9A3] font-semibold">
                ▸ One Platform, Five Studios
              </p>
              <h3 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#11140F] dark:text-white">
                Everything a single scan unlocks.
              </h3>
            </div>
            <Link
              href="/guides"
              className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#007A52] dark:text-[#00E9A3] hover:underline w-fit group shrink-0"
            >
              <span>Watch full walkthrough</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </FluidReveal>

        <div
          ref={studioRailRef}
          className="flex overflow-x-auto snap-x snap-mandatory gap-4 sm:gap-5 -mx-4 px-4 sm:-mx-6 sm:px-6 pb-2 items-start lg:grid lg:grid-cols-5 lg:gap-5 lg:overflow-visible lg:mx-0 lg:px-0 lg:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {SHOWCASE_CARDS.map((card, idx) => (
            <div
              key={card.id}
              ref={(el) => {
                studioCardRefs.current[idx] = el;
              }}
              className={`w-[72vw] max-w-[260px] sm:w-[44vw] sm:max-w-[280px] shrink-0 snap-center lg:w-auto lg:max-w-none lg:shrink ${card.offsetClass}`}
            >
              <FluidReveal
                preset={card.revealPreset}
                delayMs={card.revealDelay}
                threshold={0.05}
                rootMargin="0px 240px -6% 0px"
              >
                <Link href={card.href} className="group flex flex-col">
                <h4 className="text-[14.5px] leading-snug text-[#11140F] dark:text-[#EEF0EA] font-semibold">
                  {card.title}{' '}
                  <span className="font-normal text-[#11140F]/55 dark:text-white/50">
                    {card.description}
                  </span>
                </h4>
                <span className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-medium text-[#11140F]/80 dark:text-white/80 group-hover:text-[#007A52] dark:group-hover:text-[#00E9A3] transition-colors w-fit">
                  <span>Explore</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </span>

                {card.id === 'smart-routing' ? (
                  /* Actual transparent iPhone mockup (ZERO background box!) with all live Smart Routing rules INSIDE the screen */
                  <div className="mt-4 relative w-full max-w-[235px] mx-auto aspect-[425/860] transition-transform duration-300 group-hover:-translate-y-1.5 drop-shadow-[0_18px_36px_rgba(0,0,0,0.28)] dark:drop-shadow-[0_22px_44px_rgba(0,0,0,0.75)]">
                    {/* Transparent real iPhone titanium bezel base layer (opaque black screen underneath) */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/mock-iphone.png"
                      alt="iPhone displaying DynamicQR Smart Routing rules"
                      loading="eager"
                      decoding="async"
                      className="absolute inset-0 z-10 w-full h-full object-contain pointer-events-none select-none"
                    />

                    {/* Live DynamicQR Smart Routing UI rendered ON TOP inside the exact measured screen glass */}
                    <div
                      className="absolute z-20 overflow-hidden bg-gradient-to-b from-[#0A130F] via-[#070B09] to-[#050806] text-white flex flex-col px-3 pt-2.5 pb-2.5 justify-between"
                      style={{
                        left: '4.9%',
                        right: '5.2%',
                        top: '2.0%',
                        bottom: '1.6%',
                        borderRadius: '11.5% / 5.6%',
                      }}
                    >
                      <div className="space-y-2.5">
                        {/* Dynamic Island + status bar */}
                        <div className="relative flex items-center justify-between text-[8.5px] font-mono text-white/60 px-1 pt-0.5">
                          <span>9:41</span>
                          <span className="w-[34%] h-[14px] rounded-full bg-black border border-white/[0.06]" />
                          <span className="inline-flex items-center gap-1 text-[#00E9A3]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#00E9A3] animate-pulse" />
                            <span>LIVE</span>
                          </span>
                        </div>

                        <div className="px-2.5 py-2 rounded-xl bg-white/[0.06] border border-[#00E9A3]/25">
                          <p className="text-[7.5px] font-mono uppercase tracking-wider text-white/45">
                            Active Shortcode
                          </p>
                          <p className="text-[11px] font-mono font-semibold text-[#00E9A3] truncate">
                            /id/launch-q4
                          </p>
                        </div>

                        <div className="space-y-1.5">
                          {[
                            { match: 'iOS · Safari', dest: 'App Store', pill: 'bg-[#00E9A3]/20 text-[#00E9A3]' },
                            { match: 'Android · Chrome', dest: 'Play Store', pill: 'bg-sky-400/20 text-sky-300' },
                            { match: 'Lagos · NG', dest: 'WhatsApp', pill: 'bg-emerald-400/20 text-emerald-300' },
                            { match: 'After 18:00', dest: 'Night Menu', pill: 'bg-amber-400/20 text-amber-300' },
                          ].map((rule) => (
                            <div
                              key={rule.match}
                              className="px-2.5 py-2 rounded-xl bg-white/[0.05] border border-white/[0.08] flex flex-col gap-1"
                            >
                              <span className="text-[9.5px] font-mono text-white/80 truncate">
                                {rule.match}
                              </span>
                              <span className={`self-start px-1.5 py-0.5 rounded-full text-[8.5px] font-mono font-semibold ${rule.pill}`}>
                                → {rule.dest}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="w-16 h-1 rounded-full bg-white/30 mx-auto" />
                    </div>
                  </div>
                ) : (
                  <div
                    className={`mt-4 relative w-full aspect-[4/3] rounded-2xl overflow-hidden shadow-[0_14px_36px_-18px_rgba(17,20,15,0.3)] dark:shadow-[0_18px_42px_-16px_rgba(0,0,0,0.8)] ring-1 ring-[#11140F]/10 dark:ring-white/[0.12] group-hover:ring-[#007A52]/45 dark:group-hover:ring-[#00E9A3]/45 group-hover:-translate-y-1 transition-all duration-300 ${card.stageBg}`}
                  >
                    {card.imageLight !== card.imageDark ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={card.imageLight}
                          alt={card.imageAlt}
                          loading="eager"
                          decoding="async"
                          className="w-full h-full object-cover object-top dark:hidden transition-transform duration-700 ease-out group-hover:scale-105"
                        />
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={card.imageDark}
                          alt={card.imageAlt}
                          loading="eager"
                          decoding="async"
                          className="w-full h-full object-cover object-top hidden dark:block transition-transform duration-700 ease-out group-hover:scale-105"
                        />
                      </>
                    ) : (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={card.imageLight}
                        alt={card.imageAlt}
                        loading="eager"
                        decoding="async"
                        className="w-full h-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
                      />
                    )}
                  </div>
                )}
                </Link>
              </FluidReveal>
            </div>
          ))}
        </div>

        {/* Mobile/Tablet horizontal scroll position indicator */}
        <div className="flex lg:hidden items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Studio showcase position">
            {SHOWCASE_CARDS.map((card, idx) => {
              const isActive = idx === activeStudioIdx;
              return (
                <button
                  key={`dot-${card.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`View ${card.title.replace('.', '')} (${idx + 1} of ${SHOWCASE_CARDS.length})`}
                  onClick={() => scrollToStudioCard(idx)}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    isActive
                      ? 'w-6 bg-[#007A52] dark:bg-[#00E9A3]'
                      : 'w-1.5 bg-[#11140F]/20 dark:bg-white/25 hover:bg-[#11140F]/40 dark:hover:bg-white/45'
                  }`}
                />
              );
            })}
          </div>
          <span className="font-mono text-[11px] font-medium text-[#11140F]/60 dark:text-white/60 tabular-nums shrink-0">
            {activeStudioIdx + 1} / {SHOWCASE_CARDS.length} · {SHOWCASE_CARDS[activeStudioIdx]?.title.replace('.', '')}
          </span>
        </div>

        <FluidReveal preset="fade" delayMs={120} threshold={0.3} className="pt-2 flex justify-center">
          <Link
            href="/guides"
            className="inline-flex items-center gap-2 px-5 h-10 rounded-full border border-[#11140F]/12 dark:border-white/[0.14] bg-white/80 dark:bg-white/[0.04] hover:border-[#007A52]/45 dark:hover:border-[#00E9A3]/45 text-[13px] font-medium text-[#11140F]/80 dark:text-white/80 hover:text-[#007A52] dark:hover:text-[#00E9A3] transition-all group"
          >
            <span>Watch full interactive product walkthrough</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </FluidReveal>
      </div>
    </section>
  );
}
