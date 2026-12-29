// app/api/v1/qr/render/route.ts — Zero-persistence QR Render & Commercial Print Studio API
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
import {
  computeQrPrintSpec,
  getAllowedQrFormatsForTier,
  parsePrintOptions,
  parseQrRenderSize,
  parseQrStyleInput,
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
 * POST /api/v1/qr/render
 * Renders a customized QR code immediately without creating a database link.
 * Supports formats: `svg`, `png`, `pdf`, `eps`, `data_url`, `json`.
 * Includes physical print metadata (`dpi`, `print_width_mm`, `paper_size`, `print_layout`,
 * `crop_marks`, `cut_lines`, `bleed_mm`) and returns `print_spec` readiness diagnostics.
 */
export const POST = withProblemHandler('v1/qr/render POST', async (req: NextRequest) => {
  let auth = await resolveV1Auth(req, 'links:read');
  if (!auth.ok && auth.status === 403) {
    auth = await resolveV1Auth(req, 'links:write');
  }
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const body = (await req.json().catch(() => null)) as {
    value?: string;
    data?: string;
    format?: 'svg' | 'png' | 'pdf' | 'eps' | 'data_url' | 'json';
    size?: number;
    preset?: string;
    qr_style?: unknown;
    auto_fix?: boolean;
    title?: string;
    caption?: string;
    short_url_label?: string;
    dpi?: number;
    print_width_mm?: number;
    paper_size?: string;
    print_layout?: string;
    crop_marks?: boolean;
    cut_lines?: boolean;
    bleed_mm?: number;
  } | null;

  const rawValue = typeof body?.value === 'string' ? body.value : typeof body?.data === 'string' ? body.data : '';
  const value = rawValue.trim();
  const byteLen = Buffer.byteLength(value, 'utf8');
  if (!value || byteLen > 1000) {
    return problemResponse({
      code: 'validation_error',
      title: 'Invalid QR payload value',
      status: 422,
      detail: 'Provide a non-empty value string (1–1000 UTF-8 bytes), such as an https:// URL, WIFI: payload, mailto:, tel:, or vCard text.',
      errors: [{ field: 'value', message: 'Must be between 1 and 1000 UTF-8 bytes.' }],
    });
  }

  const format = String(body?.format || 'json').toLowerCase();
  if (!['json', 'data_url', 'svg', 'png', 'pdf', 'eps'].includes(format)) {
    return problemResponse({
      code: 'invalid_request',
      title: 'Invalid QR output format',
      status: 400,
      detail: `Unsupported format "${format.slice(0, 24)}". Use one of: json, data_url, svg, png, pdf, eps.`,
      errors: [{ field: 'format', message: 'Must be json, data_url, svg, png, pdf, or eps.' }],
    });
  }

  const parsedPrint = parsePrintOptions(body);
  if (!parsedPrint.ok) {
    return problemResponse({
      code: 'invalid_request',
      title: 'Invalid print option',
      status: 400,
      detail: parsedPrint.detail,
      errors: [{ field: parsedPrint.field, message: parsedPrint.detail }],
    });
  }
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

  const parsedStyle = parseQrStyleInput(body?.qr_style, undefined, body?.preset);
  if (!parsedStyle.ok) {
    return problemResponse({
      code: parsedStyle.code,
      title: parsedStyle.title,
      status: 400,
      detail: parsedStyle.detail,
      errors: [{ field: parsedStyle.field, message: parsedStyle.detail }],
    });
  }

  const checkedStyle = validateQrStyleForTier({
    style: parsedStyle.style,
    tier: auth.actor.tier,
    autoFix: Boolean(body?.auto_fix),
  });
  if (!checkedStyle.ok) {
    return NextResponse.json(
      {
        type: 'https://my-qr-sandy.vercel.app/docs#errors',
        code: checkedStyle.code,
        title: checkedStyle.title,
        status: checkedStyle.status,
        detail: checkedStyle.detail,
        ...(checkedStyle.autoFix ? { auto_fix: checkedStyle.autoFix } : {}),
        request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
      },
      { status: checkedStyle.status, headers: { 'Content-Type': 'application/problem+json' } }
    );
  }

  const size = parseQrRenderSize(body?.size, 1024);
  let printSpec;
  try {
    printSpec = computeQrPrintSpec({
      value,
      style: checkedStyle.style,
      sizePx: size,
      print: parsedPrint.print,
    });
  } catch {
    return problemResponse({
      code: 'validation_error',
      title: 'QR payload exceeds capacity',
      status: 422,
      detail: 'The supplied payload is too large for QR encoding at the selected error correction level.',
    });
  }

  const renderOpts = toServerQrRenderOptions({
    value,
    style: checkedStyle.style,
    size,
    title: typeof body?.title === 'string' ? body.title.trim().slice(0, 80) : undefined,
    caption: typeof body?.caption === 'string' ? body.caption.trim().slice(0, 120) : undefined,
    shortUrlLabel: typeof body?.short_url_label === 'string' ? body.short_url_label.trim().slice(0, 60) : value,
    print: parsedPrint.print,
  });

  const scanHeaders = {
    'X-DQR-Scan-Score': String(checkedStyle.scanCheck.score),
    'X-DQR-Scan-Grade': checkedStyle.scanCheck.grade,
    'X-DQR-Contrast-Ratio': String(checkedStyle.scanCheck.contrastRatio),
    'X-DQR-DPI': String(printSpec.dpi),
    'X-DQR-Print-Width-MM': String(printSpec.physical_width_mm),
    'Cache-Control': 'no-store',
  };

  if (format === 'svg') {
    const svg = renderServerQrSvg(renderOpts);
    return new NextResponse(svg, {
      status: 200,
      headers: {
        ...scanHeaders,
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  if (format === 'eps') {
    const epsBuf = renderServerQrEpsBuffer(renderOpts);
    return new NextResponse(new Uint8Array(epsBuf), {
      status: 200,
      headers: {
        ...scanHeaders,
        'Content-Type': 'application/postscript',
        'Content-Disposition': 'inline; filename="qr-preview.eps"',
      },
    });
  }

  if (format === 'png') {
    const pngBuf = renderServerQrPngBuffer(renderOpts);
    return new NextResponse(new Uint8Array(pngBuf), {
      status: 200,
      headers: { ...scanHeaders, 'Content-Type': 'image/png' },
    });
  }

  if (format === 'pdf') {
    const pdfBuf = renderServerQrPdfBuffer(renderOpts);
    return new NextResponse(new Uint8Array(pdfBuf), {
      status: 200,
      headers: {
        ...scanHeaders,
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'inline; filename="qr-preview.pdf"',
      },
    });
  }

  const svg = renderServerQrSvg(renderOpts);
  const pngBuf = renderServerQrPngBuffer(renderOpts);
  const dataUrl = `data:image/png;base64,${pngBuf.toString('base64')}`;

  return NextResponse.json(
    {
      data: {
        format: format === 'data_url' ? 'data_url' : 'json',
        size,
        data_url: dataUrl,
        ...(format === 'data_url' ? {} : { svg }),
        qr_style: serializeQrStyle(checkedStyle.style),
        allowed_formats: getAllowedQrFormatsForTier(auth.actor.tier),
        print_spec: printSpec,
        auto_fix_applied: checkedStyle.autoFixApplied,
        ...(checkedStyle.autoFix ? { auto_fix: checkedStyle.autoFix } : {}),
        scan_check: {
          decodes: checkedStyle.scanCheck.grade !== 'risky',
          score: checkedStyle.scanCheck.score,
          grade: checkedStyle.scanCheck.grade,
          contrast_ratio: checkedStyle.scanCheck.contrastRatio,
          issues: checkedStyle.scanCheck.issues,
        },
      },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    },
    { headers: scanHeaders }
  );
});
