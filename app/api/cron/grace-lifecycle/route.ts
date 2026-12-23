import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ENTITLEMENTS, type ActorTier } from '@/lib/entitlements';

export const dynamic = 'force-dynamic';

/**
 * GET /api/cron/grace-lifecycle (Workstream Z)
 * Ends expired 30-day GraceWindows and freezes over-limit secondary resources
 * while guaranteeing printed QR links ALWAYS keep redirecting (never frozen/deleted).
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization');
  if (!cronSecret || auth !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const now = new Date();
  const expiredWindows = await prisma.graceWindow.findMany({
    where: { status: 'active', graceEndsAt: { lte: now } },
    take: 100,
  });

  let endedCount = 0;
  for (const gw of expiredWindows) {
    const targetEnt = ENTITLEMENTS[(gw.toPlan as ActorTier) || 'free'] ?? ENTITLEMENTS.free;

    await prisma.$transaction(async (tx) => {
      await tx.graceWindow.update({
        where: { id: gw.id },
        data: { status: 'ended', freezeAppliedAt: now },
      });

      // Freeze excess custom domains beyond target plan limit (keep earliest)
      if (targetEnt.custom_domains !== null) {
        const domains = await tx.customDomain.findMany({
          where: { userId: gw.userId, frozenAt: null },
          orderBy: { createdAt: 'asc' },
          select: { id: true },
        });
        const excess = domains.slice(targetEnt.custom_domains).map((d) => d.id);
        if (excess.length > 0) {
          await tx.customDomain.updateMany({
            where: { id: { in: excess } },
            data: { frozenAt: now },
          });
        }
      }
      // INVARIANT (Workstream Z): QrLink redirects are NEVER paused or deleted here.
    });
    endedCount += 1;
  }

  return NextResponse.json({ ok: true, endedCount });
}
