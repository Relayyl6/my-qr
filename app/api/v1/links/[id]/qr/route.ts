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
  computeQrPrintSpec,
  evaluateStoredQrScannability,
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
} from '@/lib/qr/apiStyle';
import {
  renderServerQrEpsBuffer,
  renderServerQrPdfBuffer,
  renderServerQrPngBuffer,
  renderServerQrSvg,
} from '@/lib/qr/serverRenderer';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/links/[id]/qr
 * Renders styled QR code as SVG (`format=svg`, default), PNG (`format=png`),
 * PDF print sheet (`format=pdf`), EPS vector (`format=eps`), or JSON metadata + print_spec.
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
    if (!['svg', 'png', 'pdf', 'eps', 'json'].includes(format)) {
      return problemResponse({
        code: 'invalid_request',
        title: 'Invalid QR output format',
        status: 400,
        detail: `Unsupported format "${format.slice(0, 24)}". Use svg, png, pdf, eps, or json.`,
      });
    }
    const size = parseQrRenderSize(sp.get('size'), 1024);
    const payload = formatShortUrl({ code: link.shortCode }, { domain: APP_URL });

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
    if (parsedPrint.hasOverrides) {
      const checkedPrint = validatePrintOptionsForTier({
        print: parsedPrint.print,
        tier: auth.actor.tier,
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

    const checkedFormat = validateQrFormatForTier({
      format,
      tier: auth.actor.tier,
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

    const printSpec = computeQrPrintSpec({
      value: payload,
      style,
      sizePx: size,
      print: parsedPrint.print,
    });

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
          print_spec: printSpec,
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
      shortUrlLabel: payload,
      print: parsedPrint.print,
    });

    const canonicalQs = Array.from(sp.entries())
      .sort(([a, av], [b, bv]) => a.localeCompare(b) || av.localeCompare(bv))
      .map(([k, v]) => `${k}=${v}`)
      .join('&');
    const styleSig = JSON.stringify(link.qrStyle || null);
    const etagHash = crypto
      .createHash('sha1')
      .update(`${link.version}:${auth.actor.tier}:${link.label || ''}:${styleSig}:${format}:${canonicalQs}`)
      .digest('hex')
      .slice(0, 12);
    const etag = `"qr-${etagHash}"`;
    const ifNoneMatch = req.headers.get('if-none-match');
    if (
      ifNoneMatch &&
      (ifNoneMatch.trim() === '*' ||
        ifNoneMatch.split(',').some((t) => t.trim().replace(/^W\//i, '') === etag))
    ) {
      return new NextResponse(null, {
        status: 304,
        headers: { ETag: etag, 'Cache-Control': 'private, max-age=60' },
      });
    }
    const commonHeaders = {
      ETag: etag,
      'X-DQR-Payload': payload,
      'X-DQR-Scan-Check': scanCheck.grade,
      'X-DQR-Scan-Grade': scanCheck.grade,
      'X-DQR-Scan-Score': String(scanCheck.score),
      'X-DQR-Contrast-Ratio': String(scanCheck.contrastRatio),
      'X-DQR-DPI': String(printSpec.dpi),
      'X-DQR-Print-Width-MM': String(printSpec.physical_width_mm),
      'X-Content-Type-Options': 'nosniff',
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
);
