/**
 * Free 30-Day Business Page Publishing Lifecycle (Workstream Y).
 * - Day 0: First publish -> `live_free` (freeEndsAt = firstPublishedAt + 30 days)
 * - Day 25–35: One-time 5-day extension -> `live_extension` (extensionEndsAt = freeEndsAt + 5 days)
 * - After trial/extension ends on Free: `paused_paywall` (neutral visitor page; data kept 90 days)
 * - Day +90 after pause (Day 125): `archived` (restorable on upgrade)
 * - Upgrading at any point -> `live_paid` immediately.
 */

import type { PlanTier } from '@/lib/plans';

export type PublicationState =
  | 'draft'
  | 'live_free'
  | 'live_extension'
  | 'paused_paywall'
  | 'live_paid'
  | 'archived';

export interface PagePublication {
  pageId: string;
  state: PublicationState;
  firstPublishedAt?: string | null;
  freeEndsAt?: string | null;
  extensionEndsAt?: string | null;
  extensionUsed: boolean;
  pausedAt?: string | null;
  archivedAt?: string | null;
}

const DAY_MS = 86_400_000;
export const FREE_TRIAL_DAYS = 30;
export const EXTENSION_DAYS = 5;
export const PAUSE_RETENTION_DAYS = 90;

export function startFreeTrialPublication(pageId: string, now: Date): PagePublication {
  const firstPublishedAt = now.toISOString();
  const freeEndsAt = new Date(now.getTime() + FREE_TRIAL_DAYS * DAY_MS).toISOString();
  return {
    pageId,
    state: 'live_free',
    firstPublishedAt,
    freeEndsAt,
    extensionEndsAt: null,
    extensionUsed: false,
    pausedAt: null,
    archivedAt: null,
  };
}

export function applyOneTimeExtension(pub: PagePublication, now: Date): PagePublication {
  if (pub.extensionUsed || !pub.freeEndsAt) return pub;
  const freeEndMs = Date.parse(pub.freeEndsAt);
  const baseMs = Math.max(freeEndMs, now.getTime());
  const extensionEndsAt = new Date(baseMs + EXTENSION_DAYS * DAY_MS).toISOString();
  return {
    ...pub,
    state: 'live_extension',
    extensionEndsAt,
    extensionUsed: true,
    pausedAt: null,
  };
}

export function derivePublicationState(
  now: Date,
  pub: PagePublication,
  tier: PlanTier
): PublicationState {
  if (pub.state === 'draft') return 'draft';
  if (tier !== 'free') return 'live_paid';

  const nowMs = now.getTime();
  const freeEndMs = pub.freeEndsAt ? Date.parse(pub.freeEndsAt) : NaN;
  const extEndMs = pub.extensionEndsAt ? Date.parse(pub.extensionEndsAt) : NaN;

  if (Number.isFinite(freeEndMs) && nowMs < freeEndMs) {
    return 'live_free';
  }
  if (pub.extensionUsed && Number.isFinite(extEndMs) && nowMs < extEndMs) {
    return 'live_extension';
  }

  const effectivePauseStartMs =
    pub.pausedAt && Number.isFinite(Date.parse(pub.pausedAt))
      ? Date.parse(pub.pausedAt)
      : pub.extensionUsed && Number.isFinite(extEndMs)
      ? extEndMs
      : Number.isFinite(freeEndMs)
      ? freeEndMs
      : nowMs;

  if (nowMs >= effectivePauseStartMs + PAUSE_RETENTION_DAYS * DAY_MS) {
    return 'archived';
  }

  return 'paused_paywall';
}

export function getPublishCtaConfig(params: {
  tier: PlanTier;
  trialEligible: boolean;
}): { primaryLabel: string; secondaryLabel: string; helperLine: string | null } {
  if (params.tier !== 'free') {
    return {
      primaryLabel: 'Publish',
      secondaryLabel: 'Save draft',
      helperLine: null,
    };
  }
  if (params.trialEligible) {
    return {
      primaryLabel: 'Publish free for 30 days',
      secondaryLabel: 'Save draft',
      helperLine: 'Keep it live after 30 days with Pro.',
    };
  }
  return {
    primaryLabel: 'Upgrade to Pro to publish',
    secondaryLabel: 'Save draft',
    helperLine: 'Your free 30-day business page trial has been used.',
  };
}
