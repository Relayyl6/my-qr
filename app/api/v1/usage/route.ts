import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/v1/problem';
import { ENTITLEMENTS, type ActorTier } from '@/lib/entitlements';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/usage (Appendix E13)
 * Returns authoritative plan limits with `null` for unlimited (never 999999).
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return problemResponse({
      code: 'unauthenticated',
      title: 'Authentication required',
      status: 401,
      detail: 'Provide a valid session or Bearer API key.',
    });
  }

  const tier = ((user.tier || 'free').toLowerCase() as ActorTier);
  const ent = ENTITLEMENTS[tier] || ENTITLEMENTS.free;

  const linksUsed = await prisma.qrLink.count({
    where: { userId: user.id, isArchived: false },
  });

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
    grace: null,
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
}
