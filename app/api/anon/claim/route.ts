import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, isPlatformAdminEmail } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  ANON_COOKIE_NAME,
  ANON_TOKEN_HEADER,
  hashAnonSecret,
  resolveAnonTokenFromHeadersAndCookies,
  shouldUseSecureAnonCookie,
} from '@/lib/anon/quickCreate';
import { ENTITLEMENTS, normalizeActorTier } from '@/lib/entitlements';

export const dynamic = 'force-dynamic';

function clearAnonCookie(req: NextRequest, res: NextResponse) {
  res.cookies.set(ANON_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureAnonCookie(req),
    path: '/',
    maxAge: 0,
  });
}

function deriveShortenerTitle(destinationUrl: string, label?: string | null): string {
  const trimmed = (label || '').trim();
  if (trimmed) return trimmed.slice(0, 80);
  try {
    const parsed = new URL(destinationUrl);
    return parsed.hostname.replace(/^www\./, '') || 'Short Link';
  } catch {
    return 'Short Link';
  }
}

function isEffectiveAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  if (isPlatformAdminEmail(email)) return true;
  const fallbackAdmin = (process.env.ADMIN_EMAIL || '__NO_ADMIN_CONFIGURED__')
    .trim()
    .toLowerCase();
  return email.trim().toLowerCase() === fallbackAdmin;
}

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
export async function DELETE(req: NextRequest) {
  const res = NextResponse.json({ discarded: true });
  clearAnonCookie(req, res);
  return res;
}

/**
 * POST /api/anon/claim (Workstream Q5)
 * Atomically claims AnonymousOwner + legacy anonymous links (via cookie OR signed
 * device token header/body) into the signed-in user's account up to their plan limit.
 * Also mirrors each claimed link into the user's Short Links workspace tab so it is
 * immediately visible in both Links & QR and Short Links, while preserving its exact
 * root `/<code>` URL and QR code.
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
    const res = NextResponse.json({ claimedCount: 0, remainingUnclaimed: 0, claimedLinks: [] });
    clearAnonCookie(req, res);
    return res;
  }

  const anonTag = `anon:${sessionId}`;
  const secretHash = hashAnonSecret(sessionId);
  const tier = normalizeActorTier(user.tier);
  const isAdmin = isEffectiveAdminEmail(user.email);
  const entLinks = ENTITLEMENTS[tier]?.links_total;
  const maxLinks = isAdmin ? null : (entLinks === undefined ? 5 : entLinks);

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
      select: {
        id: true,
        shortCode: true,
        destinationUrl: true,
        label: true,
        scanCount: true,
      },
    });

    if (anonLinks.length === 0) {
      return { claimedCount: 0, remainingUnclaimed: 0, claimedLinks: [] as Array<{ id: string; shortCode: string; destinationUrl: string }> };
    }

    const currentUserCount = await tx.qrLink.count({
      where: { userId: user.id, environment: 'live', isArchived: false },
    });

    const availableSlots =
      maxLinks === null ? anonLinks.length : Math.max(0, maxLinks - currentUserCount);

    const linksToClaim = anonLinks.slice(0, availableSlots);
    const toClaimIds = linksToClaim.map((l) => l.id);

    if (toClaimIds.length > 0) {
      await tx.qrLink.updateMany({
        where: { id: { in: toClaimIds }, userId: null },
        data: {
          userId: user.id,
          deactivatedUserId: null,
          anonymousOwnerId: null,
          unclaimedExpiresAt: null,
        },
      });

      // Mirror each claimed link into the Short Links tab (MicroSaasItem type='shortener')
      // while keeping its exact root `/<shortCode>` URL intact.
      for (const link of linksToClaim) {
        const baseSlug = link.shortCode.toLowerCase();
        const existingSlug = await tx.microSaasItem.findUnique({
          where: { type_slug: { type: 'shortener', slug: baseSlug } },
          select: { id: true, userId: true },
        });
        if (existingSlug && existingSlug.userId === user.id) {
          continue;
        }
        const safeSlug = existingSlug
          ? `${baseSlug}-${link.id.slice(-4).toLowerCase()}`
          : baseSlug;

        await tx.microSaasItem.create({
          data: {
            userId: user.id,
            type: 'shortener',
            slug: safeSlug,
            title: deriveShortenerTitle(link.destinationUrl, link.label),
            active: true,
            scansCount: link.scanCount ?? 0,
            spec: {
              destinationUrl: link.destinationUrl,
              linkedQrLinkId: link.id,
              rootShortCode: link.shortCode,
              source: 'anon-claim',
            },
          },
        });
      }
    }

    if (owner && anonLinks.length === toClaimIds.length) {
      await tx.anonymousOwner.update({
        where: { id: owner.id },
        data: { claimedByUserId: user.id, claimedAt: new Date() },
      });
    }

    return {
      claimedCount: toClaimIds.length,
      remainingUnclaimed: anonLinks.length - toClaimIds.length,
      claimedLinks: linksToClaim.map((l) => ({
        id: l.id,
        shortCode: l.shortCode,
        destinationUrl: l.destinationUrl,
      })),
    };
  });

  const limitReached = result.claimedCount === 0 && result.remainingUnclaimed > 0;
  const res = NextResponse.json(
    {
      ...result,
      ...(limitReached
        ? {
            limitReached: true,
            error:
              'Your current plan link limit is reached. Upgrade your plan or archive an existing link to keep these quick links, or click Discard.',
          }
        : {}),
    },
    { status: limitReached ? 409 : 200 }
  );

  if (result.remainingUnclaimed === 0) {
    clearAnonCookie(req, res);
  }
  return res;
}
