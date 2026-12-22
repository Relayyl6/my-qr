import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/imports/[id]/undo (Appendix E10)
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
    where: { id, userId: auth.actor.userId },
    include: { rows: { where: { targetId: { not: null } }, select: { targetId: true } } },
  });
  if (!job) {
    return problemResponse({ code: 'not_found', title: 'Import job not found', status: 404, detail: `Import "${id}" not found.` });
  }
  if (job.status === 'reverted') {
    return NextResponse.json({
      data: { id: job.id, status: 'reverted', reverted_count: 0 },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    });
  }

  const targetIds = job.rows.map((r) => r.targetId).filter((v): v is string => Boolean(v));
  await prisma.$transaction(async (tx) => {
    if (targetIds.length > 0) {
      await tx.qrLink.updateMany({
        where: { id: { in: targetIds }, userId: auth.actor.userId },
        data: { isArchived: true, published: false },
      });
    }
    await tx.importJob.update({
      where: { id: job.id },
      data: { status: 'reverted', revertedAt: new Date() },
    });
  });

  return NextResponse.json({
    data: { id: job.id, status: 'reverted', reverted_count: targetIds.length },
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
}
