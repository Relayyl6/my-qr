'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Bell, ChevronUp, Sparkles } from 'lucide-react';
import { CHANGELOG_ENTRIES } from '@/lib/changelog';

/**
 * Wider iPhone Lockscreen-style stacked notification carousel for the Product Tour.
 * - Defaults to CLOSED with unmistakable decreasing-width backing cards peeking underneath.
 * - Every card animates cleanly IN and OUT with staggered spring transitions.
 * - Click outside, press Escape, tap Collapse, or click the front card again to close intuitively.
 */
export default function LockscreenChangelogStack() {
  const [expanded, setExpanded] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const items = CHANGELOG_ENTRIES.slice(0, 4);

  // Intuitive close: click anywhere outside the stack or press Escape
  useEffect(() => {
    if (!expanded) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [expanded]);

  return (
    <section
      id="whats-new"
      className="w-full py-16 sm:py-22 px-4 sm:px-6 bg-[#F7F8F5] dark:bg-[#050807] transition-colors duration-200"
    >
      <div ref={containerRef} className="max-w-3xl mx-auto space-y-5">
        {/* Header Row */}
        <div className="flex items-center justify-between gap-3 px-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] font-semibold text-[#007A52] dark:text-[#00E9A3]">
            <Bell className="w-3.5 h-3.5" />
            <span>What&apos;s New · {items.length} recent drops</span>
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold transition-all duration-300 cursor-pointer ${
                expanded
                  ? 'opacity-100 scale-100 bg-[#11140F]/8 dark:bg-white/[0.1] text-[#11140F]/80 dark:text-white/80 hover:bg-[#11140F]/14 dark:hover:bg-white/[0.16]'
                  : 'opacity-0 scale-95 pointer-events-none'
              }`}
              aria-hidden={!expanded}
              tabIndex={expanded ? 0 : -1}
            >
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Collapse</span>
            </button>
            <Link
              href="/changelog"
              className="text-[12px] font-semibold text-[#007A52] dark:text-[#00E9A3] hover:underline inline-flex items-center gap-1"
            >
              <span>Full changelog</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Front card + smoothly animated stacked cards below */}
        <div className="relative">
          {/* Decreasing-width backing cards peeking cleanly underneath when closed; fade smoothly away when opened */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 sm:inset-x-14 top-6 bottom-[2px] rounded-[24px] border border-[#11140F]/10 dark:border-white/[0.12] bg-[#ECEFEA] dark:bg-[#0B100D] shadow-sm transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              opacity: expanded ? 0 : 1,
              transform: expanded ? 'translate3d(0, 14px, 0) scale(0.95)' : 'translate3d(0, 0, 0) scale(1)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-5 sm:inset-x-7 top-3 bottom-[14px] rounded-[24px] border border-[#11140F]/12 dark:border-white/[0.16] bg-[#F2F5F1] dark:bg-[#0F1612] shadow-md transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              opacity: expanded ? 0 : 1,
              transform: expanded ? 'translate3d(0, 8px, 0) scale(0.97)' : 'translate3d(0, 0, 0) scale(1)',
            }}
          />

          {/* Lead (front) notification card — clicking toggles open/close */}
          {items[0] && (
            <div
              role="button"
              tabIndex={0}
              aria-expanded={expanded}
              onClick={() => setExpanded((prev) => !prev)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setExpanded((prev) => !prev);
                }
              }}
              className="relative z-20 w-full rounded-[24px] border border-[#11140F]/14 dark:border-white/[0.18] bg-white/95 dark:bg-[#131B16]/95 backdrop-blur-xl px-5 sm:px-6 py-4 sm:py-5 cursor-pointer shadow-[0_18px_42px_rgba(0,0,0,0.1)] dark:shadow-[0_22px_50px_rgba(0,0,0,0.62)] hover:border-[#007A52]/40 dark:hover:border-[#00E9A3]/45 transition-all duration-300"
            >
              <div className="flex items-start gap-3.5 sm:gap-4">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-[#007A52] to-[#00E9A3] text-[#05120C] flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                  <Sparkles className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13.5px] sm:text-[15px] font-bold text-[#11140F] dark:text-white truncate">
                      {items[0].title}
                    </span>
                    <span className="text-[11px] font-mono text-[#11140F]/45 dark:text-white/45 shrink-0 whitespace-nowrap">
                      {items[0].timeAgo}
                    </span>
                  </div>
                  <p className="mt-1 text-[12.5px] sm:text-[13.5px] leading-relaxed text-[#11140F]/68 dark:text-white/65">
                    {items[0].summary}
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-semibold text-[#007A52] dark:text-[#00E9A3]">
                      {expanded
                        ? 'Click outside or tap here to fold ↑'
                        : `Tap to fan out ${items.length - 1} stacked updates ↓`}
                    </span>
                    {items[0].href && items[0].ctaLabel && (
                      <Link
                        href={items[0].href}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#007A52] dark:text-[#00E9A3] hover:underline"
                      >
                        <span>{items[0].ctaLabel}</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Stacked cards smoothly expanding / collapsing via CSS grid-template-rows (0fr <-> 1fr) */}
          <div
            className="grid transition-[grid-template-rows,margin-top] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              gridTemplateRows: expanded ? '1fr' : '0fr',
              marginTop: expanded ? '12px' : '0px',
            }}
            aria-hidden={!expanded}
          >
            <div className="overflow-hidden min-h-0">
              <div className="flex flex-col gap-3 pb-1">
                {items.slice(1).map((item, idx) => (
                  <div
                    key={item.id}
                    className="w-full rounded-[24px] border border-[#11140F]/12 dark:border-white/[0.15] bg-white/95 dark:bg-[#131B16]/95 backdrop-blur-xl px-5 sm:px-6 py-4 sm:py-5 shadow-[0_10px_28px_rgba(0,0,0,0.07)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.48)] hover:border-[#007A52]/35 dark:hover:border-[#00E9A3]/35 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{
                      opacity: expanded ? 1 : 0,
                      transform: expanded
                        ? 'translate3d(0, 0, 0) scale(1)'
                        : `translate3d(0, -${18 + idx * 10}px, 0) scale(${0.96 - idx * 0.025})`,
                      transitionDelay: expanded ? `${idx * 65}ms` : `${(items.length - 2 - idx) * 35}ms`,
                    }}
                  >
                    <div className="flex items-start gap-3.5 sm:gap-4">
                      <div className="w-10 h-10 rounded-2xl bg-[#007A52]/10 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] flex items-center justify-center shrink-0 mt-0.5">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[13.5px] sm:text-[14.5px] font-bold text-[#11140F] dark:text-white truncate">
                            {item.title}
                          </span>
                          <span className="text-[11px] font-mono text-[#11140F]/45 dark:text-white/45 shrink-0 whitespace-nowrap">
                            {item.timeAgo}
                          </span>
                        </div>
                        <p className="mt-1 text-[12.5px] sm:text-[13px] leading-relaxed text-[#11140F]/68 dark:text-white/65">
                          {item.summary}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#11140F]/8 dark:border-white/[0.08]">
                          <span className="text-[10.5px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#007A52]/10 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] font-semibold">
                            {item.category} · {item.version}
                          </span>
                          {item.href && item.ctaLabel && (
                            <Link
                              href={item.href}
                              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#007A52] dark:text-[#00E9A3] hover:underline"
                            >
                              <span>{item.ctaLabel}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Reserve subtle peek height cleanly when closed */}
          <div
            aria-hidden="true"
            className="transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ height: expanded ? '0px' : '26px' }}
          />
        </div>
      </div>
    </section>
  );
}
