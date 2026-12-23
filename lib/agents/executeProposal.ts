// lib/agents/executeProposal.ts — Safe, allowlisted, RBAC-gated, reversible execution runner for AI Proposals
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { validateDestinationUrl } from '@/lib/url/validateAndTrack';
import { can, type WorkspaceRole } from '@/lib/rbac/can';
import { checkEntitlement, type ActorTier } from '@/lib/entitlements';

export interface ProposalActionRecord {
  actionId?: string;
  id?: string;
  type?: string;
  tool?: string;
  toolName?: string;
  targetId?: string;
  resourceId?: string;
  targetResource?: string;
  after?: Record<string, unknown>;
  params?: Record<string, unknown>;
  beforeSnapshot?: Record<string, unknown> | null;
  executionStatus?: 'applied' | 'skipped' | 'undone';
  executionNote?: string;
}

export function getProposalActionId(a: ProposalActionRecord): string {
  return String(a.actionId || a.id || '');
}

export function getProposalActionType(a: ProposalActionRecord): string {
  return String(a.type || a.tool || a.toolName || '').trim().toLowerCase();
}

function getTargetId(a: ProposalActionRecord): string {
  return String(
    a.targetId || a.resourceId || a.targetResource || a.params?.linkId || a.after?.linkId || ''
  ).trim();
}

export function getRequiredPermissionForAction(kind: string): 'links:write' | 'links:delete' | 'members:manage' | null {
  if (kind === 'archive_link') return 'links:delete';
  if (kind === 'update_workspace_instructions') return 'members:manage';
  if (['update_link_destination', 'update_link_label', 'pause_link', 'resume_link', 'restore_link'].includes(kind)) {
    return 'links:write';
  }
  return null;
}

/**
 * Executes selected proposal actions against the workspace owner's live data
 * enforcing per-action RBAC & plan entitlements, and storing exact mutated
 * `beforeSnapshot` fields so `rollbackProposalActions()` restores cleanly without clobbering unrelated edits.
 */
export async function executeProposalActions(params: {
  workspaceId: string;
  workspaceOwnerId: string;
  actorRole: WorkspaceRole;
  ownerTier: ActorTier;
  actorScopes?: string[];
  actions: ProposalActionRecord[];
  selectedIds: Set<string>;
}): Promise<{
  updatedActions: ProposalActionRecord[];
  executedCount: number;
  skippedCount: number;
}> {
  const { workspaceId, workspaceOwnerId, actorRole, ownerTier, actorScopes, actions, selectedIds } = params;
  const updatedActions: ProposalActionRecord[] = [];
  let executedCount = 0;
  let skippedCount = 0;

  const hasScope = (perm: string): boolean => {
    if (!actorScopes || actorScopes.includes('*')) return true;
    return actorScopes.includes(perm);
  };

  for (const raw of actions) {
    const aid = getProposalActionId(raw);
    if (!selectedIds.has(aid)) {
      updatedActions.push({ ...raw });
      continue;
    }

    const kind = getProposalActionType(raw);
    const reqPerm = getRequiredPermissionForAction(kind);
    if (reqPerm && (!can({ userId: '', workspaceId, role: actorRole }, reqPerm) || !hasScope(reqPerm))) {
      skippedCount += 1;
      updatedActions.push({
        ...raw,
        executionStatus: 'skipped',
        executionNote: `Requires workspace permission "${reqPerm}".`,
      });
      continue;
    }

    const targetId = getTargetId(raw);
    const payload = (raw.after || raw.params || {}) as Record<string, unknown>;

    if (
      targetId &&
      ['update_link_destination', 'update_link_label', 'pause_link', 'resume_link', 'archive_link', 'restore_link'].includes(kind)
    ) {
      const link = await prisma.qrLink.findFirst({
        where: { id: targetId, userId: workspaceOwnerId, environment: 'live' },
        select: { id: true, destinationUrl: true, label: true, published: true, isArchived: true },
      });
      if (!link) {
        skippedCount += 1;
        updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: 'Target link not found in workspace.' });
        continue;
      }

      const beforeSnapshot: Record<string, unknown> = {};
      const updateData: Prisma.QrLinkUpdateInput = { version: { increment: 1 } };

      if (kind === 'update_link_destination') {
        const nextUrl = String(payload.destinationUrl || payload.destination || payload.url || '');
        const check = validateDestinationUrl(nextUrl);
        if (!check.ok) {
          skippedCount += 1;
          updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: `Invalid URL: ${check.message}` });
          continue;
        }
        beforeSnapshot.destinationUrl = link.destinationUrl;
        updateData.destinationUrl = check.url;
      } else if (kind === 'update_link_label') {
        const nextLabel = String(payload.label || payload.title || '').trim().slice(0, 80);
        if (!nextLabel) {
          skippedCount += 1;
          updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: 'Empty label skipped.' });
          continue;
        }
        beforeSnapshot.label = link.label;
        updateData.label = nextLabel;
      } else if (kind === 'pause_link') {
        beforeSnapshot.published = link.published;
        updateData.published = false;
      } else if (kind === 'resume_link') {
        beforeSnapshot.published = link.published;
        updateData.published = true;
      } else if (kind === 'archive_link') {
        beforeSnapshot.isArchived = link.isArchived;
        beforeSnapshot.published = link.published;
        updateData.isArchived = true;
        updateData.published = false;
      } else if (kind === 'restore_link') {
        beforeSnapshot.isArchived = link.isArchived;
        updateData.isArchived = false;
      }

      await prisma.qrLink.update({ where: { id: link.id }, data: updateData });
      executedCount += 1;
      updatedActions.push({ ...raw, beforeSnapshot, executionStatus: 'applied', executionNote: 'Applied cleanly.' });
      continue;
    }

    if (kind === 'update_workspace_instructions') {
      if (!checkEntitlement({ tier: ownerTier }, 'agents_workspace_instructions', 1).allowed) {
        skippedCount += 1;
        updatedActions.push({
          ...raw,
          executionStatus: 'skipped',
          executionNote: 'Workspace AI instructions require Ultra.',
        });
        continue;
      }
      if (typeof payload.agentInstructions !== 'string') {
        skippedCount += 1;
        updatedActions.push({
          ...raw,
          executionStatus: 'skipped',
          executionNote: 'Missing agentInstructions string payload.',
        });
        continue;
      }
      const ws = await prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { id: true, agentInstructions: true },
      });
      if (!ws) {
        skippedCount += 1;
        updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: 'Workspace not found.' });
        continue;
      }
      const nextText = payload.agentInstructions.trim().slice(0, 2000) || null;
      await prisma.workspace.update({
        where: { id: ws.id },
        data: { agentInstructions: nextText },
      });
      executedCount += 1;
      updatedActions.push({
        ...raw,
        beforeSnapshot: { agentInstructions: ws.agentInstructions },
        executionStatus: 'applied',
        executionNote: 'Updated workspace instructions.',
      });
      continue;
    }

    skippedCount += 1;
    updatedActions.push({
      ...raw,
      executionStatus: 'skipped',
      executionNote: 'Advisory action recorded; no automated mutation runner for this type.',
    });
  }

  return { updatedActions, executedCount, skippedCount };
}

/**
 * Restores ONLY the fields mutated by each previously applied action, enforcing per-action RBAC.
 */
export async function rollbackProposalActions(params: {
  workspaceId: string;
  workspaceOwnerId: string;
  actorRole: WorkspaceRole;
  actions: ProposalActionRecord[];
}): Promise<{ updatedActions: ProposalActionRecord[]; revertedCount: number }> {
  const { workspaceId, workspaceOwnerId, actorRole, actions } = params;
  const updatedActions: ProposalActionRecord[] = [];
  let revertedCount = 0;

  for (const raw of actions) {
    if (raw.executionStatus !== 'applied' || !raw.beforeSnapshot) {
      updatedActions.push({ ...raw });
      continue;
    }

    const kind = getProposalActionType(raw);
    const reqPerm = getRequiredPermissionForAction(kind);
    if (reqPerm && !can({ userId: '', workspaceId, role: actorRole }, reqPerm)) {
      updatedActions.push({
        ...raw,
        executionNote: `Skipped rollback: requires "${reqPerm}".`,
      });
      continue;
    }

    const targetId = getTargetId(raw);
    const snap = raw.beforeSnapshot;

    if (
      targetId &&
      ['update_link_destination', 'update_link_label', 'pause_link', 'resume_link', 'archive_link', 'restore_link'].includes(kind)
    ) {
      const restoreData: Record<string, unknown> = { version: { increment: 1 } };
      if ('destinationUrl' in snap && typeof snap.destinationUrl === 'string') {
        restoreData.destinationUrl = snap.destinationUrl;
      }
      if ('label' in snap) {
        restoreData.label = (snap.label as string | null) ?? null;
      }
      if ('published' in snap && typeof snap.published === 'boolean') {
        restoreData.published = snap.published;
      }
      if ('isArchived' in snap && typeof snap.isArchived === 'boolean') {
        restoreData.isArchived = snap.isArchived;
      }
      await prisma.qrLink.updateMany({
        where: { id: targetId, userId: workspaceOwnerId, environment: 'live' },
        data: restoreData,
      });
      revertedCount += 1;
      updatedActions.push({ ...raw, executionStatus: 'undone', executionNote: 'Reverted to prior snapshot.' });
      continue;
    }

    if (kind === 'update_workspace_instructions') {
      await prisma.workspace.update({
        where: { id: workspaceId },
        data: { agentInstructions: (snap.agentInstructions as string | null) ?? null },
      });
      revertedCount += 1;
      updatedActions.push({ ...raw, executionStatus: 'undone', executionNote: 'Restored prior instructions.' });
      continue;
    }

    updatedActions.push({ ...raw });
  }

  return { updatedActions, revertedCount };
}
