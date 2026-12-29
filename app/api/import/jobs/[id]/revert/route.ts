import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { recordAuditEvent, requireWorkspacePermission } from '@/lib/rbac/workspace';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * POST /api/import/jobs/[id]/revert
 * Archives all links created by a bulk ImportJob and marks the job reverted.
 */
export const POST = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'import/jobs/[id]/revert POST',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const perm = await requireWorkspacePermission(user.id, 'links:delete');
  if (!perm.ok) {
    return NextResponse.json({ error: perm.error }, { status: perm.status });
  }

  const { id } = await params;
  const job = await prisma.importJob.findFirst({
    where: { id, workspaceId: perm.ctx.workspaceId },
    include: {
      rows: {
        where: { targetId: { not: null }, targetTable: 'QrLink' },
        select: { targetId: true },
      },
    },
  });

  if (!job) {
    return NextResponse.json({ error: 'Import job not found' }, { status: 404 });
  }
  if (job.status === 'reverted') {
    return NextResponse.json({ ok: true, alreadyReverted: true, revertedCount: 0 });
  }
  if (job.status !== 'completed') {
    return NextResponse.json(
      { error: `Only completed import jobs can be reverted (current status: ${job.status}).` },
      { status: 409 }
    );
  }
  if (job.revertAvailableUntil && job.revertAvailableUntil.getTime() < Date.now()) {
    return NextResponse.json(
      { error: 'The 24-hour revert window for this import job has expired.' },
      { status: 410 }
    );
  }

  const createdIds = job.rows
    .map((r) => r.targetId)
    .filter((v): v is string => Boolean(v));

  const reverted = await prisma.$transaction(async (tx) => {
    const transitioned = await tx.importJob.updateMany({
      where: { id: job.id, workspaceId: perm.ctx.workspaceId, status: 'completed' },
      data: { status: 'reverted', revertedAt: new Date() },
    });
    if (transitioned.count !== 1) return false;
    if (createdIds.length > 0) {
      await tx.qrLink.updateMany({
        where: { id: { in: createdIds }, userId: perm.ctx.ownerId },
        data: { isArchived: true, published: false },
      });
    }
    return true;
  });

  if (!reverted) {
    return NextResponse.json({ ok: true, alreadyReverted: true, revertedCount: 0 });
  }

  await recordAuditEvent({
    workspaceId: perm.ctx.workspaceId,
    actorType: 'user',
    actorId: user.id,
    actorLabel: user.email,
    onBehalfOfUserId: user.id,
    action: 'import.reverted',
    resourceType: 'ImportJob',
    resourceId: job.id,
    after: { revertedCount: createdIds.length },
    ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
    userAgent: req.headers.get('user-agent'),
  }).catch(() => {});

  return NextResponse.json({ ok: true, revertedCount: createdIds.length });
});
