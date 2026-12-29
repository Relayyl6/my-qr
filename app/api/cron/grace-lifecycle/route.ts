import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ENTITLEMENTS, normalizeActorTier } from '@/lib/entitlements';
import { isPlatformAdminEmail } from '@/lib/auth';
import { sendEmail } from '@/lib/email/send';
import { APP_URL } from '@/lib/config';
import {
  buildGraceNoticeEmail,
  getDueGraceNotices,
  getDuePaymentFailureNotices,
  type GraceReason,
} from '@/lib/lifecycle/grace';
import type { PlanTier } from '@/lib/plans';

export const dynamic = 'force-dynamic';

/**
 * GET /api/cron/grace-lifecycle
 * 1) Sends due reminder emails across active GraceWindows (10-day consistent schedule for
 *    `payment_failed`, 30-day schedule for user downgrades/cancellations), persisting
 *    `noticesSent` idempotently.
 * 2) Ends expired GraceWindows, downgrades non-admin users to target plan (Free),
 *    syncs AI budgets, marks past_due subscriptions canceled, freezes over-limit
 *    secondary resources, and sends the downgrade confirmation email — while
 *    guaranteeing printed QR links ALWAYS keep redirecting (never frozen/deleted).
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const auth = req.headers.get('authorization') || '';
  const expected = `Bearer ${cronSecret}`;
  const ok =
    auth.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(auth), Buffer.from(expected));
  if (!ok) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const now = new Date();
  let remindersSent = 0;

  // Phase A: Active windows — send due reminders idempotently
  const activeWindows = await prisma.graceWindow.findMany({
    where: { status: 'active', graceEndsAt: { gt: now } },
    include: { user: { select: { id: true, email: true, name: true } } },
    take: 100,
  });

  for (const gw of activeWindows) {
    const existingNotices = Array.isArray(gw.noticesSent)
      ? (gw.noticesSent as Array<{ key: string; at: string }>)
      : [];
    const graceObj = {
      id: gw.id,
      accountId: gw.userId,
      fromPlan: (gw.fromPlan as PlanTier) || 'pro',
      toPlan: (gw.toPlan as PlanTier) || 'free',
      reason: gw.reason as GraceReason,
      effectiveAt: gw.effectiveAt.toISOString(),
      graceEndsAt: gw.graceEndsAt.toISOString(),
      retentionEndsAt: gw.retentionEndsAt.toISOString(),
      status: 'active' as const,
      keepSelections: {},
      noticesSent: existingNotices,
    };

    const dueKeys =
      gw.reason === 'payment_failed'
        ? getDuePaymentFailureNotices(graceObj, now)
        : getDueGraceNotices(graceObj, now);

    if (dueKeys.length === 0) continue;

    // Send only the latest due notice in a single run so users never receive duplicate backlogged blasts
    const latestKey = dueKeys[dueKeys.length - 1];
    let emailDelivered = false;
    if (gw.user?.email) {
      const emailPayload = buildGraceNoticeEmail({
        recipientName: gw.user.name,
        fromPlan: gw.fromPlan,
        reason: gw.reason,
        noticeKey: latestKey,
        graceEndsAt: gw.graceEndsAt,
        appUrl: APP_URL,
      });
      try {
        const res = await sendEmail({
          to: gw.user.email,
          subject: emailPayload.subject,
          html: emailPayload.html,
          text: emailPayload.text,
        });
        emailDelivered = Boolean(res?.success);
        if (emailDelivered) {
          remindersSent += 1;
        } else {
          console.warn('[grace-lifecycle] Reminder email returned failure:', res?.error);
        }
      } catch (err) {
        console.warn('[grace-lifecycle] Failed sending reminder email:', err);
      }
    }

    // Only persist notice keys once delivery succeeds (so transient SMTP failures retry next run)
    if (!emailDelivered && gw.user?.email) continue;
    const updatedNotices = [
      ...existingNotices,
      ...dueKeys.map((key) => ({ key, at: now.toISOString() })),
    ];
    await prisma.graceWindow.update({
      where: { id: gw.id },
      data: { noticesSent: updatedNotices as any },
    });
  }

  // Phase B: Expired windows — downgrade automatically to target plan (Free)
  const expiredWindows = await prisma.graceWindow.findMany({
    where: { status: 'active', graceEndsAt: { lte: now } },
    include: { user: { select: { id: true, email: true, name: true } } },
    take: 100,
  });

  let endedCount = 0;
  for (const gw of expiredWindows) {
    const toTier = normalizeActorTier(gw.toPlan);
    const targetEnt = ENTITLEMENTS[toTier];

    const ended = await prisma.$transaction(async (tx) => {
      const claim = await tx.graceWindow.updateMany({
        where: { id: gw.id, status: 'active' },
        data: { status: 'ended', freezeAppliedAt: now },
      });
      if (claim.count !== 1) return false;

      if (!isPlatformAdminEmail(gw.user?.email)) {
        await tx.user.update({
          where: { id: gw.userId },
          data: { tier: toTier },
        });
        await tx.aiCredit.updateMany({
          where: { userId: gw.userId },
          data: { monthlyLimitUsd: Number((targetEnt.ai_credits_monthly_cents / 100).toFixed(2)) },
        });
        await tx.subscription.updateMany({
          where: { userId: gw.userId, status: { in: ['past_due', 'trialing'] } },
          data: { status: 'canceled', cancelAtPeriodEnd: false },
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

        // Freeze excess non-owner workspace members beyond target seat cap
        const ownedWorkspaces = await tx.workspace.findMany({
          where: { ownerId: gw.userId },
          select: { id: true },
        });
        for (const ws of ownedWorkspaces) {
          const activeMembers = await tx.workspaceMember.findMany({
            where: { workspaceId: ws.id, frozenAt: null, role: { not: 'owner' } },
            orderBy: { joinedAt: 'asc' },
            select: { id: true },
          });
          const allowedNonOwners = Math.max(0, targetEnt.workspace_seats - 1);
          const excessMembers = activeMembers.slice(allowedNonOwners).map((m) => m.id);
          if (excessMembers.length > 0) {
            await tx.workspaceMember.updateMany({
              where: { id: { in: excessMembers } },
              data: { frozenAt: now },
            });
          }
        }
      }

      // INVARIANT: QrLink redirects are NEVER paused or deleted here.
      return true;
    });

    if (ended) {
      endedCount += 1;
      if (gw.user?.email) {
        const finalEmail = buildGraceNoticeEmail({
          recipientName: gw.user.name,
          fromPlan: gw.fromPlan,
          reason: gw.reason,
          noticeKey: 'downgraded',
          graceEndsAt: gw.graceEndsAt,
          appUrl: APP_URL,
          isDowngraded: true,
        });
        await sendEmail({
          to: gw.user.email,
          subject: finalEmail.subject,
          html: finalEmail.html,
          text: finalEmail.text,
        }).catch(() => {});
      }
    }
  }

  return NextResponse.json({ ok: true, remindersSent, endedCount });
}
