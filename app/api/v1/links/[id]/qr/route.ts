import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { formatShortUrl } from '@/lib/short-url';
import { evaluateQrScannability } from '@/lib/qr/scannability';
import { APP_URL } from '@/lib/config';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/links/[id]/qr (Appendix E2)
 * Renders live QR code as SVG (`format=svg`, default) or JSON metadata (`format=json`).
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

  const format = (req.nextUrl.searchParams.get('format') || 'svg').toLowerCase();
  const payload = formatShortUrl({ code: link.shortCode }, { domain: APP_URL });
  const style = (link.qrStyle as {
    fgColor?: string;
    bgColor?: string;
    ecc?: 'L' | 'M' | 'Q' | 'H';
    marginModules?: number;
    logoSizePct?: number;
  } | null) || {};
  const fgHex = style.fgColor || '#11140F';
  const bgHex = style.bgColor || '#FFFFFF';
  const ecc: 'L' | 'M' | 'Q' | 'H' =
    style.ecc === 'L' || style.ecc === 'M' || style.ecc === 'Q' || style.ecc === 'H'
      ? style.ecc
      : 'M';
  const marginModules =
    typeof style.marginModules === 'number' && Number.isFinite(style.marginModules)
      ? Math.max(0, Math.min(12, Math.floor(style.marginModules)))
      : 4;
  const logoCoveragePct =
    typeof style.logoSizePct === 'number' && Number.isFinite(style.logoSizePct)
      ? Math.max(0, Math.min(40, Math.floor(style.logoSizePct)))
      : 0;

  const scanCheck = evaluateQrScannability({
    fgHex,
    bgHex,
    quietZoneModules: marginModules,
    logoCoveragePct,
    errorCorrection: ecc,
  });

  if (format === 'json') {
    return NextResponse.json({
      data: {
        link_id: link.id,
        payload,
        qr_style: {
          fg: fgHex,
          bg: bgHex,
          ecc,
          margin_modules: marginModules,
          logo_size_pct: logoCoveragePct,
        },
        scan_check: {
          decodes: scanCheck.grade !== 'risky',
          score: scanCheck.score,
          contrast_ratio: scanCheck.contrastRatio,
        },
      },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    });
  }

  const svg = await QRCode.toString(payload, {
    type: 'svg',
    errorCorrectionLevel: ecc,
    margin: marginModules,
    color: { dark: fgHex, light: bgHex },
  });

  return new NextResponse(svg, {
    status: 200,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      ETag: `"${link.version}"`,
      'X-DQR-Payload': payload,
      'X-DQR-Scan-Check': scanCheck.grade,
      'Cache-Control': 'private, max-age=60',
    },
  });
});
