import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/imports/[id]/apply
 * Marks a reviewed import job ready/completed idempotently.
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
  const job = await prisma.importJob.findFirst({
    where: { id, workspaceId: auth.actor.workspaceId },
  });
  if (!job) {
    return problemResponse({ code: 'not_found', title: 'Import job not found', status: 404, detail: `Import "${id}" not found.` });
  }

  if (job.status === 'completed') {
    return NextResponse.json({
      data: { id: job.id, status: job.status, created_count: job.createdCount, failed_count: job.failedCount },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    });
  }

  if (job.status !== 'draft' && job.status !== 'pending' && job.status !== 'validated') {
    return problemResponse({
      code: 'conflict',
      title: 'Import job cannot be applied',
      status: 409,
      detail: `Import job in status "${job.status}" cannot be applied.`,
    });
  }

  const transitioned = await prisma.importJob.updateMany({
    where: { id: job.id, status: job.status },
    data: {
      status: 'completed',
      completedAt: job.completedAt ?? new Date(),
      revertAvailableUntil: job.revertAvailableUntil ?? new Date(Date.now() + 24 * 3_600_000),
    },
  });
  if (transitioned.count === 0) {
    return problemResponse({
      code: 'conflict',
      title: 'Import job state changed',
      status: 409,
      detail: 'Import job was updated concurrently.',
    });
  }

  return NextResponse.json({
    data: { id: job.id, status: 'completed', created_count: job.createdCount, failed_count: job.failedCount },
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
}
