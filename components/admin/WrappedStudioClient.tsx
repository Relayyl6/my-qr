'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Sparkles, Loader2, Play, ExternalLink, CheckCircle2, X } from 'lucide-react';
import WrappedStoryPlayer from '@/components/WrappedStoryPlayer';
import type { WrappedSlide, WrappedStory } from '@/lib/wrapped/compose';

const DEFAULT_PREVIEW_SLIDES: WrappedSlide[] = [
  {
    id: 'intro',
    kind: 'intro',
    eyebrow: 'DynamicQR Wrapped',
    headline: 'Your 2026 in physical scans',
    subcopy: 'Every printed menu, badge, and storefront link — distilled into one shareable story.',
  },
  {
    id: 'total_scans',
    kind: 'total_scans',
    eyebrow: 'Total Activity',
    headline: '4,280 live scans',
    metric: '4,280',
    subcopy: 'Up 34% over the previous period across all active QR codes.',
  },
  {
    id: 'archetype',
    kind: 'archetype',
    eyebrow: 'Campaign Personality',
    headline: 'The Night Owl',
    subcopy: 'Your audience engages most after dusk.',
    evidence: ['68% of scans happened between 19:00 and 01:00 WAT'],
  },
  {
    id: 'outro',
    kind: 'outro',
    eyebrow: 'Ready for next year',
    headline: 'Keep every printed code alive',
    subcopy: 'Update destinations anytime without reprinting a single card.',
  },
];

export function WrappedStudioClient() {
  const [scope, setScope] = useState<'platform' | 'workspace'>('platform');
  const [periodKind, setPeriodKind] = useState<'year' | 'month'>('year');
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(12);
  const [customHeadline, setCustomHeadline] = useState('Thank you for building with us in 2026');
  const [customBody, setCustomBody] = useState('Millions of physical scans connected cleanly to live destinations.');
  const [includeCustomSlide, setIncludeCustomSlide] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [generatedSlug, setGeneratedSlug] = useState<string | null>(null);
  const [previewSlides, setPreviewSlides] = useState<WrappedSlide[]>(DEFAULT_PREVIEW_SLIDES);
  const [storyOpen, setStoryOpen] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const composedPreviewSlides: WrappedSlide[] = includeCustomSlide
    ? [
        ...previewSlides.slice(0, -1),
        {
          id: 'custom_editorial',
          kind: 'intro',
          eyebrow: 'Note from DynamicQR',
          headline: customHeadline,
          subcopy: customBody,
        },
        previewSlides[previewSlides.length - 1],
      ]
    : previewSlides;

  const previewStory: WrappedStory = {
    periodLabel: periodKind === 'month' ? `${year}-${String(month).padStart(2, '0')}` : String(year),
    totalScans: 4280,
    slides: composedPreviewSlides,
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setStatus(null);
    try {
      const res = await fetch('/api/wrapped/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope,
          periodKind,
          year,
          month: periodKind === 'month' ? month : undefined,
          enableShare: true,
          includeCustomSlide,
          customHeadline,
          customBody,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus(data.error || 'Could not generate Wrapped snapshot.');
        return;
      }
      if (Array.isArray(data.document?.slides) && data.document.slides.length > 0) {
        setPreviewSlides(data.document.slides);
      }
      if (data.shareSlug) {
        setGeneratedSlug(data.shareSlug);
      }
      setStatus('Wrapped snapshot generated and ready to preview or broadcast.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-6 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3"
              aria-label="Back to Admin Console"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-brand">
                Admin / Wrapped Studio
              </p>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                Wrapped Story Studio
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStoryOpen(true)}
            className="min-h-[44px] px-4 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 text-brand" />
            <span>Preview Full-Screen Story</span>
          </button>
        </header>

        {status && (
          <div role="status" className="rounded-xl bg-brand/10 border border-brand/30 px-4 py-3 text-sm text-brand flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4" />
              {status}
            </span>
            {generatedSlug && (
              <Link
                href={`/wrapped/${generatedSlug}`}
                target="_blank"
                className="font-mono text-xs underline inline-flex items-center gap-1"
              >
                <span>Open /wrapped/{generatedSlug}</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-2xl bg-surface-1 border border-border p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 text-xs">
                <span className="font-semibold text-muted-foreground">Scope</span>
                <select
                  value={scope}
                  onChange={(e) => setScope(e.target.value as 'platform' | 'workspace')}
                  className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-sm"
                >
                  <option value="platform">Platform-Wide (Aggregate Only)</option>
                  <option value="workspace">My Workspace Recap</option>
                </select>
              </label>

              <label className="space-y-1.5 text-xs">
                <span className="font-semibold text-muted-foreground">Period</span>
                <select
                  value={periodKind}
                  onChange={(e) => setPeriodKind(e.target.value as 'year' | 'month')}
                  className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-sm"
                >
                  <option value="year">Full Year</option>
                  <option value="month">Single Month</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <label className="space-y-1.5 text-xs">
                <span className="font-semibold text-muted-foreground">Year</span>
                <input
                  type="number"
                  min={2024}
                  max={2030}
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-sm font-mono"
                />
              </label>
              {periodKind === 'month' && (
                <label className="space-y-1.5 text-xs">
                  <span className="font-semibold text-muted-foreground">Month (1–12)</span>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={month}
                    onChange={(e) => setMonth(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-sm font-mono"
                  />
                </label>
              )}
            </div>

            <div className="pt-3 border-t border-border space-y-3">
              <label className="flex items-center justify-between gap-2 text-sm font-semibold cursor-pointer">
                <span>Include editorial message slide</span>
                <input
                  type="checkbox"
                  checked={includeCustomSlide}
                  onChange={(e) => setIncludeCustomSlide(e.target.checked)}
                  className="w-4 h-4 accent-brand"
                />
              </label>
              {includeCustomSlide && (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={customHeadline}
                    onChange={(e) => setCustomHeadline(e.target.value)}
                    placeholder="Editorial slide headline"
                    className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-sm"
                  />
                  <textarea
                    rows={2}
                    value={customBody}
                    onChange={(e) => setCustomBody(e.target.value)}
                    placeholder="Short editorial body copy"
                    className="w-full rounded-xl bg-surface-2 border border-border p-3 text-sm resize-none"
                  />
                </div>
              )}
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">
                Timezone: Africa/Lagos · Privacy floor: &lt;5 scans suppressed
              </span>
              <button
                type="button"
                disabled={generating}
                onClick={handleGenerate}
                className="min-h-[44px] px-5 rounded-xl bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{generating ? 'Generating…' : 'Generate Wrapped Snapshot'}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-[340px] rounded-[2rem] border-4 border-border bg-surface-1 p-5 shadow-xl space-y-4">
              <div className="flex items-center gap-1">
                {composedPreviewSlides.map((s) => (
                  <span key={s.id} className="h-1 flex-1 rounded-full bg-brand/40" />
                ))}
              </div>
              <div className="aspect-[9/14] rounded-2xl bg-gradient-to-br from-[#0B1711] via-[#13291E] to-[#090B0A] p-5 text-white flex flex-col justify-between">
                <span className="text-[10.5px] font-mono uppercase tracking-wider text-emerald-300">
                  {scope === 'platform' ? 'DynamicQR Platform' : 'Workspace Recap'} · {year}
                </span>
                <div className="space-y-2">
                  <h2 className="text-2xl font-extrabold tracking-tight leading-tight">
                    {includeCustomSlide ? customHeadline : `Wrapped ${year}`}
                  </h2>
                  <p className="text-xs text-white/75 leading-relaxed">
                    {includeCustomSlide
                      ? customBody
                      : `${composedPreviewSlides.length} composable story slides ready to share.`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStoryOpen(true)}
                  className="w-full min-h-[40px] rounded-xl bg-emerald-400 text-[#09110D] text-xs font-bold cursor-pointer"
                >
                  Play Interactive Preview
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {storyOpen && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
          <button
            type="button"
            onClick={() => setStoryOpen(false)}
            aria-label="Close story preview"
            className="fixed top-4 right-4 z-50 min-w-[44px] min-h-[44px] rounded-full bg-white/15 text-white inline-flex items-center justify-center hover:bg-white/25 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <WrappedStoryPlayer story={previewStory} onClose={() => setStoryOpen(false)} />
        </div>
      )}
    </div>
  );
}
