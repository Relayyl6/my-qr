import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { DELETE, GET, POST } from '../app/api/mcp/route';
import { GET as getSkillMd } from '../app/docs/skill.md/route';

test('Workstream W: remote HTTP MCP server handles initialize, notifications, ping, tools/list, and tools/call over Streamable HTTP JSON-RPC 2.0', async () => {
  const initReq = new NextRequest('http://localhost:3000/api/mcp', {
    method: 'POST',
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

  // Streamable HTTP handshake notification must succeed with 202 Accepted
  const notifReq = new NextRequest('http://localhost:3000/api/mcp', {
    method: 'POST',
    body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
  });
  const notifRes = await POST(notifReq);
  assert.equal(notifRes.status, 202);

  const pingReq = new NextRequest('http://localhost:3000/api/mcp', {
    method: 'POST',
    body: JSON.stringify({ jsonrpc: '2.0', id: 99, method: 'ping' }),
  });
  const pingRes = await POST(pingReq);
  assert.equal(pingRes.status, 200);
  assert.deepEqual((await pingRes.json()).result, {});

  assert.equal((await GET()).status, 405);
  assert.equal((await DELETE()).status, 204);

  const listReq = new NextRequest('http://localhost:3000/api/mcp', {
    method: 'POST',
    body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
  });
  const listJson = await (await POST(listReq)).json();
  assert.ok(Array.isArray(listJson.result.tools));
  assert.ok(listJson.result.tools.length >= 3);
  assert.equal(listJson.result.tools[0].annotations?.readOnlyHint, true);

  const callReq = new NextRequest('http://localhost:3000/api/mcp', {
    method: 'POST',
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'list_looks', arguments: { target: 'vcard' } },
    }),
  });
  const callJson = await (await POST(callReq)).json();
  const parsed = JSON.parse(callJson.result.content[0].text);
  assert.equal(parsed.length, 8);
});

test('Public GET /docs/skill.md serves DynamicQR agent SKILL.md with YAML frontmatter', async () => {
  const req = new NextRequest('http://localhost:3000/docs/skill.md');
  const res = await getSkillMd(req);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') || '', /text\/markdown/);
  const text = await res.text();
  assert.ok(text.startsWith('---\nname: dynamicqr\n'));
  assert.ok(text.includes('/api/mcp'));
  assert.ok(text.includes('~/.gemini/config/mcp_config.json'));
});
