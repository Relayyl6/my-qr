import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  buildAppleWifiMobileConfig,
  buildWifiQrPayload,
  evaluateWifiSovereignAccess,
  safeCompareSecret,
} from '../lib/wifi/sovereign';

test('Sovereign Wi-Fi enforces revocation, pause, expiry, scan cap, password removal & access code', () => {
  const future = new Date(Date.now() + 3_600_000).toISOString();
  const past = new Date(Date.now() - 3_600_000).toISOString();
  const baseSpec = {
    ssid: 'Velvet Guest',
    password: 'StrongPassword123',
    authType: 'WPA',
    sovereignMode: true,
    revoked: false,
    accessCode: '2468',
    expiresAt: future,
    maxConnections: 5,
  };

  // Gate pre-check (SSR) asks for access code without leaking failure
  const preCheck = evaluateWifiSovereignAccess({
    active: true,
    scansCount: 2,
    spec: baseSpec,
    requireCodeMatch: false,
  });
  assert.deepEqual(preCheck, { allowed: true, requiresAccessCode: true });

  // Wrong code rejected
  const wrongCode = evaluateWifiSovereignAccess({
    active: true,
    scansCount: 2,
    spec: baseSpec,
    accessCode: '0000',
    requireCodeMatch: true,
  });
  assert.equal(wrongCode.allowed, false);
  if (!wrongCode.allowed) {
    assert.equal(wrongCode.status, 403);
    assert.equal(wrongCode.code, 'invalid_access_code');
  }

  // Right code allowed
  const ok = evaluateWifiSovereignAccess({
    active: true,
    scansCount: 2,
    spec: baseSpec,
    accessCode: '2468',
    requireCodeMatch: true,
  });
  assert.deepEqual(ok, { allowed: true, requiresAccessCode: true });

  // Revoked blocks immediately even with right code
  const revoked = evaluateWifiSovereignAccess({
    active: true,
    scansCount: 2,
    spec: { ...baseSpec, revoked: true },
    accessCode: '2468',
    requireCodeMatch: true,
  });
  assert.equal(revoked.allowed, false);
  if (!revoked.allowed) {
    assert.equal(revoked.status, 403);
    assert.equal(revoked.code, 'wifi_revoked');
  }

  // Inactive / unpublished blocks immediately
  const inactive = evaluateWifiSovereignAccess({
    active: false,
    scansCount: 0,
    spec: baseSpec,
    accessCode: '2468',
    requireCodeMatch: true,
  });
  assert.equal(inactive.allowed, false);
  if (!inactive.allowed) {
    assert.equal(inactive.status, 403);
    assert.equal(inactive.code, 'wifi_inactive');
  }

  // Expired blocks with 410 Gone
  const expired = evaluateWifiSovereignAccess({
    active: true,
    scansCount: 0,
    spec: { ...baseSpec, expiresAt: past },
    accessCode: '2468',
    requireCodeMatch: true,
  });
  assert.equal(expired.allowed, false);
  if (!expired.allowed) {
    assert.equal(expired.status, 410);
    assert.equal(expired.code, 'wifi_expired');
  }

  // Max scans reached blocks with 410
  const capped = evaluateWifiSovereignAccess({
    active: true,
    scansCount: 5,
    spec: baseSpec,
    accessCode: '2468',
    requireCodeMatch: true,
  });
  assert.equal(capped.allowed, false);
  if (!capped.allowed) {
    assert.equal(capped.status, 410);
    assert.equal(capped.code, 'limit_reached');
  }

  // Password removed on WPA blocks with 410; nopass stays allowed
  const noPassWpa = evaluateWifiSovereignAccess({
    active: true,
    scansCount: 0,
    spec: { ...baseSpec, password: '' },
    accessCode: '2468',
    requireCodeMatch: true,
  });
  assert.equal(noPassWpa.allowed, false);
  if (!noPassWpa.allowed) {
    assert.equal(noPassWpa.status, 410);
    assert.equal(noPassWpa.code, 'credentials_removed');
  }

  const openNet = evaluateWifiSovereignAccess({
    active: true,
    scansCount: 0,
    spec: { ...baseSpec, authType: 'nopass', password: '' },
    accessCode: '2468',
    requireCodeMatch: true,
  });
  assert.equal(openNet.allowed, true);
  assert.equal(safeCompareSecret('2468', '2468'), true);
  assert.equal(safeCompareSecret('246', '2468'), false);
  assert.equal(safeCompareSecret('', ''), false);
});

test('Sovereign Wi-Fi QR escaping and Apple .mobileconfig plist generation are injection-safe', () => {
  const qr = buildWifiQrPayload({
    authType: 'WPA',
    ssid: 'Cafe;Main:VIP',
    password: 'p,a\\s"s\n123',
    isHidden: true,
  });
  assert.equal(qr, 'WIFI:T:WPA;S:Cafe\\;Main\\:VIP;P:p\\,a\\\\s\\"s123;H:true;;');

  const openQr = buildWifiQrPayload({
    authType: 'nopass',
    ssid: 'Open Cafe',
    password: 'ignored',
  });
  assert.equal(openQr, 'WIFI:T:nopass;S:Open Cafe;P:;H:false;;');

  const xml = buildAppleWifiMobileConfig({
    id: 'wifi_1234567890',
    slug: 'cafe-vip',
    ssid: 'Cafe <VIP> & "Friends"',
    password: 'pass<word>&\'test',
    authType: 'WPA',
    isHidden: false,
    displayName: 'Cafe <Main>',
  });
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(xml.includes('com.apple.wifi.managed'));
  assert.ok(xml.includes('<string>Cafe &lt;VIP&gt; &amp; &quot;Friends&quot;</string>'));
  assert.ok(xml.includes('<string>pass&lt;word&gt;&amp;&apos;test</string>'));
  assert.ok(!xml.includes('<VIP>'));
});

test('Sovereign Wi-Fi routes never leak credentials in SSR and enforce no-store headers', () => {
  const pageSrc = fs.readFileSync('app/w/[slug]/page.tsx', 'utf8');
  assert.match(pageSrc, /isSovereign \? '' : String\(spec\.password \|\| ''\)/);
  assert.match(pageSrc, /!isSovereign/);
  assert.match(pageSrc, /evaluateWifiSovereignAccess/);

  const unlockSrc = fs.readFileSync('app/api/wifi/[slug]/unlock/route.ts', 'utf8');
  assert.match(unlockSrc, /evaluateWifiSovereignAccess/);
  assert.match(unlockSrc, /no-store/);
  assert.match(unlockSrc, /profileUrl/);

  const profileSrc = fs.readFileSync('app/api/wifi/[slug]/profile/route.ts', 'utf8');
  assert.match(profileSrc, /evaluateWifiSovereignAccess/);
  assert.match(profileSrc, /application\/x-apple-aspen-config/);
  assert.match(profileSrc, /nosniff/);
  assert.match(profileSrc, /no-store/);

  const statusSrc = fs.readFileSync('app/api/wifi/[slug]/status/route.ts', 'utf8');
  assert.match(statusSrc, /evaluateWifiSovereignAccess/);
  assert.match(statusSrc, /no-store/);
  assert.doesNotMatch(statusSrc, /password\s*:/);
  assert.doesNotMatch(statusSrc, /wifiQrString\s*:/);

  const viewSrc = fs.readFileSync('components/WifiInteractiveView.tsx', 'utf8');
  assert.match(viewSrc, /lockOut\('wifi_expired'/);
  assert.match(viewSrc, /\/api\/wifi\/\$\{encodeURIComponent\(slug\)\}\/status/);
  assert.match(viewSrc, /setTimeout\(enforceOrSchedule/);
  assert.match(viewSrc, /MAX_TIMEOUT_MS/);

  const hubSrc = fs.readFileSync('components/MicroSaasHub.tsx', 'utf8');
  assert.match(hubSrc, /const expiresAtIso =\s*\n?\s*rawExp && Number\.isFinite\(Date\.parse\(rawExp\)\) \? new Date\(rawExp\)\.toISOString\(\) : null/);
  assert.match(hubSrc, /\$\{d\.getFullYear\(\)\}-\$\{pad\(d\.getMonth\(\) \+ 1\)\}/);
});
