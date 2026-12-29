import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import {
  buildAppleWifiMobileConfig,
  evaluateWifiSovereignAccess,
  type WifiSpecLike,
} from '@/lib/wifi/sovereign';

export const dynamic = 'force-dynamic';

/**
 * GET /api/wifi/[slug]/profile?code=...
 * Serves a dynamic Apple Configuration Profile (.mobileconfig) for one-tap Wi-Fi join.
 * Re-validates sovereign revocation, expiry, scan cap, password presence, and access code.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> | { slug: string } }
) {
  const { slug } = await Promise.resolve(params);
  const item = await prisma.microSaasItem.findUnique({
    where: { type_slug: { type: 'wifi', slug } },
  });

  if (!item) {
    return NextResponse.json(
      { code: 'wifi_deleted', error: 'This Wi-Fi access card no longer exists.' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const spec = ((item.spec as WifiSpecLike) || {});
  const code = req.nextUrl.searchParams.get('code')?.trim() || '';
  const currentUser = await getCurrentUser().catch(() => null);
  const isOwner = Boolean(currentUser?.id && currentUser.id === item.userId);

  const gate = evaluateWifiSovereignAccess({
    active: item.active || isOwner,
    scansCount: item.scansCount,
    spec,
    accessCode: code,
    requireCodeMatch: !isOwner,
  });

  if (!gate.allowed) {
    return NextResponse.json(
      { code: gate.code, error: gate.message },
      { status: gate.status, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const ssid = String(spec.ssid || item.title || 'Guest Wi-Fi');
  const xml = buildAppleWifiMobileConfig({
    id: item.id,
    slug: item.slug,
    ssid,
    password: String(spec.password || ''),
    authType: String(spec.authType || 'WPA'),
    isHidden: Boolean(spec.isHidden),
    displayName: item.title || ssid,
  });

  const safeFile = item.slug.replace(/[^a-zA-Z0-9-_]/g, '_') || 'wifi';
  return new NextResponse(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/x-apple-aspen-config; charset=utf-8',
      'Content-Disposition': `attachment; filename="${safeFile}.mobileconfig"`,
      'Cache-Control': 'no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
