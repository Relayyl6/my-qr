'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Share2,
  RotateCcw,
  Download,
  Check,
  Sparkles,
  FileSpreadsheet,
  LayoutGrid,
  ExternalLink,
  Shuffle,
} from 'lucide-react';
import {
  resolveSlideLayout,
  resolveWrappedTheme,
  type WrappedPattern,
  type WrappedSlide,
  type WrappedStory,
  type WrappedThemePreset,
} from '@/lib/wrapped/compose';
import {
  exportWrappedStoryCsv,
  renderWrappedShareCardBlob,
  triggerBlobDownload,
  type ShareCardFormat,
} from '@/lib/wrapped/exportCard';
import { prefersReducedMotion } from '@/lib/motion';

const FALLBACK_SLIDE: WrappedSlide = {
  id: 'empty',
  kind: 'intro',
  eyebrow: 'DynamicQR Wrapped',
  headline: 'Your story starts here',
  subcopy: 'Publish a dynamic QR code or short link to unlock your interactive recap.',
};

export function WrappedPatternBackdrop({
  pattern,
  preset,
}: {
  pattern: WrappedPattern;
  preset: WrappedThemePreset;
}) {
  if (pattern === 'minimal') return null;

  if (pattern === 'grid') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage: `linear-gradient(${preset.isLight ? 'rgba(17,20,15,0.12)' : 'rgba(255,255,255,0.10)'} 1px, transparent 1px), linear-gradient(90deg, ${preset.isLight ? 'rgba(17,20,15,0.12)' : 'rgba(255,255,255,0.10)'} 1px, transparent 1px)`,
          backgroundSize: '28px 28px',
        }}
      />
    );
  }

  if (pattern === 'waves') {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 400 700"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
      >
        {[120, 230, 340, 450, 560].map((y, i) => (
          <path
            key={i}
            d={`M0 ${y} C 110 ${y - 44}, 290 ${y + 44}, 400 ${y}`}
            fill="none"
            stroke={i % 2 === 0 ? preset.accent : preset.accentSecondary}
            strokeWidth="2"
          />
        ))}
      </svg>
    );
  }

  if (pattern === 'orbs') {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-16 -right-16 w-64 h-64 rounded-full blur-3xl opacity-35"
          style={{ background: preset.accent }}
        />
        <div
          className="absolute top-1/2 -left-20 w-56 h-56 rounded-full blur-3xl opacity-25"
          style={{ background: preset.accentSecondary }}
        />
        <div
          className="absolute -bottom-16 right-8 w-52 h-52 rounded-full blur-3xl opacity-25"
          style={{ background: preset.accent }}
        />
      </div>
    );
  }

  // Default: aurora
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className="absolute -top-24 right-[-18%] w-72 h-72 rounded-full blur-3xl opacity-30"
        style={{ background: `radial-gradient(circle, ${preset.accent}, transparent 70%)` }}
      />
      <div
        className="absolute -bottom-24 left-[-18%] w-72 h-72 rounded-full blur-3xl opacity-25"
        style={{ background: `radial-gradient(circle, ${preset.accentSecondary}, transparent 70%)` }}
      />
    </div>
  );
}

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
  const slides = useMemo(() => {
    const visible = (story.slides || []).filter((s) => !s.hidden);
    return visible.length > 0 ? visible : [FALLBACK_SLIDE];
  }, [story.slides]);

  const { config: themeCfg, preset } = useMemo(
    () => resolveWrappedTheme(story.theme),
    [story.theme]
  );

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [holding, setHolding] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [summaryMode, setSummaryMode] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [remixSeed, setRemixSeed] = useState(0);

  const touchStartX = useRef<number | null>(null);
  const pointerDownAt = useRef<number>(0);
  const suppressNextClick = useRef<boolean>(false);

  const reduced = typeof window !== 'undefined' ? prefersReducedMotion() : false;
  const safeIndex = Math.min(index, slides.length - 1);
  const slide = slides[safeIndex] || FALLBACK_SLIDE;
  const slideLayout = useMemo(
    () => resolveSlideLayout(slide, safeIndex, remixSeed),
    [slide, safeIndex, remixSeed]
  );
  const tiltDeg = useMemo(() => {
    const angles = [-4, 3, -2, 4, -3, 2];
    return angles[(safeIndex + remixSeed) % angles.length];
  }, [safeIndex, remixSeed]);

  const goNext = useCallback(() => {
    setSummaryMode(false);
    setIndex((i) => Math.min(slides.length - 1, i + 1));
  }, [slides.length]);

  const goPrev = useCallback(() => {
    setSummaryMode(false);
    setIndex((i) => Math.max(0, i - 1));
  }, []);

  // Reset progress on slide change
  useEffect(() => {
    setProgressPct(0);
  }, [safeIndex]);

  // Smooth animated story progress + auto-advance
  useEffect(() => {
    if (paused || holding || reduced || summaryMode || safeIndex >= slides.length - 1) return;
    const duration = themeCfg.slideDurationMs || 5500;
    const tickMs = 50;
    const step = (tickMs / duration) * 100;
    const interval = window.setInterval(() => {
      setProgressPct((prev) => {
        const next = prev + step;
        if (next >= 100) {
          window.clearInterval(interval);
          setIndex((i) => Math.min(slides.length - 1, i + 1));
          return 0;
        }
        return next;
      });
    }, tickMs);
    return () => window.clearInterval(interval);
  }, [safeIndex, paused, holding, reduced, summaryMode, slides.length, themeCfg.slideDurationMs]);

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

  const handleDownloadCard = async (mode: 'slide' | 'summary', format: ShareCardFormat = 'story_9_16') => {
    const key = `${mode}-${format}`;
    setExporting(key);
    try {
      const blob = await renderWrappedShareCardBlob({
        story,
        slide: mode === 'slide' ? slide : undefined,
        mode,
        format,
        theme: themeCfg,
      });
      if (!blob) return;
      const suffix = format === 'story_9_16' ? 'story-9x16' : 'square-1x1';
      const name =
        mode === 'summary'
          ? `${themeCfg.brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-wrapped-${story.periodLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-summary-${suffix}.png`
          : `${themeCfg.brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-wrapped-${slide.id}-${suffix}.png`;
      triggerBlobDownload(blob, name);
    } finally {
      setExporting(null);
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        // Attempt sharing the rendered 9:16 PNG card directly when the browser supports file sharing
        const blob = await renderWrappedShareCardBlob({
          story,
          slide: summaryMode ? undefined : slide,
          mode: summaryMode || safeIndex === slides.length - 1 ? 'summary' : 'slide',
          format: 'story_9_16',
          theme: themeCfg,
        });
        if (blob) {
          const file = new File([blob], `wrapped-${story.periodLabel}.png`, { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: `${themeCfg.brandName} Wrapped — ${story.periodLabel}`,
              text: `${story.totalScans.toLocaleString('en-US')} scans in ${story.periodLabel}!`,
              url: shareUrl,
              files: [file],
            });
            return;
          }
        }
        await navigator.share({
          title: `${themeCfg.brandName} Wrapped — ${story.periodLabel}`,
          url: shareUrl,
        });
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

  const fontClass =
    themeCfg.typography === 'editorial'
      ? 'font-serif'
      : themeCfg.typography === 'mono'
        ? 'font-mono'
        : 'font-sans';

  const summaryHighlights = useMemo(
    () =>
      slides
        .filter((s) => s.metric && s.kind !== 'total_scans' && s.kind !== 'outro')
        .slice(0, 4),
    [slides]
  );

  const archetypeTitle =
    story.archetype?.title ||
    slides.find((s) => s.kind === 'archetype')?.headline ||
    null;

  const borderTone = preset.isLight ? 'rgba(17,20,15,0.14)' : 'rgba(255,255,255,0.14)';
  const subtleBg = preset.isLight ? 'rgba(17,20,15,0.06)' : 'rgba(255,255,255,0.08)';
  const ctaTextColor = preset.isLight ? '#FFFFFF' : '#09110D';

  const isFinale = safeIndex === slides.length - 1;

  return (
    <main className="min-h-[100dvh] w-full flex items-center justify-center p-3 sm:p-6">
      <div
        className={`relative w-full max-w-[420px] min-h-[min(740px,92dvh)] rounded-[28px] p-5 flex flex-col justify-between shadow-2xl overflow-hidden ${fontClass}`}
        style={{
          background: `linear-gradient(145deg, ${preset.bgGradient[0]} 0%, ${preset.bgGradient[1]} 55%, ${preset.bgGradient[2]} 100%)`,
          color: preset.textPrimary,
          border: `1px solid ${borderTone}`,
        }}
        role="region"
        aria-label={`${themeCfg.brandName} Wrapped slide ${safeIndex + 1} of ${slides.length}`}
      >
        <WrappedPatternBackdrop pattern={themeCfg.pattern} preset={preset} />

        {/* Top segmented progress + header */}
        <div className="relative z-20 space-y-3">
          <div
            className="flex gap-1.5"
            role="progressbar"
            aria-valuenow={safeIndex + 1}
            aria-valuemin={1}
            aria-valuemax={slides.length}
          >
            {slides.map((s, idx) => {
              const fillWidth =
                idx < safeIndex
                  ? '100%'
                  : idx === safeIndex
                    ? reduced || isFinale || summaryMode
                      ? '100%'
                      : `${Math.min(100, Math.max(6, progressPct))}%`
                    : '0%';
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSummaryMode(false);
                    setIndex(idx);
                  }}
                  aria-label={`Go to slide ${idx + 1}`}
                  className="flex-1 h-1.5 rounded-full overflow-hidden cursor-pointer"
                  style={{ background: subtleBg }}
                >
                  <span
                    className="block h-full rounded-full transition-[width] duration-75"
                    style={{ width: fillWidth, background: preset.accent }}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <span
                className="font-mono text-[10.5px] font-bold uppercase tracking-widest block truncate"
                style={{ color: preset.accent }}
              >
                {themeCfg.brandName} · {story.periodLabel}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-wider truncate block" style={{ color: preset.textMuted }}>
                {summaryMode ? 'Summary Poster' : slide.eyebrow}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setRemixSeed((s) => s + 1)}
                title="Shuffle slide layout"
                aria-label="Shuffle slide layout"
                className="w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer transition-opacity hover:opacity-80"
                style={{ background: subtleBg, color: preset.textPrimary }}
              >
                <Shuffle className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDownloadCard(summaryMode ? 'summary' : 'slide', 'story_9_16')}
                disabled={Boolean(exporting)}
                title="Download 9:16 Share Card (PNG)"
                aria-label="Download 9:16 share card"
                className="w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer transition-opacity hover:opacity-80 disabled:opacity-40"
                style={{ background: subtleBg, color: preset.textPrimary }}
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSummaryMode((v) => !v)}
                title={summaryMode ? 'Back to Story Slides' : 'View Summary Poster'}
                aria-label={summaryMode ? 'Back to Story Slides' : 'View Summary Poster'}
                className="w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer transition-opacity hover:opacity-80"
                style={{
                  background: summaryMode ? preset.accent : subtleBg,
                  color: summaryMode ? ctaTextColor : preset.textPrimary,
                }}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? 'Resume story' : 'Pause story'}
                className="w-8 h-8 rounded-full inline-flex items-center justify-center cursor-pointer transition-opacity hover:opacity-80"
                style={{ background: subtleBg, color: preset.textPrimary }}
              >
                {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Slide Body OR Spotify-style Summary Poster */}
        {summaryMode ? (
          <div className="relative z-10 my-auto py-5 space-y-4">
            <div className="space-y-1">
              <span
                className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-widest px-2.5 py-1 rounded-full"
                style={{ background: `${preset.accent}22`, color: preset.accent }}
              >
                <Sparkles className="w-3 h-3" />
                {story.periodLabel} Summary Card
              </span>
              <div className="text-4xl sm:text-5xl font-black tracking-tight pt-1" style={{ color: preset.accent }}>
                {story.totalScans.toLocaleString('en-US')}
              </div>
              <p className="text-xs font-medium" style={{ color: preset.textMuted }}>
                Total live scans{story.uniqueVisitors ? ` · ${story.uniqueVisitors.toLocaleString('en-US')} unique visitors` : ''}
              </p>
            </div>

            {archetypeTitle && (
              <div
                className="rounded-2xl p-3.5 space-y-1"
                style={{ background: preset.cardSurface, border: `1px solid ${preset.accent}45` }}
              >
                <div className="text-[10px] font-mono uppercase tracking-wider font-bold" style={{ color: preset.accent }}>
                  Creator Archetype
                </div>
                <div className="text-lg font-extrabold leading-tight">{archetypeTitle}</div>
              </div>
            )}

            {summaryHighlights.length > 0 && (
              <div className="grid grid-cols-2 gap-2.5">
                {summaryHighlights.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl p-3 space-y-0.5"
                    style={{ background: preset.cardSurface, border: `1px solid ${borderTone}` }}
                  >
                    <div className="text-[9.5px] font-mono uppercase truncate" style={{ color: preset.textMuted }}>
                      {item.eyebrow}
                    </div>
                    <div className="text-lg font-black truncate" style={{ color: preset.accent }}>
                      {item.metric}
                    </div>
                    <div className="text-[11px] font-medium truncate opacity-85">{item.headline}</div>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => handleDownloadCard('summary', 'story_9_16')}
                className="min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ background: preset.accent, color: ctaTextColor }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{exporting === 'summary-story_9_16' ? 'Exporting…' : '9:16 Story PNG'}</span>
              </button>
              <button
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => handleDownloadCard('summary', 'square_1_1')}
                className="min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ background: subtleBg, color: preset.textPrimary, border: `1px solid ${borderTone}` }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>{exporting === 'summary-square_1_1' ? 'Exporting…' : '1:1 Square PNG'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div
            key={slide.id}
            className="relative z-10 space-y-4 my-auto py-7 select-none animate-in fade-in duration-300"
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
            {/* Left/Right Tap Navigation Zones */}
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

            {/* Randomized decorative background elements per slide */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {slideLayout === 'giant_watermark' && (
                <span
                  className="absolute -right-4 top-6 text-[128px] sm:text-[148px] font-black leading-none tracking-tighter opacity-[0.09] select-none"
                  style={{ color: preset.accent, transform: `rotate(${tiltDeg}deg)` }}
                >
                  {slide.metric ? slide.metric.split(' ')[0] : String(safeIndex + 1).padStart(2, '0')}
                </span>
              )}
              {slideLayout === 'ring_spotlight' && (
                <svg
                  viewBox="0 0 260 260"
                  className="absolute -right-12 top-1/2 -translate-y-1/2 w-60 h-60 opacity-25"
                >
                  <circle cx="130" cy="130" r="110" fill="none" stroke={preset.accent} strokeWidth="2" strokeDasharray="10 8" />
                  <circle cx="130" cy="130" r="78" fill="none" stroke={preset.accentSecondary} strokeWidth="1.5" />
                  <circle cx="130" cy="130" r="46" fill={`${preset.accent}18`} />
                </svg>
              )}
              {slideLayout === 'diagonal_ticker' && (
                <div
                  className="absolute -left-10 -right-10 top-6 py-1.5 text-center font-mono text-[9.5px] font-bold uppercase tracking-[0.28em] opacity-25"
                  style={{
                    background: preset.accent,
                    color: ctaTextColor,
                    transform: `rotate(${tiltDeg}deg)`,
                  }}
                >
                  {themeCfg.brandName} • {story.periodLabel} • {slide.eyebrow} • {themeCfg.brandName}
                </div>
              )}
              {slideLayout === 'poster_hero' && (
                <div
                  className="absolute -bottom-10 -left-8 w-36 h-36 rounded-3xl opacity-20"
                  style={{
                    background: `linear-gradient(135deg, ${preset.accent}, ${preset.accentSecondary})`,
                    transform: `rotate(${tiltDeg * 3}deg)`,
                  }}
                />
              )}
              {slideLayout === 'split_stat' && (
                <div
                  className="absolute right-4 top-2 w-14 h-14 rounded-full border-2 border-dashed opacity-30"
                  style={{ borderColor: preset.accentSecondary }}
                />
              )}
              {slideLayout === 'bar_race' && (
                <div
                  className="absolute -right-6 bottom-6 grid grid-cols-4 gap-2 opacity-20"
                >
                  {Array.from({ length: 12 }).map((_, dotIdx) => (
                    <span
                      key={dotIdx}
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ background: dotIdx % 2 === 0 ? preset.accent : preset.accentSecondary }}
                    />
                  ))}
                </div>
              )}
            </div>

            <div
              className={`relative z-10 pointer-events-none space-y-3.5 ${
                slideLayout === 'diagonal_ticker'
                  ? 'text-center pt-6'
                  : slideLayout === 'poster_hero'
                    ? 'text-left'
                    : slideLayout === 'ring_spotlight'
                      ? 'text-center'
                      : 'text-left'
              }`}
            >
              {slide.badge && themeCfg.showPercentileBadge && (
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-mono font-bold uppercase tracking-wider shadow-sm"
                  style={{
                    background: slideLayout === 'diagonal_ticker' ? preset.accent : `${preset.accent}24`,
                    color: slideLayout === 'diagonal_ticker' ? ctaTextColor : preset.accent,
                    border: `1px solid ${preset.accent}55`,
                    transform: `rotate(${slideLayout === 'split_stat' || slideLayout === 'poster_hero' ? tiltDeg : 0}deg)`,
                  }}
                >
                  <Sparkles className="w-3 h-3" />
                  {slide.badge}
                </span>
              )}

              {slideLayout === 'split_stat' && slide.metric ? (
                <div
                  className="rounded-2xl p-4 grid grid-cols-[auto_1fr] items-center gap-3.5"
                  style={{ background: preset.cardSurface, border: `1px solid ${preset.accent}45` }}
                >
                  <p
                    className="text-4xl font-black tracking-tight leading-none"
                    style={{ color: preset.accent }}
                  >
                    {slide.metric}
                  </p>
                  <h1 className="text-lg sm:text-xl font-extrabold tracking-tight leading-tight break-words">
                    {slide.headline}
                  </h1>
                </div>
              ) : slideLayout === 'ring_spotlight' && slide.metric ? (
                <div className="space-y-3">
                  <div
                    className="w-32 h-32 mx-auto rounded-full flex items-center justify-center border-2 shadow-lg"
                    style={{
                      borderColor: preset.accent,
                      background: `radial-gradient(circle, ${preset.accent}24, transparent 72%)`,
                    }}
                  >
                    <p
                      className="text-3xl font-black tracking-tight leading-none text-center px-2"
                      style={{ color: preset.accent }}
                    >
                      {slide.metric}
                    </p>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight break-words">
                    {slide.headline}
                  </h1>
                </div>
              ) : (
                <>
                  {slide.metric && (
                    <p
                      className={`font-black tracking-tight leading-none break-words ${
                        slideLayout === 'poster_hero'
                          ? 'text-5xl sm:text-6xl'
                          : slideLayout === 'giant_watermark'
                            ? 'text-4xl sm:text-5xl'
                            : 'text-4xl sm:text-5xl'
                      }`}
                      style={{ color: preset.accent }}
                    >
                      {slide.metric}
                    </p>
                  )}

                  <h1
                    className={`font-extrabold tracking-tight leading-tight break-words ${
                      slideLayout === 'poster_hero' ? 'text-3xl sm:text-[32px]' : 'text-2xl sm:text-3xl'
                    }`}
                  >
                    {slide.headline}
                  </h1>
                </>
              )}

              <p className="text-sm leading-relaxed break-words" style={{ color: preset.textMuted }}>
                {slide.subcopy}
              </p>

              {/* Bitly-style Mini Bar Breakdown when chartBars are present */}
              {slide.chartBars && slide.chartBars.length > 0 && (
                <div
                  className="rounded-2xl p-3.5 space-y-2.5 pt-3"
                  style={{ background: preset.cardSurface, border: `1px solid ${borderTone}` }}
                >
                  {(() => {
                    const maxVal = Math.max(...slide.chartBars.map((b) => b.value), 1);
                    return slide.chartBars.slice(0, 4).map((bar, idx) => {
                      const pct = Math.max(8, Math.round((bar.value / maxVal) * 100));
                      return (
                        <div key={`${bar.label}-${idx}`} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                            <span className="truncate font-semibold">{bar.label}</span>
                            <span className="shrink-0 font-bold" style={{ color: preset.accent }}>
                              {bar.displayValue || bar.value.toLocaleString('en-US')}
                            </span>
                          </div>
                          <div className="h-2 rounded-full overflow-hidden" style={{ background: subtleBg }}>
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${pct}%`,
                                background: idx === 0 ? preset.accent : preset.accentSecondary,
                              }}
                            />
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              )}

              {slide.evidence && slide.evidence.length > 0 && (
                <ul
                  className="space-y-1.5 pt-2 text-xs font-mono rounded-xl p-3"
                  style={{ background: preset.cardSurface, color: preset.accent }}
                >
                  {slide.evidence.map((item, i) => (
                    <li key={i}>• {item}</li>
                  ))}
                </ul>
              )}

              {slide.ctaLabel && slide.ctaUrl && (
                <div className="pt-2 pointer-events-auto">
                  <a
                    href={slide.ctaUrl}
                    target={slide.ctaUrl.startsWith('http') ? '_blank' : undefined}
                    rel={slide.ctaUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-xl text-xs font-bold shadow-sm transition-opacity hover:opacity-90"
                    style={{ background: preset.accent, color: ctaTextColor }}
                  >
                    <span>{slide.ctaLabel}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Controls Footer */}
        <div className="relative z-20 space-y-2.5">
          {(isFinale || summaryMode) && (
            <div className="space-y-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleShare}
                  className="flex-1 h-9 px-3.5 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-opacity hover:opacity-90"
                  style={{ background: preset.accent, color: ctaTextColor }}
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Link copied' : 'Share Wrapped'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportWrappedStoryCsv(story)}
                  title="Download CSV report"
                  className="h-9 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  style={{ background: subtleBg, color: preset.textPrimary, border: `1px solid ${borderTone}` }}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSummaryMode(false);
                    setIndex(0);
                  }}
                  title="Replay from start"
                  className="h-9 px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  style={{ background: subtleBg, color: preset.textPrimary, border: `1px solid ${borderTone}` }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <div
            className="flex items-center justify-between gap-2 pt-2.5"
            style={{ borderTop: `1px solid ${borderTone}` }}
          >
            <button
              type="button"
              onClick={goPrev}
              disabled={safeIndex === 0 && !summaryMode}
              className="h-9 px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1 disabled:opacity-35 cursor-pointer"
              style={{ background: subtleBg, color: preset.textPrimary, border: `1px solid ${borderTone}` }}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>

            {themeCfg.ctaLabel && themeCfg.ctaUrl && showAnalyticsLink ? (
              <Link
                href={themeCfg.ctaUrl}
                className="text-xs font-semibold hover:underline truncate max-w-[140px]"
                style={{ color: preset.textMuted }}
              >
                {themeCfg.ctaLabel}
              </Link>
            ) : showAnalyticsLink ? (
              <Link href="/analytics" className="text-xs font-medium hover:underline" style={{ color: preset.textMuted }}>
                Open Analytics
              </Link>
            ) : (
              <Link href="/" className="text-xs font-medium hover:underline" style={{ color: preset.textMuted }}>
                {themeCfg.brandName}
              </Link>
            )}

            <button
              type="button"
              onClick={goNext}
              disabled={safeIndex === slides.length - 1 && !summaryMode}
              className="h-9 px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1 disabled:opacity-35 cursor-pointer"
              style={{ background: subtleBg, color: preset.textPrimary, border: `1px solid ${borderTone}` }}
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
