import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { FREE_TRIAL_DAYS } from '@/lib/lifecycle/publication';

export const dynamic = 'force-dynamic';

/**
 * POST /api/pages/[id]/publish (Workstream Y)
 * Publishes a Page or MicroSaasItem:
 * - Paid tiers (Pro/Plus/Ultra) publish immediately as `live_paid`.
 * - Free tier uses its 1x 30-day FreePublishLedger trial (`live_free`) if unused,
 *   otherwise returns 402 upgrade_required without deleting the draft.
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
  const tier = (user.tier || 'free').toLowerCase();
  const isPaid = ['pro', 'plus', 'ultra'].includes(tier);
  const now = new Date();

  const page = await prisma.page.findFirst({
    where: { id, createdById: user.id },
  });

  if (!page) {
    return NextResponse.json({ error: 'Page not found' }, { status: 404 });
  }

  if (isPaid) {
    const updated = await prisma.page.update({
      where: { id: page.id },
      data: {
        publicationState: 'live_paid',
        publishedAt: page.publishedAt ?? now,
        firstPublishedAt: page.firstPublishedAt ?? now,
        docVersion: { increment: 1 },
      },
    });
    return NextResponse.json({ page: updated, mode: 'live_paid' });
  }

  // Free account: check FreePublishLedger (1 free 30-day trial per account)
  const existingLedger = await prisma.freePublishLedger.findUnique({
    where: { userId: user.id },
  });

  if (existingLedger && existingLedger.trialItemId !== page.id) {
    return NextResponse.json(
      {
        error: 'Your 30-day free business page trial has already been used. Upgrade to Pro to publish.',
        code: 'trial_already_used',
        upgradeUrl: '/pricing?plan=pro',
      },
      { status: 402 }
    );
  }

  const freeEndsAt = existingLedger?.freeEndsAt ?? new Date(now.getTime() + FREE_TRIAL_DAYS * 86_400_000);
  if (existingLedger && freeEndsAt.getTime() <= now.getTime() && !existingLedger.extensionEndsAt) {
    return NextResponse.json(
      {
        error: 'Your 30-day free trial has ended. Extend by 5 days or upgrade to Pro.',
        code: 'trial_expired',
        canExtend: !existingLedger.extensionUsed,
        upgradeUrl: '/pricing?plan=pro',
      },
      { status: 402 }
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (!existingLedger) {
      await tx.freePublishLedger.create({
        data: {
          userId: user.id,
          trialItemId: page.id,
          trialItemKind: page.kind,
          firstPublishedAt: now,
          freeEndsAt,
        },
      });
    }
    return tx.page.update({
      where: { id: page.id },
      data: {
        publicationState: 'live_free',
        publishedAt: page.publishedAt ?? now,
        firstPublishedAt: page.firstPublishedAt ?? now,
        freeEndsAt,
        docVersion: { increment: 1 },
      },
    });
  });

  return NextResponse.json({
    page: updated,
    mode: 'live_free',
    freeEndsAt: freeEndsAt.toISOString(),
  });
}
