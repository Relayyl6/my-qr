/**
 * Active Browser Sessions API (Workstream AG1).
 * Real DB-backed UserSession listing and immediate revocation.
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/problem';

const RevokeSchema = z.object({
  sessionId: z.string().min(1).optional(),
  revokeAllOthers: z.boolean().optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const sessions = await prisma.userSession.findMany({
    where: { userId: user.id, revokedAt: null },
    orderBy: { lastActiveAt: 'desc' },
    take: 25,
    select: {
      id: true,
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
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return NextResponse.json({ ok: true, revoked: updated.count });
  }

  return problemResponse({ code: 'invalid_request', detail: 'Provide sessionId or revokeAllOthers.' });
}
