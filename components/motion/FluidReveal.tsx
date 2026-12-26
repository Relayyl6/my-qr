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

function getCssRevealClass(preset: MotionPreset): string {
  switch (preset) {
    case 'ghostTrail':
      return 'dqr-reveal-ghost-lead';
    case 'blurRise':
      return 'dqr-reveal-blur-rise';
    case 'curtainReveal':
      return 'dqr-reveal-curtain';
    case 'glideLeft':
      return 'dqr-reveal-glide-left';
    case 'glideRight':
      return 'dqr-reveal-glide-right';
    case 'springBloom':
      return 'dqr-reveal-spring-bloom';
    default:
      return '';
  }
}

/**
 * Translucent echo-card wake layers rendered briefly behind a `ghostTrail` reveal,
 * trailing smoothly behind the card as it glides into view and dissolving cleanly on arrival.
 */
function GhostTrailWake({ active, delayMs = 0 }: { active: boolean; delayMs?: number }) {
  if (!active) return null;

  return (
    <>
      <div
        aria-hidden="true"
        className="dqr-ghost-wake-1 pointer-events-none absolute inset-0 rounded-2xl border border-[#007A52]/22 dark:border-[#00E9A3]/24 bg-white/45 dark:bg-[#0D1310]/45 backdrop-blur-[2px] z-0"
        style={{ animationDelay: `${delayMs}ms` }}
      />
      <div
        aria-hidden="true"
        className="dqr-ghost-wake-2 pointer-events-none absolute inset-0 rounded-2xl border border-[#007A52]/28 dark:border-[#00E9A3]/30 bg-white/55 dark:bg-[#0D1310]/55 backdrop-blur-[1px] z-0"
        style={{ animationDelay: `${delayMs + 45}ms` }}
      />
      <div
        aria-hidden="true"
        className="dqr-ghost-wake-3 pointer-events-none absolute inset-0 rounded-2xl border border-[#007A52]/32 dark:border-[#00E9A3]/36 bg-white/65 dark:bg-[#0D1310]/65 z-0"
        style={{ animationDelay: `${delayMs + 90}ms` }}
      />
    </>
  );
}

/**
 * Viewport scroll-reveal wrapper powered by synchronous 60fps CSS keyframes for bespoke
 * showcase presets (`ghostTrail`, `blurRise`, `curtainReveal`, `glideLeft`, `glideRight`,
 * `springBloom`) and `@/lib/motion` for classic presets.
 */
export function FluidReveal({
  children,
  preset = 'slideUp',
  threshold = 0.16,
  delayMs = 0,
  rootMargin = '0px 0px -12% 0px',
  className = '',
  innerClassName = '',
}: {
  children: React.ReactNode;
  preset?: MotionPreset;
  threshold?: number;
  delayMs?: number;
  rootMargin?: string;
  className?: string;
  innerClassName?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const cssClass = getCssRevealClass(preset);
  const isCssPreset = cssClass.length > 0;
  const isGhostTrail = preset === 'ghostTrail';
  const [phase, setPhase] = useState<'idle' | 'playing' | 'done'>('idle');

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      el.style.opacity = '1';
      el.style.transform = '';
      el.style.filter = '';
      el.style.clipPath = '';
      if (isCssPreset) setPhase('done');
      return;
    }

    if (isCssPreset) {
      let finishTimer: number | null = null;
      const play = () => {
        setPhase('playing');
        finishTimer = window.setTimeout(() => setPhase('done'), 960 + delayMs);
      };

      const rect = el.getBoundingClientRect();
      const alreadyInView =
        rect.top < window.innerHeight * 0.84 && rect.bottom > window.innerHeight * 0.08;
      if (alreadyInView || typeof IntersectionObserver === 'undefined') {
        play();
        return () => {
          if (finishTimer) window.clearTimeout(finishTimer);
        };
      }

      const obs = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              play();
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
  }, [preset, threshold, delayMs, rootMargin, isCssPreset]);

  if (isCssPreset) {
    return (
      <div ref={ref} className={`relative ${className}`}>
        {isGhostTrail && <GhostTrailWake active={phase === 'playing'} delayMs={delayMs} />}
        <div
          className={`relative z-10 ${innerClassName} ${phase === 'playing' ? cssClass : ''}`}
          style={
            phase === 'idle'
              ? { opacity: 0 }
              : phase === 'playing'
              ? { animationDelay: `${delayMs}ms` }
              : undefined
          }
        >
          {children}
        </div>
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
