// lib/agents/executeProposal.ts — Safe, allowlisted, reversible execution runner for AI Proposals
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { validateDestinationUrl } from '@/lib/url/validateAndTrack';

export interface ProposalActionRecord {
  actionId?: string;
  id?: string;
  type?: string;
  tool?: string;
  targetId?: string;
  resourceId?: string;
  after?: Record<string, unknown>;
  params?: Record<string, unknown>;
  beforeSnapshot?: Record<string, unknown> | null;
  executionStatus?: 'applied' | 'skipped' | 'undone';
  executionNote?: string;
}

function getActionId(a: ProposalActionRecord): string {
  return String(a.actionId || a.id || '');
}

function getActionType(a: ProposalActionRecord): string {
  return String(a.type || a.tool || '').trim().toLowerCase();
}

function getTargetId(a: ProposalActionRecord): string {
  return String(a.targetId || a.resourceId || a.params?.linkId || a.after?.linkId || '').trim();
}

/**
 * Executes selected proposal actions against the workspace owner's live data
 * using a strict allowlist of reversible operations, storing exact `beforeSnapshot`
 * state on each executed action so `rollbackProposalActions()` can undo cleanly.
 */
export async function executeProposalActions(params: {
  workspaceId: string;
  workspaceOwnerId: string;
  actions: ProposalActionRecord[];
  selectedIds: Set<string>;
}): Promise<{
  updatedActions: ProposalActionRecord[];
  executedCount: number;
  skippedCount: number;
}> {
  const { workspaceId, workspaceOwnerId, actions, selectedIds } = params;
  const updatedActions: ProposalActionRecord[] = [];
  let executedCount = 0;
  let skippedCount = 0;

  for (const raw of actions) {
    const aid = getActionId(raw);
    if (!selectedIds.has(aid)) {
      updatedActions.push({ ...raw });
      continue;
    }

    const kind = getActionType(raw);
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

      const beforeSnapshot: Record<string, unknown> = {
        destinationUrl: link.destinationUrl,
        label: link.label,
        published: link.published,
        isArchived: link.isArchived,
      };

      const updateData: Prisma.QrLinkUpdateInput = { version: { increment: 1 } };
      if (kind === 'update_link_destination') {
        const nextUrl = String(payload.destinationUrl || payload.destination || payload.url || '');
        const check = validateDestinationUrl(nextUrl);
        if (!check.ok) {
          skippedCount += 1;
          updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: `Invalid URL: ${check.message}` });
          continue;
        }
        updateData.destinationUrl = check.url;
      } else if (kind === 'update_link_label') {
        const nextLabel = String(payload.label || payload.title || '').trim().slice(0, 80);
        if (!nextLabel) {
          skippedCount += 1;
          updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: 'Empty label skipped.' });
          continue;
        }
        updateData.label = nextLabel;
      } else if (kind === 'pause_link') {
        updateData.published = false;
      } else if (kind === 'resume_link') {
        updateData.published = true;
      } else if (kind === 'archive_link') {
        updateData.isArchived = true;
        updateData.published = false;
      } else if (kind === 'restore_link') {
        updateData.isArchived = false;
      }

      await prisma.qrLink.update({ where: { id: link.id }, data: updateData });
      executedCount += 1;
      updatedActions.push({ ...raw, beforeSnapshot, executionStatus: 'applied', executionNote: 'Applied cleanly.' });
      continue;
    }

    if (kind === 'update_workspace_instructions') {
      const ws = await prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { id: true, agentInstructions: true },
      });
      if (!ws) {
        skippedCount += 1;
        updatedActions.push({ ...raw, executionStatus: 'skipped', executionNote: 'Workspace not found.' });
        continue;
      }
      const nextText = typeof payload.agentInstructions === 'string'
        ? payload.agentInstructions.trim().slice(0, 2000) || null
        : null;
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

    // Advisory / unrecognized actions remain recorded without unsafe arbitrary execution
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
 * Restores exact `beforeSnapshot` values for every previously applied action in a Proposal.
 */
export async function rollbackProposalActions(params: {
  workspaceId: string;
  workspaceOwnerId: string;
  actions: ProposalActionRecord[];
}): Promise<{ updatedActions: ProposalActionRecord[]; revertedCount: number }> {
  const { workspaceId, workspaceOwnerId, actions } = params;
  const updatedActions: ProposalActionRecord[] = [];
  let revertedCount = 0;

  for (const raw of actions) {
    if (raw.executionStatus !== 'applied' || !raw.beforeSnapshot) {
      updatedActions.push({ ...raw });
      continue;
    }

    const kind = getActionType(raw);
    const targetId = getTargetId(raw);
    const snap = raw.beforeSnapshot;

    if (
      targetId &&
      ['update_link_destination', 'update_link_label', 'pause_link', 'resume_link', 'archive_link', 'restore_link'].includes(kind)
    ) {
      await prisma.qrLink.updateMany({
        where: { id: targetId, userId: workspaceOwnerId, environment: 'live' },
        data: {
          ...(typeof snap.destinationUrl === 'string' ? { destinationUrl: snap.destinationUrl } : {}),
          ...(snap.label !== undefined ? { label: (snap.label as string | null) ?? null } : {}),
          ...(typeof snap.published === 'boolean' ? { published: snap.published } : {}),
          ...(typeof snap.isArchived === 'boolean' ? { isArchived: snap.isArchived } : {}),
          version: { increment: 1 },
        },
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
