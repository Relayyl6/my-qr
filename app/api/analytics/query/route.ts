import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, getSessionUserId } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ENTITLEMENTS, normalizeActorTier } from '@/lib/entitlements';
import { ensureActiveWorkspace } from '@/lib/rbac/workspace';
import { runAnalyticsQuery } from '@/lib/analytics/query';

export const dynamic = 'force-dynamic';

/**
 * POST /api/analytics/query
 * Reads pre-aggregated `DailyScanRollup` first and merges any newer raw `Scan` rows
 * (or falls back to raw `Scan` rows when rollups are empty), while returning lifetime
 * QR + Micro-SaaS engagement totals.
 */
export async function POST(req: NextRequest) {
  try {
    const sessionUserId = await getSessionUserId();
    if (!sessionUserId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Temporarily unable to load your workspace session. Please retry.' },
        { status: 503 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      rangeDays?: number;
      linkId?: string;
    };

    const tier = normalizeActorTier(user.tier);
    const maxDays = ENTITLEMENTS[tier]?.analytics_range_days ?? 30;
    const csvMaxRows = ENTITLEMENTS[tier]?.analytics_csv_export_rows ?? 100;
    const requestedDays = Math.max(1, Math.min(3650, Math.floor(Number(body.rangeDays) || 30)));
    const clampedDays =
      maxDays === null ? requestedDays : Math.max(1, Math.min(requestedDays, maxDays));
    const since = new Date(Date.now() - clampedDays * 86_400_000);
    const sinceDateKey = since.toISOString().slice(0, 10);
    const linkId = typeof body.linkId === 'string' && body.linkId.trim() ? body.linkId.trim() : undefined;

    const workspaceId =
      user.activeWorkspaceId ||
      (await ensureActiveWorkspace(user.id).catch(() => null))?.workspaceId ||
      null;

    // Fetch lifetime totals across both QR links and Micro-SaaS assets
    const [links, msItems] = await Promise.all([
      prisma.qrLink.findMany({
        where: { userId: user.id, ...(linkId ? { id: linkId } : {}) },
        select: { id: true, scanCount: true, lastScannedAt: true },
      }),
      linkId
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
    const rollups = workspaceId
      ? await prisma.dailyScanRollup
          .findMany({
            where: {
              workspaceId,
              lagosDate: { gte: sinceDateKey },
              ...(linkId ? { sourceId: linkId } : {}),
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
      let latestRollupDate = '';

      for (const r of rollups) {
        if (r.lagosDate > latestRollupDate) latestRollupDate = r.lagosDate;
        totalScans += r.totalScans;
        dayMap.set(r.lagosDate, (dayMap.get(r.lagosDate) || 0) + r.totalScans);

        const byDev = (r.byDevice || {}) as Record<string, number>;
        for (const [k, v] of Object.entries(byDev)) {
          const key = k.trim().toLowerCase() || 'unknown';
          deviceMap[key] = (deviceMap[key] || 0) + Number(v || 0);
        }

        const byCty = (r.byCountry || {}) as Record<string, number>;
        for (const [k, v] of Object.entries(byCty)) {
          const code = k.trim().toUpperCase();
          if (!code || code === 'UNKNOWN') continue;
          countryMap.set(code, (countryMap.get(code) || 0) + Number(v || 0));
        }
      }

      // Merge any newer raw scans recorded strictly after the latest rolled-up day
      if (linkIds.length > 0 && latestRollupDate) {
        const afterRollup = new Date(`${latestRollupDate}T23:59:59.999Z`);
        if (afterRollup.getTime() < Date.now()) {
          const recentScans = await prisma.scan
            .findMany({
              where: {
                qrLinkId: { in: linkIds },
                scannedAt: { gt: afterRollup },
                OR: [{ ruleFiredId: null }, { NOT: { ruleFiredId: { startsWith: 'click:' } } }],
              },
              select: { scannedAt: true, country: true, device: true },
              orderBy: { scannedAt: 'desc' },
              take: 5000,
            })
            .catch(() => []);

          for (const s of recentScans) {
            const dayKey = s.scannedAt.toISOString().slice(0, 10);
            totalScans += 1;
            dayMap.set(dayKey, (dayMap.get(dayKey) || 0) + 1);
            const dev = (s.device || 'unknown').trim().toLowerCase() || 'unknown';
            deviceMap[dev] = (deviceMap[dev] || 0) + 1;
            const code = (s.country || '').trim().toUpperCase();
            if (code && code !== 'UNKNOWN') {
              countryMap.set(code, (countryMap.get(code) || 0) + 1);
            }
          }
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
          requestedDays,
          clamped: clampedDays < requestedDays,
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
        requestedDays,
        clamped: clampedDays < requestedDays,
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
        OR: [{ ruleFiredId: null }, { NOT: { ruleFiredId: { startsWith: 'click:' } } }],
      },
      select: {
        qrLinkId: true,
        scannedAt: true,
        country: true,
        device: true,
        referrer: true,
      },
      orderBy: { scannedAt: 'desc' },
      take: 25_000,
    });

    const result = runAnalyticsQuery({
      rangeDays: clampedDays,
      linkId,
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
      requestedDays,
      clamped: clampedDays < requestedDays,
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
    console.error('[analytics/query]', err);
    return NextResponse.json({ error: 'Unable to query analytics right now. Please retry.' }, { status: 500 });
  }
}
