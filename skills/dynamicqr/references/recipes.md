# DynamicQR Recipes

All examples: `BASE=https://my-qr-sandy.vercel.app/api/v1`, `AUTH="Authorization: Bearer $DYNAMICQR_API_KEY"`. Confirm shapes against `GET $BASE/openapi.json` before relying on them.

## 1. Create, style, and verify a QR code

```bash
# Create a short link
curl -s -X POST $BASE/links -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"destination":"https://example.com/launch","title":"Spring Launch"}'
# -> { id, code, short_url, qr: { scan_check }, version: 1, ... }

# Check a style BEFORE saving it (MCP, no auth)
#   evaluate_qr_scannability { fgHex:"#007A52", bgHex:"#FFFFFF", quietZoneModules:4, logoCoveragePct:0, errorCorrection:"M" }

# Save style (custom colors need Pro+, shapes/logos need upgraded plan)
curl -s -X PUT $BASE/links/$ID/qr-style -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"fg":"#007A52","bg":"#FFFFFF","dot_shape":"rounded","margin_modules":4}'

# Verify
curl -s "$BASE/links/$ID/qr?format=json" -H "$AUTH"
curl -s "$BASE/links/$ID/qr" -H "$AUTH" -o qr.svg
```

## 2. Change a destination safely (no reprint)

```bash
ETAG=$(curl -si $BASE/links/$ID -H "$AUTH" | grep -i '^etag:' | cut -d' ' -f2 | tr -d '\r')
curl -s -X PATCH $BASE/links/$ID -H "$AUTH" -H "Content-Type: application/json" -H "If-Match: $ETAG" \
  -d '{"destination":"https://example.com/summer","tracking":{"params":{"source":"poster","medium":"qr","campaign":"summer"}}}'
# 412 stale_version -> re-GET and retry once
```

## 3. Route by device

```bash
curl -s -X PUT $BASE/links/$ID/rules -H "$AUTH" -H "Content-Type: application/json" -d '{
  "rules":[
    {"priority":1,"label":"iOS","conditions":{"device":"ios"},"destination":"https://apps.apple.com/app/x"},
    {"priority":2,"label":"Android","conditions":{"device":"android"},"destination":"https://play.google.com/store/apps/details?id=x"}
  ]}'
# Dry-run without recording a scan
curl -s -X POST $BASE/links/$ID/rules -H "$AUTH" -H "Content-Type: application/json" -d '{"device":"android","country":"NG"}'
```

Device/OS routing and day schedules need Pro+; country/geo routing and custom timezones need Plus+; time-slot counts are plan-capped.

## 4. Create and publish a page (live key only)

```bash
curl -s -X POST $BASE/pages -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"title":"Velvet Roastery","kind":"business_profile","look_id":"minimal-ledger"}'
# draft only — nothing public yet
curl -s -X POST $BASE/pages/$PAGE_ID/publish -H "$AUTH"
curl -s $BASE/pages/$PAGE_ID/publication -H "$AUTH"
```

## 5. Verify a webhook (Node)

```ts
import { DynamicQR } from '@dynamicqr/sdk';

export async function POST(req: Request) {
  const raw = await req.text(); // RAW body — do not JSON.parse first
  const event = DynamicQR.webhooks.verifyAndParse(
    raw,
    req.headers.get('dqr-signature') ?? '',
    process.env.DYNAMICQR_WEBHOOK_SECRET!,
    300,
  ); // throws on bad signature / stale timestamp
  // handle event.type: link.created | link.updated | link.deleted | link.scan_batch | page.published | lead.captured | domain.verified
  return new Response('ok');
}
```

Without the SDK: split the header on `,`, take `t` and every `v1`, compute `HMAC_SHA256(secret, t + "." + raw)` as hex, accept if it timing-safe-equals **any** `v1`, and reject if `|now - t| > 300`.

## 6. Bulk import with review

```bash
curl -s -X POST $BASE/imports -H "$AUTH" -H "Content-Type: application/json" \
  -d '{"save_draft":true,"rows":[{"destinationUrl":"https://example.com/a","label":"A"}]}'
curl -s $BASE/imports/$JOB_ID -H "$AUTH"         # review rows
curl -s -X POST $BASE/imports/$JOB_ID/apply -H "$AUTH"
curl -s -X POST $BASE/imports/$JOB_ID/undo -H "$AUTH"  # within 24h only; requires links:delete scope

# Or commit directly with idempotency protection
curl -s -X POST $BASE/imports -H "$AUTH" -H "Content-Type: application/json" \
  -H "Idempotency-Key: $(uuidgen)" \
  -d '{"commit":true,"rows":[{"destinationUrl":"https://example.com/b","label":"B"}]}'
```
