import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ENTITLEMENTS, normalizeActorTier, type ActorTier } from '@/lib/entitlements';
import { GRACE_DAYS, RETENTION_DAYS, GRACE_COOLDOWN_WINDOW_DAYS } from '@/lib/lifecycle/grace';

export const dynamic = 'force-dynamic';

/**
 * POST /api/billing/plan-change (Workstream Z)
 * Previews or executes a downgrade with 30-day GraceWindow + 90-day anti-cycling rule.
 * Printed QR redirects never stop working.
 */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    targetTier?: string;
    confirm?: boolean;
  };

  const targetTier = String(body.targetTier || 'free').toLowerCase() as ActorTier;
  if (!['free', 'pro', 'plus', 'ultra'].includes(targetTier)) {
    return NextResponse.json({ error: 'Invalid target tier' }, { status: 400 });
  }

  const currentTier = normalizeActorTier(user.tier);
  const now = new Date();
  const targetEnt = ENTITLEMENTS[targetTier];
  const currentEnt = ENTITLEMENTS[currentTier];
  const TIER_RANK: Record<ActorTier, number> = { anonymous: 0, free: 1, pro: 2, plus: 3, ultra: 4 };

  const [linksCount, domainsCount, pagesCount] = await Promise.all([
    prisma.qrLink.count({ where: { userId: user.id, isArchived: false } }),
    prisma.customDomain.count({ where: { userId: user.id } }),
    prisma.page.count({ where: { createdById: user.id } }),
  ]);

  const overLimits = {
    links: targetEnt.links_total !== null ? Math.max(0, linksCount - targetEnt.links_total) : 0,
    customDomains: targetEnt.custom_domains !== null ? Math.max(0, domainsCount - targetEnt.custom_domains) : 0,
    pages: targetEnt.pages_live !== null ? Math.max(0, pagesCount - targetEnt.pages_live) : 0,
  };

  const recentGraceCutoff = new Date(now.getTime() - GRACE_COOLDOWN_WINDOW_DAYS * 86_400_000);
  const recentGrace = await prisma.graceWindow.findFirst({
    where: { userId: user.id, effectiveAt: { gte: recentGraceCutoff } },
    orderBy: { effectiveAt: 'desc' },
  });

  if (!body.confirm) {
    return NextResponse.json({
      preview: true,
      fromTier: currentTier,
      toTier: targetTier,
      graceDays: recentGrace ? 0 : GRACE_DAYS,
      antiCyclingActive: Boolean(recentGrace),
      overLimits,
      usage: {
        links: linksCount,
        customDomains: domainsCount,
        pages: pagesCount,
      },
      limits: {
        links: currentEnt.links_total,
        customDomains: currentEnt.custom_domains,
        pages: currentEnt.pages_live,
        seats: currentEnt.workspace_seats,
        aiBudgetUsd: Number((currentEnt.ai_credits_monthly_cents / 100).toFixed(2)),
      },
      printedQrProtected: true,
    });
  }

  if (TIER_RANK[targetTier] > TIER_RANK[currentTier]) {
    return NextResponse.json(
      { error: 'Upgrades require checkout via /pricing.', upgradeUrl: `/pricing?plan=${targetTier}` },
      { status: 403 }
    );
  }

  const graceEndsAt = new Date(now.getTime() + (recentGrace ? 0 : GRACE_DAYS) * 86_400_000);
  const retentionEndsAt = new Date(graceEndsAt.getTime() + RETENTION_DAYS * 86_400_000);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { tier: targetTier },
    });

    const hasOverLimit =
      overLimits.links > 0 || overLimits.customDomains > 0 || overLimits.pages > 0;
    if (hasOverLimit && currentTier !== targetTier) {
      await tx.graceWindow.create({
        data: {
          userId: user.id,
          fromPlan: currentTier,
          toPlan: targetTier,
          reason: 'user_downgrade',
          effectiveAt: now,
          graceEndsAt,
          retentionEndsAt,
          status: recentGrace ? 'ended' : 'active',
        },
      });
    }
  });

  return NextResponse.json({
    ok: true,
    fromTier: currentTier,
    toTier: targetTier,
    graceEndsAt: graceEndsAt.toISOString(),
    printedQrProtected: true,
  });
}
