import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGraceWindow,
  getDueGraceNotices,
  canLinkRedirectAfterDowngrade,
} from '../lib/lifecycle/grace';

const DAY_MS = 86_400_000;

test('Workstream Z: 30-day downgrade grace window, 90-day anti-cycling cap, and notice schedule', () => {
  const day0 = new Date('2026-06-01T00:00:00Z');
  const win = createGraceWindow({
    id: 'gw_1',
    accountId: 'acc_1',
    fromPlan: 'ultra',
    toPlan: 'free',
    reason: 'user_downgrade',
    effectiveAt: day0,
  });

  assert.equal(win.status, 'active');
  assert.equal(Date.parse(win.graceEndsAt) - Date.parse(win.effectiveAt), 30 * DAY_MS);
  assert.equal(Date.parse(win.retentionEndsAt) - Date.parse(win.graceEndsAt), 90 * DAY_MS);

  // Notice schedule
  assert.deepEqual(getDueGraceNotices(win, day0), ['effective']);
  assert.deepEqual(getDueGraceNotices(win, new Date(day0.getTime() + 7 * DAY_MS)), ['effective', 'day_7']);
  assert.deepEqual(
    getDueGraceNotices(
      { ...win, noticesSent: [{ key: 'effective', at: day0.toISOString() }, { key: 'day_7', at: day0.toISOString() }] },
      new Date(day0.getTime() + 29 * DAY_MS)
    ),
    ['day_21', 'day_27', 'final_day']
  );

  // Anti-cycling: downgrading again 40 days later yields 0 remaining grace days
  const second = createGraceWindow({
    id: 'gw_2',
    accountId: 'acc_1',
    fromPlan: 'pro',
    toPlan: 'free',
    reason: 'user_downgrade',
    effectiveAt: new Date(day0.getTime() + 40 * DAY_MS),
    priorGraceWindows: [win],
  });
  assert.equal(second.status, 'ended');
  assert.equal(second.graceEndsAt, second.effectiveAt);
});

test('Workstream Z: printed QR and dynamic link redirects never die on downgrade', () => {
  assert.equal(canLinkRedirectAfterDowngrade({ isFlaggedAbuse: false, isDeleted: false }), true);
  assert.equal(canLinkRedirectAfterDowngrade({ isFlaggedAbuse: true, isDeleted: false }), false);
  assert.equal(canLinkRedirectAfterDowngrade({ isFlaggedAbuse: false, isDeleted: true }), false);
});
