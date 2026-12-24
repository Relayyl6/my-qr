/**
 * Downgrade & Grace Window Engine (Workstream Z + 10-Day Failed-Payment Dunning).
 * - User-initiated downgrade/cancellation: 30-day grace window (`GRACE_DAYS = 30`).
 * - Failed monthly/annual renewal (`reason: 'payment_failed'`): 10-day consistent reminder
 *   period (`PAYMENT_FAILED_GRACE_DAYS = 10`), then automatic downgrade to `free`.
 * - After grace ends, printed QR codes & dynamic links ALWAYS keep redirecting (read-only, never dead).
 * - Over-limit assets are frozen and retained for 90 days, restorable on upgrade/payment.
 */

import type { PlanTier } from '@/lib/plans';
import { escapeEmailHtml } from '@/lib/email/send';

export type GraceReason = 'user_downgrade' | 'cancellation' | 'payment_failed' | 'admin';

export interface GraceWindow {
  id: string;
  accountId: string;
  fromPlan: PlanTier;
  toPlan: PlanTier;
  reason: GraceReason;
  effectiveAt: string; // UTC ISO
  graceEndsAt: string; // effectiveAt + (10 days for payment_failed, 30 days otherwise)
  retentionEndsAt: string; // graceEndsAt + 90 days
  status: 'active' | 'ended' | 'cancelled_by_upgrade';
  keepSelections: Record<string, string[]>;
  noticesSent: Array<{ key: string; at: string }>;
}

const DAY_MS = 86_400_000;
export const GRACE_DAYS = 30;
export const PAYMENT_FAILED_GRACE_DAYS = 10;
export const RETENTION_DAYS = 90;
export const GRACE_COOLDOWN_WINDOW_DAYS = 90;

export function createGraceWindow(params: {
  id: string;
  accountId: string;
  fromPlan: PlanTier;
  toPlan: PlanTier;
  reason: GraceReason;
  effectiveAt: Date;
  priorGraceWindows?: GraceWindow[];
}): GraceWindow {
  const effectiveMs = params.effectiveAt.getTime();
  const baseGraceDays =
    params.reason === 'payment_failed' ? PAYMENT_FAILED_GRACE_DAYS : GRACE_DAYS;

  // Anti-cycling guard: cap total grace days at 30 within any rolling 90-day window
  const recentWindowStart = effectiveMs - GRACE_COOLDOWN_WINDOW_DAYS * DAY_MS;
  let usedGraceDays = 0;
  for (const prev of params.priorGraceWindows || []) {
    const prevStart = Date.parse(prev.effectiveAt);
    const prevEnd = Date.parse(prev.graceEndsAt);
    if (Number.isFinite(prevStart) && Number.isFinite(prevEnd) && prevEnd > recentWindowStart) {
      usedGraceDays += Math.max(0, Math.round((prevEnd - Math.max(prevStart, recentWindowStart)) / DAY_MS));
    }
  }
  const remainingGraceDays = Math.max(0, Math.min(baseGraceDays, GRACE_DAYS - usedGraceDays));
  const graceEndsMs = effectiveMs + remainingGraceDays * DAY_MS;
  const retentionEndsMs = graceEndsMs + RETENTION_DAYS * DAY_MS;

  return {
    id: params.id,
    accountId: params.accountId,
    fromPlan: params.fromPlan,
    toPlan: params.toPlan,
    reason: params.reason,
    effectiveAt: params.effectiveAt.toISOString(),
    graceEndsAt: new Date(graceEndsMs).toISOString(),
    retentionEndsAt: new Date(retentionEndsMs).toISOString(),
    status: remainingGraceDays > 0 ? 'active' : 'ended',
    keepSelections: {},
    noticesSent: [],
  };
}

export type GraceNoticeKey = 'effective' | 'day_7' | 'day_21' | 'day_27' | 'final_day';
export type PaymentFailureNoticeKey =
  | 'effective'
  | 'day_1'
  | 'day_3'
  | 'day_5'
  | 'day_7'
  | 'day_9'
  | 'final_day';

export function getDueGraceNotices(window: GraceWindow, now: Date): GraceNoticeKey[] {
  if (window.status !== 'active') return [];
  const startMs = Date.parse(window.effectiveAt);
  const endMs = Date.parse(window.graceEndsAt);
  const nowMs = now.getTime();
  if (nowMs < startMs) return [];

  const sent = new Set(window.noticesSent.map((n) => n.key));
  const elapsedDays = Math.floor((nowMs - startMs) / DAY_MS);
  const remainingDays = Math.ceil((endMs - nowMs) / DAY_MS);

  const schedule: Array<{ key: GraceNoticeKey; due: boolean }> = [
    { key: 'effective', due: elapsedDays >= 0 },
    { key: 'day_7', due: elapsedDays >= 7 },
    { key: 'day_21', due: elapsedDays >= 21 },
    { key: 'day_27', due: elapsedDays >= 27 },
    { key: 'final_day', due: remainingDays <= 1 && nowMs <= endMs },
  ];

  return schedule.filter((s) => s.due && !sent.has(s.key)).map((s) => s.key);
}

/**
 * Consistent 10-day reminder schedule for failed renewal payments before
 * automatic downgrade to Free.
 */
export function getDuePaymentFailureNotices(
  window: Pick<GraceWindow, 'status' | 'effectiveAt' | 'graceEndsAt' | 'noticesSent'>,
  now: Date
): PaymentFailureNoticeKey[] {
  if (window.status !== 'active') return [];
  const startMs = Date.parse(window.effectiveAt);
  const endMs = Date.parse(window.graceEndsAt);
  const nowMs = now.getTime();
  if (nowMs < startMs) return [];

  const sent = new Set(window.noticesSent.map((n) => n.key));
  const elapsedDays = Math.floor((nowMs - startMs) / DAY_MS);
  const remainingDays = Math.ceil((endMs - nowMs) / DAY_MS);

  const schedule: Array<{ key: PaymentFailureNoticeKey; due: boolean }> = [
    { key: 'effective', due: elapsedDays >= 0 },
    { key: 'day_1', due: elapsedDays >= 1 },
    { key: 'day_3', due: elapsedDays >= 3 },
    { key: 'day_5', due: elapsedDays >= 5 },
    { key: 'day_7', due: elapsedDays >= 7 },
    { key: 'day_9', due: elapsedDays >= 9 },
    { key: 'final_day', due: remainingDays <= 1 && nowMs <= endMs },
  ];

  return schedule.filter((s) => s.due && !sent.has(s.key)).map((s) => s.key);
}

export function buildGraceNoticeEmail(params: {
  recipientName?: string | null;
  fromPlan: string;
  reason: GraceReason | string;
  noticeKey: string;
  graceEndsAt: Date;
  appUrl: string;
  isDowngraded?: boolean;
}): { subject: string; html: string; text: string } {
  const planName = params.fromPlan.charAt(0).toUpperCase() + params.fromPlan.slice(1);
  const firstName = escapeEmailHtml((params.recipientName || '').trim().split(/\s+/)[0] || 'there');
  const daysLeft = Math.max(0, Math.ceil((params.graceEndsAt.getTime() - Date.now()) / DAY_MS));
  const endDateStr = params.graceEndsAt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const baseUrl = params.appUrl.replace(/\/$/, '');
  const payUrl = `${baseUrl}/pricing?plan=${encodeURIComponent(params.fromPlan.toLowerCase())}`;
  const annualUrl = `${baseUrl}/pricing?plan=${encodeURIComponent(params.fromPlan.toLowerCase())}&interval=year`;
  const isPaymentFailed = params.reason === 'payment_failed';

  let subject: string;
  let heading: string;
  let lead: string;

  if (params.isDowngraded) {
    subject = `Your DynamicQR ${planName} plan has moved to Free`;
    heading = `Your account is now on Free`;
    lead = isPaymentFailed
      ? `After our 10-day payment reminder window ended without renewal, your ${planName} plan was automatically moved to Free. All of your printed QR codes still redirect normally and your data is kept intact.`
      : `Your grace period ended and your account has moved from ${planName} to Free. Your printed QR codes still redirect normally and your data is kept intact for 90 days.`;
  } else if (isPaymentFailed) {
    const urgency =
      params.noticeKey === 'final_day'
        ? `Final notice: `
        : daysLeft <= 2
        ? `Action needed: `
        : '';
    subject = `${urgency}${daysLeft} day${daysLeft === 1 ? '' : 's'} left to keep DynamicQR ${planName}`;
    heading = `${daysLeft} day${daysLeft === 1 ? '' : 's'} left before downgrade to Free`;
    lead = `We couldn't renew your ${planName} subscription. Pay before ${endDateStr} to keep your ${planName} features active — or switch to Annual billing to save 20% and lock in your plan for 12 full months. If unpaid, your account automatically moves to Free (your printed QR codes will keep redirecting).`;
  } else {
    subject = `Reminder: ${daysLeft} day${daysLeft === 1 ? '' : 's'} left in your ${planName} grace window`;
    heading = `${daysLeft} day${daysLeft === 1 ? '' : 's'} left in your grace period`;
    lead = `Your ${planName} grace window ends on ${endDateStr}. Renew anytime to restore full access, or switch to Annual billing to save 20% and guarantee 12 months uninterrupted.`;
  }

  const safeSubject = escapeEmailHtml(subject);
  const safeHeading = escapeEmailHtml(heading);
  const safeLead = escapeEmailHtml(lead);
  const html = `<!DOCTYPE html>
<html>
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#F7F8F5; color:#11140F; padding:32px 16px;">
    <div style="max-width:520px; margin:0 auto; background:#ffffff; border:1px solid rgba(17,20,15,0.1); border-radius:16px; padding:28px;">
      <p style="font-size:12px; letter-spacing:0.08em; text-transform:uppercase; color:#2F6B4F; font-weight:700; margin:0 0 8px;">DynamicQR Billing</p>
      <h1 style="font-size:22px; line-height:1.25; margin:0 0 12px; color:#11140F;">${safeHeading}</h1>
      <p style="font-size:14px; line-height:1.6; margin:0 0 16px; color:#333830;">Hi ${firstName},</p>
      <p style="font-size:14px; line-height:1.6; margin:0 0 20px; color:#333830;">${safeLead}</p>
      <div style="display:flex; gap:10px; flex-wrap:wrap; margin:0 0 20px;">
        <a href="${escapeEmailHtml(payUrl)}" style="display:inline-block; background:#11140F; color:#ffffff; text-decoration:none; font-weight:600; font-size:13px; padding:11px 18px; border-radius:10px;">Pay &amp; Keep ${escapeEmailHtml(planName)}</a>
        <a href="${escapeEmailHtml(annualUrl)}" style="display:inline-block; background:#EEF4F0; color:#2F6B4F; text-decoration:none; font-weight:600; font-size:13px; padding:11px 18px; border-radius:10px; border:1px solid rgba(47,107,79,0.25);">Switch to Annual &amp; Save 20%</a>
      </div>
      <p style="font-size:12px; color:#666C62; margin:0; line-height:1.5;">Your printed QR codes always keep redirecting even if your account moves to Free. (${safeSubject})</p>
    </div>
  </body>
</html>`;

  const text = [
    heading,
    '',
    `Hi ${(params.recipientName || '').trim().split(/\s+/)[0] || 'there'},`,
    '',
    lead,
    '',
    `Pay & Keep ${planName}: ${payUrl}`,
    `Switch to Annual & Save 20%: ${annualUrl}`,
    '',
    'Your printed QR codes always keep redirecting even if your account moves to Free.',
  ].join('\n');

  return { subject, html, text };
}

/**
 * Authoritative invariant: Dynamic QR redirects NEVER die on downgrade or post-grace freeze.
 */
export function canLinkRedirectAfterDowngrade(params: {
  isFlaggedAbuse: boolean;
  isDeleted: boolean;
}): boolean {
  return !params.isFlaggedAbuse && !params.isDeleted;
}
