import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProblemDetails } from '../lib/api/v1/problem';
import { generateOpenApiSpec } from '../lib/api/v1/openapi';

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
});
