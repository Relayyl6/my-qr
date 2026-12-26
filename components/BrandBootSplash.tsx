'use client';

import React, { useEffect, useState } from 'react';
import { prefersReducedMotion } from '@/lib/motion';
import { TOUR_SPLASH_COOLDOWN_MS, TOUR_SPLASH_STORAGE_KEY } from '@/lib/splashGate';

const PREFIX_WORD = 'DYNAMIC';
const SUFFIX_WORD = 'QR';
const TOTAL_CHARS = PREFIX_WORD.length + SUFFIX_WORD.length;
const TOTAL_DURATION_MS = 10_000;

const STAGE_MESSAGES = [
  'Setting up dynamic links',
  'Preparing routing rules',
  'Loading QR studio & maps',
  'Opening your product tour',
] as const;

/**
 * Larger crisp geometric QR emblem shown immediately from Frame 0
 * so the screen feels intentional and grounded before the wordmark finishes typing.
 */
function BootQrEmblem() {
  return (
    <div
      aria-hidden="true"
      className="relative w-[84px] h-[84px] sm:w-[100px] sm:h-[100px] rounded-2xl p-2.5 bg-white dark:bg-[#111410] border border-[#11140F]/15 dark:border-[#EEF0EA]/15 shadow-sm overflow-hidden"
    >
      <svg viewBox="0 0 64 64" fill="none" className="w-full h-full">
        {/* Top-left finder eye */}
        <rect
          x="4"
          y="4"
          width="22"
          height="22"
          rx="4.5"
          className="stroke-[#11140F] dark:stroke-[#EEF0EA]"
          strokeWidth="3.2"
        />
        <rect
          x="10"
          y="10"
          width="10"
          height="10"
          rx="2.2"
          className="fill-[#007A52] dark:fill-[#00E9A3]"
        />

        {/* Top-right finder eye */}
        <rect
          x="38"
          y="4"
          width="22"
          height="22"
          rx="4.5"
          className="stroke-[#11140F] dark:stroke-[#EEF0EA]"
          strokeWidth="3.2"
        />
        <rect
          x="44"
          y="10"
          width="10"
          height="10"
          rx="2.2"
          className="fill-[#11140F] dark:fill-[#EEF0EA]"
        />

        {/* Bottom-left finder eye */}
        <rect
          x="4"
          y="38"
          width="22"
          height="22"
          rx="4.5"
          className="stroke-[#11140F] dark:stroke-[#EEF0EA]"
          strokeWidth="3.2"
        />
        <rect
          x="10"
          y="44"
          width="10"
          height="10"
          rx="2.2"
          className="fill-[#11140F] dark:fill-[#EEF0EA]"
        />

        {/* Bottom-right precision 3x3 data matrix */}
        <rect x="38" y="38" width="6" height="6" rx="1.4" className="fill-[#11140F] dark:fill-[#EEF0EA]" />
        <rect x="46" y="38" width="6" height="6" rx="1.4" className="fill-[#11140F] dark:fill-[#EEF0EA]" />
        <rect x="46" y="46" width="6" height="6" rx="1.4" className="fill-[#007A52] dark:fill-[#00E9A3]" />
        <rect x="54" y="46" width="6" height="6" rx="1.4" className="fill-[#11140F] dark:fill-[#EEF0EA]" />
        <rect x="38" y="54" width="6" height="6" rx="1.4" className="fill-[#11140F] dark:fill-[#EEF0EA]" />
        <rect x="54" y="54" width="6" height="6" rx="1.4" className="fill-[#11140F] dark:fill-[#EEF0EA]" />
      </svg>

      {/* Clean horizontal optical scan beam */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-1.5 h-[2px] rounded-full bg-[#007A52] dark:bg-[#00E9A3] animate-dqr-boot-scan"
      />
    </div>
  );
}

/**
 * Clean inline `</>` glyph replacing the "o" in "code", matching HeroHeadline.
 */
function TaglineCodeGlyph() {
  return (
    <span className="inline-flex items-center align-[-0.04em] mx-[0.04em] text-[#007A52] dark:text-[#00E9A3] select-none">
      <span className="sr-only">o</span>
      <svg viewBox="0 0 28 20" fill="none" aria-hidden="true" className="w-[0.95em] h-[0.72em]">
        <path
          d="M8.5 4.2 2.2 10l6.3 5.8M19.5 4.2l6.3 5.8-6.3 5.8M15.8 2.2l-3.6 15.6"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/**
 * Product-Tour-only 10-second first-load brand boot splash screen.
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

    // Crisp typewriter cadence with a short intentional beat before "QR"
    const typeTimeouts: number[] = [];
    let delay = 140;
    for (let i = 1; i <= TOTAL_CHARS; i += 1) {
      if (i === PREFIX_WORD.length + 1) delay += 260;
      else if (i > PREFIX_WORD.length + 1) delay += 190;
      else if (i > 1) delay += 135;

      const nextCount = i;
      typeTimeouts.push(
        window.setTimeout(() => {
          setTypedCount(nextCount);
        }, delay)
      );
    }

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
      typeTimeouts.forEach((id) => window.clearTimeout(id));
      cancelAnimationFrame(rafId);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (phase === 'gone') return null;

  const dynamicPart = PREFIX_WORD.slice(0, Math.min(typedCount, PREFIX_WORD.length));
  const qrPart = typedCount > PREFIX_WORD.length ? SUFFIX_WORD.slice(0, typedCount - PREFIX_WORD.length) : '';
  const showTagline = typedCount >= TOTAL_CHARS;
  const stepLabel = `0${stageIdx + 1}/0${STAGE_MESSAGES.length}`;

  return (
    <div
      id="dqr-tour-splash"
      role="status"
      aria-label="Loading DynamicQR"
      className={`fixed inset-0 z-[100000] flex flex-col items-center justify-center px-6 bg-[#F7F8F5] dark:bg-[#090B09] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        phase === 'fading' ? 'opacity-0 -translate-y-2 pointer-events-none' : 'opacity-100 translate-y-0'
      }`}
    >
      {/* Print-registration corner crop marks (flat, architectural, zero glow) */}
      <span aria-hidden="true" className="pointer-events-none absolute top-4 left-4 w-3 h-3 border-t border-l border-[#11140F]/20 dark:border-[#EEF0EA]/20" />
      <span aria-hidden="true" className="pointer-events-none absolute top-4 right-4 w-3 h-3 border-t border-r border-[#11140F]/20 dark:border-[#EEF0EA]/20" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-4 left-4 w-3 h-3 border-b border-l border-[#11140F]/20 dark:border-[#EEF0EA]/20" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-4 right-4 w-3 h-3 border-b border-r border-[#11140F]/20 dark:border-[#EEF0EA]/20" />

      <div className="relative z-10 flex flex-col items-center gap-7 sm:gap-8 select-none w-full max-w-md">
        <BootQrEmblem />

        {/* Anchored left-to-right typewriter lockup (invisible spacer prevents horizontal jitter) */}
        <div className="flex flex-col items-center gap-3.5">
          <div
            className="grid place-items-center text-[clamp(2.15rem,6vw,3.75rem)] font-bold tracking-[-0.03em] leading-none"
            style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
          >
            {/* Full-width reserve */}
            <div aria-hidden="true" className="invisible col-start-1 row-start-1 flex items-baseline whitespace-nowrap pointer-events-none">
              <span>{PREFIX_WORD}</span>
              <span className="ml-[0.14em] text-[1.12em] tracking-[-0.02em]">{SUFFIX_WORD}</span>
              <span className="inline-block w-[3px] ml-1.5" />
            </div>

            {/* Live typed wordmark */}
            <div className="col-start-1 row-start-1 justify-self-start flex items-baseline whitespace-nowrap">
              <span className="text-[#11140F] dark:text-[#F4F6F1]">{dynamicPart}</span>
              {qrPart && (
                <span className="ml-[0.14em] text-[1.12em] tracking-[-0.02em] text-[#007A52] dark:text-[#00E9A3]">
                  {qrPart}
                </span>
              )}
              <span
                aria-hidden="true"
                className={`inline-block w-[3px] h-[0.82em] ml-1.5 rounded-[1px] bg-[#007A52] dark:bg-[#00E9A3] align-[-0.05em] ${
                  showTagline ? 'animate-dqr-caret' : 'opacity-100'
                }`}
              />
            </div>
          </div>

          <p
            className={`flex flex-wrap items-center justify-center gap-2 text-[13px] sm:text-sm font-medium tracking-[0.04em] text-[#11140F]/75 dark:text-[#EEF0EA]/80 transition-all duration-700 ease-out ${
              showTagline ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1.5'
            }`}
          >
            <span>Print once</span>
            <span className="text-[#007A52] dark:text-[#00E9A3] font-bold" aria-hidden="true">·</span>
            <span className="inline-flex items-center font-semibold text-[#11140F] dark:text-[#F4F6F1]">
              <span>c</span>
              <TaglineCodeGlyph />
              <span>de</span>
            </span>
            <span className="text-[#007A52] dark:text-[#00E9A3] font-bold" aria-hidden="true">·</span>
            <span>Route forever</span>
          </p>
        </div>

        {/* High-contrast readable progress track & stage label */}
        <div className="w-[min(86vw,360px)] space-y-3 pt-1">
          <div className="w-full h-[3px] rounded-full bg-[#11140F]/10 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#007A52] dark:bg-[#00E9A3]"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-3 w-full">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono text-[12px] text-[#11140F]/50 dark:text-[#EEF0EA]/50 tabular-nums shrink-0">
                {stepLabel}
              </span>
              <span className="text-[13px] font-medium text-[#11140F]/80 dark:text-[#EEF0EA]/85 leading-snug">
                {STAGE_MESSAGES[stageIdx]}
              </span>
            </div>
            <span className="font-mono text-[13px] font-medium text-[#007A52] dark:text-[#00E9A3] tabular-nums shrink-0">
              {Math.round(progressPct)}%
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={dismissNow}
        className="absolute bottom-9 right-9 sm:bottom-10 sm:right-10 px-3.5 py-2 rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white/70 dark:bg-[#111410] text-[12px] font-medium tracking-[0.02em] text-[#11140F]/75 dark:text-[#EEF0EA]/80 hover:border-[#007A52] dark:hover:border-[#00E9A3] hover:text-[#007A52] dark:hover:text-[#00E9A3] transition-colors cursor-pointer"
      >
        Skip intro →
      </button>
    </div>
  );
}
