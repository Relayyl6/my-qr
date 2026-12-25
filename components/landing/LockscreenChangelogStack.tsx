'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Bell, ChevronUp, Sparkles } from 'lucide-react';
import { CHANGELOG_ENTRIES } from '@/lib/changelog';

/**
 * Wider iPhone Lockscreen-style stacked notification carousel for the Product Tour.
 * Defaults to CLOSED with unmistakable decreasing-size backing cards peeking underneath.
 * Clicking anywhere on the stack smoothly fans out every update vertically.
 */
export default function LockscreenChangelogStack() {
  const [expanded, setExpanded] = useState(false);
  const items = CHANGELOG_ENTRIES.slice(0, 5);

  return (
    <section
      id="whats-new"
      className="w-full py-14 sm:py-20 px-4 sm:px-6 bg-[#F7F8F5] dark:bg-[#050807] transition-colors duration-200"
    >
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Header Row */}
        <div className="flex items-center justify-between gap-3 px-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] font-semibold text-[#007A52] dark:text-[#00E9A3]">
            <Bell className="w-3.5 h-3.5" />
            <span>What&apos;s New · {items.length} recent drops</span>
          </span>
          <div className="flex items-center gap-3">
            {expanded && (
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#11140F]/8 dark:bg-white/[0.1] text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80 hover:bg-[#11140F]/14 dark:hover:bg-white/[0.16] transition-colors cursor-pointer"
              >
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Collapse stack</span>
              </button>
            )}
            <Link
              href="/changelog"
              className="text-[12px] font-semibold text-[#007A52] dark:text-[#00E9A3] hover:underline inline-flex items-center gap-1"
            >
              <span>Full changelog</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Stacked iOS Lockscreen Cards Container */}
        <div className={expanded ? 'flex flex-col gap-3' : 'relative pb-10 sm:pb-12'}>
          {/* Crisp visible decreasing-size backing cards peeking cleanly underneath when collapsed */}
          {!expanded && (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-10 sm:inset-x-14 top-6 bottom-[18px] rounded-[24px] border border-[#11140F]/10 dark:border-white/[0.12] bg-[#ECEFEA] dark:bg-[#0B100D] shadow-sm transition-all duration-300"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-5 sm:inset-x-7 top-3 bottom-[32px] rounded-[24px] border border-[#11140F]/12 dark:border-white/[0.16] bg-[#F2F5F1] dark:bg-[#0F1612] shadow-md transition-all duration-300"
              />
            </>
          )}

          {items.map((item, idx) => {
            const isFront = idx === 0;
            if (!expanded && !isFront) return null;

            return (
              <div
                key={item.id}
                role={expanded ? undefined : 'button'}
                tabIndex={!expanded ? 0 : undefined}
                aria-expanded={!expanded ? false : undefined}
                aria-label={!expanded ? `Expand ${items.length} recent feature updates` : undefined}
                onClick={() => {
                  if (!expanded) setExpanded(true);
                }}
                onKeyDown={(e) => {
                  if (!expanded && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    setExpanded(true);
                  }
                }}
                className={`relative z-20 w-full rounded-[24px] border border-[#11140F]/14 dark:border-white/[0.18] bg-white/95 dark:bg-[#131B16]/95 backdrop-blur-xl px-5 sm:px-6 py-4 sm:py-5 transition-all duration-300 ${
                  expanded
                    ? 'shadow-[0_10px_28px_rgba(0,0,0,0.08)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.5)] hover:border-[#007A52]/35 dark:hover:border-[#00E9A3]/35'
                    : 'cursor-pointer shadow-[0_18px_42px_rgba(0,0,0,0.12)] dark:shadow-[0_22px_50px_rgba(0,0,0,0.65)] hover:border-[#007A52]/45 dark:hover:border-[#00E9A3]/45 hover:-translate-y-0.5'
                }`}
              >
                <div className="flex items-start gap-3.5 sm:gap-4">
                  {/* App Icon */}
                  <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-[#007A52] to-[#00E9A3] text-[#05120C] flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                    <Sparkles className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[13.5px] sm:text-[15px] font-bold text-[#11140F] dark:text-white truncate">
                        {item.title}
                      </span>
                      <span className="text-[11px] font-mono text-[#11140F]/45 dark:text-white/45 shrink-0 whitespace-nowrap">
                        {item.timeAgo}
                      </span>
                    </div>

                    <p className="mt-1 text-[12.5px] sm:text-[13.5px] leading-relaxed text-[#11140F]/68 dark:text-white/65">
                      {item.summary}
                    </p>

                    {expanded ? (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#11140F]/8 dark:border-white/[0.08]">
                        <span className="text-[10.5px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#007A52]/10 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] font-semibold">
                          {item.category} · {item.version}
                        </span>
                        {item.href && item.ctaLabel && (
                          <Link
                            href={item.href}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#007A52] dark:text-[#00E9A3] hover:underline"
                          >
                            <span>{item.ctaLabel}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>
                    ) : (
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono font-semibold text-[#007A52] dark:text-[#00E9A3]">
                          Tap to fan out {items.length - 1} stacked updates ↓
                        </span>
                        <span className="text-[10.5px] font-mono text-[#11140F]/40 dark:text-white/35">
                          {item.version}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
