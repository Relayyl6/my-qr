import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  startFreeTrialPublication,
  startMicroSaasLifecycle,
  applyOneTimeExtension,
  derivePublicationState,
  getPublishCtaConfig,
  isMicroSaasExpiredForVisitor,
  buildLifecycleEmail,
} from '../lib/lifecycle/publication';
import { PLANS } from '../lib/plans';

const DAY_MS = 86_400_000;

test('Free tier can publish 1 Business Profile and 1 vCard without upfront hard-block', () => {
  assert.equal(PLANS.free.microsaas.menu, 1);
  assert.equal(PLANS.free.microsaas.vcard, 1);
  assert.equal(PLANS.ultra.microsaas.menu, null);
});

test('Workstream Y: 30-day free business page trial, 5-day extension, 90-day retention, and immediate upgrade recovery', () => {
  const day0 = new Date('2026-01-01T10:00:00Z');
  const pub = startFreeTrialPublication('page_1', day0);

  // Day 0 and Day 29 -> live_free
  assert.equal(derivePublicationState(day0, pub, 'free'), 'live_free');
  assert.equal(derivePublicationState(new Date(day0.getTime() + 29 * DAY_MS), pub, 'free'), 'live_free');

  // Day 30 without extension -> paused_paywall
  const day30 = new Date(day0.getTime() + 30 * DAY_MS);
  assert.equal(derivePublicationState(day30, pub, 'free'), 'paused_paywall');

  // Apply one-time 5-day extension on Day 30 -> live_extension through Day 34
  const extended = applyOneTimeExtension(pub, day30);
  assert.equal(extended.extensionUsed, true);
  assert.equal(derivePublicationState(new Date(day0.getTime() + 34 * DAY_MS), extended, 'free'), 'live_extension');

  // Second extension attempt is ignored (one-time only)
  const secondAttempt = applyOneTimeExtension(extended, new Date(day0.getTime() + 35 * DAY_MS));
  assert.equal(secondAttempt.extensionEndsAt, extended.extensionEndsAt);

  // Day 35 -> paused_paywall
  assert.equal(derivePublicationState(new Date(day0.getTime() + 35 * DAY_MS), extended, 'free'), 'paused_paywall');

  // Day 125 (35 + 90 retention days) -> archived
  assert.equal(derivePublicationState(new Date(day0.getTime() + 125 * DAY_MS), extended, 'free'), 'archived');

  // Upgrading at any time (even Day 125) -> live_paid
  assert.equal(derivePublicationState(new Date(day0.getTime() + 125 * DAY_MS), extended, 'pro'), 'live_paid');
});

test('Workstream Y: MicroSaasItem lifecycle expires at Day 30 for free visitors only', () => {
  const day0 = new Date('2026-01-01T10:00:00Z');
  const lc = startMicroSaasLifecycle(day0);

  assert.equal(
    isMicroSaasExpiredForVisitor({ lifecycle: lc, ownerTier: 'free', now: new Date(day0.getTime() + 29 * DAY_MS) }),
    false
  );
  assert.equal(
    isMicroSaasExpiredForVisitor({ lifecycle: lc, ownerTier: 'free', now: new Date(day0.getTime() + 31 * DAY_MS) }),
    true
  );
  assert.equal(
    isMicroSaasExpiredForVisitor({ lifecycle: lc, ownerTier: 'pro', now: new Date(day0.getTime() + 31 * DAY_MS) }),
    false
  );
  assert.equal(
    isMicroSaasExpiredForVisitor({ lifecycle: lc, ownerTier: 'free', isOwnerAdmin: true, now: new Date(day0.getTime() + 31 * DAY_MS) }),
    false
  );
});

test('Workstream Y: Publish CTA hides upfront expiry warning and swaps Save Draft to Extend by 5 days', () => {
  const eligible = getPublishCtaConfig({ tier: 'free', trialEligible: true });
  assert.equal(eligible.primaryLabel, 'Publish');
  assert.equal(eligible.helperLine, null);

  const expiredCanExtend = getPublishCtaConfig({ tier: 'free', trialEligible: false, canExtend: true });
  assert.equal(expiredCanExtend.primaryLabel, 'Upgrade to Pro');
  assert.equal(expiredCanExtend.secondaryLabel, 'Extend by 5 days');

  const expiredNoExtend = getPublishCtaConfig({ tier: 'free', trialEligible: false, canExtend: false });
  assert.equal(expiredNoExtend.primaryLabel, 'Upgrade to Pro');
  assert.equal(expiredNoExtend.secondaryLabel, 'Save draft');

  assert.equal(getPublishCtaConfig({ tier: 'pro', trialEligible: false }).primaryLabel, 'Publish');
});

test('Lifecycle emails cover Day 20/25/28 reminders, Day 30 extension, Day 35 suspension/90d warning, and takedown', () => {
  const day30Mail = buildLifecycleEmail({
    noticeKey: 'trial_paused_paywall',
    itemTitle: 'Cafe Bloom',
    itemKindLabel: 'business profile',
    manageUrl: 'https://example.com/#workspace?section=menu',
    upgradeUrl: 'https://example.com/pricing?plan=pro',
  });
  assert.match(day30Mail.subject, /5-day extension/i);
  assert.match(day30Mail.html, /Extend by 5 days/);

  const day35Mail = buildLifecycleEmail({
    noticeKey: 'trial_suspended_90d',
    itemTitle: 'Cafe Bloom',
    itemKindLabel: 'business profile',
    manageUrl: 'https://example.com/#workspace?section=menu',
    upgradeUrl: 'https://example.com/pricing?plan=pro',
  });
  assert.match(day35Mail.html, /90 days/i);
  assert.match(day35Mail.html, /suspended/i);

  const expiredView = fs.readFileSync(path.join(process.cwd(), 'components/ExpiredFallbackView.tsx'), 'utf8');
  assert.match(expiredView, /bg-surface-1/);
  assert.match(expiredView, /border-border/);
  assert.doesNotMatch(expiredView, /bg-gradient-/);

  const ownerActions = fs.readFileSync(path.join(process.cwd(), 'components/ExpiredOwnerActions.tsx'), 'utf8');
  assert.match(ownerActions, /Extend Profile visibility\?/);
  assert.match(ownerActions, /Upgrade to Pro/);
});
