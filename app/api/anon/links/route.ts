import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  ANON_COOKIE_NAME,
  ANON_SESSION_TTL_DAYS,
  canAnonCreateAnotherLink,
  createAnonSessionToken,
  verifyAnonSessionToken,
} from '@/lib/anon/quickCreate';
import { validateDestinationUrl } from '@/lib/url/validateAndTrack';
import { formatShortUrl, generateBase62Code } from '@/lib/short-url';
import { isReservedRootSlug } from '@/lib/short-url-reserved';
import { APP_URL } from '@/lib/config';

export const dynamic = 'force-dynamic';

/**
 * GET /api/anon/links (Workstream Q7)
 * Lists the caller's anonymous links authenticated strictly via HttpOnly HMAC cookie.
 */
export async function GET(req: NextRequest) {
  const cookieVal = req.cookies.get(ANON_COOKIE_NAME)?.value;
  const sessionId = verifyAnonSessionToken(cookieVal);
  if (!sessionId) {
    return NextResponse.json({ links: [], remaining: canAnonCreateAnotherLink(0).limit, limit: canAnonCreateAnotherLink(0).limit });
  }

  const links = await prisma.qrLink.findMany({
    where: {
      userId: null,
      deactivatedUserId: `anon:${sessionId}`,
      isArchived: false,
    },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      shortCode: true,
      destinationUrl: true,
      label: true,
      scanCount: true,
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
 * Allows logged-out visitors to create up to 5 live root-level short links + QR codes
 * tracked via an HttpOnly HMAC-signed cookie, claimable on sign-up.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      destinationUrl?: string;
      label?: string;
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

    // Track anonymous ownership using a tagged label prefix or deactivatedUserId namespace
    const anonOwnerTag = `anon:${sessionId}`;
    const existingCount = await prisma.qrLink.count({
      where: {
        userId: null,
        deactivatedUserId: anonOwnerTag,
        isArchived: false,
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
      const clash = await prisma.qrLink.findUnique({ where: { shortCode: candidate } });
      if (!clash) {
        shortCode = candidate;
        break;
      }
    }
    if (!shortCode) {
      return NextResponse.json({ error: 'Could not allocate short code. Please try again.' }, { status: 500 });
    }

    const link = await prisma.qrLink.create({
      data: {
        shortCode,
        destinationUrl: validation.url,
        label: body.label?.trim().slice(0, 80) || 'Quick Link',
        userId: null,
        deactivatedUserId: anonOwnerTag,
        published: true,
      },
    });

    const shortUrl = formatShortUrl({ code: link.shortCode }, { domain: APP_URL });

    const res = NextResponse.json(
      {
        id: link.id,
        shortCode: link.shortCode,
        shortUrl,
        destinationUrl: link.destinationUrl,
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
