// lib/consent/publicity.ts — Explicit PublicityConsent ledger (Workstream H)

export type PublicityScope = 'logo_showcase' | 'case_study' | 'testimonial' | 'wrapped_spotlight';

export interface PublicityConsentRecord {
  accountId: string;
  scope: PublicityScope;
  granted: boolean;
  grantedAt: string | null;
  withdrawnAt: string | null;
  source: 'onboarding' | 'settings' | 'campaign_opt_in';
}

export function createDefaultConsent(
  accountId: string,
  scope: PublicityScope
): PublicityConsentRecord {
  return {
    accountId,
    scope,
    granted: false,
    grantedAt: null,
    withdrawnAt: null,
    source: 'settings',
  };
}

export function grantPublicityConsent(
  record: PublicityConsentRecord,
  source: PublicityConsentRecord['source'],
  now: Date = new Date()
): PublicityConsentRecord {
  return {
    ...record,
    granted: true,
    grantedAt: now.toISOString(),
    withdrawnAt: null,
    source,
  };
}

export function withdrawPublicityConsent(
  record: PublicityConsentRecord,
  now: Date = new Date()
): PublicityConsentRecord {
  return {
    ...record,
    granted: false,
    withdrawnAt: now.toISOString(),
  };
}

export function canFeatureAccountPublicly(record: PublicityConsentRecord | null | undefined): boolean {
  return Boolean(record && record.granted && !record.withdrawnAt);
}
