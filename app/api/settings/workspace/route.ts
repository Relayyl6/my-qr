/**
 * Real DB-backed Workspace Settings API (Workstream AG1).
 * Strictly enforces RBAC `can()` independently from plan `checkEntitlement()`.
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/problem';
import { ensureActiveWorkspace, recordAuditEvent, requireWorkspacePermission } from '@/lib/rbac/workspace';
import { checkEntitlement } from '@/lib/entitlements';
import { isValidIanaTimezone } from '@/lib/settings/validation';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

const UpdateWorkspaceSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  timezone: z.string().trim().refine(isValidIanaTimezone, 'Select a valid IANA timezone.').optional(),
  defaultDomainId: z.string().trim().nullable().optional(),
  agentInstructions: z.string().trim().max(2000).nullable().optional(),
});

export const GET = withProblemHandler('settings/workspace GET', async () => {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const ctx = await ensureActiveWorkspace(user.id);
  const workspace = await prisma.workspace.findUnique({
    where: { id: ctx.workspaceId },
    select: {
      id: true,
      name: true,
      slug: true,
      timezone: true,
      defaultDomainId: true,
      agentInstructions: true,
      deletionRequestedAt: true,
      ownerId: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return NextResponse.json({
    workspace,
    role: ctx.role,
    ownerTier: ctx.ownerTier,
  });
});

export const PATCH = withProblemHandler('settings/workspace PATCH', async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const perm = await requireWorkspacePermission(user.id, 'members:manage');
  if (!perm.ok) {
    return problemResponse({ code: 'forbidden', detail: perm.error });
  }

  const json = await req.json().catch(() => null);
  const parsed = UpdateWorkspaceSchema.safeParse(json);
  if (!parsed.success) {
    return problemResponse({
      code: 'invalid_request',
      extra: { errors: parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })) },
    });
  }

  // Resolve workspace owner tier so invited admins inherit workspace entitlements
  const wsMeta = await prisma.workspace.findUnique({
    where: { id: perm.ctx.workspaceId },
    select: {
      name: true,
      timezone: true,
      defaultDomainId: true,
      agentInstructions: true,
      ownerId: true,
      owner: { select: { tier: true } },
    },
  });

  // Ultra-only workspace agent instructions gate using authoritative workspace owner tier
  if (parsed.data.agentInstructions !== undefined && parsed.data.agentInstructions !== null) {
    const ent = checkEntitlement({ tier: perm.ctx.ownerTier }, 'agents_workspace_instructions', 1);
    if (!ent.allowed) {
      return problemResponse({
        code: 'entitlement_required',
        detail: ent.reason ?? 'Custom workspace agent instructions require Ultra.',
        extra: { entitlement: ent.key, upgrade_to: ent.upgradeTo },
      });
    }
  }

  // Validate defaultDomainId belongs to this workspace owner (prevent cross-tenant ID reference)
  if (parsed.data.defaultDomainId) {
    const ownedDomain = await prisma.customDomain.findFirst({
      where: { id: parsed.data.defaultDomainId, userId: wsMeta?.ownerId || user.id },
      select: { id: true },
    });
    if (!ownedDomain) {
      return problemResponse({
        code: 'not_found',
        detail: 'Selected default domain does not belong to this workspace.',
      });
    }
  }

  const before = wsMeta
    ? {
        name: wsMeta.name,
        timezone: wsMeta.timezone,
        defaultDomainId: wsMeta.defaultDomainId,
        agentInstructions: wsMeta.agentInstructions,
      }
    : null;

  const updated = await prisma.workspace.update({
    where: { id: perm.ctx.workspaceId },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.timezone !== undefined ? { timezone: parsed.data.timezone } : {}),
      ...(parsed.data.defaultDomainId !== undefined ? { defaultDomainId: parsed.data.defaultDomainId } : {}),
      ...(parsed.data.agentInstructions !== undefined ? { agentInstructions: parsed.data.agentInstructions } : {}),
    },
    select: {
      id: true,
      name: true,
      slug: true,
      timezone: true,
      defaultDomainId: true,
      agentInstructions: true,
      updatedAt: true,
    },
  });

  await recordAuditEvent({
    workspaceId: perm.ctx.workspaceId,
    actorType: 'user',
    actorId: user.id,
    actorLabel: user.email,
    action: 'workspace.updated',
    resourceType: 'workspace',
    resourceId: updated.id,
    before,
    after: parsed.data,
    ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
    userAgent: req.headers.get('user-agent'),
  });

  return NextResponse.json({ workspace: updated });
});

const DeleteWorkspaceSchema = z.object({
  confirmSlug: z.string().trim().min(1),
});

export const DELETE = withProblemHandler('settings/workspace DELETE', async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const perm = await requireWorkspacePermission(user.id, 'billing:manage');
  if (!perm.ok || perm.ctx.role !== 'owner') {
    return problemResponse({
      code: 'forbidden',
      detail: 'Only the workspace owner can request workspace deletion.',
    });
  }

  const json = await req.json().catch(() => null);
  const parsed = DeleteWorkspaceSchema.safeParse(json);
  if (!parsed.success) {
    return problemResponse({
      code: 'invalid_request',
      detail: 'Type your exact workspace slug to confirm.',
    });
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: perm.ctx.workspaceId },
    select: { id: true, slug: true, name: true, deletionRequestedAt: true },
  });
  if (!workspace || parsed.data.confirmSlug !== workspace.slug) {
    return problemResponse({
      code: 'invalid_request',
      detail: 'Confirmation slug does not match this workspace.',
    });
  }
  if (workspace.deletionRequestedAt) {
    return problemResponse({
      code: 'conflict',
      detail: `Deletion was already requested on ${workspace.deletionRequestedAt.toISOString()}.`,
    });
  }

  const requestedAt = new Date();
  // Atomically mark workspace deletionRequestedAt and revoke API keys, OAuth tokens, pending invites, and webhooks
  const [, revokedKeys, revokedTokens, revokedInvites, disabledWebhooks] = await prisma.$transaction([
    prisma.workspace.update({
      where: { id: workspace.id },
      data: { deletionRequestedAt: requestedAt },
    }),
    prisma.apiKey.updateMany({
      where: { workspaceId: workspace.id, revokedAt: null },
      data: { revokedAt: requestedAt },
    }),
    prisma.oAuthToken.updateMany({
      where: { workspaceId: workspace.id, revokedAt: null },
      data: { revokedAt: requestedAt },
    }),
    prisma.workspaceInvite.updateMany({
      where: { workspaceId: workspace.id, acceptedAt: null, revokedAt: null },
      data: { revokedAt: requestedAt },
    }),
    prisma.webhookEndpoint.updateMany({
      where: { workspaceId: workspace.id, enabled: true },
      data: { enabled: false, disabledReason: 'Workspace scheduled for deletion by owner.' },
    }),
  ]);

  await recordAuditEvent({
    workspaceId: workspace.id,
    actorType: 'user',
    actorId: user.id,
    actorLabel: user.email,
    action: 'workspace.deletion_requested',
    resourceType: 'workspace',
    resourceId: workspace.id,
    before: { name: workspace.name, slug: workspace.slug },
    after: {
      status: 'deletion_requested',
      requestedAt: requestedAt.toISOString(),
      revokedApiKeys: revokedKeys.count,
      revokedOAuthTokens: revokedTokens.count,
      revokedInvites: revokedInvites.count,
      disabledWebhooks: disabledWebhooks.count,
    },
    ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
    userAgent: req.headers.get('user-agent'),
  });

  return NextResponse.json({
    ok: true,
    status: 'deletion_requested',
    workspaceSlug: workspace.slug,
    revokedApiKeys: revokedKeys.count,
    revokedOAuthTokens: revokedTokens.count,
    revokedInvites: revokedInvites.count,
  });
});
