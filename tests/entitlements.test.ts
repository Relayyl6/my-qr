import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTOR_TIER_ORDER,
  ENTITLEMENTS,
  checkEntitlement,
  formatEntitlementLimit,
} from '../lib/entitlements';

test('ENTITLEMENTS uses null (never 999999) for all unlimited Ultra resources', () => {
  for (const tier of ACTOR_TIER_ORDER) {
    for (const [k, v] of Object.entries(ENTITLEMENTS[tier])) {
      assert.notEqual(v, 999999, `${tier}.${k} must never use magic 999999`);
      assert.notEqual(v, 99900, `${tier}.${k} must never use magic $999.00`);
    }
  }
  assert.equal(ENTITLEMENTS.ultra.links_total, null);
  assert.equal(ENTITLEMENTS.ultra.scans_monthly, null);
  assert.equal(ENTITLEMENTS.ultra.custom_domains, null);
  assert.equal(ENTITLEMENTS.ultra.pages_live, null);
  assert.equal(formatEntitlementLimit(null), 'Unlimited');
});

test('checkEntitlement enforces anonymous, free, pro, plus, ultra gates accurately', () => {
  const anonLink5 = checkEntitlement({ tier: 'anonymous' }, 'links_total', 5);
  assert.equal(anonLink5.allowed, true);
  const anonLink6 = checkEntitlement({ tier: 'anonymous' }, 'links_total', 6);
  assert.equal(anonLink6.allowed, false);
  assert.equal(anonLink6.upgradeTo, 'pro');

  const anonSlug = checkEntitlement({ tier: 'anonymous' }, 'custom_back_half');
  assert.equal(anonSlug.allowed, false);
  assert.equal(anonSlug.upgradeTo, 'free');

  const freeLogo = checkEntitlement({ tier: 'free' }, 'qr_logo_shapes_frames');
  assert.equal(freeLogo.allowed, false);
  assert.equal(freeLogo.upgradeTo, 'pro');
  assert.equal(freeLogo.upgradePriceMonthlyUsd, 4.99);

  const proDomain = checkEntitlement({ tier: 'pro' }, 'custom_domains', 1);
  assert.equal(proDomain.allowed, false);
  assert.equal(proDomain.upgradeTo, 'plus');

  const ultraLinks = checkEntitlement({ tier: 'ultra' }, 'links_total', 50000);
  assert.equal(ultraLinks.allowed, true);
  assert.equal(ultraLinks.limit, null);
});

test('checkEntitlement honors downgrade grace in use mode only, never in create mode', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  const actor = {
    tier: 'free' as const,
    graceFromTier: 'plus' as const,
    graceEndsAt: '2026-12-31T00:00:00Z',
  };

  assert.equal(checkEntitlement(actor, 'custom_domains', 1, { mode: 'create', now }).allowed, false);
  assert.equal(checkEntitlement(actor, 'custom_domains', 1, { mode: 'use', now }).allowed, true);

  const afterGrace = new Date('2027-01-02T00:00:00Z');
  assert.equal(checkEntitlement(actor, 'custom_domains', 1, { mode: 'use', now: afterGrace }).allowed, false);
});
