// lib/looks/catalog.ts — Publish-time Looks skins & capability parity contract (Workstream AD)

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
  name: string;
  target: LookTarget;
  surface: 'light' | 'dark' | 'adaptive';
  fontPair: 'editorial' | 'geometric' | 'mono' | 'humanist';
  density: 'compact' | 'comfortable' | 'spacious';
  accentToken: string;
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

export const LOOKS_CATALOG: readonly LookDefinition[] = [
  // 10 Storefront / Menu Looks
  { id: 'atelier-linen', name: 'Atelier Linen', target: 'storefront', surface: 'light', fontPair: 'editorial', density: 'spacious', accentToken: '--brand', supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES },
  { id: 'bistro-noir', name: 'Bistro Noir', target: 'storefront', surface: 'dark', fontPair: 'editorial', density: 'comfortable', accentToken: '--brand', supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES },
  { id: 'market-fresh', name: 'Market Fresh', target: 'storefront', surface: 'light', fontPair: 'humanist', density: 'compact', accentToken: '--brand', supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES },
  { id: 'espresso-bar', name: 'Espresso Bar', target: 'storefront', surface: 'dark', fontPair: 'geometric', density: 'compact', accentToken: '--brand', supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES },
  { id: 'gallery-minimal', name: 'Gallery Minimal', target: 'storefront', surface: 'adaptive', fontPair: 'geometric', density: 'spacious', accentToken: '--brand', supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES },
  { id: 'patisserie-cream', name: 'Patisserie Cream', target: 'storefront', surface: 'light', fontPair: 'editorial', density: 'comfortable', accentToken: '--brand', supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES },
  { id: 'street-drop', name: 'Street Drop', target: 'storefront', surface: 'dark', fontPair: 'mono', density: 'compact', accentToken: '--brand', supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES },
  { id: 'botanical-table', name: 'Botanical Table', target: 'storefront', surface: 'light', fontPair: 'humanist', density: 'comfortable', accentToken: '--brand', supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES },
  { id: 'velvet-lounge', name: 'Velvet Lounge', target: 'storefront', surface: 'dark', fontPair: 'editorial', density: 'spacious', accentToken: '--brand', supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES },
  { id: 'studio-grid', name: 'Studio Grid', target: 'storefront', surface: 'adaptive', fontPair: 'mono', density: 'compact', accentToken: '--brand', supportedCapabilities: REQUIRED_STOREFRONT_CAPABILITIES },

  // 8 vCard / Bio Looks
  { id: 'executive-slate', name: 'Executive Slate', target: 'vcard', surface: 'dark', fontPair: 'geometric', density: 'comfortable', accentToken: '--brand', supportedCapabilities: REQUIRED_VCARD_CAPABILITIES },
  { id: 'ivory-card', name: 'Ivory Card', target: 'vcard', surface: 'light', fontPair: 'editorial', density: 'spacious', accentToken: '--brand', supportedCapabilities: REQUIRED_VCARD_CAPABILITIES },
  { id: 'founder-mono', name: 'Founder Mono', target: 'vcard', surface: 'dark', fontPair: 'mono', density: 'compact', accentToken: '--brand', supportedCapabilities: REQUIRED_VCARD_CAPABILITIES },
  { id: 'studio-glass', name: 'Studio Glass', target: 'vcard', surface: 'adaptive', fontPair: 'geometric', density: 'comfortable', accentToken: '--brand', supportedCapabilities: REQUIRED_VCARD_CAPABILITIES },
  { id: 'editorial-press', name: 'Editorial Press', target: 'vcard', surface: 'light', fontPair: 'editorial', density: 'comfortable', accentToken: '--brand', supportedCapabilities: REQUIRED_VCARD_CAPABILITIES },
  { id: 'creator-dock', name: 'Creator Dock', target: 'vcard', surface: 'adaptive', fontPair: 'humanist', density: 'compact', accentToken: '--brand', supportedCapabilities: REQUIRED_VCARD_CAPABILITIES },
  { id: 'midnight-badge', name: 'Midnight Badge', target: 'vcard', surface: 'dark', fontPair: 'humanist', density: 'spacious', accentToken: '--brand', supportedCapabilities: REQUIRED_VCARD_CAPABILITIES },
  { id: 'sandstone-bio', name: 'Sandstone Bio', target: 'vcard', surface: 'light', fontPair: 'geometric', density: 'comfortable', accentToken: '--brand', supportedCapabilities: REQUIRED_VCARD_CAPABILITIES },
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
