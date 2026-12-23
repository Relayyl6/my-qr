/**
 * Resend Pending Workspace Invite (Workstream AG1 / Pass-2).
 * Re-checks seat cap when resurrecting expired invites, rotates token hash,
 * returns properly URL-encoded inviteUrl pointing to /invites/accept, and emails invitee.
 */
import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/problem';
import { recordAuditEvent, requireWorkspacePermission } from '@/lib/rbac/workspace';
import { checkEntitlement } from '@/lib/entitlements';
import { APP_URL } from '@/lib/config';
import { sendEmail, escapeEmailHtml } from '@/lib/email/send';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const POST = withProblemHandler<{ params: { id: string } }>(
  'settings/members/invites/[id]/resend POST',
  async (req: NextRequest, context: { params: { id: string } }) => {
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

  // If invite was already expired, re-check workspace seat cap before resurrecting it
  if (invite.expiresAt.getTime() <= Date.now()) {
    const [memberCount, activePendingCount] = await Promise.all([
      prisma.workspaceMember.count({ where: { workspaceId: perm.ctx.workspaceId } }),
      prisma.workspaceInvite.count({
        where: {
          workspaceId: perm.ctx.workspaceId,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
      }),
    ]);
    const ent = checkEntitlement({ tier: perm.ctx.ownerTier }, 'workspace_seats', memberCount + activePendingCount + 1);
    if (!ent.allowed) {
      return problemResponse({
        code: 'limit_reached',
        status: 402,
        detail: ent.reason ?? 'Workspace seat limit reached.',
      });
    }
  }

  const newToken = crypto.randomBytes(24).toString('base64url');
  const tokenHash = crypto.createHash('sha256').update(newToken).digest('hex');
  const expiresAt = new Date(Date.now() + 7 * 86_400_000);

  const updated = await prisma.workspaceInvite.update({
    where: { id: invite.id },
    data: { tokenHash, expiresAt },
    select: { id: true, email: true, role: true, expiresAt: true },
  });

  const inviteUrl = `${APP_URL}/invites/accept?token=${encodeURIComponent(newToken)}`;

  await sendEmail({
    to: updated.email,
    subject: `Reminder: Join ${perm.ctx.workspaceName} on DynamicQR`,
    html: `<p>You were invited to join <strong>${escapeEmailHtml(perm.ctx.workspaceName)}</strong> as <strong>${escapeEmailHtml(updated.role)}</strong>.</p><p><a href="${inviteUrl}">Accept Invitation</a></p><p>This link expires in 7 days.</p>`,
  }).catch(() => {});

  await recordAuditEvent({
    workspaceId: perm.ctx.workspaceId,
    actorType: 'user',
    actorId: user.id,
    actorLabel: user.email,
    action: 'member.invite_resent',
    resourceType: 'workspace_invite',
    resourceId: updated.id,
    after: { email: updated.email, expiresAt: updated.expiresAt },
    ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
    userAgent: req.headers.get('user-agent'),
  });

  return NextResponse.json({ invite: updated, inviteUrl });
});
