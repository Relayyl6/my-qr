// lib/looks/catalog.ts — Exact Appendix D Catalogue of 18 Publish-Time Looks & Capability Parity (Workstream AD)

import type { PlanTier } from '@/lib/plans';

export type LookTarget = 'storefront' | 'vcard';

export type StorefrontCapability =
  | 'category_filter'
  | 'item_search'
  | 'wishlist'
  | 'cart'
  | 'whatsapp_checkout'
  | 'order_receipt_link'
  | 'spotlight';

export type VCardCapability =
  | 'vcf_download'
  | 'direct_actions'
  | 'featured_links'
  | 'share_qr'
  | 'light_dark_surface';

export interface LookDefinition {
  id: string;
  slug: string;
  name: string;
  target: LookTarget;
  appliesTo: ReadonlyArray<'digital_card' | 'business_profile' | 'storefront' | 'menu'>;
  minTier: PlanTier;
  character: string;
  surface: 'light' | 'dark' | 'adaptive';
  variants: {
    header: 'band' | 'split' | 'compact' | 'poster';
    collectionNav: 'chips' | 'tabs' | 'sidebar';
    defaultView: 'cards' | 'list';
    density: 'compact' | 'comfortable';
    cart: 'bar' | 'drawer' | 'fab';
  };
  supportedCapabilities: readonly (StorefrontCapability | VCardCapability)[];
}

export const REQUIRED_STOREFRONT_CAPABILITIES: readonly StorefrontCapability[] = [
  'category_filter',
  'item_search',
  'wishlist',
  'cart',
  'whatsapp_checkout',
  'order_receipt_link',
  'spotlight',
] as const;

export const REQUIRED_VCARD_CAPABILITIES: readonly VCardCapability[] = [
  'vcf_download',
  'direct_actions',
  'featured_links',
  'share_qr',
  'light_dark_surface',
] as const;

/**
 * Exact 18 Looks from Appendix D:
 * - vCard Looks (8): Free 3, Pro 3, Plus 1, Ultra 1
 * - Storefront / Profile / Menu Looks (10): Free 2, Pro 4, Plus 3, Ultra 1
 */
export const LOOKS_CATALOG: readonly LookDefinition[] = [
  // 8 vCard Looks (Appendix D)
  {
    id: 'look_classic',
    slug: 'classic',
    name: 'Classic',
    target: 'vcard',
    appliesTo: ['digital_card'],
    minTier: 'free',
    character: "Centred avatar and name, stacked action buttons, today's layout",
    surface: 'dark',
    variants: { header: 'band', collectionNav: 'chips', defaultView: 'list', density: 'comfortable', cart: 'bar' },
    supportedCapabilities: REQUIRED_VCARD_CAPABILITIES,
  },
  {
    id: 'look_compact',
    slug: 'compact',
    name: 'Compact',
    target: 'vcard',
    appliesTo: ['digital_card'],
    minTier: 'free',
    character: 'Small header, actions as an inline icon row',
    surface: 'adaptive',
    variants: { header: 'compact', collectionNav: 'chips', defaultView: 'list', density: 'compact', cart: 'bar' },
    supportedCapabilities: REQUIRED_VCARD_CAPABILITIES,
  },
  {
    id: 'look_midnight',
    slug: 'midnight',
    name: 'Midnight',
    target: 'vcard',
    appliesTo: ['digital_card'],
    minTier: 'free',
    character: 'Dark card with a soft accent glow',
    surface: 'dark',
    variants: { header: 'band', collectionNav: 'chips', defaultView: 'list', density: 'comfortable', cart: 'bar' },
    supportedCapabilities: REQUIRED_VCARD_CAPABILITIES,
  },
  {
    id: 'look_paper',
    slug: 'paper',
    name: 'Paper',
    target: 'vcard',
    appliesTo: ['digital_card'],
    minTier: 'pro',
    character: 'Light, editorial, serif name',
    surface: 'light',
    variants: { header: 'band', collectionNav: 'chips', defaultView: 'list', density: 'comfortable', cart: 'bar' },
    supportedCapabilities: REQUIRED_VCARD_CAPABILITIES,
  },
  {
    id: 'look_split',
    slug: 'split',
    name: 'Split',
    target: 'vcard',
    appliesTo: ['digital_card'],
    minTier: 'pro',
    character: 'Cover photo on top with the card overlapping it',
    surface: 'adaptive',
    variants: { header: 'split', collectionNav: 'chips', defaultView: 'list', density: 'comfortable', cart: 'bar' },
    supportedCapabilities: REQUIRED_VCARD_CAPABILITIES,
  },
  {
    id: 'look_badge',
    slug: 'badge',
    name: 'Badge',
    target: 'vcard',
    appliesTo: ['digital_card'],
    minTier: 'pro',
    character: 'Conference-badge style with the QR emphasised',
    surface: 'dark',
    variants: { header: 'compact', collectionNav: 'chips', defaultView: 'list', density: 'compact', cart: 'bar' },
    supportedCapabilities: REQUIRED_VCARD_CAPABILITIES,
  },
  {
    id: 'look_glass',
    slug: 'glass',
    name: 'Glass',
    target: 'vcard',
    appliesTo: ['digital_card'],
    minTier: 'plus',
    character: 'Frosted card over a gradient backdrop',
    surface: 'adaptive',
    variants: { header: 'band', collectionNav: 'chips', defaultView: 'list', density: 'comfortable', cart: 'bar' },
    supportedCapabilities: REQUIRED_VCARD_CAPABILITIES,
  },
  {
    id: 'look_executive_gold',
    slug: 'executive-gold',
    name: 'Executive Gold',
    target: 'vcard',
    appliesTo: ['digital_card'],
    minTier: 'ultra',
    character: 'Monogram, metallic accent, brand-kit aware',
    surface: 'dark',
    variants: { header: 'poster', collectionNav: 'chips', defaultView: 'list', density: 'comfortable', cart: 'bar' },
    supportedCapabilities: REQUIRED_VCARD_CAPABILITIES,
  },

  // 10 Storefront / Business Profile / Menu Looks (Appendix D)
  {
    id: 'look_signature',
    slug: 'signature',
    name: 'Signature',
    target: 'storefront',
    appliesTo: ['storefront', 'business_profile', 'menu'],
    minTier: 'free',
    character: "Today's look: dark hero band, serif brand name, collection chips, cards or list",
    surface: 'adaptive',
    variants: { header: 'band', collectionNav: 'chips', defaultView: 'cards', density: 'comfortable', cart: 'bar' },
    supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES,
  },
  {
    id: 'look_catalogue_list',
    slug: 'catalogue-list',
    name: 'Catalogue List',
    target: 'storefront',
    appliesTo: ['storefront', 'business_profile', 'menu'],
    minTier: 'free',
    character: 'List-first rows, compact and fast to scan',
    surface: 'light',
    variants: { header: 'compact', collectionNav: 'chips', defaultView: 'list', density: 'compact', cart: 'bar' },
    supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES,
  },
  {
    id: 'look_boutique_light',
    slug: 'boutique-light',
    name: 'Boutique Light',
    target: 'storefront',
    appliesTo: ['storefront', 'business_profile'],
    minTier: 'pro',
    character: 'Light and airy, large imagery, quiet chrome',
    surface: 'light',
    variants: { header: 'band', collectionNav: 'chips', defaultView: 'cards', density: 'comfortable', cart: 'drawer' },
    supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES,
  },
  {
    id: 'look_lookbook',
    slug: 'lookbook',
    name: 'Lookbook',
    target: 'storefront',
    appliesTo: ['storefront', 'business_profile'],
    minTier: 'pro',
    character: 'Editorial image-led layout with product overlays',
    surface: 'dark',
    variants: { header: 'poster', collectionNav: 'tabs', defaultView: 'cards', density: 'comfortable', cart: 'fab' },
    supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES,
  },
  {
    id: 'look_menu_first',
    slug: 'menu-first',
    name: 'Menu First',
    target: 'storefront',
    appliesTo: ['menu', 'storefront'],
    minTier: 'pro',
    character: 'Sections as tabs, price-forward, built for food',
    surface: 'light',
    variants: { header: 'compact', collectionNav: 'tabs', defaultView: 'list', density: 'compact', cart: 'bar' },
    supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES,
  },
  {
    id: 'look_showcase_grid',
    slug: 'showcase-grid',
    name: 'Showcase Grid',
    target: 'storefront',
    appliesTo: ['storefront', 'business_profile'],
    minTier: 'pro',
    character: 'Dense uniform grid with strong badges',
    surface: 'adaptive',
    variants: { header: 'compact', collectionNav: 'chips', defaultView: 'cards', density: 'compact', cart: 'bar' },
    supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES,
  },
  {
    id: 'look_editorial',
    slug: 'editorial',
    name: 'Editorial',
    target: 'storefront',
    appliesTo: ['storefront', 'business_profile'],
    minTier: 'plus',
    character: 'Magazine layout with a feature story and shelves',
    surface: 'light',
    variants: { header: 'split', collectionNav: 'tabs', defaultView: 'cards', density: 'comfortable', cart: 'drawer' },
    supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES,
  },
  {
    id: 'look_marketplace',
    slug: 'marketplace',
    name: 'Marketplace',
    target: 'storefront',
    appliesTo: ['storefront', 'business_profile'],
    minTier: 'plus',
    character: 'Filter sidebar, sort, dense cards, many collections',
    surface: 'light',
    variants: { header: 'compact', collectionNav: 'sidebar', defaultView: 'cards', density: 'compact', cart: 'drawer' },
    supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES,
  },
  {
    id: 'look_glass_lux',
    slug: 'glass-lux',
    name: 'Glass Lux',
    target: 'storefront',
    appliesTo: ['storefront', 'business_profile'],
    minTier: 'plus',
    character: 'Frosted panels, gradient backdrop, premium feel',
    surface: 'dark',
    variants: { header: 'band', collectionNav: 'chips', defaultView: 'cards', density: 'comfortable', cart: 'fab' },
    supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES,
  },
  {
    id: 'look_bold_poster',
    slug: 'bold-poster',
    name: 'Bold Poster',
    target: 'storefront',
    appliesTo: ['storefront', 'business_profile'],
    minTier: 'ultra',
    character: 'Oversized type and colour blocks, motion on scroll',
    surface: 'dark',
    variants: { header: 'poster', collectionNav: 'tabs', defaultView: 'cards', density: 'comfortable', cart: 'fab' },
    supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES,
  },
] as const;

export function verifyLookCapabilityParity(look: LookDefinition): {
  ok: boolean;
  missing: string[];
} {
  const required =
    look.target === 'storefront' ? REQUIRED_STOREFRONT_CAPABILITIES : REQUIRED_VCARD_CAPABILITIES;
  const supported = new Set<string>(look.supportedCapabilities);
  const missing = required.filter((cap) => !supported.has(cap));
  return { ok: missing.length === 0, missing };
}
