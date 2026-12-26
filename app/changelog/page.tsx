'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { CHANGELOG_ENTRIES, type ChangelogCategory } from '@/lib/changelog';
import Footer from '@/components/Footer';
import { FluidReveal } from '@/components/motion/FluidReveal';

const CATEGORIES: Array<'All' | ChangelogCategory> = ['All', 'Feature', 'Conversion', 'Design', 'Fix'];

const BADGE_STYLES: Record<ChangelogCategory, string> = {
  Feature: 'bg-[#007A52]/10 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] border-[#007A52]/25 dark:border-[#00E9A3]/30',
  Conversion: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25',
  Design: 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/25',
  Fix: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25',
};

export default function ChangelogPage() {
  const [filter, setFilter] = useState<'All' | ChangelogCategory>('All');

  const visibleEntries = useMemo(() => {
    if (filter === 'All') return CHANGELOG_ENTRIES;
    return CHANGELOG_ENTRIES.filter((entry) => entry.category === filter);
  }, [filter]);

  return (
    <div className="min-h-screen bg-[#F7F8F5] dark:bg-[#050807] text-[#11140F] dark:text-[#EEF0EA] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#11140F]/10 dark:border-white/[0.08] bg-[#F7F8F5]/85 dark:bg-[#050807]/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 h-14 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-medium text-[#11140F]/70 dark:text-white/70 hover:text-[#007A52] dark:hover:text-[#00E9A3] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to DynamicQR</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/product-tour"
              className="text-xs font-medium text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white px-2.5 py-1.5"
            >
              Product Tour
            </Link>
            <Link
              href="/pricing"
              className="h-8 px-3 rounded-lg bg-[#00E9A3] hover:bg-[#34D59A] text-[#05120C] text-xs font-semibold inline-flex items-center gap-1 transition-colors"
            >
              <span>Pricing</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14 space-y-10">
        <FluidReveal preset="blurIn" className="space-y-4">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#007A52]/10 dark:bg-[#00E9A3]/15 border border-[#007A52]/25 dark:border-[#00E9A3]/30 text-[11px] font-mono uppercase tracking-wider font-semibold text-[#007A52] dark:text-[#00E9A3]">
            <Sparkles className="w-3 h-3" />
            <span>Product Changelog</span>
          </span>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">
            What&apos;s new in DynamicQR
          </h1>
          <p className="text-sm sm:text-base text-[#11140F]/65 dark:text-white/60 max-w-2xl leading-relaxed">
            Every feature drop, QR studio upgrade, analytics chart, and polish fix — shipped continuously.
          </p>

          <div className="flex flex-wrap items-center gap-1.5 pt-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
                  filter === cat
                    ? 'bg-[#11140F] dark:bg-[#00E9A3] text-white dark:text-[#05120C] border-transparent'
                    : 'bg-white dark:bg-white/[0.04] border-[#11140F]/12 dark:border-white/10 text-[#11140F]/70 dark:text-white/65 hover:text-[#11140F] dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </FluidReveal>

        <div className="space-y-6 border-l border-[#11140F]/12 dark:border-white/[0.12] pl-5 sm:pl-8 relative">
          {visibleEntries.map((entry, idx) => (
            <FluidReveal
              key={entry.id}
              preset={idx % 2 === 0 ? 'slideUp' : 'slideLeft'}
              delayMs={idx * 45}
            >
              <article className="relative rounded-2xl bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12] p-5 sm:p-7 lg:p-8 shadow-xs space-y-3.5">
                {/* Timeline dot */}
                <span
                  aria-hidden="true"
                  className="absolute -left-[26px] sm:-left-[38px] top-6 w-2.5 h-2.5 rounded-full bg-[#007A52] dark:bg-[#00E9A3] ring-4 ring-[#F7F8F5] dark:ring-[#050807]"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-mono font-semibold uppercase tracking-wider ${BADGE_STYLES[entry.category]}`}
                    >
                      {entry.category}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[#11140F]/55 dark:text-white/50">
                      {entry.version}
                    </span>
                  </div>
                  <time className="font-mono text-[11px] text-[#11140F]/50 dark:text-white/45">
                    {entry.date}
                  </time>
                </div>

                <div className="space-y-1.5">
                  <h2 className="text-lg sm:text-xl font-bold tracking-tight">
                    {entry.title}
                  </h2>
                  <p className="text-[13.5px] leading-relaxed text-[#11140F]/70 dark:text-white/65">
                    {entry.summary}
                  </p>
                </div>

                <ul className="space-y-1.5 pt-1">
                  {entry.details.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-[12.5px] leading-relaxed text-[#11140F]/75 dark:text-white/70"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3] shrink-0 mt-1" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                {entry.href && entry.ctaLabel && (
                  <div className="pt-2">
                    <Link
                      href={entry.href}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007A52] dark:text-[#00E9A3] hover:underline group"
                    >
                      <span>{entry.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                )}
              </article>
            </FluidReveal>
          ))}
        </div>
      </main>

      <Footer theme="dark" />
    </div>
  );
}
