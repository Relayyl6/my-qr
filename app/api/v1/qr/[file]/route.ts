// app/api/v1/qr/[file]/route.ts — Signed public QR image endpoint (PNG / SVG / PDF / JSON) for direct embeds
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { APP_URL } from '@/lib/config';
import { formatShortUrl } from '@/lib/short-url';
import { problemResponse } from '@/lib/api/v1/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
import { normalizeActorTier } from '@/lib/entitlements';
import {
  buildQrImageUrls,
  evaluateStoredQrScannability,
  parseQrRenderSize,
  parseQrStyleInput,
  parseQrStyleQueryOverrides,
  readStoredQrStyle,
  serializeQrStyle,
  toServerQrRenderOptions,
  validateQrStyleForTier,
  verifyQrImageToken,
} from '@/lib/qr/apiStyle';
import {
  renderServerQrPdfBuffer,
  renderServerQrPngBuffer,
  renderServerQrSvg,
} from '@/lib/qr/serverRenderer';

export const dynamic = 'force-dynamic';

function parseFileSegment(rawFile: string, formatParam: string | null): {
  code: string;
  format: 'png' | 'svg' | 'pdf' | 'json';
} {
  const decoded = decodeURIComponent(rawFile).trim();
  const match = decoded.match(/^(.+)\.(png|svg|pdf|json)$/i);
  if (match) {
    return {
      code: match[1],
      format: match[2].toLowerCase() as 'png' | 'svg' | 'pdf' | 'json',
    };
  }
  const f = (formatParam || 'png').toLowerCase();
  return {
    code: decoded,
    format: f === 'svg' ? 'svg' : f === 'pdf' ? 'pdf' : f === 'json' ? 'json' : 'png',
  };
}

/**
 * GET /api/v1/qr/[code].png|.svg|.pdf|.json?sig=<token>
 * Directly embeddable QR image link (no Bearer header required) for published live links.
 * Supports on-the-fly preset/color/gradient/shape/frame/size overrides, ?download=1,
 * ?auto_fix=1, and ETag/If-None-Match 304 caching.
 */
export const GET = withProblemHandler<{ params: Promise<{ file: string }> }>(
  'v1/qr/[file] GET',
  async (req: NextRequest, { params }: { params: Promise<{ file: string }> }) => {
    const { file } = await params;
    const sp = req.nextUrl.searchParams;
    const { code, format } = parseFileSegment(file, sp.get('format'));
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
        user: { select: { tier: true } },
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

    const overrides = parseQrStyleQueryOverrides(sp);
    const etagHash = crypto
      .createHash('sha1')
      .update(`${link.version}:${format}:${sp.toString()}`)
      .digest('hex')
      .slice(0, 12);
    const etag = `"qr-${etagHash}"`;

    if (req.headers.get('if-none-match') === etag) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: etag,
          'Cache-Control': 'public, max-age=300, stale-while-revalidate=600',
        },
      });
    }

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
        tier: normalizeActorTier(link.user?.tier || 'free'),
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

    const payload = formatShortUrl({ code: link.shortCode }, { domain: APP_URL });
    const size = parseQrRenderSize(sp.get('size'), 1024);
    const isDownload = sp.get('download') === '1' || sp.get('download') === 'true';

    const commonHeaders = {
      ETag: etag,
      'X-DQR-Payload': payload,
      'X-DQR-Scan-Score': String(scanCheck.score),
      'X-DQR-Scan-Grade': scanCheck.grade,
      'X-DQR-Contrast-Ratio': String(scanCheck.contrastRatio),
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=600',
    };

    if (format === 'json') {
      const urls = buildQrImageUrls({
        origin: APP_URL,
        linkId: link.id,
        shortCode: link.shortCode,
        version: link.version,
      });
      return NextResponse.json(
        {
          data: {
            link_id: link.id,
            payload,
            ...urls,
            qr_style: serializeQrStyle(style),
            scan_check: {
              decodes: scanCheck.grade !== 'risky',
              score: scanCheck.score,
              grade: scanCheck.grade,
              contrast_ratio: scanCheck.contrastRatio,
              issues: scanCheck.issues,
            },
          },
        },
        { status: 200, headers: commonHeaders }
      );
    }

    const renderOpts = toServerQrRenderOptions({
      value: payload,
      style,
      size,
      title: sp.get('title')?.trim().slice(0, 80) || link.label || link.shortCode,
      caption: sp.get('caption')?.trim().slice(0, 120) || undefined,
    });

    if (format === 'svg') {
      const svg = renderServerQrSvg(renderOpts);
      return new NextResponse(svg, {
        status: 200,
        headers: {
          ...commonHeaders,
          'Content-Type': 'image/svg+xml; charset=utf-8',
          ...(isDownload ? { 'Content-Disposition': `attachment; filename="qr-${link.shortCode}.svg"` } : {}),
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
