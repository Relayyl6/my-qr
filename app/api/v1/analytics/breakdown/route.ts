import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { ENTITLEMENTS } from '@/lib/entitlements';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/analytics/breakdown?dimension=device|country|referrer|hour|rule&days=30 (Appendix E6)
 */
export const GET = withProblemHandler('v1/analytics/breakdown GET', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'analytics:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const dimension = (req.nextUrl.searchParams.get('dimension') || 'device').toLowerCase();
  if (!['device', 'country', 'referrer', 'hour', 'rule'].includes(dimension)) {
    return problemResponse({
      code: 'validation_error',
      title: 'Invalid dimension',
      status: 422,
      detail: 'Supported dimensions: device, country, referrer, hour, rule.',
    });
  }

  const maxDays = ENTITLEMENTS[auth.actor.tier]?.analytics_range_days ?? 30;
  const rawDays = Number(req.nextUrl.searchParams.get('days') || '30');
  const requestedDays = Number.isFinite(rawDays) ? Math.min(365, Math.max(1, Math.floor(rawDays))) : 30;
  const days = maxDays === null ? requestedDays : Math.min(requestedDays, maxDays);
  const sinceDate = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

  const rollups =
    auth.actor.environment === 'live'
      ? await prisma.dailyScanRollup.findMany({
          where: {
            workspaceId: auth.actor.workspaceId,
            lagosDate: { gte: sinceDate },
          },
          select: {
            byDevice: true,
            byCountry: true,
            byReferrer: true,
            byHour: true,
            byRuleFired: true,
          },
          take: 2000,
        })
      : [];

  const counts = new Map<string, number>();
  for (const r of rollups) {
    const mapObj = (
      dimension === 'device'
        ? r.byDevice
        : dimension === 'country'
        ? r.byCountry
        : dimension === 'referrer'
        ? r.byReferrer
        : dimension === 'hour'
        ? r.byHour
        : r.byRuleFired
    ) as Record<string, number> | null;
    if (!mapObj || typeof mapObj !== 'object') continue;
    for (const [k, v] of Object.entries(mapObj)) {
      counts.set(k, (counts.get(k) || 0) + Number(v || 0));
    }
  }

  const buckets = Array.from(counts.entries())
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 50);

  return NextResponse.json({
    data: { dimension, days, buckets },
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
