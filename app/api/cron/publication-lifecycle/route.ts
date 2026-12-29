import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isPlatformAdminEmail } from '@/lib/auth';
import { APP_URL } from '@/lib/config';
import { sendEmail } from '@/lib/email/send';
import {
  buildLifecycleEmail,
  DAY_MS,
  PAUSE_RETENTION_DAYS,
  type LifecycleNoticeKey,
  type MicroSaasLifecycle,
} from '@/lib/lifecycle/publication';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function sendNoticeOnce(params: {
  userId: string;
  toEmail: string;
  itemId: string;
  itemTitle: string;
  itemKindLabel: string;
  manageUrl: string;
  noticeKey: LifecycleNoticeKey;
  daysLeft?: number;
}): Promise<boolean> {
  const existing = await prisma.publicationNoticeLog.findUnique({
    where: { itemId_noticeKey: { itemId: params.itemId, noticeKey: params.noticeKey } },
    select: { id: true },
  });
  if (existing) return false;

  const emailContent = buildLifecycleEmail({
    noticeKey: params.noticeKey,
    itemTitle: params.itemTitle,
    itemKindLabel: params.itemKindLabel,
    manageUrl: params.manageUrl,
    upgradeUrl: `${APP_URL}/pricing?plan=pro`,
    daysLeft: params.daysLeft,
  });

  const res = await sendEmail({
    to: params.toEmail,
    subject: emailContent.subject,
    html: emailContent.html,
    text: emailContent.text,
  }).catch((err) => {
    console.error(`[publication-lifecycle] email error (${params.noticeKey}):`, err);
    return { success: false as const };
  });

  // Only mark notice sent when SMTP actually delivered it so transient errors retry next run
  if (!res?.success) {
    return false;
  }

  await prisma.publicationNoticeLog
    .create({
      data: {
        userId: params.userId,
        itemId: params.itemId,
        noticeKey: params.noticeKey,
      },
    })
    .catch(() => {});

  return true;
}

/**
 * GET /api/cron/publication-lifecycle (Workstream Y)
 * Low-compute batched cron job using indexed timestamp lookups:
 * - Sends Day 20 / Day 25 / Day 28 reminders to the account sign-in email.
 * - Day 30 (no extension): dials back public access -> `paused_paywall` (preserves DB data) & sends 5-day extension email.
 * - Day 35 (post-extension): dials back public access -> `paused_paywall` & sends temp-suspension + ~90-day takedown email.
 * - Day +90 after pause: transitions to `archived` takedown & sends final takedown email.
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
  const nowMs = now.getTime();
  const tenDaysFromNow = new Date(nowMs + 10 * DAY_MS);

  // 1. Query only FreePublishLedger rows entering the last 10 days or already expired (indexed on freeEndsAt / extensionEndsAt)
  const ledgers = await prisma.freePublishLedger.findMany({
    where: {
      trialItemId: { not: null },
      user: { tier: 'free', isDeactivated: false },
      OR: [
        { extensionUsed: false, freeEndsAt: { lte: tenDaysFromNow } },
        { extensionUsed: true, extensionEndsAt: { lte: now } },
      ],
    },
    orderBy: { freeEndsAt: 'asc' },
    include: { user: { select: { id: true, email: true, tier: true, isDeactivated: true } } },
    take: 500,
  });

  let remindersSent = 0;
  let pausedCount = 0;
  let archivedCount = 0;

  for (const ledger of ledgers) {
    if (!ledger.trialItemId || ledger.user.isDeactivated) continue;
    if (isPlatformAdminEmail(ledger.user.email)) continue;
    const tier = (ledger.user.tier || 'free').toLowerCase();
    if (tier !== 'free') continue;

    const itemId = ledger.trialItemId;
    const isMenu = ledger.trialItemKind === 'menu';
    const isVcard = ledger.trialItemKind === 'vcard';
    const itemKindLabel = isMenu ? 'business profile' : isVcard ? 'digital contact card' : 'page';
    const manageUrl = isMenu
      ? `${APP_URL}/#workspace?section=menu`
      : isVcard
      ? `${APP_URL}/#workspace?section=vcard`
      : `${APP_URL}/pages`;

    const effectiveEndMs =
      ledger.extensionUsed && ledger.extensionEndsAt
        ? ledger.extensionEndsAt.getTime()
        : ledger.freeEndsAt.getTime();

    // Load resource title & state
    let itemTitle = 'Your page';
    let pausedAtMs: number | null = null;
    let currentState = 'live_free';

    if (isMenu || isVcard) {
      const m = await prisma.microSaasItem.findUnique({
        where: { id: itemId },
        select: { id: true, title: true, active: true, spec: true },
      });
      if (!m) {
        // Free-trial kind:'menu' Pages live in prisma.page instead of microSaasItem
        const p = await prisma.page.findUnique({
          where: { id: itemId },
          select: { id: true, title: true, slug: true, publicationState: true, pausedAt: true },
        });
        if (!p || p.publicationState === 'archived' || p.publicationState === 'live_paid') continue;
        const pPausedMs = p.pausedAt ? p.pausedAt.getTime() : null;
        if (!ledger.extensionUsed && nowMs < effectiveEndMs) {
          const daysLeft = Math.max(0, Math.ceil((effectiveEndMs - nowMs) / DAY_MS));
          const noticeKey: LifecycleNoticeKey | null =
            daysLeft <= 2 ? 'reminder_day_28' : daysLeft <= 5 ? 'reminder_day_25' : daysLeft <= 10 ? 'reminder_day_20' : null;
          if (noticeKey) {
            const sent = await sendNoticeOnce({ userId: ledger.userId, toEmail: ledger.user.email, itemId, itemTitle: p.title, itemKindLabel, noticeKey, daysLeft, manageUrl });
            if (sent) remindersSent++;
          }
          continue;
        }
        if (nowMs >= effectiveEndMs && !pPausedMs) {
          await prisma.page.update({ where: { id: p.id }, data: { publicationState: 'paused_paywall', pausedAt: now } });
          pausedCount++;
          await sendNoticeOnce({ userId: ledger.userId, toEmail: ledger.user.email, itemId, itemTitle: p.title, itemKindLabel, noticeKey: 'trial_paused_paywall', manageUrl });
          continue;
        }
        if (pPausedMs && nowMs - pPausedMs >= PAUSE_RETENTION_DAYS * DAY_MS) {
          await prisma.page.update({ where: { id: p.id }, data: { publicationState: 'archived' } });
          archivedCount++;
          await sendNoticeOnce({ userId: ledger.userId, toEmail: ledger.user.email, itemId, itemTitle: p.title, itemKindLabel, noticeKey: 'trial_takedown_90d', manageUrl });
        }
        continue;
      }
      itemTitle = m.title || itemKindLabel;
      const spec = (m.spec as Record<string, any>) || {};
      const lc = (spec.lifecycle as Partial<MicroSaasLifecycle>) || {};
      currentState = lc.state || (m.active ? 'live_free' : 'paused_paywall');
      pausedAtMs = lc.pausedAt ? Date.parse(lc.pausedAt) : null;

      // Active window reminders (Day 20, 25, 28)
      if (!ledger.extensionUsed && nowMs < effectiveEndMs) {
        const daysLeft = Math.max(0, Math.ceil((effectiveEndMs - nowMs) / DAY_MS));
        const noticeKey: LifecycleNoticeKey | null =
          daysLeft <= 2 ? 'reminder_day_28' : daysLeft <= 5 ? 'reminder_day_25' : daysLeft <= 10 ? 'reminder_day_20' : null;
        if (noticeKey) {
          const sent = await sendNoticeOnce({
            userId: ledger.userId,
            toEmail: ledger.user.email,
            itemId,
            itemTitle,
            itemKindLabel,
            manageUrl,
            noticeKey,
            daysLeft,
          });
          if (sent) remindersSent += 1;
        }
        continue;
      }

      // Expired: Day 30 or post-extension Day 35 -> paused_paywall
      if (currentState !== 'paused_paywall' && currentState !== 'archived') {
        const nextLc: MicroSaasLifecycle = {
          state: 'paused_paywall',
          firstPublishedAt: lc.firstPublishedAt || ledger.firstPublishedAt.toISOString(),
          freeEndsAt: ledger.freeEndsAt.toISOString(),
          extensionEndsAt: ledger.extensionEndsAt?.toISOString() ?? null,
          extensionUsed: ledger.extensionUsed,
          pausedAt: now.toISOString(),
          archivedAt: null,
        };
        await prisma.microSaasItem.update({
          where: { id: m.id },
          data: {
            active: false,
            spec: { ...spec, lifecycle: nextLc } as any,
          },
        });
        pausedCount += 1;
        const noticeKey: LifecycleNoticeKey = ledger.extensionUsed ? 'trial_suspended_90d' : 'trial_paused_paywall';
        const sent = await sendNoticeOnce({
          userId: ledger.userId,
          toEmail: ledger.user.email,
          itemId,
          itemTitle,
          itemKindLabel,
          manageUrl,
          noticeKey,
        });
        if (sent) remindersSent += 1;
        continue;
      }

      // ~Day 90 post-pause -> archived takedown
      if (
        currentState === 'paused_paywall' &&
        (pausedAtMs ?? effectiveEndMs) + PAUSE_RETENTION_DAYS * DAY_MS <= nowMs
      ) {
        const nextLc: MicroSaasLifecycle = {
          state: 'archived',
          firstPublishedAt: lc.firstPublishedAt || ledger.firstPublishedAt.toISOString(),
          freeEndsAt: ledger.freeEndsAt.toISOString(),
          extensionEndsAt: ledger.extensionEndsAt?.toISOString() ?? null,
          extensionUsed: ledger.extensionUsed,
          pausedAt: lc.pausedAt || new Date(effectiveEndMs).toISOString(),
          archivedAt: now.toISOString(),
        };
        await prisma.microSaasItem.update({
          where: { id: m.id },
          data: {
            active: false,
            spec: { ...spec, lifecycle: nextLc } as any,
          },
        });
        archivedCount += 1;
        const sent = await sendNoticeOnce({
          userId: ledger.userId,
          toEmail: ledger.user.email,
          itemId,
          itemTitle,
          itemKindLabel,
          manageUrl,
          noticeKey: 'trial_takedown_90d',
        });
        if (sent) remindersSent += 1;
      }
      continue;
    }

    // Standard `Page` resource
    const page = await prisma.page.findUnique({
      where: { id: itemId },
      select: { id: true, title: true, publicationState: true, pausedAt: true },
    });
    if (!page) continue;
    itemTitle = page.title || 'Your page';
    currentState = page.publicationState;
    pausedAtMs = page.pausedAt?.getTime() ?? null;

    if (!ledger.extensionUsed && nowMs < effectiveEndMs) {
      const daysLeft = Math.max(0, Math.ceil((effectiveEndMs - nowMs) / DAY_MS));
      const noticeKey: LifecycleNoticeKey | null =
        daysLeft <= 2 ? 'reminder_day_28' : daysLeft <= 5 ? 'reminder_day_25' : daysLeft <= 10 ? 'reminder_day_20' : null;
      if (noticeKey) {
        const sent = await sendNoticeOnce({
          userId: ledger.userId,
          toEmail: ledger.user.email,
          itemId,
          itemTitle,
          itemKindLabel,
          manageUrl,
          noticeKey,
          daysLeft,
        });
        if (sent) remindersSent += 1;
      }
      continue;
    }

    if (['live_free', 'live_extension'].includes(currentState)) {
      const res = await prisma.page.updateMany({
        where: { id: itemId, publicationState: { in: ['live_free', 'live_extension'] } },
        data: { publicationState: 'paused_paywall', pausedAt: now },
      });
      if (res.count > 0) {
        pausedCount += res.count;
        const noticeKey: LifecycleNoticeKey = ledger.extensionUsed ? 'trial_suspended_90d' : 'trial_paused_paywall';
        const sent = await sendNoticeOnce({
          userId: ledger.userId,
          toEmail: ledger.user.email,
          itemId,
          itemTitle,
          itemKindLabel,
          manageUrl,
          noticeKey,
        });
        if (sent) remindersSent += 1;
      }
      continue;
    }

    if (
      currentState === 'paused_paywall' &&
      (pausedAtMs ?? effectiveEndMs) + PAUSE_RETENTION_DAYS * DAY_MS <= nowMs
    ) {
      const res = await prisma.page.updateMany({
        where: { id: itemId, publicationState: 'paused_paywall' },
        data: { publicationState: 'archived', archivedAt: now },
      });
      if (res.count > 0) {
        archivedCount += res.count;
        const sent = await sendNoticeOnce({
          userId: ledger.userId,
          toEmail: ledger.user.email,
          itemId,
          itemTitle,
          itemKindLabel,
          manageUrl,
          noticeKey: 'trial_takedown_90d',
        });
        if (sent) remindersSent += 1;
      }
    }
  }

  return NextResponse.json({
    ok: true,
    checked: ledgers.length,
    remindersSent,
    pausedCount,
    archivedCount,
  });
}
