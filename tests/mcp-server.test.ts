import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { DELETE, GET, OPTIONS, POST } from '../app/api/mcp/route';
import { GET as getSkillMd } from '../app/docs/skill.md/route';
import { buildPostmanCollection, buildCurlCommand } from '../components/docs/openapiUtils';
import { generateOpenApiSpec } from '../lib/api/v1/openapi';

test('Workstream W: remote HTTP MCP server complies with Streamable HTTP 2025-03-26', async () => {
  // OPTIONS CORS preflight
  const optRes = await OPTIONS();
  assert.equal(optRes.status, 204);
  assert.ok(optRes.headers.get('access-control-allow-origin'));

  // initialize
  const initReq = new NextRequest('http://localhost:3000/api/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-03-26' },
    }),
  });
  const initRes = await POST(initReq);
  assert.equal(initRes.status, 200);
  const initJson = await initRes.json();
  assert.equal(initJson.result.serverInfo.name, 'dynamicqr-mcp');
  assert.equal(initJson.result.protocolVersion, '2025-03-26');

  // Streamable HTTP handshake notification returns 202 Accepted
  const notifReq = new NextRequest('http://localhost:3000/api/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
  });
  assert.equal((await POST(notifReq)).status, 202);

  // Unknown method returns HTTP 200 + -32601 (never HTTP 404, which signals invalid session)
  const unknownReq = new NextRequest('http://localhost:3000/api/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 77, method: 'nonexistent/method' }),
  });
  const unknownRes = await POST(unknownReq);
  assert.equal(unknownRes.status, 200);
  assert.equal((await unknownRes.json()).error.code, -32601);

  // Unsupported Content-Type returns 415; unsupported MCP-Protocol-Version returns 400
  const badCt = new NextRequest('http://localhost:3000/api/mcp', {
    method: 'POST',
    headers: { 'content-type': 'text/plain' },
    body: '{}',
  });
  assert.equal((await POST(badCt)).status, 415);

  const badVer = new NextRequest('http://localhost:3000/api/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'mcp-protocol-version': '1999-01-01' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }),
  });
  assert.equal((await POST(badVer)).status, 400);

  // JSON-RPC batch request support
  const batchReq = new NextRequest('http://localhost:3000/api/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify([
      { jsonrpc: '2.0', id: 10, method: 'ping' },
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      { jsonrpc: '2.0', id: 11, method: 'tools/list' },
    ]),
  });
  const batchRes = await POST(batchReq);
  assert.equal(batchRes.status, 200);
  const batchJson = await batchRes.json();
  assert.equal(batchJson.length, 2);

  assert.equal((await GET()).status, 405);
  assert.equal((await DELETE()).status, 204);

  // tools/list emits standard annotations and NO non-standard top-level readOnly property
  const listReq = new NextRequest('http://localhost:3000/api/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
  });
  const listJson = await (await POST(listReq)).json();
  assert.equal(listJson.result.tools.length, 8);
  assert.equal(listJson.result.tools[0].annotations?.readOnlyHint, true);
  assert.equal('readOnly' in listJson.result.tools[0], false);

  // Public tools/call works with zero auth
  const callReq = new NextRequest('http://localhost:3000/api/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'list_looks', arguments: { target: 'vcard' } },
    }),
  });
  const callJson = await (await POST(callReq)).json();
  assert.equal(JSON.parse(callJson.result.content[0].text).length, 8);

  // Authenticated tool without token returns HTTP 401 + -32001
  const unauthReq = new NextRequest('http://localhost:3000/api/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'get_usage', arguments: {} } }),
  });
  const unauthRes = await POST(unauthReq);
  assert.equal(unauthRes.status, 401);
  assert.equal((await unauthRes.json()).error.code, -32001);
});

test('Public GET /docs/skill.md serves SKILL.md with rewritten reference links and serves refs safely', async () => {
  const req = new NextRequest('http://localhost:3000/docs/skill.md');
  const res = await getSkillMd(req);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') || '', /text\/markdown/);
  const text = await res.text();
  assert.ok(text.startsWith('---\nname: dynamicqr\n'));
  assert.ok(text.includes('/api/mcp'));
  assert.ok(text.includes('~/.gemini/config/mcp_config.json'));
  assert.ok(!text.includes('(references/'), 'Relative reference links must be rewritten when served over HTTP');
  assert.ok(text.includes('/docs/skill.md?ref=mcp-setup.md'));

  // Reference allowlist & path traversal defense
  const refRes = await getSkillMd(new NextRequest('http://localhost:3000/docs/skill.md?ref=recipes.md'));
  assert.equal(refRes.status, 200);
  assert.equal(
    (await getSkillMd(new NextRequest('http://localhost:3000/docs/skill.md?ref=../../package.json'))).status,
    404
  );
});

test('Postman v2.1 export splits protocol/host/path cleanly and cURL escapes shell metacharacters', () => {
  const spec = generateOpenApiSpec('https://my-qr-sandy.vercel.app');
  const pm = buildPostmanCollection(spec);
  assert.equal(pm.variable[0].key, 'apiHost');
  assert.equal(pm.variable[0].value, 'my-qr-sandy.vercel.app');
  const createLink = pm.item.find((f) => f.name === 'Links & QR')?.item.find((i: any) => i.request.method === 'POST');
  assert.equal(createLink.request.url.protocol, 'https');
  assert.deepEqual(createLink.request.url.host, ['{{apiHost}}']);
  assert.deepEqual(createLink.request.url.path, ['api', 'v1', 'links']);

  const curl = buildCurlCommand({
    spec,
    baseUrl: 'https://my-qr-sandy.vercel.app/api/v1',
    path: '/me',
    method: 'GET',
    op: spec.paths['/me'].get,
    bearerToken: 'dqr_test_$HOME',
  });
  assert.ok(curl.includes('dqr_test_\\$HOME'));

  const publicCurl = buildCurlCommand({
    spec,
    baseUrl: 'https://my-qr-sandy.vercel.app/api/v1',
    path: '/openapi.json',
    method: 'GET',
    op: spec.paths['/openapi.json'].get,
  });
  assert.ok(!publicCurl.includes('Authorization'));
});
