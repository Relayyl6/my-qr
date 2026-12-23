import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/problem';
import { recordAuditEvent } from '@/lib/rbac/workspace';

export const dynamic = 'force-dynamic';

const AcceptSchema = z.object({
  token: z.string().trim().min(10).max(200),
});

/**
 * POST /api/settings/members/invites/accept
 * Verifies a pending workspace invite token, binds the signed-in user as a
 * WorkspaceMember inside an atomic transaction, and switches activeWorkspaceId.
 */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const json = await req.json().catch(() => null);
  const parsed = AcceptSchema.safeParse(json);
  if (!parsed.success) {
    return problemResponse({ code: 'invalid_request', detail: 'Valid invite token is required.' });
  }

  const tokenHash = crypto.createHash('sha256').update(parsed.data.token).digest('hex');
  const invite = await prisma.workspaceInvite.findFirst({
    where: {
      tokenHash,
      acceptedAt: null,
      revokedAt: null,
    },
    include: { workspace: { select: { id: true, name: true, slug: true } } },
  });

  if (!invite) {
    return problemResponse({ code: 'not_found', detail: 'Invite link is invalid or already used.' });
  }
  if (invite.expiresAt.getTime() <= Date.now()) {
    return problemResponse({ code: 'invalid_request', status: 410, detail: 'This invite has expired. Ask an admin to resend it.' });
  }
  if (invite.email.toLowerCase() !== user.email.toLowerCase()) {
    return problemResponse({
      code: 'forbidden',
      detail: `This invite was sent to ${invite.email}. Sign in with that account to accept.`,
    });
  }

  const member = await prisma.$transaction(async (tx) => {
    const upserted = await tx.workspaceMember.upsert({
      where: { workspaceId_userId: { workspaceId: invite.workspaceId, userId: user.id } },
      create: {
        workspaceId: invite.workspaceId,
        userId: user.id,
        role: invite.role,
      },
      update: { role: invite.role },
    });
    await tx.workspaceInvite.update({
      where: { id: invite.id },
      data: { acceptedAt: new Date() },
    });
    await tx.user.update({
      where: { id: user.id },
      data: { activeWorkspaceId: invite.workspaceId },
    });
    return upserted;
  });

  await recordAuditEvent({
    workspaceId: invite.workspaceId,
    actorType: 'user',
    actorId: user.id,
    actorLabel: user.email,
    action: 'member.invite_accepted',
    resourceType: 'workspace_member',
    resourceId: member.id,
    after: { email: user.email, role: invite.role },
  });

  return NextResponse.json({
    ok: true,
    workspace: invite.workspace,
    role: invite.role,
  });
}
