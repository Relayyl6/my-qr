import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getAppUrl } from '@/lib/config';
import { evaluatePublishRequirements, type GatedFeatureKey } from '@/lib/plans';
import { renderServerQrSvg } from '@/lib/qr/serverRenderer';

export const dynamic = 'force-dynamic';

/**
 * Server-rendered QR Preview SVG.
 * Whenever an item is unpublished OR uses features above the signed-in user's plan
 * (or the visitor is logged out), the real destination/data is replaced with `/preview-required`
 * and a clear "PREVIEW" watermark is drawn across the QR matrix.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser().catch(() => null);
    const body = await req.json().catch(() => ({}));
    const origin = getAppUrl(req);
    const placeholderUrl = `${origin}/preview-required`;

    const adminEmail = (process.env.ADMIN_EMAIL || 'oseghaleleonard39@gmail.com').toLowerCase();
    const isAdmin = Boolean(user && user.email.toLowerCase() === adminEmail);

    const usedFeatures: GatedFeatureKey[] = Array.isArray(body.featuresUsed)
      ? body.featuresUsed
      : [];

    let isPublished = false;
    let realTarget = '';

    if (user && typeof body.linkId === 'string') {
      const link = await prisma.qrLink.findUnique({
        where: { id: body.linkId },
        include: { customDomain: true, routingRules: true },
      });
      if (link && (link.userId === user.id || isAdmin)) {
        isPublished = Boolean(link.published && !link.isArchived);
        if (link.customDomainId) usedFeatures.push('custom_domain');
        if (link.routingRules.length > 0) usedFeatures.push('conditional_routing');
        const host = link.customDomain?.domain ? `https://${link.customDomain.domain}` : origin;
        realTarget = `${host}/id/${link.shortCode}`;
      }
    } else if (user && typeof body.microSaasId === 'string') {
      const item = await prisma.microSaasItem.findUnique({
        where: { id: body.microSaasId },
      });
      if (item && (item.userId === user.id || isAdmin)) {
        isPublished = Boolean(item.active);
        if (item.type === 'menu') usedFeatures.push('business_profile_menu');
        const spec = (item.spec as any) || {};
        if (item.type === 'wifi') {
          realTarget =
            spec.wifiQrString ||
            `WIFI:T:${spec.authType || 'WPA'};S:${spec.ssid || item.title};P:${spec.password || ''};H:${
              spec.isHidden ? 'true' : 'false'
            };;`;
        } else if (item.type === 'shortener') {
          realTarget = `${origin}/s/${item.slug}`;
        } else if (item.type === 'vcard') {
          realTarget = `${origin}/c/${item.slug}`;
        } else if (item.type === 'menu') {
          realTarget = `${origin}/m/${item.slug}`;
        }
      }
    }

    const evaluation = user
      ? evaluatePublishRequirements({
          userTier: user.tier,
          isAdmin,
          features: usedFeatures,
        })
      : { allowed: false };

    const isProtectedPreview = !user || !isPublished || !evaluation.allowed || !realTarget;
    const svg = renderServerQrSvg({
      value: isProtectedPreview ? placeholderUrl : realTarget,
      size: typeof body.size === 'number' ? body.size : 320,
      margin: typeof body.margin === 'number' ? body.margin : 2,
      errorCorrectionLevel: (body.level || 'H') as 'L' | 'M' | 'Q' | 'H',
      fgColor: typeof body.fgColor === 'string' ? body.fgColor : '#11140F',
      eyeFrameColor: typeof body.eyeFrameColor === 'string' ? body.eyeFrameColor : undefined,
      eyeBallColor: typeof body.eyeBallColor === 'string' ? body.eyeBallColor : undefined,
      gradientColors: Array.isArray(body.gradientColors) ? body.gradientColors : null,
      bgColor: typeof body.bgColor === 'string' ? body.bgColor : '#FFFFFF',
      shape: body.shape && typeof body.shape === 'object' ? body.shape : undefined,
      isPreviewProtected: isProtectedPreview,
    });

    return NextResponse.json(
      {
        svg,
        isProtectedPreview,
        requiredPlan: !evaluation.allowed && 'lowestCoveringPlan' in evaluation
          ? evaluation.lowestCoveringPlan
          : undefined,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Preview error' }, { status: 500 });
  }
}
