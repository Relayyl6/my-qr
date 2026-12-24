/**
 * Pure helpers for Super-Admin visibility extensions across customer assets
 * (Business Profiles, vCards, Pages, FreePublishLedger, and active GraceWindows).
 */

import type { MicroSaasLifecycle } from '@/lib/lifecycle/publication';

export const DAY_MS = 86_400_000;
export const MIN_ADMIN_EXTEND_DAYS = 1;
export const MAX_ADMIN_EXTEND_DAYS = 365;
export const GRACE_RETENTION_DAYS = 90;

export type AdminExtendTarget = 'all' | 'microsaas' | 'pages' | 'grace' | 'ledger';

export function validateExtendDays(raw: unknown): number {
  const num = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim());
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    throw new Error('Days must be a whole number between 1 and 365.');
  }
  if (num < MIN_ADMIN_EXTEND_DAYS || num > MAX_ADMIN_EXTEND_DAYS) {
    throw new Error(`Days must be between ${MIN_ADMIN_EXTEND_DAYS} and ${MAX_ADMIN_EXTEND_DAYS}.`);
  }
  return num;
}

export function computeExtendedDate(
  currentEnd: Date | string | null | undefined,
  now: Date,
  days: number
): Date {
  const validDays = validateExtendDays(days);
  const nowMs = now.getTime();
  const parsedEndMs =
    currentEnd instanceof Date
      ? currentEnd.getTime()
      : typeof currentEnd === 'string'
      ? Date.parse(currentEnd)
      : NaN;
  const baseMs = Number.isFinite(parsedEndMs) && parsedEndMs > nowMs ? parsedEndMs : nowMs;
  return new Date(baseMs + validDays * DAY_MS);
}

export function extendMicroSaasLifecycleSpec(
  currentSpec: Record<string, any> | null | undefined,
  now: Date,
  days: number
): {
  nextSpec: Record<string, any>;
  lifecycle: MicroSaasLifecycle;
  extensionEndsAt: Date;
} {
  const spec = currentSpec && typeof currentSpec === 'object' ? currentSpec : {};
  const existing = (spec.lifecycle && typeof spec.lifecycle === 'object'
    ? spec.lifecycle
    : {}) as Partial<MicroSaasLifecycle>;

  const currentExpiry = existing.extensionEndsAt || existing.freeEndsAt || null;
  const extensionEndsAt = computeExtendedDate(currentExpiry, now, days);

  const lifecycle: MicroSaasLifecycle = {
    state: 'live_extension',
    firstPublishedAt: existing.firstPublishedAt || now.toISOString(),
    freeEndsAt: existing.freeEndsAt || extensionEndsAt.toISOString(),
    extensionEndsAt: extensionEndsAt.toISOString(),
    extensionUsed: true,
    pausedAt: null,
    archivedAt: null,
  };

  return {
    nextSpec: { ...spec, lifecycle },
    lifecycle,
    extensionEndsAt,
  };
}
