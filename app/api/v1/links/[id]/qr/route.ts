import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { formatShortUrl } from '@/lib/short-url';
import { evaluateQrScannability } from '@/lib/qr/scannability';
import { APP_URL } from '@/lib/config';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/links/[id]/qr (Appendix E2)
 * Renders live QR code as SVG (`format=svg`, default) or JSON metadata (`format=json`).
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
      userId: auth.actor.userId,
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
  const style = (link.qrStyle as { fgColor?: string; bgColor?: string } | null) || {};
  const fgHex = style.fgColor || '#11140F';
  const bgHex = style.bgColor || '#FFFFFF';

  const scanCheck = evaluateQrScannability({
    fgHex,
    bgHex,
    quietZoneModules: 4,
    logoCoveragePct: 0,
    errorCorrection: 'M',
  });

  if (format === 'json') {
    return NextResponse.json({
      data: {
        link_id: link.id,
        payload,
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
    errorCorrectionLevel: 'M',
    margin: 4,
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
}
