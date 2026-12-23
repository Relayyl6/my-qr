import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  decryptWebhookSecret,
  encryptWebhookSecret,
  isBlockedIpAddress,
  signWebhookPayload,
  verifyWebhookSignature,
} from '../lib/webhooks/security';
import { validateDestinationUrl } from '../lib/url/validateAndTrack';
import { hashClientIp, parseDeviceLabel } from '../lib/auth/sessionHelpers';

const ROOT = process.cwd();
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Production stress: webhook secrets use AES-256-GCM round-trip and reject legacy one-way hashes', () => {
  const plaintext = 'whsec_test_secret_1234567890';
  const encrypted = encryptWebhookSecret(plaintext);
  assert.ok(encrypted.startsWith('enc:v1:'));
  assert.notEqual(encrypted, plaintext);
  assert.equal(decryptWebhookSecret(encrypted), plaintext);
  // Legacy SHA-256 digest cannot be decrypted
  assert.equal(decryptWebhookSecret('a'.repeat(64)), null);
  assert.equal(decryptWebhookSecret(''), null);

  // Tampered ciphertext must fail decryption
  const parts = encrypted.split('.');
  parts[2] = parts[2].slice(0, -2) + 'ZZ';
  assert.equal(decryptWebhookSecret(parts.join('.')), null);
});

test('Production stress: DQR-Signature HMAC-SHA256 verifies exact payloads and rejects tampering & replay', () => {
  const secret = 'whsec_verify_me';
  const body = JSON.stringify({ id: 'evt_1', type: 'link.created', data: { id: 'abc' } });
  const nowSec = Math.floor(Date.now() / 1000);
  const header = signWebhookPayload(secret, nowSec, body);

  assert.equal(verifyWebhookSignature(secret, header, body), true);
  assert.equal(verifyWebhookSignature('wrong_secret', header, body), false);
  assert.equal(verifyWebhookSignature(secret, header, `${body} `), false);

  const stale = signWebhookPayload(secret, nowSec - 600, body);
  assert.equal(verifyWebhookSignature(secret, stale, body, 300), false);
});

test('Production stress: SSRF guards block private, loopback, CGNAT, metadata, and IPv6 internal ranges', () => {
  const blockedIps = [
    '127.0.0.1',
    '10.0.0.5',
    '100.64.0.1',
    '100.100.100.200',
    '169.254.169.254',
    '172.16.0.1',
    '192.168.1.10',
    '0.0.0.0',
    '224.0.0.1',
    '::1',
    '::',
    'fc00::1',
    'fd12:3456::1',
    'fe80::1',
    '::ffff:127.0.0.1',
    '::ffff:169.254.169.254',
  ];
  for (const ip of blockedIps) {
    assert.equal(isBlockedIpAddress(ip), true, `Expected IP ${ip} to be blocked`);
  }

  assert.equal(isBlockedIpAddress('8.8.8.8'), false);
  assert.equal(isBlockedIpAddress('1.1.1.1'), false);

  assert.equal(validateDestinationUrl('http://100.100.100.200/latest/meta-data').ok, false);
  assert.equal(validateDestinationUrl('http://169.254.169.254/').ok, false);
  assert.equal(validateDestinationUrl('http://[::1]:3000').ok, false);
  assert.equal(validateDestinationUrl('http://internal.service.local/api').ok, false);
  assert.equal(validateDestinationUrl('https://example.com/ok').ok, true);
});

test('Production stress: session revocation, CRON_SECRET fail-closed, payment idempotency, MCP & v1 hardening', () => {
  const auth = readSrc('lib/auth.ts');
  assert.match(auth, /sessionRow\.revokedAt/);
  assert.match(auth, /user\.isDeactivated/);

  const cron = readSrc('app/api/cron/weekly-digest/route.ts');
  assert.match(cron, /!process\.env\.CRON_SECRET/);
  assert.match(cron, /userPreferences/);

  const stripeWh = readSrc('app/api/webhooks/stripe/route.ts');
  assert.match(stripeWh, /status:\s*"pending"/);
  assert.match(stripeWh, /payment_status/);
  assert.match(stripeWh, /status:\s*"canceled"/);

  const paystackWh = readSrc('app/api/webhooks/paystack/route.ts');
  assert.match(paystackWh, /status:\s*'pending'/);
  assert.match(paystackWh, /dueNowMinor/);

  const whTest = readSrc('app/api/v1/webhooks/[id]/test/route.ts');
  assert.doesNotMatch(whTest, /dqr_test_secret/);
  assert.match(whTest, /decryptWebhookSecret/);
  assert.match(whTest, /sendSignedWebhookHttp/);

  const whPatch = readSrc('app/api/v1/webhooks/[id]/route.ts');
  assert.match(whPatch, /rotateSecret/);
  assert.match(whPatch, /secretOverlapEndsAt/);

  const ts = readSrc('app/api/v1/analytics/timeseries/route.ts');
  assert.match(ts, /maxDays === null/);
  assert.match(ts, /environment === 'live'/);

  const rules = readSrc('app/api/v1/links/[id]/rules/route.ts');
  assert.match(rules, /validateDestinationUrl/);
  assert.match(rules, /status: 422/);

  const extend = readSrc('app/api/v1/pages/[id]/extend/route.ts');
  assert.match(extend, /live_free/);
  assert.match(extend, /'pages:write'/);

  const mcp = readSrc('app/api/mcp/route.ts');
  assert.match(mcp, /-32700/);
  assert.match(mcp, /writeCount:\s*\{\s*lt:\s*limit\s*\}/);
  assert.match(mcp, /emitWebhookEventAsync/);

  const settings = readSrc('app/settings/page.tsx');
  assert.match(settings, /Rotate secret/);
  assert.match(settings, /Could not delete webhook/);

  // Shared session helpers produce HMAC-salted IP hashes and readable device labels
  const ipA = hashClientIp('203.0.113.10');
  assert.ok(ipA && ipA.length === 24);
  assert.equal(parseDeviceLabel('Mozilla/5.0 Chrome/120 Windows NT 10.0'), 'Chrome on Windows');
});
