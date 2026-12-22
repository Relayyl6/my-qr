import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { evaluateQrScannability } from '@/lib/qr/scannability';

export const dynamic = 'force-dynamic';

/**
 * PUT /api/v1/links/[id]/qr-style
 * Validates scannability (contrast, quiet zone, logo coverage) and persists QR styling.
 */
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await resolveV1Auth(req, 'links:write');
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
    where: { id, userId: auth.actor.userId, environment: auth.actor.environment, isArchived: false },
  });
  if (!link) {
    return problemResponse({ code: 'not_found', title: 'Link not found', status: 404, detail: `Link "${id}" not found.` });
  }

  const body = (await req.json().catch(() => null)) as {
    fg?: string;
    bg?: string;
    dot_shape?: string;
    eye_frame?: string;
    eye_ball?: string;
    ecc?: 'L' | 'M' | 'Q' | 'H';
    margin_modules?: number;
    logo_size_pct?: number;
  } | null;

  if (!body) {
    return problemResponse({ code: 'invalid_request', title: 'Invalid request body', status: 400, detail: 'Expected JSON body.' });
  }

  const fgHex = body.fg || '#11140F';
  const bgHex = body.bg || '#FFFFFF';
  const quietZoneModules = typeof body.margin_modules === 'number' ? body.margin_modules : 4;
  const logoCoveragePct = typeof body.logo_size_pct === 'number' ? body.logo_size_pct : 0;
  const ecc = logoCoveragePct > 0 ? 'H' : body.ecc || 'M';

  const scanCheck = evaluateQrScannability({
    fgHex,
    bgHex,
    quietZoneModules,
    logoCoveragePct,
    errorCorrection: ecc,
  });

  if (scanCheck.score < 65) {
    return problemResponse({
      code: 'qr_not_scannable',
      title: 'QR style failed scannability check',
      status: 422,
      detail: scanCheck.issues.join(' ') || 'Insufficient contrast, quiet zone, or excessive logo coverage.',
    });
  }

  const qrStyle = {
    fgColor: fgHex,
    bgColor: bgHex,
    dotShape: body.dot_shape || 'square',
    eyeFrame: body.eye_frame || 'square',
    eyeBall: body.eye_ball || 'square',
    ecc,
    marginModules: quietZoneModules,
    logoSizePct: logoCoveragePct,
  };

  const updated = await prisma.qrLink.update({
    where: { id: link.id },
    data: { qrStyle: qrStyle as any, version: { increment: 1 } },
  });

  return NextResponse.json({
    data: {
      id: updated.id,
      qr_style: qrStyle,
      scan_check: scanCheck,
      version: updated.version,
    },
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
}
