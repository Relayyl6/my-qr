'use client';

import React, { useEffect, useState } from 'react';
import { prefersReducedMotion } from '@/lib/motion';
import { TOUR_SPLASH_COOLDOWN_MS, TOUR_SPLASH_STORAGE_KEY } from '@/lib/splashGate';

const WORD = 'DYNAMICQR';
const TOTAL_DURATION_MS = 10_000;

const STAGE_MESSAGES = [
  'Initializing editable shortcodes…',
  'Warming smart device & geo routing…',
  'Loading interactive QR studio & maps…',
  'Preparing your Product Tour…',
];

/**
 * Product-Tour-only 10-second cinematic first-load brand boot splash screen.
 * - Mounted alongside `TOUR_SPLASH_GATE_SCRIPT` which sets `html[data-dqr-tour-splash="show"|"skip"]`
 *   synchronously BEFORE React hydrates so the main screen never flashes underneath.
 * - Plays on direct visits / reloads after 1 hour (`TOUR_SPLASH_COOLDOWN_MS`).
 * - Skips instantaneously on internal Workspace arrivals (`?from=workspace`) without resetting the timer.
 * - Append `?splash=1` to preview anytime.
 */
export default function BrandBootSplash() {
  const [phase, setPhase] = useState<'active' | 'fading' | 'gone'>('active');
  const [typedCount, setTypedCount] = useState(0);
  const [progressPct, setProgressPct] = useState(0);
  const [stageIdx, setStageIdx] = useState(0);

  const dismissNow = () => {
    setPhase('fading');
    window.setTimeout(() => {
      document.documentElement.setAttribute('data-dqr-tour-splash', 'skip');
      setPhase('gone');
    }, 450);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;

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

    const start = performance.now();

    let idx = 0;
    const typeTimer = window.setInterval(() => {
      idx += 1;
      setTypedCount(idx);
      if (idx >= WORD.length) {
        window.clearInterval(typeTimer);
      }
    }, 185);

    let rafId = 0;
    const tick = (now: number) => {
      const elapsed = now - start;
      const pct = Math.min(100, (elapsed / (TOTAL_DURATION_MS - 600)) * 100);
      setProgressPct(pct);

      const nextStage = Math.min(
        STAGE_MESSAGES.length - 1,
        Math.floor((elapsed / (TOTAL_DURATION_MS - 800)) * STAGE_MESSAGES.length)
      );
      setStageIdx(nextStage);

      if (elapsed < TOTAL_DURATION_MS - 600) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);

    const fadeTimer = window.setTimeout(() => {
      setPhase('fading');
    }, TOTAL_DURATION_MS - 600);

    const hideTimer = window.setTimeout(() => {
      document.documentElement.setAttribute('data-dqr-tour-splash', 'skip');
      setPhase('gone');
    }, TOTAL_DURATION_MS);

    return () => {
      window.clearInterval(typeTimer);
      cancelAnimationFrame(rafId);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (phase === 'gone') return null;

  const dynamicPart = WORD.slice(0, Math.min(typedCount, 7));
  const qrPart = typedCount > 7 ? WORD.slice(7, typedCount) : '';
  const showTagline = typedCount >= WORD.length;

  return (
    <div
      id="dqr-tour-splash"
      role="status"
      aria-label="Loading DynamicQR"
      className={`fixed inset-0 z-[100000] flex flex-col items-center justify-center px-6 bg-[#F7F8F5] dark:bg-[#080907] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        phase === 'fading' ? 'opacity-0 -translate-y-2 pointer-events-none' : 'opacity-100 translate-y-0'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[520px] h-[520px] rounded-full blur-[130px] opacity-35 dark:opacity-25 transition-transform duration-1000"
        style={{
          background:
            'radial-gradient(circle, rgba(0,233,163,0.4) 0%, rgba(0,122,82,0.08) 52%, transparent 74%)',
          transform: `scale(${0.92 + (progressPct / 100) * 0.22})`,
        }}
      />

      <div className="relative z-10 flex flex-col items-center gap-6 select-none">
        <div
          className="flex items-center justify-center text-[clamp(2.25rem,6.4vw,4.35rem)] font-bold tracking-[-0.04em] leading-none min-h-[1em]"
          style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
        >
          <span
            aria-hidden="true"
            className={`inline-flex items-center mr-3 sm:mr-4 transition-all duration-700 ease-out ${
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
          <span
            className="text-[#007A52] dark:text-[#00E9A3] italic"
            style={{ fontFamily: 'var(--font-playfair), Georgia, serif' }}
          >
            {qrPart}
          </span>

          <span
            aria-hidden="true"
            className="inline-block w-[3px] h-[0.86em] ml-1.5 rounded-full bg-[#007A52] dark:bg-[#00E9A3] animate-pulse"
          />
        </div>

        <div
          className={`flex items-center gap-2 font-mono text-[11px] sm:text-xs uppercase tracking-[0.2em] text-[#11140F]/55 dark:text-white/55 transition-all duration-700 ${
            showTagline ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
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

        <div className="w-56 sm:w-64 space-y-2.5 flex flex-col items-center pt-1">
          <div className="w-full h-[2px] rounded-full bg-[#11140F]/10 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#007A52] to-[#00E9A3]"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between w-full font-mono text-[10.5px] text-[#11140F]/45 dark:text-white/45">
            <span className="truncate">{STAGE_MESSAGES[stageIdx]}</span>
            <span className="tabular-nums shrink-0 ml-2">{Math.round(progressPct)}%</span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={dismissNow}
        className="absolute bottom-7 right-7 font-mono text-[11px] uppercase tracking-[0.14em] text-[#11140F]/45 dark:text-white/45 hover:text-[#007A52] dark:hover:text-[#00E9A3] transition-colors cursor-pointer"
      >
        Skip intro →
      </button>
    </div>
  );
}
