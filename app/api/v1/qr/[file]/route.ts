// app/api/v1/qr/[file]/route.ts — Signed public QR image endpoint (PNG / SVG / PDF) for direct embeds
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { APP_URL } from '@/lib/config';
import { formatShortUrl } from '@/lib/short-url';
import { problemResponse } from '@/lib/api/v1/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
import { normalizeActorTier } from '@/lib/entitlements';
import {
  parseQrRenderSize,
  parseQrStyleInput,
  parseQrStyleQueryOverrides,
  readStoredQrStyle,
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
  format: 'png' | 'svg' | 'pdf';
} {
  const decoded = decodeURIComponent(rawFile).trim();
  const match = decoded.match(/^(.+)\.(png|svg|pdf)$/i);
  if (match) {
    return {
      code: match[1],
      format: match[2].toLowerCase() as 'png' | 'svg' | 'pdf',
    };
  }
  const f = (formatParam || 'png').toLowerCase();
  return {
    code: decoded,
    format: f === 'svg' ? 'svg' : f === 'pdf' ? 'pdf' : 'png',
  };
}

/**
 * GET /api/v1/qr/[code].png|.svg|.pdf?sig=<token>
 * Directly embeddable QR image link (no Bearer header required) for published live links.
 * Supports on-the-fly color/shape/size query overrides checked against the owner's plan.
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

    let style = readStoredQrStyle(link.qrStyle);
    const overrides = parseQrStyleQueryOverrides(sp);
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
      });
      if (!checked.ok) {
        return problemResponse({
          code: checked.code,
          title: checked.title,
          status: checked.status,
          detail: checked.detail,
        });
      }
      style = checked.style;
    }

    const payload = formatShortUrl({ code: link.shortCode }, { domain: APP_URL });
    const size = parseQrRenderSize(sp.get('size'), 1024);
    const renderOpts = toServerQrRenderOptions({
      value: payload,
      style,
      size,
      title: link.label || link.shortCode,
    });

    const commonHeaders = {
      ETag: `"${link.version}"`,
      'X-DQR-Payload': payload,
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=600',
    };

    if (format === 'svg') {
      const svg = renderServerQrSvg(renderOpts);
      return new NextResponse(svg, {
        status: 200,
        headers: {
          ...commonHeaders,
          'Content-Type': 'image/svg+xml; charset=utf-8',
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
          'Content-Disposition': `inline; filename="qr-${link.shortCode}.pdf"`,
        },
      });
    }

    const pngBuf = renderServerQrPngBuffer(renderOpts);
    return new NextResponse(new Uint8Array(pngBuf), {
      status: 200,
      headers: {
        ...commonHeaders,
        'Content-Type': 'image/png',
      },
    });
  }
);
