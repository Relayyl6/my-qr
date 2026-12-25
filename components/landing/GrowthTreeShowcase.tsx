'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  Sprout,
  GitBranch,
  Sparkles,
} from 'lucide-react';
import { FluidReveal } from '@/components/motion/FluidReveal';
import { prefersReducedMotion } from '@/lib/motion';

interface GrowthTreeShowcaseProps {
  onOpenWorkspace: () => void;
}

interface Pillar {
  id: string;
  targetProgress: number;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PILLARS: Pillar[] = [
  {
    id: 'seed',
    targetProgress: 0.34,
    title: 'Instant sprouting',
    description:
      'Every campaign begins as one permanent shortcode. Print it once and steer its destination instantly.',
    icon: Sprout,
  },
  {
    id: 'branch',
    targetProgress: 0.68,
    title: 'Branch every channel',
    description:
      'Grow a single scan outward into smart routing rules, storefronts, vCards, Wi-Fi cards, and VIP lists.',
    icon: GitBranch,
  },
  {
    id: 'harvest',
    targetProgress: 1,
    title: 'Harvest real outcomes',
    description:
      'Watch ripe signals appear across your tree — live scans, captured emails, WhatsApp orders, and repeat traffic.',
    icon: Sparkles,
  },
];

interface DemoReel {
  id: string;
  title: string;
  description: string;
  href: string;
  imageSrc: string;
  imageAlt: string;
  offsetClass: string;
  revealPreset: 'slideUp' | 'slideLeft' | 'slideRight' | 'blurIn' | 'clipUp';
  revealDelay: number;
  badge: string;
  tickerLines: string[];
  kind: 'qr' | 'routing' | 'profile' | 'vcard' | 'analytics';
}

const DEMO_REELS: DemoReel[] = [
  {
    id: 'dynamic-qr',
    title: 'Dynamic QR.',
    description: 'Editable shortcodes with print-safe vectors and instant 307 redirects.',
    href: '/guides/walkthrough',
    imageSrc: '/images/tool-shortener.png',
    imageAlt: 'Dynamic QR live shortcode studio demo',
    offsetClass: 'lg:mt-16',
    revealPreset: 'slideUp',
    revealDelay: 0,
    badge: '307 Live',
    tickerLines: ['q/launch → /summer', 'q/launch → /vip-drop', '0 reprints needed'],
    kind: 'qr',
  },
  {
    id: 'smart-routing',
    title: 'Smart Routing.',
    description: 'Route visitors automatically by device OS, country, language, or time of day.',
    href: '/#workspace?section=links',
    imageSrc: '/images/mock-iphone.png',
    imageAlt: 'Smart routing device rules demo',
    offsetClass: 'lg:mt-28',
    revealPreset: 'blurIn',
    revealDelay: 80,
    badge: 'Rule Engine',
    tickerLines: ['iOS → App Store', 'Android → Play Store', 'After 6pm → Dinner Menu'],
    kind: 'routing',
  },
  {
    id: 'business-profiles',
    title: 'Profiles & Menus.',
    description: 'Mobile storefronts with catalogs, orders, and WhatsApp checkout built in.',
    href: '/pages',
    imageSrc: '/images/tool-storefront.jpg',
    imageAlt: 'Business profiles and digital menu storefront demo',
    offsetClass: 'lg:mt-40',
    revealPreset: 'clipUp',
    revealDelay: 140,
    badge: 'Order Flow',
    tickerLines: ['New order · #ORD-104', 'Table 04 scanned', 'WhatsApp receipt sent'],
    kind: 'profile',
  },
  {
    id: 'vcards-wifi',
    title: 'vCards & Wi-Fi.',
    description: 'One-tap contact saves and camera-scannable guest Wi-Fi cards.',
    href: '/guides/walkthrough',
    imageSrc: '/images/tool-vcard.jpg',
    imageAlt: 'Digital vCard and guest Wi-Fi demo',
    offsetClass: 'lg:mt-2',
    revealPreset: 'slideLeft',
    revealDelay: 60,
    badge: 'NFC + QR',
    tickerLines: ['Contact card saved', 'Guest Wi-Fi joined', 'Bio link opened'],
    kind: 'vcard',
  },
  {
    id: 'live-analytics',
    title: 'Live Analytics.',
    description: 'World scan maps, daily velocity graphs, and shareable Wrapped stories.',
    href: '/analytics',
    imageSrc: '/images/workspace-overview-real.jpg',
    imageAlt: 'Real-time analytics and world scan map demo',
    offsetClass: 'lg:mt-44',
    revealPreset: 'slideRight',
    revealDelay: 180,
    badge: 'Telemetry',
    tickerLines: ['Lagos · 128 scans', 'London · 64 scans', 'Abuja · 51 scans'],
    kind: 'analytics',
  },
];

// Branch definitions (trunk runs roughly bottom y=418 up to crown y=118)
const BRANCHES = [
  { id: 'b1', d: 'M220 330 C180 315 140 296 102 276', start: 0.34, end: 0.56, label: 'QR Studio', lx: 58, ly: 266, align: 'start' as const, w: 5.5 },
  { id: 'b2', d: 'M220 318 C264 302 308 282 344 260', start: 0.38, end: 0.6, label: 'Smart Rules', lx: 382, ly: 250, align: 'end' as const, w: 5.5 },
  { id: 'b3', d: 'M220 264 C172 246 126 218 86 184', start: 0.46, end: 0.68, label: 'vCards', lx: 46, ly: 175, align: 'start' as const, w: 4.5 },
  { id: 'b4', d: 'M220 248 C272 228 318 202 356 168', start: 0.5, end: 0.72, label: 'Profiles', lx: 392, ly: 160, align: 'end' as const, w: 4.5 },
  { id: 'b5', d: 'M220 198 C184 168 156 138 134 102', start: 0.56, end: 0.76, label: 'VIP Lists', lx: 92, ly: 93, align: 'start' as const, w: 3.6 },
  { id: 'b6', d: 'M220 190 C258 162 288 132 308 96', start: 0.58, end: 0.78, label: 'Analytics', lx: 350, ly: 87, align: 'end' as const, w: 3.6 },
];

// Soft organic canopy leaf clusters (positioned around branch tips & crown)
const LEAVES = [
  // Crown apex
  { cx: 220, cy: 102, rx: 32, ry: 22, start: 0.68, fill: '#007A52', rot: 0 },
  { cx: 196, cy: 118, rx: 28, ry: 19, start: 0.7, fill: '#00A876', rot: -18 },
  { cx: 244, cy: 116, rx: 28, ry: 19, start: 0.71, fill: '#00A876', rot: 16 },
  { cx: 220, cy: 128, rx: 36, ry: 22, start: 0.72, fill: '#34D59A', rot: 4 },
  // Left upper
  { cx: 138, cy: 104, rx: 26, ry: 17, start: 0.72, fill: '#007A52', rot: -24 },
  { cx: 162, cy: 122, rx: 22, ry: 15, start: 0.74, fill: '#00E9A3', rot: -12 },
  // Right upper
  { cx: 304, cy: 98, rx: 26, ry: 17, start: 0.73, fill: '#007A52', rot: 22 },
  { cx: 280, cy: 118, rx: 22, ry: 15, start: 0.75, fill: '#00E9A3', rot: 12 },
  // Left mid
  { cx: 92, cy: 184, rx: 28, ry: 18, start: 0.73, fill: '#00A876', rot: -28 },
  { cx: 118, cy: 198, rx: 24, ry: 16, start: 0.76, fill: '#34D59A', rot: -10 },
  // Right mid
  { cx: 350, cy: 168, rx: 28, ry: 18, start: 0.74, fill: '#00A876', rot: 26 },
  { cx: 322, cy: 186, rx: 24, ry: 16, start: 0.77, fill: '#34D59A', rot: 10 },
  // Left low
  { cx: 106, cy: 274, rx: 25, ry: 16, start: 0.75, fill: '#007A52', rot: -20 },
  { cx: 134, cy: 266, rx: 21, ry: 14, start: 0.78, fill: '#00E9A3', rot: -8 },
  // Right low
  { cx: 338, cy: 258, rx: 25, ry: 16, start: 0.76, fill: '#007A52', rot: 18 },
  { cx: 308, cy: 252, rx: 21, ry: 14, start: 0.79, fill: '#00E9A3', rot: 8 },
  // Fill accents
  { cx: 176, cy: 156, rx: 24, ry: 15, start: 0.77, fill: '#007A52', rot: -15 },
  { cx: 266, cy: 152, rx: 24, ry: 15, start: 0.78, fill: '#007A52', rot: 15 },
];

// Ripe fruits sprouting after canopy forms
const FRUITS = [
  { id: 'f1', cx: 120, cy: 280, r: 7.5, start: 0.84, color: '#00E9A3', glow: 'rgba(0,233,163,0.75)', label: 'Scans' },
  { id: 'f2', cx: 324, cy: 266, r: 7.5, start: 0.86, color: '#F5B938', glow: 'rgba(245,185,56,0.7)', label: 'Orders' },
  { id: 'f3', cx: 102, cy: 196, r: 8, start: 0.88, color: '#FF7849', glow: 'rgba(255,120,73,0.7)', label: 'Leads' },
  { id: 'f4', cx: 342, cy: 180, r: 8, start: 0.9, color: '#00E9A3', glow: 'rgba(0,233,163,0.75)', label: 'Clicks' },
  { id: 'f5', cx: 152, cy: 124, r: 7.5, start: 0.92, color: '#F5B938', glow: 'rgba(245,185,56,0.7)', label: 'VIPs' },
  { id: 'f6', cx: 294, cy: 118, r: 7.5, start: 0.94, color: '#34D59A', glow: 'rgba(52,213,154,0.8)', label: 'Growth' },
  { id: 'f7', cx: 222, cy: 114, r: 9, start: 0.96, color: '#00E9A3', glow: 'rgba(0,233,163,0.9)', label: 'Revenue' },
];

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function segmentProgress(p: number, start: number, end: number) {
  return clamp01((p - start) / Math.max(0.001, end - start));
}

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

function DemoVideoCard({ reel }: { reel: DemoReel }) {
  const [paused, setPaused] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setTick((t) => (t + 1) % 3);
    }, 2200);
    return () => window.clearInterval(id);
  }, [paused]);

  const activeLine = reel.tickerLines[tick] || reel.tickerLines[0];

  return (
    <FluidReveal preset={reel.revealPreset} delayMs={reel.revealDelay} className={reel.offsetClass}>
      <div className="flex flex-col h-full">
        <h3 className="text-[15px] leading-snug text-[#11140F] dark:text-[#EEF0EA] font-semibold">
          {reel.title}{' '}
          <span className="font-normal text-[#11140F]/55 dark:text-white/50">
            {reel.description}
          </span>
        </h3>
        <Link
          href={reel.href}
          className="mt-2.5 inline-flex items-center gap-1.5 text-[13px] font-medium text-[#11140F]/85 dark:text-white/85 hover:text-[#007A52] dark:hover:text-[#00E9A3] transition-colors w-fit group"
        >
          <span>Learn more</span>
          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
        </Link>

        {/* Auto-playing muted looping demo video stage */}
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? `Play ${reel.title} preview` : `Pause ${reel.title} preview`}
          className="mt-4 group relative w-full aspect-[4/3] rounded-xl overflow-hidden border border-[#11140F]/12 dark:border-white/[0.1] bg-[#070B09] text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00E9A3]"
        >
          {/* Real product screenshot animated like a smooth looping product reel */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={reel.imageSrc}
            alt={reel.imageAlt}
            loading="lazy"
            className={`absolute inset-0 w-full h-full object-cover opacity-80 transition-transform duration-[2200ms] ease-linear ${
              paused
                ? 'scale-105'
                : reel.kind === 'profile'
                ? tick === 0
                  ? 'scale-110 translate-y-0'
                  : tick === 1
                  ? 'scale-110 -translate-y-2'
                  : 'scale-105 translate-y-1'
                : tick === 1
                ? 'scale-110'
                : 'scale-100'
            }`}
          />

          {/* Subtle dark bottom gradient so animated telemetry overlay stays ultra-crisp */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#050A08] via-[#050A08]/35 to-transparent" />

          {/* Scanning laser line for QR demo */}
          {reel.kind === 'qr' && !paused && (
            <div
              className="pointer-events-none absolute inset-x-4 h-[2px] bg-[#00E9A3] shadow-[0_0_16px_rgba(0,233,163,0.95)] animate-pulse"
              style={{
                top: tick === 0 ? '26%' : tick === 1 ? '50%' : '72%',
                transition: 'top 1400ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />
          )}

          {/* Top pill bar */}
          <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/70 border border-white/15 backdrop-blur-md text-[10px] font-mono text-[#E4F1EB]">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  paused ? 'bg-amber-400' : 'bg-[#00E9A3] animate-pulse'
                }`}
              />
              {reel.badge}
            </span>
            <span className="w-6 h-6 rounded-full bg-black/65 border border-white/15 backdrop-blur-md flex items-center justify-center text-white/80 opacity-80 group-hover:opacity-100 transition-opacity">
              {paused ? <Play className="w-2.5 h-2.5 ml-0.5" /> : <Pause className="w-2.5 h-2.5" />}
            </span>
          </div>

          {/* Animated mini bar strip on analytics reel */}
          {reel.kind === 'analytics' && (
            <div className="absolute left-3 right-3 bottom-11 flex items-end gap-1 h-8 pointer-events-none">
              {[38, 62, 48, 84, 58, 95, 72, 66, 90, 52, 78, 98].map((h, idx) => (
                <span
                  key={idx}
                  className="flex-1 rounded-t-xs bg-[#00E9A3]/85 transition-all duration-700"
                  style={{
                    height: `${Math.max(18, (h + tick * 23) % 100)}%`,
                  }}
                />
              ))}
            </div>
          )}

          {/* Bottom live ticker overlay */}
          <div className="absolute bottom-2.5 left-2.5 right-2.5 space-y-1.5">
            <div className="rounded-lg bg-black/75 border border-[#00E9A3]/25 backdrop-blur-md px-2.5 py-1.5 flex items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] text-[#00E9A3] truncate">
                {activeLine}
              </span>
              <span className="font-mono text-[9px] text-white/45 shrink-0">
                0{tick + 1}/03
              </span>
            </div>
            {/* Video-like loop progress bar */}
            <div className="h-[2px] w-full rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-[#00E9A3] transition-all duration-500"
                style={{ width: `${((tick + 1) / 3) * 100}%` }}
              />
            </div>
          </div>
        </button>
      </div>
    </FluidReveal>
  );
}

export default function GrowthTreeShowcase({ onOpenWorkspace }: GrowthTreeShowcaseProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const rafRef = useRef<number | null>(null);
  const [growth, setGrowth] = useState(0); // 0 = seed, 1 = full adult tree with ripe fruits
  const [isReplaying, setIsReplaying] = useState(false);

  // Scroll-linked tree growth when user scrolls through the section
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
      // Start growing when top enters lower 88% of viewport, reach full fruit canopy nicely centered
      const start = vh * 0.88;
      const end = vh * 0.08;
      const raw = (start - rect.top) / Math.max(1, start - end);
      setGrowth(clamp01(raw));
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isReplaying]);

  // Smooth interactive replay animation (0 → 1 over ~3.4s)
  const triggerGrowthTo = (target: number, from = 0) => {
    if (prefersReducedMotion()) {
      setGrowth(target);
      return;
    }
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setIsReplaying(true);
    const startTime = performance.now();
    const duration = Math.max(900, Math.abs(target - from) * 3200);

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

  const trunkP = easeOutCubic(segmentProgress(growth, 0.08, 0.56));
  const seedScale = growth < 0.06 ? 1 : Math.max(0.25, 1 - segmentProgress(growth, 0.06, 0.25));
  const cotyledonP = easeOutCubic(segmentProgress(growth, 0.04, 0.24));
  const rootsP = easeOutCubic(segmentProgress(growth, 0.02, 0.32));

  const stageInfo = useMemo(() => {
    if (growth < 0.22) {
      return {
        label: 'Seedling',
        pct: Math.round(growth * 100),
        message: 'A permanent /id/ shortcode takes root in the soil.',
        checks: [false, false, false, false],
      };
    }
    if (growth < 0.48) {
      return {
        label: 'Rising Trunk',
        pct: Math.round(growth * 100),
        message: 'Core edge routing anchors your QR, short link, and domain.',
        checks: [true, false, false, false],
      };
    }
    if (growth < 0.72) {
      return {
        label: 'Branching Out',
        pct: Math.round(growth * 100),
        message: 'Branching into QR Studio, Smart Rules, vCards, Profiles & VIP Lists.',
        checks: [true, true, false, false],
      };
    }
    if (growth < 0.88) {
      return {
        label: 'Full Canopy',
        pct: Math.round(growth * 100),
        message: 'Every touchpoint is live, synced, and capturing clean telemetry.',
        checks: [true, true, true, false],
      };
    }
    return {
      label: 'Harvesting Fruits',
      pct: Math.round(growth * 100),
      message: 'Live scans, captured leads, orders, and insights ripen continuously.',
      checks: [true, true, true, true],
    };
  }, [growth]);

  const activePillarId = growth < 0.42 ? 'seed' : growth < 0.78 ? 'branch' : 'harvest';

  return (
    <section
      ref={sectionRef}
      id="growth-ecosystem"
      className="relative w-full py-20 sm:py-28 px-4 sm:px-6 lg:px-10 bg-[#F3F6F4] dark:bg-[#030605] border-y border-[#11140F]/8 dark:border-white/[0.06] overflow-x-clip transition-colors duration-200"
    >
      <div className="max-w-[1360px] mx-auto space-y-16 sm:space-y-24">
        {/* TOP EDITORIAL HEADER (Neon screenshot 1 style) */}
        <div className="space-y-6">
          <FluidReveal preset="slideRight">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#007A52] dark:text-[#00E9A3] font-semibold">
              <span className="text-[9px]">▸</span>
              <span>Grow Every Printed Touchpoint</span>
            </div>
          </FluidReveal>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <FluidReveal preset="scaleIn" delayMs={80} className="lg:col-span-2">
              <span className="block font-mono text-6xl sm:text-7xl lg:text-[84px] font-medium leading-none tracking-tight text-[#11140F]/[0.1] dark:text-white/[0.14] select-none">
                01
              </span>
            </FluidReveal>

            <FluidReveal preset="blurIn" delayMs={120} className="lg:col-span-10">
              <h2 className="text-3xl sm:text-4xl lg:text-[50px] font-semibold tracking-tight leading-[1.08] text-[#11140F] dark:text-white max-w-4xl">
                From one seed link.{' '}
                <span className="text-[#11140F]/45 dark:text-white/45 font-medium">
                  Grow every QR code, short URL, profile, and audience channel into a living ecosystem.
                </span>
              </h2>
            </FluidReveal>
          </div>
        </div>

        {/* 3-COLUMN STAGE: PILLARS | GROWING SVG TREE | LIVE STAGE CONSOLE */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-center">
          {/* LEFT: 3 interactive pillars */}
          <div className="lg:col-span-3 space-y-6 order-2 lg:order-1">
            {PILLARS.map((pillar, idx) => {
              const Icon = pillar.icon;
              const active = activePillarId === pillar.id;
              return (
                <FluidReveal
                  key={pillar.id}
                  preset={idx === 0 ? 'slideRight' : idx === 1 ? 'blurIn' : 'clipUp'}
                  delayMs={idx * 90}
                >
                  <button
                    type="button"
                    onClick={() => triggerGrowthTo(pillar.targetProgress, growth < 0.05 ? 0 : Math.min(growth, pillar.targetProgress - 0.18))}
                    className={`w-full text-left rounded-xl p-3 -mx-3 transition-all cursor-pointer border ${
                      active
                        ? 'bg-white dark:bg-white/[0.04] border-[#007A52]/25 dark:border-[#00E9A3]/30 shadow-xs'
                        : 'border-transparent hover:bg-white/60 dark:hover:bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Icon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          active ? 'text-[#007A52] dark:text-[#00E9A3]' : 'text-[#11140F]/45 dark:text-white/40'
                        }`}
                      />
                      <span
                        className={`text-[14px] font-semibold ${
                          active ? 'text-[#11140F] dark:text-white' : 'text-[#11140F]/75 dark:text-white/75'
                        }`}
                      >
                        {pillar.title}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#11140F]/55 dark:text-white/50">
                      {pillar.description}
                    </p>
                  </button>
                </FluidReveal>
              );
            })}
          </div>

          {/* CENTER: ACTUAL GROWING ORGANIC SVG TREE */}
          <FluidReveal preset="scaleIn" delayMs={100} className="lg:col-span-6 order-1 lg:order-2">
            <div className="relative w-full max-w-[520px] mx-auto aspect-[440/450] rounded-2xl border border-[#11140F]/8 dark:border-white/[0.06] bg-white/60 dark:bg-[#050807] overflow-hidden">
              {/* Architectural vertical guide lines echoing Neon reference */}
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none opacity-60 dark:opacity-100"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(128,150,140,0.08) 1px, transparent 1px)',
                  backgroundSize: '36px 100%',
                }}
              />

              {/* Subtle emerald crown ambient glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-[28%] -translate-x-1/2 w-[300px] h-[220px] rounded-full blur-3xl transition-opacity duration-500"
                style={{
                  background: 'radial-gradient(circle, rgba(0,233,163,0.22) 0%, transparent 70%)',
                  opacity: Math.max(0.08, segmentProgress(growth, 0.45, 1)),
                }}
              />

              <svg
                viewBox="0 0 440 450"
                className="relative z-10 w-full h-full"
                role="img"
                aria-label="Interactive growing tree representing how one DynamicQR link branches into tools and ripe conversion outcomes"
              >
                <defs>
                  <linearGradient id="dqrTrunkGrad" x1="0" y1="1" x2="0" y2="0">
                    <stop offset="0%" stopColor="#14231C" />
                    <stop offset="55%" stopColor="#1B3B2E" />
                    <stop offset="100%" stopColor="#00A876" />
                  </linearGradient>
                  <linearGradient id="dqrRootGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#00E9A3" stopOpacity="0.65" />
                    <stop offset="100%" stopColor="#007A52" stopOpacity="0.08" />
                  </linearGradient>
                  <radialGradient id="dqrFruitGlow">
                    <stop offset="0%" stopColor="#00E9A3" stopOpacity="0.6" />
                    <stop offset="100%" stopColor="#00E9A3" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Soil Horizon */}
                <line
                  x1="36"
                  y1="406"
                  x2="404"
                  y2="406"
                  stroke="currentColor"
                  className="text-[#11140F]/15 dark:text-white/15"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
                <ellipse
                  cx="220"
                  cy="407"
                  rx="76"
                  ry="8"
                  fill="rgba(0,122,82,0.16)"
                />

                {/* Roots anchored under the soil */}
                <g opacity={0.2 + rootsP * 0.8}>
                  <path
                    d="M220 406 C206 416 184 426 156 432"
                    fill="none"
                    stroke="url(#dqrRootGrad)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    pathLength={1}
                    strokeDasharray="1"
                    strokeDashoffset={1 - rootsP}
                  />
                  <path
                    d="M220 406 C234 416 258 426 286 432"
                    fill="none"
                    stroke="url(#dqrRootGrad)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    pathLength={1}
                    strokeDasharray="1"
                    strokeDashoffset={1 - rootsP}
                  />
                  <path
                    d="M220 406 C218 420 214 432 206 440"
                    fill="none"
                    stroke="url(#dqrRootGrad)"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    pathLength={1}
                    strokeDasharray="1"
                    strokeDashoffset={1 - rootsP}
                  />
                </g>

                {/* Seed at soil level */}
                <g
                  transform={`translate(220, 405) scale(${seedScale})`}
                  style={{ transition: 'transform 120ms linear' }}
                >
                  <ellipse cx="0" cy="0" rx="11" ry="7" fill="#007A52" />
                  <ellipse cx="-2" cy="-1.5" rx="4.5" ry="2.2" fill="#00E9A3" opacity="0.65" />
                </g>

                {/* Early Seedling Cotyledons (Stage 1) */}
                {cotyledonP > 0 && growth < 0.7 && (
                  <g opacity={Math.min(1, cotyledonP * 1.4) * (1 - segmentProgress(growth, 0.5, 0.7))}>
                    <path
                      d="M220 402 C220 384 218 370 220 356"
                      fill="none"
                      stroke="#00E9A3"
                      strokeWidth="3"
                      strokeLinecap="round"
                      pathLength={1}
                      strokeDasharray="1"
                      strokeDashoffset={1 - cotyledonP}
                    />
                    <ellipse
                      cx={220 - 11 * cotyledonP}
                      cy={364 - 8 * cotyledonP}
                      rx={10 * cotyledonP}
                      ry={5.5 * cotyledonP}
                      transform={`rotate(-28 ${220 - 11 * cotyledonP} ${364 - 8 * cotyledonP})`}
                      fill="#00E9A3"
                    />
                    <ellipse
                      cx={220 + 11 * cotyledonP}
                      cy={364 - 8 * cotyledonP}
                      rx={10 * cotyledonP}
                      ry={5.5 * cotyledonP}
                      transform={`rotate(28 ${220 + 11 * cotyledonP} ${364 - 8 * cotyledonP})`}
                      fill="#34D59A"
                    />
                  </g>
                )}

                {/* Main Tapered Trunk (Stage 2) */}
                <path
                  d="M220 406 C214 358 228 296 220 242 C215 206 222 170 220 124"
                  fill="none"
                  stroke="url(#dqrTrunkGrad)"
                  strokeWidth={4 + trunkP * 10}
                  strokeLinecap="round"
                  pathLength={1}
                  strokeDasharray="1"
                  strokeDashoffset={1 - trunkP}
                />
                {/* Inner sap light line running up trunk */}
                <path
                  d="M220 406 C214 358 228 296 220 242 C215 206 222 170 220 124"
                  fill="none"
                  stroke="#00E9A3"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  opacity={0.75}
                  pathLength={1}
                  strokeDasharray="1"
                  strokeDashoffset={1 - trunkP}
                />

                {/* Expressive Organic Branches (Stage 3) */}
                {BRANCHES.map((b) => {
                  const bp = easeOutCubic(segmentProgress(growth, b.start, b.end));
                  const labelP = easeOutCubic(segmentProgress(growth, b.end - 0.08, b.end + 0.06));
                  return (
                    <g key={b.id}>
                      <path
                        d={b.d}
                        fill="none"
                        stroke="#00A876"
                        strokeWidth={b.w}
                        strokeLinecap="round"
                        pathLength={1}
                        strokeDasharray="1"
                        strokeDashoffset={1 - bp}
                      />
                      <path
                        d={b.d}
                        fill="none"
                        stroke="#00E9A3"
                        strokeWidth={1.1}
                        strokeLinecap="round"
                        opacity={0.65}
                        pathLength={1}
                        strokeDasharray="1"
                        strokeDashoffset={1 - bp}
                      />
                      {labelP > 0.05 && (
                        <g opacity={labelP}>
                          <rect
                            x={b.align === 'start' ? b.lx - 42 : b.lx - 38}
                            y={b.ly - 18}
                            width={80}
                            height={18}
                            rx={9}
                            fill="rgba(5,18,12,0.88)"
                            stroke="rgba(0,233,163,0.45)"
                            strokeWidth="0.9"
                          />
                          <text
                            x={b.align === 'start' ? b.lx - 2 : b.lx + 2}
                            y={b.ly - 6}
                            textAnchor="middle"
                            fill="#E4F1EB"
                            fontSize="9"
                            fontFamily="ui-monospace, SFMono-Regular, monospace"
                          >
                            {b.label}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}

                {/* Layered Adult Canopy Leaves (Stage 4) */}
                {LEAVES.map((leaf, idx) => {
                  const lp = easeOutCubic(segmentProgress(growth, leaf.start, leaf.start + 0.14));
                  if (lp <= 0.01) return null;
                  return (
                    <ellipse
                      key={idx}
                      cx={leaf.cx}
                      cy={leaf.cy}
                      rx={leaf.rx * lp}
                      ry={leaf.ry * lp}
                      transform={`rotate(${leaf.rot} ${leaf.cx} ${leaf.cy})`}
                      fill={leaf.fill}
                      opacity={0.82 * lp}
                    />
                  );
                })}

                {/* Sprouting Glowing Fruits (Stage 5) */}
                {FRUITS.map((fruit) => {
                  const fp = easeOutCubic(segmentProgress(growth, fruit.start, fruit.start + 0.08));
                  if (fp <= 0.01) return null;
                  // Subtle overshoot pop feel
                  const scale = fp < 0.7 ? fp * 1.15 : 0.8 + (1 - fp) * 0.6 + 0.2 * fp;
                  return (
                    <g
                      key={fruit.id}
                      transform={`translate(${fruit.cx}, ${fruit.cy}) scale(${scale})`}
                    >
                      <circle r={fruit.r * 2.1} fill={fruit.glow} opacity="0.28" />
                      <circle r={fruit.r} fill={fruit.color} />
                      <circle
                        cx={-fruit.r * 0.3}
                        cy={-fruit.r * 0.32}
                        r={fruit.r * 0.28}
                        fill="#FFFFFF"
                        opacity="0.72"
                      />
                    </g>
                  );
                })}

                {/* Permanent origin root badge */}
                <g transform="translate(220, 406)">
                  <rect
                    x="-40"
                    y="-12"
                    width="80"
                    height="22"
                    rx="11"
                    fill="#FFFFFF"
                    stroke="rgba(0,122,82,0.35)"
                    strokeWidth="1"
                  />
                  <circle cx="-24" cy="-1" r="3.5" fill="#00E9A3" />
                  <text
                    x="5"
                    y="2.5"
                    textAnchor="middle"
                    fill="#05120C"
                    fontSize="9.5"
                    fontWeight="700"
                    fontFamily="ui-monospace, SFMono-Regular, monospace"
                  >
                    /id/seed
                  </text>
                </g>
              </svg>
            </div>
          </FluidReveal>

          {/* RIGHT: Live Growth Console Card (Neon screenshot 1 right panel) */}
          <FluidReveal preset="slideLeft" delayMs={150} className="lg:col-span-3 order-3">
            <div className="rounded-2xl border border-[#11140F]/12 dark:border-white/[0.1] bg-white dark:bg-[#070B09] p-4 sm:p-5 space-y-4 shadow-sm dark:shadow-[0_20px_50px_rgba(0,0,0,0.65)]">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#11140F]/8 dark:border-white/[0.08]">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#11140F] dark:text-white">
                  <span className="w-2 h-2 rounded-full bg-[#00E9A3] animate-pulse" />
                  Ecosystem Growth
                </span>
                <span className="font-mono text-[10.5px] font-semibold text-[#007A52] dark:text-[#00E9A3] tabular-nums">
                  {stageInfo.pct}%
                </span>
              </div>

              <div className="space-y-2">
                <div className="rounded-xl bg-[#F3F6F4] dark:bg-white/[0.04] border border-[#11140F]/8 dark:border-white/[0.06] px-3 py-2.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#11140F]/45 dark:text-white/40">
                    Current Stage
                  </div>
                  <div className="mt-0.5 text-[14px] font-semibold text-[#11140F] dark:text-white">
                    {stageInfo.label}
                  </div>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-[#11140F]/60 dark:text-white/55">
                    {stageInfo.message}
                  </p>
                </div>

                {/* Growth progress bar */}
                <div className="h-1.5 w-full rounded-full bg-[#11140F]/10 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#007A52] via-[#34D59A] to-[#00E9A3] transition-all duration-150"
                    style={{ width: `${stageInfo.pct}%` }}
                  />
                </div>
              </div>

              <ul className="space-y-1.5 text-[12px]">
                {[
                  'Root permanent /id/ link',
                  'Branch into 6 live tools',
                  'Sprout full canopy telemetry',
                  'Harvest scans, leads & orders',
                ].map((label, idx) => {
                  const done = stageInfo.checks[idx];
                  return (
                    <li
                      key={label}
                      className={`flex items-center gap-2 transition-colors ${
                        done
                          ? 'text-[#11140F] dark:text-[#E4F1EB]'
                          : 'text-[#11140F]/40 dark:text-white/35'
                      }`}
                    >
                      <CheckCircle2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          done ? 'text-[#007A52] dark:text-[#00E9A3]' : 'opacity-40'
                        }`}
                      />
                      <span>{label}</span>
                    </li>
                  );
                })}
              </ul>

              <div className="pt-2 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => triggerGrowthTo(1, 0)}
                  className="h-9 w-full rounded-lg border border-[#11140F]/12 dark:border-white/12 bg-[#F3F6F4] dark:bg-white/[0.05] hover:bg-[#EAEFE9] dark:hover:bg-white/[0.09] text-[#11140F] dark:text-white text-[12px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Replay seed → fruit</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  className="group h-9 w-full rounded-lg bg-[#00E9A3] hover:bg-[#34D59A] text-[#05120C] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 shadow-[0_1px_0_rgba(255,255,255,0.45)_inset,0_10px_24px_-10px_rgba(0,233,163,0.65)] transition-all cursor-pointer"
                >
                  <span>Plant your first link</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>
              </div>
            </div>
          </FluidReveal>
        </div>

        {/* BOTTOM STAGGERED 5-COLUMN VIDEO REEL STRIP (Neon screenshot 2 inspired) */}
        <div className="pt-6 border-t border-[#11140F]/8 dark:border-white/[0.06]">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 lg:gap-5 items-start">
            {DEMO_REELS.map((reel) => (
              <DemoVideoCard key={reel.id} reel={reel} />
            ))}
          </div>

          <FluidReveal preset="fade" delayMs={180} className="mt-10 flex justify-center">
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
