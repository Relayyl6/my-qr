'use client';

import React, { useEffect, useState } from 'react';
import { prefersReducedMotion } from '@/lib/motion';
import { TOUR_SPLASH_COOLDOWN_MS, TOUR_SPLASH_STORAGE_KEY } from '@/lib/splashGate';
import { warmLandingImages } from '@/lib/preloadAssets';

const PREFIX_WORD = 'DYNAMIC';
const SUFFIX_WORD = 'QR';
const TOTAL_CHARS = PREFIX_WORD.length + SUFFIX_WORD.length;
const TOTAL_DURATION_MS = 10_000;

/**
 * Product-Tour-only 10-second minimalist brand boot splash.
 * - Pure white background featuring only the centered `DYNAMIC QR` typewriter wordmark.
 * - Mounted alongside `TOUR_SPLASH_GATE_SCRIPT` so it shows on Frame 0 on direct visits
 *   (1-hour cooldown) and skips instantaneously on internal Workspace arrivals (`?from=workspace`).
 * - Append `?splash=1` to preview anytime.
 */
export default function BrandBootSplash() {
  const [phase, setPhase] = useState<'active' | 'fading' | 'gone'>('active');
  const [typedCount, setTypedCount] = useState(0);

  const dismissNow = () => {
    setPhase('fading');
    window.setTimeout(() => {
      document.documentElement.setAttribute('data-dqr-tour-splash', 'skip');
      setPhase('gone');
    }, 450);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Warm & decode all landing/product-tour images silently in the background
    warmLandingImages();

    // Clear legacy broken sticky session flag from earlier build
    try {
      window.sessionStorage.removeItem('dqr_internal_nav');
    } catch {}

    const params = new URLSearchParams(window.location.search);
    const forced = params.get('splash') === '1';
    const fromWorkspace = params.get('from') === 'workspace' || window.location.hash.includes('workspace');
    const attr = document.documentElement.getAttribute('data-dqr-tour-splash');

    if (!forced) {
      if (attr === 'skip' || fromWorkspace || prefersReducedMotion()) {
        document.documentElement.setAttribute('data-dqr-tour-splash', 'skip');
        setPhase('gone');
        return;
      }

      if (attr !== 'show') {
        try {
          const last = Number(window.localStorage.getItem(TOUR_SPLASH_STORAGE_KEY) || '0');
          if (last > 0 && Date.now() - last < TOUR_SPLASH_COOLDOWN_MS) {
            document.documentElement.setAttribute('data-dqr-tour-splash', 'skip');
            setPhase('gone');
            return;
          }
          window.localStorage.setItem(TOUR_SPLASH_STORAGE_KEY, String(Date.now()));
          document.documentElement.setAttribute('data-dqr-tour-splash', 'show');
        } catch {
          setPhase('gone');
          return;
        }
      }
    } else {
      document.documentElement.setAttribute('data-dqr-tour-splash', 'show');
    }

    // Crisp typewriter cadence paced evenly with a short beat before "QR"
    const typeTimeouts: number[] = [];
    let delay = 200;
    for (let i = 1; i <= TOTAL_CHARS; i += 1) {
      if (i === PREFIX_WORD.length + 1) delay += 360;
      else if (i > PREFIX_WORD.length + 1) delay += 280;
      else if (i > 1) delay += 180;

      const nextCount = i;
      typeTimeouts.push(
        window.setTimeout(() => {
          setTypedCount(nextCount);
        }, delay)
      );
    }

    const fadeTimer = window.setTimeout(() => {
      setPhase('fading');
    }, TOTAL_DURATION_MS - 600);

    const hideTimer = window.setTimeout(() => {
      document.documentElement.setAttribute('data-dqr-tour-splash', 'skip');
      setPhase('gone');
    }, TOTAL_DURATION_MS);

    return () => {
      typeTimeouts.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (phase === 'gone') return null;

  const dynamicPart = PREFIX_WORD.slice(0, Math.min(typedCount, PREFIX_WORD.length));
  const qrPart = typedCount > PREFIX_WORD.length ? SUFFIX_WORD.slice(0, typedCount - PREFIX_WORD.length) : '';
  const doneTyping = typedCount >= TOTAL_CHARS;

  return (
    <div
      id="dqr-tour-splash"
      role="status"
      aria-label="Loading DynamicQR"
      className={`fixed inset-0 z-[100000] flex items-center justify-center px-6 bg-white transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        phase === 'fading' ? 'opacity-0 -translate-y-2 pointer-events-none' : 'opacity-100 translate-y-0'
      }`}
    >
      <div
        className="grid place-items-center select-none text-[clamp(2.35rem,7vw,4.5rem)] font-bold tracking-[-0.03em] leading-none"
        style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
      >
        {/* Full-width reserve so typing never shifts horizontally */}
        <div
          aria-hidden="true"
          className="invisible col-start-1 row-start-1 flex items-baseline whitespace-nowrap pointer-events-none"
        >
          <span>{PREFIX_WORD}</span>
          <span className="ml-[0.14em] text-[1.12em] tracking-[-0.02em]">{SUFFIX_WORD}</span>
          <span className="inline-block w-[3px] ml-1.5" />
        </div>

        {/* Live typed wordmark */}
        <div className="col-start-1 row-start-1 justify-self-start flex items-baseline whitespace-nowrap">
          <span className="text-[#11140F]">{dynamicPart}</span>
          {qrPart && (
            <span className="ml-[0.14em] text-[1.12em] tracking-[-0.02em] text-[#007A52]">
              {qrPart}
            </span>
          )}
          <span
            aria-hidden="true"
            className={`inline-block w-[3px] h-[0.82em] ml-1.5 rounded-[1px] bg-[#007A52] align-[-0.05em] ${
              doneTyping ? 'animate-dqr-caret' : 'opacity-100'
            }`}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={dismissNow}
        className="absolute bottom-7 right-7 text-[12px] font-medium tracking-[0.02em] text-[#11140F]/45 hover:text-[#007A52] transition-colors cursor-pointer"
      >
        Skip intro →
      </button>
    </div>
  );
}
