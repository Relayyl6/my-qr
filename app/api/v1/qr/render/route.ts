// app/api/v1/qr/render/route.ts — Zero-persistence QR Render & Preview Studio API
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
import {
  parseQrRenderSize,
  parseQrStyleInput,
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
 * POST /api/v1/qr/render
 * Renders a customized QR code immediately without creating a database link.
 * Supports formats: `svg`, `png`, `pdf`, `data_url`, `json`.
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
    format?: 'svg' | 'png' | 'pdf' | 'data_url' | 'json';
    size?: number;
    preset?: string;
    qr_style?: unknown;
    auto_fix?: boolean;
    title?: string;
    caption?: string;
  } | null;

  const rawValue = typeof body?.value === 'string' ? body.value : typeof body?.data === 'string' ? body.data : '';
  const value = rawValue.trim();
  if (!value || value.length > 1000) {
    return problemResponse({
      code: 'validation_error',
      title: 'Invalid QR payload value',
      status: 422,
      detail: 'Provide a non-empty value string (1–1000 characters), such as an https:// URL, WIFI: payload, mailto:, tel:, or vCard text.',
      errors: [{ field: 'value', message: 'Must be between 1 and 1000 characters.' }],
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

  const format = String(body?.format || 'json').toLowerCase();
  const size = parseQrRenderSize(body?.size, 1024);
  const renderOpts = toServerQrRenderOptions({
    value,
    style: checkedStyle.style,
    size,
    title: typeof body?.title === 'string' ? body.title.trim().slice(0, 80) : undefined,
    caption: typeof body?.caption === 'string' ? body.caption.trim().slice(0, 120) : undefined,
  });

  const scanHeaders = {
    'X-DQR-Scan-Score': String(checkedStyle.scanCheck.score),
    'X-DQR-Scan-Grade': checkedStyle.scanCheck.grade,
    'X-DQR-Contrast-Ratio': String(checkedStyle.scanCheck.contrastRatio),
    'Cache-Control': 'no-store',
  };

  if (format === 'svg') {
    const svg = renderServerQrSvg(renderOpts);
    return new NextResponse(svg, {
      status: 200,
      headers: { ...scanHeaders, 'Content-Type': 'image/svg+xml; charset=utf-8' },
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
