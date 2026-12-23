/**
 * Resend Pending Workspace Invite (Workstream AG1 / Pass-2).
 * Rotates invite token hash + extends expiry by 7 days.
 */
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/problem';
import { recordAuditEvent, requireWorkspacePermission } from '@/lib/rbac/workspace';
import { APP_URL } from '@/lib/config';

export async function POST(
  _req: NextRequest,
  context: { params: { id: string } }
) {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const perm = await requireWorkspacePermission(user.id, 'members:manage');
  if (!perm.ok) {
    return problemResponse({ code: 'forbidden', detail: perm.error });
  }

  const invite = await prisma.workspaceInvite.findFirst({
    where: {
      id: context.params.id,
      workspaceId: perm.ctx.workspaceId,
      acceptedAt: null,
      revokedAt: null,
    },
  });
  if (!invite) {
    return problemResponse({ code: 'not_found', detail: 'Pending invite not found.' });
  }

  const newToken = crypto.randomBytes(24).toString('base64url');
  const tokenHash = crypto.createHash('sha256').update(newToken).digest('hex');
  const expiresAt = new Date(Date.now() + 7 * 86_400_000);

  const updated = await prisma.workspaceInvite.update({
    where: { id: invite.id },
    data: { tokenHash, expiresAt },
    select: { id: true, email: true, role: true, expiresAt: true },
  });

  await recordAuditEvent({
    workspaceId: perm.ctx.workspaceId,
    actorType: 'user',
    actorId: user.id,
    actorLabel: user.email,
    action: 'member.invite_resent',
    resourceType: 'workspace_invite',
    resourceId: updated.id,
    after: { email: updated.email, expiresAt: updated.expiresAt },
  });

  const inviteUrl = `${APP_URL}/#workspace?invite=${newToken}`;

  return NextResponse.json({ invite: updated, inviteUrl });
}
