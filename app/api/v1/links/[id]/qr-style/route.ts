import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { evaluateQrScannability } from '@/lib/qr/scannability';
import { checkEntitlement } from '@/lib/entitlements';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const ALLOWED_SHAPES = new Set(['square', 'rounded', 'dots', 'diamond', 'classy']);
const ALLOWED_ECC = new Set(['L', 'M', 'Q', 'H']);

export const dynamic = 'force-dynamic';

/**
 * PUT /api/v1/links/[id]/qr-style
 * Validates scannability (contrast, quiet zone, logo coverage) and persists QR styling.
 */
export const PUT = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/links/[id]/qr-style PUT',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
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
    where: { id, userId: auth.actor.workspaceOwnerId, environment: auth.actor.environment, isArchived: false },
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

  const fgHex = typeof body.fg === 'string' && HEX_COLOR_RE.test(body.fg.trim()) ? body.fg.trim() : '#11140F';
  const bgHex = typeof body.bg === 'string' && HEX_COLOR_RE.test(body.bg.trim()) ? body.bg.trim() : '#FFFFFF';
  const isCustomColor = fgHex.toLowerCase() !== '#11140f' || bgHex.toLowerCase() !== '#ffffff';
  if (isCustomColor && !checkEntitlement({ tier: auth.actor.tier }, 'qr_custom_color', 1).allowed) {
    return problemResponse({
      code: 'entitlement_required',
      title: 'Custom QR colors require Pro or higher',
      status: 403,
      detail: 'Upgrade to Pro, Plus, or Ultra to customize QR foreground/background colors.',
    });
  }
  const dotShape = typeof body.dot_shape === 'string' && ALLOWED_SHAPES.has(body.dot_shape) ? body.dot_shape : 'square';
  const eyeFrame = typeof body.eye_frame === 'string' && ALLOWED_SHAPES.has(body.eye_frame) ? body.eye_frame : 'square';
  const eyeBall = typeof body.eye_ball === 'string' && ALLOWED_SHAPES.has(body.eye_ball) ? body.eye_ball : 'square';
  const quietZoneModules =
    typeof body.margin_modules === 'number' && Number.isFinite(body.margin_modules)
      ? Math.max(0, Math.min(12, Math.floor(body.margin_modules)))
      : 4;
  const logoCoveragePct =
    typeof body.logo_size_pct === 'number' && Number.isFinite(body.logo_size_pct)
      ? Math.max(0, Math.min(40, Math.floor(body.logo_size_pct)))
      : 0;
  if (
    (dotShape !== 'square' || eyeFrame !== 'square' || eyeBall !== 'square' || logoCoveragePct > 0) &&
    !checkEntitlement({ tier: auth.actor.tier }, 'qr_logo_shapes_frames', 1).allowed
  ) {
    return problemResponse({
      code: 'entitlement_required',
      title: 'Custom QR shapes and logos require an upgraded plan',
      status: 403,
      detail: 'Upgrade your plan to use custom QR shapes, frames, eye balls, or logos.',
    });
  }
  const ecc: 'L' | 'M' | 'Q' | 'H' = logoCoveragePct > 0 ? 'H' : body.ecc && ALLOWED_ECC.has(body.ecc) ? body.ecc : 'M';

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
    dotShape,
    eyeFrame,
    eyeBall,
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
});
