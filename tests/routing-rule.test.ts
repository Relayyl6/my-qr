import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveRule, type RoutingRule } from '../lib/routing/resolveRule';

const PLAYBOOK_RULES: RoutingRule[] = [
  {
    id: 'breakfast',
    label: 'Breakfast Menu (06:00–11:00)',
    destination: 'https://bistro.example.com/breakfast',
    match: { hours: [6, 11] },
  },
  {
    id: 'late-night',
    label: 'Late Night Bar (22:00–04:00)',
    destination: 'https://bistro.example.com/bar',
    match: { hours: [22, 4] },
  },
  {
    id: 'ios-app',
    label: 'iOS App Store',
    destination: 'https://apps.apple.com/app/bistro',
    match: { device: 'ios' },
  },
  {
    id: 'ng-promo',
    label: 'Nigeria Local Checkout',
    destination: 'https://bistro.example.com/ng',
    match: { countries: ['NG'] },
  },
];

test('Workstream K: resolveRule evaluates dayparting, overnight wrap, device OS, country, and fallback deterministically', () => {
  const morning = resolveRule(PLAYBOOK_RULES, 'https://bistro.example.com', {
    device: 'android',
    hour: 8,
    country: 'US',
  });
  assert.equal(morning.matchedRuleId, 'breakfast');
  assert.equal(morning.usedFallback, false);

  const midnight = resolveRule(PLAYBOOK_RULES, 'https://bistro.example.com', {
    device: 'desktop',
    hour: 1,
    country: 'GB',
  });
  assert.equal(midnight.matchedRuleId, 'late-night');

  const iosAfternoon = resolveRule(PLAYBOOK_RULES, 'https://bistro.example.com', {
    device: 'ios',
    hour: 15,
    country: 'US',
  });
  assert.equal(iosAfternoon.matchedRuleId, 'ios-app');

  const ngAfternoon = resolveRule(PLAYBOOK_RULES, 'https://bistro.example.com', {
    device: 'android',
    hour: 15,
    country: 'ng',
  });
  assert.equal(ngAfternoon.matchedRuleId, 'ng-promo');

  const fallback = resolveRule(PLAYBOOK_RULES, 'https://bistro.example.com', {
    device: 'desktop',
    hour: 15,
    country: 'DE',
  });
  assert.equal(fallback.usedFallback, true);
  assert.equal(fallback.destination, 'https://bistro.example.com');
});
