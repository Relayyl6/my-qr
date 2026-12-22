import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  ANON_COOKIE_NAME,
  ANON_TOKEN_HEADER,
  hashAnonSecret,
  resolveAnonTokenFromHeadersAndCookies,
} from '@/lib/anon/quickCreate';
import { validateDestinationUrl } from '@/lib/url/validateAndTrack';
import { formatShortUrl } from '@/lib/short-url';
import { APP_URL } from '@/lib/config';

export const dynamic = 'force-dynamic';

async function findOwnedAnonLink(id: string, sessionId: string) {
  const owner = await prisma.anonymousOwner.findUnique({
    where: { secretHash: hashAnonSecret(sessionId) },
    select: { id: true, blockedAt: true },
  });
  return prisma.qrLink.findFirst({
    where: {
      id,
      userId: null,
      isArchived: false,
      OR: [
        ...(owner ? [{ anonymousOwnerId: owner.id }] : []),
        { deactivatedUserId: `anon:${sessionId}` },
      ],
    },
  });
}

/**
 * PATCH /api/anon/links/[id] — Edit destination of an anonymous link (IDOR-safe).
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { sessionId } = resolveAnonTokenFromHeadersAndCookies({
    cookieToken: req.cookies.get(ANON_COOKIE_NAME)?.value,
    headerToken: req.headers.get(ANON_TOKEN_HEADER),
  });
  if (!sessionId) {
    return NextResponse.json({ error: 'Unauthorized', code: 'unauthenticated' }, { status: 401 });
  }

  const { id } = await params;
  const existing = await findOwnedAnonLink(id, sessionId);
  if (!existing) {
    return NextResponse.json({ error: 'Link not found', code: 'not_found' }, { status: 404 });
  }

  const body = (await req.json().catch(() => ({}))) as { destinationUrl?: string; label?: string };
  const updateData: { destinationUrl?: string; label?: string } = {};

  if (typeof body.destinationUrl === 'string') {
    const check = validateDestinationUrl(body.destinationUrl);
    if (!check.ok) {
      return NextResponse.json({ error: check.message, code: check.code }, { status: 400 });
    }
    updateData.destinationUrl = check.url;
  }
  if (typeof body.label === 'string') {
    updateData.label = body.label.trim().slice(0, 80) || existing.label || 'Quick Link';
  }

  const updated = await prisma.qrLink.update({
    where: { id: existing.id },
    data: updateData,
  });

  return NextResponse.json({
    id: updated.id,
    shortCode: updated.shortCode,
    shortUrl: formatShortUrl({ code: updated.shortCode }, { domain: APP_URL }),
    destinationUrl: updated.destinationUrl,
    label: updated.label,
  });
}

/**
 * DELETE /api/anon/links/[id] — Archive an anonymous link (IDOR-safe).
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { sessionId } = resolveAnonTokenFromHeadersAndCookies({
    cookieToken: req.cookies.get(ANON_COOKIE_NAME)?.value,
    headerToken: req.headers.get(ANON_TOKEN_HEADER),
  });
  if (!sessionId) {
    return NextResponse.json({ error: 'Unauthorized', code: 'unauthenticated' }, { status: 401 });
  }

  const { id } = await params;
  const existing = await findOwnedAnonLink(id, sessionId);
  if (!existing) {
    return NextResponse.json({ error: 'Link not found', code: 'not_found' }, { status: 404 });
  }

  await prisma.qrLink.update({
    where: { id: existing.id },
    data: { isArchived: true, published: false },
  });

  return NextResponse.json({ deleted: true, id: existing.id });
}
