import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ANON_COOKIE_NAME, verifyAnonSessionToken } from '@/lib/anon/quickCreate';
import { ENTITLEMENTS, type ActorTier } from '@/lib/entitlements';

export const dynamic = 'force-dynamic';

/**
 * POST /api/anon/claim (Workstream Q5)
 * Atomically claims anonymous links into the signed-in user's account up to their plan limit.
 * Never deletes excess links and never changes any shortCode or printed QR URL.
 */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Sign in required to claim links.', code: 'unauthenticated' }, { status: 401 });
  }

  const sessionId = verifyAnonSessionToken(req.cookies.get(ANON_COOKIE_NAME)?.value);
  if (!sessionId) {
    return NextResponse.json({ claimedCount: 0, remainingUnclaimed: 0 });
  }

  const anonTag = `anon:${sessionId}`;
  const tier = ((user.tier || 'free').toLowerCase() as ActorTier);
  const maxLinks = ENTITLEMENTS[tier]?.links_total ?? 5;

  const result = await prisma.$transaction(async (tx) => {
    const anonLinks = await tx.qrLink.findMany({
      where: { userId: null, deactivatedUserId: anonTag, isArchived: false },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });

    if (anonLinks.length === 0) {
      return { claimedCount: 0, remainingUnclaimed: 0 };
    }

    const currentUserCount = await tx.qrLink.count({
      where: { userId: user.id, isArchived: false },
    });

    const availableSlots =
      maxLinks === null ? anonLinks.length : Math.max(0, maxLinks - currentUserCount);

    const toClaim = anonLinks.slice(0, availableSlots).map((l) => l.id);
    if (toClaim.length > 0) {
      await tx.qrLink.updateMany({
        where: { id: { in: toClaim }, userId: null, deactivatedUserId: anonTag },
        data: { userId: user.id, deactivatedUserId: null },
      });
    }

    return {
      claimedCount: toClaim.length,
      remainingUnclaimed: anonLinks.length - toClaim.length,
    };
  });

  const res = NextResponse.json(result);
  if (result.remainingUnclaimed === 0) {
    res.cookies.delete(ANON_COOKIE_NAME);
  }
  return res;
}
