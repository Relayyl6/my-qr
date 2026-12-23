/**
 * Real DB-backed Workspace Members & Invites API (Workstream AG1 / AG2).
 * Enforces RBAC `can()`, sole-owner protection, and ENTITLEMENTS[tier].workspace_seats cap.
 */
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/problem';
import { ensureActiveWorkspace, recordAuditEvent, requireWorkspacePermission } from '@/lib/rbac/workspace';
import { canRemoveOrDemoteMember, type WorkspaceRole } from '@/lib/rbac/can';
import { checkEntitlement, ENTITLEMENTS } from '@/lib/entitlements';
import { APP_URL } from '@/lib/config';
import { sendEmail, escapeEmailHtml } from '@/lib/email/send';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

const InviteSchema = z.object({
  email: z.string().trim().email().max(160),
  role: z.enum(['admin', 'editor', 'viewer', 'billing_admin']),
});

const RemoveSchema = z.object({
  memberId: z.string().min(1).optional(),
  inviteId: z.string().min(1).optional(),
});

const UpdateRoleSchema = z.object({
  memberId: z.string().min(1),
  role: z.enum(['admin', 'editor', 'viewer', 'billing_admin']),
});

export const GET = withProblemHandler('settings/members GET', async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const ctx = await ensureActiveWorkspace(user.id);
  const search = (req.nextUrl.searchParams.get('q') || '').trim().toLowerCase();
  const seatLimit = ENTITLEMENTS[ctx.ownerTier].workspace_seats;

  const [members, invites] = await Promise.all([
    prisma.workspaceMember.findMany({
      where: { workspaceId: ctx.workspaceId },
      orderBy: { joinedAt: 'asc' },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatarUrl: true,
            lastLoginAt: true,
            totpCredential: { select: { verifiedAt: true } },
          },
        },
      },
    }),
    prisma.workspaceInvite.findMany({
      where: {
        workspaceId: ctx.workspaceId,
        acceptedAt: null,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        role: true,
        expiresAt: true,
        createdAt: true,
      },
    }),
  ]);

  const filteredMembers = members
    .filter((m) =>
      search
        ? (m.user.name || '').toLowerCase().includes(search) ||
          m.user.email.toLowerCase().includes(search)
        : true
    )
    .map((m) => ({
      id: m.id,
      userId: m.userId,
      name: m.user.name || m.user.email.split('@')[0],
      email: m.user.email,
      avatarUrl: m.user.avatarUrl,
      role: m.role,
      twoFactorEnabled: Boolean(m.user.totpCredential?.verifiedAt),
      lastActiveAt: m.lastActiveAt.toISOString(),
      joinedAt: m.joinedAt.toISOString(),
    }));

  return NextResponse.json({
    workspaceId: ctx.workspaceId,
    role: ctx.role,
    seatLimit,
    seatsUsed: members.length + invites.length,
    members: filteredMembers,
    pendingInvites: invites,
  });
});

export const POST = withProblemHandler('settings/members POST', async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const perm = await requireWorkspacePermission(user.id, 'members:manage');
  if (!perm.ok) {
    return problemResponse({ code: 'forbidden', detail: perm.error });
  }

  const json = await req.json().catch(() => null);
  const parsed = InviteSchema.safeParse(json);
  if (!parsed.success) {
    return problemResponse({
      code: 'invalid_request',
      extra: { errors: parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })) },
    });
  }

  const normalizedEmail = parsed.data.email.toLowerCase();

  // Atomic check + create inside transaction to prevent seat-cap / duplicate-invite TOCTOU races
  const txResult = await prisma.$transaction(async (tx) => {
    const wsMeta = await tx.workspace.findUnique({
      where: { id: perm.ctx.workspaceId },
      select: { deletionRequestedAt: true },
    });
    if (wsMeta?.deletionRequestedAt) {
      return {
        ok: false as const,
        code: 'conflict' as const,
        detail: 'Cannot invite new members while this workspace is scheduled for deletion.',
      };
    }

    const [existingMember, existingPending, memberCount, pendingCount] = await Promise.all([
      tx.workspaceMember.findFirst({
        where: {
          workspaceId: perm.ctx.workspaceId,
          user: { email: { equals: normalizedEmail, mode: 'insensitive' } },
        },
        select: { id: true },
      }),
      tx.workspaceInvite.findFirst({
        where: {
          workspaceId: perm.ctx.workspaceId,
          email: { equals: normalizedEmail, mode: 'insensitive' },
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: { id: true },
      }),
      tx.workspaceMember.count({ where: { workspaceId: perm.ctx.workspaceId } }),
      tx.workspaceInvite.count({
        where: {
          workspaceId: perm.ctx.workspaceId,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
      }),
    ]);

    if (existingMember) {
      return { ok: false as const, code: 'conflict' as const, detail: 'This email is already a workspace member.' };
    }
    if (existingPending) {
      return {
        ok: false as const,
        code: 'conflict' as const,
        detail: 'An active invite already exists for this email. Use Resend instead.',
      };
    }

    const ent = checkEntitlement({ tier: perm.ctx.ownerTier }, 'workspace_seats', memberCount + pendingCount + 1);
    if (!ent.allowed) {
      return {
        ok: false as const,
        code: 'limit_reached' as const,
        status: 402,
        detail: ent.reason ?? 'Workspace seat limit reached.',
        extra: {
          resource: 'workspace_seats',
          used: memberCount + pendingCount,
          limit: ent.limit,
          upgrade_to: ent.upgradeTo,
        },
      };
    }

    const rawToken = crypto.randomBytes(24).toString('base64url');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 86_400_000);

    const created = await tx.workspaceInvite.create({
      data: {
        workspaceId: perm.ctx.workspaceId,
        email: normalizedEmail,
        role: parsed.data.role,
        tokenHash,
        invitedByUserId: user.id,
        expiresAt,
      },
      select: { id: true, email: true, role: true, expiresAt: true, createdAt: true },
    });

    return { ok: true as const, invite: created, rawToken };
  });

  if (!txResult.ok) {
    return problemResponse({
      code: txResult.code,
      status: 'status' in txResult ? txResult.status : undefined,
      detail: txResult.detail,
      extra: 'extra' in txResult ? txResult.extra : undefined,
    });
  }

  const { invite, rawToken } = txResult;
  const inviteUrl = `${APP_URL}/invites/accept?token=${encodeURIComponent(rawToken)}`;

  await sendEmail({
    to: invite.email,
    subject: `You're invited to join ${perm.ctx.workspaceName} on DynamicQR`,
    html: `<p>Hi,</p><p><strong>${escapeEmailHtml(user.name || user.email)}</strong> invited you to join <strong>${escapeEmailHtml(perm.ctx.workspaceName)}</strong> as <strong>${escapeEmailHtml(invite.role)}</strong>.</p><p><a href="${inviteUrl}">Accept Invitation</a></p><p>This invite expires in 7 days.</p>`,
  }).catch(() => {});

  await recordAuditEvent({
    workspaceId: perm.ctx.workspaceId,
    actorType: 'user',
    actorId: user.id,
    actorLabel: user.email,
    action: 'member.invited',
    resourceType: 'workspace_invite',
    resourceId: invite.id,
    after: { email: invite.email, role: invite.role, expiresAt: invite.expiresAt },
    ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
    userAgent: req.headers.get('user-agent'),
  });

  return NextResponse.json({ invite, inviteUrl }, { status: 201 });
});

export const PATCH = withProblemHandler('settings/members PATCH', async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const perm = await requireWorkspacePermission(user.id, 'members:manage');
  if (!perm.ok) {
    return problemResponse({ code: 'forbidden', detail: perm.error });
  }

  const json = await req.json().catch(() => null);
  const parsed = UpdateRoleSchema.safeParse(json);
  if (!parsed.success) {
    return problemResponse({ code: 'invalid_request', detail: 'memberId and valid role are required.' });
  }

  const patchTx = await prisma.$transaction(async (tx) => {
    const target = await tx.workspaceMember.findFirst({
      where: { id: parsed.data.memberId, workspaceId: perm.ctx.workspaceId },
      include: { user: { select: { email: true } } },
    });
    if (!target) return { ok: false as const, code: 'not_found' as const, detail: 'Member not found in this workspace.' };
    const ownerCount = await tx.workspaceMember.count({
      where: { workspaceId: perm.ctx.workspaceId, role: 'owner' },
    });
    const guard = canRemoveOrDemoteMember({
      actorRole: perm.ctx.role,
      targetRole: target.role as WorkspaceRole,
      ownerCountInWorkspace: ownerCount,
    });
    if (!guard.allowed) return { ok: false as const, code: 'forbidden' as const, detail: guard.reason };
    const updated = await tx.workspaceMember.update({
      where: { id: target.id },
      data: { role: parsed.data.role },
    });
    return { ok: true as const, target, updated };
  });
  if (!patchTx.ok) return problemResponse({ code: patchTx.code, detail: patchTx.detail });

  await recordAuditEvent({
    workspaceId: perm.ctx.workspaceId,
    actorType: 'user',
    actorId: user.id,
    actorLabel: user.email,
    action: 'member.role_updated',
    resourceType: 'workspace_member',
    resourceId: patchTx.target.id,
    before: { email: patchTx.target.user.email, role: patchTx.target.role },
    after: { email: patchTx.target.user.email, role: patchTx.updated.role },
    ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
    userAgent: req.headers.get('user-agent'),
  });

  return NextResponse.json({ ok: true, member: { id: patchTx.updated.id, role: patchTx.updated.role } });
});

export const DELETE = withProblemHandler('settings/members DELETE', async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const perm = await requireWorkspacePermission(user.id, 'members:manage');
  if (!perm.ok) {
    return problemResponse({ code: 'forbidden', detail: perm.error });
  }

  const json = await req.json().catch(() => null);
  const parsed = RemoveSchema.safeParse(json);
  if (!parsed.success || (!parsed.data.memberId && !parsed.data.inviteId)) {
    return problemResponse({ code: 'invalid_request', detail: 'memberId or inviteId is required.' });
  }

  if (parsed.data.inviteId) {
    const revoked = await prisma.workspaceInvite.updateMany({
      where: {
        id: parsed.data.inviteId,
        workspaceId: perm.ctx.workspaceId,
        acceptedAt: null,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
    if (revoked.count === 0) {
      return problemResponse({ code: 'not_found', detail: 'Pending invite not found or already processed.' });
    }
    await recordAuditEvent({
      workspaceId: perm.ctx.workspaceId,
      actorType: 'user',
      actorId: user.id,
      actorLabel: user.email,
      action: 'member.invite_revoked',
      resourceType: 'workspace_invite',
      resourceId: parsed.data.inviteId,
      ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
      userAgent: req.headers.get('user-agent'),
    });
    return NextResponse.json({ ok: true, revokedInviteId: parsed.data.inviteId });
  }

  const delTx = await prisma.$transaction(async (tx) => {
    const target = await tx.workspaceMember.findFirst({
      where: { id: parsed.data.memberId!, workspaceId: perm.ctx.workspaceId },
      include: { user: { select: { email: true } } },
    });
    if (!target) return { ok: false as const, code: 'not_found' as const, detail: 'Member not found in this workspace.' };
    const ownerCount = await tx.workspaceMember.count({
      where: { workspaceId: perm.ctx.workspaceId, role: 'owner' },
    });
    const guard = canRemoveOrDemoteMember({
      actorRole: perm.ctx.role,
      targetRole: target.role as WorkspaceRole,
      ownerCountInWorkspace: ownerCount,
    });
    if (!guard.allowed) return { ok: false as const, code: 'forbidden' as const, detail: guard.reason };
    await tx.workspaceMember.delete({ where: { id: target.id } });
    // Permanently revoke API keys & OAuth tokens issued by the removed member
    await tx.apiKey.updateMany({
      where: { workspaceId: perm.ctx.workspaceId, createdByUserId: target.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.oAuthToken.updateMany({
      where: { workspaceId: perm.ctx.workspaceId, userId: target.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { ok: true as const, target };
  });
  if (!delTx.ok) return problemResponse({ code: delTx.code, detail: delTx.detail });

  await recordAuditEvent({
    workspaceId: perm.ctx.workspaceId,
    actorType: 'user',
    actorId: user.id,
    actorLabel: user.email,
    action: 'member.removed',
    resourceType: 'workspace_member',
    resourceId: delTx.target.id,
    before: { email: delTx.target.user.email, role: delTx.target.role },
    ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
    userAgent: req.headers.get('user-agent'),
  });

  return NextResponse.json({ ok: true });
});
