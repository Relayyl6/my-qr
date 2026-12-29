import { NextResponse } from 'next/server';
import { APP_URL } from '@/lib/config';
import { SUPPORTED_WEBHOOK_EVENTS } from '@/lib/webhooks/security';

export const dynamic = 'force-dynamic';

/**
 * Machine-readable llms.txt documentation index for AI & MCP clients.
 */
export async function GET() {
  const base = APP_URL.replace(/\/$/, '');
  const eventsList = SUPPORTED_WEBHOOK_EVENTS.join(', ');
  const body = `# DynamicQR Developer Platform

> Programmable dynamic QR codes, root-level short links, storefronts, publish-time Looks, analytics, signed webhooks, AI agent proposals, and remote MCP tools.

## Base URL
${base}

## Authentication & Isolation
- REST API v1: \`Authorization: Bearer dqr_live_<token>\` (or \`dqr_test_<token>\` for isolated sandbox) or OAuth 2.0 bearer (\`dqr_oat_<token>\`)
- Sandbox (\`dqr_test_\`): isolated from live data; blocks live page creation/publish, live Wi-Fi creation, and live webhook mutations (\`403 sandbox_restricted\`)
- Idempotency: \`Idempotency-Key: <uuid>\` on \`POST /api/v1/links\` and \`POST /api/v1/imports\` (\`save_draft: true\` or \`commit: true\`) — payload mismatch returns \`409 idempotency_conflict\`
- Optimistic Concurrency: bare integer \`ETag: "1"\` and \`If-Match: "1"\` on \`GET/PATCH /api/v1/links/{id}\`
- Errors: RFC 9457 \`application/problem+json\` with stable \`code\` and \`request_id\` fields

## REST API v1 Endpoints
- \`GET ${base}/api/v1/openapi.json\` — OpenAPI 3.1.0 specification (public)
- \`GET ${base}/api/v1/me\` — Authenticated workspace actor, role, environment, and scopes
- \`GET / POST ${base}/api/v1/links\` — List (keyset \`limit\`/\`cursor\` pagination) or create dynamic links & styled QR codes (returns signed embeddable \`qr.image_url\`, \`qr.svg_url\`, \`qr.png_url\`, \`qr.pdf_url\`)
- \`GET / PATCH / DELETE ${base}/api/v1/links/{id}\` — Inspect, update destination/metadata/\`qr_style\` without reprinting (\`If-Match\`), or archive
- \`POST ${base}/api/v1/links/{id}/archive\` — Archive a link explicitly
- \`GET ${base}/api/v1/qr/presets\` — Public catalog of 10 presets, 22 body shapes, 15 eye frames, 18 eye balls, 5 CTA frames, 6 paper sizes, and 6 print layouts
- \`POST ${base}/api/v1/qr/render\` — Zero-persistence QR render & print studio (300/600-DPI PNG Free+, print-sheet PDF/multi-up/crop marks Pro+ & Plus+, SVG/EPS Plus+, data_url, JSON + \`allowed_formats\` + \`print_spec\`)
- \`POST ${base}/api/v1/qr/batch\` — Batch generate signed QR URLs (up to 25 links; inline SVG requires Plus+, shared style/preset override requires Ultra)
- \`GET ${base}/api/v1/qr/{code}.png|.svg|.pdf|.eps|.json?sig=...\` — Directly embeddable signed QR image link (no auth header; enforces link owner's tenant tier across formats/styles/print sheets; supports style, frame, border, corner radius, short URL footer, \`dpi\`, \`print_width_mm\`, \`paper_size\`, \`print_layout\`, \`crop_marks\`, \`cut_lines\`, \`bleed_mm\`, \`download=1\`, \`auto_fix=1\`, and \`If-None-Match\` 304)
- \`GET ${base}/api/v1/links/{id}/qr?format=svg|png|pdf|eps|json\` — Render styled QR bytes (SVG/PDF/EPS require Plus+, PNG 300+ DPI Free+) or JSON metadata + \`allowed_formats\` + signed embed URLs
- \`PUT ${base}/api/v1/links/{id}/qr-style\` — Update saved QR colors/gradients/borders (Free+), shapes/logos/CTA frames (Pro+) with scannability validation
- \`GET / POST ${base}/api/v1/links/{id}/aliases\` — Manage preserved back-half aliases
- \`GET / PUT / POST ${base}/api/v1/links/{id}/rules\` — Manage conditional routing rules or simulate evaluation
- \`GET ${base}/api/v1/links/{id}/metrics?days=30&limit=10\` — Link metrics overview (summary, daily series, countries, cities, devices)
- \`GET ${base}/api/v1/links/{id}/metrics/{dimension}?days=30&limit=25\` — Granular link metrics (\`summary\`, \`daily\`, \`countries\`, \`cities\`, \`devices\`, \`os\`, \`browsers\`, \`referrers\`, \`referring_domains\`, \`hours\`)
- \`GET ${base}/api/v1/workspace/metrics/{dimension}?days=30&limit=25\` — Workspace-wide granular engagement metrics (environment-isolated)
- \`GET ${base}/api/v1/analytics/summary?days=30\` — Period & lifetime scan totals
- \`GET ${base}/api/v1/analytics/timeseries?days=30\` — Daily scan rollup series
- \`GET ${base}/api/v1/analytics/breakdown?dimension=device|country|referrer|hour|rule&days=30\` — Dimensional breakdowns
- \`POST ${base}/api/v1/analytics/query\` — Multi-series rollup query
- \`GET / POST ${base}/api/v1/pages\` — List or create draft pages
- \`GET / PATCH / DELETE ${base}/api/v1/pages/{id}\` — Fetch, update (\`title\`, \`slug\`, \`doc\`, \`look_id\` with draft/live \`is_edited\` tracking), or archive a page
- \`POST ${base}/api/v1/pages/{id}/publish\` — Publish page (paid or free 30-day business page trial)
- \`GET ${base}/api/v1/pages/{id}/publication\` — Inspect publication & trial timeline
- \`POST ${base}/api/v1/pages/{id}/extend\` — Grant one-time 5-day trial extension
- \`GET ${base}/api/v1/pages/{id}/vcf\` — Download RFC 6350 vCard 3.0 (.vcf)
- \`GET ${base}/api/v1/templates?category=<slug>\` — Browse 50 page templates
- \`GET ${base}/api/v1/looks?target=storefront|vcard\` — Browse 18 publish-time Looks
- \`POST ${base}/api/v1/wifi\` — Create write-only Wi-Fi QR code (passwords never echoed)
- \`GET / POST ${base}/api/v1/imports\` — Dry-run, save draft (\`save_draft: true\`), or commit bulk import jobs
- \`GET ${base}/api/v1/imports/{id}\`, \`POST /apply\`, \`POST /undo\` — Inspect, apply, or revert imports (24h window)
- \`GET ${base}/api/v1/domains\` — List workspace custom domains (read-only)
- \`GET / POST / DELETE ${base}/api/v1/webhooks?id={id}\` — List, create, or delete signed webhook endpoints (Plus/Ultra)
- \`PATCH / DELETE ${base}/api/v1/webhooks/{id}\` — Update events, toggle enabled, rotate secret (24h dual-signature overlap), or delete
- \`POST ${base}/api/v1/webhooks/{id}/test\` — Send a signed \`DQR-Signature\` test event
- \`GET ${base}/api/v1/webhooks/{id}/deliveries\` — Inspect delivery attempts & statuses
- \`GET ${base}/api/v1/proposals\`, \`POST /{id}/apply\` — Review and apply AI agent proposals
- \`GET ${base}/api/v1/usage\` — Plan limits (\`null\` = unlimited), usage, and downgrade grace state

## Webhooks
- Header: \`DQR-Signature: t=<unix>,v1=<hex>\` (dual \`v1=\` signatures during 24h secret rotation overlap)
- Supported events: ${eventsList}
- Automatic retries: exponential backoff worker via \`/api/cron/webhook-retries\`
- Security: HTTPS only, SSRF-blocked & IP-pinned delivery, 8KB response cap

## In-App Agent Endpoints (Session Auth)
- \`GET / POST ${base}/api/agents/proposals\` — List or create reviewable proposals (30-min expiry)
- \`POST ${base}/api/agents/proposals/run\` — Run one of the 8 registered agents (\`link_doctor\`, \`campaign_analyst\`, \`routing_designer\`, \`page_builder\`, \`import_mapper\`, \`email_composer\`, \`domain_setup\`, \`wrapped_writer\`)
- \`POST ${base}/api/agents/proposals/{id}\` — Apply, reject, or undo a proposal (\`decision: apply|reject|undo\`)

## Remote MCP Server
- Endpoint: \`POST ${base}/api/mcp\` (Streamable HTTP JSON-RPC 2.0 \`2025-03-26\` / \`2024-11-05\`: \`initialize\`, \`notifications/initialized\`, \`ping\`, \`tools/list\`, \`tools/call\`)
- Tools: \`validate_url\`, \`evaluate_qr_scannability\`, \`list_looks\`, \`list_links\`, \`get_link\`, \`create_link\`, \`update_link\`, \`get_usage\`
- Agent Skill (\`SKILL.md\`): \`GET ${base}/docs/skill.md\` (Antigravity, Claude Code, Cursor)

## SDKs & OpenAPI Codegen
- TypeScript SDK (live on npm): \`npm install @dynamicqr/sdk\`
- Portable QR Renderer: \`@dynamicqr/qr\`
- OpenAPI 3.1.0 Spec: \`${base}/api/v1/openapi.json\` (generate clients for Go, Python, Java, or TypeScript with \`openapi-generator-cli\`)
- Webhook verification: \`DynamicQR.webhooks.verifyAndParse(rawBody, signatureHeader, secret, toleranceSeconds)\`
`;

  return new NextResponse(body, {
    status: 200,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}
