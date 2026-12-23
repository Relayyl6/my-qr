import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { ENTITLEMENTS } from '@/lib/entitlements';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/analytics/summary?days=30 (Appendix E6)
 */
export const GET = withProblemHandler('v1/analytics/summary GET', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'analytics:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const maxDays = ENTITLEMENTS[auth.actor.tier]?.analytics_range_days ?? 30;
  const rawDays = Number(req.nextUrl.searchParams.get('days') || '30');
  const requestedDays = Number.isFinite(rawDays) ? Math.min(365, Math.max(1, Math.floor(rawDays))) : 30;
  const days = maxDays === null ? requestedDays : Math.min(requestedDays, maxDays);
  const sinceDate = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

  const [links, rollups] = await Promise.all([
    prisma.qrLink.findMany({
      where: { userId: auth.actor.workspaceOwnerId, environment: auth.actor.environment, isArchived: false },
      select: { id: true, scanCount: true },
      take: 2000,
    }),
    auth.actor.environment === 'live'
      ? prisma.dailyScanRollup.findMany({
          where: { workspaceId: auth.actor.workspaceId, lagosDate: { gte: sinceDate } },
          select: { totalScans: true, uniqueVisitors: true, leadsCaptured: true, ordersSubmitted: true },
          take: 2000,
        })
      : Promise.resolve([]),
  ]);

  const periodScans = rollups.reduce((s, r) => s + r.totalScans, 0);
  const periodUniques = rollups.reduce((s, r) => s + r.uniqueVisitors, 0);
  const periodLeads = rollups.reduce((s, r) => s + r.leadsCaptured, 0);
  const periodOrders = rollups.reduce((s, r) => s + r.ordersSubmitted, 0);
  const lifetimeScans = links.reduce((s, l) => s + l.scanCount, 0);

  return NextResponse.json({
    data: {
      days,
      active_links: links.length,
      period_scans: periodScans,
      period_uniques: periodUniques,
      period_leads: periodLeads,
      period_orders: periodOrders,
      lifetime_scans: lifetimeScans,
    },
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
