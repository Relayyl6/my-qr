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
    className: 'italic font-semibold text-[#1F5E43] dark:text-[#34D399]',
    style: { fontFamily: 'var(--font-playfair), Georgia, serif' },
  },
  {
    word: 'smartest',
    className: 'font-semibold text-foreground tracking-[-0.04em]',
    style: { fontFamily: 'var(--font-mono), ui-monospace, monospace', fontSize: '0.88em' },
  },
  {
    word: 'simplest',
    className: 'italic font-medium text-[#2F6B4F] dark:text-[#6EE7B7]',
    style: { fontFamily: 'var(--font-editorial), Georgia, serif', fontSize: '1.06em' },
  },
  {
    word: 'sharpest',
    className: 'font-semibold uppercase tracking-[0.02em] text-foreground',
    style: { fontFamily: 'var(--font-legal-display), sans-serif', fontSize: '0.94em' },
  },
  {
    word: 'quickest',
    className: 'font-bold text-[#1F5E43] dark:text-[#34D399]',
    style: { fontFamily: 'var(--font-display), sans-serif' },
  },
];

/**
 * Clean, frameless miniature QR code matrix replacing the letters "QR" right after "DYNAMIC".
 * Renders directly on the sky/dark canvas with crisp finder eyes + emerald timing dots.
 */
function InlineQrMark() {
  return (
    <span className="inline-flex items-center align-[-0.1em] mx-[0.06em] relative select-none">
      <span className="sr-only">QR</span>
      <svg
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className="w-[0.86em] h-[0.86em] overflow-visible"
      >
        {/* Top-left finder eye */}
        <rect x="1.5" y="1.5" width="12.5" height="12.5" rx="2.5" className="stroke-foreground" strokeWidth="2.8" />
        <rect x="5.4" y="5.4" width="4.7" height="4.7" rx="1" className="fill-[#2F6B4F] dark:fill-[#34D399]" />

        {/* Top-right finder eye */}
        <rect x="22" y="1.5" width="12.5" height="12.5" rx="2.5" className="stroke-foreground" strokeWidth="2.8" />
        <rect x="25.9" y="5.4" width="4.7" height="4.7" rx="1" className="fill-foreground" />

        {/* Bottom-left finder eye */}
        <rect x="1.5" y="22" width="12.5" height="12.5" rx="2.5" className="stroke-foreground" strokeWidth="2.8" />
        <rect x="5.4" y="25.9" width="4.7" height="4.7" rx="1" className="fill-foreground" />

        {/* Center/bottom-right crisp QR matrix modules */}
        <rect x="17.2" y="17.2" width="4" height="4" rx="0.8" className="fill-[#2F6B4F] dark:fill-[#34D399]" />
        <rect x="22.8" y="17.2" width="4" height="4" rx="0.8" className="fill-foreground" />
        <rect x="30" y="17.2" width="4.5" height="4" rx="0.8" className="fill-foreground" />
        <rect x="17.2" y="23.2" width="4" height="4" rx="0.8" className="fill-foreground" />
        <rect x="24.2" y="24.2" width="4.6" height="4.6" rx="1" className="fill-[#2F6B4F] dark:fill-[#34D399]" />
        <rect x="30" y="23.2" width="4.5" height="4.5" rx="0.8" className="fill-foreground" />
        <rect x="17.2" y="29.8" width="4" height="4.7" rx="0.8" className="fill-foreground" />
        <rect x="22.8" y="30.5" width="4.2" height="4" rx="0.8" className="fill-foreground" />
        <rect x="29.5" y="29.8" width="5" height="4.7" rx="1" className="fill-[#2F6B4F] dark:fill-[#34D399]" />

        {/* Subtle animated scan beam across the QR square */}
        <rect
          x="0.5"
          y="3"
          width="35"
          height="2.2"
          rx="1.1"
          className="animate-dqr-scan-beam fill-[#2F6B4F] dark:fill-[#34D399]"
        />
      </svg>
    </span>
  );
}

/**
 * Subtle inline code tag symbol (`</>`) placed after the word "code".
 */
function InlineCodeTag() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex items-center align-[-0.06em] ml-[0.14em] text-[#2F6B4F] dark:text-[#34D399] select-none"
    >
      <svg
        viewBox="0 0 28 20"
        fill="none"
        className="w-[0.98em] h-[0.72em]"
      >
        <path
          d="M8.5 4.5 2.5 10l6 5.5M19.5 4.5l6 5.5-6 5.5M15.8 2.5l-3.6 15"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export default function HeroHeadline() {
  const [wordIdx, setWordIdx] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const timer = window.setInterval(() => {
      setWordIdx((prev) => (prev + 1) % MORPH_WORDS.length);
    }, 1800);
    return () => window.clearInterval(timer);
  }, []);

  const current = MORPH_WORDS[wordIdx];

  return (
    <h1
      data-fluid-item
      className="text-[clamp(1.45rem,0.85rem+2.95vw,3.1rem)] font-bold tracking-[-0.035em] leading-[1.15] text-foreground"
      style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
    >
      <span className="block sm:whitespace-nowrap">
        <span>The </span>
        {/* Whole-word font + text morph inside a reserved inline-grid slot (zero layout shift) */}
        <span className="inline-grid place-items-center align-baseline">
          <span
            aria-hidden="true"
            className="invisible col-start-1 row-start-1 font-semibold italic px-[0.06em]"
            style={{ fontFamily: 'var(--font-playfair), Georgia, serif' }}
          >
            smartest
          </span>
          <span
            key={wordIdx}
            className={`col-start-1 row-start-1 whitespace-nowrap transition-opacity duration-300 ${current.className}`}
            style={current.style}
          >
            {current.word}
          </span>
        </span>
        <span> platform to </span>
        <span className="inline-flex items-baseline whitespace-nowrap">
          <span
            className="inline-block text-[1.1em] leading-none italic font-semibold text-[#1F5E43] dark:text-[#34D399] pr-[0.02em]"
            style={{ fontFamily: 'var(--font-playfair), Georgia, serif' }}
          >
            R
          </span>
          <span>oute</span>
        </span>
      </span>
      <span className="block sm:whitespace-nowrap mt-0.5">
        every possible{' '}
        <span className="inline-flex items-baseline whitespace-nowrap gap-[0.14em]">
          <span
            className="font-bold tracking-[0.01em] text-[#1F5E43] dark:text-[#34D399]"
            style={{ fontFamily: 'var(--font-display), sans-serif' }}
          >
            DYNAMIC
          </span>
          <InlineQrMark />
        </span>{' '}
        <span className="inline-flex items-baseline whitespace-nowrap">
          <span>code</span>
          <InlineCodeTag />
        </span>
      </span>
    </h1>
  );
}
