import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startFreeTrialPublication,
  applyOneTimeExtension,
  derivePublicationState,
  getPublishCtaConfig,
} from '../lib/lifecycle/publication';

const DAY_MS = 86_400_000;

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

  // Day 35 -> paused_paywall
  assert.equal(derivePublicationState(new Date(day0.getTime() + 35 * DAY_MS), extended, 'free'), 'paused_paywall');

  // Day 125 (35 + 90 retention days) -> archived
  assert.equal(derivePublicationState(new Date(day0.getTime() + 125 * DAY_MS), extended, 'free'), 'archived');

  // Upgrading at any time (even Day 125) -> live_paid
  assert.equal(derivePublicationState(new Date(day0.getTime() + 125 * DAY_MS), extended, 'pro'), 'live_paid');
});

test('Workstream Y: Publish CTA copy adapts cleanly for free trial eligible vs used vs paid', () => {
  assert.equal(getPublishCtaConfig({ tier: 'free', trialEligible: true }).primaryLabel, 'Publish free for 30 days');
  assert.equal(getPublishCtaConfig({ tier: 'free', trialEligible: false }).primaryLabel, 'Upgrade to Pro to publish');
  assert.equal(getPublishCtaConfig({ tier: 'pro', trialEligible: false }).primaryLabel, 'Publish');
});
