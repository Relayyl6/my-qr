import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  validateExtendDays,
  computeExtendedDate,
  extendMicroSaasLifecycleSpec,
  DAY_MS,
} from '../lib/admin/visibility';
import { computeTierDisplayPrice } from '../lib/promos/display';
import { TIER_PRICING } from '../lib/plans';
import { quote } from '../lib/promos/quote';
import {
  PAYMENT_FAILED_GRACE_DAYS,
  createGraceWindow,
  getDuePaymentFailureNotices,
  buildGraceNoticeEmail,
} from '../lib/lifecycle/grace';

test('Admin visibility helpers validate days and extend active/expired assets cleanly', () => {
  assert.equal(validateExtendDays(5), 5);
  assert.equal(validateExtendDays('30'), 30);
  assert.equal(validateExtendDays(365), 365);
  assert.throws(() => validateExtendDays(0));
  assert.throws(() => validateExtendDays(-7));
  assert.throws(() => validateExtendDays(366));
  assert.throws(() => validateExtendDays(12.5));

  const now = new Date('2026-12-24T00:00:00Z');
  // Expired asset extends from now
  const fromExpired = computeExtendedDate(new Date('2026-12-01T00:00:00Z'), now, 10);
  assert.equal(fromExpired.toISOString(), new Date(now.getTime() + 10 * DAY_MS).toISOString());

  // Still-active asset stacks on top of existing end date
  const future = new Date(now.getTime() + 5 * DAY_MS);
  const fromActive = computeExtendedDate(future, now, 10);
  assert.equal(fromActive.toISOString(), new Date(now.getTime() + 15 * DAY_MS).toISOString());

  // Micro-SaaS lifecycle clears paused/archived state and sets live_extension
  const { nextSpec, lifecycle } = extendMicroSaasLifecycleSpec(
    {
      title: 'My Store',
      lifecycle: { state: 'archived', pausedAt: '2026-10-01T00:00:00Z', archivedAt: '2026-12-01T00:00:00Z', extensionUsed: true },
    },
    now,
    21
  );
  assert.equal(nextSpec.title, 'My Store');
  assert.equal(lifecycle.state, 'live_extension');
  assert.equal(lifecycle.pausedAt, null);
  assert.equal(lifecycle.archivedAt, null);
  assert.equal(lifecycle.extensionEndsAt, new Date(now.getTime() + 21 * DAY_MS).toISOString());
});

test('Pricing differentiation: $1 fixed discount + annual toggle matches server quote()', () => {
  const nonStackablePromo = {
    code: 'SAVE1',
    type: 'fixed',
    value: 1,
    stackableWithYearly: false,
    billingPeriod: 'both',
  };
  const stackablePromo = { ...nonStackablePromo, stackableWithYearly: true };

  // Monthly Pro: $4.99 - $1.00 = $3.99/mo
  const proMonthly = computeTierDisplayPrice({
    ...TIER_PRICING.pro,
    interval: 'month',
    promo: nonStackablePromo,
  });
  assert.equal(proMonthly.discountedTotal, 3.99);
  assert.equal(proMonthly.discountedMonthlyEq, 3.99);
  assert.equal(proMonthly.isDiscounted, true);

  // Yearly Pro with NON-stackable $1 promo: stays at $47.99/yr ($3.99/mo) and flags blocked
  const proYearlyBlocked = computeTierDisplayPrice({
    ...TIER_PRICING.pro,
    interval: 'year',
    promo: nonStackablePromo,
  });
  assert.equal(proYearlyBlocked.discountedTotal, 47.99);
  assert.equal(proYearlyBlocked.discountedMonthlyEq, 3.99);
  assert.equal(proYearlyBlocked.isDiscounted, false);
  assert.equal(proYearlyBlocked.promoBlockedOnYearly, true);

  // Yearly Pro with STACKABLE $1 promo: $47.99 - $1.00 = $46.99/yr -> $3.92/mo (NOT $2.99/mo!)
  const proYearlyStackable = computeTierDisplayPrice({
    ...TIER_PRICING.pro,
    interval: 'year',
    promo: stackablePromo,
  });
  assert.equal(proYearlyStackable.discountedTotal, 46.99);
  assert.equal(proYearlyStackable.discountedMonthlyEq, 3.92);
  assert.equal(proYearlyStackable.isDiscounted, true);
  assert.equal(proYearlyStackable.promoBlockedOnYearly, false);

  // Verify exact parity with server quote()
  const serverQuote = quote({
    quoteId: 'qt_parity',
    planId: 'pro',
    interval: 'yearly',
    currency: 'USD',
    now: new Date('2026-12-24T00:00:00Z'),
    promo: {
      id: 'p1',
      code: 'SAVE1',
      value: { kind: 'fixed', offMinor: { USD: 100 } },
      duration: { kind: 'once' },
      window: { startsAt: '2026-01-01T00:00:00Z', endsAt: '2027-12-31T00:00:00Z' },
      eligiblePlans: ['pro', 'plus', 'ultra'],
      eligibleIntervals: ['monthly', 'yearly'],
      maxRedemptions: null,
      perAccountLimit: 1,
      newSubscribersOnly: false,
      stackableWithYearly: true,
      status: 'active',
      version: 1,
    },
  });
  assert.equal(serverQuote.ok, true);
  if (serverQuote.ok) {
    assert.equal(serverQuote.quote.dueNowMinor, Math.round(proYearlyStackable.discountedTotal * 100));
  }

  // Plus & Ultra stackable yearly math check
  const plusYearly = computeTierDisplayPrice({ ...TIER_PRICING.plus, interval: 'year', promo: stackablePromo });
  assert.equal(plusYearly.discountedTotal, 118.99);
  assert.equal(plusYearly.discountedMonthlyEq, 9.92);

  const ultraYearly = computeTierDisplayPrice({ ...TIER_PRICING.ultra, interval: 'year', promo: stackablePromo });
  assert.equal(ultraYearly.discountedTotal, 190.99);
  assert.equal(ultraYearly.discountedMonthlyEq, 15.92);
});

test('Failed payment opens a 10-day grace window with consistent reminders and downgrade email', () => {
  assert.equal(PAYMENT_FAILED_GRACE_DAYS, 10);
  const day0 = new Date('2026-12-01T00:00:00Z');
  const win = createGraceWindow({
    id: 'gw_payfail',
    accountId: 'acc_pro',
    fromPlan: 'pro',
    toPlan: 'free',
    reason: 'payment_failed',
    effectiveAt: day0,
  });

  assert.equal(win.status, 'active');
  assert.equal(Date.parse(win.graceEndsAt) - Date.parse(win.effectiveAt), 10 * DAY_MS);
  assert.equal(Date.parse(win.retentionEndsAt) - Date.parse(win.graceEndsAt), 90 * DAY_MS);

  assert.deepEqual(getDuePaymentFailureNotices(win, day0), ['effective']);
  assert.deepEqual(getDuePaymentFailureNotices(win, new Date(day0.getTime() + 1 * DAY_MS)), ['effective', 'day_1']);
  assert.deepEqual(
    getDuePaymentFailureNotices(
      { ...win, noticesSent: [{ key: 'effective', at: day0.toISOString() }, { key: 'day_1', at: day0.toISOString() }] },
      new Date(day0.getTime() + 9 * DAY_MS)
    ),
    ['day_3', 'day_5', 'day_7', 'day_9', 'final_day']
  );

  const reminderMail = buildGraceNoticeEmail({
    recipientName: 'Leonard Oseghale',
    fromPlan: 'pro',
    reason: 'payment_failed',
    noticeKey: 'day_7',
    graceEndsAt: new Date(win.graceEndsAt),
    appUrl: 'https://my-qr-sandy.vercel.app',
  });
  assert.match(reminderMail.subject, /DynamicQR Pro/);
  assert.match(reminderMail.html, /Switch to Annual/);
  assert.match(reminderMail.html, /keep redirecting/i);

  const downgradedMail = buildGraceNoticeEmail({
    recipientName: 'Leonard',
    fromPlan: 'pro',
    reason: 'payment_failed',
    noticeKey: 'downgraded',
    graceEndsAt: new Date(win.graceEndsAt),
    appUrl: 'https://my-qr-sandy.vercel.app',
    isDowngraded: true,
  });
  assert.match(downgradedMail.subject, /moved to Free/i);
  assert.match(downgradedMail.text, /10-day payment reminder window/);
});

test('All billing dunning, webhook, cron, promo, and modal wiring points are connected', () => {
  const root = process.cwd();
  const stripeWebhook = fs.readFileSync(path.join(root, 'app/api/webhooks/stripe/route.ts'), 'utf8');
  const paystackWebhook = fs.readFileSync(path.join(root, 'app/api/webhooks/paystack/route.ts'), 'utf8');
  const graceCron = fs.readFileSync(path.join(root, 'app/api/cron/grace-lifecycle/route.ts'), 'utf8');
  const promoValidate = fs.readFileSync(path.join(root, 'app/api/promo/validate/route.ts'), 'utf8');
  const headerNav = fs.readFileSync(path.join(root, 'components/HeaderNav.tsx'), 'utf8');

  assert.match(stripeWebhook, /case "invoice\.payment_failed":/);
  assert.match(stripeWebhook, /PAYMENT_FAILED_GRACE_DAYS/);
  assert.match(paystackWebhook, /PAYMENT_FAILED_GRACE_DAYS/);
  assert.match(paystackWebhook, /interval === 'yearly' \? 365 : 30/);
  assert.match(graceCron, /getDuePaymentFailureNotices/);
  assert.match(graceCron, /sendEmail/);
  assert.match(graceCron, /status: 'canceled'/);
  assert.match(promoValidate, /stackableWithYearly: promo\.stackableWithYearly/);
  assert.match(headerNav, /BillingGraceNoticeModal/);
});
