'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, HelpCircle, X } from 'lucide-react';
import { TOOL_TOURS, type TourStep, type TourToolId } from '@/lib/tours/definitions';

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
 * Real full-screen live canvas spotlight walkthrough.
 * - Uses 4 crisp blurred backdrop panes surrounding the exact live DOM element,
 *   leaving the real button/input unblurred, razor-sharp, AND fully interactive.
 * - Wraps the target with a tight rounded-lg/xl emerald border matching its real
 *   borderRadius — NEVER a static screenshot or random oval.
 * - Supports click-through directly on real "Create / New" buttons to open real
 *   modals, then automatically slides the spotlight onto the modal's live inputs.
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
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [waitingForTarget, setWaitingForTarget] = useState(false);
  const [viewport, setViewport] = useState({ w: 1280, h: 720 });
  const targetElRef = useRef<HTMLElement | null>(null);

  const step: TourStep = tour.steps[stepIdx] || tour.steps[0];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx >= tour.steps.length - 1;

  const measureTarget = useCallback(() => {
    if (typeof window === 'undefined') return null;
    setViewport({ w: window.innerWidth, h: window.innerHeight });

    const el = findFirstVisibleElement(step.selector);
    targetElRef.current = el;
    if (!el) {
      setTargetRect(null);
      return null;
    }

    const r = el.getBoundingClientRect();
    const cs = window.getComputedStyle(el);
    const parsedRadius = parseFloat(cs.borderTopLeftRadius || '12');
    const pad = 4;
    const clampedRadius = Math.max(8, Math.min(20, Number.isFinite(parsedRadius) ? parsedRadius + 2 : 12));

    const box: RectBox = {
      top: Math.max(4, r.top - pad),
      left: Math.max(4, r.left - pad),
      width: Math.min(window.innerWidth - 8, r.width + pad * 2),
      height: Math.min(window.innerHeight - 8, r.height + pad * 2),
      radius: clampedRadius,
    };
    setTargetRect(box);
    return el;
  }, [step.selector]);

  // Track element position across scroll, resize, modal animations, and DOM mutations
  useEffect(() => {
    let cancelled = false;
    let pollAttempts = 0;

    const locateAndScroll = () => {
      const el = findFirstVisibleElement(step.selector);
      if (el) {
        setWaitingForTarget(false);
        // Only scroll if outside comfortable viewport bounds
        const r = el.getBoundingClientRect();
        if (r.top < 60 || r.bottom > window.innerHeight - 60) {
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
        // Keep measuring occasionally in case modal animates or resizes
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
  }, [step, measureTarget]);

  // Auto-advance when user ACTUALLY clicks the highlighted real button (e.g. "Create vCard")
  useEffect(() => {
    if (!step.advanceOnClick || isLast) return;
    const handleGlobalClick = (e: MouseEvent) => {
      const el = targetElRef.current;
      if (!el) return;
      const clicked = e.target as Node | null;
      if (clicked && (el === clicked || el.contains(clicked))) {
        window.setTimeout(() => {
          setStepIdx((i) => Math.min(tour.steps.length - 1, i + 1));
        }, 160);
      }
    };
    document.addEventListener('click', handleGlobalClick, true);
    return () => document.removeEventListener('click', handleGlobalClick, true);
  }, [step.advanceOnClick, isLast, tour.steps.length]);

  const handleNext = useCallback(() => {
    if (isLast) {
      onClose();
      return;
    }
    // If current step is a trigger button (e.g. "+ New Business Profile") and user pressed Next,
    // click the real button so the modal actually opens for the next step!
    if (step.autoClickOnNext && targetElRef.current) {
      targetElRef.current.click();
      window.setTimeout(() => {
        setStepIdx((i) => Math.min(tour.steps.length - 1, i + 1));
      }, 140);
      return;
    }
    setStepIdx((i) => Math.min(tour.steps.length - 1, i + 1));
  }, [isLast, onClose, step.autoClickOnNext, tour.steps.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        setStepIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, onClose]);

  // Smart floating tooltip positioning beside the real highlighted rounded rectangle
  const cardWidth = Math.min(340, viewport.w - 24);
  const estCardHeight = 190;
  let cardStyle: React.CSSProperties = {
    left: Math.max(12, (viewport.w - cardWidth) / 2),
    bottom: 24,
    width: cardWidth,
  };

  if (targetRect) {
    const spaceBelow = viewport.h - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;
    const spaceRight = viewport.w - (targetRect.left + targetRect.width);
    const spaceLeft = targetRect.left;

    if (spaceBelow >= estCardHeight + 16) {
      const left = Math.max(12, Math.min(viewport.w - cardWidth - 12, targetRect.left));
      cardStyle = {
        top: targetRect.top + targetRect.height + 14,
        left,
        width: cardWidth,
      };
    } else if (spaceAbove >= estCardHeight + 16) {
      const left = Math.max(12, Math.min(viewport.w - cardWidth - 12, targetRect.left));
      cardStyle = {
        top: Math.max(12, targetRect.top - estCardHeight - 14),
        left,
        width: cardWidth,
      };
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
      {/* 4 blurred scrim panels forming an open, unblurred, CLICKABLE cutout over the real target */}
      {targetRect ? (
        <>
          {/* Top blur strip */}
          <div
            style={{
              top: 0,
              left: 0,
              right: 0,
              height: targetRect.top,
            }}
            className="fixed bg-black/50 backdrop-blur-[3px] pointer-events-auto transition-all duration-150"
          />
          {/* Bottom blur strip */}
          <div
            style={{
              top: targetRect.top + targetRect.height,
              left: 0,
              right: 0,
              bottom: 0,
            }}
            className="fixed bg-black/50 backdrop-blur-[3px] pointer-events-auto transition-all duration-150"
          />
          {/* Left blur strip */}
          <div
            style={{
              top: targetRect.top,
              left: 0,
              width: targetRect.left,
              height: targetRect.height,
            }}
            className="fixed bg-black/50 backdrop-blur-[3px] pointer-events-auto transition-all duration-150"
          />
          {/* Right blur strip */}
          <div
            style={{
              top: targetRect.top,
              left: targetRect.left + targetRect.width,
              right: 0,
              height: targetRect.height,
            }}
            className="fixed bg-black/50 backdrop-blur-[3px] pointer-events-auto transition-all duration-150"
          />

          {/* Tight rounded-lg / rounded-xl emerald highlight frame — pointer-events-none so the real control stays clickable! */}
          <div
            style={{
              top: targetRect.top,
              left: targetRect.left,
              width: targetRect.width,
              height: targetRect.height,
              borderRadius: `${targetRect.radius}px`,
              boxShadow: '0 0 0 2px #34D399, 0 0 22px rgba(52, 211, 153, 0.45)',
            }}
            className="fixed pointer-events-none transition-all duration-150 z-[92]"
          />
        </>
      ) : (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-[2px] pointer-events-auto" />
      )}

      {/* Compact Floating Instruction Card */}
      <div
        style={cardStyle}
        className="fixed z-[95] pointer-events-auto rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#111512] text-[#11140F] dark:text-white shadow-2xl p-4 space-y-2.5 transition-all duration-150"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5 min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#2F6B4F] dark:text-[#34D399] font-semibold">
              Step {stepIdx + 1} of {tour.steps.length}
              {step.actionLabel ? ` · ${step.actionLabel}` : ''}
            </p>
            <h3 className="text-[14.5px] font-bold leading-snug">{step.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Skip walkthrough"
            className="p-1 rounded-lg text-[#11140F]/45 dark:text-white/45 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[12.5px] leading-relaxed text-[#11140F]/75 dark:text-white/75">
          {waitingForTarget && !targetRect
            ? 'Opening the next control…'
            : step.instruction}
        </p>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="text-[11.5px] font-medium text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
          >
            Skip tour
          </button>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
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
              <span>{isLast ? 'Done' : step.autoClickOnNext && !waitingForTarget ? 'Open & Next' : 'Next'}</span>
              {isLast ? <Check className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Minimal progress dots */}
        <div className="flex items-center justify-center gap-1 pt-0.5">
          {tour.steps.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Step ${idx + 1}`}
              onClick={() => setStepIdx(idx)}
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
