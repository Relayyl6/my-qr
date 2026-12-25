'use client';

import React, { useEffect, useState } from 'react';
import { prefersReducedMotion } from '@/lib/motion';

const MORPH_STYLES: ReadonlyArray<{
  label: string;
  className: string;
  style: React.CSSProperties;
}> = [
  {
    label: 'Playfair Italic',
    className: 'italic font-semibold text-[#1F5E43] dark:text-[#34D399]',
    style: { fontFamily: 'var(--font-playfair), Georgia, serif', transform: 'scale(1.1) translateY(-0.02em)' },
  },
  {
    label: 'Mono',
    className: 'font-medium text-foreground',
    style: { fontFamily: 'var(--font-mono), ui-monospace, monospace', transform: 'scale(0.96) translateY(0.01em)' },
  },
  {
    label: 'Newsreader Italic',
    className: 'italic font-medium text-[#2F6B4F] dark:text-[#6EE7B7]',
    style: { fontFamily: 'var(--font-editorial), Georgia, serif', transform: 'scale(1.12) translateY(-0.01em)' },
  },
  {
    label: 'Oswald',
    className: 'font-semibold uppercase text-foreground',
    style: { fontFamily: 'var(--font-legal-display), sans-serif', transform: 'scale(0.92) translateY(0.02em)' },
  },
  {
    label: 'Space Grotesk',
    className: 'font-bold text-[#2F6B4F] dark:text-[#34D399]',
    style: { fontFamily: 'var(--font-display), sans-serif', transform: 'scale(1.0) translateY(0)' },
  },
];

/**
 * Bespoke QR word-art emblem replacing the letters "QR" inside the hero headline.
 * Built with real QR finder-eye geometry, dot-matrix blocks forming an "R" motif,
 * corner scan brackets, and a gentle CSS scan beam.
 */
function QrWordArt() {
  return (
    <span className="inline-flex items-center align-[-0.14em] mx-[0.06em] relative select-none">
      <span className="sr-only">QR</span>
      <svg
        viewBox="0 0 78 46"
        fill="none"
        aria-hidden="true"
        className="w-[1.52em] h-[0.9em] overflow-visible"
      >
        {/* Outer viewfinder scan brackets */}
        <path
          d="M2 12V6a4 4 0 0 1 4-4h6M66 2h6a4 4 0 0 1 4 4v6M76 34v6a4 4 0 0 1-4 4h-6M12 44H6a4 4 0 0 1-4-4v-6"
          className="stroke-[#2F6B4F] dark:stroke-[#34D399]"
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* Stylized QR tile container */}
        <rect
          x="7"
          y="6.5"
          width="64"
          height="33"
          rx="6.5"
          className="fill-[#11140F] dark:fill-[#EEF0EA]"
        />

        {/* Left glyph: QR Finder Eye styled as an unmistakable "Q" */}
        <rect
          x="13"
          y="11.5"
          width="21"
          height="21"
          rx="4"
          className="stroke-[#F7F8F5] dark:stroke-[#080907]"
          strokeWidth="3.2"
        />
        <rect
          x="19.5"
          y="18"
          width="8"
          height="8"
          rx="1.8"
          className="fill-[#34D399] dark:fill-[#2F6B4F]"
        />
        {/* Crisp diagonal tail completing the "Q" */}
        <path
          d="M29.5 28.5L35 34"
          className="stroke-[#34D399] dark:stroke-[#2F6B4F]"
          strokeWidth="3.4"
          strokeLinecap="round"
        />

        {/* Right glyph: Modular 4×5 QR matrix grid arranged as an unmistakable "R" */}
        {/* Row 0 */}
        <rect x="42.5" y="11.5" width="4" height="4" rx="0.9" className="fill-[#F7F8F5] dark:fill-[#080907]" />
        <rect x="47.6" y="11.5" width="4" height="4" rx="0.9" className="fill-[#F7F8F5] dark:fill-[#080907]" />
        <rect x="52.7" y="11.5" width="4" height="4" rx="0.9" className="fill-[#34D399] dark:fill-[#2F6B4F]" />
        {/* Row 1 */}
        <rect x="42.5" y="16.55" width="4" height="4" rx="0.9" className="fill-[#F7F8F5] dark:fill-[#080907]" />
        <rect x="57.8" y="16.55" width="4" height="4" rx="0.9" className="fill-[#F7F8F5] dark:fill-[#080907]" />
        {/* Row 2 */}
        <rect x="42.5" y="21.6" width="4" height="4" rx="0.9" className="fill-[#F7F8F5] dark:fill-[#080907]" />
        <rect x="47.6" y="21.6" width="4" height="4" rx="0.9" className="fill-[#F7F8F5] dark:fill-[#080907]" />
        <rect x="52.7" y="21.6" width="4" height="4" rx="0.9" className="fill-[#34D399] dark:fill-[#2F6B4F]" />
        {/* Row 3 */}
        <rect x="42.5" y="26.65" width="4" height="4" rx="0.9" className="fill-[#F7F8F5] dark:fill-[#080907]" />
        <rect x="52.7" y="26.65" width="4" height="4" rx="0.9" className="fill-[#F7F8F5] dark:fill-[#080907]" />
        {/* Row 4 */}
        <rect x="42.5" y="31.7" width="4" height="4" rx="0.9" className="fill-[#F7F8F5] dark:fill-[#080907]" />
        <rect x="57.8" y="31.7" width="4" height="4" rx="0.9" className="fill-[#34D399] dark:fill-[#2F6B4F]" />

        {/* Subtle animated scan beam across the QR word art */}
        <rect
          x="9"
          y="10"
          width="60"
          height="2.4"
          rx="1.2"
          className="animate-dqr-scan-beam fill-[#34D399] dark:fill-[#10B981]"
          opacity="0.88"
        />
      </svg>
    </span>
  );
}

export default function HeroHeadline() {
  const [fontIdx, setFontIdx] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const timer = window.setInterval(() => {
      setFontIdx((prev) => (prev + 1) % MORPH_STYLES.length);
    }, 1350);
    return () => window.clearInterval(timer);
  }, []);

  const currentMorph = MORPH_STYLES[fontIdx];

  return (
    <h1
      data-fluid-item
      className="text-[clamp(1.8rem,1rem+3.75vw,3.35rem)] font-bold tracking-[-0.035em] leading-[1.12] text-foreground"
      style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
    >
      <span>The f</span>
      {/* Single letter smoothly cycling across loaded brand fonts with locked slot width */}
      <span
        className="inline-grid place-items-center w-[0.64em] align-baseline relative"
        title={currentMorph.label}
      >
        <span className="invisible col-start-1 row-start-1" aria-hidden="true">
          a
        </span>
        <span
          key={fontIdx}
          className={`col-start-1 row-start-1 inline-block transition-all duration-300 ${currentMorph.className}`}
          style={currentMorph.style}
        >
          a
        </span>
      </span>
      <span>stest platform to </span>
      {/* Stylized oversized editorial capital letter */}
      <span className="inline-flex items-baseline whitespace-nowrap">
        <span
          className="inline-block text-[1.18em] leading-none italic font-bold text-[#1F5E43] dark:text-[#34D399] pr-[0.02em] relative -mb-[0.03em]"
          style={{ fontFamily: 'var(--font-playfair), Georgia, serif' }}
        >
          R
          <span
            aria-hidden="true"
            className="absolute left-0 right-0 -bottom-[0.04em] h-[0.07em] rounded-full bg-[#2F6B4F]/45 dark:bg-[#34D399]/55"
          />
        </span>
        <span>oute</span>
      </span>{' '}
      <span className="whitespace-nowrap sm:whitespace-normal">
        every printed <QrWordArt /> code
      </span>
    </h1>
  );
}
