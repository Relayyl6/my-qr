import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { ENTITLEMENTS } from '@/lib/entitlements';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/analytics/timeseries?days=30 (Appendix E6)
 */
export const GET = withProblemHandler('v1/analytics/timeseries GET', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'analytics:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const maxDays = ENTITLEMENTS[auth.actor.tier]?.analytics_range_days;
  const rawDays = Number(req.nextUrl.searchParams.get('days') || 30);
  const safeReqDays = Number.isFinite(rawDays) ? Math.floor(rawDays) : 30;
  const days =
    maxDays === 0
      ? 0
      : maxDays === null || maxDays === undefined
      ? Math.max(1, Math.min(safeReqDays, 3650))
      : Math.max(1, Math.min(safeReqDays, maxDays));
  const sinceDate = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

  // Enforce strict sandbox isolation & anonymous 0-day analytics cap
  const rollups =
    days > 0 && auth.actor.environment === 'live'
      ? await prisma.dailyScanRollup.findMany({
          where: {
            workspaceId: auth.actor.workspaceId,
            lagosDate: { gte: sinceDate },
          },
          orderBy: { lagosDate: 'asc' },
          take: 1000,
        })
      : [];

  const byDate = new Map<string, { scans: number; unique_visitors: number }>();
  for (const r of rollups) {
    const cur = byDate.get(r.lagosDate) || { scans: 0, unique_visitors: 0 };
    cur.scans += r.totalScans;
    cur.unique_visitors += r.uniqueVisitors;
    byDate.set(r.lagosDate, cur);
  }

  return NextResponse.json({
    data: Array.from(byDate.entries()).map(([date, stats]) => ({ date, ...stats })),
    range_days: days,
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
