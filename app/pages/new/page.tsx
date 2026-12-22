'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Sparkles, Lock, Plus, Search } from 'lucide-react';
import {
  PAGE_TEMPLATE_OUTLINES,
  type PageTemplateCategory,
  type PageTemplateOutline,
} from '@/lib/pages/templates';
import { LOOKS_CATALOG } from '@/lib/looks/catalog';
import { TemplateThumbnail } from '@/components/pages/TemplateThumbnail';
import { TemplateFieldsEditor } from '@/components/pages/TemplateFieldsEditor';
import { getTemplatePreview } from '@/lib/pages/templatePreviews';
import {
  buildDefaultPageContent,
  type PageCustomContent,
} from '@/lib/pages/templateContent';

const CATEGORY_LABELS: Record<PageTemplateCategory | 'all', string> = {
  all: 'All templates',
  link_in_bio: 'Link-in-bio',
  digital_card: 'Digital business card',
  storefront: 'Products & storefront',
  food: 'Food & menus',
  services: 'Services & booking',
  events: 'Events & promotions',
  community: 'Community & directories',
};

function mapCategoryToKind(category: PageTemplateCategory) {
  switch (category) {
    case 'link_in_bio':
      return 'link_in_bio';
    case 'digital_card':
      return 'digital_card';
    case 'storefront':
      return 'storefront';
    case 'food':
      return 'menu';
    case 'services':
      return 'booking';
    case 'events':
      return 'event';
    default:
      return 'landing';
  }
}

function normalizeSlugInput(val: string): string {
  return val
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-');
}

export default function NewPageFlow() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [category, setCategory] = useState<PageTemplateCategory | 'all'>('all');
  const [tierFilter, setTierFilter] = useState<'all' | 'free' | 'pro' | 'plus' | 'ultra'>('all');
  const [search, setSearch] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<PageTemplateOutline>(PAGE_TEMPLATE_OUTLINES[0]);
  const [isScratchMode, setIsScratchMode] = useState(false);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugStatus, setSlugStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [subtitle, setSubtitle] = useState('');
  const [ctaLabel, setCtaLabel] = useState('');
  const [ctaUrl, setCtaUrl] = useState('');
  const [customContent, setCustomContent] = useState<PageCustomContent>(() =>
    buildDefaultPageContent(PAGE_TEMPLATE_OUTLINES[0].id)
  );
  const [lookId, setLookId] = useState(PAGE_TEMPLATE_OUTLINES[0].defaultLookId);
  const [listedInDirectory, setListedInDirectory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [signedOut, setSignedOut] = useState(false);

  const slugAbortRef = useRef<AbortController | null>(null);
  const slugTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerSlugCheck = (rawVal: string, immediate = false) => {
    const clean = normalizeSlugInput(rawVal);
    setSlug(clean);
    const trimmed = clean.replace(/^-+|-+$/g, '');
    if (slugTimerRef.current) clearTimeout(slugTimerRef.current);
    if (slugAbortRef.current) slugAbortRef.current.abort();

    if (trimmed.length < 3) {
      setSlugStatus('idle');
      return;
    }
    setSlugStatus('checking');

    const run = async () => {
      const controller = new AbortController();
      slugAbortRef.current = controller;
      try {
        const res = await fetch(`/api/pages/check-slug?slug=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        const json = await res.json();
        if (!controller.signal.aborted) {
          setSlugStatus(json.available ? 'available' : 'taken');
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          setSlugStatus('idle');
        }
      }
    };

    if (immediate) {
      void run();
    } else {
      slugTimerRef.current = setTimeout(() => {
        void run();
      }, 280);
    }
  };

  useEffect(() => {
    fetch('/api/settings/profile')
      .then((r) => {
        if (r.status === 401) setSignedOut(true);
      })
      .catch(() => {})
      .finally(() => setAuthChecked(true));

    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const cat = params.get('category') as PageTemplateCategory | null;
    const tplId = params.get('template');
    const scratch = params.get('scratch');

    if (cat && cat in CATEGORY_LABELS) {
      setCategory(cat);
    }
    if (tplId) {
      const found = PAGE_TEMPLATE_OUTLINES.find((t) => t.id === tplId);
      if (found) {
        const spec = getTemplatePreview(found.id);
        setIsScratchMode(false);
        setSelectedTemplate(found);
        setLookId(found.defaultLookId);
        setTitle(found.name);
        setSubtitle(spec.tagline);
        setCtaLabel(spec.cta);
        setCustomContent(buildDefaultPageContent(found.id));
        const generated = `${found.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Math.floor(100 + Math.random() * 900)}`;
        triggerSlugCheck(generated, true);
        setStep(2);
      }
    } else if (scratch === '1') {
      const blank = PAGE_TEMPLATE_OUTLINES[0];
      setIsScratchMode(true);
      setSelectedTemplate(blank);
      setLookId(blank.defaultLookId);
      setTitle('');
      setSubtitle('');
      setCtaLabel('');
      setCustomContent(buildDefaultPageContent(blank.id));
      triggerSlugCheck(`my-page-${Math.floor(100 + Math.random() * 900)}`, true);
      setStep(2);
    }

    return () => {
      if (slugTimerRef.current) clearTimeout(slugTimerRef.current);
      if (slugAbortRef.current) slugAbortRef.current.abort();
    };
  }, []);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: PAGE_TEMPLATE_OUTLINES.length };
    for (const t of PAGE_TEMPLATE_OUTLINES) {
      counts[t.category] = (counts[t.category] || 0) + 1;
    }
    return counts;
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PAGE_TEMPLATE_OUTLINES.filter((t) => {
      if (category !== 'all' && t.category !== category) return false;
      if (tierFilter !== 'all' && t.minTier !== tierFilter) return false;
      if (!q) return true;
      const spec = getTemplatePreview(t.id);
      return (
        t.name.toLowerCase().includes(q) ||
        t.category.replace(/_/g, ' ').includes(q) ||
        spec.brand.toLowerCase().includes(q) ||
        spec.tagline.toLowerCase().includes(q)
      );
    });
  }, [category, tierFilter, search]);

  const handleSelectTemplate = (tpl: PageTemplateOutline) => {
    const spec = getTemplatePreview(tpl.id);
    setIsScratchMode(false);
    setSelectedTemplate(tpl);
    setLookId(tpl.defaultLookId);
    setTitle(tpl.name);
    setSubtitle(spec.tagline);
    setCtaLabel(spec.cta);
    setCtaUrl('');
    setCustomContent(buildDefaultPageContent(tpl.id));
    setError(null);
    const generated = `${tpl.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Math.floor(100 + Math.random() * 900)}`;
    triggerSlugCheck(generated, true);
    setStep(2);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartScratch = () => {
    const blank = PAGE_TEMPLATE_OUTLINES[0];
    setIsScratchMode(true);
    setSelectedTemplate(blank);
    setLookId(blank.defaultLookId);
    setTitle('');
    setSubtitle('');
    setCtaLabel('');
    setCtaUrl('');
    setCustomContent(buildDefaultPageContent(blank.id));
    setError(null);
    triggerSlugCheck(`my-page-${Math.floor(100 + Math.random() * 900)}`, true);
    setStep(2);
  };

  const cleanSlugFinal = normalizeSlugInput(slug).replace(/^-+|-+$/g, '');
  const canProceedDetails = Boolean(title.trim()) && cleanSlugFinal.length >= 3 && slugStatus !== 'taken';

  const handleCreate = async (publishNow: boolean) => {
    if (!canProceedDetails) {
      setError('Enter a page title and an available URL slug (at least 3 characters).');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || selectedTemplate.name,
          slug: cleanSlugFinal,
          kind: mapCategoryToKind(selectedTemplate.category),
          templateId: isScratchMode ? undefined : selectedTemplate.id,
          lookId,
          subtitle: subtitle.trim(),
          ctaLabel: ctaLabel.trim() || undefined,
          ctaUrl: ctaUrl.trim() || undefined,
          monogram: customContent.monogram?.trim() || undefined,
          badgeText: customContent.badgeText?.trim() || undefined,
          secondaryCtaLabel: customContent.secondaryCtaLabel?.trim() || undefined,
          secondaryCtaUrl: customContent.secondaryCtaUrl?.trim() || undefined,
          contactRows: customContent.contactRows,
          stats: customContent.stats,
          items: customContent.items,
          socials: customContent.socials,
          publishNow,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not create page.');
        return;
      }
      if (listedInDirectory && data.page?.id) {
        await fetch('/api/consent/publicity', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pageId: data.page.id,
            listedInDirectory: true,
            featuredInBroadcasts: false,
            source: 'create_flow',
          }),
        }).catch(() => {});
      }
      if (data.trialUsedSavedAsDraft) {
        router.push('/pages?notice=trial_used_draft');
        return;
      }
      router.push(publishNow && !data.savedAsDraft ? data.url || '/pages' : '/pages');
    } catch {
      setError('Network error while creating page.');
    } finally {
      setSaving(false);
    }
  };

  const activeLook = LOOKS_CATALOG.find((l) => l.id === lookId) || LOOKS_CATALOG[0];

  return (
    <div className="text-foreground px-4 py-4 sm:px-6 lg:px-8">
      <div className="w-full space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-border">
          <div className="flex items-center gap-2.5">
            <Link
              href="/pages"
              className="w-8 h-8 rounded-lg bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3 shrink-0"
              aria-label="Back to pages"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-brand leading-none mb-0.5">
                Step {step} of 3 · Page Creator
              </p>
              <h1 className="text-lg font-bold tracking-tight leading-tight">
                {step === 1
                  ? 'Select a template'
                  : step === 2
                    ? 'Name & URL slug'
                    : 'Choose Look & Publish'}
              </h1>
              {step === 1 && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  You&apos;ll be able to change the content, colors, and layout later.
                </p>
              )}
            </div>
          </div>

          {step > 1 && (
            <button
              type="button"
              onClick={() => setStep(step === 3 ? 2 : 1)}
              className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium cursor-pointer"
            >
              {step === 3 ? 'Back to details' : 'Change template'}
            </button>
          )}
        </header>

        {authChecked && signedOut && (
          <div className="rounded-xl bg-surface-1 border border-border px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground">Sign in to save or publish pages to your workspace.</span>
            <Link
              href="/#workspace"
              className="h-8 px-3 rounded-lg bg-brand text-brand-foreground font-semibold inline-flex items-center"
            >
              Sign in
            </Link>
          </div>
        )}

        {step === 1 ? (
          <div className="flex flex-col lg:flex-row gap-5 items-start">
            {/* Left sticky filter rail (Desktop) + horizontal strip (Mobile) */}
            <aside className="w-full lg:w-52 shrink-0 lg:sticky lg:top-4 space-y-3">
              <button
                type="button"
                onClick={handleStartScratch}
                className="w-full h-9 px-3 rounded-lg border border-brand text-brand hover:bg-brand/10 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Start from scratch</span>
              </button>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search templates…"
                  className="w-full h-9 rounded-lg bg-surface-1 border border-border pl-8 pr-2.5 text-xs"
                />
              </div>

              {/* Desktop vertical category rail */}
              <nav className="hidden lg:block space-y-0.5">
                <button
                  type="button"
                  onClick={() => setCategory('all')}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer ${
                    category === 'all'
                      ? 'bg-brand/15 text-brand font-semibold'
                      : 'text-muted-foreground hover:bg-surface-2 hover:text-foreground'
                  }`}
                >
                  <span>All templates</span>
                  <span className="text-[11px] font-mono opacity-70">{categoryCounts.all}</span>
                </button>
                <p className="px-2.5 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  By use case
                </p>
                {(Object.keys(CATEGORY_LABELS) as Array<PageTemplateCategory | 'all'>)
                  .filter((c) => c !== 'all')
                  .map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer ${
                        category === cat
                          ? 'bg-brand/15 text-brand font-semibold'
                          : 'text-muted-foreground hover:bg-surface-2 hover:text-foreground'
                      }`}
                    >
                      <span className="truncate">{CATEGORY_LABELS[cat]}</span>
                      <span className="text-[11px] font-mono opacity-65 shrink-0">{categoryCounts[cat] || 0}</span>
                    </button>
                  ))}

                <p className="px-2.5 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Plan tier
                </p>
                <div className="flex flex-wrap gap-1 px-1.5">
                  {(['all', 'free', 'pro', 'plus', 'ultra'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTierFilter(t)}
                      className={`px-2 py-1 rounded-md text-[10px] font-mono uppercase border cursor-pointer ${
                        tierFilter === t
                          ? 'bg-brand text-brand-foreground border-brand font-bold'
                          : 'bg-surface-1 text-muted-foreground border-border hover:text-foreground'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </nav>

              {/* Mobile horizontal category & tier chips */}
              <div className="lg:hidden space-y-2">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {(Object.keys(CATEGORY_LABELS) as Array<PageTemplateCategory | 'all'>).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border cursor-pointer ${
                        category === cat
                          ? 'bg-brand text-brand-foreground border-brand'
                          : 'bg-surface-1 text-muted-foreground border-border'
                      }`}
                    >
                      {CATEGORY_LABELS[cat]} ({categoryCounts[cat] || 0})
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {(['all', 'free', 'pro', 'plus', 'ultra'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTierFilter(t)}
                      className={`h-7 px-2.5 rounded-md text-[10.5px] font-mono uppercase shrink-0 border cursor-pointer ${
                        tierFilter === t
                          ? 'bg-foreground text-background border-foreground font-bold'
                          : 'bg-surface-1 text-muted-foreground border-border'
                      }`}
                    >
                      {t === 'all' ? 'All plans' : t}
                    </button>
                  ))}
                </div>
              </div>
            </aside>

            {/* Right visual specimen grid */}
            <div className="flex-1 min-w-0 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  Showing <strong className="text-foreground">{filtered.length}</strong> of {PAGE_TEMPLATE_OUTLINES.length} unique templates
                </span>
                {(category !== 'all' || tierFilter !== 'all' || search) && (
                  <button
                    type="button"
                    onClick={() => {
                      setCategory('all');
                      setTierFilter('all');
                      setSearch('');
                    }}
                    className="text-brand font-semibold hover:underline cursor-pointer"
                  >
                    Reset filters
                  </button>
                )}
              </div>

              {filtered.length === 0 ? (
                <div className="rounded-xl bg-surface-1 border border-border p-8 text-center text-xs text-muted-foreground">
                  No templates match your filter. Try clearing search or tier filters.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
                  {filtered.map((tpl) => (
                    <div key={tpl.id} className="space-y-1.5">
                      <TemplateThumbnail
                        template={tpl}
                        interactive
                        onSelect={() => handleSelectTemplate(tpl)}
                      />
                      <button
                        type="button"
                        onClick={() => handleSelectTemplate(tpl)}
                        className="w-full text-left px-0.5 flex items-center justify-between gap-2 group cursor-pointer"
                      >
                        <span className="text-xs font-semibold text-foreground group-hover:text-brand truncate">
                          {tpl.name}
                        </span>
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-mono uppercase bg-surface-2 border border-border text-muted-foreground shrink-0">
                          {tpl.minTier !== 'free' && <Lock className="w-2.5 h-2.5" />}
                          <span>{tpl.minTier}</span>
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 rounded-xl bg-surface-1 border border-border p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase text-brand">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3" />
                  <span>{isScratchMode ? 'Blank Page' : selectedTemplate.name}</span>
                </span>
                <span className="px-1.5 py-0.5 rounded bg-surface-2 border border-border text-[9.5px] text-muted-foreground">
                  {activeLook.name}
                </span>
              </div>

              {step === 2 ? (
                <>
                  <label className="block space-y-1 text-xs">
                    <span className="font-medium">Page title</span>
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={isScratchMode ? 'My Landing Page' : selectedTemplate.name}
                      className="w-full h-9 px-2.5 rounded-lg bg-surface-2 border border-border text-xs"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="font-medium flex items-center justify-between gap-2">
                      <span>URL slug (/p/…)</span>
                      {slugStatus === 'checking' && <span className="text-[10.5px] font-mono text-muted-foreground">Checking…</span>}
                      {slugStatus === 'available' && <span className="text-[10.5px] font-mono text-brand">Available</span>}
                      {slugStatus === 'taken' && <span className="text-[10.5px] font-mono text-destructive">Unavailable</span>}
                    </span>
                    <input
                      value={slug}
                      onChange={(e) => triggerSlugCheck(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg bg-surface-2 border border-border font-mono text-xs"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="font-medium">Subtitle</span>
                    <input
                      value={subtitle}
                      onChange={(e) => setSubtitle(e.target.value)}
                      placeholder="Short tagline shown under your title"
                      className="w-full h-9 px-2.5 rounded-lg bg-surface-2 border border-border text-xs"
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="block space-y-1 text-xs">
                      <span className="font-medium">Primary button text</span>
                      <input
                        value={ctaLabel}
                        onChange={(e) => setCtaLabel(e.target.value)}
                        placeholder={getTemplatePreview(selectedTemplate.id).cta}
                        className="w-full h-9 px-2.5 rounded-lg bg-surface-2 border border-border text-xs"
                      />
                    </label>
                    <label className="block space-y-1 text-xs">
                      <span className="font-medium">Button URL (optional)</span>
                      <input
                        type="url"
                        value={ctaUrl}
                        onChange={(e) => setCtaUrl(e.target.value)}
                        placeholder="https://…"
                        className="w-full h-9 px-2.5 rounded-lg bg-surface-2 border border-border text-xs font-mono"
                      />
                    </label>
                  </div>

                  <TemplateFieldsEditor
                    templateId={selectedTemplate.id}
                    value={customContent}
                    onChange={setCustomContent}
                  />

                  {error && (
                    <div className="rounded-lg bg-destructive/10 border border-destructive/30 px-2.5 py-2 text-xs text-destructive">
                      {error}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={!canProceedDetails}
                    onClick={() => {
                      setError(null);
                      setStep(3);
                    }}
                    className="w-full h-9 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    Continue to Choose Look &amp; Publish →
                  </button>
                </>
              ) : (
                <>
                  <div className="rounded-lg bg-surface-2 border border-border px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{title || selectedTemplate.name}</p>
                      <p className="text-[11px] font-mono text-muted-foreground truncate">/p/{cleanSlugFinal}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="text-[11px] font-semibold text-brand hover:underline shrink-0 cursor-pointer"
                    >
                      Edit details
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-medium block">Choose Look ({LOOKS_CATALOG.length} styles)</span>
                    <div className="grid grid-cols-2 gap-1.5 max-h-60 overflow-y-auto pr-1">
                      {LOOKS_CATALOG.map((look) => (
                        <button
                          key={look.id}
                          type="button"
                          onClick={() => setLookId(look.id)}
                          className={`px-2.5 py-2 rounded-lg border text-left text-[11.5px] transition-colors cursor-pointer ${
                            lookId === look.id
                              ? 'bg-brand/15 border-brand text-foreground font-semibold'
                              : 'bg-surface-2 border-border text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate">{look.name}</span>
                            {lookId === look.id && <Check className="w-3 h-3 text-brand shrink-0" />}
                          </div>
                          <span className="text-[9.5px] font-mono uppercase opacity-65">{look.minTier}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="flex items-start gap-2 rounded-lg bg-surface-2 border border-border p-2.5 text-[11.5px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={listedInDirectory}
                      onChange={(e) => setListedInDirectory(e.target.checked)}
                      className="mt-0.5 w-3.5 h-3.5 accent-brand"
                    />
                    <span className="text-muted-foreground">
                      <strong className="text-foreground block">Opt in to Public Showcase Directory</strong>
                      Default off. Revoke consent anytime in Settings.
                    </span>
                  </label>

                  {error && (
                    <div className="rounded-lg bg-destructive/10 border border-destructive/30 px-2.5 py-2 text-xs text-destructive">
                      {error}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={saving || !canProceedDetails || signedOut}
                      onClick={() => handleCreate(true)}
                      className="flex-1 h-9 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {saving ? 'Publishing…' : 'Publish page'}
                    </button>
                    <button
                      type="button"
                      disabled={saving || !canProceedDetails || signedOut}
                      onClick={() => handleCreate(false)}
                      className="h-9 px-3.5 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium disabled:opacity-50 cursor-pointer"
                    >
                      Save draft
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Single unified live preview */}
            <div className="lg:col-span-7 lg:sticky lg:top-4">
              <div className="rounded-xl bg-surface-1 border border-border p-5 flex flex-col items-center gap-3">
                <div className="w-full flex items-center justify-between gap-2 text-[10.5px] font-mono text-muted-foreground">
                  <span className="uppercase tracking-wider">Live preview</span>
                  <span className="truncate">/p/{cleanSlugFinal || 'your-page'} · {activeLook.name}</span>
                </div>
                <div className="w-[260px] sm:w-[290px] rounded-[34px] p-2.5 bg-[#121417] shadow-2xl border border-white/15">
                  <TemplateThumbnail
                    template={selectedTemplate}
                    lookId={lookId}
                    titleOverride={title}
                    subtitleOverride={subtitle}
                    ctaOverride={ctaLabel}
                    customContent={customContent}
                    showCrown={false}
                    className="rounded-[24px] border-0"
                  />
                </div>
                <p className="text-[11px] text-muted-foreground text-center max-w-sm">
                  {activeLook.character}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                  {selectedTemplate.sections.map((s) => (
                    <span
                      key={s}
                      className="px-2 py-0.5 rounded-md bg-surface-2 border border-border text-[10px] font-mono capitalize text-muted-foreground"
                    >
                      {s.replace(/_/g, ' ')}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
