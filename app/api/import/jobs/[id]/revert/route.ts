import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/**
 * POST /api/import/jobs/[id]/revert (Workstream M)
 * Archives all links created by a bulk ImportJob and marks the job reverted.
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const job = await prisma.importJob.findFirst({
    where: { id, userId: user.id },
    include: {
      rows: {
        where: { targetId: { not: null } },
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
  if (job.revertAvailableUntil && job.revertAvailableUntil.getTime() < Date.now()) {
    return NextResponse.json(
      { error: 'The 24-hour revert window for this import job has expired.' },
      { status: 410 }
    );
  }

  const createdIds = job.rows
    .map((r) => r.targetId)
    .filter((v): v is string => Boolean(v));

  await prisma.$transaction(async (tx) => {
    if (createdIds.length > 0) {
      await tx.qrLink.updateMany({
        where: { id: { in: createdIds }, userId: user.id },
        data: { isArchived: true, published: false },
      });
    }
    await tx.importJob.update({
      where: { id: job.id },
      data: { status: 'reverted', revertedAt: new Date() },
    });
  });

  return NextResponse.json({ ok: true, revertedCount: createdIds.length });
}
