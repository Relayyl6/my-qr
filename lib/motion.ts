/**
 * Single motion module wrapping anime.js v5 (Workstream AB).
 * Components never import animejs directly; all durations and easings read from CSS tokens
 * and automatically respect `prefers-reduced-motion` + unmount cleanup.
 */

export type MotionPreset = 'fade' | 'dialog' | 'sheet' | 'slideUp' | 'pop';

export interface MotionHandle {
  cancel: () => void;
  finished: Promise<void>;
}

const NOOP_HANDLE: MotionHandle = {
  cancel: () => {},
  finished: Promise.resolve(),
};

let userReducedMotionOverride: boolean | null = null;

export function setReducedMotionPreference(reduced: boolean | null): void {
  userReducedMotionOverride = reduced;
}

export function prefersReducedMotion(): boolean {
  if (userReducedMotionOverride !== null) return userReducedMotionOverride;
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function readDurationTokenMs(tokenName: '--motion-fast' | '--motion-base' | '--motion-slow', fallback: number): number {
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

export function enter(el: HTMLElement | null, preset: MotionPreset = 'fade'): MotionHandle {
  if (!el) return NOOP_HANDLE;
  if (prefersReducedMotion()) {
    applyInstantStyles(el, { opacity: '1', transform: 'none' });
    return NOOP_HANDLE;
  }

  let cancelled = false;
  let animInstance: { cancel?: () => void } | null = null;
  const duration = readDurationTokenMs(preset === 'dialog' ? '--motion-base' : '--motion-fast', 200);

  const fromMap: Record<MotionPreset, Record<string, unknown>> = {
    fade: { opacity: [0, 1] },
    dialog: { opacity: [0, 1], translateY: [12, 0], scale: [0.98, 1] },
    sheet: { opacity: [0, 1], translateY: [28, 0] },
    slideUp: { opacity: [0, 1], translateY: [14, 0] },
    pop: { opacity: [0, 1], scale: [0.94, 1] },
  };

  const finished = loadAnime()
    .then((mod) => {
      if (cancelled) return;
      const animate = mod.animate;
      const inst = animate(el, {
        ...fromMap[preset],
        duration,
        ease: 'outCubic',
      });
      animInstance = inst;
      return inst.then?.(() => undefined);
    })
    .catch(() => {
      applyInstantStyles(el, { opacity: '1', transform: 'none' });
    });

  return {
    cancel: () => {
      cancelled = true;
      animInstance?.cancel?.();
    },
    finished,
  };
}

export function exit(el: HTMLElement | null, preset: MotionPreset = 'fade'): MotionHandle {
  if (!el) return NOOP_HANDLE;
  if (prefersReducedMotion()) {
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
    pop: { opacity: [1, 0], scale: [1, 0.95] },
  };

  const finished = loadAnime()
    .then((mod) => {
      if (cancelled) return;
      const inst = mod.animate(el, {
        ...toMap[preset],
        duration,
        ease: 'inCubic',
      });
      animInstance = inst;
      return inst.then?.(() => undefined);
    })
    .catch(() => {
      applyInstantStyles(el, { opacity: '0' });
    });

  return {
    cancel: () => {
      cancelled = true;
      animInstance?.cancel?.();
    },
    finished,
  };
}

export function countUp(
  el: HTMLElement | null,
  from: number,
  to: number,
  format: (value: number) => string = (n) => Math.round(n).toLocaleString()
): MotionHandle {
  if (!el) return NOOP_HANDLE;
  if (prefersReducedMotion() || from === to) {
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

  return {
    cancel: () => {
      cancelled = true;
      animInstance?.cancel?.();
    },
    finished,
  };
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
      });
      animInstance = inst;
      return inst.then?.(() => undefined);
    })
    .catch(() => {
      svgPath.style.strokeDashoffset = '0';
    });

  return {
    cancel: () => {
      cancelled = true;
      animInstance?.cancel?.();
    },
    finished,
  };
}

export function collapse(el: HTMLElement | null): MotionHandle {
  if (!el) return NOOP_HANDLE;
  el.style.gridTemplateRows = '0fr';
  return NOOP_HANDLE;
}

export function expand(el: HTMLElement | null): MotionHandle {
  if (!el) return NOOP_HANDLE;
  el.style.gridTemplateRows = '1fr';
  return NOOP_HANDLE;
}
