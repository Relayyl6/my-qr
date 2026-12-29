import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { recordAuditEvent } from '@/lib/rbac/workspace';
import { isAgentsKillSwitchActive } from '@/lib/ai/tool-registry';
import { executeProposalActions, type ProposalActionRecord } from '@/lib/agents/executeProposal';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/proposals/[id]/apply
 * Atomically transitions a pending, non-expired proposal while checking kill-switch & action IDs.
 */
export const POST = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/proposals/[id]/apply POST',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const auth = await resolveV1Auth(req, 'links:write');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  if (auth.actor.environment === 'sandbox') {
    return problemResponse({
      code: 'sandbox_restricted',
      title: 'Sandbox keys cannot apply live agent proposals',
      status: 403,
      detail: 'Use a live API key or session cookie to apply workspace proposals.',
    });
  }

  if (isAgentsKillSwitchActive()) {
    return problemResponse({
      code: 'forbidden',
      title: 'Agents disabled',
      status: 503,
      detail: 'AI agents are temporarily disabled by workspace policy.',
    });
  }

  const { id } = await params;
  const proposal = await prisma.proposal.findFirst({
    where: { id, workspaceId: auth.actor.workspaceId },
  });
  if (!proposal) {
    return problemResponse({
      code: 'not_found',
      title: 'Proposal not found',
      status: 404,
      detail: `Proposal "${id}" not found.`,
    });
  }

  const now = new Date();
  if (proposal.status !== 'pending') {
    return problemResponse({
      code: 'conflict',
      title: 'Proposal already finalized',
      status: 409,
      detail: `Proposal is already in status "${proposal.status}".`,
    });
  }
  if (proposal.expiresAt.getTime() <= now.getTime()) {
    await prisma.proposal.updateMany({ where: { id: proposal.id, status: 'pending' }, data: { status: 'expired' } });
    return problemResponse({
      code: 'conflict',
      title: 'Proposal expired',
      status: 410,
      detail: 'This proposal has expired and can no longer be applied.',
    });
  }

  const rawBody = await req.json().catch(() => null);
  const body = (rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody) ? rawBody : {}) as {
    selected_action_ids?: string[];
  };
  const allActions = Array.isArray(proposal.actionsJson)
    ? (proposal.actionsJson as Array<{ actionId?: string; id?: string }>)
    : [];
  const validIds = new Set(allActions.map((a) => a.actionId || a.id).filter(Boolean) as string[]);
  if (Array.isArray(body.selected_action_ids) && body.selected_action_ids.length === 0) {
    return problemResponse({
      code: 'validation_error',
      title: 'No actions selected',
      status: 422,
      detail: 'selected_action_ids cannot be empty. Omit the field to apply all actions.',
    });
  }
  const selectedIds = Array.isArray(body.selected_action_ids)
    ? body.selected_action_ids.filter((aid) => validIds.has(aid))
    : Array.from(validIds);

  if (allActions.length > 0 && selectedIds.length === 0) {
    return problemResponse({
      code: 'validation_error',
      title: 'No valid actions selected',
      status: 422,
      detail: 'selected_action_ids did not match any action in this proposal.',
    });
  }

  const nextStatus =
    allActions.length > 0 && selectedIds.length < allActions.length ? 'partially_applied' : 'applied';

  const transitioned = await prisma.proposal.updateMany({
    where: { id: proposal.id, workspaceId: auth.actor.workspaceId, status: 'pending', expiresAt: { gt: now } },
    data: {
      status: nextStatus,
      appliedAt: now,
      appliedByUserId: auth.actor.userId,
    },
  });
  if (transitioned.count === 0) {
    return problemResponse({
      code: 'conflict',
      title: 'Proposal already processed',
      status: 409,
      detail: 'Proposal was concurrently finalized or expired.',
    });
  }

  let execRes;
  try {
    execRes = await executeProposalActions({
      workspaceId: auth.actor.workspaceId,
      workspaceOwnerId: auth.actor.workspaceOwnerId,
      actorRole: auth.actor.role,
      ownerTier: auth.actor.tier,
      actorScopes: auth.actor.scopes,
      actions: allActions as ProposalActionRecord[],
      selectedIds: new Set(selectedIds),
    });
  } catch (err) {
    await prisma.proposal
      .update({
        where: { id: proposal.id },
        data: { status: 'pending', appliedAt: null, appliedByUserId: null },
      })
      .catch(() => {});
    throw err;
  }
  await prisma.proposal.update({
    where: { id: proposal.id },
    data: { actionsJson: execRes.updatedActions as any },
  });

  await recordAuditEvent({
    workspaceId: auth.actor.workspaceId,
    actorType: auth.actor.authType === 'session' ? 'user' : auth.actor.authType,
    actorId: auth.actor.apiKeyId || auth.actor.oauthTokenId || auth.actor.userId,
    actorLabel: auth.actor.apiKeyId ? `api_key:${auth.actor.apiKeyId.slice(-6)}` : auth.actor.userId,
    action: 'proposal.applied',
    resourceType: 'proposal',
    ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
    userAgent: req.headers.get('user-agent'),
    resourceId: proposal.id,
    after: {
      status: nextStatus,
      selectedActionIds: selectedIds,
      executedCount: execRes.executedCount,
      skippedCount: execRes.skippedCount,
    },
  });

  return NextResponse.json({
    data: {
      id: proposal.id,
      status: nextStatus,
      applied_action_ids: selectedIds,
      executed_count: execRes.executedCount,
      skipped_count: execRes.skippedCount,
      applied_at: now.toISOString(),
    },
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
