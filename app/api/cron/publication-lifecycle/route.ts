import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isPlatformAdminEmail } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * GET /api/cron/publication-lifecycle (Workstream Y)
 * Transitions expired free-trial pages to `paused_paywall` (preserving all user data).
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization');
  if (!cronSecret || auth !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const now = new Date();
  const expiredLedgers = await prisma.freePublishLedger.findMany({
    where: {
      trialItemId: { not: null },
      OR: [
        { extensionUsed: false, freeEndsAt: { lte: now } },
        { extensionUsed: true, extensionEndsAt: { lte: now } },
      ],
    },
    include: { user: { select: { id: true, email: true, tier: true } } },
    take: 200,
  });

  let pausedCount = 0;
  for (const ledger of expiredLedgers) {
    if (!ledger.trialItemId) continue;
    if (isPlatformAdminEmail(ledger.user.email)) continue;
    const tier = (ledger.user.tier || 'free').toLowerCase();
    if (tier !== 'free') continue; // Paid users stay live

    const res = await prisma.page.updateMany({
      where: {
        id: ledger.trialItemId,
        publicationState: { in: ['live_free', 'live_extension'] },
      },
      data: {
        publicationState: 'paused_paywall',
      },
    });
    if (res.count > 0) {
      pausedCount += res.count;
      await prisma.publicationNoticeLog
        .create({
          data: {
            userId: ledger.userId,
            itemId: ledger.trialItemId,
            noticeKey: 'trial_paused_paywall',
          },
        })
        .catch(() => {});
    }
  }

  return NextResponse.json({ ok: true, checked: expiredLedgers.length, pausedCount });
}
