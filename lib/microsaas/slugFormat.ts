export type MicroSaasSlugType = 'vcard' | 'menu' | 'wifi' | 'shortener';

export const MICROSAAS_SLUG_PREFIX: Record<MicroSaasSlugType, string> = {
  vcard: '/c/',
  menu: '/m/',
  wifi: '/w/',
  shortener: '/s/',
};

export const RESERVED_MICROSAAS_SLUGS = new Set([
  'api',
  'new',
  'edit',
  'admin',
  'opengraph-image',
  'preview',
  'download',
  'exchange',
]);

/**
 * Normalizes user-supplied or title-derived strings into URL-safe lowercase kebab slugs.
 */
export function normalizeMicroSaasSlug(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 72);
}

export function isMicroSaasSlugType(value: string): value is MicroSaasSlugType {
  return value === 'vcard' || value === 'menu' || value === 'wifi' || value === 'shortener';
}
