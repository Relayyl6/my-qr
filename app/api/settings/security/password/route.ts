import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser, hashPassword, verifyPassword } from '@/lib/auth';
import { hashSessionToken } from '@/lib/auth/sessionHelpers';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
import { ensureActiveWorkspace, recordAuditEvent } from '@/lib/rbac/workspace';

const COOKIE_NAME = 'qr_session';

const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
  revokeOtherSessions: z.boolean().optional(),
});

export const POST = withProblemHandler('settings/security/password POST', async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const json = await req.json().catch(() => null);
  const parsed = ChangePasswordSchema.safeParse(json);
  if (!parsed.success) {
    return problemResponse({
      code: 'validation_error',
      detail: parsed.error.issues[0]?.message || 'Check your password fields.',
    });
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true, password: true },
  });
  if (!dbUser) return problemResponse({ code: 'not_found', detail: 'Account not found.' });

  const matches = await verifyPassword(parsed.data.currentPassword, dbUser.password);
  if (!matches) {
    return problemResponse({
      code: 'forbidden',
      title: 'Incorrect current password',
      detail: 'Your current password did not match. Please try again.',
    });
  }

  if (parsed.data.currentPassword === parsed.data.newPassword) {
    return problemResponse({
      code: 'validation_error',
      detail: 'Choose a new password that differs from your current password.',
    });
  }

  const newHash = await hashPassword(parsed.data.newPassword);
  await prisma.user.update({
    where: { id: user.id },
    data: { password: newHash },
  });

  let revokedSessions = 0;
  if (parsed.data.revokeOtherSessions) {
    let currentTokenHash: string | null = null;
    try {
      const token = cookies().get(COOKIE_NAME)?.value;
      if (token) currentTokenHash = hashSessionToken(token);
    } catch {}
    const res = await prisma.userSession.updateMany({
      where: {
        userId: user.id,
        revokedAt: null,
        ...(currentTokenHash ? { tokenHash: { not: currentTokenHash } } : {}),
      },
      data: { revokedAt: new Date() },
    });
    revokedSessions = res.count;
  }

  const wsId =
    user.activeWorkspaceId ||
    (await ensureActiveWorkspace(user.id).catch(() => null))?.workspaceId ||
    null;
  if (wsId) {
    await recordAuditEvent({
      workspaceId: wsId,
      actorType: 'user',
      actorId: user.id,
      actorLabel: user.email,
      action: 'security.password_changed',
      resourceType: 'user',
      resourceId: user.id,
      after: { revokedOtherSessions: revokedSessions },
      ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
      userAgent: req.headers.get('user-agent'),
    }).catch(() => {});
  }

  return NextResponse.json({ ok: true, revokedSessions });
});
