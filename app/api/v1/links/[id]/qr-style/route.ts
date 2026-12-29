import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { APP_URL } from '@/lib/config';
import { formatShortUrl } from '@/lib/short-url';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
import {
  buildQrImageUrls,
  parseQrStyleInput,
  serializeQrStyle,
  validateQrStyleForTier,
} from '@/lib/qr/apiStyle';

export const dynamic = 'force-dynamic';

/**
 * PUT /api/v1/links/[id]/qr-style
 * Validates entitlements & scannability (colors, gradients, eye colors, shapes, quiet zone, logo)
 * and persists QR styling, returning updated signed embeddable image URLs.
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

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return problemResponse({ code: 'invalid_request', title: 'Invalid request body', status: 400, detail: 'Expected JSON body.' });
    }

    const parsed = parseQrStyleInput(body, link.qrStyle, typeof body.preset === 'string' ? body.preset : undefined);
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
      autoFix: Boolean(body.auto_fix),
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

    const updated = await prisma.qrLink.update({
      where: { id: link.id },
      data: { qrStyle: checked.style as any, version: { increment: 1 } },
    });

    const payload = formatShortUrl({ code: updated.shortCode }, { domain: APP_URL });
    const urls = buildQrImageUrls({
      origin: APP_URL,
      linkId: updated.id,
      shortCode: updated.shortCode,
      version: updated.version,
    });

    return NextResponse.json({
      data: {
        id: updated.id,
        auto_fix_applied: checked.autoFixApplied,
        ...(checked.autoFix ? { auto_fix: checked.autoFix } : {}),
        qr: {
          payload,
          ...urls,
          style: serializeQrStyle(checked.style),
          scan_check: {
            decodes: checked.scanCheck.grade !== 'risky',
            score: checked.scanCheck.score,
            grade: checked.scanCheck.grade,
            contrast_ratio: checked.scanCheck.contrastRatio,
            issues: checked.scanCheck.issues,
          },
        },
        qr_style: checked.style,
        scan_check: checked.scanCheck,
        version: updated.version,
      },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    });
  }
);
