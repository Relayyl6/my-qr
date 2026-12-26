'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Check,
  Loader2,
  Plus,
  Trash2,
  Sparkles,
  Image as ImageIcon,
  Sliders,
  Layers,
  Store,
  ExternalLink,
  Gem,
  UtensilsCrossed,
  ShoppingBag,
  ShoppingCart,
  Heart,
  MessageCircle,
  Mail,
} from 'lucide-react';
import ImageUploadField from './ImageUploadField';
import {
  CATALOG_MODE_PRESETS,
  CATALOG_THEMES,
  buildSampleFeaturedShowcase,
  buildSampleSectionsForMode,
  type CatalogFilterMode,
  type CatalogItemSpec,
  type CatalogMode,
  type CatalogSectionSpec,
  type CatalogThemePreset,
  type FeaturedShowcaseSpec,
} from '@/lib/catalog/presets';

export type EditorTabKey = 'brand' | 'featured' | 'sections' | 'controls' | 'commerce';

export interface CatalogStatePayload {
  title: string;
  currency: string;
  catalogMode: CatalogMode;
  themePreset: CatalogThemePreset;
  accentColor: string;
  subtitle: string;
  tagline: string;
  logoUrl: string;
  bannerUrl: string;
  headerCtaLabel: string;
  headerCtaUrl: string;
  showSearch: boolean;
  searchPlaceholder: string;
  filterMode: CatalogFilterMode;
  customFilterTags: string[];
  displayMode: 'cards' | 'list';
  showViewToggle: boolean;
  footerLabel: string;
  enableWishlist: boolean;
  enableCart: boolean;
  whatsappNumber: string;
  orderEmailEnabled: boolean;
  orderNotificationEmail: string;
  featuredShowcase: FeaturedShowcaseSpec;
  sections: CatalogSectionSpec[];
}

interface CatalogFrontEditorModalProps {
  isOpen: boolean;
  itemId: string;
  initialTab?: EditorTabKey;
  focusSectionIndex?: number | null;
  focusItemIndex?: number | null;
  state: CatalogStatePayload;
  rawSpec: any;
  onSaved: (nextState: CatalogStatePayload, savedSpec: any) => void;
  onClose: () => void;
}

function normalizeUrl(val?: string): string {
  const trimmed = (val || '').trim();
  if (!trimmed) return '';
  if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function CommaTagsInput({
  tags,
  onChange,
  placeholder,
}: {
  tags?: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
}) {
  const canonical = (tags || []).join(', ');
  const [raw, setRaw] = useState(canonical);

  useEffect(() => {
    const parsedRaw = raw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const current = tags || [];
    const same =
      parsedRaw.length === current.length &&
      parsedRaw.every((v, idx) => v === current[idx]);
    if (!same) {
      setRaw(canonical);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canonical]);

  return (
    <input
      type="text"
      value={raw}
      onChange={(e) => {
        const nextRaw = e.target.value;
        setRaw(nextRaw);
        onChange(
          nextRaw
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        );
      }}
      placeholder={placeholder}
      className="px-2.5 py-1.5 text-xs rounded-xl border border-white/10 bg-white/[0.04] text-white outline-none focus:border-emerald-400"
    />
  );
}

export default function CatalogFrontEditorModal({
  isOpen,
  itemId,
  initialTab = 'brand',
  focusSectionIndex = null,
  focusItemIndex = null,
  state,
  rawSpec,
  onSaved,
  onClose,
}: CatalogFrontEditorModalProps) {
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<EditorTabKey>(initialTab);
  const [draft, setDraft] = useState<CatalogStatePayload>(state);
  const [expandedItemKey, setExpandedItemKey] = useState<string | null>(null);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [newFilterTag, setNewFilterTag] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setDraft(JSON.parse(JSON.stringify(state)));
    setActiveTab(initialTab);
    setError(null);
    setSavedNotice(false);
    if (focusSectionIndex !== null && focusItemIndex !== null) {
      setExpandedItemKey(`${focusSectionIndex}-${focusItemIndex}`);
    } else if (focusSectionIndex !== null && state.sections[focusSectionIndex]?.items?.length) {
      setExpandedItemKey(`${focusSectionIndex}-0`);
    } else {
      setExpandedItemKey(null);
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, initialTab, focusSectionIndex, focusItemIndex]);

  if (!mounted || !isOpen) return null;

  const currentPreset = CATALOG_MODE_PRESETS[draft.catalogMode] || CATALOG_MODE_PRESETS.restaurant;

  const handleApplyModePreset = (mode: CatalogMode, replaceSampleContent = false) => {
    const preset = CATALOG_MODE_PRESETS[mode];
    setDraft((prev) => {
      const next: CatalogStatePayload = {
        ...prev,
        catalogMode: mode,
        subtitle: preset.defaultSubtitle,
        searchPlaceholder: preset.defaultSearchPlaceholder,
        filterMode: preset.defaultFilterMode,
        themePreset: preset.defaultTheme,
        accentColor: CATALOG_THEMES[preset.defaultTheme].accent,
        displayMode: preset.defaultDisplayMode,
        footerLabel: preset.defaultFooterLabel,
        customFilterTags: replaceSampleContent ? preset.defaultTags : prev.customFilterTags,
      };
      if (replaceSampleContent) {
        next.sections = buildSampleSectionsForMode(mode);
        const sampleHero = buildSampleFeaturedShowcase(mode, prev.title);
        if (sampleHero) {
          next.featuredShowcase = {
            ...sampleHero,
            imageUrl: prev.featuredShowcase.imageUrl || sampleHero.imageUrl,
          };
        }
      }
      return next;
    });
  };

  const handleAddCategory = () => {
    setDraft((prev) => ({
      ...prev,
      sections: [
        ...prev.sections,
        {
          name: `New ${currentPreset.categoryNoun}`,
          items: [],
        },
      ],
    }));
  };

  const handleAddItem = (sIdx: number) => {
    const newId = Date.now().toString();
    setDraft((prev) => {
      const sections = [...prev.sections];
      const nextItems: CatalogItemSpec[] = [
        ...sections[sIdx].items,
        {
          id: newId,
          title: `New ${currentPreset.itemNoun}`,
          description: '',
          price: '',
          imageUrl: '',
          galleryUrls: [],
          tags: [],
          metaText: '',
          badge: '',
          ctaLabel: prev.catalogMode === 'restaurant' ? '' : 'Order / Inquire',
          ctaUrl: '',
          isSoldOut: false,
        },
      ];
      sections[sIdx] = { ...sections[sIdx], items: nextItems };
      setExpandedItemKey(`${sIdx}-${nextItems.length - 1}`);
      return { ...prev, sections };
    });
  };

  const updateItemField = <K extends keyof CatalogItemSpec>(
    sIdx: number,
    iIdx: number,
    key: K,
    value: CatalogItemSpec[K]
  ) => {
    setDraft((prev) => {
      const sections = [...prev.sections];
      const items = [...sections[sIdx].items];
      items[iIdx] = { ...items[iIdx], [key]: value };
      sections[sIdx] = { ...sections[sIdx], items };
      return { ...prev, sections };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) {
      setError('Store / Catalog title is required.');
      return;
    }
    setSaving(true);
    setError(null);

    try {
      const cleanedSections = draft.sections.map((sec) => ({
        ...sec,
        name: sec.name.trim() || 'Collection',
        items: sec.items.map((it) => ({
          ...it,
          ctaUrl: normalizeUrl(it.ctaUrl),
          galleryUrls: Array.isArray(it.galleryUrls) ? it.galleryUrls.filter(Boolean) : [],
          tags: Array.isArray(it.tags) ? it.tags.map((t) => t.trim()).filter(Boolean) : [],
        })),
      }));

      const cleanedFeatured: FeaturedShowcaseSpec = {
        ...draft.featuredShowcase,
        ctaUrl: normalizeUrl(draft.featuredShowcase.ctaUrl),
        galleryUrls: Array.isArray(draft.featuredShowcase.galleryUrls)
          ? draft.featuredShowcase.galleryUrls.filter(Boolean)
          : [],
      };

      const { scanEvents: _se, leads: _ld, orders: _or, ...safeBaseSpec } =
        rawSpec && typeof rawSpec === 'object' ? rawSpec : {};

      const nextSpec = {
        ...safeBaseSpec,
        currency: draft.currency,
        catalogMode: draft.catalogMode,
        themePreset: draft.themePreset,
        accentColor: draft.accentColor,
        subtitle: draft.subtitle,
        tagline: draft.tagline,
        logoUrl: draft.logoUrl || null,
        bannerUrl: draft.bannerUrl || null,
        headerCtaLabel: draft.headerCtaLabel,
        headerCtaUrl: normalizeUrl(draft.headerCtaUrl),
        showSearch: draft.showSearch,
        searchPlaceholder: draft.searchPlaceholder,
        filterMode: draft.filterMode,
        customFilterTags: draft.customFilterTags.map((t) => t.trim()).filter(Boolean),
        displayMode: draft.displayMode,
        showViewToggle: draft.showViewToggle,
        footerLabel: draft.footerLabel,
        enableWishlist: draft.enableWishlist,
        enableCart: draft.enableCart,
        whatsappNumber: draft.whatsappNumber.trim(),
        orderEmailEnabled: draft.orderEmailEnabled,
        orderNotificationEmail: draft.orderNotificationEmail.trim(),
        featuredShowcase: cleanedFeatured,
        sections: cleanedSections,
      };

      const res = await fetch(`/api/microsaas/${itemId}`, {
        method: 'PATCH',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: draft.title.trim(),
          spec: nextSpec,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save changes');

      const finalState: CatalogStatePayload = {
        ...draft,
        title: draft.title.trim(),
        headerCtaUrl: nextSpec.headerCtaUrl,
        featuredShowcase: cleanedFeatured,
        sections: cleanedSections,
      };
      onSaved(finalState, json.item?.spec || nextSpec);
      setSavedNotice(true);
      setTimeout(() => {
        setSavedNotice(false);
        onClose();
      }, 650);
    } catch (err: any) {
      setError(err.message || 'Could not save catalog updates.');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      style={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0 }}
      className="z-[9999] bg-black/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto overscroll-contain"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl my-auto rounded-3xl border border-[#11140F]/12 dark:border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#F7F8F5] dark:bg-[#101216] text-[#11140F] dark:text-white shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#11140F]/10 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#007A52] dark:text-[#00E9A3] shrink-0" />
              <span className="truncate">Live Storefront &amp; Catalog Editor</span>
            </h3>
            <p className="text-[11px] text-[#11140F]/55 dark:text-white/55 truncate">
              Edit every text, photo, main showcase, lineup, and category live on this page
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/10 dark:hover:bg-[#11140F]/[0.08] dark:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label="Close editor"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-[#11140F]/10 dark:border-white/10 shrink-0">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1 p-1 rounded-xl bg-[#F7F8F5] dark:bg-white/[0.04] border border-[#11140F]/10 dark:border-white/10 text-[11px]">
            {[
              { id: 'brand', label: 'Brand & Theme', icon: Store },
              { id: 'featured', label: 'Spotlight', icon: ImageIcon },
              { id: 'sections', label: `Lineup (${draft.sections.length})`, icon: Layers },
              { id: 'commerce', label: 'Cart & Order', icon: ShoppingCart },
              { id: 'controls', label: 'Filters', icon: Sliders },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as EditorTabKey)}
                  className={`py-1.5 px-2 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer truncate ${
                    active
                      ? 'bg-[#11140F] text-white dark:bg-white dark:text-[#101216] shadow-xs'
                      : 'text-[#11140F]/65 dark:text-white/65 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/[0.04] dark:hover:bg-[#F7F8F5] dark:bg-white/[0.04]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Form Body */}
        <form noValidate onSubmit={handleSave} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 overflow-y-auto space-y-5 flex-1">
            {/* TAB 1: BRAND, PRESET & HEADER */}
            {activeTab === 'brand' && (
              <div className="space-y-4">
                {/* Business Type Preset */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-mono uppercase tracking-wider text-[#11140F]/60 dark:text-white/60">
                      Catalog Mode &amp; Aesthetic Preset
                    </label>
                    <button
                      type="button"
                      onClick={() => handleApplyModePreset(draft.catalogMode, true)}
                      className="text-[10.5px] font-semibold text-amber-700 hover:text-amber-800 dark:text-amber-300 dark:hover:text-amber-200 underline cursor-pointer"
                      title="Load starter sample sections & main spotlight for the selected mode"
                    >
                      Load {currentPreset.shortLabel} Sample Catalog
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        { id: 'restaurant', label: 'Restaurant', icon: UtensilsCrossed },
                        { id: 'jewelry', label: 'Jewelry', icon: Gem },
                        { id: 'retail', label: 'Product Shop', icon: ShoppingBag },
                        { id: 'custom', label: 'Custom', icon: Sparkles },
                      ] as const
                    ).map((m) => {
                      const Icon = m.icon;
                      const isSel = draft.catalogMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleApplyModePreset(m.id, false)}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                            isSel
                              ? 'border-[#007A52] dark:border-[#00E9A3] bg-[#007A52]/10 dark:bg-emerald-500/15 text-[#11140F] dark:text-white'
                              : 'border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03] text-[#11140F]/70 dark:text-white/70 hover:bg-[#11140F]/[0.06] dark:hover:bg-white/[0.07]'
                          }`}
                        >
                          <Icon className={`w-4 h-4 shrink-0 ${isSel ? 'text-[#007A52] dark:text-[#00E9A3]' : 'text-[#11140F]/50 dark:text-white/50'}`} />
                          <span className="text-xs font-semibold truncate">{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Theme Palette */}
                <div className="space-y-2">
                  <label className="text-[11px] font-mono uppercase tracking-wider text-[#11140F]/60 dark:text-white/60 block">
                    Color Palette &amp; Theme
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(Object.values(CATALOG_THEMES) as typeof CATALOG_THEMES[CatalogThemePreset][]).map((tp) => {
                      const isSel = draft.themePreset === tp.id;
                      return (
                        <button
                          key={tp.id}
                          type="button"
                          onClick={() =>
                            setDraft({ ...draft, themePreset: tp.id, accentColor: tp.accent })
                          }
                          className={`p-2 rounded-xl border text-left cursor-pointer transition-all space-y-1.5 ${
                            isSel
                              ? 'border-[#11140F] dark:border-white bg-[#11140F]/[0.06] dark:bg-[#11140F]/[0.08] dark:bg-white/10'
                              : 'border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5]/70 dark:bg-white/[0.02] hover:bg-[#11140F]/[0.05] dark:hover:bg-white/[0.05]'
                          }`}
                        >
                          <div className="flex items-center gap-1">
                            <span className="w-4 h-4 rounded-full border border-[#11140F]/18 dark:border-white/20" style={{ backgroundColor: tp.headerBg }} />
                            <span className="w-4 h-4 rounded-full border border-[#11140F]/18 dark:border-white/20" style={{ backgroundColor: tp.pageBg }} />
                            <span className="w-4 h-4 rounded-full border border-[#11140F]/18 dark:border-white/20" style={{ backgroundColor: tp.accent }} />
                          </div>
                          <div className="text-[11px] font-semibold truncate">{tp.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Name, Currency & Accent */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Brand / Store Name *</label>
                    <input
                      type="text"
                      value={draft.title}
                      onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                      placeholder="e.g. Aurelia Fine Jewelry"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none focus:border-[#007A52] dark:focus:border-[#00E9A3]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Currency</label>
                    <select
                      value={draft.currency}
                      onChange={(e) => setDraft({ ...draft, currency: e.target.value })}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#181B22] text-[#11140F] dark:text-white outline-none"
                    >
                      <option value="$">$ (USD)</option>
                      <option value="₦">₦ (NGN)</option>
                      <option value="€">€ (EUR)</option>
                      <option value="£">£ (GBP)</option>
                      <option value="¥">¥ (JPY)</option>
                      <option value="C$">C$ (CAD)</option>
                      <option value="A$">A$ (AUD)</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Accent Color</label>
                    <div className="flex items-center gap-2 px-2 py-1.5 rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-white/[0.04]">
                      <input
                        type="color"
                        value={draft.accentColor || '#2F6B4F'}
                        onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })}
                        className="w-6 h-5 rounded cursor-pointer bg-transparent border-0"
                      />
                      <span className="text-[11px] font-mono text-[#11140F]/75 dark:text-white/75 truncate">
                        {draft.accentColor}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Subtitle & Tagline */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">
                      Header Subtitle / Eyebrow
                    </label>
                    <input
                      type="text"
                      value={draft.subtitle}
                      onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                      placeholder="e.g. Fine Jewelry & Bespoke Collection"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none focus:border-[#007A52] dark:focus:border-[#00E9A3]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">
                      Storefront Intro / Bio Line (Optional)
                    </label>
                    <input
                      type="text"
                      value={draft.tagline}
                      onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
                      placeholder="e.g. Handcrafted 18K gold rings & necklaces"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none focus:border-[#007A52] dark:focus:border-[#00E9A3]"
                    />
                  </div>
                </div>

                {/* Optional Header CTA */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">
                      Header Action Button Label (Optional)
                    </label>
                    <input
                      type="text"
                      value={draft.headerCtaLabel}
                      onChange={(e) => setDraft({ ...draft, headerCtaLabel: e.target.value })}
                      placeholder="e.g. Order on WhatsApp"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none focus:border-[#007A52] dark:focus:border-[#00E9A3]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">
                      Header Action Link (Optional)
                    </label>
                    <input
                      type="text"
                      value={draft.headerCtaUrl}
                      onChange={(e) => setDraft({ ...draft, headerCtaUrl: e.target.value })}
                      placeholder="https://wa.me/234..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white font-mono outline-none focus:border-[#007A52] dark:focus:border-[#00E9A3]"
                    />
                  </div>
                </div>

                {/* Logo & Banner */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#F7F8F5] dark:bg-white/[0.03] border border-[#11140F]/10 dark:border-white/10">
                  <ImageUploadField
                    label="Brand Logo / Badge"
                    value={draft.logoUrl}
                    onChange={(url) => setDraft({ ...draft, logoUrl: url })}
                    variant="logo"
                    surface="dark"
                  />
                  <ImageUploadField
                    label="Header Cover Background"
                    value={draft.bannerUrl}
                    onChange={(url) => setDraft({ ...draft, bannerUrl: url })}
                    variant="banner"
                    surface="dark"
                  />
                </div>
              </div>
            )}

            {/* TAB 2: MAIN FEATURED IMAGE & LINEUP */}
            {activeTab === 'featured' && (
              <div className="space-y-4">
                <div className="p-3.5 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#11140F] dark:text-white">
                      Main Featured Image &amp; Collection Spotlight
                    </div>
                    <p className="text-[11px] text-[#11140F]/55 dark:text-white/55">
                      Display a hero showcase photo + lineup thumbnails at the top of your catalog before your categories
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={draft.featuredShowcase.enabled}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          featuredShowcase: {
                            ...draft.featuredShowcase,
                            enabled: e.target.checked,
                          },
                        })
                      }
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-[#11140F]/15 dark:bg-white/15 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500" />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#F7F8F5] dark:bg-white/[0.03] border border-[#11140F]/10 dark:border-white/10">
                  <ImageUploadField
                    label="Main Hero / Catalog Image"
                    value={draft.featuredShowcase.imageUrl}
                    onChange={(url) =>
                      setDraft({
                        ...draft,
                        featuredShowcase: { ...draft.featuredShowcase, enabled: true, imageUrl: url },
                      })
                    }
                    variant="banner"
                    surface="dark"
                  />
                  <div className="space-y-2">
                    <ImageUploadField
                      label="Add Photo to Spotlight Lineup"
                      value=""
                      onChange={(url) => {
                        if (!url) return;
                        const existing = draft.featuredShowcase.galleryUrls || [];
                        setDraft({
                          ...draft,
                          featuredShowcase: {
                            ...draft.featuredShowcase,
                            enabled: true,
                            galleryUrls: [...existing, url],
                          },
                        });
                      }}
                      variant="dish"
                      surface="dark"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={newGalleryUrl}
                        onChange={(e) => setNewGalleryUrl(e.target.value)}
                        placeholder="Or paste lineup image URL..."
                        className="flex-1 px-3 py-1.5 text-[11px] rounded-full border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-white/[0.05] text-[#11140F] dark:text-white placeholder-[#11140F]/40 dark:placeholder-white/40 font-mono outline-none focus:border-[#007A52] dark:focus:border-[#00E9A3]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newGalleryUrl.trim()) return;
                          const existing = draft.featuredShowcase.galleryUrls || [];
                          setDraft({
                            ...draft,
                            featuredShowcase: {
                              ...draft.featuredShowcase,
                              enabled: true,
                              galleryUrls: [...existing, newGalleryUrl.trim()],
                            },
                          });
                          setNewGalleryUrl('');
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-[#11140F] text-white hover:bg-[#11140F]/90 dark:bg-white dark:text-[#101216] dark:hover:bg-white/90 text-[11px] font-semibold cursor-pointer transition-colors"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>

                {Array.isArray(draft.featuredShowcase.galleryUrls) &&
                  draft.featuredShowcase.galleryUrls.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-mono uppercase text-[#11140F]/55 dark:text-white/55">
                        Spotlight Lineup Thumbnails ({draft.featuredShowcase.galleryUrls.length})
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {draft.featuredShowcase.galleryUrls.map((url, idx) => (
                          <div key={`${url}-${idx}`} className="relative group w-16 h-16 rounded-xl overflow-hidden border border-[#11140F]/15 dark:border-white/15">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={url} alt="" className="w-full h-full object-cover" />
                            <button
                              type="button"
                              onClick={() => {
                                const next = [...(draft.featuredShowcase.galleryUrls || [])];
                                next.splice(idx, 1);
                                setDraft({
                                  ...draft,
                                  featuredShowcase: { ...draft.featuredShowcase, galleryUrls: next },
                                });
                              }}
                              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 text-white flex items-center justify-center text-[10px] cursor-pointer"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Spotlight Headline</label>
                    <input
                      type="text"
                      value={draft.featuredShowcase.title}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          featuredShowcase: { ...draft.featuredShowcase, title: e.target.value },
                        })
                      }
                      placeholder="e.g. Signature 2026 Bridal Lineup"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none focus:border-[#007A52] dark:focus:border-[#00E9A3]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Badge / Tag</label>
                    <input
                      type="text"
                      value={draft.featuredShowcase.badge || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          featuredShowcase: { ...draft.featuredShowcase, badge: e.target.value },
                        })
                      }
                      placeholder="e.g. Signature Drop"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none focus:border-[#007A52] dark:focus:border-[#00E9A3]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Spotlight Subline</label>
                    <input
                      type="text"
                      value={draft.featuredShowcase.subtitle || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          featuredShowcase: { ...draft.featuredShowcase, subtitle: e.target.value },
                        })
                      }
                      placeholder="e.g. Handcrafted 18K Gold & Freshwater Pearls"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none focus:border-[#007A52] dark:focus:border-[#00E9A3]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Featured Price (Optional)</label>
                    <input
                      type="text"
                      value={draft.featuredShowcase.price || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          featuredShowcase: { ...draft.featuredShowcase, price: e.target.value },
                        })
                      }
                      placeholder="e.g. From $120"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white font-mono outline-none focus:border-[#007A52] dark:focus:border-[#00E9A3]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Spotlight Description</label>
                  <textarea
                    rows={2}
                    value={draft.featuredShowcase.description || ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        featuredShowcase: { ...draft.featuredShowcase, description: e.target.value },
                      })
                    }
                    placeholder="Short story highlighting your flagship collection or pieces..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none focus:border-[#007A52] dark:focus:border-[#00E9A3] resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Spotlight Button Label</label>
                    <input
                      type="text"
                      value={draft.featuredShowcase.ctaLabel || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          featuredShowcase: { ...draft.featuredShowcase, ctaLabel: e.target.value },
                        })
                      }
                      placeholder="e.g. Inquire on WhatsApp"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none focus:border-[#007A52] dark:focus:border-[#00E9A3]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Spotlight Link</label>
                    <input
                      type="text"
                      value={draft.featuredShowcase.ctaUrl || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          featuredShowcase: { ...draft.featuredShowcase, ctaUrl: e.target.value },
                        })
                      }
                      placeholder="https://wa.me/..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white font-mono outline-none focus:border-[#007A52] dark:focus:border-[#00E9A3]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: LINEUP CATEGORIES & ITEMS */}
            {activeTab === 'sections' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#11140F]/75 dark:text-white/75">
                    {currentPreset.categoryNoun}s &amp; {currentPreset.itemNoun}s
                  </span>
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-[#007A52] dark:text-emerald-300 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add {currentPreset.categoryNoun}</span>
                  </button>
                </div>

                {draft.sections.map((section, sIdx) => (
                  <div
                    key={sIdx}
                    className="p-3.5 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={section.name}
                        onChange={(e) => {
                          const sections = [...draft.sections];
                          sections[sIdx] = { ...sections[sIdx], name: e.target.value };
                          setDraft({ ...draft, sections });
                        }}
                        placeholder={`${currentPreset.categoryNoun} Name`}
                        className="flex-1 px-3 py-1.5 text-xs font-bold rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#F7F8F5] dark:bg-[#151820] text-[#11140F] dark:text-white outline-none focus:border-[#007A52] dark:focus:border-[#00E9A3]"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddItem(sIdx)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#11140F]/[0.08] dark:bg-white/10 hover:bg-[#11140F]/15 dark:hover:bg-white/20 text-[#11140F] dark:text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{currentPreset.itemNoun}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const sections = [...draft.sections];
                          sections.splice(sIdx, 1);
                          setDraft({ ...draft, sections });
                        }}
                        className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-500/15 cursor-pointer shrink-0"
                        title={`Delete ${currentPreset.categoryNoun}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-2">
                      {section.items.map((item, iIdx) => {
                        const rowKey = `${sIdx}-${iIdx}`;
                        const isExpanded = expandedItemKey === rowKey;
                        return (
                          <div
                            key={item.id || iIdx}
                            className="p-3 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-[#151820] space-y-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex-1 min-w-[180px] grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <input
                                  type="text"
                                  value={item.title}
                                  onChange={(e) => updateItemField(sIdx, iIdx, 'title', e.target.value)}
                                  placeholder={`${currentPreset.itemNoun} title`}
                                  className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none"
                                />
                                <input
                                  type="text"
                                  value={item.price}
                                  onChange={(e) => updateItemField(sIdx, iIdx, 'price', e.target.value)}
                                  placeholder="Price (e.g. 145 or DM)"
                                  className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none"
                                />
                                <input
                                  type="text"
                                  value={item.metaText || ''}
                                  onChange={(e) => updateItemField(sIdx, iIdx, 'metaText', e.target.value)}
                                  placeholder="Material / Size / Sub-note"
                                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none"
                                />
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setExpandedItemKey(isExpanded ? null : rowKey)}
                                  className="px-2 py-1 rounded-lg bg-[#11140F]/[0.08] dark:bg-white/10 hover:bg-[#11140F]/15 dark:hover:bg-white/20 text-[10.5px] font-semibold text-[#11140F] dark:text-white cursor-pointer"
                                >
                                  {isExpanded ? 'Collapse' : 'Photos & Details'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateItemField(sIdx, iIdx, 'isSoldOut', !item.isSoldOut)}
                                  className={`px-2 py-1 rounded-lg text-[10.5px] font-mono cursor-pointer border ${
                                    item.isSoldOut
                                      ? 'bg-red-500/20 text-red-700 dark:text-red-300 border-red-500/30'
                                      : 'bg-emerald-500/15 text-[#007A52] dark:text-emerald-300 border-emerald-500/25'
                                  }`}
                                >
                                  {item.isSoldOut ? 'Sold Out' : 'In Stock'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const sections = [...draft.sections];
                                    const items = [...sections[sIdx].items];
                                    items.splice(iIdx, 1);
                                    sections[sIdx] = { ...sections[sIdx], items };
                                    setDraft({ ...draft, sections });
                                  }}
                                  className="p-1 text-red-600 dark:text-red-400 hover:text-red-700 dark:text-red-300 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {isExpanded && (
                              <div className="space-y-3 pt-2 border-t border-[#11140F]/10 dark:border-white/10">
                                <textarea
                                  rows={2}
                                  value={item.description}
                                  onChange={(e) => updateItemField(sIdx, iIdx, 'description', e.target.value)}
                                  placeholder="Full description, craftsmanship notes, care instructions..."
                                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none resize-none"
                                />

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <input
                                    type="text"
                                    value={item.badge || ''}
                                    onChange={(e) => updateItemField(sIdx, iIdx, 'badge', e.target.value)}
                                    placeholder="Badge (e.g. NEW, 4.9, Limited)"
                                    className="px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none"
                                  />
                                  <CommaTagsInput
                                    tags={item.tags}
                                    onChange={(nextTags) =>
                                      updateItemField(sIdx, iIdx, 'tags', nextTags)
                                    }
                                    placeholder="Tags (comma-separated, e.g. 18K Gold, Bridal)"
                                  />
                                  <input
                                    type="text"
                                    value={item.ctaLabel || ''}
                                    onChange={(e) => updateItemField(sIdx, iIdx, 'ctaLabel', e.target.value)}
                                    placeholder="Button Label (e.g. Order on WhatsApp)"
                                    className="px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none"
                                  />
                                  <input
                                    type="text"
                                    value={item.ctaUrl || ''}
                                    onChange={(e) => updateItemField(sIdx, iIdx, 'ctaUrl', e.target.value)}
                                    placeholder="Order / Inquiry URL (https://...)"
                                    className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none"
                                  />
                                </div>

                                {draft.filterMode === 'dietary' && (
                                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#11140F]/75 dark:text-white/75">
                                    <label className="flex items-center gap-1.5 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={Boolean(item.isVegetarian)}
                                        onChange={(e) => updateItemField(sIdx, iIdx, 'isVegetarian', e.target.checked)}
                                      />
                                      <span>🌱 Vegetarian</span>
                                    </label>
                                    <label className="flex items-center gap-1.5 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={Boolean(item.isGlutenFree)}
                                        onChange={(e) => updateItemField(sIdx, iIdx, 'isGlutenFree', e.target.checked)}
                                      />
                                      <span>🌾 Gluten-Free</span>
                                    </label>
                                    <label className="flex items-center gap-1.5 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={Boolean(item.isSpicy)}
                                        onChange={(e) => updateItemField(sIdx, iIdx, 'isSpicy', e.target.checked)}
                                      />
                                      <span>🌶️ Spicy</span>
                                    </label>
                                  </div>
                                )}

                                {/* Main Photo & Gallery Lineup Angles */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#F7F8F5] dark:bg-white/[0.03] border border-[#11140F]/10 dark:border-white/10">
                                  <ImageUploadField
                                    label="Main Product Photo"
                                    value={item.imageUrl || ''}
                                    onChange={(url) => updateItemField(sIdx, iIdx, 'imageUrl', url)}
                                    variant="dish"
                                    surface="dark"
                                  />
                                  <ImageUploadField
                                    label="Add Extra Lineup / Angle Photo"
                                    value=""
                                    onChange={(url) => {
                                      if (!url) return;
                                      const existing = Array.isArray(item.galleryUrls) ? item.galleryUrls : [];
                                      updateItemField(sIdx, iIdx, 'galleryUrls', [...existing, url]);
                                    }}
                                    variant="dish"
                                    surface="dark"
                                  />
                                </div>

                                {Array.isArray(item.galleryUrls) && item.galleryUrls.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-[10.5px] font-mono text-[#11140F]/55 dark:text-white/55">
                                      Extra Lineup Photos:
                                    </span>
                                    {item.galleryUrls.map((gUrl, gIdx) => (
                                      <div
                                        key={`${gUrl}-${gIdx}`}
                                        className="relative w-12 h-12 rounded-lg overflow-hidden border border-[#11140F]/18 dark:border-white/20"
                                      >
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img src={gUrl} alt="" className="w-full h-full object-cover" />
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const next = [...(item.galleryUrls || [])];
                                            next.splice(gIdx, 1);
                                            updateItemField(sIdx, iIdx, 'galleryUrls', next);
                                          }}
                                          className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/75 text-white text-[9px] flex items-center justify-center cursor-pointer"
                                        >
                                          ×
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* TAB 4: SEARCH, FILTERS & FOOTER */}
            {activeTab === 'controls' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="p-3 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03] flex items-center justify-between cursor-pointer">
                    <span className="text-xs font-semibold">Show Search Bar</span>
                    <input
                      type="checkbox"
                      checked={draft.showSearch}
                      onChange={(e) => setDraft({ ...draft, showSearch: e.target.checked })}
                    />
                  </label>
                  <label className="p-3 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03] flex items-center justify-between cursor-pointer">
                    <span className="text-xs font-semibold">Show Cards / List Switcher</span>
                    <input
                      type="checkbox"
                      checked={draft.showViewToggle}
                      onChange={(e) => setDraft({ ...draft, showViewToggle: e.target.checked })}
                    />
                  </label>
                </div>

                {draft.showSearch && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Search Input Placeholder</label>
                    <input
                      type="text"
                      value={draft.searchPlaceholder}
                      onChange={(e) => setDraft({ ...draft, searchPlaceholder: e.target.value })}
                      placeholder="Search rings, necklaces, bracelets..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none focus:border-[#007A52] dark:focus:border-[#00E9A3]"
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80 block">
                    Filter Pills Mode
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'tags', label: 'Catalog Tags' },
                      { id: 'dietary', label: 'Dietary (Veg/GF)' },
                      { id: 'none', label: 'Hidden' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDraft({ ...draft, filterMode: opt.id as CatalogFilterMode })
                        }
                        className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                          draft.filterMode === opt.id
                            ? 'bg-[#11140F] text-white dark:bg-white dark:text-[#101216] border-transparent'
                            : 'border-[#11140F]/15 dark:border-white/15 text-[#11140F]/70 dark:text-white/70 hover:bg-[#11140F]/[0.05] dark:hover:bg-white/5'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {draft.filterMode === 'tags' && (
                  <div className="space-y-2.5 p-3.5 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-[11px] font-semibold text-[#11140F]/85 dark:text-white/85">
                        Filter Tag Pills ({draft.customFilterTags.length > 0 ? `${draft.customFilterTags.length} custom` : 'Auto from items'})
                      </label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const collected = new Set<string>();
                            draft.sections.forEach((sec) => {
                              (sec.items || []).forEach((it) => {
                                (it.tags || []).forEach((t) => {
                                  if (t.trim()) collected.add(t.trim());
                                });
                              });
                            });
                            setDraft({ ...draft, customFilterTags: Array.from(collected) });
                          }}
                          className="px-2.5 py-1 rounded-full bg-[#11140F]/[0.07] hover:bg-[#11140F]/[0.14] dark:bg-white/[0.07] dark:hover:bg-white/[0.14] text-[#11140F]/80 dark:text-white/80 text-[10px] font-medium cursor-pointer transition-colors"
                        >
                          Sync from Items
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              customFilterTags: [...CATALOG_MODE_PRESETS[draft.catalogMode].defaultTags],
                            })
                          }
                          className="px-2.5 py-1 rounded-full bg-[#11140F]/[0.07] hover:bg-[#11140F]/[0.14] dark:bg-white/[0.07] dark:hover:bg-white/[0.14] text-[#11140F]/80 dark:text-white/80 text-[10px] font-medium cursor-pointer transition-colors"
                        >
                          Load Presets
                        </button>
                        {draft.customFilterTags.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setDraft({ ...draft, customFilterTags: [] })}
                            className="px-2.5 py-1 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 text-[10px] font-medium cursor-pointer transition-colors"
                          >
                            Reset Auto
                          </button>
                        )}
                      </div>
                    </div>

                    {draft.customFilterTags.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {draft.customFilterTags.map((tag, tIdx) => (
                          <span
                            key={`${tag}-${tIdx}`}
                            className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-medium"
                          >
                            <span>{tag}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  customFilterTags: draft.customFilterTags.filter((_, idx) => idx !== tIdx),
                                })
                              }
                              aria-label={`Remove ${tag}`}
                              className="w-4 h-4 rounded-full bg-[#11140F]/[0.08] dark:bg-white/10 hover:bg-rose-500/40 flex items-center justify-center text-[#11140F]/80 dark:text-white/80 cursor-pointer"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#11140F]/45 dark:text-white/45">
                        Auto mode builds filter pills from item tags automatically. Add custom pills below to choose exact filter buttons and ordering.
                      </p>
                    )}

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newFilterTag}
                        onChange={(e) => setNewFilterTag(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const incoming = newFilterTag
                              .split(',')
                              .map((t) => t.trim())
                              .filter(Boolean);
                            if (incoming.length === 0) return;
                            const next = [...draft.customFilterTags];
                            incoming.forEach((t) => {
                              if (!next.includes(t)) next.push(t);
                            });
                            setDraft({ ...draft, customFilterTags: next });
                            setNewFilterTag('');
                          }
                        }}
                        placeholder="Type tag(s), e.g. 18K Gold, Bridal..."
                        className="flex-1 px-3.5 py-2 text-xs rounded-full border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none focus:border-[#007A52] dark:focus:border-[#00E9A3]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const incoming = newFilterTag
                            .split(',')
                            .map((t) => t.trim())
                            .filter(Boolean);
                          if (incoming.length === 0) return;
                          const next = [...draft.customFilterTags];
                          incoming.forEach((t) => {
                            if (!next.includes(t)) next.push(t);
                          });
                          setDraft({ ...draft, customFilterTags: next });
                          setNewFilterTag('');
                        }}
                        className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-[#11140F] text-white hover:bg-[#11140F]/90 dark:bg-white dark:text-[#101216] dark:hover:bg-white/90 text-xs font-semibold cursor-pointer transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80 block">Default Layout</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, displayMode: 'cards' })}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                        draft.displayMode === 'cards'
                          ? 'bg-[#11140F] text-white dark:bg-white dark:text-[#101216] border-transparent'
                          : 'border-[#11140F]/15 dark:border-white/15 text-[#11140F]/70 dark:text-white/70'
                      }`}
                    >
                      Visual Showcase Cards
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, displayMode: 'list' })}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                        draft.displayMode === 'list'
                          ? 'bg-[#11140F] text-white dark:bg-white dark:text-[#101216] border-transparent'
                          : 'border-[#11140F]/15 dark:border-white/15 text-[#11140F]/70 dark:text-white/70'
                      }`}
                    >
                      Classic Compact List
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Footer Brand Tagline</label>
                  <input
                    type="text"
                    value={draft.footerLabel}
                    onChange={(e) => setDraft({ ...draft, footerLabel: e.target.value })}
                    placeholder="e.g. Fine Jewelry Showcase"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none focus:border-[#007A52] dark:focus:border-[#00E9A3]"
                  />
                </div>
              </div>
            )}

            {/* TAB 5: CART, WISHLIST & CHECKOUT SETTINGS */}
            {activeTab === 'commerce' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-center justify-between p-3.5 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03] cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-emerald-500/15 text-[#007A52] dark:text-[#00E9A3] flex items-center justify-center shrink-0">
                        <ShoppingCart className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-xs font-bold block">Shopping Bag &amp; Cart</span>
                        <span className="text-[10.5px] text-[#11140F]/55 dark:text-white/55">Add items, qty &amp; checkout</span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={draft.enableCart}
                      onChange={(e) => setDraft({ ...draft, enableCart: e.target.checked })}
                      className="accent-emerald-400"
                    />
                  </label>

                  <label className="flex items-center justify-between p-3.5 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03] cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                        <Heart className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-xs font-bold block">Customer Wishlist</span>
                        <span className="text-[10.5px] text-[#11140F]/55 dark:text-white/55">Save favorite pieces</span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={draft.enableWishlist}
                      onChange={(e) => setDraft({ ...draft, enableWishlist: e.target.checked })}
                      className="accent-rose-400"
                    />
                  </label>
                </div>

                {/* WhatsApp Order Line */}
                <div className="p-4 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03] space-y-2.5">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="w-4 h-4 text-[#007A52] dark:text-[#00E9A3] shrink-0" />
                    <label className="text-xs font-bold text-[#11140F] dark:text-white">
                      WhatsApp Checkout Line (Required for WhatsApp Orders)
                    </label>
                  </div>
                  <input
                    type="text"
                    value={draft.whatsappNumber}
                    onChange={(e) => setDraft({ ...draft, whatsappNumber: e.target.value })}
                    placeholder="e.g. +234 801 234 5678 or 15551234567"
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white font-mono outline-none focus:border-[#007A52] dark:focus:border-[#00E9A3]"
                  />
                  <p className="text-[11px] text-[#11140F]/55 dark:text-white/55 leading-relaxed">
                    When customers complete checkout, their full itemized order, descriptions, quantities, delivery info, and calculated total open directly in WhatsApp addressed to this number.
                  </p>
                </div>

                {/* Configurable Order Email Alerts */}
                <div className="p-4 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03] space-y-3">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                        <Mail className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-xs font-bold block">Also Send Orders via Email</span>
                        <span className="text-[10.5px] text-[#11140F]/55 dark:text-white/55">
                          Dispatch a full itemized HTML order email on every checkout
                        </span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={draft.orderEmailEnabled}
                      onChange={(e) => setDraft({ ...draft, orderEmailEnabled: e.target.checked })}
                      className="accent-sky-400"
                    />
                  </label>

                  {draft.orderEmailEnabled && (
                    <div className="space-y-1.5 pt-2 border-t border-[#11140F]/10 dark:border-white/10">
                      <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80 block">
                        Destination Order Email (optional — defaults to your account email)
                      </label>
                      <input
                        type="email"
                        value={draft.orderNotificationEmail}
                        onChange={(e) =>
                          setDraft({ ...draft, orderNotificationEmail: e.target.value })
                        }
                        placeholder="orders@yourbrand.com (leave blank for workspace email)"
                        className="w-full px-3.5 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-white/[0.04] text-[#11140F] dark:text-white outline-none focus:border-sky-400"
                      />
                    </div>
                  )}
                </div>

                {Array.isArray(rawSpec?.orders) && rawSpec.orders.length > 0 && (
                  <div className="p-3.5 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#007A52] dark:text-emerald-300">
                      {rawSpec.orders.length} {rawSpec.orders.length === 1 ? 'order' : 'orders'} logged via storefront
                    </span>
                    <span className="text-[11px] font-mono text-[#007A52]/80 dark:text-emerald-200/75">
                      Latest: {rawSpec.orders[0]?.orderId || ''}
                    </span>
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl border border-red-500/30 bg-red-500/15 text-red-700 dark:text-red-200 text-xs">
                {error}
              </div>
            )}
            {savedNotice && (
              <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-[#007A52] dark:text-emerald-300 text-xs flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>Saved! Your live page &amp; workspace hub are now updated.</span>
              </div>
            )}
          </div>

          {/* Sticky Footer */}
          <div className="px-5 py-3.5 border-t border-[#11140F]/10 dark:border-white/10 flex items-center justify-between gap-2 shrink-0 bg-[#F7F8F5] dark:bg-[#101216]">
            <a
              href="/#workspace?section=menu"
              className="text-[11px] text-[#11140F]/55 dark:text-white/55 hover:text-[#11140F] dark:hover:text-white inline-flex items-center gap-1 transition-colors"
            >
              <span>Open Hub</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-[#11140F]/65 dark:text-white/65 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-[#11140F] text-white hover:bg-[#11140F]/90 dark:bg-white dark:text-[#101216] dark:hover:bg-white/90 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Save Live Changes</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
