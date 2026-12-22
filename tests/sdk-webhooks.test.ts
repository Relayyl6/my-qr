import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { DynamicQR } from '../packages/sdk/src/index';
import { validatePortableQrStyle, DEFAULT_PORTABLE_QR_STYLE } from '../packages/qr/src/index';
import { maskPiiForLlm } from '../lib/ai/tool-registry';

test('Workstream AF: DynamicQR.webhooks.verify accepts valid HMAC-SHA256 signature and rejects tampering', () => {
  const secret = 'whsec_test_secret_123';
  const body = JSON.stringify({ event: 'link.created', id: 'evt_1' });
  const ts = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex');

  assert.equal(DynamicQR.webhooks.verify(body, `t=${ts},v1=${sig}`, secret), true);
  assert.equal(DynamicQR.webhooks.verify(body + ' ', `t=${ts},v1=${sig}`, secret), false);
  assert.equal(DynamicQR.webhooks.verify(body, `t=${ts - 600},v1=${sig}`, secret, 300), false);
});

test('Workstream S / @dynamicqr/qr: enforces >= 4 quiet zone and <= 20% logo coverage with Level H', () => {
  assert.equal(validatePortableQrStyle(DEFAULT_PORTABLE_QR_STYLE).ok, true);

  const badLogo = validatePortableQrStyle({
    ...DEFAULT_PORTABLE_QR_STYLE,
    logoCoveragePct: 25,
    errorCorrection: 'M',
  });
  assert.equal(badLogo.ok, false);
  assert.equal(badLogo.errors.length, 2);

  const badQuiet = validatePortableQrStyle({
    ...DEFAULT_PORTABLE_QR_STYLE,
    quietZoneModules: 2,
  });
  assert.equal(badQuiet.ok, false);
});

test('Workstream AE: maskPiiForLlm scrubs emails, phone numbers, and API/webhook secrets', () => {
  const raw = 'Contact jane@example.com or +234 801 234 5678 with key dqr_live_secret12345';
  const scrubbed = maskPiiForLlm(raw);
  assert.equal(scrubbed.includes('jane@example.com'), false);
  assert.equal(scrubbed.includes('dqr_live_secret12345'), false);
  assert.equal(scrubbed.includes('801 234 5678'), false);
  assert.ok(scrubbed.includes('[email-redacted]'));
  assert.ok(scrubbed.includes('[secret-redacted]'));
  assert.ok(scrubbed.includes('[phone-redacted]'));
});
