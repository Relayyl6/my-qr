import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
import { ensureActiveWorkspace } from '@/lib/rbac/workspace';

export const GET = withProblemHandler('settings/security/overview GET', async () => {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const wsId =
    user.activeWorkspaceId ||
    (await ensureActiveWorkspace(user.id).catch(() => null))?.workspaceId ||
    null;

  const [dbUser, totp, activeSessions, activeApiKeys, activeWebhooks] = await Promise.all([
    prisma.user
      .findUnique({ where: { id: user.id }, select: { lastLoginAt: true, createdAt: true } })
      .catch(() => null),
    prisma.totpCredential
      .findUnique({ where: { userId: user.id }, select: { verifiedAt: true, recoveryCodesHashed: true } })
      .catch(() => null),
    prisma.userSession
      .count({ where: { userId: user.id, revokedAt: null, expiresAt: { gt: new Date() } } })
      .catch(() => 0),
    wsId
      ? prisma.apiKey.count({ where: { workspaceId: wsId, revokedAt: null } }).catch(() => 0)
      : Promise.resolve(0),
    wsId
      ? prisma.webhookEndpoint.count({ where: { workspaceId: wsId, enabled: true } }).catch(() => 0)
      : Promise.resolve(0),
  ]);

  return NextResponse.json({
    totpEnabled: Boolean(totp?.verifiedAt),
    recoveryCodesRemaining: totp?.verifiedAt ? totp.recoveryCodesHashed.length : 0,
    activeSessions,
    activeApiKeys,
    activeWebhooks,
    lastLoginAt: dbUser?.lastLoginAt ? dbUser.lastLoginAt.toISOString() : null,
    accountCreatedAt: dbUser?.createdAt ? dbUser.createdAt.toISOString() : null,
  });
});
