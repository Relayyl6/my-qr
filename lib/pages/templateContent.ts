// lib/pages/templateContent.ts — Structured per-template editable fields & contrast helpers

import {
  getTemplatePreview,
  type TemplateLayoutArchetype,
  type TemplatePreviewItem,
  type TemplatePreviewSpec,
} from './templatePreviews';

export type PageContactIcon = 'phone' | 'mail' | 'pin' | 'globe' | 'clock';

export interface PageContactRow {
  icon: PageContactIcon;
  value: string;
}

export interface PageStatItem {
  value: string;
  label: string;
}

export interface PageContentItem {
  label: string;
  meta?: string;
  price?: string;
  url?: string;
}

export interface PageSocialLinks {
  instagram?: string;
  whatsapp?: string;
  email?: string;
  website?: string;
}

export interface PageCustomContent {
  monogram?: string;
  badgeText?: string;
  secondaryCtaLabel?: string;
  secondaryCtaUrl?: string;
  contactRows?: PageContactRow[];
  stats?: PageStatItem[];
  items?: PageContentItem[];
  socials?: PageSocialLinks;
}

export interface TemplateFieldConfig {
  showBadgeText: boolean;
  badgeLabel: string;
  badgePlaceholder: string;
  showSecondaryCta: boolean;
  showSocials: boolean;
  showContactRows: boolean;
  showStats: boolean;
  statsSectionTitle: string;
  showItems: boolean;
  itemsSectionTitle: string;
  itemLabelPlaceholder: string;
  itemMetaPlaceholder: string;
  showItemPrice: boolean;
  itemPricePlaceholder: string;
  showItemUrl: boolean;
  isColorSwatchMeta: boolean;
}

export function normalizePageUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return '';
  if (/^(https?:\/\/|mailto:|tel:)/i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) return `https://${trimmed}`;
  return '';
}

export function isDarkHex(hex: string): boolean {
  const m = hex.match(/#([0-9a-f]{6})/i);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.55;
}

export function isSurfaceDark(cssBg: string): boolean {
  if (!cssBg) return false;
  const lower = cssBg.toLowerCase();
  if (lower.includes('rgba(255,255,255')) return true; // translucent glass on dark bg
  const hexes = cssBg.match(/#[0-9a-f]{6}/gi);
  if (!hexes || hexes.length === 0) return false;
  return isDarkHex(hexes[0]);
}

export function contrastTextFor(cssBg: string): { ink: string; muted: string } {
  const dark = isSurfaceDark(cssBg);
  return {
    ink: dark ? '#F8FAFC' : '#141714',
    muted: dark ? 'rgba(248,250,252,0.72)' : 'rgba(20,23,20,0.64)',
  };
}

export function buildDefaultPageContent(templateId?: string): PageCustomContent {
  const spec = getTemplatePreview(templateId || 'tpl_clean_links');
  return {
    monogram: spec.monogram,
    badgeText: spec.badgeText || '',
    secondaryCtaLabel: spec.secondaryCta || '',
    secondaryCtaUrl: '',
    contactRows: (spec.contactRows || []).map((r) => ({ icon: r.icon, value: r.value })),
    stats: (spec.stats || []).map((s) => ({ value: s.value, label: s.label })),
    items: (spec.items || []).map((it) => ({
      label: it.label,
      meta: it.meta || '',
      price: it.price || '',
      url: it.url || '',
    })),
    socials: {
      instagram: '',
      whatsapp: '',
      email: spec.contactRows?.find((c) => c.icon === 'mail')?.value || '',
      website: spec.contactRows?.find((c) => c.icon === 'globe')?.value || '',
    },
  };
}

export function extractPageCustomContent(doc: Record<string, unknown> | null | undefined): PageCustomContent {
  if (!doc || typeof doc !== 'object') return {};

  const contactRows = Array.isArray(doc.contactRows)
    ? (doc.contactRows as Array<Record<string, unknown>>)
        .filter((r) => r && typeof r.value === 'string' && r.value.trim())
        .map((r) => ({
          icon: (['phone', 'mail', 'pin', 'globe', 'clock'].includes(String(r.icon))
            ? String(r.icon)
            : 'globe') as PageContactIcon,
          value: String(r.value).trim(),
        }))
    : undefined;

  const stats = Array.isArray(doc.stats)
    ? (doc.stats as Array<Record<string, unknown>>)
        .filter((s) => s && (typeof s.value === 'string' || typeof s.label === 'string'))
        .map((s) => ({
          value: String(s.value || '').trim(),
          label: String(s.label || '').trim(),
        }))
        .filter((s) => s.value || s.label)
    : undefined;

  const items = Array.isArray(doc.items)
    ? (doc.items as Array<Record<string, unknown>>)
        .filter((it) => it && typeof it.label === 'string' && it.label.trim())
        .map((it) => ({
          label: String(it.label).trim(),
          meta: typeof it.meta === 'string' ? it.meta.trim() : '',
          price: typeof it.price === 'string' ? it.price.trim() : '',
          url: typeof it.url === 'string' ? normalizePageUrl(it.url) : '',
        }))
    : undefined;

  const rawSocials =
    doc.socials && typeof doc.socials === 'object' ? (doc.socials as Record<string, unknown>) : undefined;
  const socials: PageSocialLinks | undefined = rawSocials
    ? {
        instagram: typeof rawSocials.instagram === 'string' ? rawSocials.instagram.trim() : '',
        whatsapp: typeof rawSocials.whatsapp === 'string' ? rawSocials.whatsapp.trim() : '',
        email: typeof rawSocials.email === 'string' ? rawSocials.email.trim() : '',
        website: typeof rawSocials.website === 'string' ? rawSocials.website.trim() : '',
      }
    : undefined;

  return {
    monogram: typeof doc.monogram === 'string' ? doc.monogram.trim() : undefined,
    badgeText: typeof doc.badgeText === 'string' ? doc.badgeText.trim() : undefined,
    secondaryCtaLabel: typeof doc.secondaryCtaLabel === 'string' ? doc.secondaryCtaLabel.trim() : undefined,
    secondaryCtaUrl: typeof doc.secondaryCtaUrl === 'string' ? normalizePageUrl(doc.secondaryCtaUrl) : undefined,
    contactRows,
    stats,
    items,
    socials,
  };
}

export function mergePageContentIntoSpec(
  base: TemplatePreviewSpec,
  custom?: Partial<PageCustomContent> & {
    title?: string;
    subtitle?: string;
    ctaLabel?: string;
  }
): TemplatePreviewSpec {
  if (!custom) return base;

  const hasCustomItems = Array.isArray(custom.items);
  const hasCustomContacts = Array.isArray(custom.contactRows);
  const hasCustomStats = Array.isArray(custom.stats);

  return {
    ...base,
    brand: custom.title?.trim() || base.brand,
    tagline: custom.subtitle?.trim() || base.tagline,
    monogram: custom.monogram?.trim() ? custom.monogram.trim().slice(0, 3).toUpperCase() : base.monogram,
    cta: custom.ctaLabel?.trim() || base.cta,
    secondaryCta:
      custom.secondaryCtaLabel !== undefined
        ? custom.secondaryCtaLabel.trim() || undefined
        : base.secondaryCta,
    badgeText:
      custom.badgeText !== undefined ? custom.badgeText.trim() || undefined : base.badgeText,
    contactRows: hasCustomContacts
      ? (custom.contactRows || []).filter((r) => r.value.trim().length > 0)
      : base.contactRows,
    stats: hasCustomStats
      ? (custom.stats || []).filter((s) => s.value.trim().length > 0 || s.label.trim().length > 0)
      : base.stats,
    items: hasCustomItems
      ? (custom.items || [])
          .filter((it) => it.label.trim().length > 0)
          .map(
            (it): TemplatePreviewItem => ({
              label: it.label.trim(),
              meta: it.meta?.trim() || undefined,
              price: it.price?.trim() || undefined,
              url: it.url?.trim() || undefined,
            })
          )
      : base.items,
  };
}

export function getTemplateFieldConfig(spec: TemplatePreviewSpec): TemplateFieldConfig {
  const layout: TemplateLayoutArchetype = spec.layout;
  const hasContacts =
    layout === 'arch_card' || layout === 'split_dark_card' || Boolean(spec.contactRows && spec.contactRows.length > 0);
  const hasStats =
    layout === 'media_kit' || layout === 'countdown_launch' || Boolean(spec.stats && spec.stats.length > 0);
  const hasBadge =
    layout === 'editorial_grid' ||
    layout === 'poster_hero' ||
    layout === 'countdown_launch' ||
    layout === 'event_badge' ||
    layout === 'audio_podcast' ||
    Boolean(spec.badgeText);

  const itemsMap: Record<
    TemplateLayoutArchetype,
    {
      title: string;
      labelPh: string;
      metaPh: string;
      showPrice: boolean;
      pricePh: string;
      isSwatch: boolean;
    }
  > = {
    menu_board: {
      title: 'Menu & price list items',
      labelPh: 'Dish or service name',
      metaPh: 'Short description or tag (e.g. V, 30 min)',
      showPrice: true,
      pricePh: '₦8,500',
      isSwatch: false,
    },
    catalog_shelves: {
      title: 'Featured products & services',
      labelPh: 'Product or service title',
      metaPh: 'Tile colour (#0F766E) or note',
      showPrice: true,
      pricePh: '₦18,500',
      isSwatch: true,
    },
    editorial_grid: {
      title: 'Featured showcase items',
      labelPh: 'Collection or highlight name',
      metaPh: 'Short subtitle (e.g. Shop now)',
      showPrice: true,
      pricePh: '₦38,000',
      isSwatch: false,
    },
    banner_logo: {
      title: 'Featured items & highlights',
      labelPh: 'Item name (e.g. Arabica Roast)',
      metaPh: 'Short description (e.g. Baked daily)',
      showPrice: true,
      pricePh: '₦5,500',
      isSwatch: false,
    },
    link_stack: {
      title: 'Action links',
      labelPh: 'Link button title',
      metaPh: 'Optional short subtitle',
      showPrice: false,
      pricePh: '',
      isSwatch: false,
    },
    audio_podcast: {
      title: 'Tracks & episodes',
      labelPh: 'Track or episode title',
      metaPh: 'Duration or platform (e.g. 3:42)',
      showPrice: true,
      pricePh: 'Play',
      isSwatch: false,
    },
    gallery_masonry: {
      title: 'Portfolio & gallery tiles',
      labelPh: 'Category or tile label',
      metaPh: 'Tile swatch hex (e.g. #8C9B94)',
      showPrice: false,
      pricePh: '',
      isSwatch: true,
    },
    directory_list: {
      title: 'Directory & schedule rows',
      labelPh: 'Person, service, or department',
      metaPh: 'Role, time, or details',
      showPrice: false,
      pricePh: '',
      isSwatch: false,
    },
    poster_hero: {
      title: 'Event highlights & packages',
      labelPh: 'Package, session, or offer',
      metaPh: 'Time, location, or promo note',
      showPrice: true,
      pricePh: '₦65k',
      isSwatch: false,
    },
    media_kit: {
      title: 'Packages & ways to collaborate',
      labelPh: 'Package or initiative title',
      metaPh: 'Rate or short description',
      showPrice: true,
      pricePh: '$800',
      isSwatch: false,
    },
    event_badge: {
      title: 'Pass schedule & venue details',
      labelPh: 'Session or door time',
      metaPh: 'Hall or venue address',
      showPrice: false,
      pricePh: '',
      isSwatch: false,
    },
    countdown_launch: {
      title: 'Launch perks & early-access details',
      labelPh: 'Offer or drop detail',
      metaPh: 'Price or perk note',
      showPrice: false,
      pricePh: '',
      isSwatch: false,
    },
    arch_card: {
      title: 'Additional links (optional)',
      labelPh: 'Link or listing title',
      metaPh: 'Short note',
      showPrice: false,
      pricePh: '',
      isSwatch: false,
    },
    split_dark_card: {
      title: 'Additional links (optional)',
      labelPh: 'Menu, booking, or highlight',
      metaPh: 'Short note',
      showPrice: true,
      pricePh: '',
      isSwatch: false,
    },
  };

  const itemCfg = itemsMap[layout];
  const badgeLabel =
    layout === 'editorial_grid'
      ? 'Featured showcase heading'
      : layout === 'countdown_launch'
        ? 'Countdown eyebrow label'
        : layout === 'event_badge'
          ? 'Pass badge label'
          : 'Hero badge text';

  return {
    showBadgeText: hasBadge,
    badgeLabel,
    badgePlaceholder: spec.badgeText || 'Featured',
    showSecondaryCta:
      Boolean(spec.secondaryCta) ||
      layout === 'editorial_grid' ||
      layout === 'banner_logo' ||
      layout === 'poster_hero',
    showSocials:
      layout === 'arch_card' ||
      layout === 'editorial_grid' ||
      layout === 'link_stack' ||
      layout === 'banner_logo' ||
      layout === 'split_dark_card',
    showContactRows: hasContacts,
    showStats: hasStats,
    statsSectionTitle: layout === 'countdown_launch' ? 'Countdown counters' : 'Key metrics & impact stats',
    showItems: layout !== 'arch_card' && layout !== 'split_dark_card',
    itemsSectionTitle: itemCfg.title,
    itemLabelPlaceholder: itemCfg.labelPh,
    itemMetaPlaceholder: itemCfg.metaPh,
    showItemPrice: itemCfg.showPrice,
    itemPricePlaceholder: itemCfg.pricePh,
    showItemUrl: true,
    isColorSwatchMeta: itemCfg.isSwatch,
  };
}
