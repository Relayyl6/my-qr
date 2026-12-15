import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getAppUrl } from '@/lib/config';
import { evaluatePublishRequirements, type GatedFeatureKey } from '@/lib/plans';
import {
  renderServerQrPdfBuffer,
  renderServerQrPngBuffer,
  renderServerQrSvg,
} from '@/lib/qr/serverRenderer';

export const dynamic = 'force-dynamic';

/**
 * Protected server-side QR download endpoint (PNG, SVG, PDF).
 * Never returns real QR matrix / destination unless the user is authenticated,
 * the underlying entity is published (active), and the user's plan covers all features used.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Sign in required to download QR exports.', requiresAuth: true },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const format: 'png' | 'svg' | 'pdf' =
      body.format === 'svg' ? 'svg' : body.format === 'pdf' ? 'pdf' : 'png';
    const linkId = typeof body.linkId === 'string' ? body.linkId : undefined;
    const microSaasId = typeof body.microSaasId === 'string' ? body.microSaasId : undefined;
    const customDomain = typeof body.customDomain === 'string' ? body.customDomain : undefined;

    const adminEmail = (process.env.ADMIN_EMAIL || 'oseghaleleonard39@gmail.com').toLowerCase();
    const isAdmin = user.email.toLowerCase() === adminEmail;
    const origin = getAppUrl(req);

    const usedFeatures: GatedFeatureKey[] = Array.isArray(body.featuresUsed)
      ? body.featuresUsed
      : [];

    if (format === 'svg' && !usedFeatures.includes('svg_export')) {
      usedFeatures.push('svg_export');
    }
    if (format === 'pdf' && !usedFeatures.includes('pdf_print_export')) {
      usedFeatures.push('pdf_print_export');
    }
    if (body.isWhiteLabel && !usedFeatures.includes('white_label')) {
      usedFeatures.push('white_label');
    }
    if (body.isQrArt && !usedFeatures.includes('ai_qr_art')) {
      usedFeatures.push('ai_qr_art');
    }

    let targetValue = '';
    let safeName = String(body.filename || 'qr-code')
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '-')
      .slice(0, 60);

    if (linkId) {
      const link = await prisma.qrLink.findUnique({
        where: { id: linkId },
        include: { customDomain: true, routingRules: true, landingPage: true },
      });
      if (!link || (link.userId !== user.id && !isAdmin)) {
        return NextResponse.json({ error: 'QR link not found or access denied' }, { status: 404 });
      }
      if (!link.published || link.isArchived) {
        return NextResponse.json(
          {
            error: 'This QR code is currently a draft. Publish it first to download the live code.',
            unpublished: true,
          },
          { status: 403 }
        );
      }

      if (link.customDomainId) usedFeatures.push('custom_domain');
      if (link.routingRules.length > 0) usedFeatures.push('conditional_routing');
      if (link.routingRules.length > 3) usedFeatures.push('plus_routing_rules');
      if (link.routingRules.length > 10) usedFeatures.push('ultra_routing_rules');
      if (
        link.routingRules.some((r) =>
          Array.isArray(r.conditions) &&
          (r.conditions as any[]).some(
            (c) => c?.type === 'country' || c?.type === 'referrer' || c?.type === 'language'
          )
        )
      ) {
        usedFeatures.push('geo_referrer_routing');
      }
      if (link.type === 'landing-page') usedFeatures.push('landing_page');

      const host = link.customDomain?.domain
        ? `https://${link.customDomain.domain}`
        : origin;
      targetValue = `${host}/id/${link.shortCode}`;
      safeName = (link.label || link.shortCode).toLowerCase().replace(/[^a-z0-9-_]/g, '-');
    } else if (microSaasId) {
      const item = await prisma.microSaasItem.findUnique({
        where: { id: microSaasId },
      });
      if (!item || (item.userId !== user.id && !isAdmin)) {
        return NextResponse.json({ error: 'Item not found or access denied' }, { status: 404 });
      }
      if (!item.active) {
        return NextResponse.json(
          {
            error: 'This item is currently saved as a draft. Publish it first to download the live QR code.',
            unpublished: true,
          },
          { status: 403 }
        );
      }
      if (item.type === 'menu') usedFeatures.push('business_profile_menu');

      const spec = (item.spec as any) || {};
      if (item.type === 'wifi') {
        targetValue =
          spec.wifiQrString ||
          `WIFI:T:${spec.authType || 'WPA'};S:${spec.ssid || item.title};P:${spec.password || ''};H:${
            spec.isHidden ? 'true' : 'false'
          };;`;
      } else if (item.type === 'shortener') {
        targetValue = `${origin}/s/${item.slug}`;
      } else if (item.type === 'vcard') {
        targetValue = `${origin}/c/${item.slug}`;
      } else if (item.type === 'menu') {
        targetValue = `${origin}/m/${item.slug}`;
      } else {
        targetValue = `${origin}/s/${item.slug}`;
      }
      safeName = item.slug;
    } else if (typeof body.value === 'string' && body.value.trim()) {
      // Static or custom-url export only allowed if custom domain flag & features are verified
      if (customDomain) usedFeatures.push('custom_domain');
      targetValue = body.value.trim();
    } else {
      return NextResponse.json({ error: 'Missing QR target reference' }, { status: 400 });
    }

    const evaluation = evaluatePublishRequirements({
      userTier: user.tier,
      isAdmin,
      features: usedFeatures,
    });

    if (!evaluation.allowed) {
      return NextResponse.json(
        {
          error: `${evaluation.upgradeButtonLabel} required for this export.`,
          requiredPlan: evaluation.lowestCoveringPlan,
          upgradePlan: evaluation.lowestCoveringPlan,
          upgradeLabel: evaluation.upgradeButtonLabel,
          blockers: evaluation.blockers,
        },
        { status: 403 }
      );
    }

    const renderOpts = {
      value: targetValue,
      size: typeof body.size === 'number' ? body.size : 1024,
      margin: typeof body.margin === 'number' ? body.margin : 2,
      errorCorrectionLevel: (body.level || 'H') as 'L' | 'M' | 'Q' | 'H',
      fgColor: typeof body.fgColor === 'string' ? body.fgColor : '#11140F',
      eyeFrameColor: typeof body.eyeFrameColor === 'string' ? body.eyeFrameColor : undefined,
      eyeBallColor: typeof body.eyeBallColor === 'string' ? body.eyeBallColor : undefined,
      gradientColors: Array.isArray(body.gradientColors) ? body.gradientColors : null,
      bgColor: typeof body.bgColor === 'string' ? body.bgColor : '#FFFFFF',
      shape: body.shape && typeof body.shape === 'object' ? body.shape : undefined,
      title: typeof body.title === 'string' ? body.title : safeName,
      description: `Generated by DynamicQR`,
      isPreviewProtected: false,
    };

    if (format === 'svg') {
      const svg = renderServerQrSvg(renderOpts);
      return new NextResponse(svg, {
        status: 200,
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Content-Disposition': `attachment; filename="qr-${safeName}.svg"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    if (format === 'pdf') {
      const pdfBuf = renderServerQrPdfBuffer(renderOpts);
      return new NextResponse(new Uint8Array(pdfBuf), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="qr-${safeName}.pdf"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    const pngBuf = renderServerQrPngBuffer(renderOpts);
    return new NextResponse(new Uint8Array(pngBuf), {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Content-Disposition': `attachment; filename="qr-${safeName}.png"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to render QR export' },
      { status: 500 }
    );
  }
}
