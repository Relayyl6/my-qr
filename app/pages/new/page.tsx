'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Sparkles, Lock } from 'lucide-react';
import {
  PAGE_TEMPLATE_OUTLINES,
  type PageTemplateCategory,
  type PageTemplateOutline,
} from '@/lib/pages/templates';
import { LOOKS_CATALOG } from '@/lib/looks/catalog';
import { LookRenderer } from '@/components/looks/LookRenderer';

const CATEGORY_LABELS: Record<PageTemplateCategory | 'all', string> = {
  all: 'All (50)',
  link_in_bio: 'Link-in-bio',
  digital_card: 'Digital card',
  storefront: 'Storefront',
  food: 'Food & menus',
  services: 'Services',
  events: 'Events & promos',
  community: 'Community',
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
  const [selectedTemplate, setSelectedTemplate] = useState<PageTemplateOutline>(PAGE_TEMPLATE_OUTLINES[0]);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugStatus, setSlugStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [subtitle, setSubtitle] = useState('');
  const [lookId, setLookId] = useState(PAGE_TEMPLATE_OUTLINES[0].defaultLookId);
  const [listedInDirectory, setListedInDirectory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const filtered = useMemo(
    () =>
      category === 'all'
        ? PAGE_TEMPLATE_OUTLINES
        : PAGE_TEMPLATE_OUTLINES.filter((t) => t.category === category),
    [category]
  );

  const handleSelectTemplate = (tpl: PageTemplateOutline) => {
    setSelectedTemplate(tpl);
    setLookId(tpl.defaultLookId);
    if (!title) setTitle(tpl.name);
    if (!slug) setSlug(`${tpl.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Math.floor(100 + Math.random() * 900)}`);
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
      <div className="max-w-6xl mx-auto space-y-6">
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
                {step === 1 ? 'Pick a template' : step === 2 ? 'Name & URL slug' : 'Choose Look & Publish'}
              </h1>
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
          <div className="space-y-5">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {(Object.keys(CATEGORY_LABELS) as Array<PageTemplateCategory | 'all'>).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    category === cat
                      ? 'bg-brand text-brand-foreground'
                      : 'bg-surface-2 text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl)}
                  className="text-left rounded-2xl bg-surface-1 border border-border hover:border-brand p-5 space-y-3 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono uppercase text-muted-foreground">
                      #{tpl.number} · {tpl.category.replace(/_/g, ' ')}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono uppercase bg-surface-2 border border-border text-muted-foreground">
                      {tpl.minTier !== 'free' && <Lock className="w-2.5 h-2.5" />}
                      <span>{tpl.minTier}</span>
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-foreground">{tpl.name}</h3>
                  <p className="text-xs text-muted-foreground">
                    Sections: {tpl.sections.map((s) => s.replace(/_/g, ' ')).join(' · ')}
                  </p>
                </button>
              ))}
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
                      <strong className="text-foreground block">Opt in to Public Showcase Directory (Workstream H)</strong>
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

            <div className="lg:col-span-7">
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
