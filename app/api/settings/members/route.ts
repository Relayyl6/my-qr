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
import { checkEntitlement, ENTITLEMENTS, normalizeActorTier } from '@/lib/entitlements';
import { APP_URL } from '@/lib/config';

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

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const ctx = await ensureActiveWorkspace(user.id);
  const search = (req.nextUrl.searchParams.get('q') || '').trim().toLowerCase();
  const tier = normalizeActorTier(user.tier);
  const seatLimit = ENTITLEMENTS[tier].workspace_seats;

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
}

export async function POST(req: NextRequest) {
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

  const [memberCount, pendingCount] = await Promise.all([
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

  const ent = checkEntitlement(
    { tier: normalizeActorTier(user.tier) },
    'workspace_seats',
    memberCount + pendingCount + 1
  );
  if (!ent.allowed) {
    return problemResponse({
      code: 'limit_reached',
      status: 402,
      detail: ent.reason ?? 'Workspace seat limit reached.',
      extra: { resource: 'workspace_seats', used: memberCount + pendingCount, limit: ent.limit, upgrade_to: ent.upgradeTo },
    });
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const [existingMember, existingPending] = await Promise.all([
    prisma.workspaceMember.findFirst({
      where: { workspaceId: perm.ctx.workspaceId, user: { email: normalizedEmail } },
      select: { id: true },
    }),
    prisma.workspaceInvite.findFirst({
      where: {
        workspaceId: perm.ctx.workspaceId,
        email: normalizedEmail,
        acceptedAt: null,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: { id: true },
    }),
  ]);
  if (existingMember) {
    return problemResponse({ code: 'invalid_request', status: 409, detail: 'This email is already a workspace member.' });
  }
  if (existingPending) {
    return problemResponse({ code: 'invalid_request', status: 409, detail: 'An active invite already exists for this email. Use Resend instead.' });
  }

  const rawToken = crypto.randomBytes(24).toString('base64url');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + 7 * 86_400_000); // 7 days

  const invite = await prisma.workspaceInvite.create({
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

  const inviteUrl = `${APP_URL}/#workspace?invite=${encodeURIComponent(rawToken)}`;

  return NextResponse.json({ invite, inviteUrl }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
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

  const target = await prisma.workspaceMember.findFirst({
    where: { id: parsed.data.memberId, workspaceId: perm.ctx.workspaceId },
    include: { user: { select: { email: true } } },
  });
  if (!target) {
    return problemResponse({ code: 'not_found', detail: 'Member not found in this workspace.' });
  }

  const ownerCount = await prisma.workspaceMember.count({
    where: { workspaceId: perm.ctx.workspaceId, role: 'owner' },
  });
  const guard = canRemoveOrDemoteMember({
    actorRole: perm.ctx.role,
    targetRole: target.role as WorkspaceRole,
    ownerCountInWorkspace: ownerCount,
  });
  if (!guard.allowed) {
    return problemResponse({ code: 'forbidden', detail: guard.reason });
  }

  const updated = await prisma.workspaceMember.update({
    where: { id: target.id },
    data: { role: parsed.data.role },
  });

  await recordAuditEvent({
    workspaceId: perm.ctx.workspaceId,
    actorType: 'user',
    actorId: user.id,
    actorLabel: user.email,
    action: 'member.role_updated',
    resourceType: 'workspace_member',
    resourceId: target.id,
    before: { email: target.user.email, role: target.role },
    after: { email: target.user.email, role: updated.role },
  });

  return NextResponse.json({ ok: true, member: { id: updated.id, role: updated.role } });
}

export async function DELETE(req: NextRequest) {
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
    const invite = await prisma.workspaceInvite.findFirst({
      where: {
        id: parsed.data.inviteId,
        workspaceId: perm.ctx.workspaceId,
        acceptedAt: null,
        revokedAt: null,
      },
    });
    if (!invite) {
      return problemResponse({ code: 'not_found', detail: 'Pending invite not found.' });
    }
    await prisma.workspaceInvite.update({
      where: { id: invite.id },
      data: { revokedAt: new Date() },
    });
    await recordAuditEvent({
      workspaceId: perm.ctx.workspaceId,
      actorType: 'user',
      actorId: user.id,
      actorLabel: user.email,
      action: 'member.invite_revoked',
      resourceType: 'workspace_invite',
      resourceId: invite.id,
      before: { email: invite.email, role: invite.role },
    });
    return NextResponse.json({ ok: true, revokedInviteId: invite.id });
  }

  const target = await prisma.workspaceMember.findFirst({
    where: { id: parsed.data.memberId!, workspaceId: perm.ctx.workspaceId },
    include: { user: { select: { email: true } } },
  });
  if (!target) {
    return problemResponse({ code: 'not_found', detail: 'Member not found in this workspace.' });
  }

  const ownerCount = await prisma.workspaceMember.count({
    where: { workspaceId: perm.ctx.workspaceId, role: 'owner' },
  });

  const guard = canRemoveOrDemoteMember({
    actorRole: perm.ctx.role,
    targetRole: target.role as WorkspaceRole,
    ownerCountInWorkspace: ownerCount,
  });
  if (!guard.allowed) {
    return problemResponse({ code: 'forbidden', detail: guard.reason });
  }

  await prisma.workspaceMember.delete({ where: { id: target.id } });
  await recordAuditEvent({
    workspaceId: perm.ctx.workspaceId,
    actorType: 'user',
    actorId: user.id,
    actorLabel: user.email,
    action: 'member.removed',
    resourceType: 'workspace_member',
    resourceId: target.id,
    before: { email: target.user.email, role: target.role },
  });

  return NextResponse.json({ ok: true });
}
