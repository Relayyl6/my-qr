import { NextRequest, NextResponse } from 'next/server';

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
};

const DEFAULT_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '::1',
  'my-qr-sandy.vercel.app',
  'dynamicqr.co',
  'www.dynamicqr.co',
  ...(process.env.VERCEL_URL ? [process.env.VERCEL_URL.toLowerCase().replace(/^https?:\/\//, '').split(':')[0]] : []),
]);

const RESERVED_CUSTOM_DOMAIN_PREFIXES = [
  '/id',
  '/page',
  '/p',
  '/q',
  '/bio',
  '/preview-required',
  '/not-found',
  '/login',
  '/dashboard',
  '/builder',
  '/admin',
  '/pricing',
  '/billing',
  '/settings',
  '/links',
  '/pages',
  '/docs',
  '/analytics',
  '/integrations',
  '/invites',
  '/inactive',
  '/expired',
  '/privacy',
  '/terms',
  '/refund',
  '/icon.svg',
  '/robots.txt',
  '/sitemap.xml',
];

function extractHostname(hostHeader: string): string {
  const trimmed = hostHeader.trim().toLowerCase();
  if (trimmed.startsWith('[')) {
    const end = trimmed.indexOf(']');
    return end > 0 ? trimmed.slice(1, end) : trimmed;
  }
  return trimmed.split(':')[0];
}

export async function middleware(req: NextRequest) {
  const host = req.headers.get('host') || '';
  const url = req.nextUrl;
  const hostname = extractHostname(host);

  const isDefaultHost = DEFAULT_HOSTS.has(hostname);

  if (hostname && !isDefaultHost) {
    const pathname = url.pathname;

    if (pathname === '/') {
      return NextResponse.rewrite(new URL(`/bio/${encodeURIComponent(hostname)}`, req.url));
    }

    if (!RESERVED_CUSTOM_DOMAIN_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
      const safePath = pathname
        .replace(/^\/+/, '')
        .split('/')
        .filter(Boolean)
        .map((seg) => encodeURIComponent(seg))
        .join('/');
      if (safePath) {
        return NextResponse.rewrite(new URL(`/id/${safePath}`, req.url));
      }
    }
  }

  return NextResponse.next();
}
