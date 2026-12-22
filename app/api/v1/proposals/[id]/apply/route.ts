import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/proposals/[id]/apply (Appendix E12)
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await resolveV1Auth(req, 'links:write');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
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

  if (proposal.status !== 'pending' && proposal.status !== 'partially_applied') {
    return problemResponse({
      code: 'conflict',
      title: 'Proposal already finalized',
      status: 409,
      detail: `Proposal is already in status "${proposal.status}".`,
    });
  }

  const body = (await req.json().catch(() => ({}))) as { selected_action_ids?: string[] };
  const allActions = Array.isArray(proposal.actionsJson) ? (proposal.actionsJson as Array<{ id?: string }>) : [];
  const selectedCount = Array.isArray(body.selected_action_ids)
    ? body.selected_action_ids.length
    : allActions.length;

  const nextStatus =
    allActions.length > 0 && selectedCount < allActions.length ? 'partially_applied' : 'applied';

  const updated = await prisma.proposal.update({
    where: { id: proposal.id },
    data: {
      status: nextStatus,
      appliedAt: new Date(),
      appliedByUserId: auth.actor.userId,
    },
  });

  return NextResponse.json({
    data: {
      id: updated.id,
      status: updated.status,
      applied_at: updated.appliedAt?.toISOString() ?? null,
    },
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
}
