import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, getSessionUserId } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ENTITLEMENTS, type ActorTier } from '@/lib/entitlements';
import { runAnalyticsQuery } from '@/lib/analytics/query';

export const dynamic = 'force-dynamic';

/**
 * POST /api/analytics/query
 * Reads pre-aggregated `DailyScanRollup` first (falling back to raw `Scan` rows if needed),
 * and always returns lifetime QR + Micro-SaaS engagement totals so narrow date ranges
 * never misrepresent active accounts as empty.
 */
export async function POST(req: NextRequest) {
  try {
    const sessionUserId = await getSessionUserId();
    if (!sessionUserId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await getCurrentUser();
    if (!user) {
      // Cookie verified cleanly, so DB lookup hit a transient issue — return 503 rather than fake 401
      return NextResponse.json(
        { error: 'Temporarily unable to load your workspace session. Please retry.' },
        { status: 503 }
      );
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

    // Fetch lifetime totals across both QR links and Micro-SaaS assets
    const [links, msItems] = await Promise.all([
      prisma.qrLink.findMany({
        where: { userId: user.id, ...(body.linkId ? { id: body.linkId } : {}) },
        select: { id: true, scanCount: true, lastScannedAt: true },
      }),
      body.linkId
        ? Promise.resolve([])
        : prisma.microSaasItem.findMany({
            where: { userId: user.id },
            select: { type: true, scansCount: true },
          }),
    ]);

    const linkIds = links.map((l) => l.id);
    const lifetimeLinkScans = links.reduce((sum, l) => sum + (l.scanCount || 0), 0);
    const microSaasScans = msItems.reduce((sum, m) => sum + (m.scansCount || 0), 0);
    const totalLifetimeEngagements = lifetimeLinkScans + microSaasScans;

    const latestFromLinks = links
      .map((l) => l.lastScannedAt?.getTime() || 0)
      .reduce((max, t) => (t > max ? t : max), 0);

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

      if (totalScans > 0) {
        const dailySeries = Array.from(dayMap.entries())
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([date, scans]) => ({ date, scans }));

        const byCountry = Array.from(countryMap.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([country, scans]) => ({ country, scans }));

        return NextResponse.json({
          source: 'daily_rollup',
          isLowSample: totalScans < 5,
          rangeDays: clampedDays,
          maxAllowedDays: maxDays,
          csvMaxRows,
          totalScans,
          lifetimeLinkScans,
          microSaasScans,
          totalLifetimeEngagements,
          latestScanAt: latestFromLinks > 0 ? new Date(latestFromLinks).toISOString() : null,
          dailySeries,
          byDevice: deviceMap,
          byCountry,
        });
      }
    }

    // 2. Fallback to raw Scan rows if rollups are missing or empty for this range
    if (linkIds.length === 0) {
      return NextResponse.json({
        source: 'raw_scan',
        isLowSample: false,
        rangeDays: clampedDays,
        maxAllowedDays: maxDays,
        csvMaxRows,
        totalScans: 0,
        lifetimeLinkScans,
        microSaasScans,
        totalLifetimeEngagements,
        latestScanAt: null,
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
      lifetimeLinkScans,
      microSaasScans,
      totalLifetimeEngagements,
      latestScanAt: latestFromLinks > 0 ? new Date(latestFromLinks).toISOString() : null,
      ...result,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to query analytics';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
