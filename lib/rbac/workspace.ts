/**
 * Server-side Workspace & Audit Log helpers backed by M1 Prisma models (Workstream AG).
 * Always enforces RBAC `can()` independently from plan `checkEntitlement()`.
 */
import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import { can, type RbacActor, type WorkspacePermission, type WorkspaceRole } from '@/lib/rbac/can';

export interface ActiveWorkspaceContext {
  workspaceId: string;
  workspaceName: string;
  workspaceSlug: string;
  role: WorkspaceRole;
  actor: RbacActor;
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
      include: { workspace: { select: { id: true, name: true, slug: true } } },
    });
    if (member?.workspace) {
      const role = asRole(member.role);
      return {
        workspaceId: member.workspace.id,
        workspaceName: member.workspace.name,
        workspaceSlug: member.workspace.slug,
        role,
        actor: { userId, workspaceId: member.workspace.id, role },
      };
    }
  }

  // Fallback to earliest membership or create personal workspace
  const existingMember = await prisma.workspaceMember.findFirst({
    where: { userId },
    orderBy: { joinedAt: 'asc' },
    include: { workspace: { select: { id: true, name: true, slug: true } } },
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
      role,
      actor: { userId, workspaceId: existingMember.workspace.id, role },
    };
  }

  const label = (user.name?.trim() || user.email.split('@')[0] || 'Personal') + "'s Workspace";
  const workspace = await prisma.workspace.create({
    data: {
      name: label,
      slug: slugifyWorkspace(user.name || user.email.split('@')[0] || 'workspace', userId),
      ownerId: userId,
      timezone: 'Africa/Lagos',
      members: { create: { userId, role: 'owner' } },
    },
    select: { id: true, name: true, slug: true },
  });
  await prisma.user.update({
    where: { id: userId },
    data: { activeWorkspaceId: workspace.id },
  });

  return {
    workspaceId: workspace.id,
    workspaceName: workspace.name,
    workspaceSlug: workspace.slug,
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
  'eppCode',
  'paystackAuthCode',
  'apiKey',
  'authorization',
]);

export function scrubAuditPayload(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(scrubAuditPayload);
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEYS.has(k) || /password|secret|token|apikey/i.test(k)) {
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
  const ipHash = params.ip
    ? crypto.createHash('sha256').update(params.ip).digest('hex').slice(0, 16)
    : null;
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
