/**
 * Free 30-Day Publishing Lifecycle (Workstream Y — Pages, Business Profiles & vCards).
 * - Days 0–30: `live_free` (freeEndsAt = firstPublishedAt + 30 days). No upfront expiry warning during creation.
 * - Day 20 / 25 / 28: Scheduled reminder emails to the owner's sign-in email (cron-batched & deduplicated).
 * - Day 30: Dial back public access -> `paused_paywall` (redirects to /expired). Sends email offering 5-day extension.
 * - One-time 5-day extension: `live_extension` (extensionEndsAt = max(freeEndsAt, now) + 5 days).
 * - Day 35 (post-extension): Dial back public access -> `paused_paywall`. Sends temp-suspension & ~90-day takedown warning email.
 * - Day +90 after pause: `archived` (permanently taken down from public URL; underlying DB data remains intact).
 * - Paid tiers (pro/plus/ultra) and platform admins are always `live_paid`.
 */

import type { PlanTier } from '@/lib/plans';
import { escapeEmailHtml } from '@/lib/email/send';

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

export interface MicroSaasLifecycle {
  state: PublicationState;
  firstPublishedAt?: string | null;
  freeEndsAt?: string | null;
  extensionEndsAt?: string | null;
  extensionUsed: boolean;
  pausedAt?: string | null;
  archivedAt?: string | null;
}

export const DAY_MS = 86_400_000;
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

export function startMicroSaasLifecycle(now: Date): MicroSaasLifecycle {
  return {
    state: 'live_free',
    firstPublishedAt: now.toISOString(),
    freeEndsAt: new Date(now.getTime() + FREE_TRIAL_DAYS * DAY_MS).toISOString(),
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

export function isMicroSaasExpiredForVisitor(params: {
  lifecycle?: Partial<MicroSaasLifecycle> | null;
  ownerTier?: string | null;
  isOwnerAdmin?: boolean;
  now?: Date;
}): boolean {
  if (params.isOwnerAdmin) return false;
  const tier = (params.ownerTier || 'free').toLowerCase() as PlanTier;
  if (tier !== 'free') return false;
  const lc = params.lifecycle;
  if (!lc || !lc.state) return false;
  if (lc.state === 'paused_paywall' || lc.state === 'archived') return true;
  if (lc.state === 'draft') return false;
  const derived = derivePublicationState(
    params.now || new Date(),
    {
      pageId: 'microsaas',
      state: lc.state,
      firstPublishedAt: lc.firstPublishedAt ?? null,
      freeEndsAt: lc.freeEndsAt ?? null,
      extensionEndsAt: lc.extensionEndsAt ?? null,
      extensionUsed: Boolean(lc.extensionUsed),
      pausedAt: lc.pausedAt ?? null,
      archivedAt: lc.archivedAt ?? null,
    },
    tier
  );
  return derived === 'paused_paywall' || derived === 'archived';
}

export function getDaysRemaining(targetIso: string | null | undefined, now: Date = new Date()): number | null {
  if (!targetIso) return null;
  const ms = Date.parse(targetIso);
  if (!Number.isFinite(ms)) return null;
  return Math.max(0, Math.ceil((ms - now.getTime()) / DAY_MS));
}

export function getPublishCtaConfig(params: {
  tier: PlanTier;
  trialEligible: boolean;
  canExtend?: boolean;
}): { primaryLabel: string; secondaryLabel: string; helperLine: string | null } {
  if (params.tier !== 'free') {
    return {
      primaryLabel: 'Publish',
      secondaryLabel: 'Save draft',
      helperLine: null,
    };
  }
  // No upfront expiration warning during initial creation/publishing
  if (params.trialEligible) {
    return {
      primaryLabel: 'Publish',
      secondaryLabel: 'Save draft',
      helperLine: null,
    };
  }
  if (params.canExtend) {
    return {
      primaryLabel: 'Upgrade to Pro',
      secondaryLabel: 'Extend by 5 days',
      helperLine: 'Extend once for 5 extra days or upgrade to Pro to keep it live.',
    };
  }
  return {
    primaryLabel: 'Upgrade to Pro',
    secondaryLabel: 'Save draft',
    helperLine: 'Upgrade to Pro to bring this page back online.',
  };
}

export type LifecycleNoticeKey =
  | 'reminder_day_20'
  | 'reminder_day_25'
  | 'reminder_day_28'
  | 'trial_paused_paywall'
  | 'trial_suspended_90d'
  | 'trial_takedown_90d';

export function buildLifecycleEmail(params: {
  noticeKey: LifecycleNoticeKey;
  itemTitle: string;
  itemKindLabel: string;
  manageUrl: string;
  upgradeUrl: string;
  daysLeft?: number;
}): { subject: string; html: string; text: string } {
  const safeTitle = escapeEmailHtml(params.itemTitle || 'Your page');
  const safeKind = escapeEmailHtml(params.itemKindLabel || 'business profile');
  const safeManage = escapeEmailHtml(params.manageUrl);
  const safeUpgrade = escapeEmailHtml(params.upgradeUrl);

  let subject = `Update on "${params.itemTitle}"`;
  let heading = `Update on your ${safeKind}`;
  let body = '';
  let ctaLabel = 'Open Dashboard';
  let ctaUrl = safeManage;
  let secondaryLabel: string | null = 'Upgrade to Pro';
  let secondaryUrl: string | null = safeUpgrade;

  switch (params.noticeKey) {
    case 'reminder_day_20':
      subject = `${params.itemTitle}: 10 days remaining on your active window`;
      heading = `${params.daysLeft ?? 10} days left for ${safeTitle}`;
      body = `Your ${safeKind} <strong>${safeTitle}</strong> is live and receiving visits. Upgrade anytime to keep your public link active without interruption.`;
      ctaLabel = 'Keep it live with Pro';
      ctaUrl = safeUpgrade;
      secondaryLabel = 'Manage in dashboard';
      secondaryUrl = safeManage;
      break;
    case 'reminder_day_25':
      subject = `${params.itemTitle}: 5 days left before expiry`;
      heading = `Only ${params.daysLeft ?? 5} days left`;
      body = `Your ${safeKind} <strong>${safeTitle}</strong> will expire in ${params.daysLeft ?? 5} days. Your content stays safely stored in your account. Upgrade to Pro to keep visitors reaching your link.`;
      ctaLabel = 'Upgrade to Pro';
      ctaUrl = safeUpgrade;
      secondaryLabel = 'Open dashboard';
      secondaryUrl = safeManage;
      break;
    case 'reminder_day_28':
      subject = `${params.itemTitle}: expires in 2 days`;
      heading = `${safeTitle} expires in 2 days`;
      body = `Heads up — your ${safeKind} <strong>${safeTitle}</strong> will switch to the expired page in 2 days unless you upgrade. All your data remains preserved.`;
      ctaLabel = 'Upgrade to Pro';
      ctaUrl = safeUpgrade;
      secondaryLabel = 'Open dashboard';
      secondaryUrl = safeManage;
      break;
    case 'trial_paused_paywall':
      subject = `${params.itemTitle} has expired — 5-day extension available`;
      heading = `Your ${safeKind} has expired`;
      body = `Visitors opening <strong>${safeTitle}</strong> now see an expired notice. Your data is completely intact. You can still activate a <strong>one-time 5-day extension</strong> right from your dashboard, or upgrade to Pro to restore permanent access.`;
      ctaLabel = 'Extend by 5 days';
      ctaUrl = safeManage;
      secondaryLabel = 'Upgrade to Pro';
      secondaryUrl = safeUpgrade;
      break;
    case 'trial_suspended_90d':
      subject = `${params.itemTitle} is temporarily suspended`;
      heading = `Temporarily suspended until payment`;
      body = `Your one-time 5-day extension for <strong>${safeTitle}</strong> has ended, so your ${safeKind} is temporarily suspended and closed to visitors until payment is made. Please note: if left unrenewed, this link will be taken down after approximately <strong>90 days</strong>.`;
      ctaLabel = 'Upgrade to restore access';
      ctaUrl = safeUpgrade;
      secondaryLabel = 'View your data';
      secondaryUrl = safeManage;
      break;
    case 'trial_takedown_90d':
      subject = `${params.itemTitle} has been taken down after 90 days`;
      heading = `Public link taken down`;
      body = `After 90 days without renewal, the public link for <strong>${safeTitle}</strong> has been taken down. Your underlying account data remains safely preserved if you choose to upgrade in the future.`;
      ctaLabel = 'Restore with Pro';
      ctaUrl = safeUpgrade;
      secondaryLabel = null;
      secondaryUrl = null;
      break;
  }

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f7f8f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#11140f;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
      <tr>
        <td style="padding:24px 28px;">
          <p style="margin:0 0 8px;font-size:11px;font-family:monospace;letter-spacing:0.08em;text-transform:uppercase;color:#2f6b4f;font-weight:700;">DynamicQR</p>
          <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;font-weight:700;color:#11140f;">${heading}</h1>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#3f443c;">${body}</p>
          <div style="margin:0 0 12px;">
            <a href="${ctaUrl}" style="display:inline-block;padding:11px 18px;border-radius:8px;background:#2f6b4f;color:#ffffff;font-size:13px;font-weight:600;text-decoration:none;">${ctaLabel}</a>
            ${secondaryLabel && secondaryUrl ? `<a href="${secondaryUrl}" style="display:inline-block;margin-left:10px;padding:11px 16px;border-radius:8px;border:1px solid #d4d7d0;color:#11140f;font-size:13px;font-weight:600;text-decoration:none;">${secondaryLabel}</a>` : ''}
          </div>
          <p style="margin:20px 0 0;padding-top:16px;border-top:1px solid #eef0eb;font-size:12px;color:#6b7068;">
            This is a transactional account notice regarding your DynamicQR workspace.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const rawCtaUrl = params.noticeKey === 'trial_paused_paywall' ? params.manageUrl : params.upgradeUrl;
  const rawSecondaryUrl = secondaryUrl ? (params.noticeKey === 'trial_paused_paywall' ? params.upgradeUrl : params.manageUrl) : null;
  const text = `${params.itemTitle}\n\n${body.replace(/<[^>]+>/g, '')}\n\n${ctaLabel}: ${rawCtaUrl}${rawSecondaryUrl ? `\n${secondaryLabel}: ${rawSecondaryUrl}` : ''}`;

  return { subject, html, text };
}
