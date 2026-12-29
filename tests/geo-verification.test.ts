import test from 'node:test';
import assert from 'node:assert/strict';
import {
  haversineKm,
  isCarrierCgnatIsp,
  validateNigerianCityState,
  verifyGeoConsensus,
} from '@/lib/geo/verifyGeo';

test('validateNigerianCityState corrects impossible Oke Mesi / Osun State mismatch to Ekiti', () => {
  const fixed = validateNigerianCityState('Oke Mesi', 'Osun State', 'NG');
  assert.equal(fixed.region, 'Ekiti');
  assert.equal(fixed.corrected, true);

  const ok = validateNigerianCityState('Enugu', 'Enugu State', 'NG');
  assert.equal(ok.region, 'Enugu');
  assert.equal(ok.corrected, false);

  const fct = validateNigerianCityState('Abuja', 'Federal Capital Territory', 'NG');
  assert.equal(fct.region, 'FCT');
  assert.equal(fct.corrected, false);
});

test('isCarrierCgnatIsp detects Nigerian mobile CGNAT networks', () => {
  assert.equal(isCarrierCgnatIsp('AS36873 Airtel Networks Limited'), true);
  assert.equal(isCarrierCgnatIsp('Airtel Networks Limited'), true);
  assert.equal(isCarrierCgnatIsp('AS29465 MTN Nigeria Communication Limited'), true);
  assert.equal(isCarrierCgnatIsp('AS37148 Globacom Limited'), true);
  assert.equal(isCarrierCgnatIsp('AS37044 EMTS Limited'), true);
  assert.equal(isCarrierCgnatIsp('Rack Centre Fiber Business'), false);
});

test('verifyGeoConsensus lets 4 agreeing providers defeat a stale Oke Mesi outlier', () => {
  const res = verifyGeoConsensus([
    { provider: 'ipinfo', country: 'NG', region: 'Lagos', city: 'Lagos', locality: null, lat: 6.4541, lng: 3.3947, timezone: 'Africa/Lagos', isp: 'AS36873 Airtel Networks Limited' },
    { provider: 'edge', country: 'NG', region: 'Lagos', city: 'Lagos', locality: null, lat: 6.5244, lng: 3.3792, timezone: 'Africa/Lagos', isp: null },
    { provider: 'ipwho', country: 'NG', region: 'Lagos', city: 'Ikeja', locality: null, lat: 6.6018, lng: 3.3489, timezone: 'Africa/Lagos', isp: 'Airtel Networks Limited' },
    { provider: 'freeipapi', country: 'NG', region: 'Lagos', city: 'Lagos', locality: null, lat: 6.51, lng: 3.38, timezone: 'Africa/Lagos', isp: null },
    { provider: 'ip_api', country: 'NG', region: 'Osun State', city: 'Oke Mesi', locality: null, lat: 7.8167, lng: 4.9167, timezone: 'Africa/Lagos', isp: 'Airtel Networks Limited' },
  ]);

  assert.equal(res.country, 'NG');
  assert.equal(res.region, 'Lagos');
  assert.equal(res.city, 'Lagos');
  assert.equal(res.verifiedVotes, 4);
  assert.equal(res.totalSources, 5);
  assert.equal(res.regionCorrected, true);
  assert.equal(res.carrierCgnat, true);
  assert.ok(res.alternatives.some((a) => a.includes('Oke Mesi')));
  // High spread (> 120 km) on a carrier CGNAT IP honestly lowers confidence instead of faking certainty
  assert.equal(res.confidence, 'low');
  assert.ok((res.spreadKm ?? 0) > 150);
});

test('verifyGeoConsensus marks tightly clustered non-CGNAT consensus as high confidence', () => {
  const res = verifyGeoConsensus([
    { provider: 'ipinfo', country: 'NG', region: 'Edo', city: 'Benin City', locality: null, lat: 6.335, lng: 5.6037, timezone: 'Africa/Lagos', isp: 'FiberOne Broadband' },
    { provider: 'edge', country: 'NG', region: 'Edo', city: 'Benin City', locality: null, lat: 6.34, lng: 5.61, timezone: 'Africa/Lagos', isp: null },
    { provider: 'ipwho', country: 'NG', region: 'Edo', city: 'Benin City', locality: null, lat: 6.331, lng: 5.62, timezone: 'Africa/Lagos', isp: 'FiberOne Broadband' },
    { provider: 'ipapi_co', country: 'NG', region: 'Edo', city: 'Benin City', locality: null, lat: 6.338, lng: 5.605, timezone: 'Africa/Lagos', isp: 'FiberOne Broadband' },
  ]);

  assert.equal(res.confidence, 'high');
  assert.equal(res.verifiedVotes, 4);
  assert.equal(res.totalSources, 4);
  assert.equal(res.carrierCgnat, false);
  assert.ok((res.spreadKm ?? 999) < 10);
  assert.equal(res.alternatives.length, 0);
});

test('haversineKm measures realistic Nigerian inter-city distances', () => {
  const lagosToEnugu = haversineKm(6.5244, 3.3792, 6.4584, 7.5086);
  assert.ok(lagosToEnugu > 420 && lagosToEnugu < 490);
});
