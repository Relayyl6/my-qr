// app/api/v1/qr/[file]/route.ts — Signed public QR image endpoint (PNG / SVG / PDF / EPS / JSON)
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { APP_URL } from '@/lib/config';
import { formatShortUrl } from '@/lib/short-url';
import { problemResponse } from '@/lib/api/v1/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
import { normalizeActorTier } from '@/lib/entitlements';
import { isPlatformAdminEmail } from '@/lib/auth';
import {
  buildQrImageUrls,
  computeQrPrintSpec,
  evaluateStoredQrScannability,
  getAllowedQrFormatsForTier,
  parsePrintOptionsFromQuery,
  parseQrRenderSize,
  parseQrStyleInput,
  parseQrStyleQueryOverrides,
  readStoredQrStyle,
  serializeQrStyle,
  toServerQrRenderOptions,
  validatePrintOptionsForTier,
  validateQrFormatForTier,
  validateQrStyleForTier,
  verifyQrImageToken,
} from '@/lib/qr/apiStyle';
import {
  renderServerQrEpsBuffer,
  renderServerQrPdfBuffer,
  renderServerQrPngBuffer,
  renderServerQrSvg,
} from '@/lib/qr/serverRenderer';

export const dynamic = 'force-dynamic';

// Lightweight per-IP sliding-window limiter to protect synchronous PNG/PDF rendering
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 60;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkPublicQrRateLimit(ip: string): boolean {
  const now = Date.now();
  if (rateBuckets.size > 5000) {
    rateBuckets.forEach((v, k) => {
      if (v.resetAt <= now) rateBuckets.delete(k);
    });
  }
  const bucket = rateBuckets.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (bucket.count >= RATE_LIMIT_MAX) return false;
  bucket.count += 1;
  return true;
}

function matchesIfNoneMatch(headerVal: string | null, currentEtag: string): boolean {
  if (!headerVal) return false;
  const trimmed = headerVal.trim();
  if (trimmed === '*') return true;
  const normalize = (t: string) => t.trim().replace(/^W\//i, '');
  const target = normalize(currentEtag);
  return trimmed.split(',').some((part) => normalize(part) === target);
}

function parseFileSegment(rawFile: string, formatParam: string | null): {
  ok: true;
  code: string;
  format: 'png' | 'svg' | 'pdf' | 'eps' | 'json';
} | { ok: false } {
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawFile).trim();
  } catch {
    return { ok: false };
  }
  const match = decoded.match(/^(.+)\.(png|svg|pdf|eps|json)$/i);
  if (match) {
    return {
      ok: true,
      code: match[1],
      format: match[2].toLowerCase() as 'png' | 'svg' | 'pdf' | 'eps' | 'json',
    };
  }
  const f = (formatParam || 'png').toLowerCase();
  if (!['png', 'svg', 'pdf', 'eps', 'json'].includes(f)) {
    return { ok: false };
  }
  return {
    ok: true,
    code: decoded,
    format: f as 'png' | 'svg' | 'pdf' | 'eps' | 'json',
  };
}

/**
 * GET /api/v1/qr/[code].png|.svg|.pdf|.eps|.json?sig=<token>
 * Directly embeddable QR image link (no Bearer header required) for published live links.
 * Disallows untrusted text spoofing (`frame_label`, `title`, `caption`) on public embeds,
 * enforces rate limiting, and evaluates `If-None-Match` after tier/style checks.
 */
export const GET = withProblemHandler<{ params: Promise<{ file: string }> }>(
  'v1/qr/[file] GET',
  async (req: NextRequest, { params }: { params: Promise<{ file: string }> }) => {
    const clientIp =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';
    if (!checkPublicQrRateLimit(clientIp)) {
      return problemResponse({
        code: 'rate_limited',
        title: 'Rate limit exceeded',
        status: 429,
        detail: 'Too many QR image requests. Please slow down and retry shortly.',
      });
    }

    const { file } = await params;
    const sp = req.nextUrl.searchParams;
    const parsedFile = parseFileSegment(file, sp.get('format'));
    if (!parsedFile.ok) {
      return problemResponse({
        code: 'invalid_request',
        title: 'Invalid QR image path',
        status: 400,
        detail: 'Use a valid URL-encoded short code ending in .png, .svg, .pdf, .eps, or .json.',
      });
    }
    const { code, format } = parsedFile;
    const sig = sp.get('sig');

    if (!code || !sig) {
      return problemResponse({
        code: 'unauthenticated',
        title: 'Invalid QR image URL',
        status: 401,
        detail: 'Use the signed image_url returned by POST /api/v1/links or GET /api/v1/links/{id}.',
      });
    }

    const link = await prisma.qrLink.findFirst({
      where: {
        slugFold: code.toLowerCase(),
        environment: 'live',
        isArchived: false,
        published: true,
      },
      include: {
        user: { select: { tier: true, email: true } },
      },
    });

    if (!link || !verifyQrImageToken(link.id, link.shortCode, sig)) {
      return problemResponse({
        code: 'not_found',
        title: 'QR image not found',
        status: 404,
        detail: 'This QR image URL is invalid, unpublished, or archived.',
      });
    }

    const ownerTier =
      link.user?.email && isPlatformAdminEmail(link.user.email)
        ? 'ultra'
        : normalizeActorTier(link.user?.tier || 'free');
    const parsedPrint = parsePrintOptionsFromQuery(sp);
    if (!parsedPrint.ok) {
      return problemResponse({
        code: 'invalid_request',
        title: 'Invalid print parameter',
        status: 400,
        detail: parsedPrint.detail,
        errors: [{ field: parsedPrint.field, message: parsedPrint.detail }],
      });
    }
    const checkedFormat = validateQrFormatForTier({
      format,
      tier: ownerTier,
      dpi: parsedPrint.print.dpi,
    });
    if (!checkedFormat.ok) {
      return problemResponse({
        code: checkedFormat.code,
        title: checkedFormat.title,
        status: checkedFormat.status,
        detail: checkedFormat.detail,
      });
    }
    if (parsedPrint.hasOverrides) {
      const checkedPrint = validatePrintOptionsForTier({
        print: parsedPrint.print,
        tier: ownerTier,
      });
      if (!checkedPrint.ok) {
        return problemResponse({
          code: checkedPrint.code,
          title: checkedPrint.title,
          status: checkedPrint.status,
          detail: checkedPrint.detail,
        });
      }
    }

    // Block arbitrary text injection/spoofing (`frame_label`, `title`, `caption`) on public embeds
    const sanitizedSp = new URLSearchParams(sp.toString());
    sanitizedSp.delete('frame_label');
    sanitizedSp.delete('title');
    sanitizedSp.delete('caption');

    const overrides = parseQrStyleQueryOverrides(sanitizedSp);
    let style = readStoredQrStyle(link.qrStyle);
    let scanCheck = evaluateStoredQrScannability(style);
    const autoFix = sp.get('auto_fix') === '1' || sp.get('auto_fix') === 'true';

    if (overrides) {
      const parsed = parseQrStyleInput(overrides, link.qrStyle);
      if (!parsed.ok) {
        return problemResponse({
          code: parsed.code,
          title: parsed.title,
          status: 400,
          detail: parsed.detail,
          errors: [{ field: parsed.field, message: parsed.detail }],
        });
      }
      const checked = validateQrStyleForTier({
        style: parsed.style,
        tier: ownerTier,
        autoFix,
      });
      if (!checked.ok) {
        return NextResponse.json(
          {
            type: 'https://my-qr-sandy.vercel.app/docs#errors',
            code: checked.code,
            title: checked.title,
            status: checked.status,
            detail: checked.detail,
            ...(checked.autoFix ? { auto_fix: checked.autoFix } : {}),
            request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
          },
          { status: checked.status, headers: { 'Content-Type': 'application/problem+json' } }
        );
      }
      style = checked.style;
      scanCheck = checked.scanCheck;
    }

    // Canonical ETag incorporates version, ownerTier, label, stored qrStyle hash, format, and sorted params
    const canonicalQuery = Array.from(sanitizedSp.entries())
      .sort(([a, av], [b, bv]) => a.localeCompare(b) || av.localeCompare(bv))
      .map(([k, v]) => `${k}=${v}`)
      .join('&');
    const styleSig = JSON.stringify(link.qrStyle || null);
    const etagHash = crypto
      .createHash('sha1')
      .update(`${link.version}:${ownerTier}:${link.label || ''}:${styleSig}:${format}:${canonicalQuery}`)
      .digest('hex')
      .slice(0, 14);
    const etag = `"qr-${etagHash}"`;

    if (matchesIfNoneMatch(req.headers.get('if-none-match'), etag)) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: etag,
          'Cache-Control': 'public, max-age=60, stale-while-revalidate=120',
        },
      });
    }

    const payload = formatShortUrl({ code: link.shortCode }, { domain: APP_URL });
    const size = parseQrRenderSize(sp.get('size'), 1024);
    const isDownload = sp.get('download') === '1' || sp.get('download') === 'true';
    const printSpec = computeQrPrintSpec({
      value: payload,
      style,
      sizePx: size,
      print: parsedPrint.print,
    });

    const commonHeaders = {
      ETag: etag,
      'X-DQR-Payload': payload,
      'X-DQR-Scan-Score': String(scanCheck.score),
      'X-DQR-Scan-Grade': scanCheck.grade,
      'X-DQR-Scan-Check': scanCheck.grade,
      'X-DQR-Contrast-Ratio': String(scanCheck.contrastRatio),
      'X-DQR-DPI': String(printSpec.dpi),
      'X-DQR-Print-Width-MM': String(printSpec.physical_width_mm),
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=60, stale-while-revalidate=120',
    };

    if (format === 'json') {
      const urls = buildQrImageUrls({
        origin: APP_URL,
        linkId: link.id,
        shortCode: link.shortCode,
        version: link.version,
      });
      const safePublicStyle = serializeQrStyle(style);
      // Redact inline logo data URIs from public unauthenticated metadata responses
      if (safePublicStyle.logo_url?.startsWith('data:')) {
        safePublicStyle.logo_url = null;
      }
      return NextResponse.json(
        {
          data: {
            payload,
            image_url: urls.image_url,
            svg_url: urls.svg_url,
            png_url: urls.png_url,
            pdf_url: urls.pdf_url,
            eps_url: urls.eps_url,
            qr_style: safePublicStyle,
            allowed_formats: getAllowedQrFormatsForTier(ownerTier),
            scan_check: {
              decodes: scanCheck.grade !== 'risky',
              score: scanCheck.score,
              grade: scanCheck.grade,
              contrast_ratio: scanCheck.contrastRatio,
              issues: scanCheck.issues,
            },
            print_spec: printSpec,
          },
        },
        { status: 200, headers: commonHeaders }
      );
    }

    const renderOpts = toServerQrRenderOptions({
      value: payload,
      style,
      size,
      title: link.label || link.shortCode,
      shortUrlLabel: payload,
      print: parsedPrint.print,
    });

    if (format === 'svg') {
      const svg = renderServerQrSvg(renderOpts);
      return new NextResponse(svg, {
        status: 200,
        headers: {
          ...commonHeaders,
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Referrer-Policy': 'no-referrer',
          ...(isDownload ? { 'Content-Disposition': `attachment; filename="qr-${link.shortCode}.svg"` } : {}),
        },
      });
    }

    if (format === 'eps') {
      const epsBuf = renderServerQrEpsBuffer(renderOpts);
      return new NextResponse(new Uint8Array(epsBuf), {
        status: 200,
        headers: {
          ...commonHeaders,
          'Content-Type': 'application/postscript',
          'Content-Disposition': `${isDownload ? 'attachment' : 'inline'}; filename="qr-${link.shortCode}.eps"`,
        },
      });
    }

    if (format === 'pdf') {
      const pdfBuf = renderServerQrPdfBuffer(renderOpts);
      return new NextResponse(new Uint8Array(pdfBuf), {
        status: 200,
        headers: {
          ...commonHeaders,
          'Content-Type': 'application/pdf',
          'Content-Disposition': `${isDownload ? 'attachment' : 'inline'}; filename="qr-${link.shortCode}.pdf"`,
        },
      });
    }

    const pngBuf = renderServerQrPngBuffer(renderOpts);
    return new NextResponse(new Uint8Array(pngBuf), {
      status: 200,
      headers: {
        ...commonHeaders,
        'Content-Type': 'image/png',
        ...(isDownload ? { 'Content-Disposition': `attachment; filename="qr-${link.shortCode}.png"` } : {}),
      },
    });
  }
);
