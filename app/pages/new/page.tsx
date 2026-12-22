'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Sparkles, Lock, Plus, Search } from 'lucide-react';
import {
  PAGE_TEMPLATE_OUTLINES,
  type PageTemplateCategory,
  type PageTemplateOutline,
} from '@/lib/pages/templates';
import { LOOKS_CATALOG } from '@/lib/looks/catalog';
import { LookRenderer } from '@/components/looks/LookRenderer';
import { TemplateThumbnail } from '@/components/pages/TemplateThumbnail';
import { getTemplatePreview } from '@/lib/pages/templatePreviews';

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

export default function NewPageFlow() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [category, setCategory] = useState<PageTemplateCategory | 'all'>('all');
  const [tierFilter, setTierFilter] = useState<'all' | 'free' | 'pro' | 'plus' | 'ultra'>('all');
  const [search, setSearch] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<PageTemplateOutline>(PAGE_TEMPLATE_OUTLINES[0]);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugStatus, setSlugStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [subtitle, setSubtitle] = useState('');
  const [lookId, setLookId] = useState(PAGE_TEMPLATE_OUTLINES[0].defaultLookId);
  const [listedInDirectory, setListedInDirectory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Support deep links from /pages starter cards (?category=digital_card, ?template=..., ?scratch=1)
  useEffect(() => {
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
        setSelectedTemplate(found);
        setLookId(found.defaultLookId);
        setTitle(found.name);
        setSlug(`${found.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Math.floor(100 + Math.random() * 900)}`);
        setStep(2);
      }
    } else if (scratch === '1') {
      const blank = PAGE_TEMPLATE_OUTLINES[0];
      setSelectedTemplate(blank);
      setLookId(blank.defaultLookId);
      setTitle('');
      setSlug(`my-page-${Math.floor(100 + Math.random() * 900)}`);
      setStep(2);
    }
  }, []);

  const checkSlugAvailability = async (val: string) => {
    const clean = val.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    setSlug(clean);
    if (clean.length < 3) {
      setSlugStatus('idle');
      return;
    }
    setSlugStatus('checking');
    try {
      const res = await fetch(`/api/pages/check-slug?slug=${encodeURIComponent(clean)}`);
      const json = await res.json();
      setSlugStatus(json.available ? 'available' : 'taken');
    } catch {
      setSlugStatus('idle');
    }
  };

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
    setSelectedTemplate(tpl);
    setLookId(tpl.defaultLookId);
    setTitle(tpl.name);
    setSlug(`${tpl.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Math.floor(100 + Math.random() * 900)}`);
    setStep(2);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartScratch = () => {
    const blank = PAGE_TEMPLATE_OUTLINES[0];
    setSelectedTemplate(blank);
    setLookId(blank.defaultLookId);
    setTitle('');
    setSubtitle('');
    setSlug(`my-page-${Math.floor(100 + Math.random() * 900)}`);
    setStep(2);
  };

  const handleCreate = async (publishNow: boolean) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || selectedTemplate.name,
          slug: slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
          kind: mapCategoryToKind(selectedTemplate.category),
          templateId: selectedTemplate.id,
          lookId,
          subtitle: subtitle.trim(),
          publishNow,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not create page.');
        return;
      }
      router.push(data.url || '/pages');
    } catch {
      setError('Network error while creating page.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-6 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <Link
              href="/pages"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3"
              aria-label="Back to pages"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-brand">
                Step {step} of 3 · Page Creator
              </p>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                {step === 1
                  ? 'Select a template'
                  : step === 2
                    ? 'Name & URL slug'
                    : 'Choose Look & Publish'}
              </h1>
              {step === 1 && (
                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                  You&apos;ll be able to change the content, colors, and layout later.
                </p>
              )}
            </div>
          </div>

          {step > 1 && (
            <button
              type="button"
              onClick={() => setStep(step === 3 ? 2 : 1)}
              className="min-h-[44px] px-4 rounded-xl bg-surface-2 border border-border text-sm font-medium cursor-pointer"
            >
              {step === 3 ? 'Back to details' : 'Change template'}
            </button>
          )}
        </header>

        {step === 1 ? (
          <div className="flex flex-col lg:flex-row gap-6 items-start">
            {/* Left sticky filter rail (Desktop) + horizontal strip (Mobile) */}
            <aside className="w-full lg:w-56 shrink-0 lg:sticky lg:top-6 space-y-4">
              <button
                type="button"
                onClick={handleStartScratch}
                className="w-full min-h-[44px] px-4 rounded-xl border border-[#2563EB] text-[#2563EB] hover:bg-[#2563EB]/8 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Start from scratch</span>
              </button>

              {/* Search */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search templates…"
                  className="w-full min-h-[40px] rounded-xl bg-surface-1 border border-border pl-8 pr-3 text-xs"
                />
              </div>

              {/* Desktop vertical category rail */}
              <nav className="hidden lg:block space-y-1">
                <button
                  type="button"
                  onClick={() => setCategory('all')}
                  className={`w-full text-left px-3 py-2 rounded-xl text-sm flex items-center justify-between transition-colors cursor-pointer ${
                    category === 'all'
                      ? 'bg-[#2563EB]/12 text-[#2563EB] font-semibold'
                      : 'text-muted-foreground hover:bg-surface-2 hover:text-foreground'
                  }`}
                >
                  <span>All templates</span>
                  <span className="text-xs font-mono opacity-70">{categoryCounts.all}</span>
                </button>
                <p className="px-3 pt-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  By use case
                </p>
                {(Object.keys(CATEGORY_LABELS) as Array<PageTemplateCategory | 'all'>)
                  .filter((c) => c !== 'all')
                  .map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`w-full text-left px-3 py-2 rounded-xl text-[13px] flex items-center justify-between transition-colors cursor-pointer ${
                        category === cat
                          ? 'bg-[#2563EB]/12 text-[#2563EB] font-semibold'
                          : 'text-muted-foreground hover:bg-surface-2 hover:text-foreground'
                      }`}
                    >
                      <span className="truncate">{CATEGORY_LABELS[cat]}</span>
                      <span className="text-xs font-mono opacity-65 shrink-0">{categoryCounts[cat] || 0}</span>
                    </button>
                  ))}

                <p className="px-3 pt-4 pb-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Plan tier
                </p>
                <div className="flex flex-wrap gap-1.5 px-2">
                  {(['all', 'free', 'pro', 'plus', 'ultra'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTierFilter(t)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono uppercase border cursor-pointer ${
                        tierFilter === t
                          ? 'bg-foreground text-background border-foreground font-bold'
                          : 'bg-surface-1 text-muted-foreground border-border hover:text-foreground'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </nav>

              {/* Mobile horizontal category chips */}
              <div className="flex lg:hidden items-center gap-2 overflow-x-auto pb-1">
                {(Object.keys(CATEGORY_LABELS) as Array<PageTemplateCategory | 'all'>).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border cursor-pointer ${
                      category === cat
                        ? 'bg-[#2563EB] text-white border-[#2563EB]'
                        : 'bg-surface-1 text-muted-foreground border-border'
                    }`}
                  >
                    {CATEGORY_LABELS[cat]} ({categoryCounts[cat] || 0})
                  </button>
                ))}
              </div>
            </aside>

            {/* Right visual specimen grid */}
            <div className="flex-1 min-w-0 space-y-4">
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
                <div className="rounded-2xl bg-surface-1 border border-border p-10 text-center text-sm text-muted-foreground">
                  No templates match your filter. Try clearing search or tier filters.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
                  {filtered.map((tpl) => (
                    <div key={tpl.id} className="space-y-2">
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
                        <span className="text-xs sm:text-[13px] font-semibold text-foreground group-hover:text-brand truncate">
                          {tpl.name}
                        </span>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono uppercase bg-surface-2 border border-border text-muted-foreground shrink-0">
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
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 rounded-2xl bg-surface-1 border border-border p-5 space-y-4">
              <div className="flex items-center gap-2 text-xs font-mono uppercase text-brand">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Template: {selectedTemplate.name}</span>
              </div>

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">Page title</span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={selectedTemplate.name}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-surface-2 border border-border text-sm"
                />
              </label>

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium flex items-center justify-between gap-2">
                  <span>URL slug (/p/…)</span>
                  {slugStatus === 'available' && <span className="text-xs font-mono text-brand">Available</span>}
                  {slugStatus === 'taken' && <span className="text-xs font-mono text-destructive">Unavailable</span>}
                </span>
                <input
                  value={slug}
                  onChange={(e) => checkSlugAvailability(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-surface-2 border border-border font-mono text-sm"
                />
              </label>

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">Subtitle</span>
                <input
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Short tagline shown under your title"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-surface-2 border border-border text-sm"
                />
              </label>

              <div className="space-y-2">
                <span className="text-sm font-medium block">Choose Look ({LOOKS_CATALOG.length} available)</span>
                <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                  {LOOKS_CATALOG.map((look) => (
                    <button
                      key={look.id}
                      type="button"
                      onClick={() => setLookId(look.id)}
                      className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                        lookId === look.id
                          ? 'bg-brand/15 border-brand text-foreground font-semibold'
                          : 'bg-surface-2 border-border text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate">{look.name}</span>
                        {lookId === look.id && <Check className="w-3.5 h-3.5 text-brand shrink-0" />}
                      </div>
                      <span className="text-[10px] font-mono uppercase opacity-70">{look.minTier}</span>
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div className="rounded-xl bg-destructive/10 border border-destructive/30 px-3 py-2 text-xs text-destructive">
                  {error}
                </div>
              )}

              {step === 2 ? (
                <button
                  type="button"
                  disabled={!title.trim() || slugStatus === 'taken'}
                  onClick={() => setStep(3)}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Continue to Look &amp; Publish →
                </button>
              ) : (
                <>
                  <label className="flex items-start gap-2.5 rounded-xl bg-surface-2 border border-border p-3 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={listedInDirectory}
                      onChange={(e) => setListedInDirectory(e.target.checked)}
                      className="mt-0.5 accent-[hsl(var(--brand))]"
                    />
                    <span className="text-muted-foreground">
                      <strong className="text-foreground block">Opt in to Public Showcase Directory</strong>
                      Default off. You can revoke publicity consent anytime in Settings.
                    </span>
                  </label>

                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleCreate(true)}
                      className="flex-1 min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground text-sm font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {saving ? 'Creating…' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleCreate(false)}
                      className="min-h-[44px] px-4 rounded-xl bg-surface-2 border border-border text-sm font-medium disabled:opacity-50 cursor-pointer"
                    >
                      Save draft
                    </button>
                  </div>
                </>
              )}
            </div>

            <div className="lg:col-span-7 space-y-5">
              {/* Live Phone Mockup showing the selected template design */}
              <div className="rounded-3xl bg-surface-1 border border-border p-6 flex flex-col items-center gap-3">
                <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  Live template preview · /p/{slug || 'your-page'}
                </span>
                <div className="w-[240px] sm:w-[270px] rounded-[34px] p-2.5 bg-[#121417] shadow-2xl border border-white/15">
                  <TemplateThumbnail
                    template={selectedTemplate}
                    titleOverride={title}
                    subtitleOverride={subtitle}
                    showCrown={false}
                    className="rounded-[24px] border-0"
                  />
                </div>
              </div>

              <LookRenderer
                lookId={lookId}
                title={title || selectedTemplate.name}
                subtitle={subtitle}
                slug={slug || 'your-page'}
                kind={mapCategoryToKind(selectedTemplate.category)}
                blocks={selectedTemplate.sections.map((s, i) => ({
                  id: `preview_${i}`,
                  type: s,
                  props: { heading: s.replace(/_/g, ' ') },
                }))}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
