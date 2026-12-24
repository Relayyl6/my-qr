# @dynamicqr/sdk

Official zero-dependency Node.js / TypeScript SDK for the DynamicQR REST API v1 and `DQR-Signature` webhook verification.

- **Node.js:** `>= 18.0.0` (ESM & CommonJS builds + TypeScript declarations)
- **Docs:** https://my-qr-sandy.vercel.app/docs

## Install

```bash
npm install @dynamicqr/sdk
```

## Quickstart

```ts
import { DynamicQR, DynamicQRError } from '@dynamicqr/sdk';

const dqr = new DynamicQR({
  apiKey: process.env.DQR_API_KEY!, // dqr_test_... or dqr_live_...
});

try {
  const { data: me } = await dqr.me.get();
  const { data: link } = await dqr.links.create({
    destination: 'https://example.com/menu',
    title: 'Main Menu',
  });
  console.log(me, link);
} catch (err) {
  if (err instanceof DynamicQRError) {
    console.error(err.status, err.code, err.requestId, err.message);
  }
}
```

## Verify Signed Webhooks (`DQR-Signature`)

DynamicQR signs every webhook payload as `HMAC-SHA256(secret, "${timestamp}.${rawBody}")` in the `DQR-Signature` header (`t=<unix>,v1=<hex>`). During a 24-hour secret rotation window, both the new and previous `v1=` signatures are sent so deployments never drop events.

```ts
import { DynamicQR } from '@dynamicqr/sdk';

export async function POST(req: Request) {
  const rawBody = await req.text(); // Always use raw request bytes
  const signature = req.headers.get('dqr-signature') || '';

  const event = DynamicQR.webhooks.verifyAndParse(
    rawBody,
    signature,
    process.env.DQR_WEBHOOK_SECRET!,
    300 // max age / clock skew in seconds
  );

  if (event.type === 'lead.captured') {
    console.log('New vCard lead:', event.data);
  }
  return new Response('ok', { status: 200 });
}
```

## Available Namespaces

- `dqr.me.get()`
- `dqr.links.{list, get, create, update, archive, delete, qrMetadata, aliases, rules}`
- `dqr.analytics.{summary, timeseries, breakdown}`
- `dqr.pages.{list, create, publication}`
- `dqr.templates.list(category?)` / `dqr.looks.list(target?)`
- `dqr.domains.list()` / `dqr.imports.list()` / `dqr.proposals.list()`
- `dqr.webhooks.{list, create, update, delete, deliveries, test}`
- `dqr.usage.get()`
- `DynamicQR.webhooks.{verify, verifyAndParse}`

## CommonJS Usage

```js
const { DynamicQR } = require('@dynamicqr/sdk');
```

## License

MIT
