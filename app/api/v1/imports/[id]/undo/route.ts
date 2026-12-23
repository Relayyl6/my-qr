import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { recordAuditEvent } from '@/lib/rbac/workspace';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/imports/[id]/undo
 */
export const POST = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/imports/[id]/undo POST',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const auth = await resolveV1Auth(req, 'links:delete');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const { id } = await params;
  const job = await prisma.importJob.findFirst({
    where: { id, workspaceId: auth.actor.workspaceId },
    include: {
      rows: {
        where: { targetId: { not: null }, targetTable: 'QrLink' },
        select: { targetId: true },
      },
    },
  });
  if (!job) {
    return problemResponse({ code: 'not_found', title: 'Import job not found', status: 404, detail: `Import "${id}" not found.` });
  }
  const jobEnv = ((job.options as { environment?: string } | null)?.environment || 'live') as 'live' | 'sandbox';
  if (jobEnv !== auth.actor.environment) {
    return problemResponse({ code: 'not_found', title: 'Import job not found', status: 404, detail: `Import "${id}" not found in ${auth.actor.environment}.` });
  }
  if (job.status === 'reverted') {
    return NextResponse.json({
      data: { id: job.id, status: 'reverted', reverted_count: 0 },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    });
  }
  if (job.status !== 'completed') {
    return problemResponse({
      code: 'conflict',
      title: 'Import cannot be undone',
      status: 409,
      detail: `Only completed import jobs can be reverted (current status: ${job.status}).`,
    });
  }
  if (job.revertAvailableUntil && job.revertAvailableUntil.getTime() < Date.now()) {
    return problemResponse({
      code: 'conflict',
      title: 'Revert window expired',
      status: 410,
      detail: 'The 24-hour revert window for this import job has expired.',
    });
  }

  const targetIds = job.rows.map((r) => r.targetId).filter((v): v is string => Boolean(v));
  const reverted = await prisma.$transaction(async (tx) => {
    const transitioned = await tx.importJob.updateMany({
      where: { id: job.id, workspaceId: auth.actor.workspaceId, status: 'completed' },
      data: { status: 'reverted', revertedAt: new Date() },
    });
    if (transitioned.count !== 1) return false;
    if (targetIds.length > 0) {
      await tx.qrLink.updateMany({
        where: { id: { in: targetIds }, userId: auth.actor.workspaceOwnerId, environment: jobEnv },
        data: { isArchived: true, published: false },
      });
    }
    return true;
  });

  if (!reverted) {
    return NextResponse.json({
      data: { id: job.id, status: 'reverted', reverted_count: 0 },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    });
  }

  await recordAuditEvent({
    workspaceId: auth.actor.workspaceId,
    actorType: auth.actor.authType === 'session' ? 'user' : auth.actor.authType,
    actorId: auth.actor.apiKeyId || auth.actor.oauthTokenId || auth.actor.userId,
    actorLabel: auth.actor.authType,
    onBehalfOfUserId: auth.actor.userId,
    action: 'import.reverted',
    resourceType: 'ImportJob',
    resourceId: job.id,
    after: { revertedCount: targetIds.length },
    ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
    userAgent: req.headers.get('user-agent'),
  }).catch(() => {});

  return NextResponse.json({
    data: { id: job.id, status: 'reverted', reverted_count: targetIds.length },
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
