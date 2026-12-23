import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/problem';
import { recordAuditEvent } from '@/lib/rbac/workspace';
import { ENTITLEMENTS, normalizeActorTier } from '@/lib/entitlements';
import { isPlatformAdminEmail } from '@/lib/auth';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

const AcceptSchema = z.object({
  token: z.string().trim().min(10).max(200),
});

/**
 * POST /api/settings/members/invites/accept
 * Atomically verifies and consumes a pending workspace invite token.
 * Never downgrades an existing owner/admin who accepts a lower-role invite.
 */
export const POST = withProblemHandler('settings/members/invites/accept POST', async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const json = await req.json().catch(() => null);
  const parsed = AcceptSchema.safeParse(json);
  if (!parsed.success) {
    return problemResponse({ code: 'invalid_request', detail: 'Valid invite token is required.' });
  }

  const tokenHash = crypto.createHash('sha256').update(parsed.data.token).digest('hex');

  const result = await prisma.$transaction(async (tx) => {
    const invite = await tx.workspaceInvite.findFirst({
      where: {
        tokenHash,
        acceptedAt: null,
        revokedAt: null,
      },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
            slug: true,
            owner: { select: { tier: true, email: true, isDeactivated: true } },
          },
        },
      },
    });

    if (!invite) {
      return { ok: false as const, code: 'not_found' as const, detail: 'Invite link is invalid or already used.' };
    }
    if (invite.workspace.owner?.isDeactivated) {
      return { ok: false as const, code: 'forbidden' as const, detail: 'This workspace is currently unavailable.' };
    }
    if (invite.expiresAt.getTime() <= Date.now()) {
      return {
        ok: false as const,
        code: 'invalid_request' as const,
        status: 410,
        detail: 'This invite has expired. Ask an admin to resend it.',
      };
    }
    if (invite.email.toLowerCase() !== user.email.toLowerCase()) {
      return {
        ok: false as const,
        code: 'forbidden' as const,
        detail: 'This invite was sent to a different email address. Sign in with the invited account to accept.',
      };
    }

    const existingMember = await tx.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: invite.workspaceId, userId: user.id } },
      select: { id: true, role: true, frozenAt: true },
    });

    const ownerTier =
      invite.workspace.owner?.email && isPlatformAdminEmail(invite.workspace.owner.email)
        ? 'ultra'
        : normalizeActorTier(invite.workspace.owner?.tier || 'free');
    const seatLimit = ENTITLEMENTS[ownerTier].workspace_seats;
    const activeMembersCount = await tx.workspaceMember.count({
      where: { workspaceId: invite.workspaceId, frozenAt: null },
    });
    const needsSeat = !existingMember || Boolean(existingMember.frozenAt);
    if (needsSeat && activeMembersCount >= seatLimit) {
      return {
        ok: false as const,
        code: 'limit_reached' as const,
        status: 402,
        detail: `This workspace has reached its seat limit (${activeMembersCount}/${seatLimit}). Ask an owner to upgrade.`,
      };
    }

    // Conditional claim prevents concurrent double-acceptance
    const claimed = await tx.workspaceInvite.updateMany({
      where: { id: invite.id, acceptedAt: null, revokedAt: null },
      data: { acceptedAt: new Date() },
    });
    if (claimed.count === 0) {
      return { ok: false as const, code: 'conflict' as const, detail: 'Invite has already been consumed.' };
    }

    const ROLE_RANK: Record<string, number> = { viewer: 1, billing_admin: 2, editor: 3, admin: 4, owner: 5 };
    let finalRole = invite.role;
    if (existingMember && (ROLE_RANK[existingMember.role] ?? 0) > (ROLE_RANK[invite.role] ?? 0)) {
      finalRole = existingMember.role;
    }

    const member = existingMember
      ? await tx.workspaceMember.update({
          where: { id: existingMember.id },
          data: { role: finalRole, ...(needsSeat && activeMembersCount < seatLimit ? { frozenAt: null } : {}) },
        })
      : await tx.workspaceMember.create({
          data: {
            workspaceId: invite.workspaceId,
            userId: user.id,
            role: invite.role,
          },
        });

    await tx.user.update({
      where: { id: user.id },
      data: { activeWorkspaceId: invite.workspaceId },
    });

    return { ok: true as const, workspace: invite.workspace, member, role: finalRole };
  });

  if (!result.ok) {
    return problemResponse({
      code: result.code,
      status: 'status' in result ? result.status : undefined,
      detail: result.detail,
    });
  }

  await recordAuditEvent({
    workspaceId: result.workspace.id,
    actorType: 'user',
    actorId: user.id,
    actorLabel: user.email,
    action: 'member.invite_accepted',
    resourceType: 'workspace_member',
    resourceId: result.member.id,
    after: { email: user.email, role: result.role },
    ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
    userAgent: req.headers.get('user-agent'),
  });

  return NextResponse.json({
    ok: true,
    workspace: result.workspace,
    role: result.role,
  });
});
