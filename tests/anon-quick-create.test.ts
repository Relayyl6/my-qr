import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANON_MAX_LIVE_LINKS,
  canAnonCreateAnotherLink,
  createAnonSessionToken,
  verifyAnonSessionToken,
} from '../lib/anon/quickCreate';

test('Workstream Q: anonymous session tokens sign & verify with HMAC and reject tampering', () => {
  const { sessionId, signedToken } = createAnonSessionToken();
  assert.equal(verifyAnonSessionToken(signedToken), sessionId);

  // Tampered payload or signature must fail
  assert.equal(verifyAnonSessionToken(`${sessionId}.invalid`), null);
  assert.equal(verifyAnonSessionToken(`deadbeefdeadbeef.${signedToken.split('.')[1]}`), null);
  assert.equal(verifyAnonSessionToken(''), null);
  assert.equal(verifyAnonSessionToken(null), null);
});

test('Workstream Q: anonymous quick-create enforces 5 live link cap from ENTITLEMENTS', () => {
  assert.equal(ANON_MAX_LIVE_LINKS, 5);
  assert.deepEqual(canAnonCreateAnotherLink(0), { allowed: true, remaining: 5, limit: 5 });
  assert.deepEqual(canAnonCreateAnotherLink(4), { allowed: true, remaining: 1, limit: 5 });
  assert.deepEqual(canAnonCreateAnotherLink(5), { allowed: false, remaining: 0, limit: 5 });
  assert.deepEqual(canAnonCreateAnotherLink(9), { allowed: false, remaining: 0, limit: 5 });
});
