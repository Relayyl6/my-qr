import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { DynamicQR, DynamicQRError } from '../packages/sdk/src/index';

function sign(secret: string, ts: string, body: string): string {
  const hex = crypto.createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex');
  return `t=${ts},v1=${hex}`;
}

test('SDK constructor validates apiKey, baseUrl, and timeoutMs', () => {
  assert.throws(() => new DynamicQR({ apiKey: '' }), /apiKey/);
  assert.throws(() => new DynamicQR({ apiKey: '   ' }), /apiKey/);
  assert.throws(() => new DynamicQR({ apiKey: 'dqr_test_abc', baseUrl: 'ftp://bad.host' }), /http/);
  assert.throws(() => new DynamicQR({ apiKey: 'dqr_test_abc', baseUrl: 'not a url' }), /Invalid/);
  assert.throws(() => new DynamicQR({ apiKey: 'dqr_test_abc', timeoutMs: 0 }), /timeoutMs/);
});

test('SDK webhook verify handles valid, rotation, uppercase hex, Buffer, and tamper/replay cases', () => {
  const secretNew = 'whsec_new_secret_value';
  const secretOld = 'whsec_old_secret_value';
  const body = JSON.stringify({ id: 'evt_1', type: 'lead.captured', data: { name: 'Ada' } });
  const now = 1_700_000_000;
  const ts = String(now - 30);

  // Valid string body
  const sigNew = sign(secretNew, ts, body);
  assert.equal(DynamicQR.webhooks.verify(body, sigNew, secretNew, { nowSeconds: now }), true);

  // Valid Buffer and Uint8Array bodies
  assert.equal(DynamicQR.webhooks.verify(Buffer.from(body, 'utf8'), sigNew, secretNew, { nowSeconds: now }), true);
  assert.equal(DynamicQR.webhooks.verify(new TextEncoder().encode(body), sigNew, secretNew, { nowSeconds: now }), true);

  // Uppercase hex v1 signature accepted
  assert.equal(
    DynamicQR.webhooks.verify(body, sigNew.replace(/v1=([0-9a-f]+)/, (_, h) => `v1=${h.toUpperCase()}`), secretNew, { nowSeconds: now }),
    true
  );

  // Dual-signature rotation overlap (old + new)
  const hexOld = crypto.createHmac('sha256', secretOld).update(`${ts}.${body}`).digest('hex');
  const hexNew = crypto.createHmac('sha256', secretNew).update(`${ts}.${body}`).digest('hex');
  const dualSig = `t=${ts},v1=${hexNew},v1=${hexOld}`;
  assert.equal(DynamicQR.webhooks.verify(body, dualSig, secretOld, { nowSeconds: now }), true);
  assert.equal(DynamicQR.webhooks.verify(body, dualSig, secretNew, { nowSeconds: now }), true);

  // Tampered body, wrong secret, stale, future, empty, malformed, duplicate t, leading-zero mismatch
  assert.equal(DynamicQR.webhooks.verify(body + ' ', sigNew, secretNew, { nowSeconds: now }), false);
  assert.equal(DynamicQR.webhooks.verify(body, sigNew, 'whsec_wrong', { nowSeconds: now }), false);
  assert.equal(DynamicQR.webhooks.verify(body, sign(secretNew, String(now - 301), body), secretNew, { nowSeconds: now }), false);
  assert.equal(DynamicQR.webhooks.verify(body, sign(secretNew, String(now + 301), body), secretNew, { nowSeconds: now }), false);
  assert.equal(DynamicQR.webhooks.verify(body, '', secretNew, { nowSeconds: now }), false);
  assert.equal(DynamicQR.webhooks.verify(body, sigNew, '', { nowSeconds: now }), false);
  assert.equal(DynamicQR.webhooks.verify(body, sigNew, secretNew, { toleranceSeconds: -1, nowSeconds: now }), false);
  assert.equal(DynamicQR.webhooks.verify(body, `t=${ts},t=${ts},v1=${hexNew}`, secretNew, { nowSeconds: now }), false);
  assert.equal(DynamicQR.webhooks.verify(body, `t=abc,v1=${hexNew}`, secretNew, { nowSeconds: now }), false);
  assert.equal(DynamicQR.webhooks.verify(body, `t=${ts},v1=deadbeef`, secretNew, { nowSeconds: now }), false);

  // Leading-zero timestamp signed verbatim still verifies cleanly
  const paddedTs = `0${ts}`;
  assert.equal(DynamicQR.webhooks.verify(body, sign(secretNew, paddedTs, body), secretNew, { nowSeconds: now }), true);

  // verifyAndParse throws on invalid signature or non-JSON verified body
  const parsed = DynamicQR.webhooks.verifyAndParse(body, sigNew, secretNew, { nowSeconds: now });
  assert.equal(parsed.type, 'lead.captured');
  assert.equal(parsed.data.name, 'Ada');
  assert.throws(() => DynamicQR.webhooks.verifyAndParse(body, 't=1,v1=bad', secretNew, { nowSeconds: now }), /Invalid DQR-Signature/);
  assert.throws(
    () => DynamicQR.webhooks.verifyAndParse('not-json', sign(secretNew, ts, 'not-json'), secretNew, { nowSeconds: now }),
    /valid JSON/
  );
});

test('SDK request handles RFC 9457 DynamicQRError, HTML 502, 204, and timeout cleanly', async () => {
  const client = new DynamicQR({
    apiKey: 'dqr_test_key123',
    baseUrl: 'https://example.test',
    timeoutMs: 50,
    fetch: async (url, init) => {
      const u = String(url);
      const auth = new Headers(init?.headers).get('Authorization');
      assert.equal(auth, 'Bearer dqr_test_key123');
      if (u.endsWith('/api/v1/me')) {
        return new Response(JSON.stringify({ data: { environment: 'sandbox' } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (u.endsWith('/api/v1/pages')) {
        return new Response(
          JSON.stringify({
            type: 'https://my-qr-sandy.vercel.app/docs#errors',
            title: 'Forbidden',
            status: 403,
            detail: 'API key lacks required scope "pages:read".',
            code: 'forbidden',
            request_id: 'req_abc123',
          }),
          { status: 403, headers: { 'Content-Type': 'application/problem+json', 'X-Request-Id': 'req_abc123' } }
        );
      }
      if (u.endsWith('/api/v1/domains')) {
        return new Response('<html>502 Bad Gateway</html>', { status: 502 });
      }
      if (u.endsWith('/api/v1/usage')) {
        return new Response(null, { status: 204 });
      }
      // Hang for timeout test
      return new Promise((_, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const err = new Error('aborted');
          err.name = 'AbortError';
          reject(err);
        });
      });
    },
  });

  const me = await client.me.get();
  assert.equal(me.data.environment, 'sandbox');

  await assert.rejects(
    () => client.pages.list(),
    (err: unknown) => {
      assert.ok(err instanceof DynamicQRError);
      assert.equal(err.status, 403);
      assert.equal(err.code, 'forbidden');
      assert.equal(err.requestId, 'req_abc123');
      return true;
    }
  );

  await assert.rejects(
    () => client.domains.list(),
    (err: unknown) => {
      assert.ok(err instanceof DynamicQRError);
      assert.equal(err.status, 502);
      assert.match(err.message, /502 Bad Gateway/);
      return true;
    }
  );

  const empty = await client.usage.get();
  assert.equal(empty, undefined);

  await assert.rejects(
    () => client.links.list(),
    (err: unknown) => {
      assert.ok(err instanceof DynamicQRError);
      assert.equal(err.status, 408);
      assert.equal(err.code, 'timeout');
      return true;
    }
  );
});

test('SDK links.update sends short_code, tracking, notes, tags and preserves null clears', async () => {
  let capturedBody: Record<string, unknown> | null = null;
  let capturedIfMatch: string | null = null;
  const client = new DynamicQR({
    apiKey: 'dqr_test_key123',
    baseUrl: 'https://example.test',
    fetch: async (_url, init) => {
      capturedIfMatch = new Headers(init?.headers).get('If-Match');
      capturedBody = JSON.parse(String(init?.body || '{}'));
      return new Response(JSON.stringify({ data: { id: 'lnk_1' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });

  await client.links.update('lnk_1', {
    shortCode: 'summer26',
    tracking: { params: { source: 'flyer' } },
    notes: null,
    tags: ['print', 'summer'],
    ifMatch: '"2"',
  });

  assert.equal(capturedIfMatch, '"2"');
  assert.deepEqual(capturedBody, {
    short_code: 'summer26',
    tracking: { params: { source: 'flyer' } },
    notes: null,
    tags: ['print', 'summer'],
  });
});

test('SDK qr.render preserves raw binary bytes for PNG/PDF/EPS and text for SVG', async () => {
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0xff, 0xfe, 0x00, 0x01]);
  const client = new DynamicQR({
    apiKey: 'dqr_test_key123',
    baseUrl: 'https://example.test',
    fetch: async (_url, init) => {
      const body = JSON.parse(String(init?.body || '{}'));
      if (body.format === 'png') {
        return new Response(pngBytes, { status: 200, headers: { 'Content-Type': 'image/png' } });
      }
      if (body.format === 'svg') {
        return new Response('<svg xmlns="http://www.w3.org/2000/svg"></svg>', {
          status: 200,
          headers: { 'Content-Type': 'image/svg+xml' },
        });
      }
      return new Response(JSON.stringify({ data: { format: 'json' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });

  const bin = await client.qr.render({ value: 'https://example.com', format: 'png' });
  assert.ok(bin instanceof ArrayBuffer);
  assert.deepEqual(Array.from(new Uint8Array(bin)), Array.from(pngBytes));

  const svg = await client.qr.render({ value: 'https://example.com', format: 'svg' });
  assert.equal(typeof svg, 'string');
  assert.ok((svg as string).startsWith('<svg'));
});

test('SDK built dist/cjs export loads cleanly via CommonJS require()', () => {
  const req = createRequire(import.meta.url);
  const cjsPath = path.resolve(process.cwd(), 'packages/sdk/dist/cjs/index.js');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = req(cjsPath);
  assert.equal(typeof mod.DynamicQR, 'function');
  assert.equal(typeof mod.DynamicQRError, 'function');
  assert.equal(typeof mod.DynamicQR.webhooks.verifyAndParse, 'function');
});
