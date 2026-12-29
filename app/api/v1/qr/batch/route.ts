// app/api/v1/qr/batch/route.ts — Batch QR image URL & SVG generator for up to 25 workspace links
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { APP_URL } from '@/lib/config';
import { formatShortUrl } from '@/lib/short-url';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
import { checkEntitlement } from '@/lib/entitlements';
import {
  buildQrImageUrls,
  evaluateStoredQrScannability,
  getAllowedQrFormatsForTier,
  parseQrRenderSize,
  parseQrStyleInput,
  readStoredQrStyle,
  serializeQrStyle,
  toServerQrRenderOptions,
  validateQrFormatForTier,
  validateQrStyleForTier,
} from '@/lib/qr/apiStyle';
import { renderServerQrSvg } from '@/lib/qr/serverRenderer';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/qr/batch
 * Generates signed PNG/SVG/PDF embed URLs (and optional inline SVGs) for up to 25 links in one call.
 */
export const POST = withProblemHandler('v1/qr/batch POST', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'links:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const body = (await req.json().catch(() => null)) as {
    link_ids?: string[];
    preset?: string;
    qr_style?: unknown;
    auto_fix?: boolean;
    include_svg?: boolean;
    size?: number;
  } | null;

  const rawIds = Array.isArray(body?.link_ids)
    ? Array.from(new Set(body.link_ids.filter((id): id is string => typeof id === 'string' && id.trim().length > 0).map((s) => s.trim())))
    : [];

  if (rawIds.length === 0 || rawIds.length > 25) {
    return problemResponse({
      code: 'validation_error',
      title: 'Invalid link_ids',
      status: 422,
      detail: 'Provide between 1 and 25 unique link IDs in link_ids.',
      errors: [{ field: 'link_ids', message: 'Expected an array of 1–25 link IDs.' }],
    });
  }

  const hasSharedOverride = Boolean(body?.preset || body?.qr_style !== undefined);
  if (hasSharedOverride && !checkEntitlement({ tier: auth.actor.tier }, 'qr_export_bulk_styled', 1).allowed) {
    return problemResponse({
      code: 'entitlement_required',
      title: 'Bulk styled QR generation requires Ultra',
      status: 403,
      detail: 'Applying shared custom styles or presets across batch QR exports requires the Ultra plan (entitlement: qr_export_bulk_styled).',
    });
  }
  if (body?.include_svg) {
    const checkedSvg = validateQrFormatForTier({ format: 'svg', tier: auth.actor.tier });
    if (!checkedSvg.ok) {
      return problemResponse({
        code: checkedSvg.code,
        title: checkedSvg.title,
        status: checkedSvg.status,
        detail: checkedSvg.detail,
      });
    }
  }
  let overrideStyle = null;
  if (hasSharedOverride) {
    const parsedOverride = parseQrStyleInput(body?.qr_style, undefined, body?.preset);
    if (!parsedOverride.ok) {
      return problemResponse({
        code: parsedOverride.code,
        title: parsedOverride.title,
        status: 400,
        detail: parsedOverride.detail,
        errors: [{ field: parsedOverride.field, message: parsedOverride.detail }],
      });
    }
    const checkedOverride = validateQrStyleForTier({
      style: parsedOverride.style,
      tier: auth.actor.tier,
      autoFix: Boolean(body?.auto_fix),
    });
    if (!checkedOverride.ok) {
      return NextResponse.json(
        {
          type: 'https://my-qr-sandy.vercel.app/docs#errors',
          code: checkedOverride.code,
          title: checkedOverride.title,
          status: checkedOverride.status,
          detail: checkedOverride.detail,
          ...(checkedOverride.autoFix ? { auto_fix: checkedOverride.autoFix } : {}),
          request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
        },
        { status: checkedOverride.status, headers: { 'Content-Type': 'application/problem+json' } }
      );
    }
    overrideStyle = checkedOverride.style;
  }

  const links = await prisma.qrLink.findMany({
    where: {
      id: { in: rawIds },
      userId: auth.actor.workspaceOwnerId,
      environment: auth.actor.environment,
      isArchived: false,
    },
  });
  const linkMap = new Map(links.map((l) => [l.id, l]));
  const size = parseQrRenderSize(body?.size, 1024);
  const MAX_INLINE_SVG_TOTAL_BYTES = 3_200_000;
  let inlineSvgBytes = 0;

  const items = rawIds.map((linkId) => {
    const link = linkMap.get(linkId);
    if (!link) {
      return { link_id: linkId, ok: false, error: 'not_found' };
    }
    const style = overrideStyle || readStoredQrStyle(link.qrStyle);
    const scanCheck = evaluateStoredQrScannability(style);
    const payload = formatShortUrl({ code: link.shortCode }, { domain: APP_URL });
    const urls = buildQrImageUrls({
      origin: APP_URL,
      linkId: link.id,
      shortCode: link.shortCode,
      version: link.version,
    });
    let svg: string | undefined;
    if (body?.include_svg) {
      const rendered = renderServerQrSvg(
        toServerQrRenderOptions({
          value: payload,
          style,
          size,
          title: link.label || link.shortCode,
        })
      );
      const byteLen = Buffer.byteLength(rendered, 'utf8');
      if (inlineSvgBytes + byteLen <= MAX_INLINE_SVG_TOTAL_BYTES) {
        svg = rendered;
        inlineSvgBytes += byteLen;
      }
    }

    return {
      link_id: link.id,
      ok: true,
      code: link.shortCode,
      title: link.label,
      published: link.published,
      qr: {
        payload,
        ...urls,
        style: serializeQrStyle(style),
        scan_check: {
          decodes: scanCheck.grade !== 'risky',
          score: scanCheck.score,
          grade: scanCheck.grade,
          contrast_ratio: scanCheck.contrastRatio,
          issues: scanCheck.issues,
        },
        ...(svg ? { svg } : {}),
      },
    };
  });

  return NextResponse.json({
    data: {
      tier: auth.actor.tier,
      allowed_formats: getAllowedQrFormatsForTier(auth.actor.tier),
      total_requested: rawIds.length,
      total_found: items.filter((i) => i.ok).length,
      items,
    },
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
