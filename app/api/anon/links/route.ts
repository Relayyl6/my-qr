import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  ANON_COOKIE_NAME,
  ANON_LINK_TTL_DAYS,
  ANON_SESSION_TTL_DAYS,
  canAnonCreateAnotherLink,
  createAnonSessionToken,
  hashAnonSecret,
  verifyAnonSessionToken,
} from '@/lib/anon/quickCreate';
import { validateDestinationUrl } from '@/lib/url/validateAndTrack';
import { formatShortUrl, generateBase62Code } from '@/lib/short-url';
import { isReservedRootSlug } from '@/lib/short-url-reserved';
import { APP_URL } from '@/lib/config';

export const dynamic = 'force-dynamic';

/**
 * GET /api/anon/links (Workstream Q7)
 * Lists the caller's anonymous links via AnonymousOwner (with legacy deactivatedUserId fallback).
 */
export async function GET(req: NextRequest) {
  const cookieVal = req.cookies.get(ANON_COOKIE_NAME)?.value;
  const sessionId = verifyAnonSessionToken(cookieVal);
  if (!sessionId) {
    const limit = canAnonCreateAnotherLink(0).limit;
    return NextResponse.json({ links: [], remaining: limit, limit });
  }

  const secretHash = hashAnonSecret(sessionId);
  const owner = await prisma.anonymousOwner.findUnique({ where: { secretHash } });
  const anonTag = `anon:${sessionId}`;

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
      unclaimedExpiresAt: true,
      createdAt: true,
    },
  });

  const quota = canAnonCreateAnotherLink(links.length);
  return NextResponse.json({
    links: links.map((l) => ({
      ...l,
      shortUrl: formatShortUrl({ code: l.shortCode }, { domain: APP_URL }),
    })),
    remaining: quota.remaining,
    limit: quota.limit,
  });
}

/**
 * POST /api/anon/links (Workstream Q)
 * Creates up to 5 live root-level short links + QR codes backed by AnonymousOwner.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      destinationUrl?: string;
      label?: string;
      tracking?: Record<string, unknown> | null;
      qrStyle?: Record<string, unknown> | null;
    };

    const validation = validateDestinationUrl(body.destinationUrl || '');
    if (!validation.ok) {
      return NextResponse.json(
        { error: validation.message, code: validation.code },
        { status: 400 }
      );
    }

    const existingCookie = req.cookies.get(ANON_COOKIE_NAME)?.value;
    let sessionId = verifyAnonSessionToken(existingCookie);
    let signedTokenToSet: string | null = null;

    if (!sessionId) {
      const created = createAnonSessionToken();
      sessionId = created.sessionId;
      signedTokenToSet = created.signedToken;
    }

    const secretHash = hashAnonSecret(sessionId);
    const expiresAt = new Date(Date.now() + ANON_LINK_TTL_DAYS * 86_400_000);

    const owner = await prisma.anonymousOwner.upsert({
      where: { secretHash },
      create: {
        secretHash,
        expiresAt,
      },
      update: {},
    });

    if (owner.blockedAt) {
      return NextResponse.json(
        { error: 'Quick-create is temporarily restricted for this session.', code: 'anon_blocked' },
        { status: 403 }
      );
    }

    const anonOwnerTag = `anon:${sessionId}`;
    const existingCount = await prisma.qrLink.count({
      where: {
        userId: null,
        isArchived: false,
        OR: [{ anonymousOwnerId: owner.id }, { deactivatedUserId: anonOwnerTag }],
      },
    });

    const quota = canAnonCreateAnotherLink(existingCount);
    if (!quota.allowed) {
      return NextResponse.json(
        {
          error: `You have reached the ${quota.limit}-link quick-create limit. Sign up free to claim these links and create more.`,
          code: 'anon_quota_reached',
          remaining: 0,
          limit: quota.limit,
        },
        { status: 429 }
      );
    }

    let shortCode = '';
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = generateBase62Code(5);
      if (isReservedRootSlug(candidate)) continue;
      const clash = await prisma.qrLink.findFirst({
        where: {
          OR: [{ shortCode: candidate }, { slugFold: candidate.toLowerCase() }],
        },
        select: { id: true },
      });
      if (!clash) {
        shortCode = candidate;
        break;
      }
    }
    if (!shortCode) {
      return NextResponse.json(
        { error: 'Could not allocate short code. Please try again.' },
        { status: 500 }
      );
    }

    const link = await prisma.qrLink.create({
      data: {
        shortCode,
        slugFold: shortCode.toLowerCase(),
        rootAllowed: true,
        qrPayloadKind: 'root',
        destinationUrl: validation.url,
        label: body.label?.trim().slice(0, 80) || 'Quick Link',
        tracking: body.tracking ? (body.tracking as object) : undefined,
        qrStyle: body.qrStyle ? (body.qrStyle as object) : undefined,
        userId: null,
        anonymousOwnerId: owner.id,
        unclaimedExpiresAt: expiresAt,
        published: true,
      },
    });

    const shortUrl = formatShortUrl({ code: link.shortCode }, { domain: APP_URL });

    const serialized = {
      id: link.id,
      shortCode: link.shortCode,
      shortUrl,
      destinationUrl: link.destinationUrl,
      label: link.label,
      scanCount: 0,
      createdAt: link.createdAt.toISOString(),
      unclaimedExpiresAt: expiresAt.toISOString(),
    };

    const res = NextResponse.json(
      {
        ...serialized,
        link: serialized,
        remaining: Math.max(0, quota.remaining - 1),
        limit: quota.limit,
      },
      { status: 201 }
    );

    if (signedTokenToSet) {
      res.cookies.set(ANON_COOKIE_NAME, signedTokenToSet, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: ANON_SESSION_TTL_DAYS * 86_400,
      });
    }

    return res;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create quick link';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
