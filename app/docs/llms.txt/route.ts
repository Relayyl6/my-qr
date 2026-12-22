import { NextResponse } from 'next/server';
import { APP_URL } from '@/lib/config';

export const dynamic = 'force-dynamic';

/**
 * Workstream AF: Machine-readable llms.txt documentation index for AI/MCP clients.
 */
export async function GET() {
  const body = `# DynamicQR Developer Platform

> Programmable dynamic QR codes, root-level short links, storefronts, analytics, and remote MCP tools.

## Base URL
${APP_URL}

## Authentication
- REST API v1: \`Authorization: Bearer dqr_live_<token>\` (or \`dqr_test_<token>\` for sandbox)
- Idempotency: \`Idempotency-Key: <uuid>\` on POST/PATCH writes
- Optimistic Concurrency: \`ETag\` / \`If-Match: "v<n>"\`

## Core Endpoints
- \`GET ${APP_URL}/api/v1/openapi.json\` — OpenAPI 3.1.0 specification
- \`GET ${APP_URL}/api/v1/links\` — List dynamic links
- \`POST ${APP_URL}/api/v1/links\` — Create a root-level short link & QR code
- \`GET / PATCH / DELETE ${APP_URL}/api/v1/links/{id}\` — Inspect, update (If-Match), or archive a link
- \`POST ${APP_URL}/api/v1/analytics/query\` — Query daily scan rollups, devices, and countries
- \`GET ${APP_URL}/api/v1/usage\` — Plan usage, limits (\`null\` = unlimited), and active grace state

## Remote MCP Server
- Endpoint: \`POST ${APP_URL}/api/mcp\` (JSON-RPC 2.0)
- Tools: \`validate_url\`, \`evaluate_qr_scannability\`, \`list_looks\`

## TypeScript SDK
- Package: \`@dynamicqr/sdk\`
- Webhook verification: \`DynamicQR.webhooks.verify(rawBody, signatureHeader, secret)\`
`;

  return new NextResponse(body, {
    status: 200,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}
