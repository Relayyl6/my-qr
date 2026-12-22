import { NextResponse } from 'next/server';
import { APP_URL } from '@/lib/config';

export const dynamic = 'force-dynamic';

/**
 * Machine-readable llms.txt documentation index for AI & MCP clients.
 */
export async function GET() {
  const base = APP_URL.replace(/\/$/, '');
  const body = `# DynamicQR Developer Platform

> Programmable dynamic QR codes, root-level short links, storefronts, publish-time Looks, analytics, signed webhooks, and remote MCP tools.

## Base URL
${base}

## Authentication
- REST API v1: \`Authorization: Bearer dqr_live_<token>\` (or \`dqr_test_<token>\` for isolated sandbox) or OAuth 2.0 bearer (\`dqr_oat_<token>\`)
- Idempotency: \`Idempotency-Key: <uuid>\` on POST writes
- Optimistic Concurrency: bare integer \`ETag: "1"\` and \`If-Match: "1"\` on PATCH writes
- Errors: RFC 9457 \`application/problem+json\` with stable \`code\` fields

## REST API v1 Endpoints
- \`GET ${base}/api/v1/openapi.json\` — OpenAPI 3.1.0 specification
- \`GET ${base}/api/v1/me\` — Authenticated workspace actor and scopes
- \`GET / POST ${base}/api/v1/links\` — List or create dynamic links & QR codes
- \`GET / PATCH / DELETE ${base}/api/v1/links/{id}\` — Inspect, update destination without reprinting, or archive
- \`POST ${base}/api/v1/links/{id}/archive\` — Archive a link explicitly
- \`GET ${base}/api/v1/links/{id}/qr\` — Render SVG QR or JSON scan-check metadata
- \`PUT ${base}/api/v1/links/{id}/qr-style\` — Update saved QR style with scannability validation
- \`GET / POST ${base}/api/v1/links/{id}/aliases\` — Manage preserved back-half aliases
- \`GET / PUT / POST ${base}/api/v1/links/{id}/rules\` — Manage conditional routing rules or simulate evaluation
- \`GET ${base}/api/v1/analytics/summary\` — Period & lifetime scan totals
- \`GET ${base}/api/v1/analytics/timeseries\` — Daily scan rollup series
- \`GET ${base}/api/v1/analytics/breakdown?dimension=device|country|referrer|hour|rule\` — Dimensional breakdowns
- \`POST ${base}/api/v1/analytics/query\` — Multi-series rollup query
- \`GET / POST ${base}/api/v1/pages\` — List or create pages
- \`POST ${base}/api/v1/pages/{id}/publish\` — Publish page (paid or free 30-day business page trial)
- \`GET ${base}/api/v1/pages/{id}/publication\` — Inspect publication & trial timeline
- \`POST ${base}/api/v1/pages/{id}/extend\` — Grant one-time 5-day trial extension
- \`GET ${base}/api/v1/pages/{id}/vcf\` — Download RFC 6350 vCard 3.0 (.vcf)
- \`GET ${base}/api/v1/templates\` — Browse 50 page templates
- \`GET ${base}/api/v1/looks\` — Browse 18 publish-time Looks
- \`POST ${base}/api/v1/wifi\` — Create write-only Wi-Fi QR code (passwords never echoed)
- \`GET / POST ${base}/api/v1/imports\` — Dry-run or commit bulk import jobs
- \`GET ${base}/api/v1/imports/{id}\`, \`POST /apply\`, \`POST /undo\` — Inspect, apply, or revert imports
- \`GET ${base}/api/v1/domains\` — List workspace custom domains
- \`GET / POST / DELETE ${base}/api/v1/webhooks\`, \`POST /{id}/test\`, \`GET /{id}/deliveries\` — Manage signed webhooks (\`DQR-Signature\`)
- \`GET ${base}/api/v1/proposals\`, \`POST /{id}/apply\` — Review and apply AI agent proposals
- \`GET ${base}/api/v1/usage\` — Plan limits (\`null\` = unlimited), usage, and downgrade grace state

## Remote MCP Server
- Endpoint: \`POST ${base}/api/mcp\` (JSON-RPC 2.0: \`initialize\`, \`tools/list\`, \`tools/call\`)
- Tools: \`create_short_link\`, \`create_qr_code\`, \`list_links\`, \`get_link\`, \`update_destination\`, \`get_analytics_summary\`, \`list_templates\`, \`create_page_from_template\`

## TypeScript SDK & QR Renderer
- Packages: \`@dynamicqr/sdk\` and \`@dynamicqr/qr\`
- Webhook verification: \`DynamicQR.webhooks.verify(rawBody, signatureHeader, secret)\`
`;

  return new NextResponse(body, {
    status: 200,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}
