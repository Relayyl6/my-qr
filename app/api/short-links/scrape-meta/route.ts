import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function isBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (/^127\./.test(lower)) return true;
  if (/^10\./.test(lower)) return true;
  if (/^192\.168\./.test(lower)) return true;
  if (/^169\.254\./.test(lower)) return true;
  const m172 = lower.match(/^172\.(\d+)\./);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return true;
  return false;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .trim();
}

function extractMetaTag(html: string, attr: 'property' | 'name', key: string): string {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patternA = new RegExp(
    `<meta[^>]*\\b${attr}=["']${escaped}["'][^>]*\\bcontent=["']([^"']+)["'][^>]*>`,
    'i'
  );
  const matchA = html.match(patternA);
  if (matchA?.[1]) return decodeHtmlEntities(matchA[1]);

  const patternB = new RegExp(
    `<meta[^>]*\\bcontent=["']([^"']+)["'][^>]*\\b${attr}=["']${escaped}["'][^>]*>`,
    'i'
  );
  const matchB = html.match(patternB);
  if (matchB?.[1]) return decodeHtmlEntities(matchB[1]);

  return '';
}

async function handleScrapeMeta(targetUrl: string | null | undefined) {
  if (!targetUrl || !targetUrl.trim()) {
    return NextResponse.json({ success: false, error: 'Missing target URL' }, { status: 400 });
  }

  let parsedUrl: URL;
  try {
    const raw = targetUrl.trim();
    parsedUrl = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return NextResponse.json({ success: false, error: 'Invalid URL format' }, { status: 400 });
  }

  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    return NextResponse.json({ success: false, error: 'Only http and https URLs are supported' }, { status: 400 });
  }
  if (isBlockedHost(parsedUrl.hostname)) {
    return NextResponse.json({ success: false, error: 'Private or local network URLs cannot be inspected' }, { status: 400 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  let html = '';
  try {
    const res = await fetch(parsedUrl.toString(), {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; DynamicQROGBot/1.0; +https://my-qr-sandy.vercel.app)',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
      signal: controller.signal,
      redirect: 'follow',
    });
    if (res.ok) {
      const text = await res.text();
      html = text.slice(0, 250_000);
    }
  } catch (e: unknown) {
    console.warn('[scrape-meta] Fetch warning:', e instanceof Error ? e.message : String(e));
  } finally {
    clearTimeout(timeout);
  }

  const titleTagMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const imageLinkMatch = html.match(/<link[^>]*rel=["']image_src["'][^>]*href=["']([^"']+)["'][^>]*>/i);

  let ogTitle =
    extractMetaTag(html, 'property', 'og:title') ||
    extractMetaTag(html, 'name', 'twitter:title') ||
    (titleTagMatch?.[1] ? decodeHtmlEntities(titleTagMatch[1]) : '');

  let ogDescription =
    extractMetaTag(html, 'property', 'og:description') ||
    extractMetaTag(html, 'name', 'twitter:description') ||
    extractMetaTag(html, 'name', 'description');

  let ogImage =
    extractMetaTag(html, 'property', 'og:image') ||
    extractMetaTag(html, 'name', 'twitter:image') ||
    (imageLinkMatch?.[1] ? decodeHtmlEntities(imageLinkMatch[1]) : '');

  const siteName =
    extractMetaTag(html, 'property', 'og:site_name') || parsedUrl.hostname.replace(/^www\./, '');

  if (ogImage && !/^https?:\/\//i.test(ogImage)) {
    try {
      ogImage = new URL(ogImage, parsedUrl.origin).toString();
    } catch {
      ogImage = '';
    }
  }

  if (!ogTitle) {
    const cleanHost = parsedUrl.hostname.replace(/^www\./, '');
    const pathSegment = parsedUrl.pathname.replace(/^\/|\/$/g, '').replace(/[-_]/g, ' ');
    ogTitle = pathSegment
      ? `${pathSegment.charAt(0).toUpperCase() + pathSegment.slice(1)} | ${cleanHost}`
      : `${cleanHost.charAt(0).toUpperCase() + cleanHost.slice(1)} — Official Link`;
  }

  if (!ogDescription) {
    ogDescription = `Fast, secure link redirect to ${parsedUrl.hostname} powered by DynamicQR.`;
  }

  return NextResponse.json({
    success: true,
    ogTitle,
    ogDescription,
    ogImage,
    siteName,
    targetUrl: parsedUrl.toString(),
    favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsedUrl.hostname)}&sz=64`,
    metadata: {
      title: ogTitle,
      description: ogDescription,
      image: ogImage,
      siteName,
    },
  });
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    return await handleScrapeMeta(searchParams.get('url'));
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Failed to extract metadata' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { url?: string };
    return await handleScrapeMeta(body.url);
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Failed to extract metadata' },
      { status: 500 }
    );
  }
}
