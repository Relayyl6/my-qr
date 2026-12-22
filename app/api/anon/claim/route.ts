import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  ANON_COOKIE_NAME,
  ANON_TOKEN_HEADER,
  hashAnonSecret,
  resolveAnonTokenFromHeadersAndCookies,
} from '@/lib/anon/quickCreate';
import { ENTITLEMENTS, normalizeActorTier } from '@/lib/entitlements';

export const dynamic = 'force-dynamic';

/**
 * GET /api/anon/claim (Workstream Q5)
 * Previews unclaimed anonymous links in the caller's cookie or device token so
 * the Claim Dialog can ask for explicit confirmation ("Keep your N links?").
 */
export async function GET(req: NextRequest) {
  const { sessionId } = resolveAnonTokenFromHeadersAndCookies({
    cookieToken: req.cookies.get(ANON_COOKIE_NAME)?.value,
    headerToken: req.headers.get(ANON_TOKEN_HEADER),
  });
  if (!sessionId) {
    return NextResponse.json({ count: 0, links: [] });
  }

  const anonTag = `anon:${sessionId}`;
  const secretHash = hashAnonSecret(sessionId);
  const owner = await prisma.anonymousOwner.findUnique({
    where: { secretHash },
    select: { id: true },
  });

  const links = await prisma.qrLink.findMany({
    where: {
      userId: null,
      isArchived: false,
      OR: [
        ...(owner ? [{ anonymousOwnerId: owner.id }] : []),
        { deactivatedUserId: anonTag },
      ],
    },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      shortCode: true,
      destinationUrl: true,
      label: true,
      scanCount: true,
    },
  });

  return NextResponse.json({ count: links.length, links });
}

/**
 * DELETE /api/anon/claim (Workstream Q5)
 * Discards anonymous cookie without claiming if user chooses "Discard".
 */
export async function DELETE() {
  const res = NextResponse.json({ discarded: true });
  res.cookies.delete(ANON_COOKIE_NAME);
  return res;
}

/**
 * POST /api/anon/claim (Workstream Q5)
 * Atomically claims AnonymousOwner + legacy anonymous links (via cookie OR signed
 * device token header/body) into the signed-in user's account up to their plan limit.
 * Clears `unclaimedExpiresAt` and preserves every shortCode & QR code.
 */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Sign in required to claim links.', code: 'unauthenticated' },
      { status: 401 }
    );
  }

  const body = (await req.json().catch(() => ({}))) as { anonToken?: string };
  const { sessionId } = resolveAnonTokenFromHeadersAndCookies({
    cookieToken: req.cookies.get(ANON_COOKIE_NAME)?.value,
    headerToken: req.headers.get(ANON_TOKEN_HEADER),
    bodyToken: body?.anonToken,
  });

  if (!sessionId) {
    return NextResponse.json({ claimedCount: 0, remainingUnclaimed: 0 });
  }

  const anonTag = `anon:${sessionId}`;
  const secretHash = hashAnonSecret(sessionId);
  const tier = normalizeActorTier(user.tier);
  const maxLinks = ENTITLEMENTS[tier]?.links_total ?? 5;

  const result = await prisma.$transaction(async (tx) => {
    const owner = await tx.anonymousOwner.findUnique({
      where: { secretHash },
      select: { id: true },
    });

    const anonLinks = await tx.qrLink.findMany({
      where: {
        userId: null,
        isArchived: false,
        OR: [
          ...(owner ? [{ anonymousOwnerId: owner.id }] : []),
          { deactivatedUserId: anonTag },
        ],
      },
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
        where: { id: { in: toClaim }, userId: null },
        data: {
          userId: user.id,
          deactivatedUserId: null,
          anonymousOwnerId: null,
          unclaimedExpiresAt: null,
        },
      });
    }

    if (owner && anonLinks.length === toClaim.length) {
      await tx.anonymousOwner.update({
        where: { id: owner.id },
        data: { claimedByUserId: user.id, claimedAt: new Date() },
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
