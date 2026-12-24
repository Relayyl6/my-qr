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
  eyebrow: string;
  caption: string;
  bullets: string[];
  imageSrc: string;
  imageAlt: string;
  ctaLabel: string;
  ctaHref: string;
  focusLabel: string;
}

const CHAPTERS: WalkthroughChapter[] = [
  {
    id: 'links-routing',
    number: '01',
    title: 'Dynamic QR Links & Smart Routing',
    durationSec: 7,
    eyebrow: 'Create once · Route forever',
    caption:
      'Generate a permanent QR code, then swap destinations or apply time-slot, device OS, and country rules anytime without reprinting.',
    bullets: ['Sub-10ms 307 redirects', 'Preserved back-half aliases', 'Inline destination editor'],
    imageSrc: '/images/tool-shortener.png',
    imageAlt: 'DynamicQR short links and smart QR routing',
    ctaLabel: 'Open Links & QR',
    ctaHref: '/#workspace?section=links',
    focusLabel: 'Permanent short URL & live rules',
  },
  {
    id: 'storefronts',
    number: '02',
    title: 'Business Profiles, Menus & Storefronts',
    durationSec: 7,
    eyebrow: 'Restaurant · Jewelry · Retail · Custom',
    caption:
      'Pick a tailored preset, add starter items directly in creation, choose Visual Cards or Compact List View, and take orders via WhatsApp.',
    bullets: ['Cart & wishlist drawer', 'True compact list or visual cards', 'Live inline editing'],
    imageSrc: '/images/tool-storefront.jpg',
    imageAlt: 'DynamicQR Business Profiles and storefronts',
    ctaLabel: 'Create Business Profile',
    ctaHref: '/#workspace?section=menu',
    focusLabel: 'Live catalog & WhatsApp checkout',
  },
  {
    id: 'vcards',
    number: '03',
    title: 'Digital vCards & Bio Hubs',
    durationSec: 6,
    eyebrow: 'One scan saves to Contacts',
    caption:
      'Share your role, phone, WhatsApp, Instagram, and portfolio with a unique /c/ handle and downloadable RFC vCard.',
    bullets: ['Live slug availability checker', 'Custom OG social link previews', 'Contact exchange forms'],
    imageSrc: '/images/tool-vcard.jpg',
    imageAlt: 'DynamicQR digital vCard builder',
    ctaLabel: 'Build a vCard',
    ctaHref: '/#workspace?section=vcard',
    focusLabel: 'Tap-to-save digital contact card',
  },
  {
    id: 'mailing',
    number: '04',
    title: 'Mailing Lists & Rich Broadcasts',
    durationSec: 6,
    eyebrow: 'Double opt-in capture',
    caption:
      'Place QR signup signs at counters or tables, customize badge/headline copy, and send formatted broadcasts with live preview.',
    bullets: ['Merge tags ({{first_name}})', 'CSV import & export', 'Archived broadcast snapshots'],
    imageSrc: '/images/tool-mailing.png',
    imageAlt: 'DynamicQR mailing lists and email broadcasts',
    ctaLabel: 'Open Mailing Lists',
    ctaHref: '/#workspace?section=mailing',
    focusLabel: 'QR signup form & broadcast composer',
  },
  {
    id: 'pages-wifi',
    number: '05',
    title: 'Visual Pages & Guest Wi-Fi QR',
    durationSec: 7,
    eyebrow: '50 templates · 18 Looks',
    caption:
      'Launch mobile-first landing pages from 50 templates and 18 publish-time Looks, plus camera-scannable Wi-Fi cards for guests.',
    bullets: ['Zero plaintext Wi-Fi logging', 'Mobile-first responsive builder', 'Custom domain support'],
    imageSrc: '/images/tool-visual-builder.jpg',
    imageAlt: 'DynamicQR visual landing page builder',
    ctaLabel: 'Explore Pages',
    ctaHref: '/pages',
    focusLabel: '50 templates & drag-free Looks',
  },
  {
    id: 'analytics-map',
    number: '06',
    title: 'Live Analytics, World Map & Wrapped',
    durationSec: 7,
    eyebrow: 'Every scan, mapped cleanly',
    caption:
      'Inspect every QR code’s dedicated detail page with inline daily charts, interactive world scan map, device split, and shareable Wrapped.',
    bullets: ['Interactive scan location map', 'Cookie-free redirect telemetry', 'Shareable Wrapped stories'],
    imageSrc: '/images/dashboard-user.png',
    imageAlt: 'DynamicQR analytics dashboard and workspace',
    ctaLabel: 'Open Analytics Hub',
    ctaHref: '/analytics',
    focusLabel: 'Inline charts & live scan pins',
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

  const jumpToChapter = (idx: number) => {
    setChapterIdx(idx);
    setElapsedInChapter(0);
    setPlaying(true);
  };

  const elapsedTotal =
    CHAPTERS.slice(0, chapterIdx).reduce((s, c) => s + c.durationSec, 0) + elapsedInChapter;

  return (
    <div className={`space-y-6 ${expanded ? 'fixed inset-0 z-50 bg-[#050605] p-4 sm:p-8 overflow-y-auto' : ''}`}>
      {/* Cinema Walkthrough Frame */}
      <div className="rounded-3xl border border-[#11140F]/12 dark:border-white/12 bg-[#0B0D0B] text-white overflow-hidden shadow-2xl">
        {/* Top chrome */}
        <div className="px-5 py-3 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#34D399]/15 border border-[#34D399]/30 font-mono text-[10px] uppercase tracking-wider text-[#34D399] font-semibold shrink-0">
              <span className={`w-1.5 h-1.5 rounded-full bg-[#34D399] ${playing ? 'animate-pulse' : ''}`} />
              {playing ? 'Playing' : 'Paused'}
            </span>
            <span className="text-xs font-mono text-white/60 truncate">
              Chapter {chapter.number} / {String(CHAPTERS.length).padStart(2, '0')} · {chapter.title}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? 'Exit fullscreen' : 'Fullscreen preview'}
            className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>

        {/* Animated Scene Viewport (actual site screenshots + Ken Burns drift + live callouts) */}
        <div className="relative aspect-[16/9] min-h-[280px] sm:min-h-[420px] bg-black overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={chapter.id}
            src={chapter.imageSrc}
            alt={chapter.imageAlt}
            className="w-full h-full object-cover object-top transition-transform ease-linear"
            style={{
              transform: `scale(${1.02 + (progressPct / 100) * 0.08}) translate3d(${(progressPct / 100) * -1.5}%, ${(progressPct / 100) * -1}%, 0)`,
              transitionDuration: '120ms',
            }}
          />

          {/* Subtle cinematic vignette */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/20 pointer-events-none" />

          {/* Floating focus pill */}
          <div className="absolute top-4 left-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/60 backdrop-blur-md px-3 py-1 text-[11px] font-mono text-[#A7F3D0]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#34D399]" />
            <span>{chapter.focusLabel}</span>
          </div>

          {/* Caption & Key Callouts Overlay */}
          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#34D399] font-semibold">
                {chapter.eyebrow}
              </p>
              <h2 className="text-xl sm:text-3xl font-bold tracking-tight text-white">
                {chapter.title}
              </h2>
              <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                {chapter.caption}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {chapter.bullets.map((b) => (
                  <span
                    key={b}
                    className="px-2.5 py-0.5 rounded-full border border-white/15 bg-white/10 backdrop-blur-sm text-[11px] text-white/90"
                  >
                    {b}
                  </span>
                ))}
              </div>
            </div>

            <Link
              href={chapter.ctaHref}
              className="self-start lg:self-end h-10 px-4 rounded-xl bg-[#34D399] text-[#06110C] text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 shrink-0 shadow-lg"
            >
              <span>{chapter.ctaLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Interactive Scrubber & Playback Controls */}
        <div className="px-5 py-3.5 bg-[#0D100E] border-t border-white/10 space-y-3">
          {/* Segmented chapter progress bar */}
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
                  className="h-2 rounded-full bg-white/12 overflow-hidden cursor-pointer hover:bg-white/20 transition-colors"
                >
                  <div
                    className="h-full bg-[#34D399] transition-all duration-100"
                    style={{ width: `${fill}%` }}
                  />
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => jumpToChapter((chapterIdx - 1 + CHAPTERS.length) % CHAPTERS.length)}
                aria-label="Previous chapter"
                className="w-8 h-8 rounded-lg bg-white/8 hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? 'Pause walkthrough' : 'Play walkthrough'}
                className="h-8 px-3.5 rounded-lg bg-white text-[#0A0D0B] text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                <span>{playing ? 'Pause' : 'Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => jumpToChapter((chapterIdx + 1) % CHAPTERS.length)}
                aria-label="Next chapter"
                className="w-8 h-8 rounded-lg bg-white/8 hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => jumpToChapter(0)}
                aria-label="Restart walkthrough"
                className="w-8 h-8 rounded-lg bg-white/8 hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <span className="ml-2 font-mono text-[11px] text-white/55 tabular-nums">
                {Math.floor(elapsedTotal)}s / {TOTAL_DURATION}s
              </span>
            </div>

            <div className="flex items-center gap-1">
              {([1, 1.5, 2] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`h-7 px-2.5 rounded-md font-mono text-[11px] font-semibold cursor-pointer transition-colors ${
                    speed === s
                      ? 'bg-[#34D399] text-[#06110C]'
                      : 'bg-white/8 text-white/65 hover:text-white'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Chapter Playlist */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {CHAPTERS.map((c, idx) => {
          const active = idx === chapterIdx;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => jumpToChapter(idx)}
              className={`text-left rounded-2xl border p-4 transition-all cursor-pointer flex gap-3 items-start ${
                active
                  ? 'border-[#2F6B4F] dark:border-[#34D399] bg-[#2F6B4F]/8 dark:bg-[#34D399]/10 shadow-xs'
                  : 'border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#0E100D] hover:border-[#11140F]/25 dark:hover:border-white/25'
              }`}
            >
              <div className="w-16 h-11 rounded-lg overflow-hidden shrink-0 border border-black/10 dark:border-white/10 bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.imageSrc} alt={c.title} className="w-full h-full object-cover object-top" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider">
                  <span className={active ? 'text-[#2F6B4F] dark:text-[#34D399] font-bold' : 'text-muted-foreground'}>
                    {c.number}
                  </span>
                  <span className="text-muted-foreground">{c.durationSec}s</span>
                </div>
                <div className="text-xs font-semibold leading-snug text-[#11140F] dark:text-white truncate">
                  {c.title}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
