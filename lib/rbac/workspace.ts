/**
 * Server-side Workspace & Audit Log helpers backed by M1 Prisma models (Workstream AG).
 * Always enforces RBAC `can()` independently from plan `checkEntitlement()`.
 */
import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import { can, type RbacActor, type WorkspacePermission, type WorkspaceRole } from '@/lib/rbac/can';
import { isPlatformAdminEmail } from '@/lib/auth';
import { hashClientIp } from '@/lib/auth/sessionHelpers';
import { normalizeActorTier, type ActorTier } from '@/lib/entitlements';

export interface ActiveWorkspaceContext {
  workspaceId: string;
  workspaceName: string;
  workspaceSlug: string;
  ownerId: string;
  ownerTier: ActorTier;
  role: WorkspaceRole;
  actor: RbacActor;
}

function resolveEffectiveOwnerTier(owner?: { tier?: string | null; email?: string | null } | null): ActorTier {
  if (owner?.email && isPlatformAdminEmail(owner.email)) {
    return 'ultra';
  }
  return normalizeActorTier(owner?.tier || 'free');
}

export async function resolveWorkspaceOwnerTier(
  workspaceId: string
): Promise<{ ownerId: string; ownerTier: ActorTier; isDeactivated: boolean; deletionRequestedAt: Date | null } | null> {
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: {
      ownerId: true,
      deletionRequestedAt: true,
      owner: { select: { tier: true, email: true, isDeactivated: true } },
    },
  });
  if (!ws) return null;
  return {
    ownerId: ws.ownerId,
    ownerTier: resolveEffectiveOwnerTier(ws.owner),
    isDeactivated: Boolean(ws.owner?.isDeactivated),
    deletionRequestedAt: ws.deletionRequestedAt ?? null,
  };
}

const VALID_ROLES = new Set<WorkspaceRole>(['owner', 'admin', 'editor', 'viewer', 'billing_admin']);

function asRole(raw: string): WorkspaceRole {
  return VALID_ROLES.has(raw as WorkspaceRole) ? (raw as WorkspaceRole) : 'viewer';
}

function slugifyWorkspace(raw: string, fallbackId: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return cleaned ? `${cleaned}-${fallbackId.slice(-6).toLowerCase()}` : `ws-${fallbackId.slice(-6).toLowerCase()}`;
}

/**
 * Ensures the signed-in user has a personal Workspace & returns their active workspace + role.
 */
export async function ensureActiveWorkspace(userId: string): Promise<ActiveWorkspaceContext> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, activeWorkspaceId: true },
  });
  if (!user) {
    throw new Error('User not found while resolving workspace.');
  }

  if (user.activeWorkspaceId) {
    const member = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: user.activeWorkspaceId, userId } },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
            slug: true,
            ownerId: true,
            owner: { select: { tier: true, email: true, isDeactivated: true } },
          },
        },
      },
    });
    if (member?.workspace && !member.frozenAt && !member.workspace.owner?.isDeactivated) {
      const role = asRole(member.role);
      return {
        workspaceId: member.workspace.id,
        workspaceName: member.workspace.name,
        workspaceSlug: member.workspace.slug,
        ownerId: member.workspace.ownerId,
        ownerTier: resolveEffectiveOwnerTier(member.workspace.owner),
        role,
        actor: { userId, workspaceId: member.workspace.id, role },
      };
    }
  }

  // Fallback to earliest active membership or create personal workspace
  const existingMember = await prisma.workspaceMember.findFirst({
    where: { userId, frozenAt: null, workspace: { owner: { isDeactivated: false } } },
    orderBy: { joinedAt: 'asc' },
    include: {
      workspace: {
        select: {
          id: true,
          name: true,
          slug: true,
          ownerId: true,
          owner: { select: { tier: true, email: true, isDeactivated: true } },
        },
      },
    },
  });
  if (existingMember?.workspace) {
    await prisma.user.update({
      where: { id: userId },
      data: { activeWorkspaceId: existingMember.workspace.id },
    });
    const role = asRole(existingMember.role);
    return {
      workspaceId: existingMember.workspace.id,
      workspaceName: existingMember.workspace.name,
      workspaceSlug: existingMember.workspace.slug,
      ownerId: existingMember.workspace.ownerId,
      ownerTier: resolveEffectiveOwnerTier(existingMember.workspace.owner),
      role,
      actor: { userId, workspaceId: existingMember.workspace.id, role },
    };
  }

  const label = (user.name?.trim() || user.email.split('@')[0] || 'Personal') + "'s Workspace";
  const ownerRow = await prisma.user.findUnique({
    where: { id: userId },
    select: { tier: true, email: true },
  });
  let workspace: { id: string; name: string; slug: string; ownerId: string };
  try {
    workspace = await prisma.workspace.create({
      data: {
        name: label,
        slug: slugifyWorkspace(user.name || user.email.split('@')[0] || 'workspace', userId),
        ownerId: userId,
        timezone: 'Africa/Lagos',
        members: { create: { userId, role: 'owner' } },
      },
      select: { id: true, name: true, slug: true, ownerId: true },
    });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      const existing = await prisma.workspace.findFirst({
        where: { ownerId: userId },
        orderBy: { createdAt: 'asc' },
        select: { id: true, name: true, slug: true, ownerId: true },
      });
      if (existing) {
        workspace = existing;
      } else {
        throw err;
      }
    } else {
      throw err;
    }
  }
  await prisma.user.update({
    where: { id: userId },
    data: { activeWorkspaceId: workspace.id },
  });

  return {
    workspaceId: workspace.id,
    workspaceName: workspace.name,
    workspaceSlug: workspace.slug,
    ownerId: workspace.ownerId,
    ownerTier: resolveEffectiveOwnerTier(ownerRow),
    role: 'owner',
    actor: { userId, workspaceId: workspace.id, role: 'owner' },
  };
}

export async function requireWorkspacePermission(
  userId: string,
  permission: WorkspacePermission
): Promise<{ ok: true; ctx: ActiveWorkspaceContext } | { ok: false; status: 403; error: string }> {
  const ctx = await ensureActiveWorkspace(userId);
  if (!can(ctx.actor, permission, { workspaceId: ctx.workspaceId })) {
    return {
      ok: false,
      status: 403,
      error: `Your workspace role (${ctx.role}) does not have permission: ${permission}.`,
    };
  }
  return { ok: true, ctx };
}

const REDACTED_KEYS = new Set([
  'password',
  'secret',
  'clientSecret',
  'token',
  'tokenHash',
  'secretEncrypted',
  'previousSecretEncrypted',
  'signing_secret',
  'keyHash',
  'eppCode',
  'authCode',
  'paystackAuthCode',
  'privateKey',
  'apiKey',
  'api_key',
  'authorization',
  'credential',
]);

export function scrubAuditPayload(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(scrubAuditPayload);
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEYS.has(k) || /password|secret|token|api[_-]?key|authcode|keyhash|privatekey|credential|authorization/i.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = scrubAuditPayload(v);
      }
    }
    return out;
  }
  return value;
}

export async function recordAuditEvent(params: {
  workspaceId: string;
  actorType: 'user' | 'api_key' | 'oauth' | 'mcp' | 'agent' | 'system';
  actorId: string;
  actorLabel: string;
  onBehalfOfUserId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
  userAgent?: string | null;
}): Promise<void> {
  const ipHash = params.ip ? hashClientIp(params.ip)?.slice(0, 16) ?? null : null;
  await prisma.auditLog.create({
    data: {
      workspaceId: params.workspaceId,
      actorType: params.actorType,
      actorId: params.actorId,
      actorLabel: params.actorLabel,
      onBehalfOfUserId: params.onBehalfOfUserId ?? null,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId ?? null,
      beforeJson: params.before === undefined ? undefined : (scrubAuditPayload(params.before) as any),
      afterJson: params.after === undefined ? undefined : (scrubAuditPayload(params.after) as any),
      ipHash,
      userAgent: params.userAgent ? params.userAgent.slice(0, 240) : null,
    },
  });
}
