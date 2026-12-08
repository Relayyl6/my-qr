'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  UtensilsCrossed,
  Gem,
  ShoppingBag,
  Sparkles,
  LayoutGrid,
  List,
  Pencil,
  ExternalLink,
  Plus,
  Image as ImageIcon,
} from 'lucide-react';
import { APP_URL } from '@/lib/config';
import { getOptimizedStorageUrl } from '@/lib/media';
import ShowcaseCardGrid, { ShowcaseItem, ShowcaseTag } from './ShowcaseCardGrid';
import CatalogFrontEditorModal, {
  type CatalogStatePayload,
  type EditorTabKey,
} from './CatalogFrontEditorModal';
import {
  CATALOG_MODE_PRESETS,
  CATALOG_THEMES,
  type CatalogFilterMode,
  type CatalogItemSpec,
  type CatalogMode,
  type CatalogSectionSpec,
  type CatalogThemePreset,
  type FeaturedShowcaseSpec,
} from '@/lib/catalog/presets';

export type MenuItem = CatalogItemSpec;
export type MenuSection = CatalogSectionSpec;

export interface MenuProps {
  itemId?: string;
  isOwner?: boolean;
  slug?: string;
  title: string;
  currency: string;
  sections: MenuSection[];
  bannerUrl?: string;
  logoUrl?: string;
  showBranding: boolean;
  displayMode?: 'cards' | 'list';
  rawSpec?: any;
}

function normalizeActionHref(url?: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function extractInitialCatalogState(props: MenuProps): CatalogStatePayload {
  const spec = (props.rawSpec && typeof props.rawSpec === 'object' ? props.rawSpec : {}) as any;
  const catalogMode: CatalogMode =
    spec.catalogMode && spec.catalogMode in CATALOG_MODE_PRESETS
      ? spec.catalogMode
      : 'restaurant';
  const preset = CATALOG_MODE_PRESETS[catalogMode];
  const themePreset: CatalogThemePreset =
    spec.themePreset && spec.themePreset in CATALOG_THEMES
      ? spec.themePreset
      : preset.defaultTheme;
  const themePalette = CATALOG_THEMES[themePreset];

  const featured: FeaturedShowcaseSpec =
    spec.featuredShowcase && typeof spec.featuredShowcase === 'object'
      ? {
          enabled: Boolean(spec.featuredShowcase.enabled),
          imageUrl: spec.featuredShowcase.imageUrl || '',
          galleryUrls: Array.isArray(spec.featuredShowcase.galleryUrls)
            ? spec.featuredShowcase.galleryUrls
            : [],
          badge: spec.featuredShowcase.badge || '',
          title: spec.featuredShowcase.title || '',
          subtitle: spec.featuredShowcase.subtitle || '',
          description: spec.featuredShowcase.description || '',
          price: spec.featuredShowcase.price || '',
          ctaLabel: spec.featuredShowcase.ctaLabel || '',
          ctaUrl: spec.featuredShowcase.ctaUrl || '',
        }
      : {
          enabled: false,
          imageUrl: '',
          galleryUrls: [],
          badge: '',
          title: '',
          subtitle: '',
          description: '',
          price: '',
          ctaLabel: '',
          ctaUrl: '',
        };

  return {
    title: props.title || '',
    currency: props.currency || spec.currency || '$',
    catalogMode,
    themePreset,
    accentColor: spec.accentColor || themePalette.accent,
    subtitle: typeof spec.subtitle === 'string' ? spec.subtitle : preset.defaultSubtitle,
    tagline: typeof spec.tagline === 'string' ? spec.tagline : '',
    logoUrl: props.logoUrl || spec.logoUrl || '',
    bannerUrl: props.bannerUrl || spec.bannerUrl || '',
    headerCtaLabel: typeof spec.headerCtaLabel === 'string' ? spec.headerCtaLabel : '',
    headerCtaUrl: typeof spec.headerCtaUrl === 'string' ? spec.headerCtaUrl : '',
    showSearch: spec.showSearch !== false,
    searchPlaceholder:
      typeof spec.searchPlaceholder === 'string' && spec.searchPlaceholder.trim()
        ? spec.searchPlaceholder
        : preset.defaultSearchPlaceholder,
    filterMode:
      spec.filterMode === 'dietary' || spec.filterMode === 'tags' || spec.filterMode === 'none'
        ? spec.filterMode
        : preset.defaultFilterMode,
    customFilterTags: Array.isArray(spec.customFilterTags) ? spec.customFilterTags : [],
    displayMode: (props.displayMode || spec.displayMode) === 'list' ? 'list' : 'cards',
    showViewToggle: spec.showViewToggle !== false,
    footerLabel:
      typeof spec.footerLabel === 'string' && spec.footerLabel.trim()
        ? spec.footerLabel
        : preset.defaultFooterLabel,
    featuredShowcase: featured,
    sections: Array.isArray(props.sections) ? props.sections : [],
  };
}

export default function MenuInteractiveView(props: MenuProps) {
  const { itemId, isOwner = false, showBranding = true, rawSpec } = props;
  const router = useRouter();

  const [catalog, setCatalog] = useState<CatalogStatePayload>(() => extractInitialCatalogState(props));
  const [liveRawSpec, setLiveRawSpec] = useState<any>(rawSpec || {});

  const [activeSection, setActiveSection] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dietaryFilter, setDietaryFilter] = useState<'all' | 'veg' | 'gf' | 'spicy'>('all');
  const [activeTagFilter, setActiveTagFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'list'>(catalog.displayMode);
  const [featuredPhotoIdx, setFeaturedPhotoIdx] = useState(0);

  // Live Front-View Editor state (owner only)
  const [inlineEditMode, setInlineEditMode] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorTab, setEditorTab] = useState<EditorTabKey>('brand');
  const [focusSectionIdx, setFocusSectionIdx] = useState<number | null>(null);
  const [focusItemIdx, setFocusItemIdx] = useState<number | null>(null);

  useEffect(() => {
    const next = extractInitialCatalogState(props);
    setCatalog(next);
    setViewMode(next.displayMode);
    if (props.rawSpec) setLiveRawSpec(props.rawSpec);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.title, props.currency, props.displayMode, props.bannerUrl, props.logoUrl, props.sections, props.rawSpec]);

  const themePalette = CATALOG_THEMES[catalog.themePreset] || CATALOG_THEMES.ink_ivory;
  const isDarkCanvas = themePalette.cardTheme === 'dark';
  const resolvedAccent = catalog.accentColor || themePalette.accent;

  const openEditor = (
    tab: EditorTabKey = 'brand',
    sectionIdx: number | null = null,
    itemIdx: number | null = null
  ) => {
    setEditorTab(tab);
    setFocusSectionIdx(sectionIdx);
    setFocusItemIdx(itemIdx);
    setEditorOpen(true);
  };

  const safeSections = Array.isArray(catalog.sections) ? catalog.sections : [];

  // Derive tag pills when filterMode === 'tags'
  const availableTags = useMemo(() => {
    if (catalog.customFilterTags.length > 0) return catalog.customFilterTags;
    const tagSet = new Set<string>();
    for (const sec of safeSections) {
      for (const it of Array.isArray(sec?.items) ? sec.items : []) {
        for (const t of Array.isArray(it?.tags) ? it.tags : []) {
          if (t && t.trim()) tagSet.add(t.trim());
        }
      }
    }
    return Array.from(tagSet);
  }, [catalog.customFilterTags, safeSections]);

  const filteredSections = safeSections
    .map((section, originalIdx) => {
      const items = (Array.isArray(section?.items) ? section.items : [])
        .map((item, origItemIdx) => ({ ...item, _origItemIdx: origItemIdx }))
        .filter((item) => {
          const matchesSection = activeSection === 'all' || activeSection === section.name;
          const q = searchQuery.trim().toLowerCase();
          const matchesSearch =
            q === '' ||
            item.title.toLowerCase().includes(q) ||
            (item.description || '').toLowerCase().includes(q) ||
            (item.metaText || '').toLowerCase().includes(q) ||
            (Array.isArray(item.tags) && item.tags.some((t) => t.toLowerCase().includes(q)));

          let matchesFilter = true;
          if (catalog.filterMode === 'dietary') {
            matchesFilter =
              dietaryFilter === 'all' ||
              (dietaryFilter === 'veg' && Boolean(item.isVegetarian)) ||
              (dietaryFilter === 'gf' && Boolean(item.isGlutenFree)) ||
              (dietaryFilter === 'spicy' && Boolean(item.isSpicy));
          } else if (catalog.filterMode === 'tags' && activeTagFilter !== 'all') {
            matchesFilter =
              Array.isArray(item.tags) &&
              item.tags.some((t) => t.toLowerCase() === activeTagFilter.toLowerCase());
          }

          return matchesSection && matchesSearch && matchesFilter;
        });
      return { ...section, _origIdx: originalIdx, items };
    })
    .filter((section) => section.items.length > 0 || inlineEditMode);

  const ModeIcon =
    catalog.catalogMode === 'jewelry'
      ? Gem
      : catalog.catalogMode === 'retail'
      ? ShoppingBag
      : catalog.catalogMode === 'custom'
      ? Sparkles
      : UtensilsCrossed;

  const featuredPhotos = useMemo(() => {
    const fs = catalog.featuredShowcase;
    return [
      ...(fs.imageUrl ? [fs.imageUrl] : []),
      ...(Array.isArray(fs.galleryUrls) ? fs.galleryUrls.filter(Boolean) : []),
    ];
  }, [catalog.featuredShowcase]);

  const activeFeaturedPhoto = featuredPhotos[featuredPhotoIdx] || featuredPhotos[0] || '';

  return (
    <div
      className="min-h-screen flex flex-col selection:text-white pb-12 transition-colors"
      style={{ backgroundColor: themePalette.pageBg, color: themePalette.pageText }}
    >
      {/* Top Banner / Storefront Hero */}
      <header
        className="pt-6 pb-7 px-4 sm:px-6 lg:px-8 shadow-md text-center space-y-2.5 relative z-20 overflow-hidden"
        style={{ backgroundColor: themePalette.headerBg, color: themePalette.headerText }}
      >
        {catalog.bannerUrl && (
          <div className="absolute inset-0 z-0 bg-black/45">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getOptimizedStorageUrl(catalog.bannerUrl)}
              alt={catalog.title}
              loading="eager"
              decoding="async"
              className="w-full h-full object-cover opacity-35"
            />
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(to bottom, ${themePalette.headerBg}cc, ${themePalette.headerBg}a6, ${themePalette.headerBg})`,
              }}
            />
          </div>
        )}

        {/* Owner Front-View Controls */}
        {isOwner && itemId && (
          <div className="relative z-20 max-w-6xl mx-auto flex flex-wrap items-center justify-end gap-2 pb-1">
            <button
              type="button"
              onClick={() => setInlineEditMode((v) => !v)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold backdrop-blur-md border transition-all cursor-pointer flex items-center gap-1.5 ${
                inlineEditMode
                  ? 'bg-emerald-500 text-[#0B0D0A] border-emerald-400 shadow-sm'
                  : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
              }`}
              title="Highlight editable blocks directly on this page"
            >
              <Pencil className="w-3 h-3" />
              <span>{inlineEditMode ? 'Inline Edit: ON' : 'Inline Edit'}</span>
            </button>
            <button
              type="button"
              onClick={() => openEditor('brand')}
              className="px-3 py-1 rounded-full bg-white text-[#11140F] hover:bg-white/90 text-[11px] font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Sparkles className="w-3 h-3 text-emerald-600" />
              <span>Customize Page</span>
            </button>
          </div>
        )}

        <div className="relative z-10 space-y-2 max-w-2xl mx-auto">
          {catalog.logoUrl ? (
            <div className="w-16 h-16 rounded-2xl bg-white p-1.5 mx-auto flex items-center justify-center shadow-md border border-white/20 mb-2 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getOptimizedStorageUrl(catalog.logoUrl)}
                alt={catalog.title}
                loading="eager"
                decoding="async"
                className="w-full h-full object-contain rounded-xl"
              />
            </div>
          ) : (
            <div
              className="w-11 h-11 rounded-2xl bg-white/10 mx-auto flex items-center justify-center mb-2 border border-white/15"
              style={{ color: resolvedAccent }}
            >
              <ModeIcon className="w-5 h-5" />
            </div>
          )}

          <div className="flex items-center justify-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-sans">
              {catalog.title}
            </h1>
            {isOwner && inlineEditMode && (
              <button
                type="button"
                onClick={() => openEditor('brand')}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                title="Edit store name, logo, subtitle & theme"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {catalog.subtitle && (
            <p className="text-xs opacity-70 font-mono tracking-wider uppercase">
              {catalog.subtitle}
            </p>
          )}

          {catalog.tagline && (
            <p className="text-xs sm:text-[13px] opacity-80 max-w-lg mx-auto leading-relaxed">
              {catalog.tagline}
            </p>
          )}

          {catalog.headerCtaLabel && catalog.headerCtaUrl && (
            <div className="pt-1">
              <a
                href={normalizeActionHref(catalog.headerCtaUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold text-white shadow-md hover:opacity-90 transition-opacity"
                style={{ backgroundColor: resolvedAccent }}
              >
                <span>{catalog.headerCtaLabel}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          {/* Search Bar */}
          {catalog.showSearch && (
            <div className="max-w-lg mx-auto pt-2.5 flex items-center gap-2">
              <div className="relative flex-1 flex items-center bg-white/12 backdrop-blur-md border border-white/20 rounded-full px-4 py-2.5 text-xs transition-colors shadow-xs">
                <Search className="w-4 h-4 opacity-60 mr-2.5 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={catalog.searchPlaceholder}
                  className="bg-transparent text-white placeholder-white/50 outline-none w-full text-xs"
                />
              </div>
              {isOwner && inlineEditMode && (
                <button
                  type="button"
                  onClick={() => openEditor('controls')}
                  className="p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer shrink-0"
                  title="Edit search placeholder & filters"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-6 space-y-6 flex-1">
        {/* MAIN FEATURED IMAGE & LINEUP HERO CARD (Jewelry / Product Catalog Spotlight) */}
        {catalog.featuredShowcase.enabled &&
        (activeFeaturedPhoto || catalog.featuredShowcase.title || catalog.featuredShowcase.description) ? (
          <section
            className={`${
              activeFeaturedPhoto ? 'max-w-4xl' : 'max-w-3xl'
            } mx-auto w-full rounded-3xl border overflow-hidden shadow-sm transition-all relative`}
            style={{
              backgroundColor: themePalette.surfaceBg,
              borderColor: themePalette.surfaceBorder,
            }}
          >
            {isOwner && inlineEditMode && (
              <button
                type="button"
                onClick={() => openEditor('featured')}
                className="absolute top-3 right-3 z-20 px-3 py-1 rounded-full bg-black/75 hover:bg-black text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer shadow-md"
              >
                <Pencil className="w-3 h-3" />
                <span>Edit Spotlight</span>
              </button>
            )}

            <div className={`grid grid-cols-1 ${activeFeaturedPhoto ? 'md:grid-cols-12' : ''} gap-0`}>
              {activeFeaturedPhoto && (
                <div className="md:col-span-5 relative bg-black/10">
                  <div className="w-full h-44 sm:h-52 md:h-full md:min-h-[200px] relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getOptimizedStorageUrl(activeFeaturedPhoto) || activeFeaturedPhoto}
                      alt={catalog.featuredShowcase.title || catalog.title}
                      className="w-full h-full object-cover"
                    />
                    {catalog.featuredShowcase.badge && (
                      <span
                        className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold text-white shadow-md"
                        style={{ backgroundColor: resolvedAccent }}
                      >
                        {catalog.featuredShowcase.badge}
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div
                className={`${
                  activeFeaturedPhoto ? 'md:col-span-7' : ''
                } p-4 sm:p-5 flex flex-col justify-between gap-3`}
              >
                <div className="space-y-1.5">
                  {!activeFeaturedPhoto && catalog.featuredShowcase.badge && (
                    <span
                      className="inline-block px-2.5 py-0.5 rounded-full text-[10.5px] font-bold text-white"
                      style={{ backgroundColor: resolvedAccent }}
                    >
                      {catalog.featuredShowcase.badge}
                    </span>
                  )}

                  <div className="flex items-start justify-between gap-3 pr-20 sm:pr-24">
                    <h2 className="text-lg sm:text-xl font-extrabold tracking-tight leading-snug">
                      {catalog.featuredShowcase.title || `${catalog.title} Featured Collection`}
                    </h2>
                    {catalog.featuredShowcase.price && (
                      <span
                        className="px-3 py-1 rounded-full text-xs sm:text-sm font-extrabold font-mono shrink-0"
                        style={{
                          backgroundColor: isDarkCanvas ? 'rgba(255,255,255,0.08)' : '#F3EEEA',
                          color: resolvedAccent,
                        }}
                      >
                        {catalog.featuredShowcase.price}
                      </span>
                    )}
                  </div>

                  {catalog.featuredShowcase.subtitle && (
                    <p className="text-xs sm:text-[13px] font-semibold opacity-75">
                      {catalog.featuredShowcase.subtitle}
                    </p>
                  )}

                  {catalog.featuredShowcase.description && (
                    <p className="text-xs sm:text-[13px] opacity-75 leading-relaxed">
                      {catalog.featuredShowcase.description}
                    </p>
                  )}

                  {/* Lineup Thumbnail Switcher */}
                  {featuredPhotos.length > 1 && (
                    <div className="pt-1.5 space-y-1.5">
                      <span className="text-[10px] font-mono uppercase tracking-wider opacity-55 block">
                        Collection Lineup ({featuredPhotos.length} Photos)
                      </span>
                      <div className="flex items-center gap-2 overflow-x-auto pb-1">
                        {featuredPhotos.map((photoUrl, idx) => {
                          const src = getOptimizedStorageUrl(photoUrl) || photoUrl;
                          const isSel = idx === featuredPhotoIdx;
                          return (
                            <button
                              key={`${photoUrl}-${idx}`}
                              type="button"
                              onClick={() => setFeaturedPhotoIdx(idx)}
                              className={`w-12 h-12 rounded-2xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                                isSel ? 'scale-105 shadow-sm' : 'opacity-65 hover:opacity-100 border-transparent'
                              }`}
                              style={isSel ? { borderColor: resolvedAccent } : undefined}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={src} alt="" className="w-full h-full object-cover" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {catalog.featuredShowcase.ctaLabel && catalog.featuredShowcase.ctaUrl && (
                  <div>
                    <a
                      href={normalizeActionHref(catalog.featuredShowcase.ctaUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full text-xs sm:text-sm font-bold text-white shadow-sm hover:opacity-90 transition-opacity"
                      style={{ backgroundColor: resolvedAccent }}
                    >
                      <span>{catalog.featuredShowcase.ctaLabel}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>
            </div>
          </section>
        ) : (
          isOwner &&
          inlineEditMode && (
            <button
              type="button"
              onClick={() => openEditor('featured')}
              className="max-w-3xl mx-auto w-full py-3.5 px-5 rounded-3xl border-2 border-dashed flex items-center justify-center gap-2 text-xs font-semibold opacity-75 hover:opacity-100 transition-opacity cursor-pointer"
              style={{ borderColor: themePalette.surfaceBorder }}
            >
              <ImageIcon className="w-4 h-4" />
              <span>+ Add Main Featured Catalog Image &amp; Collection Lineup</span>
            </button>
          )
        )}

        {/* Category Tabs, Filter Pills & View Switcher */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            <button
              onClick={() => setActiveSection('all')}
              className="px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer border"
              style={
                activeSection === 'all'
                  ? {
                      backgroundColor: themePalette.pillActiveBg,
                      color: themePalette.pillActiveText,
                      borderColor: 'transparent',
                    }
                  : {
                      backgroundColor: themePalette.surfaceBg,
                      color: themePalette.pageText,
                      borderColor: themePalette.surfaceBorder,
                      opacity: 0.8,
                    }
              }
            >
              All Categories
            </button>
            {safeSections.map((s) => (
              <button
                key={s.name}
                onClick={() => setActiveSection(s.name)}
                className="px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer border"
                style={
                  activeSection === s.name
                    ? {
                        backgroundColor: themePalette.pillActiveBg,
                        color: themePalette.pillActiveText,
                        borderColor: 'transparent',
                      }
                    : {
                        backgroundColor: themePalette.surfaceBg,
                        color: themePalette.pageText,
                        borderColor: themePalette.surfaceBorder,
                        opacity: 0.8,
                      }
                }
              >
                {s.name}
              </button>
            ))}
            {isOwner && inlineEditMode && (
              <button
                type="button"
                onClick={() => openEditor('sections')}
                className="px-4 py-2 rounded-full border border-dashed text-xs font-semibold whitespace-nowrap flex items-center gap-1 cursor-pointer opacity-80 hover:opacity-100"
                style={{ borderColor: themePalette.surfaceBorder }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Edit Categories</span>
              </button>
            )}
          </div>

          {/* Filter Pills + View Switcher */}
          {(catalog.filterMode !== 'none' || catalog.showViewToggle || (isOwner && inlineEditMode)) && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {catalog.filterMode === 'dietary' && (
                  <>
                    <span className="opacity-45 font-mono text-[11px] uppercase mr-0.5">Filter:</span>
                    <button
                      onClick={() => setDietaryFilter(dietaryFilter === 'veg' ? 'all' : 'veg')}
                      className={`px-3 py-1.5 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer ${
                        dietaryFilter === 'veg'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : isDarkCanvas
                          ? 'bg-white/5 text-white/80 border-white/15'
                          : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      🌱 Vegetarian
                    </button>
                    <button
                      onClick={() => setDietaryFilter(dietaryFilter === 'gf' ? 'all' : 'gf')}
                      className={`px-3 py-1.5 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer ${
                        dietaryFilter === 'gf'
                          ? 'bg-amber-600 text-white border-amber-600'
                          : isDarkCanvas
                          ? 'bg-white/5 text-white/80 border-white/15'
                          : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      🌾 Gluten-Free
                    </button>
                    <button
                      onClick={() => setDietaryFilter(dietaryFilter === 'spicy' ? 'all' : 'spicy')}
                      className={`px-3 py-1.5 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer ${
                        dietaryFilter === 'spicy'
                          ? 'bg-rose-600 text-white border-rose-600'
                          : isDarkCanvas
                          ? 'bg-white/5 text-white/80 border-white/15'
                          : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      🌶️ Spicy
                    </button>
                  </>
                )}

                {catalog.filterMode === 'tags' && availableTags.length > 0 && (
                  <>
                    <span className="opacity-45 font-mono text-[11px] uppercase mr-0.5">Filter:</span>
                    {availableTags.map((tag) => {
                      const active = activeTagFilter.toLowerCase() === tag.toLowerCase();
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setActiveTagFilter(active ? 'all' : tag)}
                          className="px-3 py-1.5 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer"
                          style={
                            active
                              ? {
                                  backgroundColor: resolvedAccent,
                                  color: '#FFFFFF',
                                  borderColor: resolvedAccent,
                                }
                              : {
                                  backgroundColor: themePalette.surfaceBg,
                                  color: themePalette.pageText,
                                  borderColor: themePalette.surfaceBorder,
                                }
                          }
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </>
                )}

                {isOwner && inlineEditMode && (
                  <button
                    type="button"
                    onClick={() => openEditor('controls')}
                    className="px-3 py-1.5 rounded-full border border-dashed text-[11px] font-semibold flex items-center gap-1 cursor-pointer opacity-80 hover:opacity-100"
                    style={{
                      backgroundColor: themePalette.surfaceBg,
                      borderColor: themePalette.surfaceBorder,
                    }}
                    title="Edit or configure filter pills"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>{catalog.filterMode === 'none' ? 'Add Filters' : 'Edit Filters'}</span>
                  </button>
                )}
              </div>

              {catalog.showViewToggle && (
                <div
                  className="flex items-center p-1 rounded-full border shadow-2xs shrink-0"
                  style={{
                    backgroundColor: themePalette.surfaceBg,
                    borderColor: themePalette.surfaceBorder,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('cards')}
                    className="px-3 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                    style={
                      viewMode === 'cards'
                        ? {
                            backgroundColor: themePalette.pillActiveBg,
                            color: themePalette.pillActiveText,
                          }
                        : { opacity: 0.65 }
                    }
                  >
                    <LayoutGrid className="w-3 h-3" />
                    <span>Cards</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className="px-3 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                    style={
                      viewMode === 'list'
                        ? {
                            backgroundColor: themePalette.pillActiveBg,
                            color: themePalette.pillActiveText,
                          }
                        : { opacity: 0.65 }
                    }
                  >
                    <List className="w-3 h-3" />
                    <span>List</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Catalog / Menu Sections & Items */}
        {filteredSections.length === 0 ? (
          <div
            className="text-center py-16 rounded-2xl border p-6 space-y-2"
            style={{
              backgroundColor: themePalette.surfaceBg,
              borderColor: themePalette.surfaceBorder,
            }}
          >
            <p className="text-sm font-semibold">No items found matching your criteria</p>
            <p className="text-xs opacity-55">Try clearing your search query or active filters.</p>
          </div>
        ) : (
          filteredSections.map((section) => {
            const showcaseItems: ShowcaseItem[] = section.items.map((item) => {
              const tags: ShowcaseTag[] = [];
              if (item.isVegetarian) tags.push({ label: '🌱 Vegetarian', tone: 'emerald' });
              if (item.isGlutenFree) tags.push({ label: '🌾 Gluten-Free', tone: 'amber' });
              if (item.isSpicy) tags.push({ label: '🌶️ Spicy', tone: 'rose' });
              if (Array.isArray(item.tags)) {
                item.tags.forEach((t) => {
                  if (t && t.trim()) tags.push({ label: t.trim(), tone: 'neutral' });
                });
              }

              return {
                id: item.id,
                title: item.title,
                subtitle: item.metaText || item.description,
                description: item.description,
                price: item.price,
                badge: item.badge,
                imageUrl: item.imageUrl,
                galleryUrls: Array.isArray(item.galleryUrls) ? item.galleryUrls : [],
                actionLabel: item.ctaLabel,
                actionUrl: item.ctaUrl,
                isSoldOut: item.isSoldOut,
                tags,
              };
            });

            return (
              <div key={section.name} className="space-y-3">
                <div
                  className="pb-1.5 border-b flex items-center justify-between gap-2"
                  style={{ borderColor: themePalette.surfaceBorder }}
                >
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-extrabold tracking-tight">{section.name}</h2>
                    {isOwner && inlineEditMode && (
                      <button
                        type="button"
                        onClick={() => openEditor('sections', section._origIdx, 0)}
                        className="p-1 rounded-md opacity-70 hover:opacity-100 cursor-pointer"
                        title="Edit this collection & its items"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <span className="text-xs font-mono opacity-45 font-normal">
                    {section.items.length} {section.items.length === 1 ? 'item' : 'items'}
                  </span>
                </div>

                {viewMode === 'cards' ? (
                  <div className="space-y-3">
                    <ShowcaseCardGrid
                      items={showcaseItems}
                      currency={catalog.currency}
                      theme={themePalette.cardTheme}
                      accentColor={resolvedAccent}
                      columns={4}
                    />
                    {isOwner && inlineEditMode && section.items.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {section.items.map((it) => (
                          <button
                            key={it.id}
                            type="button"
                            onClick={() => openEditor('sections', section._origIdx, it._origItemIdx)}
                            className="px-3 py-1 rounded-full border text-[11px] font-medium flex items-center gap-1 cursor-pointer opacity-75 hover:opacity-100"
                            style={{
                              backgroundColor: themePalette.surfaceBg,
                              borderColor: themePalette.surfaceBorder,
                            }}
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit {it.title}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {section.items.map((item) => (
                      <div
                        key={item.id}
                        className={`rounded-3xl border p-4 shadow-xs flex items-start gap-3.5 transition-all relative ${
                          item.isSoldOut ? 'opacity-60' : ''
                        }`}
                        style={{
                          backgroundColor: themePalette.surfaceBg,
                          borderColor: themePalette.surfaceBorder,
                        }}
                      >
                        {isOwner && inlineEditMode && (
                          <button
                            type="button"
                            onClick={() => openEditor('sections', section._origIdx, item._origItemIdx)}
                            className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/70 text-white cursor-pointer"
                            title="Edit item"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        )}
                        {item.imageUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={getOptimizedStorageUrl(item.imageUrl)}
                            alt={item.title}
                            loading="lazy"
                            decoding="async"
                            className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover shrink-0 border shadow-xs bg-black/5"
                            style={{ borderColor: themePalette.surfaceBorder }}
                          />
                        )}

                        <div className="flex-1 min-w-0 flex flex-col justify-between self-stretch">
                          <div className="space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="font-bold text-sm leading-snug">{item.title}</h3>
                              {item.price && (
                                <span
                                  className="font-mono font-bold text-sm shrink-0"
                                  style={{ color: resolvedAccent }}
                                >
                                  {/^[₦$€£¥]|^[A-Za-z]/.test(item.price.trim())
                                    ? item.price
                                    : `${catalog.currency}${item.price}`}
                                </span>
                              )}
                            </div>
                            {item.metaText && (
                              <p className="text-[11px] font-medium" style={{ color: resolvedAccent }}>
                                {item.metaText}
                              </p>
                            )}
                            <p className="text-xs opacity-65 leading-relaxed line-clamp-2">
                              {item.description}
                            </p>
                          </div>

                          <div className="pt-2 flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {item.badge && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-600 font-semibold border border-amber-500/25">
                                  {item.badge}
                                </span>
                              )}
                              {Array.isArray(item.tags) &&
                                item.tags.map((t, idx) => (
                                  <span
                                    key={`${t}-${idx}`}
                                    className="text-[10px] px-1.5 py-0.5 rounded-md border font-medium opacity-80"
                                    style={{ borderColor: themePalette.surfaceBorder }}
                                  >
                                    {t}
                                  </span>
                                ))}
                              {item.isVegetarian && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                                  🌱 Veg
                                </span>
                              )}
                              {item.isGlutenFree && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700 font-semibold border border-amber-200">
                                  🌾 GF
                                </span>
                              )}
                              {item.isSpicy && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-700 font-semibold border border-rose-200">
                                  🌶️ Spicy
                                </span>
                              )}
                            </div>

                            {item.ctaUrl && !item.isSoldOut && (
                              <a
                                href={normalizeActionHref(item.ctaUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[11px] font-bold inline-flex items-center gap-1 hover:underline"
                                style={{ color: resolvedAccent }}
                              >
                                <span>{item.ctaLabel || 'View'}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}

                            {item.isSoldOut && (
                              <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-mono font-bold uppercase tracking-wider">
                                Sold Out
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </main>

      {/* Footer */}
      {showBranding && (
        <footer className="text-center pt-10 mt-auto">
          <div className="inline-flex items-center gap-2">
            <a
              href={APP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-[11px] opacity-75 hover:opacity-100 shadow-xs transition-opacity"
              style={{
                backgroundColor: themePalette.surfaceBg,
                borderColor: themePalette.surfaceBorder,
                color: themePalette.pageText,
              }}
            >
              <span>Powered by</span>
              <strong className="underline">Dynamic QR</strong>
              <span>• {catalog.footerLabel}</span>
            </a>
            {isOwner && inlineEditMode && (
              <button
                type="button"
                onClick={() => openEditor('controls')}
                className="p-1.5 rounded-md border opacity-75 hover:opacity-100 cursor-pointer"
                style={{
                  backgroundColor: themePalette.surfaceBg,
                  borderColor: themePalette.surfaceBorder,
                }}
                title="Edit footer tagline"
              >
                <Pencil className="w-3 h-3" />
              </button>
            )}
          </div>
        </footer>
      )}

      {/* Owner Live Front-View Editor Modal */}
      {isOwner && itemId && (
        <CatalogFrontEditorModal
          isOpen={editorOpen}
          itemId={itemId}
          initialTab={editorTab}
          focusSectionIndex={focusSectionIdx}
          focusItemIndex={focusItemIdx}
          state={catalog}
          rawSpec={liveRawSpec}
          onSaved={(nextState, savedSpec) => {
            setCatalog(nextState);
            setViewMode(nextState.displayMode);
            setLiveRawSpec(savedSpec);
            setActiveSection('all');
            setActiveTagFilter('all');
            setDietaryFilter('all');
            router.refresh();
          }}
          onClose={() => setEditorOpen(false)}
        />
      )}
    </div>
  );
}
