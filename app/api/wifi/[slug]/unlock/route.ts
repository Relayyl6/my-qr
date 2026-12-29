import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import {
  buildWifiQrPayload,
  evaluateWifiSovereignAccess,
  type WifiSpecLike,
} from '@/lib/wifi/sovereign';

export const dynamic = 'force-dynamic';

/**
 * POST /api/wifi/[slug]/unlock
 * Sovereign credential reveal endpoint for /w/[slug].
 * Always re-verifies active state, revocation, expiry, scan cap, password presence,
 * and optional guest access code against live DB state (Cache-Control: no-store).
 */
export async function POST(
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

  const body = (await req.json().catch(() => ({}))) as { accessCode?: string };
  const accessCode = typeof body?.accessCode === 'string' ? body.accessCode.trim() : '';

  const spec = ((item.spec as WifiSpecLike) || {});
  const currentUser = await getCurrentUser().catch(() => null);
  const isOwner = Boolean(currentUser?.id && currentUser.id === item.userId);

  const gate = evaluateWifiSovereignAccess({
    active: item.active || isOwner,
    scansCount: item.scansCount,
    spec,
    accessCode,
    requireCodeMatch: !isOwner,
  });

  if (!gate.allowed) {
    return NextResponse.json(
      { code: gate.code, error: gate.message },
      { status: gate.status, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const ssid = String(spec.ssid || item.title || 'Guest Wi-Fi');
  const rawAuth = String(spec.authType || 'WPA').trim();
  const authType =
    rawAuth.toLowerCase() === 'nopass'
      ? 'nopass'
      : rawAuth.toUpperCase() === 'WEP'
      ? 'WEP'
      : 'WPA';
  const password = authType === 'nopass' ? '' : String(spec.password || '');
  const wifiQrString = buildWifiQrPayload({
    authType,
    ssid,
    password,
    isHidden: Boolean(spec.isHidden),
  });

  const profileQuery = accessCode ? `?code=${encodeURIComponent(accessCode)}` : '';

  return NextResponse.json(
    {
      ok: true,
      ssid,
      authType,
      password,
      isHidden: Boolean(spec.isHidden),
      wifiQrString,
      profileUrl: `/api/wifi/${encodeURIComponent(slug)}/profile${profileQuery}`,
      expiresAt: spec.expiresAt || null,
    },
    { status: 200, headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}
