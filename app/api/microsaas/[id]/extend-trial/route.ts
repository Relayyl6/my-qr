import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { EXTENSION_DAYS, DAY_MS, type MicroSaasLifecycle } from '@/lib/lifecycle/publication';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * POST /api/microsaas/[id]/extend-trial
 * Grants a one-time 5-day extension on a free Business Profile (`menu`) or vCard (`vcard`).
 * Restores public access immediately while preserving all data.
 */
export const POST = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'microsaas/[id]/extend-trial POST',
  async (_req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const item = await prisma.microSaasItem.findUnique({ where: { id } });
    if (!item || item.userId !== user.id) {
      return NextResponse.json({ error: 'Resource not found.' }, { status: 404 });
    }
    if (item.type !== 'menu' && item.type !== 'vcard') {
      return NextResponse.json({ error: 'Trial extension applies to Business Profiles and vCards.' }, { status: 400 });
    }

    const spec = (item.spec && typeof item.spec === 'object' ? (item.spec as Record<string, any>) : {});
    const lc = (spec.lifecycle as Partial<MicroSaasLifecycle>) || {};
    const ledger = await prisma.freePublishLedger.findUnique({ where: { userId: user.id } });
    const matchesLedger = Boolean(ledger && ledger.trialItemId === item.id);

    if (lc.extensionUsed || (matchesLedger && ledger?.extensionUsed)) {
      return NextResponse.json(
        { error: 'The one-time 5-day extension has already been used.' },
        { status: 409 }
      );
    }

    const now = new Date();
    const baseEndMs = Math.max(
      lc.freeEndsAt ? Date.parse(lc.freeEndsAt) : 0,
      matchesLedger && ledger ? ledger.freeEndsAt.getTime() : 0,
      now.getTime()
    );
    const extensionEndsAt = new Date(baseEndMs + EXTENSION_DAYS * DAY_MS);

    const nextLifecycle: MicroSaasLifecycle = {
      state: 'live_extension',
      firstPublishedAt: lc.firstPublishedAt || (matchesLedger && ledger ? ledger.firstPublishedAt.toISOString() : now.toISOString()),
      freeEndsAt: lc.freeEndsAt || (matchesLedger && ledger ? ledger.freeEndsAt.toISOString() : now.toISOString()),
      extensionEndsAt: extensionEndsAt.toISOString(),
      extensionUsed: true,
      pausedAt: null,
      archivedAt: null,
    };

    const updated = await prisma.$transaction(async (tx) => {
      if (matchesLedger && ledger) {
        await tx.freePublishLedger.update({
          where: { id: ledger.id },
          data: {
            extensionUsed: true,
            extensionGrantedAt: now,
            extensionSource: 'self_service',
            extensionEndsAt,
          },
        });
      }
      return tx.microSaasItem.update({
        where: { id: item.id },
        data: {
          active: true,
          spec: { ...spec, lifecycle: nextLifecycle } as any,
        },
      });
    });

    if (item.type === 'menu') revalidatePath(`/m/${item.slug}`);
    if (item.type === 'vcard') revalidatePath(`/c/${item.slug}`);
    revalidatePath('/dashboard');

    return NextResponse.json({
      extended: true,
      extensionEndsAt: extensionEndsAt.toISOString(),
      item: updated,
    });
  }
);
