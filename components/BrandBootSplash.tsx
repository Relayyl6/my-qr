'use client';

import React, { useEffect, useState } from 'react';
import { prefersReducedMotion } from '@/lib/motion';

const SESSION_KEY = 'dqr_boot_splash_shown_v1';
const WORD = 'DYNAMICQR';

/**
 * First-load brand boot splash screen.
 * - Types out `DYNAMIC` + emerald-hued `QR` with subtle inline QR finder-eye word art & `</>` code glyph.
 * - Plays once per browser session (instant on subsequent route navigations) while the app hydrates underneath.
 * - Theme-reactive (light & dark) and skips immediately when `prefers-reduced-motion` is enabled.
 */
export default function BrandBootSplash() {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);
  const [typedCount, setTypedCount] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (prefersReducedMotion()) return;

    try {
      if (window.sessionStorage.getItem(SESSION_KEY) === '1') return;
      window.sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      // Proceed gracefully if storage is restricted
    }

    setVisible(true);

    let idx = 0;
    const typeTimer = window.setInterval(() => {
      idx += 1;
      setTypedCount(idx);
      if (idx >= WORD.length) {
        window.clearInterval(typeTimer);
      }
    }, 82);

    const fadeTimer = window.setTimeout(() => {
      setFading(true);
    }, 1240);

    const hideTimer = window.setTimeout(() => {
      setVisible(false);
    }, 1680);

    return () => {
      window.clearInterval(typeTimer);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  const dynamicPart = WORD.slice(0, Math.min(typedCount, 7));
  const qrPart = typedCount > 7 ? WORD.slice(7, typedCount) : '';
  const showGlyph = typedCount >= WORD.length;
  const progressPct = Math.min(100, Math.round((typedCount / WORD.length) * 100));

  return (
    <div
      role="status"
      aria-label="Loading DynamicQR"
      className={`fixed inset-0 z-[100000] flex flex-col items-center justify-center px-6 bg-[#F7F8F5] dark:bg-[#080907] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        fading ? 'opacity-0 -translate-y-2 pointer-events-none' : 'opacity-100 translate-y-0'
      }`}
    >
      {/* Subtle atmospheric glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[460px] h-[460px] rounded-full blur-[120px] opacity-35 dark:opacity-25"
        style={{
          background:
            'radial-gradient(circle, rgba(0,233,163,0.38) 0%, rgba(0,122,82,0.08) 52%, transparent 74%)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center gap-5 select-none">
        {/* Main typewriter wordmark + QR hue shift + inline finder-eye mark */}
        <div
          className="flex items-center justify-center text-[clamp(2.2rem,6vw,4.1rem)] font-bold tracking-[-0.04em] leading-none"
          style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
        >
          {/* Finder-eye QR monogram popping in beside the typed word */}
          <span
            aria-hidden="true"
            className={`inline-flex items-center mr-3 sm:mr-4 transition-all duration-500 ease-out ${
              typedCount >= 2 ? 'opacity-100 scale-100 rotate-0' : 'opacity-0 scale-75 -rotate-12'
            }`}
          >
            <svg viewBox="0 0 36 36" fill="none" className="w-[0.78em] h-[0.78em]">
              <rect
                x="2.5"
                y="2.5"
                width="31"
                height="31"
                rx="8"
                className="stroke-[#11140F] dark:stroke-[#EEF0EA]"
                strokeWidth="3"
              />
              <rect
                x="11"
                y="11"
                width="14"
                height="14"
                rx="3.5"
                className="fill-[#007A52] dark:fill-[#00E9A3]"
              />
            </svg>
          </span>

          <span className="text-[#11140F] dark:text-[#EEF0EA]">{dynamicPart}</span>
          <span className="text-[#007A52] dark:text-[#00E9A3] italic" style={{ fontFamily: 'var(--font-playfair), Georgia, serif' }}>
            {qrPart}
          </span>

          {/* Blinking emerald cursor */}
          <span
            aria-hidden="true"
            className="inline-block w-[3px] h-[0.86em] ml-1.5 rounded-full bg-[#007A52] dark:bg-[#00E9A3] animate-pulse"
          />
        </div>

        {/* Crisp word-art tagline featuring the signature c</>de motif */}
        <div
          className={`flex items-center gap-2 font-mono text-[11px] sm:text-xs uppercase tracking-[0.2em] text-[#11140F]/55 dark:text-white/55 transition-all duration-500 ${
            showGlyph ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1.5'
          }`}
        >
          <span>Print once</span>
          <span className="text-[#007A52] dark:text-[#00E9A3] font-bold">·</span>
          <span className="inline-flex items-center gap-0.5 normal-case tracking-normal font-semibold text-[#11140F]/75 dark:text-white/75">
            <span>c</span>
            <span className="text-[#007A52] dark:text-[#00E9A3] font-bold">&lt;/&gt;</span>
            <span>de</span>
          </span>
          <span className="text-[#007A52] dark:text-[#00E9A3] font-bold">·</span>
          <span>Route forever</span>
        </div>

        {/* Sleek hairline loading rail */}
        <div className="w-48 sm:w-56 h-[2px] rounded-full bg-[#11140F]/10 dark:bg-white/10 overflow-hidden mt-1">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#007A52] to-[#00E9A3] transition-[width] duration-150 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
