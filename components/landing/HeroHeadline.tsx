'use client';

import React, { useEffect, useState } from 'react';
import { prefersReducedMotion } from '@/lib/motion';

const MORPH_WORDS: ReadonlyArray<{
  word: string;
  className: string;
  style: React.CSSProperties;
}> = [
  {
    word: 'fastest',
    className: 'italic font-semibold text-[#007A52] dark:text-[#00E9A3]',
    style: { fontFamily: 'var(--font-playfair), Georgia, serif' },
  },
  {
    word: 'smartest',
    className: 'font-semibold text-foreground tracking-[-0.04em]',
    style: { fontFamily: 'var(--font-mono), ui-monospace, monospace', fontSize: '0.88em' },
  },
  {
    word: 'simplest',
    className: 'italic font-medium text-[#065F46] dark:text-[#34D59A]',
    style: { fontFamily: 'var(--font-editorial), Georgia, serif', fontSize: '1.06em' },
  },
  {
    word: 'sharpest',
    className: 'font-semibold uppercase tracking-[0.02em] text-foreground',
    style: { fontFamily: 'var(--font-legal-display), sans-serif', fontSize: '0.94em' },
  },
  {
    word: 'quickest',
    className: 'font-bold text-[#007A52] dark:text-[#00E9A3]',
    style: { fontFamily: 'var(--font-display), sans-serif' },
  },
];

/**
 * Crisp geometric QR monogram rendered in the same clean emerald stroke language as `</>`.
 * Unmistakably reads "QR" while carrying real QR finder-eye geometry.
 */
function InlineQrMark() {
  return (
    <span className="inline-flex items-center align-[-0.08em] mx-[0.06em] relative select-none">
      <span className="sr-only">QR</span>
      <svg
        viewBox="0 0 60 32"
        fill="none"
        aria-hidden="true"
        className="w-[1.58em] h-[0.84em] overflow-visible"
      >
        {/* Q: rounded QR finder eye + emerald diagonal tail */}
        <rect
          x="2.2"
          y="3"
          width="25"
          height="25"
          rx="5.5"
          className="stroke-foreground"
          strokeWidth="3.2"
        />
        <rect
          x="9.5"
          y="10.3"
          width="10.4"
          height="10.4"
          rx="2.6"
          className="fill-[#00A876] dark:fill-[#00E9A3]"
        />
        <path
          d="M21 22l7.2 7.2"
          className="stroke-[#00A876] dark:stroke-[#00E9A3]"
          strokeWidth="3.4"
          strokeLinecap="round"
        />

        {/* R: clean stroke glyph echoing the Q finder weight + emerald dot accent */}
        <path
          d="M36.5 28V5.5h10.8a7.4 7.4 0 0 1 0 14.8H36.5M46.5 20.3 55 28.2"
          className="stroke-foreground"
          strokeWidth="3.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect
          x="52.2"
          y="4.2"
          width="5.2"
          height="5.2"
          rx="1.2"
          className="fill-[#00A876] dark:fill-[#00E9A3]"
        />
      </svg>
    </span>
  );
}

/**
 * Clean inline `</>` stroke mark sized to replace the letter "o" in "code".
 */
function InlineCodeGlyphO() {
  return (
    <span className="inline-flex items-center align-[-0.04em] mx-[0.02em] text-[#00A876] dark:text-[#00E9A3] select-none">
      <span className="sr-only">o</span>
      <svg
        viewBox="0 0 28 20"
        fill="none"
        aria-hidden="true"
        className="w-[0.76em] h-[0.58em]"
      >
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

export default function HeroHeadline() {
  const [wordIdx, setWordIdx] = useState(0);
  const [prevIdx, setPrevIdx] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion() || paused) return;
    const timer = window.setInterval(() => {
      setWordIdx((curr) => {
        setPrevIdx(curr);
        return (curr + 1) % MORPH_WORDS.length;
      });
    }, 2400);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <h1
      data-fluid-item
      className="text-[clamp(1.45rem,0.85rem+2.95vw,3.1rem)] font-bold tracking-[-0.035em] leading-[1.15] text-foreground"
      style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
    >
      <span className="block sm:whitespace-nowrap">
        <span>The </span>
        {/* Silky vertical slot-roll + optical blur cross-morph (zero horizontal layout shift) */}
        <span
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          className="relative inline-grid place-items-center align-baseline overflow-hidden py-[0.14em] -my-[0.14em] px-[0.1em] -mx-[0.04em]"
        >
          {/* Invisible width/height reserve matched to the widest rendered variant */}
          {MORPH_WORDS.map((item) => (
            <span
              key={`spacer-${item.word}`}
              aria-hidden="true"
              className={`invisible col-start-1 row-start-1 whitespace-nowrap pointer-events-none select-none ${item.className}`}
              style={item.style}
            >
              {item.word}
            </span>
          ))}

          {/* Live animated word stack: active glides cleanly to 0, exiting rolls up & dissolves, idle waits below */}
          {MORPH_WORDS.map((item, idx) => {
            const isActive = idx === wordIdx;
            const isExiting = idx === prevIdx && !isActive;

            return (
              <span
                key={item.word}
                aria-hidden={!isActive}
                className={`col-start-1 row-start-1 whitespace-nowrap will-change-[transform,opacity,filter] ${
                  isActive
                    ? 'opacity-100 translate-y-0 blur-0 scale-100 transition-all duration-[560ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
                    : isExiting
                    ? 'opacity-0 -translate-y-[88%] blur-[5px] scale-[0.94] transition-all duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none select-none'
                    : 'opacity-0 translate-y-[88%] blur-[5px] scale-[0.94] transition-none pointer-events-none select-none'
                } ${item.className}`}
                style={item.style}
              >
                {item.word}
              </span>
            );
          })}

          {/* Whisper-thin emerald baseline accent grounding the morph slot */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-[8%] right-[8%] bottom-[0.08em] h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#007A52]/40 dark:via-[#00E9A3]/55 to-transparent"
          />
        </span>
        <span> platform to </span>
        <span className="inline-flex items-baseline whitespace-nowrap">
          <span
            className="inline-block text-[1.1em] leading-none italic font-semibold text-[#007A52] dark:text-[#00E9A3] pr-[0.02em]"
            style={{ fontFamily: 'var(--font-playfair), Georgia, serif' }}
          >
            R
          </span>
          <span>oute</span>
        </span>
      </span>
      <span className="block sm:whitespace-nowrap mt-1 text-[1.12em] sm:text-[1.18em] leading-[1.08]">
        every possible{' '}
        <span className="inline-flex items-baseline whitespace-nowrap gap-[0.14em]">
          <span
            className="font-bold tracking-[0.01em] text-[#007A52] dark:text-[#00E9A3]"
            style={{ fontFamily: 'var(--font-display), sans-serif' }}
          >
            DYNAMIC
          </span>
          <InlineQrMark />
        </span>{' '}
        <span className="inline-flex items-baseline whitespace-nowrap">
          <span>c</span>
          <InlineCodeGlyphO />
          <span>de</span>
        </span>
      </span>
    </h1>
  );
}
