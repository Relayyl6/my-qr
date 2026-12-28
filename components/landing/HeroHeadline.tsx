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
 * Clean, editorial 3D Earth globe forming the "Q" with a refined foreground tail
 * hugging its lower-right rim, paired with a weight-matched bold "R".
 */
function InlineQrMark() {
  return (
    <span className="inline-flex items-center align-[-0.14em] mx-[0.04em] relative select-none">
      <span className="sr-only">QR</span>
      <span className="relative inline-flex items-center">
        {/* Q: larger transparent 3D Earth globe with a delicate rim-hugging ink tail */}
        <span className="relative inline-block w-[1.06em] h-[1.06em] shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/earth-q.png"
            alt=""
            width={256}
            height={256}
            aria-hidden="true"
            className="w-full h-full object-contain rounded-full select-none pointer-events-none drop-shadow-[0_3px_8px_rgba(0,0,0,0.22)] dark:drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]"
          />
          <svg
            viewBox="0 0 36 36"
            fill="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
          >
            {/* Refined ink stroke exiting the lower-right rim cleanly without covering Africa */}
            <path
              d="M27.4 27.6 33.4 33.2"
              className="stroke-foreground"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </svg>
        </span>

        {/* R: bold native glyph optically matched to DYNAMIC cap height & stroke weight */}
        <span
          aria-hidden="true"
          className="ml-[0.08em] font-bold leading-none text-foreground tracking-[-0.02em]"
          style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif', fontSize: '0.92em' }}
        >
          R
        </span>
      </span>
    </span>
  );
}

/**
 * Clean inline `</>` stroke mark sized to replace the letter "o" in "code".
 */
function InlineCodeGlyphO() {
  return (
    <span className="inline-flex items-center align-[-0.02em] mx-[0.02em] text-[#007A52] dark:text-[#00E9A3] select-none">
      <span className="sr-only">o</span>
      <svg
        viewBox="0 0 28 20"
        fill="none"
        aria-hidden="true"
        className="w-[0.68em] h-[0.52em]"
      >
        <path
          d="M8.5 4.2 2.2 10l6.3 5.8M19.5 4.2l6.3 5.8-6.3 5.8M15.8 2.2l-3.6 15.6"
          stroke="currentColor"
          strokeWidth="2.3"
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
          <span className="text-[#007A52] dark:text-[#00E9A3]">R</span>
          <span>oute</span>
        </span>
      </span>
      <span className="block sm:whitespace-nowrap mt-1 text-[1.12em] sm:text-[1.18em] leading-[1.08]">
        every possible{' '}
        <span className="inline-flex items-baseline whitespace-nowrap gap-[0.06em]">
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
