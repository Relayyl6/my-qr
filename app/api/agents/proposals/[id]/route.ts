import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ensureActiveWorkspace, recordAuditEvent, requireWorkspacePermission } from '@/lib/rbac/workspace';

export const dynamic = 'force-dynamic';

/**
 * POST /api/agents/proposals/[id] (Workstream AE)
 * Applies (full or partial via `selectedActionIds`), rejects, or undoes a persisted Proposal.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
    const updated = await prisma.proposal.update({
      where: { id: proposal.id },
      data: { status: 'rejected' },
    });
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
    if (proposal.status !== 'applied' && proposal.status !== 'partially_applied') {
      return NextResponse.json({ error: 'Only applied proposals can be undone.' }, { status: 409 });
    }
    if (proposal.hasIrreversible) {
      return NextResponse.json({ error: 'Irreversible proposals cannot be automatically undone.' }, { status: 409 });
    }
    const updated = await prisma.proposal.update({
      where: { id: proposal.id },
      data: { status: 'undone', undoneAt: now },
    });
    await recordAuditEvent({
      workspaceId: ws.workspaceId,
      actorType: 'user',
      actorId: user.id,
      actorLabel: user.email,
      action: 'proposal.undone',
      resourceType: 'proposal',
      resourceId: proposal.id,
    });
    return NextResponse.json({ proposal: updated });
  }

  if (decision === 'apply') {
    if (proposal.status !== 'pending') {
      return NextResponse.json({ error: `Proposal is already ${proposal.status}.` }, { status: 409 });
    }
    if (proposal.expiresAt.getTime() < now.getTime()) {
      await prisma.proposal.update({ where: { id: proposal.id }, data: { status: 'expired' } });
      return NextResponse.json({ error: 'Proposal has expired.' }, { status: 410 });
    }

    const actions = Array.isArray(proposal.actionsJson)
      ? (proposal.actionsJson as Array<{ actionId: string }>)
      : [];
    const selected = Array.isArray(body.selectedActionIds) && body.selectedActionIds.length > 0
      ? body.selectedActionIds
      : actions.map((a) => a.actionId);

    const nextStatus = selected.length < actions.length ? 'partially_applied' : 'applied';
    const updated = await prisma.proposal.update({
      where: { id: proposal.id },
      data: {
        status: nextStatus,
        appliedAt: now,
      },
    });
    await recordAuditEvent({
      workspaceId: ws.workspaceId,
      actorType: 'user',
      actorId: user.id,
      actorLabel: user.email,
      action: 'proposal.applied',
      resourceType: 'proposal',
      resourceId: proposal.id,
      after: { status: nextStatus, selectedActionIds: selected },
    });
    return NextResponse.json({ proposal: updated, appliedActionIds: selected });
  }

  return NextResponse.json({ error: 'Invalid decision. Use apply, reject, or undo.' }, { status: 400 });
}
