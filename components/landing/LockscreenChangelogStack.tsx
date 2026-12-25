'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Bell, ChevronUp, Sparkles } from 'lucide-react';
import { CHANGELOG_ENTRIES } from '@/lib/changelog';

/**
 * iPhone Lockscreen-inspired stacked notification carousel for the Product Tour.
 * Defaults to CLOSED (collapsed overlapping stack). Clicking anywhere on the stack
 * fans out all feature notifications smoothly; tapping Collapse tucks them back in.
 */
export default function LockscreenChangelogStack() {
  const [expanded, setExpanded] = useState(false);
  const items = CHANGELOG_ENTRIES.slice(0, 5);

  return (
    <section
      id="whats-new"
      className="w-full py-14 sm:py-20 px-4 sm:px-6 bg-[#F7F8F5] dark:bg-[#050807] transition-colors duration-200"
    >
      <div className="max-w-xl mx-auto space-y-4">
        {/* Header Row */}
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] font-semibold text-[#007A52] dark:text-[#00E9A3]">
              <Bell className="w-3 h-3" />
              <span>What&apos;s New · {items.length} updates</span>
            </span>
          </div>
          <div className="flex items-center gap-3">
            {expanded && (
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#11140F]/8 dark:bg-white/[0.08] text-[11px] font-semibold text-[#11140F]/75 dark:text-white/75 hover:bg-[#11140F]/14 dark:hover:bg-white/[0.14] transition-colors cursor-pointer"
              >
                <ChevronUp className="w-3 h-3" />
                <span>Show less</span>
              </button>
            )}
            <Link
              href="/changelog"
              className="text-[11.5px] font-semibold text-[#007A52] dark:text-[#00E9A3] hover:underline inline-flex items-center gap-1"
            >
              <span>Changelog</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Stacked iOS Lockscreen Notification Container */}
        <div
          className="relative transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            // Reserve exact stacked height when closed so page flow stays clean
            minHeight: expanded ? undefined : '136px',
          }}
        >
          <div className={expanded ? 'flex flex-col gap-2.5' : 'relative'}>
            {items.map((item, idx) => {
              const isFront = idx === 0;
              const collapsedVisible = idx < 3;
              const scale = expanded ? 1 : isFront ? 1 : idx === 1 ? 0.94 : idx === 2 ? 0.88 : 0.82;
              const translateY = expanded ? 0 : idx === 0 ? 0 : idx === 1 ? 14 : idx === 2 ? 26 : 32;
              const opacity = expanded ? 1 : collapsedVisible ? (isFront ? 1 : idx === 1 ? 0.82 : 0.58) : 0;

              return (
                <div
                  key={item.id}
                  role={expanded ? undefined : 'button'}
                  tabIndex={!expanded && isFront ? 0 : undefined}
                  aria-expanded={!expanded && isFront ? false : undefined}
                  aria-label={!expanded && isFront ? `Expand ${items.length} recent feature updates` : undefined}
                  onClick={() => {
                    if (!expanded) setExpanded(true);
                  }}
                  onKeyDown={(e) => {
                    if (!expanded && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      setExpanded(true);
                    }
                  }}
                  className={`w-full rounded-[22px] border border-[#11140F]/12 dark:border-white/[0.14] bg-white/88 dark:bg-[#101713]/88 backdrop-blur-xl shadow-[0_12px_32px_rgba(0,0,0,0.12)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.55)] px-4 py-3.5 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    expanded
                      ? 'relative hover:border-[#007A52]/35 dark:hover:border-[#00E9A3]/35'
                      : isFront
                      ? 'relative z-30 cursor-pointer hover:border-[#007A52]/40 dark:hover:border-[#00E9A3]/45'
                      : 'absolute inset-x-0 top-0 pointer-events-none'
                  }`}
                  style={{
                    zIndex: expanded ? undefined : items.length - idx,
                    transform: expanded
                      ? 'none'
                      : `translate3d(0, ${translateY}px, 0) scale(${scale})`,
                    opacity,
                  }}
                >
                  <div className="flex items-start gap-3">
                    {/* App icon badge */}
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#007A52] to-[#00E9A3] text-[#05120C] flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                      <Sparkles className="w-4 h-4" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[12px] font-bold text-[#11140F] dark:text-white truncate">
                            {item.title}
                          </span>
                        </div>
                        <span className="text-[10.5px] font-mono text-[#11140F]/45 dark:text-white/45 shrink-0 whitespace-nowrap">
                          {item.timeAgo}
                        </span>
                      </div>

                      <p className="mt-0.5 text-[12px] leading-snug text-[#11140F]/65 dark:text-white/65 line-clamp-2">
                        {item.summary}
                      </p>

                      {expanded ? (
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#007A52]/10 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] font-semibold">
                            {item.category} · {item.version}
                          </span>
                          {item.href && item.ctaLabel && (
                            <Link
                              href={item.href}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#007A52] dark:text-[#00E9A3] hover:underline"
                            >
                              <span>{item.ctaLabel}</span>
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          )}
                        </div>
                      ) : isFront ? (
                        <div className="mt-1.5 text-[10.5px] font-mono text-[#007A52] dark:text-[#00E9A3] font-semibold">
                          Tap to view {items.length - 1} more updates ↓
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
