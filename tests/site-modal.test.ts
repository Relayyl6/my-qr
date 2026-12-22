import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  shouldShowSiteModal,
  type SiteModalRuleConfig,
  type SiteModalRuntimeState,
} from '../lib/modals/shouldShow';

const NOW = Date.UTC(2026, 11, 22, 12, 0, 0);

const BASE_CONFIG: SiteModalRuleConfig = {
  id: 'promo-1',
  variant: 'promo',
  trigger: { kind: 'delay', ms: 1200 },
  audience: 'all',
  routes: { include: [], exclude: ['/pricing'] },
  frequency: { cooldownDays: 7, maxPerSession: 1 },
  status: 'active',
  promoActive: true,
  promoEndsAt: new Date(NOW + 86_400_000).toISOString(),
};

const BASE_STATE: SiteModalRuntimeState = {
  pathname: '/',
  isAuthenticated: false,
  isFinePointer: true,
  timeOnPageMs: 2000,
  scrollDepthPct: 0,
  inputFocusedOrRecentlyTyped: false,
  createdLinkThisSession: false,
  dismissedAnyModalThisSession: false,
  shownThisSessionCount: 0,
  lastDismissedAtMs: null,
  saveDataEnabled: false,
  nowMs: NOW,
};

test('Workstream O: shouldShowSiteModal enforces route, cooldown, exit-intent, typing, save-data, and expiry rules', () => {
  assert.equal(shouldShowSiteModal(BASE_CONFIG, BASE_STATE), true);

  // Paused or expired promo
  assert.equal(shouldShowSiteModal({ ...BASE_CONFIG, status: 'paused' }, BASE_STATE), false);
  assert.equal(
    shouldShowSiteModal(
      { ...BASE_CONFIG, promoEndsAt: new Date(NOW - 1000).toISOString() },
      BASE_STATE
    ),
    false
  );

  // Excluded routes
  for (const excluded of ['/admin', '/checkout', '/login', '/pricing', '/c/alice', '/m/bistro', '/w/cafe', '/bio/acme.com']) {
    assert.equal(
      shouldShowSiteModal(BASE_CONFIG, { ...BASE_STATE, pathname: excluded }),
      false,
      `Expected ${excluded} to suppress site modal`
    );
  }

  // Never show while typing, after creating a link, or with Save-Data enabled
  assert.equal(shouldShowSiteModal(BASE_CONFIG, { ...BASE_STATE, inputFocusedOrRecentlyTyped: true }), false);
  assert.equal(shouldShowSiteModal(BASE_CONFIG, { ...BASE_STATE, createdLinkThisSession: true }), false);
  assert.equal(shouldShowSiteModal(BASE_CONFIG, { ...BASE_STATE, saveDataEnabled: true }), false);

  // exit_intent never fires on touch devices
  const exitCfg: SiteModalRuleConfig = {
    ...BASE_CONFIG,
    trigger: { kind: 'exit_intent', minTimeOnPageMs: 5000 },
  };
  assert.equal(shouldShowSiteModal(exitCfg, { ...BASE_STATE, isFinePointer: false, timeOnPageMs: 9000 }), false);
  assert.equal(shouldShowSiteModal(exitCfg, { ...BASE_STATE, isFinePointer: true, timeOnPageMs: 9000 }), true);

  // Cooldown suppresses within 7 days and allows after 8 days
  assert.equal(
    shouldShowSiteModal(BASE_CONFIG, { ...BASE_STATE, lastDismissedAtMs: NOW - 3 * 86_400_000 }),
    false
  );
  assert.equal(
    shouldShowSiteModal(BASE_CONFIG, { ...BASE_STATE, lastDismissedAtMs: NOW - 8 * 86_400_000 }),
    true
  );
});

test('Workstream O: automatic geolocation triggers are removed from trackers and Cooldown leak removed from EntryPromoModal', () => {
  const siteTracker = fs.readFileSync(
    path.join(process.cwd(), 'components/SiteVisitorTracker.tsx'),
    'utf8'
  );
  const beacon = fs.readFileSync(
    path.join(process.cwd(), 'components/MicroSaasTelemetryBeacon.tsx'),
    'utf8'
  );
  const modal = fs.readFileSync(
    path.join(process.cwd(), 'components/EntryPromoModal.tsx'),
    'utf8'
  );

  assert.equal(siteTracker.includes('navigator.geolocation'), false);
  assert.equal(siteTracker.includes('getClientCoordinates'), false);
  assert.equal(beacon.includes('navigator.geolocation'), false);
  assert.equal(beacon.includes('getClientCoordinates'), false);
  assert.equal(modal.includes('Cooldown:'), false);
});
