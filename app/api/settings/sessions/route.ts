/**
 * Active Browser Sessions API.
 * Real DB-backed UserSession listing, automatic tracking of the active browser cookie,
 * and immediate revocation of other sessions.
 */
import crypto from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/problem';

const COOKIE_NAME = 'qr_session';

const RevokeSchema = z.object({
  sessionId: z.string().min(1).optional(),
  revokeAllOthers: z.boolean().optional(),
});

function parseDeviceLabel(ua: string): string {
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Browser';
  const os = /Windows/.test(ua)
    ? 'Windows'
    : /Mac OS X/.test(ua)
      ? 'macOS'
      : /Android/.test(ua)
        ? 'Android'
        : /iPhone|iPad/.test(ua)
          ? 'iOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'Web';
  return `${browser} on ${os}`;
}

function getCurrentTokenHash(): string | null {
  try {
    const token = cookies().get(COOKIE_NAME)?.value;
    if (!token) return null;
    return crypto.createHash('sha256').update(token).digest('hex');
  } catch {
    return null;
  }
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const currentTokenHash = getCurrentTokenHash();

  // Ensure the active browser cookie is represented in UserSession even if signed in earlier
  if (currentTokenHash) {
    try {
      const hdrs = headers();
      const ua = (hdrs.get('user-agent') || '').slice(0, 240);
      const ip = hdrs.get('x-forwarded-for')?.split(',')[0]?.trim() || hdrs.get('x-real-ip') || '';
      const ipHash = ip ? crypto.createHash('sha256').update(ip).digest('hex').slice(0, 24) : null;
      await prisma.userSession.upsert({
        where: { tokenHash: currentTokenHash },
        update: {
          lastActiveAt: new Date(),
          deviceLabel: parseDeviceLabel(ua),
        },
        create: {
          userId: user.id,
          tokenHash: currentTokenHash,
          deviceLabel: parseDeviceLabel(ua),
          ipHash,
          userAgent: ua || null,
          expiresAt: new Date(Date.now() + 30 * 86_400_000),
        },
      });
    } catch {
      // Non-fatal
    }
  }

  const sessions = await prisma.userSession.findMany({
    where: { userId: user.id, revokedAt: null },
    orderBy: { lastActiveAt: 'desc' },
    take: 25,
    select: {
      id: true,
      tokenHash: true,
      deviceLabel: true,
      ipHash: true,
      userAgent: true,
      lastActiveAt: true,
      expiresAt: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    sessions: sessions.map((s) => ({
      id: s.id,
      deviceLabel: s.deviceLabel || 'Web browser session',
      isCurrent: Boolean(currentTokenHash && s.tokenHash === currentTokenHash),
      ipHash: s.ipHash,
      userAgent: s.userAgent,
      lastActiveAt: s.lastActiveAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
      createdAt: s.createdAt.toISOString(),
    })),
  });
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const json = await req.json().catch(() => ({}));
  const parsed = RevokeSchema.safeParse(json);
  if (!parsed.success) {
    return problemResponse({ code: 'invalid_request' });
  }

  const currentTokenHash = getCurrentTokenHash();

  if (parsed.data.sessionId) {
    const updated = await prisma.userSession.updateMany({
      where: { id: parsed.data.sessionId, userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (updated.count === 0) {
      return problemResponse({ code: 'not_found', detail: 'Session not found.' });
    }
    return NextResponse.json({ ok: true, revoked: updated.count });
  }

  if (parsed.data.revokeAllOthers) {
    const updated = await prisma.userSession.updateMany({
      where: {
        userId: user.id,
        revokedAt: null,
        ...(currentTokenHash ? { tokenHash: { not: currentTokenHash } } : {}),
      },
      data: { revokedAt: new Date() },
    });
    return NextResponse.json({ ok: true, revoked: updated.count });
  }

  return problemResponse({ code: 'invalid_request', detail: 'Provide sessionId or revokeAllOthers.' });
}
