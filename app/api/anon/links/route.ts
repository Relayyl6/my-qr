import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  ANON_COOKIE_NAME,
  ANON_LINK_TTL_DAYS,
  ANON_SESSION_TTL_DAYS,
  ANON_TOKEN_HEADER,
  canAnonCreateAnotherLink,
  createAnonSessionToken,
  hashAnonSecret,
  resolveAnonTokenFromHeadersAndCookies,
  shouldUseSecureAnonCookie,
} from '@/lib/anon/quickCreate';
import { validateDestinationUrl } from '@/lib/url/validateAndTrack';
import { formatShortUrl, generateBase62Code } from '@/lib/short-url';
import { isReservedRootSlug } from '@/lib/short-url-reserved';
import { APP_URL } from '@/lib/config';

export const dynamic = 'force-dynamic';

/**
 * GET /api/anon/links (Workstream Q7)
 * Lists the caller's anonymous links via HttpOnly cookie OR device-stored signed header token.
 */
export async function GET(req: NextRequest) {
  const resolved = resolveAnonTokenFromHeadersAndCookies({
    cookieToken: req.cookies.get(ANON_COOKIE_NAME)?.value,
    headerToken: req.headers.get(ANON_TOKEN_HEADER),
  });

  if (!resolved.sessionId) {
    const limit = canAnonCreateAnotherLink(0).limit;
    return NextResponse.json({ links: [], remaining: limit, limit });
  }

  const secretHash = hashAnonSecret(resolved.sessionId);
  const owner = await prisma.anonymousOwner.findUnique({ where: { secretHash } });
  const anonTag = `anon:${resolved.sessionId}`;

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
  const res = NextResponse.json({
    links: links.map((l) => ({
      ...l,
      shortUrl: formatShortUrl({ code: l.shortCode }, { domain: APP_URL }),
    })),
    anonToken: resolved.signedToken,
    remaining: quota.remaining,
    limit: quota.limit,
  });

  // Restore cookie on this device if it was resolved from localStorage header
  if (!resolved.fromCookie && resolved.signedToken && links.length > 0) {
    res.cookies.set(ANON_COOKIE_NAME, resolved.signedToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: shouldUseSecureAnonCookie(req),
      path: '/',
      maxAge: ANON_SESSION_TTL_DAYS * 86_400,
    });
  }

  return res;
}

/**
 * POST /api/anon/links (Workstream Q)
 * Creates up to 5 live root-level short links + QR codes backed by AnonymousOwner,
 * persisted via both HttpOnly cookie and signed device token for localhost/device continuity.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      destinationUrl?: string;
      label?: string;
      tracking?: Record<string, unknown> | null;
      qrStyle?: Record<string, unknown> | null;
      anonToken?: string;
    };

    const validation = validateDestinationUrl(body.destinationUrl || '');
    if (!validation.ok) {
      return NextResponse.json(
        { error: validation.message, code: validation.code },
        { status: 400 }
      );
    }

    const resolved = resolveAnonTokenFromHeadersAndCookies({
      cookieToken: req.cookies.get(ANON_COOKIE_NAME)?.value,
      headerToken: req.headers.get(ANON_TOKEN_HEADER),
      bodyToken: body.anonToken,
    });

    let sessionId = resolved.sessionId;
    let activeSignedToken = resolved.signedToken;
    let needsCookieSet = !resolved.fromCookie;

    if (!sessionId || !activeSignedToken) {
      const created = createAnonSessionToken();
      sessionId = created.sessionId;
      activeSignedToken = created.signedToken;
      needsCookieSet = true;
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
        anonToken: activeSignedToken,
        remaining: Math.max(0, quota.remaining - 1),
        limit: quota.limit,
      },
      { status: 201 }
    );

    if (needsCookieSet && activeSignedToken) {
      res.cookies.set(ANON_COOKIE_NAME, activeSignedToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: shouldUseSecureAnonCookie(req),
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
