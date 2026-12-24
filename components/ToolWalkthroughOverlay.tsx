'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  HelpCircle,
  Minus,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DEFAULT_SNARKY_LINES,
  IDLE_RESUME_MS,
  TOOL_TOURS,
  type TourChoice,
  type TourStep,
  type TourToolId,
} from '@/lib/tours/definitions';

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
  radius: number;
}

function findFirstVisibleElement(selectorList: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const parts = selectorList
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const sel of parts) {
    try {
      const nodes = document.querySelectorAll<HTMLElement>(sel);
      for (const node of Array.from(nodes)) {
        const rect = node.getBoundingClientRect();
        const style = window.getComputedStyle(node);
        if (
          rect.width >= 8 &&
          rect.height >= 8 &&
          style.display !== 'none' &&
          style.visibility !== 'hidden' &&
          parseFloat(style.opacity || '1') > 0.05
        ) {
          return node;
        }
      }
    } catch {
      // Ignore invalid selector fragments
    }
  }
  return null;
}

export function HowItWorksButton({
  toolId,
  className = '',
  label = 'How it works',
}: {
  toolId: TourToolId;
  className?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const tour = TOOL_TOURS[toolId] || TOOL_TOURS.all;

  return (
    <>
      <button
        type="button"
        data-tour="how-it-works-btn"
        onClick={() => setOpen(true)}
        className={`h-8 px-2.5 sm:px-3 rounded-lg border border-border bg-surface-1 hover:bg-surface-2 text-xs font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${className}`}
        title={`Interactive live walkthrough for ${tour.label}`}
      >
        <HelpCircle className="w-3.5 h-3.5 text-brand shrink-0" />
        <span className="hidden xs:inline">{label}</span>
      </button>

      {open && <ToolWalkthroughOverlay toolId={toolId} onClose={() => setOpen(false)} />}
    </>
  );
}

/**
 * Deep, live full-screen spotlight walkthrough overlay:
 * - 4 blurred scrim panels carve an open, unblurred, clickable & typeable cutout
 *   matching the exact live DOM element's border-radius (never a screenshot or oval).
 * - Branching choices (e.g. Restaurant / Jewelry / Product Shop / Custom) click the real
 *   preset button inside the live modal and tailor every subsequent step's copy.
 * - "Minimize / Free edit" clears all blur so users can edit any field freely; after
 *   10 seconds idle, the tour pops right back up with a playful nudge ("Done editing? Try publishing.").
 */
export default function ToolWalkthroughOverlay({
  toolId,
  onClose,
}: {
  toolId: TourToolId;
  onClose: () => void;
}) {
  const tour = TOOL_TOURS[toolId] || TOOL_TOURS.all;
  const [stepIdx, setStepIdx] = useState(0);
  const [branchId, setBranchId] = useState<string | null>(null);
  const [minimized, setMinimized] = useState(false);
  const [snarkyBanner, setSnarkyBanner] = useState<string | null>(null);
  const [snarkyCount, setSnarkyCount] = useState(0);
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [waitingForTarget, setWaitingForTarget] = useState(false);
  const [viewport, setViewport] = useState({ w: 1280, h: 720 });
  const targetElRef = useRef<HTMLElement | null>(null);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasEditedWhileMinimizedRef = useRef(false);

  const rawStep: TourStep = tour.steps[stepIdx] || tour.steps[0];
  const branchOverride =
    branchId && rawStep.branchOverrides ? rawStep.branchOverrides[branchId] : undefined;
  const activeTitle = branchOverride?.title || rawStep.title;
  const activeInstruction = branchOverride?.instruction || rawStep.instruction;
  const activeActionLabel = branchOverride?.actionLabel || rawStep.actionLabel;
  const activeTip = branchOverride?.tip || rawStep.tip;

  const isFirst = stepIdx === 0;
  const isLast = stepIdx >= tour.steps.length - 1;

  const measureTarget = useCallback(() => {
    if (typeof window === 'undefined' || minimized) return null;
    setViewport({ w: window.innerWidth, h: window.innerHeight });

    const el = findFirstVisibleElement(rawStep.selector);
    targetElRef.current = el;
    if (!el) {
      setTargetRect(null);
      return null;
    }

    const r = el.getBoundingClientRect();
    const cs = window.getComputedStyle(el);
    const parsedRadius = parseFloat(cs.borderTopLeftRadius || '12');
    const pad = 4;
    const clampedRadius = Math.max(
      8,
      Math.min(20, Number.isFinite(parsedRadius) ? parsedRadius + 2 : 12)
    );

    const box: RectBox = {
      top: Math.max(4, r.top - pad),
      left: Math.max(4, r.left - pad),
      width: Math.min(window.innerWidth - 8, r.width + pad * 2),
      height: Math.min(window.innerHeight - 8, r.height + pad * 2),
      radius: clampedRadius,
    };
    setTargetRect(box);
    return el;
  }, [rawStep.selector, minimized]);

  // Keep spotlight synced across scroll, resize, modal animations, and DOM mutations
  useEffect(() => {
    if (minimized) {
      setTargetRect(null);
      return;
    }

    let cancelled = false;
    let pollAttempts = 0;

    const locateAndScroll = () => {
      const el = findFirstVisibleElement(rawStep.selector);
      if (el) {
        setWaitingForTarget(false);
        const r = el.getBoundingClientRect();
        if (r.top < 64 || r.bottom > window.innerHeight - 64) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        }
        measureTarget();
        return true;
      }
      setTargetRect(null);
      setWaitingForTarget(true);
      return false;
    };

    locateAndScroll();

    const interval = window.setInterval(() => {
      if (cancelled) return;
      pollAttempts += 1;
      const found = locateAndScroll();
      if (found && pollAttempts >= 6) {
        window.clearInterval(interval);
      }
      if (pollAttempts > 40) {
        window.clearInterval(interval);
        setWaitingForTarget(false);
      }
    }, 120);

    const observer = new MutationObserver(() => {
      if (!cancelled) measureTarget();
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });

    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      observer.disconnect();
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [rawStep, minimized, measureTarget]);

  // 10-second idle auto-resume with snarky nudge when minimized for free editing!
  useEffect(() => {
    if (!minimized) {
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      return;
    }

    const scheduleWakeup = () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      idleTimerRef.current = setTimeout(() => {
        const pool =
          tour.snarkyResumeLines && tour.snarkyResumeLines.length > 0
            ? tour.snarkyResumeLines
            : DEFAULT_SNARKY_LINES;
        const line = pool[snarkyCount % pool.length];
        setSnarkyCount((c) => c + 1);
        setSnarkyBanner(
          hasEditedWhileMinimizedRef.current
            ? line
            : 'Take your time — ready to continue where we left off?'
        );
        hasEditedWhileMinimizedRef.current = false;
        setMinimized(false);
      }, IDLE_RESUME_MS);
    };

    const onActivity = (e: Event) => {
      if (e.type === 'input' || e.type === 'change' || e.type === 'keydown') {
        hasEditedWhileMinimizedRef.current = true;
      }
      scheduleWakeup();
    };

    scheduleWakeup();
    window.addEventListener('input', onActivity, true);
    window.addEventListener('change', onActivity, true);
    window.addEventListener('keydown', onActivity, true);
    window.addEventListener('pointerdown', onActivity, true);
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      window.removeEventListener('input', onActivity, true);
      window.removeEventListener('change', onActivity, true);
      window.removeEventListener('keydown', onActivity, true);
      window.removeEventListener('pointerdown', onActivity, true);
    };
  }, [minimized, tour.snarkyResumeLines, snarkyCount]);

  // Auto-advance when the user clicks the highlighted real trigger button directly
  useEffect(() => {
    if (minimized || !rawStep.advanceOnClick || isLast) return;
    const handleGlobalClick = (e: MouseEvent) => {
      const el = targetElRef.current;
      if (!el) return;
      const clicked = e.target as Node | null;
      if (clicked && (el === clicked || el.contains(clicked))) {
        window.setTimeout(() => {
          setSnarkyBanner(null);
          setStepIdx((i) => Math.min(tour.steps.length - 1, i + 1));
        }, 160);
      }
    };
    document.addEventListener('click', handleGlobalClick, true);
    return () => document.removeEventListener('click', handleGlobalClick, true);
  }, [minimized, rawStep.advanceOnClick, isLast, tour.steps.length]);

  const handleNext = useCallback(() => {
    setSnarkyBanner(null);
    if (isLast) {
      onClose();
      return;
    }
    if (rawStep.autoClickOnNext && targetElRef.current) {
      targetElRef.current.click();
      window.setTimeout(() => {
        setStepIdx((i) => Math.min(tour.steps.length - 1, i + 1));
      }, 150);
      return;
    }
    setStepIdx((i) => Math.min(tour.steps.length - 1, i + 1));
  }, [isLast, onClose, rawStep.autoClickOnNext, tour.steps.length]);

  const handleSelectChoice = (choice: TourChoice) => {
    setBranchId(choice.id);
    setSnarkyBanner(null);
    if (choice.clickSelector) {
      const btn = findFirstVisibleElement(choice.clickSelector);
      if (btn) btn.click();
    }
    if (!isLast) {
      window.setTimeout(() => {
        setStepIdx((i) => Math.min(tour.steps.length - 1, i + 1));
      }, 140);
    }
  };

  useEffect(() => {
    if (minimized) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        handleNext();
      } else if (e.key === 'ArrowLeft' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        setSnarkyBanner(null);
        setStepIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [minimized, handleNext, onClose]);

  // Minimized pill: zero blur, 100% free editing across the entire modal/page!
  if (minimized) {
    return (
      <div className="fixed bottom-4 right-4 z-[95] flex items-center gap-2 rounded-full border border-[#34D399]/40 bg-[#0F1411]/95 text-white px-3.5 py-2 shadow-2xl backdrop-blur-md">
        <span className="w-2 h-2 rounded-full bg-[#34D399] animate-pulse shrink-0" />
        <span className="text-xs font-medium whitespace-nowrap">
          Free edit · {stepIdx + 1}/{tour.steps.length}
        </span>
        <button
          type="button"
          onClick={() => {
            setSnarkyBanner(null);
            setMinimized(false);
          }}
          className="ml-1 h-6 px-2.5 rounded-full bg-[#34D399] text-[#06110C] text-[11px] font-bold inline-flex items-center gap-1 hover:opacity-90 cursor-pointer"
        >
          <Play className="w-2.5 h-2.5 fill-current" />
          <span>Resume</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close tour"
          className="p-0.5 rounded-full text-white/50 hover:text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  // Smart floating tooltip positioning beside the real highlighted control
  const cardWidth = Math.min(368, viewport.w - 24);
  const estCardHeight = rawStep.choices ? 290 : snarkyBanner ? 245 : 205;
  let cardStyle: React.CSSProperties = {
    left: Math.max(12, (viewport.w - cardWidth) / 2),
    bottom: 20,
    width: cardWidth,
  };

  if (targetRect) {
    const spaceBelow = viewport.h - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;
    const spaceRight = viewport.w - (targetRect.left + targetRect.width);
    const spaceLeft = targetRect.left;

    if (spaceBelow >= estCardHeight + 16) {
      const left = Math.max(12, Math.min(viewport.w - cardWidth - 12, targetRect.left));
      cardStyle = { top: targetRect.top + targetRect.height + 14, left, width: cardWidth };
    } else if (spaceAbove >= estCardHeight + 16) {
      const left = Math.max(12, Math.min(viewport.w - cardWidth - 12, targetRect.left));
      cardStyle = { top: Math.max(12, targetRect.top - estCardHeight - 14), left, width: cardWidth };
    } else if (spaceRight >= cardWidth + 24) {
      cardStyle = {
        top: Math.max(12, Math.min(viewport.h - estCardHeight - 12, targetRect.top)),
        left: targetRect.left + targetRect.width + 14,
        width: cardWidth,
      };
    } else if (spaceLeft >= cardWidth + 24) {
      cardStyle = {
        top: Math.max(12, Math.min(viewport.h - estCardHeight - 12, targetRect.top)),
        left: Math.max(12, targetRect.left - cardWidth - 14),
        width: cardWidth,
      };
    } else {
      cardStyle = {
        left: Math.max(12, (viewport.w - cardWidth) / 2),
        bottom: 16,
        width: cardWidth,
      };
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label={`${tour.label} walkthrough`}
      className="fixed inset-0 z-[90] pointer-events-none"
    >
      {/* 4 blurred scrim panels forming an open, unblurred, CLICKABLE & TYPEABLE cutout */}
      {targetRect ? (
        <>
          <div
            style={{ top: 0, left: 0, right: 0, height: targetRect.top }}
            className="fixed bg-black/50 backdrop-blur-[3px] pointer-events-auto transition-all duration-150"
          />
          <div
            style={{ top: targetRect.top + targetRect.height, left: 0, right: 0, bottom: 0 }}
            className="fixed bg-black/50 backdrop-blur-[3px] pointer-events-auto transition-all duration-150"
          />
          <div
            style={{ top: targetRect.top, left: 0, width: targetRect.left, height: targetRect.height }}
            className="fixed bg-black/50 backdrop-blur-[3px] pointer-events-auto transition-all duration-150"
          />
          <div
            style={{
              top: targetRect.top,
              left: targetRect.left + targetRect.width,
              right: 0,
              height: targetRect.height,
            }}
            className="fixed bg-black/50 backdrop-blur-[3px] pointer-events-auto transition-all duration-150"
          />

          {/* Tight rounded highlight frame matching element's actual borderRadius */}
          <div
            style={{
              top: targetRect.top,
              left: targetRect.left,
              width: targetRect.width,
              height: targetRect.height,
              borderRadius: `${targetRect.radius}px`,
              boxShadow: '0 0 0 2px #34D399, 0 0 22px rgba(52, 211, 153, 0.42)',
            }}
            className="fixed pointer-events-none transition-all duration-150 z-[92]"
          />
        </>
      ) : (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-[2px] pointer-events-auto" />
      )}

      {/* Compact Floating Walkthrough Card */}
      <div
        style={cardStyle}
        className="fixed z-[95] pointer-events-auto rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#111512] text-[#11140F] dark:text-white shadow-2xl p-4 space-y-2.5 transition-all duration-150"
      >
        {snarkyBanner && (
          <div className="flex items-start gap-2 rounded-lg border border-[#34D399]/35 bg-[#34D399]/12 px-2.5 py-2 text-[12px] font-medium text-[#123828] dark:text-[#A7F3D0]">
            <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#2F6B4F] dark:text-[#34D399]" />
            <div className="flex-1 space-y-1">
              <span>{snarkyBanner}</span>
              {!isLast && (
                <button
                  type="button"
                  onClick={() => {
                    setSnarkyBanner(null);
                    setStepIdx(tour.steps.length - 1);
                  }}
                  className="block text-[11px] font-bold underline underline-offset-2 text-[#2F6B4F] dark:text-[#34D399] cursor-pointer"
                >
                  Jump to final step →
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5 min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#2F6B4F] dark:text-[#34D399] font-semibold">
              Step {stepIdx + 1} of {tour.steps.length}
              {activeActionLabel ? ` · ${activeActionLabel}` : ''}
              {branchId ? ` · ${branchId}` : ''}
            </p>
            <h3 className="text-[14.5px] font-bold leading-snug">{activeTitle}</h3>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              data-tour="minimize-tour-btn"
              onClick={() => setMinimized(true)}
              title="Minimize to edit any field freely (returns after 10s idle)"
              aria-label="Minimize tour to edit freely"
              className="p-1 rounded-lg text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Skip walkthrough"
              className="p-1 rounded-lg text-[#11140F]/45 dark:text-white/45 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <p className="text-[12.5px] leading-relaxed text-[#11140F]/75 dark:text-white/75">
          {waitingForTarget && !targetRect ? 'Waiting for control to open…' : activeInstruction}
        </p>

        {activeTip && (
          <p className="text-[11.5px] text-[#2F6B4F] dark:text-[#6EE7B7] bg-[#2F6B4F]/6 dark:bg-[#34D399]/8 rounded-lg px-2.5 py-1.5 leading-snug">
            {activeTip}
          </p>
        )}

        {/* Branch selector pills (e.g. Restaurant / Jewelry / Product Shop / Custom) */}
        {rawStep.choices && rawStep.choices.length > 0 && (
          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
            {rawStep.choices.map((choice) => {
              const selected = branchId === choice.id;
              return (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => handleSelectChoice(choice)}
                  className={`text-left rounded-lg border px-2.5 py-2 transition-all cursor-pointer ${
                    selected
                      ? 'border-[#34D399] bg-[#34D399]/12 text-[#11140F] dark:text-white'
                      : 'border-[#11140F]/12 dark:border-white/12 hover:bg-[#11140F]/[0.03] dark:hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="text-[11.5px] font-semibold leading-tight">{choice.label}</div>
                  <div className="text-[10px] text-[#11140F]/55 dark:text-white/55 leading-tight mt-0.5 line-clamp-2">
                    {choice.description}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="text-[11.5px] font-medium text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
            >
              Skip
            </button>
            <button
              type="button"
              onClick={() => setMinimized(true)}
              className="text-[11px] font-medium text-[#2F6B4F] dark:text-[#34D399] hover:underline cursor-pointer"
            >
              Edit freely
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <button
                type="button"
                onClick={() => {
                  setSnarkyBanner(null);
                  setStepIdx((i) => Math.max(0, i - 1));
                }}
                className="h-8 px-2.5 rounded-lg border border-[#11140F]/15 dark:border-white/15 text-xs font-medium inline-flex items-center gap-1 hover:bg-[#11140F]/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleNext}
              className="h-8 px-3 rounded-lg bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#06110C] text-xs font-semibold inline-flex items-center gap-1 hover:opacity-90 cursor-pointer"
            >
              <span>
                {isLast
                  ? 'Done'
                  : rawStep.autoClickOnNext && !waitingForTarget
                  ? 'Open & Next'
                  : rawStep.optional
                  ? 'Next'
                  : 'Next'}
              </span>
              {isLast ? <Check className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Minimal step progress dots */}
        <div className="flex items-center justify-center gap-1 pt-0.5 flex-wrap">
          {tour.steps.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Step ${idx + 1}`}
              onClick={() => {
                setSnarkyBanner(null);
                setStepIdx(idx);
              }}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === stepIdx
                  ? 'w-5 bg-[#2F6B4F] dark:bg-[#34D399]'
                  : 'w-1.5 bg-[#11140F]/20 dark:bg-white/20'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
