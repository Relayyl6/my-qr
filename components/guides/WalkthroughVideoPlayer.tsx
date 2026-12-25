'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';

interface WalkthroughChapter {
  id: string;
  number: string;
  title: string;
  durationSec: number;
  caption: string;
  imageSrc: string;
  imageAlt: string;
  stageBg: string;
  ctaLabel: string;
  ctaHref: string;
}

const CHAPTERS: WalkthroughChapter[] = [
  {
    id: 'links-routing',
    number: '01',
    title: 'Dynamic QR Links & Smart Routing',
    durationSec: 7,
    caption:
      'Generate a permanent QR code, then swap destinations or apply time-slot, device OS, and country rules anytime without reprinting.',
    imageSrc: '/images/tool-shortener.png',
    imageAlt: 'DynamicQR short links and smart QR routing',
    stageBg: '#0A0B0A',
    ctaLabel: 'Open Links & QR',
    ctaHref: '/#workspace?section=links',
  },
  {
    id: 'storefronts',
    number: '02',
    title: 'Business Profiles, Menus & Storefronts',
    durationSec: 7,
    caption:
      'Pick a preset, add starter items during creation, choose Visual Cards or Compact List View, and take orders via WhatsApp.',
    imageSrc: '/images/tool-storefront.jpg',
    imageAlt: 'DynamicQR Business Profiles and storefronts',
    stageBg: '#F6F5F2',
    ctaLabel: 'Create Profile',
    ctaHref: '/#workspace?section=menu',
  },
  {
    id: 'vcards',
    number: '03',
    title: 'Digital vCards & Bio Hubs',
    durationSec: 6,
    caption:
      'Share your role, phone, WhatsApp, and portfolio with a unique /c/ handle and one-tap RFC vCard contact save.',
    imageSrc: '/images/tool-vcard.jpg',
    imageAlt: 'DynamicQR digital vCard builder',
    stageBg: '#0B0C0B',
    ctaLabel: 'Build a vCard',
    ctaHref: '/#workspace?section=vcard',
  },
  {
    id: 'mailing',
    number: '04',
    title: 'Mailing Lists & Rich Broadcasts',
    durationSec: 6,
    caption:
      'Place QR signup signs at counters or tables, customize the copy, and send formatted broadcasts with live preview.',
    imageSrc: '/images/tool-mailing.png',
    imageAlt: 'DynamicQR mailing lists and email broadcasts',
    stageBg: '#0A0C0A',
    ctaLabel: 'Open Mailing',
    ctaHref: '/#workspace?section=mailing',
  },
  {
    id: 'pages-wifi',
    number: '05',
    title: 'Visual Pages & Guest Wi-Fi QR',
    durationSec: 7,
    caption:
      'Launch mobile-first landing pages from 50 templates and 18 Looks, plus camera-scannable Wi-Fi cards for guests.',
    imageSrc: '/images/tool-visual-builder.jpg',
    imageAlt: 'DynamicQR visual landing page builder',
    stageBg: '#0B0E0C',
    ctaLabel: 'Explore Pages',
    ctaHref: '/pages',
  },
  {
    id: 'analytics-map',
    number: '06',
    title: 'Live Analytics, World Map & Wrapped',
    durationSec: 7,
    caption:
      'Inspect every QR code on its dedicated page with inline daily charts, an interactive world scan map, and shareable Wrapped stories.',
    imageSrc: '/images/dashboard-preview-dark.jpg',
    imageAlt: 'DynamicQR analytics dashboard and workspace overview',
    stageBg: '#0A0B0C',
    ctaLabel: 'Open Analytics',
    ctaHref: '/analytics',
  },
];

const TOTAL_DURATION = CHAPTERS.reduce((s, c) => s + c.durationSec, 0);

export default function WalkthroughVideoPlayer() {
  const [chapterIdx, setChapterIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [elapsedInChapter, setElapsedInChapter] = useState(0);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);
  const [expanded, setExpanded] = useState(false);

  const chapter = CHAPTERS[chapterIdx] || CHAPTERS[0];
  const progressPct = Math.min(100, (elapsedInChapter / chapter.durationSec) * 100);

  useEffect(() => {
    if (!playing) return;
    const tickMs = 80;
    const timer = window.setInterval(() => {
      setElapsedInChapter((prev) => {
        const next = prev + (tickMs / 1000) * speed;
        if (next >= chapter.durationSec) {
          setChapterIdx((idx) => (idx + 1) % CHAPTERS.length);
          return 0;
        }
        return next;
      });
    }, tickMs);
    return () => window.clearInterval(timer);
  }, [playing, speed, chapter.durationSec]);

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expanded]);

  const jumpToChapter = (idx: number) => {
    setChapterIdx(idx);
    setElapsedInChapter(0);
    setPlaying(true);
  };

  const elapsedTotal =
    CHAPTERS.slice(0, chapterIdx).reduce((s, c) => s + c.durationSec, 0) + elapsedInChapter;

  return (
    <div
      className={
        expanded
          ? 'fixed inset-0 z-50 bg-[#050605] text-white flex flex-col justify-center p-4 sm:p-8 overflow-y-auto'
          : 'space-y-6'
      }
    >
      <div className={expanded ? 'w-full max-w-6xl mx-auto space-y-4' : 'space-y-6'}>
        {/* Edge-to-edge full-screen video stage on desktop/landscape (lg+); clean 16:9 on mobile & portrait tablet */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setPlaying((p) => !p)}
          onKeyDown={(e) => {
            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault();
              setPlaying((p) => !p);
            }
          }}
          aria-label={playing ? 'Pause walkthrough' : 'Play walkthrough'}
          className={
            expanded
              ? 'relative w-full aspect-[16/9] rounded-2xl overflow-hidden cursor-pointer select-none transition-colors duration-500'
              : 'relative w-full px-0 aspect-[16/9] lg:aspect-auto lg:h-[100dvh] lg:min-h-[540px] rounded-none overflow-hidden cursor-pointer select-none transition-colors duration-500'
          }
          style={{ backgroundColor: chapter.stageBg }}
        >
          {CHAPTERS.map((c, idx) => {
            const active = idx === chapterIdx;
            return (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                key={c.id}
                src={c.imageSrc}
                alt={c.imageAlt}
                loading="eager"
                decoding="async"
                className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-500 ${
                  active ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
                style={{
                  transform: active
                    ? `scale(${1 + (progressPct / 100) * 0.035})`
                    : 'scale(1)',
                  transitionProperty: 'opacity, transform',
                  transitionDuration: active ? '500ms, 140ms' : '500ms, 0ms',
                  transitionTimingFunction: 'ease, linear',
                }}
              />
            );
          })}

          {/* Minimal pause indicator shown only when paused */}
          {!playing && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/25 transition-opacity">
              <span className="w-14 h-14 rounded-full bg-white/95 text-[#0A0D0B] shadow-lg flex items-center justify-center">
                <Play className="w-6 h-6 fill-current ml-0.5" />
              </span>
            </div>
          )}
        </div>

        {/* Sleek scrubber & minimal playback bar */}
        <div className={expanded ? 'space-y-3' : 'max-w-6xl mx-auto px-4 sm:px-6 space-y-3'}>
          <div className="grid grid-cols-6 gap-1.5">
            {CHAPTERS.map((c, idx) => {
              const fill =
                idx < chapterIdx ? 100 : idx === chapterIdx ? progressPct : 0;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => jumpToChapter(idx)}
                  aria-label={`Jump to chapter ${c.number}: ${c.title}`}
                  className={`h-1.5 rounded-full overflow-hidden cursor-pointer transition-colors ${
                    expanded
                      ? 'bg-white/15 hover:bg-white/25'
                      : 'bg-[#11140F]/12 dark:bg-white/15 hover:bg-[#11140F]/20 dark:hover:bg-white/25'
                  }`}
                >
                  <div
                    className="h-full bg-[#007A52] dark:bg-[#00E9A3] transition-all duration-100"
                    style={{ width: `${fill}%` }}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  jumpToChapter((chapterIdx - 1 + CHAPTERS.length) % CHAPTERS.length)
                }
                aria-label="Previous chapter"
                className={`w-8 h-8 rounded-lg inline-flex items-center justify-center cursor-pointer transition-colors ${
                  expanded
                    ? 'hover:bg-white/10 text-white/80 hover:text-white'
                    : 'hover:bg-[#11140F]/8 dark:hover:bg-white/10 text-[#11140F]/75 dark:text-white/80'
                }`}
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? 'Pause walkthrough' : 'Play walkthrough'}
                className="h-8 px-3.5 rounded-lg bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#06110C] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
              >
                {playing ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
                <span>{playing ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => jumpToChapter((chapterIdx + 1) % CHAPTERS.length)}
                aria-label="Next chapter"
                className={`w-8 h-8 rounded-lg inline-flex items-center justify-center cursor-pointer transition-colors ${
                  expanded
                    ? 'hover:bg-white/10 text-white/80 hover:text-white'
                    : 'hover:bg-[#11140F]/8 dark:hover:bg-white/10 text-[#11140F]/75 dark:text-white/80'
                }`}
              >
                <SkipForward className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => jumpToChapter(0)}
                aria-label="Restart walkthrough"
                className={`w-8 h-8 rounded-lg inline-flex items-center justify-center cursor-pointer transition-colors ${
                  expanded
                    ? 'hover:bg-white/10 text-white/80 hover:text-white'
                    : 'hover:bg-[#11140F]/8 dark:hover:bg-white/10 text-[#11140F]/75 dark:text-white/80'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <span
                className={`ml-2 font-mono text-[11px] tabular-nums ${
                  expanded ? 'text-white/55' : 'text-muted-foreground'
                }`}
              >
                {Math.floor(elapsedTotal)}s / {TOTAL_DURATION}s
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {([1, 1.5, 2] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`h-7 px-2 rounded-md font-mono text-[11px] font-semibold cursor-pointer transition-colors ${
                    speed === s
                      ? 'bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#06110C]'
                      : expanded
                        ? 'text-white/60 hover:text-white hover:bg-white/10'
                        : 'text-muted-foreground hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/6 dark:hover:bg-white/10'
                  }`}
                >
                  {s}x
                </button>
              ))}
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-label={expanded ? 'Exit fullscreen' : 'Fullscreen preview'}
                className={`w-8 h-8 rounded-lg inline-flex items-center justify-center cursor-pointer transition-colors ml-1 ${
                  expanded
                    ? 'hover:bg-white/10 text-white/80 hover:text-white'
                    : 'hover:bg-[#11140F]/8 dark:hover:bg-white/10 text-[#11140F]/75 dark:text-white/80'
                }`}
              >
                {expanded ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Calm caption row directly below the player */}
        <div
          className={`${expanded ? '' : 'max-w-6xl mx-auto px-4 sm:px-6 '}flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t ${
            expanded
              ? 'border-white/10'
              : 'border-[#11140F]/10 dark:border-white/10'
          }`}
        >
          <div className="space-y-1 max-w-2xl">
            <h2
              className={`text-base sm:text-lg font-semibold tracking-tight ${
                expanded ? 'text-white' : 'text-[#11140F] dark:text-white'
              }`}
            >
              <span className="font-mono text-xs text-[#007A52] dark:text-[#00E9A3] mr-2">
                {chapter.number}
              </span>
              {chapter.title}
            </h2>
            <p
              className={`text-sm leading-relaxed ${
                expanded ? 'text-white/70' : 'text-muted-foreground'
              }`}
            >
              {chapter.caption}
            </p>
          </div>

          <Link
            href={chapter.ctaHref}
            className="self-start sm:self-center h-9 px-4 rounded-lg bg-[#00E9A3] hover:bg-[#34D59A] text-[#05120C] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
          >
            <span>{chapter.ctaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Uncluttered chapter playlist */}
      {!expanded && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
          {CHAPTERS.map((c, idx) => {
            const active = idx === chapterIdx;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => jumpToChapter(idx)}
                className={`text-left rounded-xl p-2.5 transition-colors cursor-pointer flex gap-3 items-center ${
                  active
                    ? 'bg-[#007A52]/10 dark:bg-[#00E9A3]/12'
                    : 'hover:bg-[#11140F]/[0.04] dark:hover:bg-white/[0.05]'
                }`}
              >
                <div
                  className="w-20 aspect-[16/9] rounded-md overflow-hidden shrink-0"
                  style={{ backgroundColor: c.stageBg }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={c.imageSrc}
                    alt={c.title}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    <span
                      className={
                        active ? 'text-[#007A52] dark:text-[#00E9A3] font-bold' : ''
                      }
                    >
                      {c.number}
                    </span>
                    <span>·</span>
                    <span>{c.durationSec}s</span>
                  </div>
                  <div className="text-xs font-medium leading-snug text-[#11140F] dark:text-white line-clamp-2">
                    {c.title}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
