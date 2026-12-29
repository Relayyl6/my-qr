import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, isPlatformAdminEmail } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ENTITLEMENTS, type ActorTier } from '@/lib/entitlements';
import { GRACE_DAYS, RETENTION_DAYS, GRACE_COOLDOWN_WINDOW_DAYS } from '@/lib/lifecycle/grace';
import { recordAuditEvent, requireWorkspacePermission } from '@/lib/rbac/workspace';
import { stripe } from '@/lib/stripe';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * POST /api/billing/plan-change
 * Previews or executes a downgrade with 30-day GraceWindow + 90-day anti-cycling rule.
 * Printed QR redirects never stop working.
 */
export const POST = withProblemHandler('billing/plan-change POST', async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const perm = await requireWorkspacePermission(user.id, 'billing:manage');
  if (!perm.ok) {
    return NextResponse.json({ error: perm.error }, { status: perm.status });
  }

  const body = (await req.json().catch(() => ({}))) as {
    targetTier?: string;
    confirm?: boolean;
  };

  const targetTier = String(body.targetTier || 'free').toLowerCase() as ActorTier;
  if (!['free', 'pro', 'plus', 'ultra'].includes(targetTier)) {
    return NextResponse.json({ error: 'Invalid target tier' }, { status: 400 });
  }

  const owner = await prisma.user.findUnique({
    where: { id: perm.ctx.ownerId },
    select: { id: true, email: true, tier: true },
  });
  if (!owner) {
    return NextResponse.json({ error: 'Workspace owner not found' }, { status: 404 });
  }

  const currentTier = perm.ctx.ownerTier;
  const now = new Date();
  const targetEnt = ENTITLEMENTS[targetTier];
  const currentEnt = ENTITLEMENTS[currentTier];
  const TIER_RANK: Record<ActorTier, number> = { anonymous: 0, free: 1, pro: 2, plus: 3, ultra: 4 };

  const [linksCount, domainsCount, pagesCount, seatsCount] = await Promise.all([
    prisma.qrLink.count({ where: { userId: owner.id, environment: 'live', isArchived: false } }),
    prisma.customDomain.count({ where: { userId: owner.id } }),
    prisma.page.count({
      where: {
        workspaceId: perm.ctx.workspaceId,
        publicationState: { in: ['live_free', 'live_extension', 'live_paid'] },
      },
    }),
    prisma.workspaceMember.count({ where: { workspaceId: perm.ctx.workspaceId } }),
  ]);

  const overLimits = {
    links: targetEnt.links_total !== null ? Math.max(0, linksCount - targetEnt.links_total) : 0,
    customDomains: targetEnt.custom_domains !== null ? Math.max(0, domainsCount - targetEnt.custom_domains) : 0,
    pages: targetEnt.pages_live !== null ? Math.max(0, pagesCount - targetEnt.pages_live) : 0,
    seats: Math.max(0, seatsCount - targetEnt.workspace_seats),
  };

  const recentGraceCutoff = new Date(now.getTime() - GRACE_COOLDOWN_WINDOW_DAYS * 86_400_000);
  const recentGraces = await prisma.graceWindow.findMany({
    where: { userId: owner.id, graceEndsAt: { gte: recentGraceCutoff } },
    select: { effectiveAt: true, graceEndsAt: true, restoredAt: true },
  });
  const usedGraceDays = recentGraces.reduce((sum, gw) => {
    const startMs = Math.max(gw.effectiveAt.getTime(), recentGraceCutoff.getTime());
    const rawEnd = gw.restoredAt ? Math.min(gw.restoredAt.getTime(), gw.graceEndsAt.getTime()) : gw.graceEndsAt.getTime();
    const endMs = Math.min(rawEnd, now.getTime());
    return endMs > startMs ? sum + Math.ceil((endMs - startMs) / 86_400_000) : sum;
  }, 0);
  const remainingGraceDays = Math.max(0, GRACE_DAYS - usedGraceDays);

  if (!body.confirm) {
    return NextResponse.json({
      preview: true,
      fromTier: currentTier,
      toTier: targetTier,
      graceDays: remainingGraceDays,
      antiCyclingActive: remainingGraceDays < GRACE_DAYS,
      overLimits,
      usage: {
        links: linksCount,
        customDomains: domainsCount,
        pages: pagesCount,
        seats: seatsCount,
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

  if (isPlatformAdminEmail(owner.email) && targetTier !== 'ultra') {
    return NextResponse.json(
      { error: 'Platform administrator workspaces cannot be downgraded from Ultra.' },
      { status: 403 }
    );
  }

  if (TIER_RANK[targetTier] > TIER_RANK[currentTier]) {
    return NextResponse.json(
      { error: 'Upgrades require checkout via /pricing.', upgradeUrl: `/pricing?plan=${targetTier}` },
      { status: 403 }
    );
  }

  if (currentTier === targetTier) {
    return NextResponse.json(
      { error: `Workspace is already on the ${targetTier.toUpperCase()} plan.` },
      { status: 409 }
    );
  }

  if (targetTier !== 'free' && TIER_RANK[targetTier] < TIER_RANK[currentTier]) {
    return NextResponse.json(
      {
        error:
          'Paid-to-paid plan changes must be completed through your billing portal so recurring charges update immediately.',
        code: 'use_billing_portal',
      },
      { status: 409 }
    );
  }

  const graceEndsAt = new Date(now.getTime() + remainingGraceDays * 86_400_000);
  const retentionEndsAt = new Date(graceEndsAt.getTime() + RETENTION_DAYS * 86_400_000);
  const newAiLimitUsd = Number((targetEnt.ai_credits_monthly_cents / 100).toFixed(2));

  // Cancel active Stripe / Paystack recurring subscriptions when downgrading to Free.
  // If cancellation fails, abort and return 502 so we NEVER wipe subscription handles while still billing!
  if (targetTier === 'free') {
    const activeSub = await prisma.subscription
      .findUnique({ where: { userId: owner.id } })
      .catch(() => null);
    const ownerStripe = await prisma.user
      .findUnique({ where: { id: owner.id }, select: { stripeSubscriptionId: true } })
      .catch(() => null);

    const stripeSubId =
      ownerStripe?.stripeSubscriptionId ||
      (activeSub?.provider === 'stripe' ? activeSub.providerSubscriptionCode : null);

    if (stripeSubId && process.env.STRIPE_SECRET_KEY && !process.env.STRIPE_SECRET_KEY.includes('placeholder')) {
      try {
        await stripe.subscriptions.cancel(stripeSubId);
      } catch (err) {
        console.error('[plan-change] Stripe subscription cancel failed:', err);
        return NextResponse.json(
          { error: 'Could not cancel your active Stripe subscription right now. Please try again or use Billing Portal.' },
          { status: 502 }
        );
      }
    }

    if (
      activeSub?.provider === 'paystack' &&
      activeSub.providerSubscriptionCode &&
      activeSub.providerEmailToken &&
      process.env.PAYSTACK_SECRET_KEY &&
      !process.env.PAYSTACK_SECRET_KEY.includes('placeholder')
    ) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch('https://api.paystack.co/subscription/disable', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            code: activeSub.providerSubscriptionCode,
            token: activeSub.providerEmailToken,
          }),
          signal: controller.signal,
        });
        if (!res.ok) {
          return NextResponse.json(
            { error: 'Could not cancel your active Paystack subscription right now. Please try again or contact support.' },
            { status: 502 }
          );
        }
      } catch {
        return NextResponse.json(
          { error: 'Paystack subscription cancellation timed out. Please retry.' },
          { status: 502 }
        );
      } finally {
        clearTimeout(timer);
      }
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: owner.id },
      data: {
        tier: targetTier,
        ...(targetTier === 'free' ? { stripeSubscriptionId: null } : {}),
      },
    });

    if (targetTier === 'free') {
      await tx.subscription.updateMany({
        where: { userId: owner.id, status: { in: ['active', 'trialing', 'past_due'] } },
        data: { status: 'canceled', cancelAtPeriodEnd: false, scheduledDowngradePlan: null },
      });
    }

    await tx.aiCredit.upsert({
      where: { userId: owner.id },
      create: {
        userId: owner.id,
        monthlyLimitUsd: newAiLimitUsd,
        usedThisMonth: 0,
        resetAt: now,
      },
      update: {
        monthlyLimitUsd: newAiLimitUsd,
      },
    });

    const hasOverLimit =
      overLimits.links > 0 || overLimits.customDomains > 0 || overLimits.pages > 0 || overLimits.seats > 0;
    if (hasOverLimit) {
      await tx.graceWindow.create({
        data: {
          userId: owner.id,
          fromPlan: currentTier,
          toPlan: targetTier,
          reason: 'user_downgrade',
          effectiveAt: now,
          graceEndsAt,
          retentionEndsAt,
          status: remainingGraceDays === 0 ? 'ended' : 'active',
        },
      });
    }
  });

  await recordAuditEvent({
    workspaceId: perm.ctx.workspaceId,
    actorType: 'user',
    actorId: user.id,
    actorLabel: user.email,
    onBehalfOfUserId: user.id,
    action: 'billing.plan_downgraded',
    resourceType: 'Workspace',
    resourceId: perm.ctx.workspaceId,
    before: { tier: currentTier },
    after: { tier: targetTier, overLimits, graceEndsAt: graceEndsAt.toISOString() },
    ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
    userAgent: req.headers.get('user-agent'),
  }).catch(() => {});

  return NextResponse.json({
    ok: true,
    fromTier: currentTier,
    toTier: targetTier,
    graceEndsAt: graceEndsAt.toISOString(),
    printedQrProtected: true,
  });
});
