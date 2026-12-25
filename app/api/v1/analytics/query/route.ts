import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { ENTITLEMENTS } from '@/lib/entitlements';
import { runAnalyticsQuery } from '@/lib/analytics/query';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/analytics/query
 * Authenticated REST v1 endpoint (Bearer API key / OAuth / workspace session)
 * querying workspace scan rollups with live raw-scan merge/fallback.
 */
export const POST = withProblemHandler('v1/analytics/query POST', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'analytics:read');
  if (!auth.ok) {
    return problemResponse({
      status: auth.status,
      code: auth.code,
      title: auth.status === 401 ? 'Authentication Required' : 'Forbidden',
      detail: auth.detail,
    });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      rangeDays?: number;
      range_days?: number;
      linkId?: string;
      link_id?: string;
    };

    const maxDays = ENTITLEMENTS[auth.actor.tier]?.analytics_range_days ?? 30;
    const entCsvRows = ENTITLEMENTS[auth.actor.tier]?.analytics_csv_export_rows;
    const csvMaxRows = entCsvRows === undefined ? 100 : entCsvRows;
    const requestedDays = Math.max(
      1,
      Math.min(3650, Math.floor(Number(body.rangeDays ?? body.range_days) || 30))
    );
    const clampedDays =
      maxDays === null ? requestedDays : Math.max(1, Math.min(requestedDays, maxDays));
    const since = new Date(Date.now() - clampedDays * 86_400_000);
    const sinceDateKey = since.toISOString().slice(0, 10);
    const linkId = String(body.linkId ?? body.link_id ?? '').trim() || undefined;

    const links = await prisma.qrLink.findMany({
      where: {
        userId: auth.actor.workspaceOwnerId,
        environment: auth.actor.environment,
        ...(linkId ? { id: linkId } : {}),
      },
      select: { id: true, scanCount: true, lastScannedAt: true },
    });

    const linkIds = links.map((l) => l.id);
    const lifetimeLinkScans = links.reduce((sum, l) => sum + (l.scanCount || 0), 0);
    const latestFromLinks = links
      .map((l) => l.lastScannedAt?.getTime() || 0)
      .reduce((max, t) => (t > max ? t : max), 0);

    const rollups =
      auth.actor.environment === 'live'
        ? await prisma.dailyScanRollup
            .findMany({
              where: {
                workspaceId: auth.actor.workspaceId,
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

      for (const r of rollups) {
        totalScans += r.totalScans;
        dayMap.set(r.lagosDate, (dayMap.get(r.lagosDate) || 0) + r.totalScans);
        const byDev = (r.byDevice || {}) as Record<string, number>;
        for (const [k, v] of Object.entries(byDev)) {
          deviceMap[k.toLowerCase()] = (deviceMap[k.toLowerCase()] || 0) + Number(v || 0);
        }
        const byCty = (r.byCountry || {}) as Record<string, number>;
        for (const [k, v] of Object.entries(byCty)) {
          const code = k.trim().toUpperCase();
          if (!code || code === 'UNKNOWN') continue;
          countryMap.set(code, (countryMap.get(code) || 0) + Number(v || 0));
        }
      }

      if (totalScans > 0) {
        return NextResponse.json({
          source: 'daily_rollup',
          environment: auth.actor.environment,
          rangeDays: clampedDays,
          maxAllowedDays: maxDays,
          csvMaxRows,
          totalScans,
          lifetimeLinkScans,
          latestScanAt: latestFromLinks > 0 ? new Date(latestFromLinks).toISOString() : null,
          dailySeries: Array.from(dayMap.entries())
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([date, scans]) => ({ date, scans })),
          byDevice: deviceMap,
          byCountry: Array.from(countryMap.entries())
            .sort((a, b) => b[1] - a[1])
            .map(([country, scans]) => ({ country, scans })),
        });
      }
    }

    if (linkIds.length === 0) {
      return NextResponse.json({
        source: 'raw_scan',
        environment: auth.actor.environment,
        rangeDays: clampedDays,
        maxAllowedDays: maxDays,
        csvMaxRows,
        totalScans: 0,
        lifetimeLinkScans,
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
      select: { qrLinkId: true, scannedAt: true, country: true, device: true, referrer: true },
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
      environment: auth.actor.environment,
      rangeDays: clampedDays,
      maxAllowedDays: maxDays,
      csvMaxRows,
      lifetimeLinkScans,
      latestScanAt: latestFromLinks > 0 ? new Date(latestFromLinks).toISOString() : null,
      ...result,
    });
  } catch (err) {
    console.error('[v1/analytics/query]', err);
    return problemResponse({
      status: 500,
      code: 'internal_error',
      title: 'Analytics Query Failed',
      detail: 'Unable to query workspace analytics right now.',
    });
  }
});
