import test from 'node:test';
import assert from 'node:assert/strict';
import {
  haversineKm,
  isCarrierCgnatIsp,
  normalizeRegionLabel,
  sanitizeDisplayLocation,
  validateNigerianCityState,
  verifyGeoConsensus,
} from '@/lib/geo/verifyGeo';

test('validateNigerianCityState & normalizeRegionLabel handle ISO codes and Oke Mesi / Osun mismatch', () => {
  const fixed = validateNigerianCityState('Oke Mesi', 'Osun State', 'NG');
  assert.equal(fixed.region, 'Ekiti');
  assert.equal(fixed.corrected, true);

  assert.equal(normalizeRegionLabel('LA', 'NG'), 'Lagos');
  assert.equal(normalizeRegionLabel('EN', 'NG'), 'Enugu');
  assert.equal(normalizeRegionLabel('ED', 'NG'), 'Edo');
  assert.equal(normalizeRegionLabel('FC', 'NG'), 'FCT');
  assert.equal(normalizeRegionLabel('EK', 'NG'), 'Ekiti');
  assert.equal(normalizeRegionLabel('Abuja Federal Capital Territory', 'NG'), 'FCT');

  // Valid ISO code LA for Lagos must NOT trigger corrected: true
  const validIso = validateNigerianCityState('Lagos', 'LA', 'NG');
  assert.equal(validIso.region, 'Lagos');
  assert.equal(validIso.corrected, false);

  const ok = validateNigerianCityState('Enugu', 'Enugu State', 'NG');
  assert.equal(ok.region, 'Enugu');
  assert.equal(ok.corrected, false);
});

test('sanitizeDisplayLocation preserves 3-part labels and collapses duplicates without corrupting city', () => {
  // Regression test: previously rewrote "Egor, Benin City, Edo" -> "Egor, Edo, Edo"
  const threePart = sanitizeDisplayLocation('Egor, Benin City, Edo', null, 'NG');
  assert.equal(threePart.city, 'Egor, Benin City, Edo');
  assert.equal(threePart.region, 'Edo');
  assert.equal(threePart.corrected, false);

  const enuguDup = sanitizeDisplayLocation('Enugu, Enugu State', null, 'NG');
  assert.equal(enuguDup.city, 'Enugu');
  assert.equal(enuguDup.region, 'Enugu');

  const okeMesi = sanitizeDisplayLocation('Oke Mesi, Osun State', null, 'NG');
  assert.equal(okeMesi.city, 'Oke Mesi, Ekiti');
  assert.equal(okeMesi.region, 'Ekiti');
  assert.equal(okeMesi.corrected, true);
});

test('isCarrierCgnatIsp detects real Nigerian mobile CGNAT ASNs and skips fiber transit', () => {
  assert.equal(isCarrierCgnatIsp('AS36873 Airtel Networks Limited'), true);
  assert.equal(isCarrierCgnatIsp('Airtel Networks Limited'), true);
  assert.equal(isCarrierCgnatIsp('AS29465 MTN Nigeria Communication Limited'), true);
  assert.equal(isCarrierCgnatIsp('AS37148 Globacom Limited'), true);
  assert.equal(isCarrierCgnatIsp('AS37076 EMTS Limited'), true);
  assert.equal(isCarrierCgnatIsp('AS37044 Tangerine Limited'), false);
  assert.equal(isCarrierCgnatIsp('AS37282 MainOne Cable Company'), false);
  assert.equal(isCarrierCgnatIsp('Rack Centre Fiber Business'), false);
});

test('verifyGeoConsensus defeats stale Oke Mesi outlier and does not falsely mark winner regionCorrected', () => {
  const res = verifyGeoConsensus([
    { provider: 'ipinfo', country: 'NG', region: 'Lagos', city: 'Lagos', locality: null, lat: 6.4541, lng: 3.3947, timezone: 'Africa/Lagos', isp: 'AS36873 Airtel Networks Limited' },
    { provider: 'edge', country: 'NG', region: 'LA', city: 'Lagos', locality: null, lat: 6.5244, lng: 3.3792, timezone: 'Africa/Lagos', isp: null },
    { provider: 'ipwho', country: 'NG', region: 'Lagos', city: 'Ikeja', locality: null, lat: 6.6018, lng: 3.3489, timezone: 'Africa/Lagos', isp: 'Airtel Networks Limited' },
    { provider: 'freeipapi', country: 'NG', region: 'Lagos', city: 'Lagos', locality: null, lat: 6.51, lng: 3.38, timezone: 'Africa/Lagos', isp: null },
    { provider: 'ip_api', country: 'NG', region: 'Osun State', city: 'Oke Mesi', locality: null, lat: 7.8167, lng: 4.9167, timezone: 'Africa/Lagos', isp: 'Airtel Networks Limited' },
  ]);

  assert.equal(res.country, 'NG');
  assert.equal(res.region, 'Lagos');
  assert.equal(res.city, 'Lagos');
  assert.equal(res.verifiedVotes, 4);
  assert.equal(res.totalSources, 5);
  // Winner Lagos was NOT corrected — only the losing Oke Mesi outlier was corrected
  assert.equal(res.regionCorrected, false);
  assert.equal(res.carrierCgnat, true);
  assert.ok(res.alternatives.some((a) => a.includes('Oke Mesi, Ekiti')));
  assert.equal(res.confidence, 'low');
  assert.ok((res.spreadKm ?? 0) > 150);
});

test('verifyGeoConsensus keeps high confidence for tightly clustered non-CGNAT fiber even with 1 stale outlier', () => {
  const res = verifyGeoConsensus([
    { provider: 'ipinfo', country: 'NG', region: 'Edo', city: 'Benin City', locality: null, lat: 6.335, lng: 5.6037, timezone: 'Africa/Lagos', isp: 'FiberOne Broadband' },
    { provider: 'edge', country: 'NG', region: 'ED', city: 'Benin City', locality: null, lat: 6.34, lng: 5.61, timezone: 'Africa/Lagos', isp: null },
    { provider: 'ipwho', country: 'NG', region: 'Edo', city: 'Benin City', locality: null, lat: 6.331, lng: 5.62, timezone: 'Africa/Lagos', isp: 'FiberOne Broadband' },
    { provider: 'ipapi_co', country: 'NG', region: 'Edo', city: 'Benin City', locality: null, lat: 6.338, lng: 5.605, timezone: 'Africa/Lagos', isp: 'FiberOne Broadband' },
    { provider: 'ip_api', country: 'NG', region: 'Osun State', city: 'Oke Mesi', locality: null, lat: 7.8167, lng: 4.9167, timezone: 'Africa/Lagos', isp: 'FiberOne Broadband' },
  ]);

  assert.equal(res.confidence, 'high');
  assert.equal(res.verifiedVotes, 4);
  assert.equal(res.totalSources, 5);
  assert.equal(res.carrierCgnat, false);
  assert.ok((res.clusterSpreadKm ?? 999) < 10);
  assert.equal(res.regionCorrected, false);
});

test('haversineKm measures realistic Nigerian inter-city distances', () => {
  const lagosToEnugu = haversineKm(6.5244, 3.3792, 6.4584, 7.5086);
  assert.ok(lagosToEnugu > 420 && lagosToEnugu < 490);
});
