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

function getAnimeCssClass(preset: MotionPreset): string {
  switch (preset) {
    case 'animeDashLeft':
      return 'dqr-anime-dash-left';
    case 'animeDashRight':
      return 'dqr-anime-dash-right';
    case 'animeArcBottom':
      return 'dqr-anime-arc-bottom';
    case 'animeFlipSnap':
      return 'dqr-anime-flip-snap';
    case 'animeZoomImpact':
      return 'dqr-anime-zoom-impact';
    default:
      return '';
  }
}

/**
 * Brief manga/anime streaming speed-lines + curved energy slash rendered only
 * while an `anime*` entrance plays, fading to 0 once settled so cards stay clean.
 */
function AnimeSpeedLines({
  preset,
  active,
  delayMs = 0,
}: {
  preset: MotionPreset;
  active: boolean;
  delayMs?: number;
}) {
  if (!active) return null;

  const isFromRight = preset === 'animeDashRight' || preset === 'animeFlipSnap';
  const isZoom = preset === 'animeZoomImpact';
  const isArc = preset === 'animeArcBottom';

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 180"
      fill="none"
      className="dqr-anime-streak pointer-events-none absolute -inset-8 w-[calc(100%+4rem)] h-[calc(100%+4rem)] z-20 overflow-visible"
      style={{
        animationDelay: `${delayMs}ms`,
        transform: isFromRight ? 'scaleX(-1)' : undefined,
      }}
    >
      {isZoom ? (
        <>
          <line x1="120" y1="90" x2="6" y2="6" stroke="#00E9A3" strokeWidth="3" strokeLinecap="round" opacity="0.9" />
          <line x1="120" y1="90" x2="234" y2="10" stroke="#00E9A3" strokeWidth="2.2" strokeLinecap="round" opacity="0.78" />
          <line x1="120" y1="90" x2="4" y2="152" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.48" />
          <line x1="120" y1="90" x2="236" y2="168" stroke="#00E9A3" strokeWidth="2.6" strokeLinecap="round" opacity="0.82" />
          <circle cx="120" cy="90" r="72" stroke="#00E9A3" strokeWidth="1.6" strokeDasharray="22 20" opacity="0.65" />
        </>
      ) : isArc ? (
        <>
          <path d="M 4 178 Q 68 78 232 16" stroke="#00E9A3" strokeWidth="3.2" strokeLinecap="round" opacity="0.92" />
          <path d="M 28 186 Q 94 98 238 44" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.42" />
          <path d="M -8 152 Q 44 58 198 6" stroke="#00E9A3" strokeWidth="1.9" strokeLinecap="round" opacity="0.68" />
        </>
      ) : (
        <>
          <line x1="-22" y1="172" x2="128" y2="82" stroke="#00E9A3" strokeWidth="3.4" strokeLinecap="round" opacity="0.92" />
          <line x1="-10" y1="142" x2="164" y2="48" stroke="#00E9A3" strokeWidth="2.2" strokeLinecap="round" opacity="0.72" />
          <line x1="6" y1="180" x2="188" y2="94" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity="0.4" />
          <path d="M -14 124 Q 58 72 178 32" stroke="#00E9A3" strokeWidth="1.8" strokeLinecap="round" opacity="0.62" />
        </>
      )}
    </svg>
  );
}

/**
 * Viewport scroll-reveal wrapper powered by `@/lib/motion` (anime.js v5) for standard
 * reveals, and synchronous 60fps CSS keyframes for `anime*` presets (zero chunk-load delay).
 */
export function FluidReveal({
  children,
  preset = 'slideUp',
  threshold = 0.16,
  delayMs = 0,
  rootMargin = '0px 0px -12% 0px',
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
  const anime = isAnimePreset(preset);
  const [animePhase, setAnimePhase] = useState<'idle' | 'playing' | 'done'>('idle');

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      el.style.opacity = '1';
      el.style.transform = '';
      el.style.filter = '';
      el.style.clipPath = '';
      if (anime) setAnimePhase('done');
      return;
    }

    if (anime) {
      let finishTimer: number | null = null;
      const startAnime = () => {
        setAnimePhase('playing');
        finishTimer = window.setTimeout(() => setAnimePhase('done'), 1020 + delayMs);
      };

      const rect = el.getBoundingClientRect();
      const alreadyInView =
        rect.top < window.innerHeight * 0.84 && rect.bottom > window.innerHeight * 0.08;
      if (alreadyInView || typeof IntersectionObserver === 'undefined') {
        startAnime();
        return () => {
          if (finishTimer) window.clearTimeout(finishTimer);
        };
      }

      const obs = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              startAnime();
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
        if (finishTimer) window.clearTimeout(finishTimer);
      };
    }

    const rect = el.getBoundingClientRect();
    const alreadyInView =
      rect.top < window.innerHeight * 0.8 && rect.bottom > window.innerHeight * 0.08;
    if (alreadyInView) {
      const handle = enter(el, preset, delayMs);
      handle.finished.then(() => {
        el.style.transform = '';
        el.style.filter = '';
        el.style.clipPath = '';
      });
      return () => handle.cancel();
    }

    el.style.opacity = '0';
    return scrollReveal(el, preset, threshold, delayMs, rootMargin);
  }, [preset, threshold, delayMs, rootMargin, anime]);

  if (anime) {
    const cls = animePhase === 'playing' ? getAnimeCssClass(preset) : '';
    return (
      <div
        ref={ref}
        className={`relative ${cls} ${className}`}
        style={
          animePhase === 'idle'
            ? { opacity: 0 }
            : animePhase === 'playing'
            ? { animationDelay: `${delayMs}ms` }
            : undefined
        }
      >
        <AnimeSpeedLines preset={preset} active={animePhase === 'playing'} delayMs={delayMs} />
        {children}
      </div>
    );
  }

  return (
    <div ref={ref} className={className}>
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
