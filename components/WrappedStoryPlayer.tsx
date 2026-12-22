'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Pause, Play, Share2, RotateCcw } from 'lucide-react';
import type { WrappedStory } from '@/lib/wrapped/compose';
import { prefersReducedMotion } from '@/lib/motion';

export default function WrappedStoryPlayer({ story }: { story: WrappedStory }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [copied, setCopied] = useState(false);

  const reduced = typeof window !== 'undefined' ? prefersReducedMotion() : false;
  const slide = story.slides[index] || story.slides[0];

  const goNext = () => setIndex((i) => Math.min(story.slides.length - 1, i + 1));
  const goPrev = () => setIndex((i) => Math.max(0, i - 1));

  useEffect(() => {
    if (paused || reduced || index >= story.slides.length - 1) return;
    const timer = setTimeout(goNext, 5500);
    return () => clearTimeout(timer);
  }, [index, paused, reduced, story.slides.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: `DynamicQR Wrapped — ${story.periodLabel}`, url: shareUrl });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await navigator.clipboard?.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <main className="min-h-[100dvh] bg-background text-foreground flex items-center justify-center p-3 sm:p-6">
      <div
        className="w-full max-w-[420px] min-h-[min(740px,92dvh)] rounded-3xl bg-surface-1 border border-border p-5 flex flex-col justify-between shadow-2xl"
        role="region"
        aria-label={`DynamicQR Wrapped slide ${index + 1} of ${story.slides.length}`}
      >
        {/* Top segmented progress */}
        <div className="space-y-3">
          <div
            className="flex gap-1.5"
            role="progressbar"
            aria-valuenow={index + 1}
            aria-valuemin={1}
            aria-valuemax={story.slides.length}
          >
            {story.slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setIndex(idx)}
                aria-label={`Go to slide ${idx + 1}`}
                className="flex-1 h-1.5 rounded-full overflow-hidden bg-surface-3 cursor-pointer"
              >
                <span
                  className={`block h-full rounded-full transition-all ${
                    idx <= index ? 'bg-brand w-full' : 'w-0'
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="font-mono uppercase tracking-wider">{slide.eyebrow}</span>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Resume story' : 'Pause story'}
              className="min-w-[44px] min-h-[44px] rounded-full hover:bg-surface-2 inline-flex items-center justify-center cursor-pointer"
            >
              {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Slide Body */}
        <div className="space-y-4 my-auto py-8" aria-live="polite">
          {slide.metric && (
            <p className="text-5xl sm:text-6xl font-black tracking-tight text-brand">
              {slide.metric}
            </p>
          )}
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
            {slide.headline}
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">{slide.subcopy}</p>
        </div>

        {/* Controls */}
        <div className="space-y-3">
          {index === story.slides.length - 1 && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleShare}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>{copied ? 'Link copied' : 'Share Wrapped'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIndex(0)}
                className="min-h-[44px] px-4 rounded-xl bg-surface-2 border border-border text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Replay</span>
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={goPrev}
              disabled={index === 0}
              className="min-h-[44px] px-3 rounded-xl bg-surface-2 border border-border text-sm font-medium inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Prev</span>
            </button>
            <Link href="/analytics" className="text-xs font-medium text-muted-foreground hover:text-foreground">
              Open Analytics
            </Link>
            <button
              type="button"
              onClick={goNext}
              disabled={index === story.slides.length - 1}
              className="min-h-[44px] px-3 rounded-xl bg-surface-2 border border-border text-sm font-medium inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
