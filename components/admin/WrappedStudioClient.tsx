'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Sparkles,
  Loader2,
  Play,
  ExternalLink,
  CheckCircle2,
  X,
  Palette,
  Layers,
  ShieldCheck,
  Library,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Download,
  FileSpreadsheet,
  FileJson,
  Copy,
  Check,
  RefreshCw,
  Ban,
  Globe,
  Lock,
} from 'lucide-react';
import WrappedStoryPlayer, { WrappedPatternBackdrop } from '@/components/WrappedStoryPlayer';
import {
  DEFAULT_WRAPPED_THEME,
  resolveWrappedTheme,
  WRAPPED_ARCHETYPES,
  WRAPPED_THEMES,
  type WrappedArchetypeId,
  type WrappedPattern,
  type WrappedSlide,
  type WrappedSlideKind,
  type WrappedStory,
  type WrappedThemeConfig,
  type WrappedThemeId,
  type WrappedTypography,
} from '@/lib/wrapped/compose';
import {
  exportWrappedStoryCsv,
  exportWrappedStoryJson,
  renderWrappedShareCardBlob,
  triggerBlobDownload,
} from '@/lib/wrapped/exportCard';

type StudioTab = 'setup' | 'slides' | 'theme' | 'publish' | 'library';

interface SavedWrappedDoc {
  id: string;
  scope: 'platform' | 'workspace';
  periodKey: string;
  periodLabel: string;
  periodStartLagos: string;
  periodEndLagos: string;
  version: number;
  slug: string;
  status: 'draft' | 'published' | 'revoked';
  publicShareEnabled: boolean;
  showLocationsPublic: boolean;
  hideLabelsPublic: boolean;
  revokedAt: string | null;
  totalScans: number;
  uniqueVisitors: number;
  archetypeKey: string | null;
  slidesJson: WrappedSlide[];
  themeJson?: Partial<WrappedThemeConfig> | null;
  timezone: string;
  sourceWatermark: string | null;
  updatedAt: string;
}

const DEFAULT_PREVIEW_SLIDES: WrappedSlide[] = [
  {
    id: 'intro',
    kind: 'intro',
    eyebrow: 'DynamicQR Wrapped',
    badge: 'ANNUAL RECAP',
    headline: 'Your 2026 in physical scans',
    subcopy: 'Every printed menu, badge, and storefront link — distilled into one shareable story.',
  },
  {
    id: 'total_scans',
    kind: 'total_scans',
    eyebrow: 'Total Activity',
    badge: 'TOP 5% MOMENTUM',
    headline: 'People showed up',
    metric: '4,280',
    subcopy: 'Up 34% over the previous period across all active QR codes.',
  },
  {
    id: 'top_link',
    kind: 'top_link',
    eyebrow: 'Most Scanned',
    badge: 'TOP PERFORMER',
    headline: 'Menu QR — Flagship',
    metric: '1,640',
    subcopy: 'Your top-performing QR destination this period.',
    chartBars: [
      { label: 'Menu QR', value: 1640, displayValue: '1,640' },
      { label: 'Storefront Bio', value: 1120, displayValue: '1,120' },
      { label: 'Wi-Fi Tent', value: 890, displayValue: '890' },
      { label: 'Promo Flyer', value: 630, displayValue: '630' },
    ],
  },
  {
    id: 'archetype',
    kind: 'archetype',
    eyebrow: 'Your Creator Archetype',
    badge: 'PERSONALITY UNLOCKED',
    headline: 'The Night Owl',
    subcopy: 'Your audience comes alive after sunset.',
    evidence: ['68% of scans happened between 19:00 and 01:00 WAT'],
  },
  {
    id: 'outro',
    kind: 'outro',
    eyebrow: 'Share Your Story',
    headline: 'Keep every printed code alive',
    subcopy: 'Export a crisp share card or jump into full analytics.',
  },
];

const SLIDE_KIND_LABELS: Record<WrappedSlideKind, string> = {
  intro: 'Intro',
  total_scans: 'Total Scans',
  peak_day: 'Peak Day',
  peak_hour: 'Peak Hour',
  top_link: 'Top Link',
  top_country: 'Top Country',
  device_split: 'Device Split',
  repeat_rate: 'Repeat Rate',
  streak: 'Active Streak',
  busiest_month: 'Busiest Month',
  growth: 'Growth',
  archetype: 'Archetype',
  custom: 'Editorial Note',
  outro: 'Outro',
};

const PATTERN_OPTIONS: Array<{ id: WrappedPattern; label: string }> = [
  { id: 'aurora', label: 'Aurora Glow' },
  { id: 'orbs', label: 'Soft Orbs' },
  { id: 'grid', label: 'Studio Grid' },
  { id: 'waves', label: 'Flow Waves' },
  { id: 'minimal', label: 'Minimal' },
];

const TYPOGRAPHY_OPTIONS: Array<{ id: WrappedTypography; label: string; sample: string }> = [
  { id: 'bold', label: 'Kinetic Sans', sample: 'Aa' },
  { id: 'editorial', label: 'Editorial Serif', sample: 'Aa' },
  { id: 'mono', label: 'Tech Mono', sample: 'Aa' },
];

const TIMEZONE_OPTIONS = [
  'Africa/Lagos',
  'UTC',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
  'Africa/Nairobi',
  'Africa/Johannesburg',
];

export function WrappedStudioClient() {
  const [activeTab, setActiveTab] = useState<StudioTab>('setup');
  const [scope, setScope] = useState<'platform' | 'workspace'>('platform');
  const [periodKind, setPeriodKind] = useState<'year' | 'quarter' | 'month' | 'custom'>('year');
  const [year, setYear] = useState(2026);
  const [quarter, setQuarter] = useState(4);
  const [month, setMonth] = useState(12);
  const [customStart, setCustomStart] = useState('2026-01-01');
  const [customEnd, setCustomEnd] = useState('2026-12-31');
  const [timezone, setTimezone] = useState('Africa/Lagos');
  const [customSlug, setCustomSlug] = useState('');
  const [archetypeOverride, setArchetypeOverride] = useState<WrappedArchetypeId | 'auto'>('auto');

  const [theme, setTheme] = useState<WrappedThemeConfig>(DEFAULT_WRAPPED_THEME);
  const [slides, setSlides] = useState<WrappedSlide[]>(DEFAULT_PREVIEW_SLIDES);
  const [selectedSlideIdx, setSelectedSlideIdx] = useState(0);
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);

  const [totalScans, setTotalScans] = useState(4280);
  const [uniqueVisitors, setUniqueVisitors] = useState(2940);
  const [enableShare, setEnableShare] = useState(true);
  const [showLocationsPublic, setShowLocationsPublic] = useState(true);
  const [hideLabelsPublic, setHideLabelsPublic] = useState(true);

  const [generating, setGenerating] = useState(false);
  const [loadingLive, setLoadingLive] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [generatedSlug, setGeneratedSlug] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [storyOpen, setStoryOpen] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'error'; message: string } | null>(null);

  const [savedDocs, setSavedDocs] = useState<SavedWrappedDoc[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [mutatingDocId, setMutatingDocId] = useState<string | null>(null);

  const periodLabel = useMemo(() => {
    if (periodKind === 'month') return `${year}-${String(month).padStart(2, '0')}`;
    if (periodKind === 'quarter') return `Q${quarter} ${year}`;
    if (periodKind === 'custom') return `${customStart} → ${customEnd}`;
    return String(year);
  }, [periodKind, year, quarter, month, customStart, customEnd]);

  const { config: resolvedTheme, preset: activePreset } = useMemo(
    () => resolveWrappedTheme(theme),
    [theme]
  );

  const visibleSlides = useMemo(() => slides.filter((s) => !s.hidden), [slides]);

  const previewStory: WrappedStory = useMemo(() => {
    const archKey =
      archetypeOverride !== 'auto'
        ? archetypeOverride
        : slides.find((s) => s.kind === 'archetype')
          ? 'night_owl'
          : undefined;
    const archSlide = slides.find((s) => s.kind === 'archetype');
    return {
      periodLabel,
      totalScans,
      uniqueVisitors,
      shareSlug: generatedSlug || customSlug || undefined,
      theme: resolvedTheme,
      ...(archSlide
        ? {
            archetype: {
              id: (archKey || 'steady_builder') as WrappedArchetypeId,
              title: archSlide.headline,
              tagline: archSlide.subcopy,
              evidence: archSlide.evidence || [],
            },
          }
        : {}),
      slides,
    };
  }, [periodLabel, totalScans, uniqueVisitors, generatedSlug, customSlug, resolvedTheme, slides, archetypeOverride]);

  const fetchLibrary = useCallback(async () => {
    setLoadingLibrary(true);
    try {
      const res = await fetch('/api/wrapped/documents', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.documents)) {
        setSavedDocs(data.documents);
      }
    } catch {
      // ignore
    } finally {
      setLoadingLibrary(false);
    }
  }, []);

  useEffect(() => {
    fetchLibrary();
  }, [fetchLibrary]);

  const handleLoadLiveMetrics = async () => {
    setLoadingLive(true);
    setStatus(null);
    try {
      const res = await fetch('/api/wrapped/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          previewOnly: true,
          scope,
          periodKind,
          year,
          quarter,
          month,
          customStart,
          customEnd,
          timezone,
          theme: resolvedTheme,
          archetypeOverride,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus({ type: 'error', message: data.error || 'Could not load live metrics.' });
        return;
      }
      if (data.document) {
        setTotalScans(Number(data.document.totalScans || 0));
        setUniqueVisitors(Number(data.document.uniqueVisitors || 0));
        if (Array.isArray(data.document.slides) && data.document.slides.length > 0) {
          setSlides(data.document.slides);
          setSelectedSlideIdx(0);
          setPreviewSlideIdx(0);
        }
        setStatus({
          type: 'ok',
          message: `Loaded live data: ${Number(data.document.totalScans || 0).toLocaleString('en-US')} scans across ${Number(data.document.daysActive || 0)} active day(s).`,
        });
      }
    } catch {
      setStatus({ type: 'error', message: 'Network error loading live metrics.' });
    } finally {
      setLoadingLive(false);
    }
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
          quarter,
          month,
          customStart,
          customEnd,
          timezone,
          customSlug: customSlug.trim() || undefined,
          enableShare,
          showLocationsPublic,
          hideLabelsPublic,
          theme: resolvedTheme,
          sourceWatermark: resolvedTheme.brandName,
          archetypeOverride,
          slidesOverride: slides,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus({ type: 'error', message: data.error || 'Could not generate Wrapped snapshot.' });
        return;
      }
      if (data.document) {
        setTotalScans(Number(data.document.totalScans || 0));
        setUniqueVisitors(Number(data.document.uniqueVisitors || 0));
        if (Array.isArray(data.document.slides) && data.document.slides.length > 0) {
          setSlides(data.document.slides);
        }
      }
      if (data.shareSlug) {
        setGeneratedSlug(data.shareSlug);
      }
      setStatus({
        type: 'ok',
        message: enableShare
          ? `Published snapshot live at /wrapped/${data.shareSlug}!`
          : `Saved draft snapshot (${data.shareSlug}).`,
      });
      fetchLibrary();
    } finally {
      setGenerating(false);
    }
  };

  const handleUpdateSlide = (idx: number, patch: Partial<WrappedSlide>) => {
    setSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const handleMoveSlide = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= slides.length) return;
    setSlides((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
    setSelectedSlideIdx(target);
    setPreviewSlideIdx(target);
  };

  const handleAddCustomSlide = () => {
    const newSlide: WrappedSlide = {
      id: `custom_${Date.now().toString(36)}`,
      kind: 'custom',
      eyebrow: `Note from ${resolvedTheme.brandName}`,
      badge: 'SPOTLIGHT',
      headline: 'Thank you for building with us',
      subcopy: 'Every printed code connected seamlessly to live destinations all year long.',
    };
    setSlides((prev) => {
      const next = [...prev];
      const insertAt = next.length > 1 ? next.length - 1 : next.length;
      next.splice(insertAt, 0, newSlide);
      setSelectedSlideIdx(insertAt);
      setPreviewSlideIdx(insertAt);
      return next;
    });
    setActiveTab('slides');
  };

  const handleDeleteSlide = (idx: number) => {
    if (slides.length <= 1) return;
    setSlides((prev) => prev.filter((_, i) => i !== idx));
    setSelectedSlideIdx((cur) => Math.max(0, Math.min(cur, slides.length - 2)));
    setPreviewSlideIdx(0);
  };

  const handleExportPng = async (mode: 'slide' | 'summary', format: 'story_9_16' | 'square_1_1') => {
    const key = `${mode}-${format}`;
    setExporting(key);
    try {
      const targetSlide = slides[previewSlideIdx] || visibleSlides[0] || slides[0];
      const blob = await renderWrappedShareCardBlob({
        story: previewStory,
        slide: mode === 'slide' ? targetSlide : undefined,
        mode,
        format,
        theme: resolvedTheme,
      });
      if (!blob) return;
      const suffix = format === 'story_9_16' ? '9x16' : '1x1';
      triggerBlobDownload(blob, `wrapped-${periodLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${mode}-${suffix}.png`);
    } finally {
      setExporting(null);
    }
  };

  const handleCopyShareLink = (slug: string) => {
    const url = `${window.location.origin}/wrapped/${slug}`;
    navigator.clipboard?.writeText(url);
    setCopiedSlug(slug);
    window.setTimeout(() => setCopiedSlug(null), 1800);
  };

  const handleMutateDoc = async (docId: string, patch: Record<string, unknown>, message: string) => {
    setMutatingDocId(docId);
    try {
      const res = await fetch(`/api/wrapped/documents/${docId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus({ type: 'error', message: data.error || 'Update failed.' });
        return;
      }
      setStatus({ type: 'ok', message });
      fetchLibrary();
    } finally {
      setMutatingDocId(null);
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    setMutatingDocId(docId);
    try {
      const res = await fetch(`/api/wrapped/documents/${docId}`, { method: 'DELETE' });
      if (res.ok) {
        setSavedDocs((prev) => prev.filter((d) => d.id !== docId));
        setStatus({ type: 'ok', message: 'Snapshot deleted.' });
      }
    } finally {
      setMutatingDocId(null);
    }
  };

  const handleLoadDocIntoEditor = (doc: SavedWrappedDoc) => {
    setScope(doc.scope);
    setTimezone(doc.timezone || 'Africa/Lagos');
    setCustomSlug(doc.slug);
    setGeneratedSlug(doc.slug);
    setTotalScans(doc.totalScans);
    setUniqueVisitors(doc.uniqueVisitors);
    setShowLocationsPublic(doc.showLocationsPublic);
    setHideLabelsPublic(doc.hideLabelsPublic);
    setEnableShare(doc.publicShareEnabled && !doc.revokedAt);
    if (Array.isArray(doc.slidesJson) && doc.slidesJson.length > 0) {
      setSlides(doc.slidesJson);
      setSelectedSlideIdx(0);
      setPreviewSlideIdx(0);
    }
    if (doc.themeJson && typeof doc.themeJson === 'object') {
      setTheme({ ...DEFAULT_WRAPPED_THEME, ...doc.themeJson, ...(doc.sourceWatermark ? { brandName: doc.sourceWatermark } : {}) });
    }
    setActiveTab('slides');
    setStatus({ type: 'ok', message: `Loaded "${doc.slug}" into Studio editor.` });
  };

  const selectedSlide = slides[selectedSlideIdx] || slides[0];
  const phonePreviewSlide = slides[Math.min(previewSlideIdx, slides.length - 1)] || slides[0];
  const phoneFontClass =
    resolvedTheme.typography === 'editorial'
      ? 'font-serif'
      : resolvedTheme.typography === 'mono'
        ? 'font-mono'
        : 'font-sans';

  const tabs: Array<{ id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'setup', label: 'Data & Scope', icon: Sparkles },
    { id: 'slides', label: `Slides (${slides.length})`, icon: Layers },
    { id: 'theme', label: 'Theme & Motion', icon: Palette },
    { id: 'publish', label: 'Export & Privacy', icon: ShieldCheck },
    { id: 'library', label: `Library (${savedDocs.length})`, icon: Library },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-6 sm:px-6 lg:px-8">
      <div className="w-full max-w-[1380px] space-y-5">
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

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loadingLive}
              onClick={handleLoadLiveMetrics}
              className="min-h-[42px] px-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {loadingLive ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5 text-brand" />}
              <span>Pull Live Metrics</span>
            </button>
            <button
              type="button"
              onClick={() => setStoryOpen(true)}
              className="min-h-[42px] px-4 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 text-brand" />
              <span>Full-Screen Story</span>
            </button>
            <button
              type="button"
              disabled={generating}
              onClick={handleGenerate}
              className="min-h-[42px] px-4 rounded-xl bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>{generating ? 'Saving…' : enableShare ? 'Publish Wrapped' : 'Save Draft'}</span>
            </button>
          </div>
        </header>

        <div className="rounded-xl border border-border bg-surface-1 px-4 py-2.5 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2">
          <span>
            Published <strong>platform</strong> snapshots power <code className="font-mono text-foreground">/wrapped/&lt;slug&gt;</code> globally and also apply your theme preset to every signed-in user&apos;s own personal recap at <code className="font-mono text-foreground">/wrapped/me</code>.
          </span>
          <Link href="/wrapped/me" target="_blank" className="font-mono text-brand underline shrink-0">
            Preview /wrapped/me
          </Link>
        </div>

        {status && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2 ${
              status.type === 'error'
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
                : 'bg-brand/10 border-brand/30 text-brand'
            }`}
          >
            <span className="inline-flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {status.message}
            </span>
            {generatedSlug && status.type === 'ok' && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleCopyShareLink(generatedSlug)}
                  className="font-mono text-xs underline inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedSlug === generatedSlug ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedSlug === generatedSlug ? 'Copied' : 'Copy link'}</span>
                </button>
                <Link
                  href={`/wrapped/${generatedSlug}`}
                  target="_blank"
                  className="font-mono text-xs underline inline-flex items-center gap-1"
                >
                  <span>Open /wrapped/{generatedSlug}</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                  active
                    ? 'bg-brand text-brand-foreground border-brand'
                    : 'bg-surface-1 text-muted-foreground hover:text-foreground border-border'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Customizer Panel */}
          <div className="lg:col-span-7 xl:col-span-8 rounded-2xl bg-surface-1 border border-border p-5 sm:p-6 space-y-5">
            {activeTab === 'setup' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="space-y-1.5 text-xs">
                    <span className="font-semibold text-muted-foreground">Scope</span>
                    <select
                      value={scope}
                      onChange={(e) => setScope(e.target.value as 'platform' | 'workspace')}
                      className="w-full min-h-[42px] rounded-xl bg-surface-2 border border-border px-3 text-sm"
                    >
                      <option value="platform">Platform-Wide (Aggregate Only)</option>
                      <option value="workspace">My Workspace Recap</option>
                    </select>
                  </label>

                  <label className="space-y-1.5 text-xs">
                    <span className="font-semibold text-muted-foreground">Period Granularity</span>
                    <select
                      value={periodKind}
                      onChange={(e) => setPeriodKind(e.target.value as 'year' | 'quarter' | 'month' | 'custom')}
                      className="w-full min-h-[42px] rounded-xl bg-surface-2 border border-border px-3 text-sm"
                    >
                      <option value="year">Full Year</option>
                      <option value="quarter">Quarter (Q1–Q4)</option>
                      <option value="month">Single Month</option>
                      <option value="custom">Custom Date Range</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {periodKind !== 'custom' && (
                    <label className="space-y-1.5 text-xs">
                      <span className="font-semibold text-muted-foreground">Year</span>
                      <input
                        type="number"
                        min={2024}
                        max={2035}
                        value={year}
                        onChange={(e) => setYear(Number(e.target.value))}
                        className="w-full min-h-[42px] rounded-xl bg-surface-2 border border-border px-3 text-sm font-mono"
                      />
                    </label>
                  )}

                  {periodKind === 'quarter' && (
                    <label className="space-y-1.5 text-xs">
                      <span className="font-semibold text-muted-foreground">Quarter</span>
                      <select
                        value={quarter}
                        onChange={(e) => setQuarter(Number(e.target.value))}
                        className="w-full min-h-[42px] rounded-xl bg-surface-2 border border-border px-3 text-sm"
                      >
                        <option value={1}>Q1 (Jan–Mar)</option>
                        <option value={2}>Q2 (Apr–Jun)</option>
                        <option value={3}>Q3 (Jul–Sep)</option>
                        <option value={4}>Q4 (Oct–Dec)</option>
                      </select>
                    </label>
                  )}

                  {periodKind === 'month' && (
                    <label className="space-y-1.5 text-xs">
                      <span className="font-semibold text-muted-foreground">Month (1–12)</span>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={month}
                        onChange={(e) => setMonth(Number(e.target.value))}
                        className="w-full min-h-[42px] rounded-xl bg-surface-2 border border-border px-3 text-sm font-mono"
                      />
                    </label>
                  )}

                  {periodKind === 'custom' && (
                    <>
                      <label className="space-y-1.5 text-xs">
                        <span className="font-semibold text-muted-foreground">Start Date</span>
                        <input
                          type="date"
                          value={customStart}
                          onChange={(e) => setCustomStart(e.target.value)}
                          className="w-full min-h-[42px] rounded-xl bg-surface-2 border border-border px-3 text-sm font-mono"
                        />
                      </label>
                      <label className="space-y-1.5 text-xs">
                        <span className="font-semibold text-muted-foreground">End Date</span>
                        <input
                          type="date"
                          value={customEnd}
                          onChange={(e) => setCustomEnd(e.target.value)}
                          className="w-full min-h-[42px] rounded-xl bg-surface-2 border border-border px-3 text-sm font-mono"
                        />
                      </label>
                    </>
                  )}

                  <label className="space-y-1.5 text-xs">
                    <span className="font-semibold text-muted-foreground">Reporting Timezone</span>
                    <select
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl bg-surface-2 border border-border px-3 text-sm"
                    >
                      {TIMEZONE_OPTIONS.map((tz) => (
                        <option key={tz} value={tz}>{tz}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-border">
                  <label className="space-y-1.5 text-xs">
                    <span className="font-semibold text-muted-foreground">Creator Archetype Persona</span>
                    <select
                      value={archetypeOverride}
                      onChange={(e) => {
                        const val = e.target.value as WrappedArchetypeId | 'auto';
                        setArchetypeOverride(val);
                        if (val !== 'auto') {
                          const meta = WRAPPED_ARCHETYPES[val];
                          setSlides((prev) =>
                            prev.map((s) =>
                              s.kind === 'archetype'
                                ? { ...s, headline: meta.title, subcopy: meta.tagline }
                                : s
                            )
                          );
                        }
                      }}
                      className="w-full min-h-[42px] rounded-xl bg-surface-2 border border-border px-3 text-sm"
                    >
                      <option value="auto">Auto-detect from scan behavior</option>
                      {Object.entries(WRAPPED_ARCHETYPES).map(([id, meta]) => (
                        <option key={id} value={id}>{meta.title}</option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1.5 text-xs">
                    <span className="font-semibold text-muted-foreground">Custom Vanity Slug (Optional)</span>
                    <input
                      type="text"
                      value={customSlug}
                      onChange={(e) => setCustomSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                      placeholder="e.g. dynamicqr-2026-annual"
                      className="w-full min-h-[42px] rounded-xl bg-surface-2 border border-border px-3 text-sm font-mono"
                    />
                  </label>
                </div>

                <div className="rounded-xl border border-border bg-surface-2/60 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5 text-xs">
                    <p className="font-semibold">Live Rollup Preview</p>
                    <p className="text-muted-foreground">
                      {totalScans.toLocaleString('en-US')} scans · {uniqueVisitors.toLocaleString('en-US')} unique · Privacy floor: &lt;5 scans suppressed
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={loadingLive}
                    onClick={handleLoadLiveMetrics}
                    className="min-h-[38px] px-3.5 rounded-lg bg-surface-1 border border-border text-xs font-semibold hover:bg-surface-3 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {loadingLive ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5 text-brand" />}
                    <span>Refresh from Database</span>
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'slides' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                {/* Slide Deck List */}
                <div className="md:col-span-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground font-mono">
                      Story Deck ({visibleSlides.length} active)
                    </span>
                    <button
                      type="button"
                      onClick={handleAddCustomSlide}
                      className="px-2.5 py-1 rounded-lg bg-brand/10 text-brand text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-brand/20"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Slide</span>
                    </button>
                  </div>

                  <div className="space-y-1.5 max-h-[460px] overflow-y-auto pr-1">
                    {slides.map((s, idx) => {
                      const active = idx === selectedSlideIdx;
                      return (
                        <div
                          key={s.id}
                          onClick={() => {
                            setSelectedSlideIdx(idx);
                            setPreviewSlideIdx(idx);
                          }}
                          className={`p-2.5 rounded-xl border transition-colors cursor-pointer space-y-1.5 ${
                            active
                              ? 'border-brand bg-brand/10'
                              : 'border-border bg-surface-2/60 hover:bg-surface-2'
                          } ${s.hidden ? 'opacity-50' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-brand truncate">
                              {idx + 1}. {SLIDE_KIND_LABELS[s.kind] || s.kind}
                            </span>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleMoveSlide(idx, -1); }}
                                disabled={idx === 0}
                                className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                                title="Move up"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleMoveSlide(idx, 1); }}
                                disabled={idx === slides.length - 1}
                                className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                                title="Move down"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleUpdateSlide(idx, { hidden: !s.hidden }); }}
                                className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                                title={s.hidden ? 'Show slide' : 'Hide slide'}
                              >
                                {s.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                              </button>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleDeleteSlide(idx); }}
                                disabled={slides.length <= 1}
                                className="p-1 rounded text-rose-500 hover:bg-rose-500/10 disabled:opacity-30 cursor-pointer"
                                title="Delete slide"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          <p className="text-xs font-semibold truncate">{s.headline}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Slide Editor */}
                {selectedSlide && (
                  <div className="md:col-span-7 space-y-3 rounded-xl border border-border bg-surface-2/40 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">Edit Slide #{selectedSlideIdx + 1}</span>
                      <span className="text-[10.5px] font-mono uppercase text-muted-foreground">
                        {SLIDE_KIND_LABELS[selectedSlide.kind] || selectedSlide.kind}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="space-y-1 text-xs">
                        <span className="font-semibold text-muted-foreground">Eyebrow Label</span>
                        <input
                          type="text"
                          value={selectedSlide.eyebrow}
                          onChange={(e) => handleUpdateSlide(selectedSlideIdx, { eyebrow: e.target.value })}
                          className="w-full min-h-[38px] rounded-lg bg-surface-1 border border-border px-2.5 text-xs"
                        />
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="font-semibold text-muted-foreground">Percentile / Badge Pill</span>
                        <input
                          type="text"
                          value={selectedSlide.badge || ''}
                          onChange={(e) => handleUpdateSlide(selectedSlideIdx, { badge: e.target.value })}
                          placeholder="e.g. TOP 1% CREATOR"
                          className="w-full min-h-[38px] rounded-lg bg-surface-1 border border-border px-2.5 text-xs font-mono"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="space-y-1 text-xs sm:col-span-2">
                        <span className="font-semibold text-muted-foreground">Hero Metric (Optional)</span>
                        <input
                          type="text"
                          value={selectedSlide.metric || ''}
                          onChange={(e) => handleUpdateSlide(selectedSlideIdx, { metric: e.target.value })}
                          placeholder="e.g. 4,280 or +34%"
                          className="w-full min-h-[38px] rounded-lg bg-surface-1 border border-border px-2.5 text-xs font-mono"
                        />
                      </label>
                    </div>

                    <label className="space-y-1 text-xs block">
                      <span className="font-semibold text-muted-foreground">Headline</span>
                      <input
                        type="text"
                        value={selectedSlide.headline}
                        onChange={(e) => handleUpdateSlide(selectedSlideIdx, { headline: e.target.value })}
                        className="w-full min-h-[38px] rounded-lg bg-surface-1 border border-border px-2.5 text-xs"
                      />
                    </label>

                    <label className="space-y-1 text-xs block">
                      <span className="font-semibold text-muted-foreground">Subcopy</span>
                      <textarea
                        rows={2}
                        value={selectedSlide.subcopy}
                        onChange={(e) => handleUpdateSlide(selectedSlideIdx, { subcopy: e.target.value })}
                        className="w-full rounded-lg bg-surface-1 border border-border p-2.5 text-xs resize-none"
                      />
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border">
                      <label className="space-y-1 text-xs">
                        <span className="font-semibold text-muted-foreground">Slide Button Label (Optional)</span>
                        <input
                          type="text"
                          value={selectedSlide.ctaLabel || ''}
                          onChange={(e) => handleUpdateSlide(selectedSlideIdx, { ctaLabel: e.target.value })}
                          placeholder="e.g. View Report"
                          className="w-full min-h-[38px] rounded-lg bg-surface-1 border border-border px-2.5 text-xs"
                        />
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="font-semibold text-muted-foreground">Button URL (Optional)</span>
                        <input
                          type="text"
                          value={selectedSlide.ctaUrl || ''}
                          onChange={(e) => handleUpdateSlide(selectedSlideIdx, { ctaUrl: e.target.value })}
                          placeholder="https://... or /analytics"
                          className="w-full min-h-[38px] rounded-lg bg-surface-1 border border-border px-2.5 text-xs font-mono"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'theme' && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground font-mono">
                    Palette Presets (Spotify Festival &amp; Editorial Looks)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {(Object.values(WRAPPED_THEMES)).map((preset) => {
                      const active = theme.themeId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setTheme((prev) => ({ ...prev, themeId: preset.id as WrappedThemeId, customAccent: undefined }))}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer space-y-2 ${
                            active ? 'border-brand ring-2 ring-brand/25 bg-surface-2' : 'border-border bg-surface-2/40 hover:bg-surface-2'
                          }`}
                        >
                          <div
                            className="h-10 rounded-lg border border-black/10 flex items-center justify-end px-2.5"
                            style={{ background: `linear-gradient(135deg, ${preset.bgGradient[0]}, ${preset.bgGradient[1]})` }}
                          >
                            <span className="w-4 h-4 rounded-full shadow" style={{ background: preset.accent }} />
                          </div>
                          <div>
                            <p className="text-xs font-bold">{preset.name}</p>
                            <p className="text-[11px] text-muted-foreground line-clamp-1">{preset.tagline}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-border">
                  <label className="space-y-1.5 text-xs">
                    <span className="font-semibold text-muted-foreground">Backdrop Pattern</span>
                    <select
                      value={theme.pattern}
                      onChange={(e) => setTheme((prev) => ({ ...prev, pattern: e.target.value as WrappedPattern }))}
                      className="w-full min-h-[40px] rounded-xl bg-surface-2 border border-border px-3 text-xs"
                    >
                      {PATTERN_OPTIONS.map((p) => (
                        <option key={p.id} value={p.id}>{p.label}</option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1.5 text-xs">
                    <span className="font-semibold text-muted-foreground">Typography Mood</span>
                    <select
                      value={theme.typography}
                      onChange={(e) => setTheme((prev) => ({ ...prev, typography: e.target.value as WrappedTypography }))}
                      className="w-full min-h-[40px] rounded-xl bg-surface-2 border border-border px-3 text-xs"
                    >
                      {TYPOGRAPHY_OPTIONS.map((t) => (
                        <option key={t.id} value={t.id}>{t.label}</option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1.5 text-xs">
                    <span className="font-semibold text-muted-foreground">Custom Accent Override</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={theme.customAccent || activePreset.accent}
                        onChange={(e) => setTheme((prev) => ({ ...prev, customAccent: e.target.value }))}
                        className="w-10 h-10 rounded-lg border border-border bg-surface-2 cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => setTheme((prev) => ({ ...prev, customAccent: undefined }))}
                        className="text-xs text-muted-foreground hover:text-foreground underline cursor-pointer"
                      >
                        Reset
                      </button>
                    </div>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-border">
                  <label className="space-y-1.5 text-xs">
                    <span className="font-semibold text-muted-foreground">Brand / Watermark Name</span>
                    <input
                      type="text"
                      value={theme.brandName}
                      onChange={(e) => setTheme((prev) => ({ ...prev, brandName: e.target.value }))}
                      className="w-full min-h-[40px] rounded-xl bg-surface-2 border border-border px-3 text-xs"
                    />
                  </label>

                  <label className="space-y-1.5 text-xs">
                    <span className="font-semibold text-muted-foreground">
                      Slide Auto-Advance Pacing ({(theme.slideDurationMs / 1000).toFixed(1)}s)
                    </span>
                    <input
                      type="range"
                      min={2500}
                      max={10000}
                      step={500}
                      value={theme.slideDurationMs}
                      onChange={(e) => setTheme((prev) => ({ ...prev, slideDurationMs: Number(e.target.value) }))}
                      className="w-full accent-brand mt-2"
                    />
                  </label>

                  <label className="space-y-1.5 text-xs">
                    <span className="font-semibold text-muted-foreground">Footer CTA Label</span>
                    <input
                      type="text"
                      value={theme.ctaLabel || ''}
                      onChange={(e) => setTheme((prev) => ({ ...prev, ctaLabel: e.target.value }))}
                      className="w-full min-h-[40px] rounded-xl bg-surface-2 border border-border px-3 text-xs"
                    />
                  </label>

                  <label className="space-y-1.5 text-xs">
                    <span className="font-semibold text-muted-foreground">Footer CTA Destination</span>
                    <input
                      type="text"
                      value={theme.ctaUrl || ''}
                      onChange={(e) => setTheme((prev) => ({ ...prev, ctaUrl: e.target.value }))}
                      className="w-full min-h-[40px] rounded-xl bg-surface-2 border border-border px-3 text-xs font-mono"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-5 pt-2">
                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={theme.showPercentileBadge}
                      onChange={(e) => setTheme((prev) => ({ ...prev, showPercentileBadge: e.target.checked }))}
                      className="w-4 h-4 accent-brand"
                    />
                    <span>Show achievement badges</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={theme.showQrWatermark}
                      onChange={(e) => setTheme((prev) => ({ ...prev, showQrWatermark: e.target.checked }))}
                      className="w-4 h-4 accent-brand"
                    />
                    <span>Show brand watermark on PNG exports</span>
                  </label>
                </div>
              </div>
            )}

            {activeTab === 'publish' && (
              <div className="space-y-5">
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground font-mono">
                    Visibility &amp; Privacy Guardrails
                  </p>
                  <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-surface-2/40 cursor-pointer">
                    <div>
                      <p className="text-xs font-bold">Publish public share link</p>
                      <p className="text-[11px] text-muted-foreground">Makes `/wrapped/&lt;slug&gt;` viewable by anyone with the link.</p>
                    </div>
                    <input type="checkbox" checked={enableShare} onChange={(e) => setEnableShare(e.target.checked)} className="w-4 h-4 accent-brand" />
                  </label>

                  <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-surface-2/40 cursor-pointer">
                    <div>
                      <p className="text-xs font-bold">Show country breakdown publicly</p>
                      <p className="text-[11px] text-muted-foreground">Countries below the 5-scan privacy floor stay suppressed.</p>
                    </div>
                    <input type="checkbox" checked={showLocationsPublic} onChange={(e) => setShowLocationsPublic(e.target.checked)} className="w-4 h-4 accent-brand" />
                  </label>

                  <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-surface-2/40 cursor-pointer">
                    <div>
                      <p className="text-xs font-bold">Anonymize link labels publicly</p>
                      <p className="text-[11px] text-muted-foreground">Replaces private campaign names with &ldquo;your top link&rdquo; on public views.</p>
                    </div>
                    <input type="checkbox" checked={hideLabelsPublic} onChange={(e) => setHideLabelsPublic(e.target.checked)} className="w-4 h-4 accent-brand" />
                  </label>
                </div>

                <div className="space-y-2.5 pt-3 border-t border-border">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground font-mono">
                    Instant Exports (Spotify Share Cards &amp; Bitly Reports)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={Boolean(exporting)}
                      onClick={() => handleExportPng('summary', 'story_9_16')}
                      className="min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>{exporting === 'summary-story_9_16' ? 'Rendering…' : 'Summary Poster (9:16 PNG)'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(exporting)}
                      onClick={() => handleExportPng('summary', 'square_1_1')}
                      className="min-h-[44px] px-4 rounded-xl bg-surface-2 border border-border text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>{exporting === 'summary-square_1_1' ? 'Rendering…' : 'Summary Card (1:1 PNG)'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(exporting)}
                      onClick={() => handleExportPng('slide', 'story_9_16')}
                      className="min-h-[44px] px-4 rounded-xl bg-surface-2 border border-border text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>{exporting === 'slide-story_9_16' ? 'Rendering…' : 'Current Slide (9:16 PNG)'}</span>
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => exportWrappedStoryCsv(previewStory)}
                        className="min-h-[44px] px-3 rounded-xl bg-surface-2 border border-border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <FileSpreadsheet className="w-4 h-4 text-brand" />
                        <span>CSV</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => exportWrappedStoryJson(previewStory)}
                        className="min-h-[44px] px-3 rounded-xl bg-surface-2 border border-border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <FileJson className="w-4 h-4 text-brand" />
                        <span>JSON</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'library' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground font-mono">
                    Saved Wrapped Snapshots
                  </p>
                  <button
                    type="button"
                    onClick={fetchLibrary}
                    className="text-xs text-brand font-semibold inline-flex items-center gap-1 cursor-pointer hover:underline"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingLibrary ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>

                {savedDocs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
                    No saved Wrapped snapshots yet. Click &ldquo;Publish Wrapped&rdquo; or &ldquo;Save Draft&rdquo; to persist your first snapshot.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {savedDocs.map((doc) => {
                      const isLive = doc.status === 'published' && doc.publicShareEnabled && !doc.revokedAt;
                      const busy = mutatingDocId === doc.id;
                      return (
                        <div key={doc.id} className="rounded-xl border border-border bg-surface-2/40 p-3.5 flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold truncate">/wrapped/{doc.slug}</span>
                              <span
                                className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-full font-bold ${
                                  isLive
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                    : doc.revokedAt
                                      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                      : 'bg-surface-3 text-muted-foreground'
                                }`}
                              >
                                {isLive ? 'Live' : doc.revokedAt ? 'Revoked' : doc.status}
                              </span>
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                              {doc.scope} · {doc.periodLabel} · {doc.totalScans.toLocaleString('en-US')} scans · v{doc.version}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleLoadDocIntoEditor(doc)}
                              className="h-8 px-2.5 rounded-lg bg-surface-1 border border-border text-[11px] font-semibold cursor-pointer hover:bg-surface-3"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopyShareLink(doc.slug)}
                              className="h-8 px-2.5 rounded-lg bg-surface-1 border border-border text-[11px] font-semibold cursor-pointer hover:bg-surface-3 inline-flex items-center gap-1"
                            >
                              {copiedSlug === doc.slug ? <Check className="w-3 h-3 text-brand" /> : <Copy className="w-3 h-3" />}
                              <span>{copiedSlug === doc.slug ? 'Copied' : 'Copy'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                handleMutateDoc(
                                  doc.id,
                                  isLive
                                    ? { status: 'draft', publicShareEnabled: false }
                                    : { status: 'published', publicShareEnabled: true, revoked: false },
                                  isLive ? 'Snapshot moved to Draft.' : 'Snapshot published live.'
                                )
                              }
                              className="h-8 px-2.5 rounded-lg bg-surface-1 border border-border text-[11px] font-semibold cursor-pointer hover:bg-surface-3 inline-flex items-center gap-1"
                            >
                              {isLive ? <Lock className="w-3 h-3" /> : <Globe className="w-3 h-3 text-brand" />}
                              <span>{isLive ? 'Unpublish' : 'Publish'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleMutateDoc(doc.id, { revoked: true }, 'Public link revoked.')}
                              title="Revoke share link"
                              className="h-8 px-2 rounded-lg bg-surface-1 border border-border text-[11px] text-amber-600 dark:text-amber-400 cursor-pointer hover:bg-amber-500/10"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                            <Link
                              href={`/wrapped/${doc.slug}`}
                              target="_blank"
                              className="h-8 px-2 rounded-lg bg-surface-1 border border-border text-[11px] inline-flex items-center justify-center hover:bg-surface-3"
                              title="Open live story"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDeleteDoc(doc.id)}
                              className="h-8 px-2 rounded-lg bg-surface-1 border border-border text-rose-500 cursor-pointer hover:bg-rose-500/10"
                              title="Delete snapshot"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT: Live Sticky Phone Preview */}
          <div className="lg:col-span-5 xl:col-span-4 flex flex-col items-center gap-3 lg:sticky lg:top-6">
            <div className="w-full max-w-[360px] rounded-[2.2rem] border-4 border-border bg-surface-1 p-4 shadow-2xl space-y-3">
              <div className="flex items-center gap-1">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setPreviewSlideIdx(idx)}
                    aria-label={`Preview slide ${idx + 1}`}
                    className={`h-1.5 flex-1 rounded-full transition-colors cursor-pointer ${s.hidden ? 'opacity-25' : ''}`}
                    style={{
                      background: idx <= previewSlideIdx ? activePreset.accent : activePreset.isLight ? 'rgba(17,20,15,0.16)' : 'rgba(255,255,255,0.2)',
                    }}
                  />
                ))}
              </div>

              <div
                className={`relative aspect-[9/14] rounded-2xl p-5 flex flex-col justify-between overflow-hidden ${phoneFontClass}`}
                style={{
                  background: `linear-gradient(145deg, ${activePreset.bgGradient[0]} 0%, ${activePreset.bgGradient[1]} 55%, ${activePreset.bgGradient[2]} 100%)`,
                  color: activePreset.textPrimary,
                }}
              >
                <WrappedPatternBackdrop pattern={resolvedTheme.pattern} preset={activePreset} />

                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-widest font-bold truncate" style={{ color: activePreset.accent }}>
                    {resolvedTheme.brandName} · {periodLabel}
                  </span>
                  <span className="text-[10px] font-mono opacity-75 shrink-0">
                    {previewSlideIdx + 1}/{slides.length}
                  </span>
                </div>

                <div className="relative z-10 space-y-2.5 my-auto">
                  {phonePreviewSlide.badge && resolvedTheme.showPercentileBadge && (
                    <span
                      className="inline-block text-[9.5px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                      style={{ background: `${activePreset.accent}24`, color: activePreset.accent }}
                    >
                      {phonePreviewSlide.badge}
                    </span>
                  )}
                  <div className="text-[10px] font-mono uppercase tracking-wider" style={{ color: activePreset.textMuted }}>
                    {phonePreviewSlide.eyebrow}
                  </div>
                  {phonePreviewSlide.metric && (
                    <div className="text-4xl font-black tracking-tight leading-none" style={{ color: activePreset.accent }}>
                      {phonePreviewSlide.metric}
                    </div>
                  )}
                  <h2 className="text-xl font-extrabold tracking-tight leading-tight">
                    {phonePreviewSlide.headline}
                  </h2>
                  <p className="text-xs leading-relaxed" style={{ color: activePreset.textMuted }}>
                    {phonePreviewSlide.subcopy}
                  </p>
                  {phonePreviewSlide.chartBars && phonePreviewSlide.chartBars.length > 0 && (
                    <div className="space-y-1.5 pt-2">
                      {phonePreviewSlide.chartBars.slice(0, 3).map((b, i) => {
                        const maxVal = Math.max(...phonePreviewSlide.chartBars!.map((x) => x.value), 1);
                        return (
                          <div key={i} className="space-y-0.5">
                            <div className="flex justify-between text-[10px] font-mono">
                              <span className="truncate">{b.label}</span>
                              <span style={{ color: activePreset.accent }}>{b.displayValue || b.value}</span>
                            </div>
                            <div className="h-1.5 rounded-full overflow-hidden" style={{ background: activePreset.cardSurface }}>
                              <div className="h-full rounded-full" style={{ width: `${Math.max(10, (b.value / maxVal) * 100)}%`, background: activePreset.accent }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setStoryOpen(true)}
                  className="relative z-10 w-full min-h-[40px] rounded-xl text-xs font-bold cursor-pointer"
                  style={{
                    background: activePreset.accent,
                    color: activePreset.isLight ? '#FFFFFF' : '#09110D',
                  }}
                >
                  Play Interactive Preview
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setPreviewSlideIdx((i) => Math.max(0, i - 1))}
                  disabled={previewSlideIdx === 0}
                  className="h-8 px-3 rounded-lg bg-surface-2 border border-border disabled:opacity-35 cursor-pointer"
                >
                  Prev
                </button>
                <span className="text-[11px] font-mono text-muted-foreground truncate">
                  {SLIDE_KIND_LABELS[phonePreviewSlide.kind] || phonePreviewSlide.kind}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
                  disabled={previewSlideIdx >= slides.length - 1}
                  className="h-8 px-3 rounded-lg bg-surface-2 border border-border disabled:opacity-35 cursor-pointer"
                >
                  Next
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
