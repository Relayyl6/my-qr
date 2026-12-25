/**
 * Single motion module wrapping anime.js v5 (Workstream AB).
 * - Components never import animejs directly.
 * - All durations/easings read from CSS tokens and honour `prefers-reduced-motion`.
 * - WeakMap auto-cancels conflicting in-flight animations on the same element.
 * - expand()/collapse() animate `grid-template-rows: 0fr <-> 1fr` (never pixel height hacks).
 */

export type MotionPreset =
  | 'fade'
  | 'dialog'
  | 'sheet'
  | 'slideUp'
  | 'slideDown'
  | 'slideLeft'
  | 'slideRight'
  | 'scaleIn'
  | 'blurIn'
  | 'clipUp'
  | 'tiltIn'
  | 'pop'
  | 'animeDashLeft'
  | 'animeDashRight'
  | 'animeArcBottom'
  | 'animeFlipSnap'
  | 'animeZoomImpact';

export interface MotionHandle {
  cancel: () => void;
  finished: Promise<void>;
}

const NOOP_HANDLE: MotionHandle = {
  cancel: () => {},
  finished: Promise.resolve(),
};

const activeAnimations = new WeakMap<Element, MotionHandle>();

function registerActive(el: Element, handle: MotionHandle): MotionHandle {
  const previous = activeAnimations.get(el);
  if (previous) {
    previous.cancel();
  }
  activeAnimations.set(el, handle);
  handle.finished.finally(() => {
    if (activeAnimations.get(el) === handle) {
      activeAnimations.delete(el);
    }
  });
  return handle;
}

export function cancelElementMotion(el: Element | null): void {
  if (!el) return;
  const existing = activeAnimations.get(el);
  if (existing) {
    existing.cancel();
    activeAnimations.delete(el);
  }
}

let userReducedMotionOverride: boolean | null = null;

export function setReducedMotionPreference(reduced: boolean | null): void {
  userReducedMotionOverride = reduced;
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.reducedMotion =
      reduced === null ? 'system' : reduced ? 'true' : 'false';
  }
}

export function prefersReducedMotion(): boolean {
  if (userReducedMotionOverride !== null) return userReducedMotionOverride;
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function readMotionTokens(): { fast: number; base: number; slow: number; ease: string } {
  const fast = readDurationTokenMs('--motion-fast', 150);
  const base = readDurationTokenMs('--motion-base', 220);
  const slow = readDurationTokenMs('--motion-slow', 320);
  const ease =
    typeof window !== 'undefined' && typeof document !== 'undefined'
      ? getComputedStyle(document.documentElement).getPropertyValue('--ease-standard').trim() ||
        'cubic-bezier(0.22, 1, 0.36, 1)'
      : 'cubic-bezier(0.22, 1, 0.36, 1)';
  return { fast, base, slow, ease };
}

function readDurationTokenMs(
  tokenName: '--motion-fast' | '--motion-base' | '--motion-slow',
  fallback: number
): number {
  if (typeof window === 'undefined' || typeof document === 'undefined') return fallback;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(tokenName).trim();
  if (!raw) return fallback;
  if (raw.endsWith('ms')) return Number.parseFloat(raw) || fallback;
  if (raw.endsWith('s')) return (Number.parseFloat(raw) || fallback / 1000) * 1000;
  return Number.parseFloat(raw) || fallback;
}

async function loadAnime() {
  return import('animejs');
}

function applyInstantStyles(el: HTMLElement | SVGElement, styles: Partial<CSSStyleDeclaration>): void {
  if (!el || !('style' in el)) return;
  for (const [k, v] of Object.entries(styles)) {
    if (v !== undefined) {
      (el.style as unknown as Record<string, string>)[k] = String(v);
    }
  }
}

export function enter(
  el: HTMLElement | null,
  preset: MotionPreset = 'fade',
  delayMs = 0
): MotionHandle {
  if (!el) return NOOP_HANDLE;
  if (prefersReducedMotion()) {
    cancelElementMotion(el);
    applyInstantStyles(el, { opacity: '1', transform: 'none', filter: 'none', clipPath: 'none' });
    return NOOP_HANDLE;
  }

  let cancelled = false;
  let animInstance: { cancel?: () => void } | null = null;
  const duration = readDurationTokenMs(
    preset === 'dialog' || preset === 'blurIn' || preset === 'clipUp' || preset === 'tiltIn'
      ? '--motion-slow'
      : '--motion-base',
    380
  );

  const fromMap: Record<MotionPreset, Record<string, unknown>> = {
    fade: { opacity: [0, 1] },
    dialog: { opacity: [0, 1], translateY: [14, 0], scale: [0.97, 1] },
    sheet: { opacity: [0, 1], translateY: [32, 0] },
    slideUp: { opacity: [0, 1], translateY: [24, 0] },
    slideDown: { opacity: [0, 1], translateY: [-20, 0] },
    slideLeft: { opacity: [0, 1], translateX: [30, 0] },
    slideRight: { opacity: [0, 1], translateX: [-30, 0] },
    scaleIn: { opacity: [0, 1], scale: [0.92, 1] },
    blurIn: { opacity: [0, 1], filter: ['blur(10px)', 'blur(0px)'], translateY: [10, 0] },
    clipUp: { opacity: [0, 1], clipPath: ['inset(14% 0% 0% 0% round 16px)', 'inset(0% 0% 0% 0% round 16px)'], translateY: [14, 0] },
    tiltIn: { opacity: [0, 1], rotate: [-1.4, 0], translateY: [18, 0], scale: [0.98, 1] },
    pop: { opacity: [0, 1], scale: [0.92, 1] },
    animeDashLeft: {
      opacity: [0, 1],
      translateX: [-120, 0],
      translateY: [60, 0],
      skewX: [-16, 0],
      rotate: [-7, 0],
      scale: [0.82, 1],
    },
    animeDashRight: {
      opacity: [0, 1],
      translateX: [120, 0],
      translateY: [-48, 0],
      skewX: [16, 0],
      rotate: [7, 0],
      scale: [0.84, 1],
    },
    animeArcBottom: {
      opacity: [0, 1],
      translateX: [-48, 0],
      translateY: [96, 0],
      skewY: [-6, 0],
      rotate: [9, 0],
      scale: [0.86, 1],
    },
    animeFlipSnap: {
      opacity: [0, 1],
      translateX: [44, 0],
      translateY: [36, 0],
      rotate: [4, 0],
      skewX: [-8, 0],
      scale: [0.84, 1],
    },
    animeZoomImpact: {
      opacity: [0, 1],
      translateX: [-28, 0],
      translateY: [-32, 0],
      rotate: [-5, 0],
      scale: [1.22, 1],
    },
  };

  const isAnime = preset.startsWith('anime');
  const ease = isAnime ? 'outExpo' : preset === 'pop' ? 'outBack' : 'outExpo';
  const targetDuration = isAnime ? 860 : Math.max(duration, preset === 'fade' ? 460 : 540);

  const finished = loadAnime()
    .then((mod) => {
      if (cancelled) return;
      const inst = mod.animate(el, {
        ...fromMap[preset],
        duration: targetDuration,
        delay: delayMs,
        ease,
        loop: false,
      });
      animInstance = inst;
      return inst.then?.(() => {
        if (!cancelled) {
          applyInstantStyles(el, { opacity: '1', transform: '', filter: '', clipPath: '' });
        }
      });
    })
    .catch(() => {
      applyInstantStyles(el, { opacity: '1', transform: 'none', filter: 'none', clipPath: 'none' });
    });

  return registerActive(el, {
    cancel: () => {
      cancelled = true;
      animInstance?.cancel?.();
    },
    finished,
  });
}

export function exit(el: HTMLElement | null, preset: MotionPreset = 'fade'): MotionHandle {
  if (!el) return NOOP_HANDLE;
  if (prefersReducedMotion()) {
    cancelElementMotion(el);
    applyInstantStyles(el, { opacity: '0' });
    return NOOP_HANDLE;
  }

  let cancelled = false;
  let animInstance: { cancel?: () => void } | null = null;
  const duration = readDurationTokenMs('--motion-fast', 150);

  const toMap: Record<MotionPreset, Record<string, unknown>> = {
    fade: { opacity: [1, 0] },
    dialog: { opacity: [1, 0], translateY: [0, 8], scale: [1, 0.98] },
    sheet: { opacity: [1, 0], translateY: [0, 24] },
    slideUp: { opacity: [1, 0], translateY: [0, 10] },
    slideDown: { opacity: [1, 0], translateY: [0, -10] },
    slideLeft: { opacity: [1, 0], translateX: [0, -16] },
    slideRight: { opacity: [1, 0], translateX: [0, 16] },
    scaleIn: { opacity: [1, 0], scale: [1, 0.95] },
    blurIn: { opacity: [1, 0], filter: ['blur(0px)', 'blur(6px)'] },
    clipUp: { opacity: [1, 0], translateY: [0, 10] },
    tiltIn: { opacity: [1, 0], scale: [1, 0.97] },
    pop: { opacity: [1, 0], scale: [1, 0.95] },
    animeDashLeft: { opacity: [1, 0], translateX: [0, -32], skewX: [0, -8] },
    animeDashRight: { opacity: [1, 0], translateX: [0, 32], skewX: [0, 8] },
    animeArcBottom: { opacity: [1, 0], translateY: [0, 28], rotate: [0, 5] },
    animeFlipSnap: { opacity: [1, 0], scale: [1, 0.92], skewX: [0, 6] },
    animeZoomImpact: { opacity: [1, 0], scale: [1, 1.08] },
  };

  const finished = loadAnime()
    .then((mod) => {
      if (cancelled) return;
      const inst = mod.animate(el, {
        ...toMap[preset],
        duration,
        ease: 'inCubic',
        loop: false,
      });
      animInstance = inst;
      return inst.then?.(() => undefined);
    })
    .catch(() => {
      applyInstantStyles(el, { opacity: '0' });
    });

  return registerActive(el, {
    cancel: () => {
      cancelled = true;
      animInstance?.cancel?.();
    },
    finished,
  });
}

export function countUp(
  el: HTMLElement | null,
  from: number,
  to: number,
  format: (value: number) => string = (n) => Math.round(n).toLocaleString()
): MotionHandle {
  if (!el) return NOOP_HANDLE;
  if (prefersReducedMotion() || from === to) {
    cancelElementMotion(el);
    el.textContent = format(to);
    return NOOP_HANDLE;
  }

  let cancelled = false;
  let animInstance: { cancel?: () => void } | null = null;
  const state = { val: from };
  const duration = readDurationTokenMs('--motion-slow', 420);

  const finished = loadAnime()
    .then((mod) => {
      if (cancelled) return;
      const inst = mod.animate(state, {
        val: to,
        duration,
        ease: 'outExpo',
        loop: false,
        onUpdate: () => {
          if (!cancelled) el.textContent = format(state.val);
        },
        onComplete: () => {
          if (!cancelled) el.textContent = format(to);
        },
      });
      animInstance = inst;
      return inst.then?.(() => undefined);
    })
    .catch(() => {
      el.textContent = format(to);
    });

  return registerActive(el, {
    cancel: () => {
      cancelled = true;
      animInstance?.cancel?.();
    },
    finished,
  });
}

export function staggerIn(els: HTMLElement[], stepMs = 28): MotionHandle {
  if (!els.length) return NOOP_HANDLE;
  if (prefersReducedMotion()) {
    for (const el of els) applyInstantStyles(el, { opacity: '1', transform: 'none' });
    return NOOP_HANDLE;
  }

  let cancelled = false;
  let animInstance: { cancel?: () => void } | null = null;
  const duration = readDurationTokenMs('--motion-base', 220);

  const finished = loadAnime()
    .then((mod) => {
      if (cancelled) return;
      const inst = mod.animate(els, {
        opacity: [0, 1],
        translateY: [8, 0],
        delay: mod.stagger(stepMs),
        duration,
        ease: 'outCubic',
        loop: false,
      });
      animInstance = inst;
      return inst.then?.(() => undefined);
    })
    .catch(() => {
      for (const el of els) applyInstantStyles(el, { opacity: '1', transform: 'none' });
    });

  return {
    cancel: () => {
      cancelled = true;
      animInstance?.cancel?.();
    },
    finished,
  };
}

export function drawPath(svgPath: SVGGeometryElement | null): MotionHandle {
  if (!svgPath) return NOOP_HANDLE;
  const length = typeof svgPath.getTotalLength === 'function' ? svgPath.getTotalLength() : 0;
  if (prefersReducedMotion() || length <= 0) {
    cancelElementMotion(svgPath);
    svgPath.style.strokeDasharray = 'none';
    svgPath.style.strokeDashoffset = '0';
    return NOOP_HANDLE;
  }

  svgPath.style.strokeDasharray = String(length);
  svgPath.style.strokeDashoffset = String(length);

  let cancelled = false;
  let animInstance: { cancel?: () => void } | null = null;
  const duration = readDurationTokenMs('--motion-slow', 450);

  const finished = loadAnime()
    .then((mod) => {
      if (cancelled) return;
      const inst = mod.animate(svgPath, {
        strokeDashoffset: [length, 0],
        duration,
        ease: 'outCubic',
        loop: false,
      });
      animInstance = inst;
      return inst.then?.(() => undefined);
    })
    .catch(() => {
      svgPath.style.strokeDashoffset = '0';
    });

  return registerActive(svgPath, {
    cancel: () => {
      cancelled = true;
      animInstance?.cancel?.();
    },
    finished,
  });
}

export function collapse(el: HTMLElement | null): MotionHandle {
  if (!el) return NOOP_HANDLE;
  cancelElementMotion(el);
  const { base, ease } = readMotionTokens();
  el.style.display = 'grid';
  el.style.transition = prefersReducedMotion()
    ? 'none'
    : `grid-template-rows ${base}ms ${ease}`;
  el.style.gridTemplateRows = '0fr';
  el.setAttribute('aria-hidden', 'true');
  return NOOP_HANDLE;
}

export function expand(el: HTMLElement | null): MotionHandle {
  if (!el) return NOOP_HANDLE;
  cancelElementMotion(el);
  const { base, ease } = readMotionTokens();
  el.style.display = 'grid';
  el.style.transition = prefersReducedMotion()
    ? 'none'
    : `grid-template-rows ${base}ms ${ease}`;
  el.style.gridTemplateRows = '1fr';
  el.removeAttribute('aria-hidden');
  return NOOP_HANDLE;
}

export function slideIndicator(el: HTMLElement | null, translateX: number): MotionHandle {
  if (!el) return NOOP_HANDLE;
  if (prefersReducedMotion()) {
    cancelElementMotion(el);
    el.style.transform = `translate3d(${translateX}px, 0, 0)`;
    return NOOP_HANDLE;
  }

  let cancelled = false;
  let animInstance: { cancel?: () => void } | null = null;
  const duration = readDurationTokenMs('--motion-base', 220);

  const finished = loadAnime()
    .then((mod) => {
      if (cancelled) return;
      const inst = mod.animate(el, {
        translateX,
        duration,
        ease: 'outCubic',
        loop: false,
      });
      animInstance = inst;
      return inst.then?.(() => undefined);
    })
    .catch(() => {
      el.style.transform = `translate3d(${translateX}px, 0, 0)`;
    });

  return registerActive(el, {
    cancel: () => {
      cancelled = true;
      animInstance?.cancel?.();
    },
    finished,
  });
}

export function spring(
  el: HTMLElement | null,
  props: { scale?: [number, number]; translateY?: [number, number]; opacity?: [number, number] } = {
    scale: [0.96, 1],
    opacity: [0, 1],
  }
): MotionHandle {
  if (!el) return NOOP_HANDLE;
  if (prefersReducedMotion()) {
    cancelElementMotion(el);
    applyInstantStyles(el, { opacity: '1', transform: 'none' });
    return NOOP_HANDLE;
  }

  let cancelled = false;
  let animInstance: { cancel?: () => void } | null = null;
  const duration = readDurationTokenMs('--motion-base', 260);

  const finished = loadAnime()
    .then((mod) => {
      if (cancelled) return;
      const inst = mod.animate(el, {
        ...props,
        duration,
        ease: 'outBack',
        loop: false,
      });
      animInstance = inst;
      return inst.then?.(() => undefined);
    })
    .catch(() => {
      applyInstantStyles(el, { opacity: '1', transform: 'none' });
    });

  return registerActive(el, {
    cancel: () => {
      cancelled = true;
      animInstance?.cancel?.();
    },
    finished,
  });
}

export function scrollReveal(
  el: HTMLElement | null,
  preset: MotionPreset = 'slideUp',
  threshold = 0.16,
  delayMs = 0,
  rootMargin = '0px 0px -16% 0px'
): () => void {
  if (!el || typeof window === 'undefined') return () => {};
  if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
    applyInstantStyles(el, { opacity: '1', transform: 'none', filter: 'none', clipPath: 'none' });
    return () => {};
  }

  let activeHandle: MotionHandle | null = null;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          activeHandle = enter(el, preset, delayMs);
          observer.disconnect();
          break;
        }
      }
    },
    { threshold, rootMargin }
  );
  observer.observe(el);

  return () => {
    observer.disconnect();
    activeHandle?.cancel();
  };
}

export function createMotionScope() {
  const handles = new Set<MotionHandle>();
  const cleanups = new Set<() => void>();

  return {
    track<T extends MotionHandle>(handle: T): T {
      handles.add(handle);
      handle.finished.finally(() => handles.delete(handle));
      return handle;
    },
    addCleanup(fn: () => void) {
      cleanups.add(fn);
    },
    revert() {
      for (const h of Array.from(handles)) h.cancel();
      handles.clear();
      for (const fn of Array.from(cleanups)) fn();
      cleanups.clear();
    },
  };
}
