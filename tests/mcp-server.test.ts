import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { POST } from '../app/api/mcp/route';

test('Workstream W: remote HTTP MCP server handles initialize, tools/list, and tools/call over JSON-RPC 2.0', async () => {
  const initReq = new NextRequest('http://localhost:3000/api/mcp', {
    method: 'POST',
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize' }),
  });
  const initRes = await POST(initReq);
  assert.equal(initRes.status, 200);
  const initJson = await initRes.json();
  assert.equal(initJson.result.serverInfo.name, 'dynamicqr-mcp');

  const listReq = new NextRequest('http://localhost:3000/api/mcp', {
    method: 'POST',
    body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
  });
  const listJson = await (await POST(listReq)).json();
  assert.ok(Array.isArray(listJson.result.tools));
  assert.ok(listJson.result.tools.length >= 3);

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
