import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/**
 * GET /api/billing/grace-status
 * Returns active payment-failure / past_due grace state for the logged-in user
 * so the in-app reminder modal and slim banner can prompt renewal or annual lock-in.
 */
export async function GET() {
  const user = await getCurrentUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ active: false });
  }

  const [grace, sub] = await Promise.all([
    prisma.graceWindow.findFirst({
      where: {
        userId: user.id,
        status: 'active',
        reason: 'payment_failed',
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.subscription.findUnique({
      where: { userId: user.id },
      select: { planId: true, interval: true, status: true, currentPeriodEnd: true },
    }),
  ]);

  const isPastDue = sub?.status === 'past_due';
  if (!grace && !isPastDue) {
    return NextResponse.json({ active: false });
  }

  const nowMs = Date.now();
  const graceEndsAt = grace?.graceEndsAt || sub?.currentPeriodEnd || null;
  const endMs = graceEndsAt ? graceEndsAt.getTime() : nowMs;
  const remainingMs = Math.max(0, endMs - nowMs);
  const daysRemaining = Math.ceil(remainingMs / 86_400_000);
  const hoursRemaining = Math.ceil(remainingMs / 3_600_000);

  return NextResponse.json({
    active: true,
    id: grace?.id || `past_due_${user.id}`,
    fromPlan: grace?.fromPlan || sub?.planId || user.tier || 'pro',
    toPlan: grace?.toPlan || 'free',
    reason: grace?.reason || 'payment_failed',
    effectiveAt: grace?.effectiveAt?.toISOString() || null,
    graceEndsAt: graceEndsAt ? graceEndsAt.toISOString() : null,
    daysRemaining,
    hoursRemaining,
    interval: sub?.interval || 'monthly',
    isPastDue,
  });
}
