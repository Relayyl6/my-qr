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
  Minus,
  Heart,
  Image as ImageIcon,
  ChevronDown,
  ClipboardList,
  Lock,
  X,
} from 'lucide-react';
import { APP_URL } from '@/lib/config';
import { getOptimizedStorageUrl } from '@/lib/media';
import ShowcaseCardGrid, { ShowcaseItem, ShowcaseTag } from './ShowcaseCardGrid';
import CartWishlistDrawer, {
  type CartEntry,
  formatCurrencyAmount,
  parsePriceNumber,
} from './CartWishlistDrawer';
import CatalogFrontEditorModal, {
  type CatalogStatePayload,
  type EditorTabKey,
} from './CatalogFrontEditorModal';
import CatalogOrdersModal, { type CatalogPickerItem } from './CatalogOrdersModal';
import AuthModal from './AuthModal';
import PublicDynamicQrFooter from './PublicDynamicQrFooter';
import type { StoreOrderRecord } from '@/lib/catalog/orders';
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
  isSignedIn?: boolean;
  slug?: string;
  title: string;
  currency: string;
  sections: MenuSection[];
  bannerUrl?: string;
  logoUrl?: string;
  showBranding: boolean;
  displayMode?: 'cards' | 'list';
  rawSpec?: any;
  initialOrders?: StoreOrderRecord[];
  initialOrderRef?: string | null;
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
    enableWishlist: spec.enableWishlist !== false,
    enableCart: spec.enableCart !== false,
    whatsappNumber: typeof spec.whatsappNumber === 'string' ? spec.whatsappNumber : '',
    orderEmailEnabled: Boolean(spec.orderEmailEnabled),
    orderNotificationEmail:
      typeof spec.orderNotificationEmail === 'string' ? spec.orderNotificationEmail : '',
    featuredShowcase: featured,
    sections: Array.isArray(props.sections) ? props.sections : [],
  };
}

export default function MenuInteractiveView(props: MenuProps) {
  const {
    itemId,
    isOwner = false,
    isSignedIn = false,
    showBranding = true,
    rawSpec,
    initialOrders = [],
    initialOrderRef = null,
  } = props;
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

  // Owner-only Storefront Orders Modal & direct order route gate
  const [orders, setOrders] = useState<StoreOrderRecord[]>(initialOrders);
  const [ordersModalOpen, setOrdersModalOpen] = useState<boolean>(() =>
    Boolean(isOwner && initialOrderRef)
  );
  const [orderAuthGateOpen, setOrderAuthGateOpen] = useState<boolean>(() =>
    Boolean(!isOwner && initialOrderRef)
  );
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    setOrders(initialOrders);
  }, [initialOrders]);

  useEffect(() => {
    if (isOwner && initialOrderRef) {
      setOrdersModalOpen(true);
      setOrderAuthGateOpen(false);
    } else if (!isOwner && initialOrderRef) {
      setOrdersModalOpen(false);
      setOrderAuthGateOpen(true);
    }
  }, [isOwner, initialOrderRef]);

  const orderStats = useMemo(() => {
    let pending = 0;
    for (const o of orders) {
      if (o.status === 'pending') pending += 1;
    }
    return { total: orders.length, pending };
  }, [orders]);

  const catalogPickerItems = useMemo<CatalogPickerItem[]>(() => {
    const out: CatalogPickerItem[] = [];
    if (catalog.featuredShowcase?.enabled && catalog.featuredShowcase.title) {
      out.push({
        id: '__featured_showcase__',
        title: catalog.featuredShowcase.title,
        subtitle: catalog.featuredShowcase.subtitle || '',
        description: catalog.featuredShowcase.description || '',
        price: catalog.featuredShowcase.price || '',
        imageUrl: catalog.featuredShowcase.imageUrl || '',
      });
    }
    for (const sec of catalog.sections) {
      for (const it of sec.items || []) {
        out.push({
          id: it.id,
          title: it.title,
          subtitle: it.metaText || sec.name,
          description: it.description || '',
          price: it.price || '',
          imageUrl: it.imageUrl || '',
        });
      }
    }
    return out;
  }, [catalog.featuredShowcase, catalog.sections]);

  // Storefront Cart & Wishlist state (persisted per profile)
  const storageScope = props.slug || itemId || 'default';
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [wishlist, setWishlist] = useState<ShowcaseItem[]>([]);
  const [commerceHydrated, setCommerceHydrated] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'cart' | 'wishlist'>('cart');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const savedCart = localStorage.getItem(`dqr_cart_${storageScope}`);
      const savedWish = localStorage.getItem(`dqr_wishlist_${storageScope}`);
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) setCart(parsed);
      }
      if (savedWish) {
        const parsedWish = JSON.parse(savedWish);
        if (Array.isArray(parsedWish)) setWishlist(parsedWish);
      }
    } catch {}
    setCommerceHydrated(true);
  }, [storageScope]);

  useEffect(() => {
    if (!commerceHydrated || typeof window === 'undefined') return;
    try {
      localStorage.setItem(`dqr_cart_${storageScope}`, JSON.stringify(cart));
      localStorage.setItem(`dqr_wishlist_${storageScope}`, JSON.stringify(wishlist));
    } catch {}
  }, [cart, wishlist, storageScope, commerceHydrated]);

  const toShowcaseItem = (item: CatalogItemSpec): ShowcaseItem => {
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
  };

  const handleAddToCart = (item: ShowcaseItem, qty = 1) => {
    setCart((prev) => {
      const existing = prev.find((e) => e.item.id === item.id);
      if (existing) {
        return prev.map((e) =>
          e.item.id === item.id ? { item, qty: e.qty + qty } : e
        );
      }
      return [...prev, { item, qty }];
    });
  };

  const handleUpdateCartQty = (targetItemId: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((e) => e.item.id !== targetItemId));
      return;
    }
    setCart((prev) =>
      prev.map((e) => (e.item.id === targetItemId ? { ...e, qty: nextQty } : e))
    );
  };

  const handleToggleWishlist = (item: ShowcaseItem) => {
    setWishlist((prev) => {
      const exists = prev.some((w) => w.id === item.id);
      if (exists) return prev.filter((w) => w.id !== item.id);
      return [item, ...prev];
    });
  };

  const handleMoveWishlistToCart = (item: ShowcaseItem) => {
    handleAddToCart(item, 1);
    setWishlist((prev) => prev.filter((w) => w.id !== item.id));
  };

  const handleMoveAllWishlistToCart = () => {
    wishlist.forEach((w) => {
      if (!w.isSoldOut) handleAddToCart(w, 1);
    });
    setWishlist([]);
  };

  const cartQuantities = useMemo(() => {
    const map: Record<string, number> = {};
    cart.forEach((c) => {
      map[c.item.id] = c.qty;
    });
    return map;
  }, [cart]);

  const wishlistIds = useMemo(() => wishlist.map((w) => w.id), [wishlist]);

  const cartStats = useMemo(() => {
    let units = 0;
    let sum = 0;
    let hasUnpriced = false;
    cart.forEach((c) => {
      units += c.qty;
      const p = parsePriceNumber(c.item.price);
      if (p === null) hasUnpriced = true;
      else sum += p * c.qty;
    });
    const label =
      sum > 0
        ? formatCurrencyAmount(sum, catalog.currency)
        : hasUnpriced && units > 0
        ? 'Quote'
        : formatCurrencyAmount(0, catalog.currency);
    return { units, sum, label };
  }, [cart, catalog.currency]);

  const openCommerceDrawer = (tab: 'cart' | 'wishlist') => {
    setDrawerTab(tab);
    setDrawerOpen(true);
  };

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
  const hasFeaturedContent =
    catalog.featuredShowcase.enabled &&
    Boolean(activeFeaturedPhoto || catalog.featuredShowcase.title || catalog.featuredShowcase.description);
  const showFeaturedZone = hasFeaturedContent || (isOwner && inlineEditMode);

  const featuredShowcaseItem: ShowcaseItem = useMemo(
    () => ({
      id: 'featured-spotlight',
      title: catalog.featuredShowcase.title || `${catalog.title} Featured Collection`,
      subtitle: catalog.featuredShowcase.subtitle || undefined,
      description: catalog.featuredShowcase.description || undefined,
      price: catalog.featuredShowcase.price || undefined,
      badge: catalog.featuredShowcase.badge || undefined,
      imageUrl: activeFeaturedPhoto || undefined,
      galleryUrls: featuredPhotos.slice(1),
      actionLabel: catalog.featuredShowcase.ctaLabel || undefined,
      actionUrl: catalog.featuredShowcase.ctaUrl || undefined,
    }),
    [catalog.featuredShowcase, catalog.title, activeFeaturedPhoto, featuredPhotos]
  );

  const viewModeToggle = catalog.showViewToggle ? (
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
  ) : null;

  const optionSurfaceClass = isDarkCanvas ? 'bg-[#161922] text-white' : 'bg-white text-[#11140F]';

  const filterDropdown =
    catalog.filterMode === 'dietary' ? (
      <div className="relative shrink-0">
        <select
          value={dietaryFilter}
          onChange={(e) => setDietaryFilter(e.target.value as 'all' | 'veg' | 'gf' | 'spicy')}
          aria-label="Filter items"
          className="appearance-none pl-3 pr-7 py-1.5 rounded-full border text-[11px] font-semibold cursor-pointer outline-none"
          style={{
            backgroundColor: themePalette.surfaceBg,
            color: themePalette.pageText,
            borderColor: themePalette.surfaceBorder,
          }}
        >
          <option value="all" className={optionSurfaceClass}>
            Filter: All
          </option>
          <option value="veg" className={optionSurfaceClass}>
            🌱 Vegetarian
          </option>
          <option value="gf" className={optionSurfaceClass}>
            🌾 Gluten-Free
          </option>
          <option value="spicy" className={optionSurfaceClass}>
            🌶️ Spicy
          </option>
        </select>
        <ChevronDown className="w-3 h-3 pointer-events-none opacity-60 absolute right-2.5 top-1/2 -translate-y-1/2" />
      </div>
    ) : catalog.filterMode === 'tags' && availableTags.length > 0 ? (
      <div className="relative shrink-0">
        <select
          value={activeTagFilter}
          onChange={(e) => setActiveTagFilter(e.target.value)}
          aria-label="Filter items by tag"
          className="appearance-none pl-3 pr-7 py-1.5 rounded-full border text-[11px] font-semibold cursor-pointer outline-none max-w-[140px] truncate"
          style={{
            backgroundColor: activeTagFilter === 'all' ? themePalette.surfaceBg : resolvedAccent,
            color: activeTagFilter === 'all' ? themePalette.pageText : '#FFFFFF',
            borderColor: activeTagFilter === 'all' ? themePalette.surfaceBorder : resolvedAccent,
          }}
        >
          <option value="all" className={optionSurfaceClass}>
            All Tags
          </option>
          {availableTags.map((tag) => (
            <option key={tag} value={tag} className={optionSurfaceClass}>
              {tag}
            </option>
          ))}
        </select>
        <ChevronDown
          className={`w-3 h-3 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 ${
            activeTagFilter === 'all' ? 'opacity-60' : 'text-white'
          }`}
        />
      </div>
    ) : null;

  return (
    <div
      className="min-h-screen flex flex-col selection:text-white pb-12 transition-colors"
      style={{ backgroundColor: themePalette.pageBg, color: themePalette.pageText }}
    >
      {/* Top Banner / Storefront Hero */}
      <header
        className="pt-3.5 pb-4 sm:pt-4 sm:pb-5 px-4 sm:px-6 lg:px-8 shadow-md text-center space-y-2 relative z-20 overflow-hidden"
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

        {/* Top Controls Row: Cart/Wishlist Pills + Owner Live Editor */}
        {(catalog.enableWishlist || catalog.enableCart || (isOwner && itemId)) && (
          <div className="relative z-20 max-w-6xl mx-auto flex flex-nowrap items-center justify-between gap-2 pb-1">
            <div className="flex items-center gap-1.5 shrink-0">
              {catalog.enableWishlist && (
                <button
                  type="button"
                  onClick={() => openCommerceDrawer('wishlist')}
                  aria-label={`Wishlist (${wishlist.length})`}
                  className="px-2.5 sm:px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/15 text-[11px] font-semibold backdrop-blur-md flex items-center gap-1 sm:gap-1.5 cursor-pointer transition-all"
                >
                  <Heart className={`w-3.5 h-3.5 sm:w-3 sm:h-3 ${wishlist.length > 0 ? 'fill-rose-400 text-rose-400' : ''}`} />
                  <span className="sm:hidden font-mono">{wishlist.length}</span>
                  <span className="hidden sm:inline">Wishlist{wishlist.length > 0 ? ` (${wishlist.length})` : ''}</span>
                </button>
              )}
              {catalog.enableCart && (
                <button
                  type="button"
                  onClick={() => openCommerceDrawer('cart')}
                  aria-label={`Bag (${cartStats.units})`}
                  className="px-2.5 sm:px-3 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 sm:gap-1.5 cursor-pointer transition-all shadow-sm"
                  style={
                    cartStats.units > 0
                      ? { backgroundColor: resolvedAccent, color: '#FFFFFF' }
                      : {
                          backgroundColor: 'rgba(255,255,255,0.1)',
                          color: '#FFFFFF',
                          border: '1px solid rgba(255,255,255,0.15)',
                        }
                  }
                >
                  <ShoppingBag className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                  <span className="sm:hidden font-mono">{cartStats.units}</span>
                  <span className="hidden sm:inline">
                    Bag{cartStats.units > 0 ? ` (${cartStats.units} · ${cartStats.label})` : ''}
                  </span>
                </button>
              )}
            </div>

            {isOwner && itemId && (
              <div className="flex items-center flex-nowrap justify-end gap-1.5 sm:gap-2 ml-auto shrink-0">
                <button
                  type="button"
                  onClick={() => setOrdersModalOpen(true)}
                  aria-label="Orders"
                  className="px-2.5 sm:px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/15 text-[11px] font-semibold backdrop-blur-md transition-all cursor-pointer flex items-center gap-1 sm:gap-1.5"
                  title="View and manage customer orders"
                >
                  <ClipboardList className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                  <span className="hidden sm:inline">Orders</span>
                  {orderStats.pending > 0 ? (
                    <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-[#11140F] font-mono text-[10px] font-extrabold leading-tight">
                      {orderStats.pending}
                    </span>
                  ) : orderStats.total > 0 ? (
                    <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-white font-mono text-[10px] leading-tight">
                      {orderStats.total}
                    </span>
                  ) : null}
                </button>
                <button
                  type="button"
                  onClick={() => setInlineEditMode((v) => !v)}
                  aria-label={inlineEditMode ? 'Inline Edit: ON' : 'Inline Edit'}
                  className={`px-2.5 sm:px-3 py-1 rounded-full text-[11px] font-semibold backdrop-blur-md border transition-all cursor-pointer flex items-center gap-1.5 ${
                    inlineEditMode
                      ? 'bg-emerald-500 text-[#0B0D0A] border-emerald-400 shadow-sm'
                      : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
                  }`}
                  title="Highlight editable blocks directly on this page"
                >
                  <Pencil className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                  <span className="hidden sm:inline">{inlineEditMode ? 'Inline Edit: ON' : 'Inline Edit'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEditor('brand')}
                  aria-label="Customize Page"
                  title="Customize Page"
                  className="px-2.5 sm:px-3 py-1 rounded-full bg-white text-[#11140F] hover:bg-white/90 text-[11px] font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 sm:w-3 sm:h-3 text-emerald-600" />
                  <span className="hidden sm:inline">Customize Page</span>
                </button>
              </div>
            )}
          </div>
        )}

        <div className="relative z-10 space-y-1.5 max-w-2xl mx-auto">
          {catalog.logoUrl ? (
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white p-1 mx-auto flex items-center justify-center shadow-md border border-white/20 mb-1 overflow-hidden">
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
              className="w-10 h-10 rounded-2xl bg-white/10 mx-auto flex items-center justify-center mb-1 border border-white/15"
              style={{ color: resolvedAccent }}
            >
              <ModeIcon className="w-4 h-4" />
            </div>
          )}

          <div className="flex items-center justify-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight font-sans">
              {catalog.title}
            </h1>
            {isOwner && inlineEditMode && (
              <button
                type="button"
                onClick={() => openEditor('brand')}
                className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                title="Edit store name, logo, subtitle & theme"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {catalog.subtitle && (
            <p className="text-[11px] opacity-70 font-mono tracking-wider uppercase">
              {catalog.subtitle}
            </p>
          )}

          {catalog.tagline && (
            <p className="text-xs opacity-80 max-w-lg mx-auto leading-snug line-clamp-2">
              {catalog.tagline}
            </p>
          )}

          {catalog.headerCtaLabel && catalog.headerCtaUrl && (
            <div className="pt-0.5">
              <a
                href={normalizeActionHref(catalog.headerCtaUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold text-white shadow-md hover:opacity-90 transition-opacity"
                style={{ backgroundColor: resolvedAccent }}
              >
                <span>{catalog.headerCtaLabel}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          {/* Search Bar */}
          {catalog.showSearch && (
            <div className="max-w-lg mx-auto pt-1.5 flex items-center gap-2">
              <div className="relative flex-1 flex items-center bg-white/12 backdrop-blur-md border border-white/20 rounded-full px-3.5 py-2 text-xs transition-colors shadow-xs">
                <Search className="w-3.5 h-3.5 opacity-60 mr-2 shrink-0" />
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
                  className="p-2 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer shrink-0"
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
      <main className="max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5 flex-1">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 lg:gap-7 items-start">
          {/* Persistent Sidebar Rail on Right for Tablet/Desktop (Collections + Order Bag + Optional Spotlight) / Top on Mobile */}
          <aside className="md:col-span-5 lg:col-span-4 md:order-2 md:sticky md:top-5 space-y-4 min-w-0">
            {/* MAIN FEATURED IMAGE & LINEUP HERO CARD */}
            {showFeaturedZone &&
              (hasFeaturedContent ? (
                <section
                  className="w-full rounded-3xl border overflow-hidden shadow-sm transition-all relative flex flex-col"
                  style={{
                    backgroundColor: themePalette.surfaceBg,
                    borderColor: themePalette.surfaceBorder,
                  }}
                >
                  <div
                    className={`flex-1 flex ${
                      activeFeaturedPhoto
                        ? 'flex-row items-center p-3 gap-3 md:flex-col md:items-stretch md:p-0 md:gap-0'
                        : 'flex-col'
                    }`}
                  >
                    {activeFeaturedPhoto && (
                      <div className="w-24 h-28 sm:w-28 sm:h-32 md:w-full md:h-44 lg:h-48 shrink-0 relative bg-black/10 rounded-2xl md:rounded-none overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getOptimizedStorageUrl(activeFeaturedPhoto) || activeFeaturedPhoto}
                          alt={catalog.featuredShowcase.title || catalog.title}
                          className="w-full h-full object-cover"
                        />
                        {catalog.featuredShowcase.badge && (
                          <span
                            className="absolute top-1.5 left-1.5 md:top-3 md:left-3 px-2 py-0.5 rounded-full text-[9.5px] md:text-[10.5px] font-bold text-white shadow-md max-w-[80%] truncate"
                            style={{ backgroundColor: resolvedAccent }}
                          >
                            {catalog.featuredShowcase.badge}
                          </span>
                        )}
                        {catalog.enableWishlist && (
                          <button
                            type="button"
                            onClick={() => handleToggleWishlist(featuredShowcaseItem)}
                            aria-label="Save spotlight to wishlist"
                            className={`hidden md:flex absolute top-3 right-3 w-8 h-8 rounded-full items-center justify-center shadow-md backdrop-blur-xs transition-transform active:scale-90 cursor-pointer ${
                              wishlistIds.includes(featuredShowcaseItem.id)
                                ? 'bg-rose-500 text-white'
                                : 'bg-white/90 text-[#11140F]/80 hover:text-rose-500'
                            }`}
                          >
                            <Heart
                              className={`w-4 h-4 ${
                                wishlistIds.includes(featuredShowcaseItem.id) ? 'fill-current' : ''
                              }`}
                            />
                          </button>
                        )}
                      </div>
                    )}

                    <div
                      className={`flex-1 min-w-0 flex flex-col justify-between gap-2.5 ${
                        activeFeaturedPhoto ? 'py-0.5 md:p-4' : 'p-4'
                      }`}
                    >
                      <div className="space-y-1.5">
                        {((!activeFeaturedPhoto && catalog.featuredShowcase.badge) ||
                          (isOwner && inlineEditMode)) && (
                          <div className="flex items-center justify-between gap-2 pb-0.5">
                            {!activeFeaturedPhoto && catalog.featuredShowcase.badge ? (
                              <span
                                className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold text-white"
                                style={{ backgroundColor: resolvedAccent }}
                              >
                                {catalog.featuredShowcase.badge}
                              </span>
                            ) : (
                              <span />
                            )}
                            {isOwner && inlineEditMode && (
                              <button
                                type="button"
                                onClick={() => openEditor('featured')}
                                className="px-2.5 py-1 rounded-full bg-black/75 hover:bg-black text-white text-[10px] font-semibold flex items-center gap-1 cursor-pointer shadow-sm shrink-0"
                              >
                                <Pencil className="w-2.5 h-2.5" />
                                <span>Edit Spotlight</span>
                              </button>
                            )}
                          </div>
                        )}

                        <div className="flex items-start justify-between gap-2">
                          <h2 className="text-sm sm:text-base lg:text-[17px] font-extrabold tracking-tight leading-snug line-clamp-1 md:line-clamp-2">
                            {catalog.featuredShowcase.title || `${catalog.title} Featured Collection`}
                          </h2>
                          {catalog.featuredShowcase.price && (
                            <span
                              className="px-2.5 py-0.5 rounded-full text-xs font-extrabold font-mono shrink-0"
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
                          <p className="text-[11px] sm:text-xs font-semibold opacity-75 line-clamp-1">
                            {catalog.featuredShowcase.subtitle}
                          </p>
                        )}

                        {catalog.featuredShowcase.description && (
                          <p className="text-[11px] sm:text-xs opacity-70 leading-relaxed line-clamp-2 md:line-clamp-4">
                            {catalog.featuredShowcase.description}
                          </p>
                        )}

                        {/* Lineup Thumbnail Switcher */}
                        {featuredPhotos.length > 1 && (
                          <div className="pt-1 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                            <span className="hidden md:inline text-[9.5px] font-mono uppercase tracking-wider opacity-50 mr-1 shrink-0">
                              Lineup ({featuredPhotos.length}):
                            </span>
                            {featuredPhotos.map((photoUrl, idx) => {
                              const src = getOptimizedStorageUrl(photoUrl) || photoUrl;
                              const isSel = idx === featuredPhotoIdx;
                              return (
                                <button
                                  key={`${photoUrl}-${idx}`}
                                  type="button"
                                  onClick={() => setFeaturedPhotoIdx(idx)}
                                  className={`w-8 h-8 md:w-9 md:h-9 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                                    isSel ? 'scale-105 shadow-xs' : 'opacity-65 hover:opacity-100 border-transparent'
                                  }`}
                                  style={isSel ? { borderColor: resolvedAccent } : undefined}
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img src={src} alt="" className="w-full h-full object-cover" />
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {(catalog.enableCart ||
                        (catalog.enableWishlist && !activeFeaturedPhoto) ||
                        (catalog.featuredShowcase.ctaLabel && catalog.featuredShowcase.ctaUrl)) && (
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          {catalog.enableWishlist && (
                            <button
                              type="button"
                              onClick={() => handleToggleWishlist(featuredShowcaseItem)}
                              aria-label="Save spotlight to wishlist"
                              className={`${
                                activeFeaturedPhoto ? 'md:hidden' : ''
                              } w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer transition-colors ${
                                wishlistIds.includes(featuredShowcaseItem.id)
                                  ? 'bg-rose-500 text-white border-rose-500'
                                  : 'opacity-75 hover:opacity-100'
                              }`}
                              style={
                                !wishlistIds.includes(featuredShowcaseItem.id)
                                  ? { borderColor: themePalette.surfaceBorder }
                                  : undefined
                              }
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${
                                  wishlistIds.includes(featuredShowcaseItem.id) ? 'fill-current' : ''
                                }`}
                              />
                            </button>
                          )}

                          {catalog.enableCart &&
                            ((cartQuantities[featuredShowcaseItem.id] || 0) > 0 ? (
                              <div className="flex items-center gap-1.5">
                                <div
                                  className="inline-flex items-center rounded-full p-0.5 gap-0.5 text-white"
                                  style={{ backgroundColor: resolvedAccent }}
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateCartQty(
                                        featuredShowcaseItem.id,
                                        (cartQuantities[featuredShowcaseItem.id] || 1) - 1
                                      )
                                    }
                                    className="w-6 h-6 rounded-full flex items-center justify-center hover:opacity-80 cursor-pointer"
                                    aria-label="Decrease spotlight quantity"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="text-[11px] font-bold px-1.5">
                                    {cartQuantities[featuredShowcaseItem.id]}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleAddToCart(featuredShowcaseItem, 1)}
                                    className="w-6 h-6 rounded-full flex items-center justify-center hover:opacity-80 cursor-pointer"
                                    aria-label="Increase spotlight quantity"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => openCommerceDrawer('cart')}
                                  className="px-3 py-1.5 rounded-full border text-[11px] font-semibold cursor-pointer hover:opacity-85"
                                  style={{ borderColor: themePalette.surfaceBorder }}
                                >
                                  Bag
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleAddToCart(featuredShowcaseItem, 1)}
                                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold text-white shadow-sm hover:opacity-90 transition-opacity cursor-pointer"
                                style={{ backgroundColor: resolvedAccent }}
                              >
                                <ShoppingBag className="w-3.5 h-3.5" />
                                <span>Add Spotlight to Bag</span>
                              </button>
                            ))}

                          {catalog.featuredShowcase.ctaLabel && catalog.featuredShowcase.ctaUrl && (
                            <a
                              href={normalizeActionHref(catalog.featuredShowcase.ctaUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-bold hover:opacity-85 transition-opacity"
                              style={{ borderColor: themePalette.surfaceBorder }}
                            >
                              <span>{catalog.featuredShowcase.ctaLabel}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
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
                    className="w-full py-5 px-4 rounded-3xl border-2 border-dashed flex flex-col items-center justify-center gap-1.5 text-xs font-semibold opacity-75 hover:opacity-100 transition-opacity cursor-pointer"
                    style={{ borderColor: themePalette.surfaceBorder }}
                  >
                    <ImageIcon className="w-4 h-4" />
                    <span className="text-center">+ Add Featured Spotlight Image &amp; Lineup</span>
                  </button>
                )
              ))}

            {/* MOBILE: Single Compact Dropdown Row (Categories + Incorporated Filter + View Toggle) */}
            <div className="md:hidden space-y-2">
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <select
                    value={activeSection}
                    onChange={(e) => setActiveSection(e.target.value)}
                    aria-label="Browse category"
                    className="w-full appearance-none pl-3.5 pr-8 py-2 rounded-full border text-xs font-semibold cursor-pointer outline-none truncate"
                    style={{
                      backgroundColor: themePalette.surfaceBg,
                      color: themePalette.pageText,
                      borderColor: themePalette.surfaceBorder,
                    }}
                  >
                    <option value="all" className={optionSurfaceClass}>
                      All Categories ({safeSections.reduce((acc, s) => acc + (s.items?.length || 0), 0)})
                    </option>
                    {safeSections.map((s) => (
                      <option key={s.name} value={s.name} className={optionSurfaceClass}>
                        {s.name} ({s.items?.length || 0})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 pointer-events-none opacity-60 absolute right-3 top-1/2 -translate-y-1/2" />
                </div>

                {filterDropdown}
                {viewModeToggle}
              </div>

              {isOwner && inlineEditMode && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditor('sections')}
                    className="px-3 py-1 rounded-full border border-dashed text-[11px] font-semibold flex items-center gap-1 cursor-pointer opacity-80"
                    style={{ borderColor: themePalette.surfaceBorder }}
                  >
                    <Pencil className="w-2.5 h-2.5" />
                    <span>Edit Categories</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditor('controls')}
                    className="px-3 py-1 rounded-full border border-dashed text-[11px] font-semibold flex items-center gap-1 cursor-pointer opacity-80"
                    style={{ borderColor: themePalette.surfaceBorder }}
                  >
                    <Pencil className="w-2.5 h-2.5" />
                    <span>Filters</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditor('commerce')}
                    className="px-3 py-1 rounded-full border border-dashed text-[11px] font-semibold flex items-center gap-1 cursor-pointer opacity-80"
                    style={{ borderColor: themePalette.surfaceBorder }}
                  >
                    <Pencil className="w-2.5 h-2.5" />
                    <span>Cart &amp; Order</span>
                  </button>
                </div>
              )}
            </div>

            {/* TABLET & DESKTOP: Persistent Collections Panel on Right Side Rail */}
            <div
              className="hidden md:flex md:flex-col gap-3 rounded-3xl border p-4 shadow-xs"
              style={{
                backgroundColor: themePalette.surfaceBg,
                borderColor: themePalette.surfaceBorder,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-mono uppercase tracking-wider opacity-55">
                  {catalog.catalogMode === 'restaurant' ? 'Sections' : 'Collections'}
                </span>
                {viewModeToggle}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => setActiveSection('all')}
                  className="px-3 py-1.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap transition-all cursor-pointer border"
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
                          opacity: 0.85,
                        }
                  }
                >
                  All Categories
                </button>
                {safeSections.map((s) => (
                  <button
                    key={s.name}
                    onClick={() => setActiveSection(s.name)}
                    className="px-3 py-1.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap transition-all cursor-pointer border"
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
                            opacity: 0.85,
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
                    className="px-3 py-1.5 rounded-full border border-dashed text-[11.5px] font-semibold whitespace-nowrap flex items-center gap-1 cursor-pointer opacity-80 hover:opacity-100"
                    style={{ borderColor: themePalette.surfaceBorder }}
                  >
                    <Plus className="w-3 h-3" />
                    <span>Edit Categories</span>
                  </button>
                )}
              </div>

              {(filterDropdown || (isOwner && inlineEditMode)) && (
                <div
                  className="pt-2.5 border-t flex items-center justify-between gap-2"
                  style={{ borderColor: themePalette.surfaceBorder }}
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    {filterDropdown}
                    {isOwner && inlineEditMode && (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditor('controls')}
                          className="px-2.5 py-1 rounded-full border border-dashed text-[11px] font-semibold flex items-center gap-1 cursor-pointer opacity-75 hover:opacity-100"
                          style={{ borderColor: themePalette.surfaceBorder }}
                        >
                          <Pencil className="w-2.5 h-2.5" />
                          <span>{filterDropdown ? 'Filters' : 'Add Filter'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditor('commerce')}
                          className="px-2.5 py-1 rounded-full border border-dashed text-[11px] font-semibold flex items-center gap-1 cursor-pointer opacity-75 hover:opacity-100"
                          style={{ borderColor: themePalette.surfaceBorder }}
                        >
                          <Pencil className="w-2.5 h-2.5" />
                          <span>Cart &amp; Order</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* TABLET & DESKTOP PERSISTENT SIDE RAIL: Live Bag & Wishlist Quick Dock */}
            {(catalog.enableCart || catalog.enableWishlist) && (
              <div
                className="hidden md:flex items-center gap-2 rounded-3xl border p-2.5 shadow-xs"
                style={{
                  backgroundColor: themePalette.surfaceBg,
                  borderColor: themePalette.surfaceBorder,
                }}
              >
                {catalog.enableWishlist && (
                  <button
                    type="button"
                    onClick={() => openCommerceDrawer('wishlist')}
                    className="px-3.5 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:opacity-85 shrink-0"
                    style={{ borderColor: themePalette.surfaceBorder }}
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        wishlist.length > 0 ? 'fill-rose-500 text-rose-500' : 'opacity-65'
                      }`}
                    />
                    <span>{wishlist.length}</span>
                  </button>
                )}
                {catalog.enableCart && (
                  <button
                    type="button"
                    onClick={() => openCommerceDrawer('cart')}
                    className="flex-1 py-2 px-4 rounded-full text-xs font-bold text-white flex items-center justify-between gap-2 cursor-pointer shadow-sm hover:opacity-95 transition-opacity"
                    style={{ backgroundColor: resolvedAccent }}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>
                        {cartStats.units > 0
                          ? `Bag (${cartStats.units})`
                          : 'Order Bag'}
                      </span>
                    </span>
                    <span className="font-mono">
                      {cartStats.units > 0 ? cartStats.label : 'Open'}
                    </span>
                  </button>
                )}
              </div>
            )}
          </aside>

          {/* Main Product Catalog Grid (Left on Desktop/Tablet beside sticky Sidebar Rail) */}
          <div className="md:col-span-7 lg:col-span-8 md:order-1 space-y-6 min-w-0">
            {filteredSections.length === 0 ? (
              <div
                className="text-center py-16 rounded-3xl border p-6 space-y-2"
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
                const showcaseItems: ShowcaseItem[] = section.items.map((item) => toShowcaseItem(item));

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
                            className="p-1 rounded-full opacity-70 hover:opacity-100 cursor-pointer"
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
                          columns={3}
                          enableWishlist={catalog.enableWishlist}
                          wishlistIds={wishlistIds}
                          onToggleWishlist={handleToggleWishlist}
                          enableCart={catalog.enableCart}
                          cartQuantities={cartQuantities}
                          onAddToCart={handleAddToCart}
                          onUpdateCartQty={handleUpdateCartQty}
                          onOpenCart={() => openCommerceDrawer('cart')}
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
                      <div
                        data-display-mode="list"
                        className="rounded-2xl border divide-y overflow-hidden"
                        style={{
                          backgroundColor: themePalette.surfaceBg,
                          borderColor: themePalette.surfaceBorder,
                        }}
                      >
                        {section.items.map((item) => (
                      <div
                        key={item.id}
                        className={`px-3.5 py-2.5 flex items-center gap-3 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03] relative ${
                          item.isSoldOut ? 'opacity-55' : ''
                        }`}
                        style={{
                          borderColor: themePalette.surfaceBorder,
                        }}
                      >
                        {isOwner && inlineEditMode && (
                          <button
                            type="button"
                            onClick={() => openEditor('sections', section._origIdx, item._origItemIdx)}
                            className="p-1.5 rounded-lg bg-black/70 text-white cursor-pointer shrink-0"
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
                            className="w-11 h-11 rounded-lg object-cover shrink-0 border bg-black/5"
                            style={{ borderColor: themePalette.surfaceBorder }}
                          />
                        )}

                        <div className="flex-1 min-w-0 flex items-center justify-between gap-3">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-semibold text-[13.5px] leading-tight truncate">{item.title}</h3>
                              {item.metaText && (
                                <span className="text-[10.5px] font-medium opacity-75" style={{ color: resolvedAccent }}>
                                  {item.metaText}
                                </span>
                              )}
                            </div>
                            <p className="text-[11.5px] opacity-60 leading-snug line-clamp-1">
                              {item.description}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {item.price && (
                              <span
                                className="font-mono font-bold text-[13px] tabular-nums"
                                style={{ color: resolvedAccent }}
                              >
                                {/^[₦$€£¥]|^[A-Za-z]/.test(item.price.trim())
                                  ? item.price
                                  : `${catalog.currency}${item.price}`}
                              </span>
                            )}
                            <div className="hidden sm:flex items-center gap-1">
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

                            {(catalog.enableWishlist || (catalog.enableCart && !item.isSoldOut)) && (
                              <div className="flex items-center gap-1.5 ml-auto">
                                {catalog.enableWishlist && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleWishlist(toShowcaseItem(item))}
                                    aria-label="Toggle wishlist"
                                    className={`w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer transition-colors ${
                                      wishlistIds.includes(item.id)
                                        ? 'bg-rose-500 text-white border-rose-500'
                                        : 'opacity-70 hover:opacity-100'
                                    }`}
                                    style={!wishlistIds.includes(item.id) ? { borderColor: themePalette.surfaceBorder } : undefined}
                                  >
                                    <Heart className={`w-3.5 h-3.5 ${wishlistIds.includes(item.id) ? 'fill-current' : ''}`} />
                                  </button>
                                )}

                                {catalog.enableCart && !item.isSoldOut && (
                                  (cartQuantities[item.id] || 0) > 0 ? (
                                    <div
                                      className="inline-flex items-center rounded-full p-0.5 gap-0.5 text-white"
                                      style={{ backgroundColor: resolvedAccent }}
                                    >
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleUpdateCartQty(item.id, (cartQuantities[item.id] || 1) - 1)
                                        }
                                        className="w-6 h-6 rounded-full flex items-center justify-center hover:opacity-80 cursor-pointer"
                                        aria-label="Decrease quantity"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="text-[11px] font-bold px-1">
                                        {cartQuantities[item.id]}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleAddToCart(toShowcaseItem(item), 1)}
                                        className="w-6 h-6 rounded-full flex items-center justify-center hover:opacity-80 cursor-pointer"
                                        aria-label="Increase quantity"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleAddToCart(toShowcaseItem(item), 1)}
                                      className="px-3 py-1 rounded-full text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer hover:opacity-90"
                                      style={{ backgroundColor: resolvedAccent }}
                                    >
                                      <Plus className="w-3 h-3" />
                                      <span>Add</span>
                                    </button>
                                  )
                                )}
                              </div>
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
          </div>
        </div>
      </main>

      {/* Footer */}
      {showBranding && (
        <div className="text-center pt-8">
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
        </div>
      )}

      <PublicDynamicQrFooter
        targetType="menu"
        targetSlug={props.slug || itemId || 'storefront'}
        targetTitle={catalog.title}
        isLight={!isDarkCanvas}
        workspaceSection="menu"
        refTag="storefront"
        pagePath={`/m/${props.slug || ''}`}
        extraBottomPadding={Boolean(
          (catalog.enableCart || catalog.enableWishlist) &&
            (cartStats.units > 0 || wishlist.length > 0)
        )}
      />

      {/* Floating Mobile Cart & Wishlist Dock (slides drawer in from left cleanly) */}
      {(catalog.enableCart || catalog.enableWishlist) &&
        (cartStats.units > 0 || wishlist.length > 0) && (
          <div className="fixed bottom-4 left-4 right-4 z-40 md:hidden flex items-center justify-center gap-2 pointer-events-none">
            <div
              className="pointer-events-auto flex items-center gap-2 p-1.5 rounded-full border shadow-xl backdrop-blur-md"
              style={{
                backgroundColor: themePalette.surfaceBg,
                borderColor: themePalette.surfaceBorder,
              }}
            >
              {catalog.enableWishlist && wishlist.length > 0 && (
                <button
                  type="button"
                  onClick={() => openCommerceDrawer('wishlist')}
                  className="px-3.5 py-2 rounded-full border text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  style={{ borderColor: themePalette.surfaceBorder }}
                >
                  <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                  <span>{wishlist.length}</span>
                </button>
              )}
              {catalog.enableCart && (
                <button
                  type="button"
                  onClick={() => openCommerceDrawer('cart')}
                  className="px-4 py-2 rounded-full text-xs font-bold text-white flex items-center gap-2 shadow-sm cursor-pointer"
                  style={{ backgroundColor: resolvedAccent }}
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>
                    {cartStats.units > 0
                      ? `Bag (${cartStats.units}) · ${cartStats.label}`
                      : 'Open Bag'}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

      {/* Left-Sliding Wishlist, Order Bag & WhatsApp/Email Checkout Drawer */}
      {(catalog.enableCart || catalog.enableWishlist) && (
        <CartWishlistDrawer
          isOpen={drawerOpen}
          initialTab={drawerTab}
          onClose={() => setDrawerOpen(false)}
          itemId={itemId}
          slug={props.slug}
          businessTitle={catalog.title}
          currency={catalog.currency}
          isDark={isDarkCanvas}
          surfaceBg={themePalette.surfaceBg}
          surfaceBorder={themePalette.surfaceBorder}
          pageText={themePalette.pageText}
          accentColor={resolvedAccent}
          enableCart={catalog.enableCart}
          enableWishlist={catalog.enableWishlist}
          whatsappNumber={catalog.whatsappNumber}
          orderEmailEnabled={catalog.orderEmailEnabled}
          cart={cart}
          wishlist={wishlist}
          onUpdateQty={handleUpdateCartQty}
          onRemoveCart={(targetId) => handleUpdateCartQty(targetId, 0)}
          onClearCart={() => setCart([])}
          onMoveWishlistToCart={handleMoveWishlistToCart}
          onRemoveWishlist={(targetId) =>
            setWishlist((prev) => prev.filter((w) => w.id !== targetId))
          }
          onMoveAllWishlistToCart={handleMoveAllWishlistToCart}
          onOrderCreated={(newOrder) => {
            if (isOwner) {
              setOrders((prev) => [newOrder, ...prev.filter((o) => o.orderId !== newOrder.orderId)]);
            }
          }}
        />
      )}

      {/* Owner Storefront Orders Modal */}
      {isOwner && itemId && (
        <CatalogOrdersModal
          isOpen={ordersModalOpen}
          onClose={() => {
            setOrdersModalOpen(false);
            if (typeof window !== 'undefined' && props.slug && initialOrderRef) {
              window.history.replaceState(null, '', `/m/${props.slug}`);
            }
          }}
          itemId={itemId}
          slug={props.slug || ''}
          businessTitle={catalog.title}
          currency={catalog.currency}
          isDark={isDarkCanvas}
          surfaceBg={themePalette.surfaceBg}
          surfaceBorder={themePalette.surfaceBorder}
          pageText={themePalette.pageText}
          accentColor={resolvedAccent}
          orders={orders}
          onOrdersChange={setOrders}
          catalogItems={catalogPickerItems}
          initialOrderRef={initialOrderRef}
        />
      )}

      {/* Owner Sign-In Gate when visiting /m/[slug]/[orderRef] while signed out or on another account */}
      {orderAuthGateOpen && !isOwner && initialOrderRef && (
        <div
          onClick={() => setOrderAuthGateOpen(false)}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[9998] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: themePalette.surfaceBg,
              color: themePalette.pageText,
              borderColor: themePalette.surfaceBorder,
            }}
            className="w-full max-w-sm rounded-3xl border p-6 shadow-2xl space-y-4 text-center relative"
          >
            <button
              type="button"
              onClick={() => setOrderAuthGateOpen(false)}
              className="absolute top-3.5 right-3.5 w-7 h-7 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center cursor-pointer"
              aria-label="Close notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <div
              className="w-11 h-11 rounded-2xl mx-auto flex items-center justify-center text-white"
              style={{ backgroundColor: resolvedAccent }}
            >
              <Lock className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-extrabold">Owner Sign-In Required</h3>
              <p className="text-xs opacity-70 leading-relaxed">
                {isSignedIn
                  ? `Order ${initialOrderRef} belongs to the creator of ${catalog.title}. Sign in with the creator account to inspect or manage this order.`
                  : `Sign in as the creator of ${catalog.title} to inspect, edit, or complete order ${initialOrderRef}.`}
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setOrderAuthGateOpen(false);
                  setAuthModalOpen(true);
                }}
                className="w-full py-2.5 px-4 rounded-full text-white text-xs font-bold cursor-pointer"
                style={{ backgroundColor: resolvedAccent }}
              >
                Sign In to View Order
              </button>
              <button
                type="button"
                onClick={() => setOrderAuthGateOpen(false)}
                className="w-full py-2 px-4 rounded-full border text-xs font-semibold cursor-pointer opacity-80"
                style={{ borderColor: themePalette.surfaceBorder }}
              >
                Browse Storefront Instead
              </button>
            </div>
          </div>
        </div>
      )}

      {!isOwner && (
        <AuthModal
          isOpen={authModalOpen}
          onClose={() => {
            setAuthModalOpen(false);
            router.refresh();
          }}
        />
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
