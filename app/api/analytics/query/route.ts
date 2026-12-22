import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ENTITLEMENTS, type ActorTier } from '@/lib/entitlements';
import { runAnalyticsQuery } from '@/lib/analytics/query';

export const dynamic = 'force-dynamic';

/**
 * POST /api/analytics/query (Workstream T)
 * Single server endpoint backing both /analytics and per-item analytics modals.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = (await req.json().catch(() => ({}))) as {
      rangeDays?: number;
      linkId?: string;
    };

    const tier = ((user.tier || 'free').toLowerCase() as ActorTier);
    const maxDays = ENTITLEMENTS[tier]?.analytics_range_days ?? 30;
    const csvMaxRows = ENTITLEMENTS[tier]?.analytics_csv_export_rows ?? 100;
    const requestedDays = Number(body.rangeDays) || 30;
    const clampedDays = maxDays === null ? Math.max(1, requestedDays) : Math.max(1, Math.min(requestedDays, maxDays));
    const since = new Date(Date.now() - clampedDays * 86_400_000);

    const links = await prisma.qrLink.findMany({
      where: {
        userId: user.id,
        ...(body.linkId ? { id: body.linkId } : {}),
      },
      select: { id: true },
    });
    const linkIds = links.map((l) => l.id);

    if (linkIds.length === 0) {
      return NextResponse.json({
        rangeDays: clampedDays,
        maxAllowedDays: maxDays,
        csvMaxRows,
        totalScans: 0,
        dailySeries: [],
        byDevice: {},
        byCountry: [],
      });
    }

    const scans = await prisma.scan.findMany({
      where: {
        qrLinkId: { in: linkIds },
        scannedAt: { gte: since },
      },
      select: {
        qrLinkId: true,
        scannedAt: true,
        country: true,
        device: true,
        referrer: true,
      },
      take: 25_000,
    });

    const result = runAnalyticsQuery({
      rangeDays: clampedDays,
      linkId: body.linkId,
      events: scans.map((s) => ({
        linkId: s.qrLinkId,
        scannedAt: s.scannedAt.toISOString(),
        country: s.country,
        device: s.device,
        referrer: s.referrer,
      })),
    });

    return NextResponse.json({
      rangeDays: clampedDays,
      maxAllowedDays: maxDays,
      csvMaxRows,
      ...result,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to query analytics';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
