'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  HelpCircle,
  Monitor,
  X,
} from 'lucide-react';
import { TOOL_TOURS, type TourStep, type TourToolId } from '@/lib/tours/definitions';

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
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
        if (rect.width >= 8 && rect.height >= 8) {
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
        title={`Interactive walkthrough for ${tour.label}`}
      >
        <HelpCircle className="w-3.5 h-3.5 text-brand shrink-0" />
        <span className="hidden xs:inline">{label}</span>
      </button>

      {open && (
        <ToolWalkthroughOverlay
          toolId={toolId}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

export default function ToolWalkthroughOverlay({
  toolId,
  onClose,
}: {
  toolId: TourToolId;
  onClose: () => void;
}) {
  const tour = TOOL_TOURS[toolId] || TOOL_TOURS.all;
  const [stepIdx, setStepIdx] = useState(0);
  const [mode, setMode] = useState<'live' | 'screenshot'>('live');
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [viewport, setViewport] = useState({ w: 1280, h: 720 });
  const [imgFailed, setImgFailed] = useState(false);

  const step: TourStep = tour.steps[stepIdx] || tour.steps[0];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx >= tour.steps.length - 1;

  const measureTarget = useCallback(() => {
    if (typeof window === 'undefined') return;
    setViewport({ w: window.innerWidth, h: window.innerHeight });

    if (mode !== 'live') {
      setTargetRect(null);
      return;
    }

    const el = findFirstVisibleElement(step.selector);
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const pad = 8;
    setTargetRect({
      top: Math.max(4, r.top - pad),
      left: Math.max(4, r.left - pad),
      width: Math.min(window.innerWidth - 8, r.width + pad * 2),
      height: Math.min(window.innerHeight - 8, r.height + pad * 2),
    });
  }, [mode, step.selector]);

  useEffect(() => {
    setImgFailed(false);
    if (mode !== 'live') {
      setTargetRect(null);
      return;
    }

    const el = findFirstVisibleElement(step.selector);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
    const timer = window.setTimeout(measureTarget, 260);
    measureTarget();

    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [step, mode, measureTarget]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        if (isLast) onClose();
        else setStepIdx((i) => Math.min(tour.steps.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setStepIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLast, onClose, tour.steps.length]);

  const showScreenshotFrame =
    Boolean(step.screenshot) && !imgFailed && (mode === 'screenshot' || !targetRect);

  // Position floating callout card cleanly away from the spotlighted target
  const cardWidth = Math.min(360, viewport.w - 32);
  let cardStyle: React.CSSProperties = {
    left: Math.max(16, (viewport.w - cardWidth) / 2),
    top: Math.max(24, (viewport.h - 240) / 2),
    width: cardWidth,
  };

  if (targetRect && !showScreenshotFrame) {
    const spaceBelow = viewport.h - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;
    const placeBelow = spaceBelow >= 210 || spaceBelow >= spaceAbove;
    const rawLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
    const clampedLeft = Math.max(16, Math.min(viewport.w - cardWidth - 16, rawLeft));
    const topPos = placeBelow
      ? Math.min(viewport.h - 230, targetRect.top + targetRect.height + 18)
      : Math.max(16, targetRect.top - 220);

    cardStyle = {
      left: clampedLeft,
      top: topPos,
      width: cardWidth,
    };
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${tour.label} walkthrough`}
      className="fixed inset-0 z-[90]"
    >
      {/* Dim backdrop with real SVG spotlight cutout */}
      {!showScreenshotFrame && targetRect ? (
        <svg
          className="fixed inset-0 w-full h-full pointer-events-auto"
          viewBox={`0 0 ${viewport.w} ${viewport.h}`}
          onClick={onClose}
        >
          <defs>
            <mask id="dqr-tour-mask">
              <rect x="0" y="0" width={viewport.w} height={viewport.h} fill="white" />
              <rect
                x={targetRect.left}
                y={targetRect.top}
                width={targetRect.width}
                height={targetRect.height}
                rx="14"
                fill="black"
              />
            </mask>
          </defs>
          <rect
            x="0"
            y="0"
            width={viewport.w}
            height={viewport.h}
            fill="rgba(5, 8, 6, 0.72)"
            mask="url(#dqr-tour-mask)"
          />
          {/* Glowing hand-drawn-feel spotlight circle/ring */}
          <rect
            x={targetRect.left - 3}
            y={targetRect.top - 3}
            width={targetRect.width + 6}
            height={targetRect.height + 6}
            rx="16"
            fill="none"
            stroke="#34D399"
            strokeWidth="3"
          />
          <rect
            x={targetRect.left - 7}
            y={targetRect.top - 7}
            width={targetRect.width + 14}
            height={targetRect.height + 14}
            rx="20"
            fill="none"
            stroke="rgba(52, 211, 153, 0.45)"
            strokeWidth="1.5"
            strokeDasharray="6 5"
          />
        </svg>
      ) : (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
          onClick={onClose}
        />
      )}

      {/* Annotated Real Screenshot Frame Mode (also fallback when target isn't mounted) */}
      {showScreenshotFrame && step.screenshot ? (
        <div className="fixed inset-0 flex items-center justify-center p-4 pointer-events-none">
          <div className="pointer-events-auto w-full max-w-4xl rounded-2xl border border-white/15 bg-[#0D100E] text-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#34D399]">
                  {tour.label} &middot; Step {stepIdx + 1} of {tour.steps.length}
                </p>
                <h3 className="text-sm sm:text-base font-semibold truncate">{step.title}</h3>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {findFirstVisibleElement(step.selector) && (
                  <button
                    type="button"
                    onClick={() => setMode('live')}
                    className="h-7 px-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Monitor className="w-3 h-3" />
                    <span>Live highlight</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Skip tour"
                  className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Real screenshot with circled SVG hotspot & callout label */}
            <div className="relative bg-black overflow-hidden flex-1 min-h-[220px]">
              <img
                src={step.screenshot.src}
                alt={step.screenshot.alt}
                onError={() => setImgFailed(true)}
                className="w-full h-full max-h-[55vh] object-contain mx-auto block"
              />
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                <ellipse
                  cx={step.screenshot.hotspot.x + step.screenshot.hotspot.w / 2}
                  cy={step.screenshot.hotspot.y + step.screenshot.hotspot.h / 2}
                  rx={Math.max(4, step.screenshot.hotspot.w / 2 + 1.5)}
                  ry={Math.max(4, step.screenshot.hotspot.h / 2 + 1.8)}
                  fill="rgba(52, 211, 153, 0.14)"
                  stroke="#34D399"
                  strokeWidth="0.7"
                />
              </svg>
              {step.screenshot.hotspot.callout && (
                <div
                  style={{
                    left: `${Math.min(72, Math.max(4, step.screenshot.hotspot.x))}%`,
                    top: `${Math.min(82, Math.max(4, step.screenshot.hotspot.y + step.screenshot.hotspot.h + 2))}%`,
                  }}
                  className="absolute px-2.5 py-1 rounded-full bg-[#34D399] text-[#06110C] font-mono text-[10.5px] font-bold shadow-lg whitespace-nowrap"
                >
                  {stepIdx + 1}. {step.screenshot.hotspot.callout}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-[13px] text-white/80 leading-relaxed max-w-xl">
                {step.instruction}
              </p>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-2.5 py-1.5 text-xs text-white/55 hover:text-white cursor-pointer"
                >
                  Skip
                </button>
                {!isFirst && (
                  <button
                    type="button"
                    onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                    className="h-8 px-3 rounded-lg border border-white/15 text-xs font-medium inline-flex items-center gap-1 hover:bg-white/10 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (isLast) onClose();
                    else setStepIdx((i) => i + 1);
                  }}
                  className="h-8 px-3.5 rounded-lg bg-[#34D399] text-[#06110C] text-xs font-semibold inline-flex items-center gap-1 hover:opacity-90 cursor-pointer"
                >
                  <span>{isLast ? 'Done' : 'Next'}</span>
                  {isLast ? <Check className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Live Site-Frame Callout Card */
        <div
          style={cardStyle}
          className="fixed z-[95] rounded-2xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#111512] text-[#11140F] dark:text-white shadow-2xl p-4 space-y-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#2F6B4F] dark:text-[#34D399] font-semibold">
                Step {stepIdx + 1} of {tour.steps.length}
                {step.actionLabel ? ` · ${step.actionLabel}` : ''}
              </p>
              <h3 className="text-[15px] font-bold leading-snug">{step.title}</h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Skip walkthrough"
              className="p-1 rounded-lg text-[#11140F]/45 dark:text-white/45 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-[12.5px] leading-relaxed text-[#11140F]/75 dark:text-white/75">
            {step.instruction}
          </p>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="text-[11.5px] text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
              >
                Skip
              </button>
              {step.screenshot && (
                <button
                  type="button"
                  onClick={() => setMode('screenshot')}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2F6B4F] dark:text-[#34D399] hover:underline cursor-pointer"
                >
                  <Camera className="w-3 h-3" />
                  <span>Screenshot</span>
                </button>
              )}
            </div>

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
                onClick={() => {
                  if (isLast) onClose();
                  else setStepIdx((i) => i + 1);
                }}
                className="h-8 px-3 rounded-lg bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#06110C] text-xs font-semibold inline-flex items-center gap-1 hover:opacity-90 cursor-pointer"
              >
                <span>{isLast ? 'Done' : 'Next'}</span>
                {isLast ? <Check className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Step progress dots */}
          <div className="flex items-center justify-center gap-1 pt-0.5">
            {tour.steps.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Go to step ${idx + 1}`}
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
      )}
    </div>
  );
}
