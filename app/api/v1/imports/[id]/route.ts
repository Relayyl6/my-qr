import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/imports/[id] (Appendix E10)
 */
export const GET = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/imports/[id] GET',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const auth = await resolveV1Auth(req, 'links:read');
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
    include: { rows: { orderBy: { rowNumber: 'asc' }, take: 200 } },
  });
  if (!job) {
    return problemResponse({ code: 'not_found', title: 'Import job not found', status: 404, detail: `Import "${id}" not found.` });
  }
  const jobEnv = ((job.options as { environment?: string } | null)?.environment || 'live') as 'live' | 'sandbox';
  if (jobEnv !== auth.actor.environment) {
    return problemResponse({ code: 'not_found', title: 'Import job not found', status: 404, detail: `Import "${id}" not found in ${auth.actor.environment}.` });
  }

  return NextResponse.json({
    data: {
      id: job.id,
      kind: job.kind,
      mode: job.mode,
      status: job.status,
      total_rows: job.totalRows,
      created_count: job.createdCount,
      failed_count: job.failedCount,
      rows: job.rows.map((r) => ({
        row_number: r.rowNumber,
        action: r.action,
        status: r.status,
        target_id: r.targetId,
        errors: r.errors,
      })),
    },
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
