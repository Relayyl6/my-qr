import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { formatShortUrl } from '@/lib/short-url';
import { APP_URL } from '@/lib/config';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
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
} from '@/lib/qr/apiStyle';
import {
  renderServerQrPdfBuffer,
  renderServerQrPngBuffer,
  renderServerQrSvg,
} from '@/lib/qr/serverRenderer';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/links/[id]/qr
 * Renders styled QR code as SVG (`format=svg`, default), PNG (`format=png`),
 * PDF (`format=pdf`), or JSON metadata + signed embed URLs (`format=json`).
 * Supports on-the-fly query overrides: fg, bg, eye_frame_color, eye_ball_color,
 * gradient, dot_shape, eye_frame, eye_ball, ecc, margin, size.
 */
export const GET = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/links/[id]/qr GET',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const auth = await resolveV1Auth(req, 'links:read');
    if (!auth.ok) {
      return problemResponse({
        code: auth.code,
        title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
        status: auth.status,
        detail: auth.detail,
      });
    }

    const { id } = await params;
    const link = await prisma.qrLink.findFirst({
      where: {
        id,
        userId: auth.actor.workspaceOwnerId,
        environment: auth.actor.environment,
        isArchived: false,
      },
    });
    if (!link) {
      return problemResponse({
        code: 'not_found',
        title: 'Link not found',
        status: 404,
        detail: `Link "${id}" not found in ${auth.actor.environment}.`,
      });
    }

    const sp = req.nextUrl.searchParams;
    const format = (sp.get('format') || 'svg').toLowerCase();
    const size = parseQrRenderSize(sp.get('size'), 1024);
    const payload = formatShortUrl({ code: link.shortCode }, { domain: APP_URL });

    let style = readStoredQrStyle(link.qrStyle);
    let scanCheck = evaluateStoredQrScannability(style);

    const overrides = parseQrStyleQueryOverrides(sp);
    const autoFix = sp.get('auto_fix') === '1' || sp.get('auto_fix') === 'true';
    const isDownload = sp.get('download') === '1' || sp.get('download') === 'true';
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
        tier: auth.actor.tier,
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

    if (format === 'json') {
      const urls = buildQrImageUrls({
        origin: APP_URL,
        linkId: link.id,
        shortCode: link.shortCode,
        version: link.version,
      });
      return NextResponse.json({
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
        request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
      });
    }

    const renderOpts = toServerQrRenderOptions({
      value: payload,
      style,
      size,
      title: sp.get('title')?.trim().slice(0, 80) || link.label || link.shortCode,
      caption: sp.get('caption')?.trim().slice(0, 120) || undefined,
    });

    const commonHeaders = {
      ETag: `"${link.version}"`,
      'X-DQR-Payload': payload,
      'X-DQR-Scan-Check': scanCheck.grade,
      'X-DQR-Scan-Score': String(scanCheck.score),
      'X-DQR-Contrast-Ratio': String(scanCheck.contrastRatio),
      'Cache-Control': 'private, max-age=60',
    };

    if (format === 'png') {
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
);
