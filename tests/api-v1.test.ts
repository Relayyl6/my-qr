import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProblemDetails } from '../lib/api/v1/problem';
import { generateOpenApiSpec } from '../lib/api/v1/openapi';
import { hashCanonicalPayload, parseIdempotencyKey } from '../lib/api/v1/idempotency';
import { decodeLinkCursor, encodeLinkCursor, parseListLimit } from '../lib/api/v1/pagination';
import { scheduleBackgroundTask } from '../lib/webhooks/dispatch';

test('Workstream AF: RFC 9457 ProblemDetails and OpenAPI 3.1.0 spec are structurally valid', () => {
  const err = buildProblemDetails({
    code: 'invalid_destination',
    title: 'Invalid Destination URL',
    status: 400,
    detail: 'Only http:// and https:// destinations are accepted.',
    errors: [{ field: 'destinationUrl', message: 'Unsupported scheme' }],
  });

  assert.equal(err.status, 400);
  assert.ok(err.type.startsWith('https://'));
  assert.equal(err.errors?.length, 1);

  const spec = generateOpenApiSpec('https://my-qr-sandy.vercel.app');
  assert.equal(spec.openapi, '3.1.0');
  assert.ok(spec.paths['/links']);
  assert.ok(spec.paths['/analytics/query']);
  assert.ok(spec.components.schemas.ProblemDetails);

  // Module-level Link/Page examples must reflect the requested origin (zero stale dynamicqr.co)
  const customSpec = generateOpenApiSpec('https://custom.example.org');
  assert.equal(
    (customSpec.components.schemas.Link as any).example.short_url,
    'https://custom.example.org/spring26'
  );
  assert.equal(
    (customSpec.components.schemas.Page as any).example.url,
    'https://custom.example.org/p/velvet-roastery'
  );
  assert.ok(!JSON.stringify(customSpec).includes('https://dynamicqr.co'));

  // GET /links documents limit & cursor; POST /links & POST /imports document Idempotency-Key
  const listParams = (customSpec.paths['/links'].get as any).parameters.map((p: any) => p.name);
  assert.ok(listParams.includes('limit'));
  assert.ok(listParams.includes('cursor'));
  const postLinkParams = (customSpec.paths['/links'].post as any).parameters.map((p: any) => p.name);
  assert.ok(postLinkParams.includes('Idempotency-Key'));
  const postImportParams = (customSpec.paths['/imports'].post as any).parameters.map((p: any) => p.name);
  assert.ok(postImportParams.includes('Idempotency-Key'));
  assert.ok((customSpec.paths['/imports'].post as any).responses['409']);
});

test('API v1 idempotency key parsing and canonical payload hashing', () => {
  assert.deepEqual(parseIdempotencyKey(undefined), { ok: true, key: null });
  assert.deepEqual(parseIdempotencyKey('   '), { ok: true, key: null });
  assert.deepEqual(parseIdempotencyKey(' req-123 '), { ok: true, key: 'req-123' });
  assert.equal(parseIdempotencyKey('x'.repeat(129)).ok, false);
  assert.equal(parseIdempotencyKey('bad\r\nkey').ok, false);

  const h1 = hashCanonicalPayload({ b: 2, a: 1, nested: { y: true, x: 'hi' } });
  const h2 = hashCanonicalPayload({ nested: { x: 'hi', y: true }, a: 1, b: 2 });
  const h3 = hashCanonicalPayload({ a: 1, b: 3, nested: { x: 'hi', y: true } });
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
});

test('API v1 link pagination cursor round-trips and validates input', () => {
  const now = new Date('2026-12-29T10:15:30.123Z');
  const cursor = encodeLinkCursor({ createdAt: now, id: 'lnk_abc123' });
  const decoded = decodeLinkCursor(cursor);
  assert.ok(decoded);
  assert.equal(decoded.id, 'lnk_abc123');
  assert.equal(decoded.createdAt.toISOString(), now.toISOString());

  assert.equal(decodeLinkCursor('not-valid-cursor'), null);
  assert.equal(decodeLinkCursor(Buffer.from('{"t":"bad","id":"1"}').toString('base64url')), null);
  assert.equal(decodeLinkCursor(''), null);

  assert.equal(parseListLimit(null), 50);
  assert.equal(parseListLimit('0'), 1);
  assert.equal(parseListLimit('250'), 100);
  assert.equal(parseListLimit('25'), 25);
  assert.equal(parseListLimit('abc'), 50);
});

test('Webhook scheduleBackgroundTask uses Vercel waitUntil hook when available', async () => {
  const sym = Symbol.for('@vercel/request-context');
  const g = globalThis as Record<symbol, unknown>;
  const prev = g[sym];
  let waited: Promise<unknown> | null = null;

  try {
    g[sym] = {
      get: () => ({
        waitUntil: (p: Promise<unknown>) => {
          waited = p;
        },
      }),
    };
    const usedWaitUntil = scheduleBackgroundTask(Promise.resolve('ok'));
    assert.equal(usedWaitUntil, true);
    assert.ok(waited);
    await waited;

    delete g[sym];
    const fallbackUsed = scheduleBackgroundTask(Promise.resolve('ok'));
    assert.equal(fallbackUsed, false);
  } finally {
    if (prev === undefined) delete g[sym];
    else g[sym] = prev;
  }
});
