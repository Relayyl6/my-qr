/**
 * Reserved root-level slug list (Workstream R1).
 * Must include EVERY top-level route segment under `app/` plus system/static/brand-safety words.
 * Enforced by `tests/short-url.test.ts` against the real `app/` directory at CI time.
 */
export const APP_ROUTE_SEGMENTS = [
  'admin',
  'analytics',
  'api',
  'billing',
  'bio',
  'builder',
  'c',
  'changelog',
  'contact',
  'dashboard',
  'dev',
  'docs',
  'id',
  'inactive',
  'integrations',
  'invites',
  'join',
  'links',
  'm',
  'newsletter',
  'p',
  'page',
  'pages',
  'preview-required',
  'pricing',
  'privacy',
  'product-tour',
  'q',
  'r',
  'guides',
  'reset-password',
  'refund',
  'acceptable-use',
  'security',
  'cookies',
  's',
  'settings',
  'terms',
  'w',
  'wrapped',
] as const;

export const STATIC_RESERVED_SLUGS = [
  'analytics',
  'app',
  'assets',
  'auth',
  'callback',
  'checkout',
  'create',
  'docs',
  'domains',
  'expired',
  'favicon.ico',
  'health',
  'help',
  'home',
  'integrations',
  'links',
  'login',
  'logout',
  'mcp',
  'oauth',
  'p',
  'pages',
  'q',
  'qr',
  'register',
  'robots.txt',
  'settings',
  'signup',
  'sitemap.xml',
  'static',
  'status',
  'support',
  'webhooks',
  'wrapped',
  '_next',
  '.well-known',
] as const;

export const RESERVED_ROOT_SLUGS = new Set<string>([
  ...APP_ROUTE_SEGMENTS,
  ...STATIC_RESERVED_SLUGS,
]);

export function isReservedRootSlug(code: string): boolean {
  const folded = String(code || '').trim().toLowerCase();
  if (!folded) return true;
  return RESERVED_ROOT_SLUGS.has(folded);
}
