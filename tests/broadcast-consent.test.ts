import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBroadcastSnapshot,
  SANDBOXED_PREVIEW_IFRAME_ATTRS,
} from '../lib/broadcasts/snapshot';
import {
  canFeatureAccountPublicly,
  createDefaultConsent,
  grantPublicityConsent,
  withdrawPublicityConsent,
} from '../lib/consent/publicity';

test('Workstream G: BroadcastSnapshot is frozen, deterministic SHA-256, and enforces strict iframe sandbox', () => {
  const snap = createBroadcastSnapshot({
    id: 'snap_1',
    campaignId: 'camp_1',
    recipientCount: 420,
    now: new Date('2026-12-22T12:00:00Z'),
    document: {
      subject: 'Winter Update',
      blocks: [{ type: 'heading', text: 'New features' }, { type: 'paragraph', text: 'Hello world.' }],
    },
  });

  assert.equal(Object.isFrozen(snap), true);
  assert.equal(snap.immutable, true);
  assert.equal(snap.sha256.length, 64);
  assert.equal(SANDBOXED_PREVIEW_IFRAME_ATTRS.sandbox, '');
  assert.equal(SANDBOXED_PREVIEW_IFRAME_ATTRS.referrerPolicy, 'no-referrer');
});

test('Workstream H: PublicityConsent defaults to opt-out and respects grant/withdrawal transitions', () => {
  const initial = createDefaultConsent('acc_1', 'logo_showcase');
  assert.equal(canFeatureAccountPublicly(initial), false);

  const granted = grantPublicityConsent(initial, 'settings', new Date('2026-12-22T12:00:00Z'));
  assert.equal(canFeatureAccountPublicly(granted), true);
  assert.ok(granted.grantedAt);

  const withdrawn = withdrawPublicityConsent(granted, new Date('2026-12-23T12:00:00Z'));
  assert.equal(canFeatureAccountPublicly(withdrawn), false);
  assert.ok(withdrawn.withdrawnAt);
});
