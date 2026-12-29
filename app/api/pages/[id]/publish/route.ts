import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, isPlatformAdminEmail } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { requireWorkspacePermission } from '@/lib/rbac/workspace';
import { FREE_TRIAL_DAYS } from '@/lib/lifecycle/publication';
import { checkEntitlement, normalizeActorTier } from '@/lib/entitlements';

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
  const perm = await requireWorkspacePermission(user.id, 'pages:write');
  if (!perm.ok) {
    return NextResponse.json({ error: perm.error }, { status: perm.status });
  }
  const ws = perm.ctx;
  const tier = normalizeActorTier(ws.ownerTier);
  const ownerIsAdmin = isPlatformAdminEmail(user.email) && ws.ownerId === user.id;
  const isPaid = ownerIsAdmin || ['pro', 'plus', 'ultra'].includes(tier);
  const now = new Date();

  const page = await prisma.page.findFirst({
    where: {
      id,
      workspaceId: ws.workspaceId,
    },
  });

  if (!page) {
    return NextResponse.json({ error: 'Page not found' }, { status: 404 });
  }
  if (page.publicationState === 'archived') {
    return NextResponse.json({ error: 'Archived pages must be restored before publishing.' }, { status: 409 });
  }

  if (isPaid) {
    const liveCount = await prisma.page.count({
      where: {
        workspaceId: ws.workspaceId,
        id: { not: page.id },
        publicationState: { in: ['live_paid', 'live_free', 'live_extension'] },
      },
    });
    const entCheck = checkEntitlement(
      { tier, isAdmin: ownerIsAdmin },
      'pages_live',
      liveCount + 1,
      { mode: 'create' }
    );
    if (!entCheck.allowed) {
      return NextResponse.json(
        {
          error: `Your ${tier.toUpperCase()} plan allows up to ${entCheck.limit} live pages.`,
          code: 'limit_reached',
          limit: entCheck.limit,
        },
        { status: 402 }
      );
    }
    const updated = await prisma.page.update({
      where: { id: page.id },
      data: {
        publicationState: 'live_paid',
        publishedDoc: page.doc as any,
        pausedAt: null,
        publishedAt: page.publishedAt ?? now,
        firstPublishedAt: page.firstPublishedAt ?? now,
        docVersion: { increment: 1 },
      },
    });
    return NextResponse.json({ page: updated, mode: 'live_paid' });
  }

  // Free account: check FreePublishLedger (1 free 30-day trial per workspace owner)
  const existingLedger = await prisma.freePublishLedger.findUnique({
    where: { userId: ws.ownerId },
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
  const effectiveEnd = existingLedger?.extensionEndsAt ?? freeEndsAt;
  if (existingLedger && effectiveEnd.getTime() <= now.getTime()) {
    return NextResponse.json(
      {
        error: existingLedger.extensionUsed
          ? 'Your 30-day free trial and 5-day extension have ended. Upgrade to Pro to bring this page back live.'
          : 'Your 30-day free trial has ended. Extend by 5 days or upgrade to Pro.',
        code: 'trial_expired',
        canExtend: !existingLedger.extensionUsed,
        upgradeUrl: '/pricing?plan=pro',
      },
      { status: 402 }
    );
  }

  let updated;
  try {
    updated = await prisma.$transaction(async (tx) => {
      if (!existingLedger) {
        await tx.freePublishLedger.create({
          data: {
            userId: ws.ownerId,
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
          publicationState: existingLedger?.extensionUsed ? 'live_extension' : 'live_free',
          publishedDoc: page.doc as any,
          pausedAt: null,
          publishedAt: page.publishedAt ?? now,
          firstPublishedAt: page.firstPublishedAt ?? now,
          freeEndsAt,
          docVersion: { increment: 1 },
        },
      });
    });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      return NextResponse.json(
        {
          error: 'Your 30-day free business page trial has already been used. Upgrade to Pro to publish.',
          code: 'trial_already_used',
          upgradeUrl: '/pricing?plan=pro',
        },
        { status: 402 }
      );
    }
    throw err;
  }

  return NextResponse.json({
    page: updated,
    mode: updated.publicationState,
    freeEndsAt: effectiveEnd.toISOString(),
  });
}
