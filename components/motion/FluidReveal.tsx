'use client';

import React, { useEffect, useRef } from 'react';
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

/**
 * Viewport scroll-reveal wrapper powered by `@/lib/motion` (anime.js v5).
 * Safely stays visible on SSR, reduced-motion, or slow JS — only animates when intersecting.
 */
export function FluidReveal({
  children,
  preset = 'slideUp',
  threshold = 0.03,
  delayMs = 0,
  className = '',
}: {
  children: React.ReactNode;
  preset?: MotionPreset;
  threshold?: number;
  delayMs?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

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

    const rect = el.getBoundingClientRect();
    const alreadyInView = rect.top < window.innerHeight * 0.96 && rect.bottom > 0;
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
    return scrollReveal(el, preset, threshold, delayMs);
  }, [preset, threshold, delayMs]);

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
