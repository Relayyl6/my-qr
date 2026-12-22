'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Pause, Play, Share2, RotateCcw } from 'lucide-react';
import type { WrappedSlide, WrappedStory } from '@/lib/wrapped/compose';
import { prefersReducedMotion } from '@/lib/motion';

const FALLBACK_SLIDE: WrappedSlide = {
  id: 'empty',
  kind: 'intro',
  eyebrow: 'DynamicQR Wrapped',
  headline: 'Your story starts here',
  subcopy: 'Publish a dynamic QR code or short link to unlock your interactive recap.',
};

export default function WrappedStoryPlayer({
  story,
  showAnalyticsLink = true,
  onClose,
}: {
  story: WrappedStory;
  showAnalyticsLink?: boolean;
  onClose?: () => void;
}) {
  const router = useRouter();
  const slides = story.slides && story.slides.length > 0 ? story.slides : [FALLBACK_SLIDE];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [holding, setHolding] = useState(false);
  const [copied, setCopied] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const pointerDownAt = useRef<number>(0);
  const suppressNextClick = useRef<boolean>(false);

  const reduced = typeof window !== 'undefined' ? prefersReducedMotion() : false;
  const safeIndex = Math.min(index, slides.length - 1);
  const slide = slides[safeIndex] || FALLBACK_SLIDE;

  const goNext = useCallback(() => {
    setIndex((i) => Math.min(slides.length - 1, i + 1));
  }, [slides.length]);

  const goPrev = useCallback(() => {
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  useEffect(() => {
    if (paused || holding || reduced || safeIndex >= slides.length - 1) return;
    const timer = setTimeout(goNext, 5500);
    return () => clearTimeout(timer);
  }, [safeIndex, paused, holding, reduced, slides.length, goNext]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === 'Escape') {
        if (onClose) onClose();
        else router.push(showAnalyticsLink ? '/analytics' : '/');
      }
      if (e.key === ' ') {
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        if (tag === 'button' || tag === 'a' || tag === 'input' || tag === 'textarea') return;
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router, onClose, showAnalyticsLink, goNext, goPrev]);

  const handleTapZone = (direction: 'prev' | 'next') => {
    if (suppressNextClick.current) {
      suppressNextClick.current = false;
      return;
    }
    if (direction === 'prev') goPrev();
    else goNext();
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: `DynamicQR Wrapped — ${story.periodLabel}`, url: shareUrl });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard?.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <main className="min-h-[100dvh] bg-background text-foreground flex items-center justify-center p-3 sm:p-6">
      <div
        className="w-full max-w-[400px] min-h-[min(700px,92dvh)] rounded-2xl bg-surface-1 border border-border p-5 flex flex-col justify-between shadow-2xl"
        role="region"
        aria-label={`DynamicQR Wrapped slide ${safeIndex + 1} of ${slides.length}`}
      >
        {/* Top segmented progress */}
        <div className="space-y-3">
          <div
            className="flex gap-1.5"
            role="progressbar"
            aria-valuenow={safeIndex + 1}
            aria-valuemin={1}
            aria-valuemax={slides.length}
          >
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setIndex(idx)}
                aria-label={`Go to slide ${idx + 1}`}
                className="flex-1 h-1.5 rounded-full overflow-hidden bg-surface-3 cursor-pointer"
              >
                <span
                  className={`block h-full rounded-full transition-all ${
                    idx <= safeIndex ? 'bg-brand w-full' : 'w-0'
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-mono uppercase tracking-wider truncate">{slide.eyebrow}</span>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Resume story' : 'Pause story'}
              className="w-9 h-9 rounded-full hover:bg-surface-2 inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Slide Body with Tap Zones, Press-and-Hold Pause, and Horizontal Swipe */}
        <div
          className="relative space-y-4 my-auto py-8 select-none"
          aria-live="polite"
          onPointerDown={() => {
            pointerDownAt.current = Date.now();
            setHolding(true);
          }}
          onPointerUp={() => {
            setHolding(false);
            if (Date.now() - pointerDownAt.current > 260) {
              suppressNextClick.current = true;
            }
          }}
          onPointerLeave={() => setHolding(false)}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            const start = touchStartX.current;
            const end = e.changedTouches[0]?.clientX ?? null;
            touchStartX.current = null;
            if (start !== null && end !== null) {
              const delta = end - start;
              if (Math.abs(delta) > 40) {
                suppressNextClick.current = true;
                if (delta < -40) goNext();
                else goPrev();
              }
            }
          }}
        >
          <div className="absolute inset-0 grid grid-cols-2 pointer-events-auto">
            <button
              type="button"
              aria-label="Previous slide zone"
              onClick={() => handleTapZone('prev')}
              className="w-full h-full bg-transparent cursor-pointer"
            />
            <button
              type="button"
              aria-label="Next slide zone"
              onClick={() => handleTapZone('next')}
              className="w-full h-full bg-transparent cursor-pointer"
            />
          </div>
          <div className="relative z-10 pointer-events-none space-y-3.5">
            {slide.metric && (
              <p className="text-4xl sm:text-5xl font-black tracking-tight text-brand break-words">
                {slide.metric}
              </p>
            )}
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight break-words">
              {slide.headline}
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed break-words">{slide.subcopy}</p>
            {slide.evidence && slide.evidence.length > 0 && (
              <ul className="space-y-1 pt-2 text-xs font-mono text-brand">
                {slide.evidence.map((item, i) => (
                  <li key={i}>• {item}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="space-y-3">
          {safeIndex === slides.length - 1 && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleShare}
                className="flex-1 h-9 px-4 rounded-lg bg-brand text-brand-foreground font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{copied ? 'Link copied' : 'Share Wrapped'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIndex(0)}
                className="h-9 px-3.5 rounded-lg bg-surface-2 border border-border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Replay</span>
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={goPrev}
              disabled={safeIndex === 0}
              className="h-9 px-3 rounded-lg bg-surface-2 border border-border text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            {showAnalyticsLink ? (
              <Link href="/analytics" className="text-xs font-medium text-muted-foreground hover:text-foreground">
                Open Analytics
              </Link>
            ) : (
              <Link href="/" className="text-xs font-medium text-muted-foreground hover:text-foreground">
                DynamicQR
              </Link>
            )}
            <button
              type="button"
              onClick={goNext}
              disabled={safeIndex === slides.length - 1}
              className="h-9 px-3 rounded-lg bg-surface-2 border border-border text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
