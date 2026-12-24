import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/v1/problem';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { ENTITLEMENTS } from '@/lib/entitlements';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/usage (Appendix E13)
 * Returns authoritative plan limits with `null` for unlimited (never 999999) + live GraceWindow state.
 */
export const GET = withProblemHandler('v1/usage GET', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'analytics:read');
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

  const isSandbox = auth.actor.environment === 'sandbox';
  const [linksUsed, pagesLiveUsed, domainsUsed, seatsUsed, wsMeta, activeGrace] = await Promise.all([
    prisma.qrLink.count({
      where: { userId: auth.actor.workspaceOwnerId, environment: auth.actor.environment, isArchived: false },
    }),
    isSandbox
      ? Promise.resolve(0)
      : prisma.page.count({
          where: {
            workspaceId: auth.actor.workspaceId,
            publicationState: { in: ['live_free', 'live_extension', 'live_paid'] },
          },
        }),
    isSandbox
      ? Promise.resolve(0)
      : prisma.customDomain.count({ where: { userId: auth.actor.workspaceOwnerId } }),
    isSandbox
      ? Promise.resolve(0)
      : prisma.workspaceMember.count({ where: { workspaceId: auth.actor.workspaceId } }),
    prisma.workspace.findUnique({ where: { id: auth.actor.workspaceId }, select: { timezone: true } }),
    isSandbox
      ? Promise.resolve(null)
      : prisma.graceWindow.findFirst({
          where: { userId: auth.actor.workspaceOwnerId, status: 'active' },
          orderBy: { effectiveAt: 'desc' },
        }),
  ]);

  return NextResponse.json({
    plan: tier,
    environment: auth.actor.environment,
    timezone: wsMeta?.timezone || 'Africa/Lagos',
    limits: {
      links: { used: linksUsed, limit: ent.links_total },
      scans_monthly: { limit: ent.scans_monthly },
      aliases_per_link: { limit: ent.aliases_per_link },
      routing_time_slots: { limit: ent.routing_time_slots },
      pages_live: { used: pagesLiveUsed, limit: ent.pages_live },
      custom_domains: { used: domainsUsed, limit: ent.custom_domains },
      workspace_seats: { used: seatsUsed, limit: ent.workspace_seats },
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
});
