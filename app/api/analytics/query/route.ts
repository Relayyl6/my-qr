import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ENTITLEMENTS, type ActorTier } from '@/lib/entitlements';
import { runAnalyticsQuery } from '@/lib/analytics/query';

export const dynamic = 'force-dynamic';

/**
 * POST /api/analytics/query (Workstream T)
 * Reads pre-aggregated `DailyScanRollup` first (falling back to raw `Scan` only if no rollups exist yet).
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
    const clampedDays =
      maxDays === null ? Math.max(1, requestedDays) : Math.max(1, Math.min(requestedDays, maxDays));
    const since = new Date(Date.now() - clampedDays * 86_400_000);
    const sinceDateKey = since.toISOString().slice(0, 10);

    // 1. Try pre-aggregated DailyScanRollup first
    const rollups = user.activeWorkspaceId
      ? await prisma.dailyScanRollup
          .findMany({
            where: {
              workspaceId: user.activeWorkspaceId,
              lagosDate: { gte: sinceDateKey },
              ...(body.linkId ? { sourceId: body.linkId } : {}),
            },
            orderBy: { lagosDate: 'asc' },
            take: 2000,
          })
          .catch(() => [])
      : [];

    if (rollups.length > 0) {
      const dayMap = new Map<string, number>();
      const deviceMap: Record<string, number> = {};
      const countryMap = new Map<string, number>();
      let totalScans = 0;

      for (const r of rollups) {
        totalScans += r.totalScans;
        dayMap.set(r.lagosDate, (dayMap.get(r.lagosDate) || 0) + r.totalScans);

        const byDev = (r.byDevice || {}) as Record<string, number>;
        for (const [k, v] of Object.entries(byDev)) {
          deviceMap[k] = (deviceMap[k] || 0) + Number(v || 0);
        }

        const byCty = (r.byCountry || {}) as Record<string, number>;
        for (const [k, v] of Object.entries(byCty)) {
          countryMap.set(k, (countryMap.get(k) || 0) + Number(v || 0));
        }
      }

      const dailySeries = Array.from(dayMap.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([date, scans]) => ({ date, scans }));

      const byCountry = Array.from(countryMap.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([country, scans]) => ({ country, scans }));

      return NextResponse.json({
        source: 'daily_rollup',
        isLowSample: totalScans > 0 && totalScans < 5,
        rangeDays: clampedDays,
        maxAllowedDays: maxDays,
        csvMaxRows,
        totalScans,
        dailySeries,
        byDevice: deviceMap,
        byCountry,
      });
    }

    // 2. Fallback to raw Scan rows if rollups haven't been populated for this workspace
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
        source: 'daily_rollup',
        isLowSample: false,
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
      source: 'raw_scan',
      isLowSample: result.totalScans > 0 && result.totalScans < 5,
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
