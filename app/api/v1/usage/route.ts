import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/v1/problem';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { ENTITLEMENTS } from '@/lib/entitlements';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/usage (Appendix E13)
 * Returns authoritative plan limits with `null` for unlimited (never 999999) + live GraceWindow state.
 */
export async function GET(req: NextRequest) {
  const auth = await resolveV1Auth(req, 'links:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const tier = auth.actor.tier;
  const ent = ENTITLEMENTS[tier] || ENTITLEMENTS.free;

  const [linksUsed, activeGrace] = await Promise.all([
    prisma.qrLink.count({
      where: { userId: auth.actor.userId, isArchived: false },
    }),
    prisma.graceWindow.findFirst({
      where: { userId: auth.actor.userId, status: 'active' },
      orderBy: { effectiveAt: 'desc' },
    }),
  ]);

  return NextResponse.json({
    plan: tier,
    timezone: 'Africa/Lagos',
    limits: {
      links: { used: linksUsed, limit: ent.links_total },
      scans_monthly: { limit: ent.scans_monthly },
      aliases_per_link: { limit: ent.aliases_per_link },
      routing_time_slots: { limit: ent.routing_time_slots },
      pages_live: { limit: ent.pages_live },
      analytics_range_days: { limit: ent.analytics_range_days },
    },
    grace: activeGrace
      ? {
          id: activeGrace.id,
          from_plan: activeGrace.fromPlan,
          to_plan: activeGrace.toPlan,
          reason: activeGrace.reason,
          grace_ends_at: activeGrace.graceEndsAt.toISOString(),
          retention_ends_at: activeGrace.retentionEndsAt.toISOString(),
        }
      : null,
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
}
