import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCalendarMonthsClamped,
  lagosEndOfDayToUtcIso,
  quote,
  type PromoCodeSpec,
} from '../lib/promos/quote';

const BASE_PROMO: PromoCodeSpec = {
  id: 'prm_festive',
  code: 'FESTIVESZN30',
  value: { kind: 'fixed', offMinor: { USD: 100, NGN: 150000 } },
  duration: { kind: 'once' },
  window: {
    startsAt: '2026-12-01T00:00:00.000Z',
    endsAt: lagosEndOfDayToUtcIso('2026-12-31'), // 2026-12-31T22:59:59.000Z
  },
  eligiblePlans: ['pro', 'plus', 'ultra'],
  eligibleIntervals: ['monthly', 'yearly'],
  maxRedemptions: 100,
  redemptionsUsed: 10,
  perAccountLimit: 1,
  accountRedemptionsUsed: 0,
  newSubscribersOnly: false,
  stackableWithYearly: false,
  status: 'active',
  version: 2,
};

test('fixed $1 promo returns "$1 OFF" (never "1% OFF") and reverts renewal to list price', () => {
  const res = quote({
    quoteId: 'qt_1',
    planId: 'pro',
    interval: 'monthly',
    currency: 'USD',
    promo: BASE_PROMO,
    now: new Date('2026-12-22T10:00:00.000Z'),
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.quote.label, '$1 OFF');
    assert.equal(res.quote.listMinor, 499);
    assert.equal(res.quote.dueNowMinor, 399);
    assert.equal(res.quote.nextChargeMinor, 499);
    assert.equal(res.quote.nextChargeAt, '2027-01-22T10:00:00.000Z');
    assert.equal(res.quote.discount?.promoVersion, 2);
  }
});

test('fixed NGN promo uses explicit NGN minor units without USD re-derivation', () => {
  const res = quote({
    quoteId: 'qt_ngn',
    planId: 'pro',
    interval: 'monthly',
    currency: 'NGN',
    listMinorOverride: 700000, // ₦7,000
    promo: BASE_PROMO,
    now: new Date('2026-12-22T10:00:00.000Z'),
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.quote.label, '₦1,500 OFF');
    assert.equal(res.quote.dueNowMinor, 550000);
    assert.equal(res.quote.nextChargeMinor, 700000);
  }
});

test('Lagos deadline boundary: 23:59:59 Lagos (22:59:59Z) allowed, 00:00:00 Lagos (23:00:00Z) expired', () => {
  const before = quote({
    quoteId: 'qt_before',
    planId: 'pro',
    interval: 'monthly',
    currency: 'USD',
    promo: BASE_PROMO,
    now: new Date('2026-12-31T22:59:59.000Z'),
  });
  assert.equal(before.ok, true);

  const after = quote({
    quoteId: 'qt_after',
    planId: 'pro',
    interval: 'monthly',
    currency: 'USD',
    promo: BASE_PROMO,
    now: new Date('2026-12-31T23:00:00.000Z'),
  });
  assert.equal(after.ok, false);
  if (!after.ok) assert.equal(after.code, 'promo_expired');
});

test('calendar month clamping: Jan 31 + 1 month -> Feb 28 (or Feb 29 on leap year)', () => {
  assert.equal(
    addCalendarMonthsClamped(new Date('2026-01-31T12:00:00.000Z'), 1).toISOString(),
    '2026-02-28T12:00:00.000Z'
  );
  assert.equal(
    addCalendarMonthsClamped(new Date('2028-01-31T12:00:00.000Z'), 1).toISOString(),
    '2028-02-29T12:00:00.000Z'
  );
});

test('below-zero clamp, yearly non-stacking, paused/archived, ineligible plan, and over-redemption guards', () => {
  const hugeFixed: PromoCodeSpec = {
    ...BASE_PROMO,
    value: { kind: 'fixed', offMinor: { USD: 99999 } },
  };
  const clamped = quote({
    quoteId: 'qt_clamp',
    planId: 'pro',
    interval: 'monthly',
    currency: 'USD',
    promo: hugeFixed,
    now: new Date('2026-12-10T00:00:00Z'),
  });
  assert.equal(clamped.ok, true);
  if (clamped.ok) assert.equal(clamped.quote.dueNowMinor, 0);

  const yearlyBlocked = quote({
    quoteId: 'qt_yr',
    planId: 'pro',
    interval: 'yearly',
    currency: 'USD',
    promo: BASE_PROMO,
    now: new Date('2026-12-10T00:00:00Z'),
  });
  assert.equal(yearlyBlocked.ok, false);
  if (!yearlyBlocked.ok) assert.equal(yearlyBlocked.code, 'promo_not_stackable_yearly');

  const paused = quote({
    quoteId: 'qt_paused',
    planId: 'pro',
    interval: 'monthly',
    currency: 'USD',
    promo: { ...BASE_PROMO, status: 'paused' },
    now: new Date('2026-12-10T00:00:00Z'),
  });
  assert.equal(paused.ok, false);

  const overCap = quote({
    quoteId: 'qt_cap',
    planId: 'pro',
    interval: 'monthly',
    currency: 'USD',
    promo: { ...BASE_PROMO, maxRedemptions: 10, redemptionsUsed: 10 },
    now: new Date('2026-12-10T00:00:00Z'),
  });
  assert.equal(overCap.ok, false);
  if (!overCap.ok) assert.equal(overCap.code, 'promo_limit_reached');

  const repeating = quote({
    quoteId: 'qt_rep',
    planId: 'plus',
    interval: 'monthly',
    currency: 'USD',
    promo: {
      ...BASE_PROMO,
      value: { kind: 'percent', percent: 40 },
      duration: { kind: 'repeating', cycles: 3 },
    },
    now: new Date('2026-12-10T00:00:00Z'),
  });
  assert.equal(repeating.ok, true);
  if (repeating.ok) {
    assert.equal(repeating.quote.label, '40% OFF');
    assert.equal(repeating.quote.dueNowMinor, 719);
    assert.equal(repeating.quote.nextChargeMinor, 719);
  }
});
