'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  collapse,
  createMotionScope,
  enter,
  expand,
  prefersReducedMotion,
  scrollReveal,
  spring,
  staggerIn,
  type MotionPreset,
} from '@/lib/motion';

function isAnimePreset(preset: MotionPreset): boolean {
  return (
    preset === 'animeDashLeft' ||
    preset === 'animeDashRight' ||
    preset === 'animeArcBottom' ||
    preset === 'animeFlipSnap' ||
    preset === 'animeZoomImpact'
  );
}

/**
 * Brief manga/anime streaming speed-lines + curved energy slash rendered only
 * while an `anime*` entrance plays, fading to 0 once settled so cards stay clean.
 */
function AnimeSpeedLines({ preset, active }: { preset: MotionPreset; active: boolean }) {
  if (!active) return null;

  const isFromRight = preset === 'animeDashRight' || preset === 'animeFlipSnap';
  const isZoom = preset === 'animeZoomImpact';
  const isArc = preset === 'animeArcBottom';

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 180"
      fill="none"
      className="pointer-events-none absolute -inset-6 w-[calc(100%+3rem)] h-[calc(100%+3rem)] z-20 overflow-visible animate-[animeStreak_880ms_cubic-bezier(0.16,1,0.3,1)_forwards]"
      style={isFromRight ? { transform: 'scaleX(-1)' } : undefined}
    >
      {isZoom ? (
        <>
          <line x1="120" y1="90" x2="12" y2="10" stroke="#00E9A3" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
          <line x1="120" y1="90" x2="228" y2="14" stroke="#00E9A3" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
          <line x1="120" y1="90" x2="8" y2="146" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.35" />
          <line x1="120" y1="90" x2="232" y2="162" stroke="#00E9A3" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
          <circle cx="120" cy="90" r="68" stroke="#00E9A3" strokeWidth="1.2" strokeDasharray="18 24" opacity="0.45" />
        </>
      ) : isArc ? (
        <>
          <path d="M 10 175 Q 72 82 224 22" stroke="#00E9A3" strokeWidth="2.4" strokeLinecap="round" opacity="0.78" />
          <path d="M 30 182 Q 92 98 232 48" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.3" />
          <path d="M -2 152 Q 48 64 196 10" stroke="#00E9A3" strokeWidth="1.3" strokeLinecap="round" opacity="0.48" />
        </>
      ) : (
        <>
          <line x1="-18" y1="168" x2="118" y2="86" stroke="#00E9A3" strokeWidth="2.6" strokeLinecap="round" opacity="0.8" />
          <line x1="-8" y1="142" x2="152" y2="52" stroke="#00E9A3" strokeWidth="1.5" strokeLinecap="round" opacity="0.55" />
          <line x1="8" y1="176" x2="176" y2="96" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.3" />
          <path d="M -12 126 Q 58 76 168 38" stroke="#00E9A3" strokeWidth="1.2" strokeLinecap="round" opacity="0.45" />
        </>
      )}
    </svg>
  );
}

/**
 * Viewport scroll-reveal wrapper powered by `@/lib/motion` (anime.js v5).
 * Safely stays visible on SSR, reduced-motion, or slow JS — only animates when intersecting.
 */
export function FluidReveal({
  children,
  preset = 'slideUp',
  threshold = 0.16,
  delayMs = 0,
  rootMargin = '0px 0px -16% 0px',
  className = '',
}: {
  children: React.ReactNode;
  preset?: MotionPreset;
  threshold?: number;
  delayMs?: number;
  rootMargin?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [burstActive, setBurstActive] = useState(false);
  const anime = isAnimePreset(preset);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      el.style.opacity = '1';
      el.style.transform = '';
      el.style.filter = '';
      el.style.clipPath = '';
      return;
    }

    let burstTimer: number | null = null;
    const triggerBurst = () => {
      if (!anime) return;
      setBurstActive(true);
      burstTimer = window.setTimeout(() => setBurstActive(false), 920 + delayMs);
    };

    const rect = el.getBoundingClientRect();
    // Only animate immediately on mount when the element is genuinely well inside the viewport,
    // never when it barely grazes the bottom edge (which made animations finish before scrolling onto them).
    const alreadyInView =
      rect.top < window.innerHeight * 0.78 && rect.bottom > window.innerHeight * 0.1;
    if (alreadyInView) {
      triggerBurst();
      const handle = enter(el, preset, delayMs);
      handle.finished.then(() => {
        el.style.transform = '';
        el.style.filter = '';
        el.style.clipPath = '';
      });
      return () => {
        handle.cancel();
        if (burstTimer) window.clearTimeout(burstTimer);
      };
    }

    el.style.opacity = '0';
    if (!anime || typeof IntersectionObserver === 'undefined') {
      return scrollReveal(el, preset, threshold, delayMs, rootMargin);
    }

    let cleanupReveal: (() => void) | null = null;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            triggerBurst();
            const handle = enter(el, preset, delayMs);
            cleanupReveal = () => handle.cancel();
            obs.disconnect();
            break;
          }
        }
      },
      { threshold, rootMargin }
    );
    obs.observe(el);

    return () => {
      obs.disconnect();
      cleanupReveal?.();
      if (burstTimer) window.clearTimeout(burstTimer);
    };
  }, [preset, threshold, delayMs, rootMargin, anime]);

  return (
    <div ref={ref} className={`${anime ? 'relative ' : ''}${className}`}>
      {anime && <AnimeSpeedLines preset={preset} active={burstActive} />}
      {children}
    </div>
  );
}

/**
 * Mount-time staggered entrance for above-the-fold sections (Hero, Home Launchpad).
 * Targets direct children marked with `[data-fluid-item]`.
 */
export function FluidStaggerGroup({
  children,
  stepMs = 55,
  className = '',
}: {
  children: React.ReactNode;
  stepMs?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>('[data-fluid-item]'));
    if (!items.length) return;
    const scope = createMotionScope();
    scope.track(staggerIn(items, stepMs));
    return () => scope.revert();
  }, [stepMs]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/**
 * Fluid height-agnostic accordion powered by `grid-template-rows: 0fr <-> 1fr`
 * using `expand()` / `collapse()` from `@/lib/motion`.
 */
export function FluidExpand({
  open,
  children,
  className = '',
}: {
  open: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open) expand(el);
    else collapse(el);
    // Keep collapsed controls out of keyboard tab order without snapping the height animation
    (el as HTMLElement & { inert: boolean }).inert = !open;
  }, [open]);

  return (
    <div
      ref={ref}
      style={{
        display: 'grid',
        gridTemplateRows: open ? '1fr' : '0fr',
      }}
      aria-hidden={!open}
      className={className}
    >
      <div className="overflow-hidden min-h-0">{children}</div>
    </div>
  );
}

/**
 * Subtle spring pop on mount for newly revealed feedback cards or banners.
 */
export function FluidSpringPop({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const handle = spring(el, { scale: [0.97, 1], translateY: [6, 0], opacity: [0, 1] });
    return () => handle.cancel();
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
