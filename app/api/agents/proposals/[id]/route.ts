import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { recordAuditEvent, requireWorkspacePermission } from '@/lib/rbac/workspace';
import { isAgentsKillSwitchActive } from '@/lib/ai/tool-registry';
import {
  executeProposalActions,
  rollbackProposalActions,
  type ProposalActionRecord,
} from '@/lib/agents/executeProposal';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * POST /api/agents/proposals/[id] (Workstream AE)
 * Atomically applies (validating selectedActionIds & kill switch), rejects, or undoes a Proposal.
 */
export const POST = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'agents/proposals/[id] POST',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const perm = await requireWorkspacePermission(user.id, 'links:write');
  if (!perm.ok) {
    return NextResponse.json({ error: perm.error }, { status: 403 });
  }
  const ws = perm.ctx;
  const proposal = await prisma.proposal.findFirst({
    where: { id, workspaceId: ws.workspaceId },
  });
  if (!proposal) {
    return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    decision?: 'apply' | 'reject' | 'undo';
    selectedActionIds?: string[];
  };

  const decision = body.decision;
  const now = new Date();

  if (decision === 'reject') {
    const res = await prisma.proposal.updateMany({
      where: { id: proposal.id, status: 'pending' },
      data: { status: 'rejected' },
    });
    if (res.count === 0) {
      return NextResponse.json({ error: `Proposal is already ${proposal.status}.` }, { status: 409 });
    }
    const updated = await prisma.proposal.findUnique({ where: { id: proposal.id } });
    await recordAuditEvent({
      workspaceId: ws.workspaceId,
      actorType: 'user',
      actorId: user.id,
      actorLabel: user.email,
      action: 'proposal.rejected',
      resourceType: 'proposal',
      resourceId: proposal.id,
    });
    return NextResponse.json({ proposal: updated });
  }

  if (decision === 'undo') {
    if (proposal.hasIrreversible) {
      return NextResponse.json({ error: 'Irreversible proposals cannot be automatically undone.' }, { status: 409 });
    }
    // Atomically claim the proposal BEFORE rolling back live records (prevents concurrent double-undo)
    const claimed = await prisma.proposal.updateMany({
      where: { id: proposal.id, workspaceId: ws.workspaceId, status: { in: ['applied', 'partially_applied'] } },
      data: { status: 'undoing' },
    });
    if (claimed.count === 0) {
      return NextResponse.json({ error: 'Only applied proposals can be undone.' }, { status: 409 });
    }
    const existingActions = Array.isArray(proposal.actionsJson)
      ? (proposal.actionsJson as ProposalActionRecord[])
      : [];
    let rollbackRes: { updatedActions: ProposalActionRecord[]; revertedCount: number };
    try {
      rollbackRes = await rollbackProposalActions({
        workspaceId: ws.workspaceId,
        workspaceOwnerId: ws.ownerId,
        actorRole: ws.role,
        actions: existingActions,
      });
    } catch (err) {
      // Restore prior status so the user can retry undo safely
      await prisma.proposal.updateMany({
        where: { id: proposal.id, workspaceId: ws.workspaceId, status: 'undoing' },
        data: { status: proposal.status },
      });
      throw err;
    }
    const stillApplied = rollbackRes.updatedActions.some((a) => a.executionStatus === 'applied');
    const updated = await prisma.proposal.update({
      where: { id: proposal.id },
      data: {
        status: stillApplied ? 'partially_applied' : 'undone',
        undoneAt: stillApplied ? proposal.undoneAt : now,
        actionsJson: rollbackRes.updatedActions as any,
      },
    });
    await recordAuditEvent({
      workspaceId: ws.workspaceId,
      actorType: 'user',
      actorId: user.id,
      actorLabel: user.email,
      action: 'proposal.undone',
      resourceType: 'proposal',
      resourceId: proposal.id,
      after: { revertedCount: rollbackRes.revertedCount },
    });
    return NextResponse.json({ proposal: updated, revertedCount: rollbackRes.revertedCount });
  }

  if (decision === 'apply') {
    if (isAgentsKillSwitchActive()) {
      return NextResponse.json(
        { error: 'AI agents are temporarily disabled by workspace policy.', code: 'agents_disabled' },
        { status: 503 }
      );
    }
    if (proposal.status !== 'pending') {
      return NextResponse.json({ error: `Proposal is already ${proposal.status}.` }, { status: 409 });
    }
    if (proposal.expiresAt.getTime() < now.getTime()) {
      await prisma.proposal.updateMany({
        where: { id: proposal.id, status: 'pending' },
        data: { status: 'expired' },
      });
      return NextResponse.json({ error: 'Proposal has expired.' }, { status: 410 });
    }

    const actions = Array.isArray(proposal.actionsJson)
      ? (proposal.actionsJson as ProposalActionRecord[])
      : [];
    const validIds = new Set(actions.map((a) => String(a.actionId || a.id || '')).filter(Boolean));
    if (Array.isArray(body.selectedActionIds) && body.selectedActionIds.length === 0) {
      return NextResponse.json({ error: 'Select at least one action to apply.' }, { status: 400 });
    }
    const selected = Array.isArray(body.selectedActionIds)
      ? body.selectedActionIds.filter((aid) => validIds.has(aid))
      : Array.from(validIds);
    if (actions.length > 0 && selected.length === 0) {
      return NextResponse.json({ error: 'No valid action IDs selected.' }, { status: 400 });
    }

    const nextStatus = selected.length < actions.length ? 'partially_applied' : 'applied';
    const transitioned = await prisma.proposal.updateMany({
      where: { id: proposal.id, workspaceId: ws.workspaceId, status: 'pending', expiresAt: { gt: now } },
      data: { status: nextStatus, appliedAt: now, appliedByUserId: user.id },
    });
    if (transitioned.count === 0) {
      return NextResponse.json({ error: 'Proposal was already processed or expired.' }, { status: 409 });
    }
    const execRes = await executeProposalActions({
      workspaceId: ws.workspaceId,
      workspaceOwnerId: ws.ownerId,
      actorRole: ws.role,
      ownerTier: ws.ownerTier,
      actions,
      selectedIds: new Set(selected),
    });
    const updated = await prisma.proposal.update({
      where: { id: proposal.id },
      data: { actionsJson: execRes.updatedActions as any },
    });
    await recordAuditEvent({
      workspaceId: ws.workspaceId,
      actorType: 'user',
      actorId: user.id,
      actorLabel: user.email,
      action: 'proposal.applied',
      resourceType: 'proposal',
      resourceId: proposal.id,
      after: {
        status: nextStatus,
        selectedActionIds: selected,
        executedCount: execRes.executedCount,
        skippedCount: execRes.skippedCount,
      },
    });
    return NextResponse.json({
      proposal: updated,
      appliedActionIds: selected,
      executedCount: execRes.executedCount,
      skippedCount: execRes.skippedCount,
    });
  }

  return NextResponse.json({ error: 'Invalid decision. Use apply, reject, or undo.' }, { status: 400 });
});
