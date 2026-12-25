import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { hashPassword } from '@/lib/auth';
import { passwordFingerprint, verifyPasswordResetToken } from '@/lib/auth/passwordReset';
import { problemResponse } from '@/lib/api/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
import { ensureActiveWorkspace, recordAuditEvent } from '@/lib/rbac/workspace';

const ResetSchema = z.object({
  token: z.string().min(10, 'Invalid or missing reset token.'),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
});

export const POST = withProblemHandler('auth/reset-password POST', async (req: NextRequest) => {
  const json = await req.json().catch(() => null);
  const parsed = ResetSchema.safeParse(json);
  if (!parsed.success) {
    return problemResponse({
      code: 'validation_error',
      detail: parsed.error.issues[0]?.message || 'Check your reset form fields.',
    });
  }

  const claim = verifyPasswordResetToken(parsed.data.token);
  if (!claim) {
    return problemResponse({
      code: 'invalid_request',
      title: 'Reset link expired or invalid',
      detail: 'This password reset link is invalid or has expired. Please request a new one.',
    });
  }

  const user = await prisma.user.findUnique({
    where: { id: claim.uid },
    select: { id: true, email: true, password: true, isDeactivated: true, activeWorkspaceId: true },
  });

  const expectedFp = user ? passwordFingerprint(user.password) : '';
  const fpA = Buffer.from(expectedFp);
  const fpB = Buffer.from(String(claim.fp || ''));
  const fpMatches = fpA.length > 0 && fpA.length === fpB.length && crypto.timingSafeEqual(fpA, fpB);

  if (
    !user ||
    user.isDeactivated ||
    user.email.toLowerCase() !== claim.em.toLowerCase() ||
    !fpMatches
  ) {
    return problemResponse({
      code: 'invalid_request',
      title: 'Reset link already used',
      detail: 'This reset link is no longer valid. Please request a fresh reset email.',
    });
  }

  const hashed = await hashPassword(parsed.data.password);
  // Atomic single-use update prevents concurrent reuse of the same reset token
  const updated = await prisma.user.updateMany({
    where: { id: user.id, password: user.password, isDeactivated: false },
    data: { password: hashed },
  });
  if (updated.count !== 1) {
    return problemResponse({
      code: 'invalid_request',
      title: 'Reset link already used',
      detail: 'This reset link is no longer valid. Please request a fresh reset email.',
    });
  }

  // Revoke all existing sessions so any compromised device is signed out immediately
  await prisma.userSession
    .updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    })
    .catch(() => {});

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
      action: 'security.password_reset',
      resourceType: 'user',
      resourceId: user.id,
      ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
      userAgent: req.headers.get('user-agent'),
    }).catch(() => {});
  }

  return NextResponse.json({ ok: true, email: user.email });
});
