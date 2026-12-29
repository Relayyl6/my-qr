import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TIER_PRICING, PLANS, FEATURE_REQUIREMENTS } from '../lib/plans';
import { ENTITLEMENTS } from '../lib/entitlements';
import { PLANS as STRIPE_PLANS, calculatePlanNgnPrice } from '../lib/stripe';
import { quote } from '../lib/promos/quote';
import { normalizeRuleConditions, evaluateRules } from '../lib/routing/evaluate';

test('Pricing E2E: TIER_PRICING, Stripe PLANS, quote(), AI budgets, and white_label stay 100% aligned', () => {
  const now = new Date('2026-12-29T12:00:00Z');
  for (const tier of ['pro', 'plus', 'ultra'] as const) {
    const tp = TIER_PRICING[tier];
    const sp = STRIPE_PLANS[tier];
    assert.equal(sp.monthlyPrice, tp.monthlyUsd, `${tier} monthlyPrice mismatch`);
    assert.equal(sp.yearlyPrice, tp.yearlyUsd, `${tier} yearlyPrice mismatch`);
    assert.equal(
      Number((tp.yearlyMonthlyUsd * 12).toFixed(2)),
      tp.yearlyUsd,
      `${tier} yearlyUsd must equal yearlyMonthlyUsd * 12`
    );
    assert.equal(
      PLANS[tier].ai_budget_usd,
      ENTITLEMENTS[tier].ai_credits_monthly_cents / 100,
      `${tier} AI budget mismatch`
    );
    assert.equal(
      !PLANS[tier].branded_footer,
      ENTITLEMENTS[tier].white_label,
      `${tier} white_label / branded_footer mismatch`
    );

    const qMo = quote({
      quoteId: `qt_m_${tier}`,
      planId: tier,
      interval: 'monthly',
      currency: 'USD',
      fxRateNgnPerUsd: 1500,
      promo: null,
      now,
      isExistingSubscriber: false,
    });
    const qYr = quote({
      quoteId: `qt_y_${tier}`,
      planId: tier,
      interval: 'yearly',
      currency: 'USD',
      fxRateNgnPerUsd: 1500,
      promo: null,
      now,
      isExistingSubscriber: false,
    });
    assert.equal(qMo.ok, true);
    assert.equal(qYr.ok, true);
    if (qMo.ok && qYr.ok) {
      assert.equal(qMo.quote.dueNowMinor, Math.round(tp.monthlyUsd * 100));
      assert.equal(qYr.quote.dueNowMinor, Math.round(tp.yearlyUsd * 100));
      assert.equal(qMo.quote.nextChargeMinor, Math.round(tp.monthlyUsd * 100));
      assert.equal(qYr.quote.nextChargeMinor, Math.round(tp.yearlyUsd * 100));
    }

    const ngnMo = calculatePlanNgnPrice(tier, 'month', 1500);
    const ngnYr = calculatePlanNgnPrice(tier, 'year', 1500);
    assert.ok(ngnMo.ngnPrice > 0 && ngnMo.ngnPrice % 100 === 0);
    assert.ok(ngnYr.ngnPrice > ngnMo.ngnPrice * 8);
  }

  assert.equal(FEATURE_REQUIREMENTS.white_label.requiredTier, 'plus');

  // Verify Paystack/Stripe checkout & webhook E2E hardening invariants
  const checkoutSrc = fs.readFileSync('app/api/billing/checkout/route.ts', 'utf8');
  assert.match(checkoutSrc, /promo\.status !== "active"/);
  assert.match(checkoutSrc, /stripe\.checkout\.sessions\.create/);
  assert.match(checkoutSrc, /releaseReason: "gateway_exception"/);
  assert.match(checkoutSrc, /billingOwner\.tier !== "anonymous"/);

  const paystackSrc = fs.readFileSync('app/api/webhooks/paystack/route.ts', 'utf8');
  assert.match(paystackSrc, /providerSubscriptionCode/);
  assert.match(paystackSrc, /providerEmailToken/);
  assert.match(paystackSrc, /eventType === 'subscription\.create'/);
  assert.match(paystackSrc, /renewalNgnKobo/);

  const stripeSrc = fs.readFileSync('app/api/webhooks/stripe/route.ts', 'utf8');
  assert.match(stripeSrc, /case "invoice\.paid"/);
  assert.match(stripeSrc, /case "invoice\.payment_succeeded"/);
  assert.match(stripeSrc, /nextChargeMinorUsd/);

  const pricingTableSrc = fs.readFileSync('components/PricingTable.tsx', 'utf8');
  assert.match(pricingTableSrc, /\/\?auth=signin&next=/);
});

test('Routing canonicalizer evaluates both array and legacy object conditions including mobile', () => {
  const fromObj = normalizeRuleConditions({ device: 'mobile', country: 'ng' });
  assert.equal(fromObj.length, 2);
  assert.deepEqual(fromObj[0], { type: 'device', value: 'ios,android' });
  assert.deepEqual(fromObj[1], { type: 'country', value: 'NG' });

  const rules = [
    { id: 'r1', priority: 10, conditions: { device: 'mobile' }, destination: 'https://m.example.com' },
    { id: 'r2', priority: 20, conditions: [{ type: 'country', value: 'NG' }], destination: 'https://ng.example.com' },
  ];
  const ngRes = evaluateRules(rules, 'https://fallback.example.com', {
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
    country: 'NG',
    now: new Date('2026-12-29T12:00:00Z'),
  });
  assert.equal(ngRes.destination, 'https://ng.example.com');
  assert.equal(ngRes.ruleFiredId, 'r2');

  const mobileRes = evaluateRules(rules, 'https://fallback.example.com', {
    userAgent: 'Mozilla/5.0 (Linux; Android 14)',
    country: 'US',
    now: new Date('2026-12-29T12:00:00Z'),
  });
  assert.equal(mobileRes.destination, 'https://m.example.com');
  assert.equal(mobileRes.ruleFiredId, 'r1');

  const deskRes = evaluateRules(rules, 'https://fallback.example.com', {
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    country: 'US',
    now: new Date('2026-12-29T12:00:00Z'),
  });
  assert.equal(deskRes.destination, 'https://fallback.example.com');
  assert.equal(deskRes.ruleFiredId, null);
});
