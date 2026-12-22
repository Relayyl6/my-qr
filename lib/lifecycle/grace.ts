/**
 * Downgrade & 30-Day Grace Window Engine (Workstream Z).
 * - Higher-tier existing features keep working for 30 days after downgrade (`mode: 'use'`).
 * - Creating new items above the new plan is blocked immediately (`mode: 'create'`).
 * - After grace ends, printed QR codes & dynamic links ALWAYS keep redirecting (read-only, never dead).
 * - Over-limit assets are frozen and retained for 90 days, restorable on upgrade.
 */

import type { PlanTier } from '@/lib/plans';

export type GraceReason = 'user_downgrade' | 'cancellation' | 'payment_failed' | 'admin';

export interface GraceWindow {
  id: string;
  accountId: string;
  fromPlan: PlanTier;
  toPlan: PlanTier;
  reason: GraceReason;
  effectiveAt: string; // UTC ISO
  graceEndsAt: string; // effectiveAt + 30 days
  retentionEndsAt: string; // graceEndsAt + 90 days
  status: 'active' | 'ended' | 'cancelled_by_upgrade';
  keepSelections: Record<string, string[]>;
  noticesSent: Array<{ key: string; at: string }>;
}

const DAY_MS = 86_400_000;
export const GRACE_DAYS = 30;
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
  const remainingGraceDays = Math.max(0, GRACE_DAYS - usedGraceDays);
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
 * Authoritative invariant: Dynamic QR redirects NEVER die on downgrade or post-grace freeze.
 */
export function canLinkRedirectAfterDowngrade(params: {
  isFlaggedAbuse: boolean;
  isDeleted: boolean;
}): boolean {
  return !params.isFlaggedAbuse && !params.isDeleted;
}
