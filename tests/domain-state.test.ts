import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canPerformDomainAction,
  deriveBioHubVisibility,
  isWithinIcannTransferLock,
  mapLegacyOrderStatus,
} from '../lib/domains/stateMachine';

test('Workstream E: domain actions are gated strictly by authoritative provisioning status', () => {
  const now = new Date('2026-12-22T12:00:00Z');

  assert.equal(
    canPerformDomainAction({ status: 'awaiting_payment' }, 'use_for_qr_links', now).allowed,
    false
  );
  assert.equal(
    canPerformDomainAction({ status: 'registering' }, 'edit_security_toggles', now).allowed,
    false
  );
  assert.equal(
    canPerformDomainAction({ status: 'active' }, 'use_for_qr_links', now).allowed,
    true
  );
  assert.equal(
    canPerformDomainAction({ status: 'expired' }, 'renew_domain', now).allowed,
    true
  );
  assert.equal(
    canPerformDomainAction({ status: 'failed' }, 'renew_domain', now).allowed,
    false
  );
});

test('Workstream E: EPP code reveal enforces active status, 60-day ICANN lock, and re-authentication', () => {
  const now = new Date('2026-12-22T12:00:00Z');
  const recentReg = new Date(now.getTime() - 10 * 86_400_000).toISOString();
  const oldReg = new Date(now.getTime() - 90 * 86_400_000).toISOString();

  assert.equal(isWithinIcannTransferLock(recentReg, now), true);
  assert.equal(isWithinIcannTransferLock(oldReg, now), false);

  assert.equal(
    canPerformDomainAction(
      { status: 'active', registeredAt: recentReg, reauthenticated: true },
      'reveal_epp_code',
      now
    ).allowed,
    false
  );
  assert.equal(
    canPerformDomainAction(
      { status: 'active', registeredAt: oldReg, reauthenticated: false },
      'reveal_epp_code',
      now
    ).allowed,
    false
  );
  assert.equal(
    canPerformDomainAction(
      { status: 'active', registeredAt: oldReg, reauthenticated: true },
      'reveal_epp_code',
      now
    ).allowed,
    true
  );
});

test('Workstream E: legacy order statuses and Bio Hub visibility map cleanly', () => {
  assert.equal(mapLegacyOrderStatus('PENDING_PAYMENT'), 'awaiting_payment');
  assert.equal(mapLegacyOrderStatus('ACTIVE'), 'active');
  assert.equal(deriveBioHubVisibility('registering', 'live'), 'coming_soon');
  assert.equal(deriveBioHubVisibility('active', 'live'), 'live');
  assert.equal(deriveBioHubVisibility('active', 'draft'), 'draft');
});
