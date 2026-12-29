---
name: dynamicqr
description: "Use when doing ANY task involving DynamicQR. Triggers: dynamic QR codes, short links, back-half aliases, QR styling and scannability, conditional routing rules (device, country, time slots, day schedules), scan analytics and metrics, pages (link-in-bio, digital cards, business profiles, storefronts, menus), Looks and templates, Wi-Fi QR codes, bulk imports, custom domains, signed webhooks (DQR-Signature), AI agent proposals, plan usage and quotas; the DynamicQR remote MCP server (/api/mcp), REST API v1 (/api/v1), OpenAPI 3.1 spec, @dynamicqr/sdk or @dynamicqr/qr packages; API keys (dqr_live_, dqr_test_) and OAuth tokens (dqr_oat_); debugging errors (401/402/403/404/409/412/422/429, application/problem+json, JSON-RPC -32xxx codes, sandbox_restricted, entitlement_required, limit_reached, stale_version, qr_not_scannable, webhook signature mismatches)."
metadata:
  author: dynamicqr
  version: "1.0.0"
---

# DynamicQR

Base URL: `https://my-qr-sandy.vercel.app` (all examples below use it — swap for a custom deployment if the user has one).

| Surface | Endpoint |
| --- | --- |
| Remote MCP server (Streamable HTTP JSON-RPC 2.0) | `POST /api/mcp` |
| REST API v1 | `/api/v1/*` |
| OpenAPI 3.1.0 spec (public, no auth) | `GET /api/v1/openapi.json` |
| Interactive API explorer | `/docs/spec` |
| Agent skill file (this document) | `GET /docs/skill.md` |
| LLM-readable docs index | `GET /docs/llms.txt` |
| Changelog | `/changelog` |
| TypeScript SDK | `npm install @dynamicqr/sdk` |

## Core Principles

**1. Discover the live contract — never guess from training data.**
DynamicQR ships frequently. Before implementing anything non-trivial:
- Fetch `GET /docs/llms.txt` (a lightweight index — cheap to pull) to see current endpoints, MCP tools, and webhook events.
- For exact request/response shapes, fetch `GET /api/v1/openapi.json`. Every operation lists `tags`, `x-required-scopes`, `requestBody` schemas with examples, and typed `responses` including RFC 9457 error examples.
- For MCP, call `tools/list` and read each tool's `inputSchema`. Do not invent tool names or arguments.

**2. Start in sandbox, then go live.**
`dqr_test_` keys hit an isolated sandbox: data never mixes with live, and sandbox keys are blocked (`403 sandbox_restricted`) from creating/publishing live pages, Wi-Fi records, webhooks, or applying proposals. Prototype with `dqr_test_`, switch to `dqr_live_` only when the user confirms.

**3. Verify your work.**
After every write, read it back (`get_link`, `GET /links/{id}`, `GET /links/{id}/qr?format=json`). A change that wasn't read back is not done.

**4. Recover from errors, don't loop.**
If a call fails 2–3 times, stop. Read the `code` and `detail` in the error body (they are actionable), check the matching row in "Debugging" below, and change approach. Retrying a `402 limit_reached` or `403 entitlement_required` will never succeed — that's a plan limit, tell the user.

**5. Read before you write, and respect concurrency.**
`GET /links/{id}` returns `ETag: "<version>"`. Send it back as `If-Match: "<version>"` on `PATCH`. A `412 stale_version` means someone else changed it — re-read, re-apply, retry once.

**6. Make writes safely retryable.**
Send `Idempotency-Key: <uuid>` on `POST /links` and `POST /imports` (`save_draft: true` or `commit: true`). Retrying with the same key and identical payload replays the original response with `X-Idempotent-Replay: true`; reusing the key with a different payload returns `409 idempotency_conflict`.

**7. Security checklist.** Run through this whenever a task touches keys, webhooks, routing, or user data:

- **Keys and tokens**
  - **Never put `dqr_live_`, `dqr_test_`, or `dqr_oat_` tokens in client-side code.** In Next.js, any `NEXT_PUBLIC_*` variable is shipped to the browser. Keep keys in server env vars (`DYNAMICQR_API_KEY`).
  - **Never commit keys** or paste them into `.mcp.json` that is checked into git. Use env-var interpolation (see MCP setup) or a git-ignored local config.
  - **Use the narrowest scopes.** Keys carry explicit scopes (`links:read`, `links:write`, `links:delete`, `analytics:read`, `pages:read`, `pages:write`, `webhooks:manage`, `domains:manage`). A read-only analytics agent needs only `links:read` + `analytics:read`.
  - **Scopes are capped by the key creator's workspace role.** A key with `links:write` created by a `viewer` still fails with `403 forbidden`. Roles: `owner`, `admin`, `editor` (links/pages/analytics), `viewer` (read only), `billing_admin`.
  - **Use the key IP allowlist** for server-to-server integrations. Requests from other IPs return `403 ip_not_allowed`.
  - **Revoking a key is immediate**, but rotate keys that were ever exposed — don't just delete the commit.

- **Webhooks**
  - **Always verify `DQR-Signature`** (`t=<unix>,v1=<hex>`, HMAC-SHA256 over `"<t>.<rawBody>"`). Verify against the **raw request body bytes**, not re-serialized JSON — re-serializing breaks the signature.
  - **Accept any `v1=` value.** During a secret rotation, deliveries carry two `v1=` signatures for 24h (new + previous secret).
  - **Enforce timestamp tolerance** (default 300s) to block replays.
  - **`signing_secret` is shown once** (on create or rotate). Store it immediately; it cannot be fetched again.
  - Webhook URLs must be public HTTPS. Private, loopback, link-local, and CGNAT ranges are rejected; redirects are not followed.

- **Destinations and routing**
  - Only `http://` / `https://` destinations are accepted. Validate untrusted URLs with the `validate_url` MCP tool before creating links.
  - Changing a `short_code` keeps the old code alive as an alias — printed QR codes never break. Don't delete aliases unless the user explicitly asks.

- **Wi-Fi**
  - Wi-Fi passwords are write-only. Responses return `password: { set: true }`, never the plaintext. Don't log request bodies that contain them.

- **Dependencies**
  - Pin `@dynamicqr/sdk` / `@dynamicqr/qr` versions and commit the lockfile.

## Authentication & Plans

Every authenticated call uses `Authorization: Bearer <token>`.

| Token prefix | Meaning | Required plan |
| --- | --- | --- |
| `dqr_test_` | Sandbox API key (isolated data) | Plus or Ultra |
| `dqr_live_` | Live API key | Ultra |
| `dqr_oat_` | OAuth access token (live or sandbox) | Plus (sandbox) / Ultra (live) |
| *(none — browser session cookie)* | Signed-in web app only | Any |

> **Important for agents:** external MCP clients (Antigravity, Claude, Cursor, etc.) cannot use the browser session cookie. On Free or Pro, the authenticated MCP tools return `403 entitlement_required` — only the public tools work. Tell the user up front instead of retrying.

Create keys in the web app: **Settings → API Keys** (`/settings`), choose environment, scopes, optional IP allowlist and expiry. Verify any token in one call:

```bash
curl -s https://my-qr-sandy.vercel.app/api/v1/me -H "Authorization: Bearer $DYNAMICQR_API_KEY"
```

The response tells you `tier`, `role`, `environment`, and `scopes` — check it before assuming what the key can do.

MCP daily write caps (`create_link` + `update_link`, resets 00:00 UTC): Free 20 · Pro 100 · Plus 500 · Ultra 2000. Check with `get_usage`. Plan limits use `null` for unlimited.

## DynamicQR MCP Server

**Endpoint:** `https://my-qr-sandy.vercel.app/api/mcp` — Streamable HTTP JSON-RPC 2.0 (`2025-03-26`, backward-compatible with `2024-11-05`), server `dynamicqr-mcp`. Methods: `initialize`, `notifications/initialized`, `ping`, `tools/list`, `tools/call`.

**Tools:**

| Tool | Auth | Scope | Writes | Purpose |
| --- | --- | --- | --- | --- |
| `validate_url` | none | — | no | Validate & normalize a destination URL |
| `evaluate_qr_scannability` | none | — | no | Contrast ratio + scannability score for a QR style |
| `list_looks` | none | — | no | List publish-time Looks (`target`: `storefront` \| `vcard`) |
| `list_links` | Bearer | `links:read` | no | List active links (`limit` 1–50, default 20) |
| `get_link` | Bearer | `links:read` | no | Fetch one link by `id` |
| `get_usage` | Bearer | `links:read` | no | Plan tier, link usage, MCP daily write cap |
| `create_link` | Bearer | `links:write` | **yes** | Create a short link (`destination`, optional `title`, `preset`, `auto_fix`, `qr_style`) and return signed `qr.image_url` / `svg_url` / `png_url` / `pdf_url` / `eps_url` |
| `update_link` | Bearer | `links:write` | **yes** | Change `destination`, `title`, `preset`, `auto_fix`, and/or `qr_style` by `id` (returns updated `qr` URLs) |

For anything the MCP tools don't cover (routing rules, aliases, pages, analytics, webhooks, imports), use the REST API v1 with the same Bearer token. Studio QR endpoints: `GET /api/v1/qr/presets` (10 presets, 22 dot shapes, 15 eye frames, 18 eye balls, 5 CTA frames, 6 paper sizes, 6 print layouts), `POST /api/v1/qr/render` (zero-persistence SVG/PNG/PDF/EPS/data_url + `print_spec`; max 1000 UTF-8 bytes), `POST /api/v1/qr/batch` (up to 25 links), and embeddable `GET /api/v1/qr/{code}.png|.svg|.pdf|.eps|.json?sig=...` (no auth header; supports color/gradient/frame/shape/border/corner radius/print options + `?download=1&auto_fix=1`; text overrides `frame_label`/`title`/`caption` are ignored on public embeds to prevent spoofing). All QR endpoints and signed links enforce the link owner's tenant tier: colors/gradients/borders/300-DPI PNG = Free+ (`qr_custom_color`, `qr_export_png_300dpi`), shapes/logos/CTA frames/print sheets = Pro+ (`qr_logo_shapes_frames`, `qr_export_print_sheets`), SVG/PDF/EPS exports = Plus+ (`qr_export_svg_pdf`), bulk styled batch overrides = Ultra (`qr_export_bulk_styled`).

### Setup (Antigravity & Other Agents)

In **Antigravity**, add to `~/.gemini/config/mcp_config.json` (global) or `plugins/<plugin>/mcp_config.json` (for a plugin), then inspect discovered tools via **Additional Options (...) > MCP Servers**:

```json
{
  "mcpServers": {
    "dynamicqr": {
      "url": "https://my-qr-sandy.vercel.app/api/mcp",
      "headers": {
        "Authorization": "Bearer ${DYNAMICQR_API_KEY}"
      }
    }
  }
}
```

> Antigravity uses Streamable HTTP with `"url"` (legacy `"serverUrl"` is also accepted). Keep `DYNAMICQR_API_KEY` in your environment rather than hard-coding it. Public tools (`validate_url`, `evaluate_qr_scannability`, `list_looks`) work without the `Authorization` header.

To install this skill in any Antigravity workspace or globally:
- Workspace: `.agents/skills/dynamicqr/SKILL.md`
- Global: `~/.gemini/config/skills/dynamicqr/SKILL.md`

See [references/mcp-setup.md](references/mcp-setup.md) for Antigravity, Claude Code, Cursor, and raw `curl` / PowerShell smoke tests.

### Troubleshooting connection issues — follow these steps in order

1. **Is the server reachable?**
   ```bash
   curl -s -X POST https://my-qr-sandy.vercel.app/api/mcp -H "Content-Type: application/json" \
     -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26"}}'
   ```
   Expect `"serverInfo":{"name":"dynamicqr-mcp",...}` and `"protocolVersion":"2025-03-26"`. A timeout or 5xx means the server is down — stop and tell the user.
2. **Are tools listed?** Call `tools/list`. If it returns 8 tools but your client shows none, check `~/.gemini/config/mcp_config.json` (Antigravity) or `.mcp.json` for valid JSON and `"url"` pointing to `/api/mcp`, then reload the session and check **Additional Options (...) > MCP Servers**.
3. **Does the token authenticate?** Call `get_usage`. `-32001` with "Bearer token must be a valid dqr_live_, dqr_test_, or dqr_oat_ token" → header missing or env-var interpolation didn't expand. "invalid, revoked, or expired" → create a new key in **Settings → API Keys**.
4. **Plan / scope / role?** `403` with `entitlement_required` text → plan doesn't include API access (see table above). "lacks required scope" → recreate the key with that scope. "role … cannot perform" → the key creator's workspace role is too low.

## REST API v1

Discover via the spec: `GET /api/v1/openapi.json` (or browse `/docs/spec`, which also exports a Postman v2.1 collection). Key conventions:

- Responses are wrapped as `{ "data": ..., "request_id": "req_..." }`. Exception: `POST /links` and `POST /analytics/query` return fields at the top level.
- Errors are `application/problem+json`: `{ type, title, status, detail, code, request_id, errors?[] }`. Branch on `code`, not on `title`.
- `GET /links/{id}/qr` returns SVG by default; add `?format=json` for style + `scan_check`.
- `PATCH /links/{id}` accepts `destination`, `title`, `short_code`, `status`, `tracking` (UTM `params`, `conflictPolicy`, OpenGraph `og`), `notes`, `tags`.
- Pages: `POST /pages` creates a **draft**; nothing is public until `POST /pages/{id}/publish`. `is_edited: true` means the draft differs from what's live.
- Imports: `POST /imports` with `commit: false` is a dry run. `save_draft: true` persists a reviewable job → `POST /imports/{id}/apply`. Committed jobs can be undone within 24h via `/undo` (requires `links:delete` scope).

SDK equivalent:

```ts
import { DynamicQR } from '@dynamicqr/sdk';
const dqr = new DynamicQR({ apiKey: process.env.DYNAMICQR_API_KEY! });
```

The SDK throws `DynamicQRError` with `status`, `code`, `requestId`, `errors`. Webhook verification: `DynamicQR.webhooks.verifyAndParse(rawBody, signatureHeader, secret, toleranceSeconds)`.

## Debugging

Always read `code` + `detail` first and quote `request_id` when reporting issues to the user.

| Signal | Meaning | Fix |
| --- | --- | --- |
| `401 unauthenticated` / MCP `-32001` | Missing, malformed, revoked, or expired token | Check header & prefix; create a new key |
| `403 entitlement_required` | Feature not in plan (e.g. live keys need Ultra, device/OS routing needs Pro+, geo/country routing & webhooks need Plus+) | Tell the user; don't retry |
| `403 forbidden` | Missing scope or role too low | Recreate key with scope / have an owner create it |
| `403 sandbox_restricted` | Sandbox key used for a live-only action | Use a `dqr_live_` key |
| `403 ip_not_allowed` | Caller IP not in key allowlist | Update allowlist or call from an allowed host |
| `402 limit_reached` | Quota hit (links, aliases, rows, live pages, time slots) | Check `GET /usage`; tell the user |
| `404 not_found` | Wrong id **or wrong environment** | Sandbox and live data are separate — check key prefix |
| `409 slug_unavailable` / `conflict` | Code/slug taken, or job/proposal in wrong state | Pick another slug; re-read state |
| `410` | Import revert window or proposal expired | Can't undo; inform the user |
| `412 stale_version` | `If-Match` didn't match current version | Re-`GET`, re-apply, retry once |
| `422 validation_error` | Body parsed but failed validation | Read `errors[].field` |
| `422 qr_not_scannable` | Style score < 65 (contrast, quiet zone, logo too big) | Run `evaluate_qr_scannability`, raise contrast / margin, shrink logo |
| `429 rate_limited` / MCP `-32029` | Rate limit or daily MCP write cap | Wait for `Retry-After` / next UTC day; check `get_usage` |
| MCP `-32602` | Unknown tool or bad arguments | Re-read `tools/list` `inputSchema` |
| MCP `-32004` | Link not found | Check id and environment |
| MCP `-32600` / `-32700` | Not valid JSON-RPC 2.0 / invalid JSON | Send `"jsonrpc":"2.0"`, `method`, `id` |
| Webhook signature fails | Body re-serialized, wrong secret, clock skew | Verify raw bytes; accept any `v1=`; check `t` tolerance |
| Scan location looks wrong | IP geolocation on mobile carrier (CGNAT) | Expected — analytics shows a confidence badge; it's not GPS |

## Reference Guides

- **MCP client setup & smoke tests** → [references/mcp-setup.md](references/mcp-setup.md)
- **Common recipes** (create + style + route a QR, publish a page, verify webhooks) → [references/recipes.md](references/recipes.md)
- **Skill Feedback** → [references/skill-feedback.md](references/skill-feedback.md)
  **MUST read when** the user reports that this skill gave incorrect guidance or is missing information.
