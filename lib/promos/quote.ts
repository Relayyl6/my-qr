/**
 * Pure Promo & Discount Quote Engine (Workstream C).
 * - Supports percent and fixed per-currency minor-unit discounts (USD cents, NGN kobo).
 * - Enforces UTC windows authored in Africa/Lagos (UTC+1, no DST).
 * - Computes calendar-month renewal dates with end-of-month clamping (31 Jan + 1m -> 28/29 Feb).
 * - Never lets a price drop below zero.
 */

import { TIER_PRICING, type PlanTier } from '@/lib/plans';

export type Currency = 'USD' | 'NGN';
export type PlanId = PlanTier;
export type BillingInterval = 'monthly' | 'yearly';

export type DiscountValue =
  | { kind: 'percent'; percent: number } // 0 < percent <= 100
  | { kind: 'fixed'; offMinor: Partial<Record<Currency, number>> };

export type DiscountDuration =
  | { kind: 'once' }
  | { kind: 'repeating'; cycles: number } // >= 2
  | { kind: 'forever' };

export interface PromoCodeSpec {
  id: string;
  code: string; // uppercase, unique case-insensitively
  value: DiscountValue;
  duration: DiscountDuration;
  window: { startsAt: string; endsAt: string }; // UTC ISO-8601
  eligiblePlans: PlanId[];
  eligibleIntervals: BillingInterval[];
  maxRedemptions: number | null;
  redemptionsUsed?: number;
  perAccountLimit: number;
  accountRedemptionsUsed?: number;
  newSubscribersOnly: boolean;
  stackableWithYearly: boolean;
  status: 'draft' | 'active' | 'paused' | 'archived';
  version: number;
}

export interface PriceQuote {
  id: string;
  planId: PlanId;
  interval: BillingInterval;
  currency: Currency;
  listMinor: number;
  discount?: {
    promoId: string;
    promoVersion: number;
    code: string;
    offMinor: number;
    cyclesDiscounted: number | null; // null = forever
  };
  dueNowMinor: number;
  nextChargeMinor: number;
  nextChargeAt: string; // UTC ISO-8601
  expiresAt: string; // UTC ISO-8601
  label: string; // server-built e.g. "$1 OFF", "₦1,500 OFF", "40% OFF"
}

export interface QuoteInput {
  quoteId: string;
  planId: PlanId;
  interval: BillingInterval;
  currency: Currency;
  /** Optional explicit list price in minor units; defaults to TIER_PRICING for USD or fx-scaled NGN */
  listMinorOverride?: number;
  fxRateNgnPerUsd?: number;
  promo?: PromoCodeSpec | null;
  now: Date;
  isExistingSubscriber?: boolean;
  quoteTtlMinutes?: number;
}

export type QuoteResult =
  | { ok: true; quote: PriceQuote }
  | {
      ok: false;
      code:
        | 'invalid_plan'
        | 'promo_inactive'
        | 'promo_not_started'
        | 'promo_expired'
        | 'promo_ineligible_plan'
        | 'promo_ineligible_interval'
        | 'promo_new_subscribers_only'
        | 'promo_not_stackable_yearly'
        | 'promo_limit_reached'
        | 'promo_account_limit_reached'
        | 'promo_currency_unavailable';
      message: string;
    };

/**
 * Converts a Lagos local date end-of-day (YYYY-MM-DD 23:59:59 Africa/Lagos, UTC+1) to UTC ISO string.
 * Example: '2026-12-31' -> '2026-12-31T22:59:59.000Z'
 */
export function lagosEndOfDayToUtcIso(dateYmd: string): string {
  const [y, m, d] = dateYmd.split('-').map(Number);
  // Africa/Lagos is permanently UTC+1 (no DST)
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1, 22, 59, 59, 0)).toISOString();
}

export function lagosStartOfDayToUtcIso(dateYmd: string): string {
  const [y, m, d] = dateYmd.split('-').map(Number);
  // 00:00:00 UTC+1 == previous day 23:00:00Z
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1, -1, 0, 0, 0)).toISOString();
}

/**
 * Adds calendar months with strict end-of-month clamping in UTC.
 * Example: 2026-01-31 + 1 month -> 2026-02-28 (never +30 days).
 */
export function addCalendarMonthsClamped(date: Date, months: number): Date {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth();
  const d = date.getUTCDate();
  const hh = date.getUTCHours();
  const mm = date.getUTCMinutes();
  const ss = date.getUTCSeconds();
  const ms = date.getUTCMilliseconds();

  const totalMonths = y * 12 + m + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const maxDayInTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, maxDayInTargetMonth);

  return new Date(Date.UTC(targetYear, targetMonth, clampedDay, hh, mm, ss, ms));
}

export function formatDiscountLabel(value: DiscountValue, currency: Currency): string {
  if (value.kind === 'percent') {
    const p = Number(value.percent);
    return `${Number.isInteger(p) ? p : p.toFixed(1)}% OFF`;
  }
  const offMinor = value.offMinor[currency] ?? 0;
  const major = offMinor / 100;
  if (currency === 'NGN') {
    return `₦${Math.round(major).toLocaleString()} OFF`;
  }
  return `$${Number.isInteger(major) ? major : major.toFixed(2)} OFF`;
}

export function computeListMinor(
  planId: PlanId,
  interval: BillingInterval,
  currency: Currency,
  fxRateNgnPerUsd: number = 1400
): number {
  if (planId === 'free') return 0;
  const tier = TIER_PRICING[planId];
  const usd = interval === 'yearly' ? tier.yearlyUsd : tier.monthlyUsd;
  if (currency === 'USD') return Math.round(usd * 100);
  const ngnMajor = Math.ceil((usd * fxRateNgnPerUsd) / 100) * 100;
  return ngnMajor * 100; // kobo
}

export function quote(input: QuoteInput): QuoteResult {
  const {
    quoteId,
    planId,
    interval,
    currency,
    listMinorOverride,
    fxRateNgnPerUsd = 1400,
    promo,
    now,
    isExistingSubscriber = false,
    quoteTtlMinutes = 30,
  } = input;

  if (!['free', 'pro', 'plus', 'ultra'].includes(planId)) {
    return { ok: false, code: 'invalid_plan', message: 'Unknown subscription plan.' };
  }

  const listMinor =
    listMinorOverride !== undefined
      ? Math.max(0, Math.round(listMinorOverride))
      : computeListMinor(planId, interval, currency, fxRateNgnPerUsd);

  const nextChargeAt = addCalendarMonthsClamped(now, interval === 'yearly' ? 12 : 1).toISOString();
  const expiresAt = new Date(now.getTime() + quoteTtlMinutes * 60_000).toISOString();

  if (!promo) {
    return {
      ok: true,
      quote: {
        id: quoteId,
        planId,
        interval,
        currency,
        listMinor,
        dueNowMinor: listMinor,
        nextChargeMinor: listMinor,
        nextChargeAt,
        expiresAt,
        label: '',
      },
    };
  }

  if (promo.status !== 'active') {
    return { ok: false, code: 'promo_inactive', message: 'This promo code is not active.' };
  }

  const startsAtMs = Date.parse(promo.window.startsAt);
  const endsAtMs = Date.parse(promo.window.endsAt);
  const nowMs = now.getTime();

  if (Number.isFinite(startsAtMs) && nowMs < startsAtMs) {
    return { ok: false, code: 'promo_not_started', message: 'This promo code is not active yet.' };
  }
  if (Number.isFinite(endsAtMs) && nowMs > endsAtMs) {
    return { ok: false, code: 'promo_expired', message: 'This promo code has expired.' };
  }
  if (!promo.eligiblePlans.includes(planId)) {
    return { ok: false, code: 'promo_ineligible_plan', message: 'Promo does not apply to this plan.' };
  }
  if (!promo.eligibleIntervals.includes(interval)) {
    return {
      ok: false,
      code: 'promo_ineligible_interval',
      message: 'Promo does not apply to this billing interval.',
    };
  }
  if (interval === 'yearly' && !promo.stackableWithYearly) {
    return {
      ok: false,
      code: 'promo_not_stackable_yearly',
      message: 'This promo cannot be stacked with the yearly discount.',
    };
  }
  if (promo.newSubscribersOnly && isExistingSubscriber) {
    return {
      ok: false,
      code: 'promo_new_subscribers_only',
      message: 'This promo is for new subscribers only.',
    };
  }
  if (promo.maxRedemptions !== null && (promo.redemptionsUsed ?? 0) >= promo.maxRedemptions) {
    return {
      ok: false,
      code: 'promo_limit_reached',
      message: 'This promo code has reached its redemption limit.',
    };
  }
  if ((promo.accountRedemptionsUsed ?? 0) >= promo.perAccountLimit) {
    return {
      ok: false,
      code: 'promo_account_limit_reached',
      message: 'You have already redeemed this promo code.',
    };
  }

  let offMinor = 0;
  if (promo.value.kind === 'percent') {
    const pct = Math.max(0, Math.min(100, promo.value.percent));
    offMinor = Math.round((listMinor * pct) / 100);
  } else {
    const currencyOff = promo.value.offMinor[currency];
    if (currencyOff === undefined || currencyOff <= 0) {
      return {
        ok: false,
        code: 'promo_currency_unavailable',
        message: `Promo is not configured for ${currency}.`,
      };
    }
    offMinor = Math.round(currencyOff);
  }

  // Never allow price below zero
  const clampedOff = Math.min(listMinor, Math.max(0, offMinor));
  const dueNowMinor = Math.max(0, listMinor - clampedOff);

  const cyclesDiscounted =
    promo.duration.kind === 'once'
      ? 1
      : promo.duration.kind === 'repeating'
      ? Math.max(2, promo.duration.cycles)
      : null;

  const nextChargeMinor =
    cyclesDiscounted === 1 ? listMinor : dueNowMinor;

  return {
    ok: true,
    quote: {
      id: quoteId,
      planId,
      interval,
      currency,
      listMinor,
      discount: {
        promoId: promo.id,
        promoVersion: promo.version,
        code: promo.code.toUpperCase(),
        offMinor: clampedOff,
        cyclesDiscounted,
      },
      dueNowMinor,
      nextChargeMinor,
      nextChargeAt,
      expiresAt,
      label: formatDiscountLabel(promo.value, currency),
    },
  };
}
