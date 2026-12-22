/**
 * Authoritative Domain Provisioning State Machine (Workstream E).
 * Header status, action availability, EPP reveal rules, and Bio Hub visibility
 * all derive from this single transition table.
 */

export type DomainStatus =
  | 'awaiting_payment'
  | 'paid'
  | 'registering'
  | 'configuring_dns'
  | 'issuing_ssl'
  | 'configuring_email'
  | 'active'
  | 'failed'
  | 'refund_pending'
  | 'refunded'
  | 'expired'
  | 'transferred_out';

export type DomainAction =
  | 'use_for_qr_links'
  | 'edit_security_toggles'
  | 'reveal_epp_code'
  | 'renew_domain'
  | 'manage_dns'
  | 'configure_email'
  | 'publish_bio_hub_live';

export interface DomainStateContext {
  status: DomainStatus;
  registeredAt?: string | null;
  expiresAt?: string | null;
  reauthenticated?: boolean;
}

const LEGAL_STATUS_BY_ACTION: Record<DomainAction, ReadonlySet<DomainStatus>> = {
  use_for_qr_links: new Set<DomainStatus>(['active']),
  edit_security_toggles: new Set<DomainStatus>(['active']),
  reveal_epp_code: new Set<DomainStatus>(['active']),
  renew_domain: new Set<DomainStatus>(['active', 'expired']),
  manage_dns: new Set<DomainStatus>(['configuring_dns', 'issuing_ssl', 'configuring_email', 'active']),
  configure_email: new Set<DomainStatus>(['configuring_email', 'active']),
  publish_bio_hub_live: new Set<DomainStatus>(['active']),
};

const ICANN_TRANSFER_LOCK_DAYS = 60;

export function mapLegacyOrderStatus(legacyStatus: string): DomainStatus {
  const s = String(legacyStatus || '').toUpperCase();
  switch (s) {
    case 'PENDING_PAYMENT':
      return 'awaiting_payment';
    case 'PAID_AWAITING_FUNDS':
      return 'paid';
    case 'PROVISIONING':
      return 'registering';
    case 'ACTIVE':
      return 'active';
    case 'FAILED':
      return 'failed';
    case 'REFUNDED':
      return 'refunded';
    case 'EXPIRED':
      return 'expired';
    default:
      return 'registering';
  }
}

export function isWithinIcannTransferLock(
  registeredAt?: string | null,
  now: Date = new Date()
): boolean {
  if (!registeredAt) return true;
  const regMs = Date.parse(registeredAt);
  if (!Number.isFinite(regMs)) return true;
  const lockEndsMs = regMs + ICANN_TRANSFER_LOCK_DAYS * 86_400_000;
  return now.getTime() < lockEndsMs;
}

export function canPerformDomainAction(
  ctx: DomainStateContext,
  action: DomainAction,
  now: Date = new Date()
): { allowed: boolean; reason?: string } {
  const allowedStatuses = LEGAL_STATUS_BY_ACTION[action];
  if (!allowedStatuses.has(ctx.status)) {
    return {
      allowed: false,
      reason: `Action '${action}' is unavailable while domain status is '${ctx.status}'.`,
    };
  }

  if (action === 'reveal_epp_code') {
    if (isWithinIcannTransferLock(ctx.registeredAt, now)) {
      return {
        allowed: false,
        reason: 'ICANN 60-day transfer lock is active after initial registration.',
      };
    }
    if (!ctx.reauthenticated) {
      return {
        allowed: false,
        reason: 'Re-authentication is required before revealing the EPP transfer code.',
      };
    }
  }

  return { allowed: true };
}

export function deriveBioHubVisibility(
  domainStatus: DomainStatus | null,
  pageStatus: 'draft' | 'coming_soon' | 'live' | 'paused'
): 'draft' | 'coming_soon' | 'live' | 'paused' {
  if (pageStatus === 'draft' || pageStatus === 'paused') return pageStatus;
  if (domainStatus && domainStatus !== 'active') return 'coming_soon';
  return pageStatus;
}
