import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { evaluateWifiSovereignAccess, type WifiSpecLike } from '@/lib/wifi/sovereign';

export const dynamic = 'force-dynamic';

/**
 * GET /api/wifi/[slug]/status
 * Lightweight live rule-enforcement probe for open /w/[slug] tabs.
 * Never returns passwords or QR strings and never increments scan counters.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> | { slug: string } }
) {
  const { slug } = await Promise.resolve(params);
  const item = await prisma.microSaasItem.findUnique({
    where: { type_slug: { type: 'wifi', slug } },
    select: {
      id: true,
      userId: true,
      active: true,
      scansCount: true,
      spec: true,
    },
  });

  if (!item) {
    return NextResponse.json(
      {
        ok: false,
        allowed: false,
        code: 'wifi_deleted',
        message: 'This Wi-Fi access card no longer exists.',
        expiresAt: null,
      },
      { status: 404, headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  }

  const spec = (item.spec as WifiSpecLike) || {};
  const isSovereign = Boolean(spec.sovereignMode);
  const currentUser = await getCurrentUser().catch(() => null);
  const isOwner = Boolean(currentUser?.id && currentUser.id === item.userId);

  if (!isSovereign) {
    if (!item.active && !isOwner) {
      return NextResponse.json(
        {
          ok: false,
          allowed: false,
          code: 'wifi_inactive',
          message: 'This Wi-Fi access card is paused or unpublished by its owner.',
          expiresAt: spec.expiresAt || null,
        },
        { status: 403, headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }
    return NextResponse.json(
      {
        ok: true,
        allowed: true,
        sovereignMode: false,
        requiresAccessCode: false,
        expiresAt: spec.expiresAt || null,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  }

  const gate = evaluateWifiSovereignAccess({
    active: item.active || isOwner,
    scansCount: item.scansCount,
    spec,
    requireCodeMatch: false,
  });

  if (!gate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        allowed: false,
        code: gate.code,
        message: gate.message,
        expiresAt: spec.expiresAt || null,
      },
      { status: gate.status, headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      allowed: true,
      sovereignMode: true,
      requiresAccessCode: gate.requiresAccessCode,
      expiresAt: spec.expiresAt || null,
    },
    { status: 200, headers: { 'Cache-Control': 'no-store, max-age=0' } }
  );
}
