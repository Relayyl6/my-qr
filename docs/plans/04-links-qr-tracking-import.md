# DynamicQR Production Implementation Plan — Workstreams R, P, S, M

> **Document:** `docs/plans/04-links-qr-tracking-import.md`  
> **Scope:** Short-Link URL Format (**R**), Tracking UTM Dialog (**P**), Links List / Details / Edit Sheet / Unified QR Studio (**S**), Registry-Driven 5-Step Bulk Import Engine (**M**)  
> **Stack:** Next.js `14.2.5` (App Router, React 18), TypeScript `5`, Tailwind CSS `3.4.1`, Prisma `5.x` on Neon PostgreSQL, Zod `3.23.8`, Zustand `5.1.0`, Vercel AI SDK (`ai@^7.0.137`), `animejs@^5.1.0` via `lib/motion.ts`  
> **Cross-Workstream Contracts:** Entitlements (`lib/entitlements.ts` — Workstream **X**), RBAC (`lib/rbac/can.ts` — Workstream **AG**), Motion (`lib/motion.ts` — Workstream **AB**), Design Tokens (`app/globals.css`, `tailwind.config.ts`, `components/ui/dialog.tsx` — Workstream **N**), Routing Evaluator (`lib/routing/evaluate.ts` — Workstream **K**), Analytics Query (`lib/analytics/query.ts`, `app/analytics/page.tsx` — Workstream **T**), Anonymous QuickCreate (`app/api/anon/links/*` — Workstream **Q**), Create Hub (Workstream **W1**).

---

## Executive Architecture Overview & Dependency Order

The four workstreams in this document form the core link-lifecycle and asset-ingestion spine of DynamicQR. They must be executed in strict dependency order so each layer rests on verified schema and pure-logic contracts:

1. **Workstream R (Short-Link URL Format)** lands first: introduces `slugFold`, `rootAllowed`, `LinkAlias`, unbiased CSPRNG Base62 auto-growing codes, root `/[code]` low-latency resolver with 404 negative cache + rate limit, and eliminates every hardcoded `/id/` and `/s/` concatenation in favor of `formatShortUrl()`.
2. **Workstream P (Tracking UTM Dialog)** lands second: adds structural `tracking Json?` to `QrLink` and `MicroSaasItem`, wires `applyTracking()` into the redirect hot path and `validateDestinationUrl()` into all link-write paths, upgrades `components/TrackingDialog.tsx` (680px desktop / full-height `visualViewport` mobile sheet), and mounts the compact `"Add tracking"` / `"Tracking · N"` trigger in QuickCreate, LinkForm, Shortener, and Create Hub.
3. **Workstream S (Links List, `/links/[id]`, Edit Sheet & Unified QR Studio)** lands third: builds on `formatShortUrl()` (R), `TrackingDialog` (P), `LinkAlias` (R/S), optimistic concurrency (`version` / `If-Match`), and unified `QrStyle` persisted in PostgreSQL with a single shared server SVG/PNG/PDF renderer, tier-gated preview watermarks, client-side live QR decode verification, and a repository-wide competitor-string elimination test.
4. **Workstream M (Registry-Driven 5-Step Bulk Import Engine)** lands fourth: builds on `validateDestinationUrl()` (P), `generateBase62Code()`/`slugFold` (R), `applyTracking()` (P), `QrStyle` server renderer (S), `ENTITLEMENTS` (X), and `can()` (AG) to deliver a resumable, idempotent, chunked import engine covering all 5 resource kinds (`dynamic_link`, `short_link`, `wifi`, `vcard`, `business_profile`) with RFC 4180 CSV/TSV/XLSX parsing, Wi-Fi escaping & secret masking, CSV-injection neutralization, 24h guarded Undo, Print ZIP export, and optional step-3 `"Suggest organisation"`.

---

# Workstream R — Short-Link URL Format

## R.1 Current State & Audited Gaps

Direct inspection of the repository reveals partial scaffolding alongside severe production gaps:

| File & Exact Line(s) | Current State | Audited Defect / Gap |
|---|---|---|
| `lib/short-url.ts:25-47` | `generateBase62Code(length = 5)` uses `randomBytes` with rejection ceiling `248` (`62 * 4`). | Always defaults to 5 chars; **no auto-growth to 6 chars** based on active capacity/collision-rate threshold; fallback at line `46` uses hex (`randomBytes(4).toString('hex')`) instead of Base62 and skips reserved/profanity checks. |
| `lib/short-url.ts:15,49-68` | `validateCustomBackHalf(raw)` checks 3–40 chars `[a-z0-9_-]` and `isReservedRootSlug()`. | **No offensive/profanity or brand-impersonation filter**; does not reject consecutive `--`/`__` confusion or leading/trailing underscore inconsistencies; does not expose explicit error reasons (`reserved`, `blocked_term`, `impersonation`, `invalid_format`). |
| `lib/short-url-reserved.ts:1-85` | Exports `APP_ROUTE_SEGMENTS` (28 dirs) and `STATIC_RESERVED_SLUGS` (37 entries). | Missing **`q`** route in `app/` (only in `STATIC_RESERVED_SLUGS`), missing **`well-known`**, `robots`, `sitemap`, `healthz`, `readyz`, `metrics`, `status`, `abuse`, `security.txt`, and **zero offensive/profanity or brand-impersonation wordlists**. |
| `prisma/schema.prisma:32-64` | `QrLink` has `shortCode String @unique`, no `slugFold`, no `rootAllowed`, no `LinkAlias`. | Case-folded uniqueness is unenforceable at the DB level; `app/[code]/route.ts:38-41` runs unindexed `mode: 'insensitive'` queries that cause sequential scans on Neon Postgres. |
| `prisma/schema.prisma:399-414` | `MicroSaasItem` has `@@unique([type, slug])`, no `slugFold`, no `rootAllowed`. | A shortener slug (`type = 'shortener'`) can collide case-insensitively with a `QrLink.shortCode` or a static route, with no `rootAllowed` flag to keep colliding legacy rows on `/s/{slug}`. |
| `app/[code]/route.ts:22-24,69-72` | Returns `NextResponse.redirect('/inactive', 302)` for reserved or unknown codes. | **Wrong HTTP status** (must return HTTP **404** with friendly HTML page, never 302); **no negative cache**; **no per-IP 404 enumeration rate-limit**; **double DB round-trip** (queries `qrLink`/`microSaasItem` then calls `legacyIdGet`/`legacyShortenerGet` which queries Prisma again); **zero hot-path cache**. |
| `app/id/[shortCode]/route.ts:27-42` | Forces `.toLowerCase()` on `shortCode` before `findUnique({ where: { shortCode } })`. | **Breaks mixed-case Base62 codes!** A generated code like `Ab3x9` is stored as `Ab3x9`, so `legacyIdGet` lowercases it to `ab3x9` and fails to find it unless `slugFold` is queried! |
| `middleware.ts:32-52` | Rewrites custom domain `/{shortCode}` to `/id/{shortCode}` only. | Custom domain root resolution misses `MicroSaasItem` shorteners, misses `LinkAlias`, skips `slugFold`, and does not verify `CustomDomain.status === 'verified'` + tenant ownership binding. |
| `app/q/` | Directory does not exist. | Legacy `/q/[code]` resolver is missing (must resolve permanently with zero extra hops). |
| `app/actions.ts:17,26,293,312` | Hardcodes 8-word `reservedCodes = ['api','id','admin',...]`; calls `revalidatePath('/id/...')`. | Completely bypasses `lib/short-url-reserved.ts` and allows creating links named `pricing`, `analytics`, `settings`, `links`, `billing`, etc. |
| `app/api/shortener/route.ts:102-115` | Uses `resolveUniqueMicroSaasSlug()` (`lib/microsaas/slug.ts`) with hex suffixes (`s-a1b2c`). | Does not generate unbiased 5-char Base62 codes, does not check cross-table `QrLink` / `LinkAlias` `slugFold` collisions, and does not check `RESERVED_ROOT_SLUGS`. |
| `app/api/microsaas/check-slug/route.ts:45-60` | Checks only `RESERVED_MICROSAAS_SLUGS` (8 words) and `microSaasItem.type_slug`. | Returns `available: true` for slugs that collide with `QrLink`, `LinkAlias`, or `RESERVED_ROOT_SLUGS`. |

### Complete Audited Inventory of Hardcoded `/id/` and `/s/` Usages (R3)

Every single occurrence verified via recursive workspace scan:

| File | Exact Line(s) | Current Hardcoded Pattern | Target Migration |
|---|---|---|---|
| `components/LinkForm.tsx` | `308`, `329` | Prefix `<span>/id/</span>`, preview `{origin}/id/{shortCode}` | Prefix `{getShortDomainHost()}/`, preview `formatShortUrl({ code: shortCode \|\| 'promo-2026', customDomain })` |
| `components/LinkList.tsx` | `206`, `207` | `` `https://${link.customDomain.domain}/id/${link.shortCode}` `` | `formatShortUrl(link)` |
| `components/QrCodeCard.tsx` | `60`, `61`, `137`, `144` | `` `${origin}/id/${shortCode}` ``, `title="/id/..."` | `formatShortUrl({ code: shortCode, customDomain, rootAllowed })` |
| `components/QrArtStudio.tsx` | `205`, `206`, `383` | `` `${window.location.origin}/id/${shortCode}` ``, `/id/{shortCode}` | `formatShortUrl({ code: shortCode, customDomain, rootAllowed })` |
| `components/ExportCustomizerModal.tsx` | `251` | `ctx.fillText(\`/id/${shortCode}\`, ...)` | `formatShortUrl({ code: shortCode, customDomain, rootAllowed }, { withProtocol: false })` |
| `components/MicroSaasHub.tsx` | `1654`, `1683`, `1693`, `1777`, `1848`, `1855`, `4026`, `4352`, `4367`, `4429` | `/s/{link.slug}`, `` `${APP_URL}/s/${quickQrItem.slug}` `` | `formatShortUrl({ slug: link.slug, rootAllowed: link.rootAllowed, legacyPrefix: 's', customDomain: link.customDomain })` |
| `app/api/qr/preview/route.ts` | `43`, `60` | `` `${host}/id/${link.shortCode}` ``, `` `${origin}/s/${item.slug}` `` | `formatShortUrl(...)` using `link.rootAllowed` / `item.rootAllowed` |
| `app/api/qr/export/route.ts` | `100`, `128`, `134` | `` `${host}/id/${link.shortCode}` ``, `` `${origin}/s/${item.slug}` `` | `formatShortUrl(...)` using `link.rootAllowed` / `item.rootAllowed` |
| `app/api/analytics/item/route.ts` | `137`, `170-172`, `228-229` | `` `/id/${link.shortCode}` ``, `` `${publicHost}/id/${link.shortCode}` ``, `` `/${prefix}/${item.slug}` `` | `formatShortUrl(...)` for `qrlink` and `shortener` |
| `app/actions.ts` | `17`, `293`, `312` | `reservedCodes`, `revalidatePath(\`/id/${link.shortCode}\`)` | `validateCustomBackHalf()` + `revalidatePath(\`/${link.shortCode}\`)` + `revalidatePath(\`/id/${link.shortCode}\`)` |
| `components/BulkImportWizard.tsx` | `290` | `/id/{it.shortCode}` | `formatShortUrl({ code: it.shortCode }, { withProtocol: false })` |
| `components/AiRoutingComposer.tsx` | `485`, `679` | `/id/${shortCode}` | `formatShortUrl({ code: shortCode }, { withProtocol: false })` |
| `components/AdminAnalyticsDashboard.tsx` | `99`, `703` | `"/id/${l.shortCode}"`, `/id/{link.shortCode}` | `formatShortUrl(l, { withProtocol: false })` |
| `components/AdminUserRow.tsx` | `370` | `/id/{link.shortCode}` | `formatShortUrl(link, { withProtocol: false })` |
| `components/CampaignAnalyst.tsx` | `929`, `1103`, `1163` | `/id/{...shortCode}` | `formatShortUrl({ code }, { withProtocol: false })` |
| `components/HeroRouteDemo.tsx` | `52` | `dynamicqr.co/id/fall-promo` | `dynamicqr.co/fall-promo` |
| `components/ComprehensiveFeatureMatrix.tsx` | `181` | `Permanent Short Links (/id/code)` | `Short Links (dqr.li/Ab3x9)` |
| `components/MaintenanceScreen.tsx` | `64` | `edge redirects (/id/*)` | `edge redirects` |
| `components/landing/ComparisonSection.tsx` | `54` | `Built-in (/s/ & custom)` | `Built-in short & custom links` |
| `components/landing/IndustryPlaybooksSection.tsx` | `57`, `84`, `111`, `138`, `145` | `/id/bistro-tables`, `/id/batch-7412`, `/id/summit-pass`, `/id/ooh-metro`, `Branded /s/ links` | Root codes `/bistro-tables`, `/batch-7412`, `/summit-pass`, `/ooh-metro`, `Branded short links` |
| `components/landing/PlatformToolsSection.tsx` | `91`, `96` | `Branded /s/ short links`, `https://dynamicqr.co/s/ester` | `Branded short links`, `https://dynamicqr.co/ester` |
| `components/landing/RoutingEngineSection.tsx` | `76`, `400` | `(/id/code)`, `GET /id/summer-festival` | `(/code)`, `GET /summer-festival` |
| `app/pricing/page.tsx` | `189`, `283` | `Permanent /id/ short links`, `(/id/shortcode)` | `Short links`, `(/shortcode)` |
| `app/admin/page.tsx` | `350` | `/id/{link.shortCode}` | `formatShortUrl(link, { withProtocol: false })` |
| `app/api/report/route.ts` | `20` | `` `/id/${targetSlug}` `` | `formatShortUrl({ code: targetSlug }, { withProtocol: false })` |
| `lib/microsaas/slugFormat.ts` | `7` | `shortener: '/s/'` | `shortener: '/'` (keep `LEGACY_MICROSAAS_SLUG_PREFIX.shortener = '/s/'` solely for legacy fallback) |
| `lib/ai/prompts/campaign-analyst.v1.ts` | `116,172,179,187,196,201` | `` `/id/${topLink.shortCode}` `` | `` `/${topLink.shortCode}` `` |
| `lib/ai/prompts/campaign-copilot.v1.ts` | `142,211,264,267,297,300,306,377,393,400,422,439,449,479,487` | `` `/id/${l.shortCode}` ``, `trackable /s/ deep link` | `` `/${l.shortCode}` ``, `trackable short link` |

*(Allowed legacy exclusions: `app/id/[shortCode]/route.ts`, `app/s/[slug]/route.ts`, `app/[code]/route.ts`, `app/r/[pageId]/[linkIndex]/route.ts`, `app/q/[code]/route.ts`, `components/AnnouncementBar.tsx:39`, `components/EntryPromoModal.tsx:101`, `lib/short-url.ts:114`.)*

---

## R.2 Database & Prisma Schema Changes

Add to `prisma/schema.prisma`:

```prisma
model QrLink {
  // ... existing columns ...
  slugFold       String?        @unique // lower(shortCode), NOT NULL enforced after backfill
  rootAllowed    Boolean        @default(true)
  qrPayloadKind  String         @default("root") // 'root' | 'legacy_id' — tracks whether printed QR encodes legacy /id/
  // Workstream P & S fields also defined below:
  tracking       Json?          // LinkRecordTracking { params, conflictPolicy }
  qrStyle        Json?          // QrStyle structured model
  tags           String[]       @default([])
  folderId       String?
  folder         LinkFolder?    @relation(fields: [folderId], references: [id], onDelete: SetNull)
  redirectCode   Int            @default(307) // 307 | 301 (Ultra)
  activatesAt    DateTime?
  expiresAt      DateTime?
  version        Int            @default(1)
  aliases        LinkAlias[]

  @@index([slugFold])
  @@index([customDomainId, slugFold])
  @@index([userId, isArchived, createdAt])
}

model MicroSaasItem {
  // ... existing columns ...
  slugFold       String?        // lower(slug); globally unique for type='shortener' via partial unique index
  rootAllowed    Boolean        @default(true)
  qrPayloadKind  String         @default("root") // 'root' | 'legacy_s'
  tracking       Json?          // LinkRecordTracking for shortener items
  qrStyle        Json?          // QrStyle structured model
  version        Int            @default(1)

  @@index([type, slugFold])
  @@index([slugFold])
}

model LinkAlias {
  id           String   @id @default(cuid())
  qrLinkId     String
  qrLink       QrLink   @relation(fields: [qrLinkId], references: [id], onDelete: Cascade)
  code         String   @unique
  slugFold     String   @unique // lower(code)
  isPrimary    Boolean  @default(false)
  createdById  String?
  createdAt    DateTime @default(now())

  @@index([qrLinkId, isPrimary])
  @@index([slugFold])
}

model ShortCodeMetrics {
  id                  String   @id @default("global")
  currentLength       Int      @default(5) // auto-grows 5 -> 6 -> 7
  totalAllocated      BigInt   @default(0)
  recentCollisions    Int      @default(0)
  recentAttempts      Int      @default(0)
  lastEvaluatedAt     DateTime @default(now())
  updatedAt           DateTime @updatedAt
}
```

### Raw PostgreSQL Migration & Zero-Downtime Backfill Strategy (R4)

1. **Migration 1 — Additive Nullable Columns & Partial Unique Index (`prisma/migrations/20261222_r_short_url_columns/migration.sql`):**
   - `ALTER TABLE "QrLink" ADD COLUMN "slugFold" TEXT, ADD COLUMN "rootAllowed" BOOLEAN NOT NULL DEFAULT true, ADD COLUMN "qrPayloadKind" TEXT NOT NULL DEFAULT 'legacy_id';`
   - `ALTER TABLE "MicroSaasItem" ADD COLUMN "slugFold" TEXT, ADD COLUMN "rootAllowed" BOOLEAN NOT NULL DEFAULT true, ADD COLUMN "qrPayloadKind" TEXT NOT NULL DEFAULT 'legacy_s';`
   - Create `LinkAlias` and `ShortCodeMetrics` tables.
   - Change new-row defaults in app code to `qrPayloadKind = 'root'` so existing legacy rows remain flagged `'legacy_id'` / `'legacy_s'` (driving the `"Refresh QR with the shorter link"` prompt in R3/S2) while all newly minted links default to `'root'`.
2. **Dry-Run Conflict Report Script (`scripts/backfill-slug-fold.ts`):**
   - Supports `--dry-run` (default) and `--apply` flags.
   - Computes `folded = lower(trim(shortCode))` for all `QrLink` rows and `lower(trim(slug))` for all `MicroSaasItem` rows (`type = 'shortener'`).
   - Detects 3 conflict classes and outputs JSON + human table report:
     1. **Reserved-word collision:** `isReservedRootSlug(folded) === true` -> sets `rootAllowed = false` (link continues resolving at `/id/{code}` or `/s/{slug}` forever).
     2. **Cross-table collision (`QrLink` vs `MicroSaasItem(shortener)`):** Earliest `createdAt` wins `rootAllowed = true`; newer colliding row gets `rootAllowed = false` (stays live on its legacy prefix).
     3. **Same-table case-only collision (e.g., `AbC` and `abc`):** Earliest `createdAt` wins `slugFold = folded` + `rootAllowed = true`; newer colliding row gets `slugFold = "${folded}__legacy_${id.slice(-6)}"` + `rootAllowed = false` so the `UNIQUE` index never fails and legacy exact-case lookup still resolves.
   - Backfills in batches of 500 rows with `prisma.$transaction`, zero table lock.
3. **Migration 2 — Enforce Constraints & Indexes (`prisma/migrations/20261222_r_short_url_indexes/migration.sql`):**
   - `CREATE UNIQUE INDEX CONCURRENTLY "QrLink_slugFold_key" ON "QrLink" ("slugFold");`
   - `CREATE UNIQUE INDEX CONCURRENTLY "MicroSaasItem_shortener_slugFold_key" ON "MicroSaasItem" ("slugFold") WHERE "type" = 'shortener' AND "rootAllowed" = true;`
   - `ALTER TABLE "QrLink" ALTER COLUMN "slugFold" SET NOT NULL;`

---

## R.3 Shared Types, Services & Validation Schemas

### `lib/short-url-reserved.ts`
- Keep `APP_ROUTE_SEGMENTS` synced with every top-level folder under `app/` (add `'q'`).
- Expand `STATIC_RESERVED_SLUGS` to include `'healthz'`, `'readyz'`, `'metrics'`, `'abuse'`, `'security.txt'`, `'robots'`, `'sitemap'`, `'well-known'`, `'well_known'`, `'unsubscribe'`, `'confirm'`, `'verify'`, `'reset-password'`, `'forgot-password'`.
- Add `OFFENSIVE_SLUGS: ReadonlySet<string>` (curated profanity/slur stems, checked both exact and token-boundary split on `[-_]`).
- Add `IMPERSONATION_SLUGS: ReadonlySet<string>` (`paypal`, `stripe`, `paystack`, `google`, `apple`, `icloud`, `microsoft`, `whatsapp`, `instagram`, `facebook`, `meta`, `bank`, `gtbank`, `zenithbank`, `accessbank`, `uba`, `firstbank`, `kuda`, `opay`, `moniepoint`, `gov`, `irs`, `firs`, `cbn`, `signin`, `login-verify`, `account-verify`, `secure-login`, `dynamicqr-support`, `dynamicqr-admin`).
- Export `checkSlugSafety(raw: string): { ok: true } | { ok: false; reason: 'reserved' | 'offensive' | 'impersonation'; message: string }`.

### `lib/short-url.ts` (Pure, Edge-Safe Helpers)
- Export `BASE62_ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'` and `REJECTION_LIMIT = 248`.
- `generateBase62Code(length = 5): string` — pure rejection-sampling CSPRNG (`randomBytes`), retries until `checkSlugSafety(out).ok` is true; removes hex fallback (uses guaranteed Base62 loop with `length + 1` escape hatch after 32 attempts).
- `validateCustomBackHalf(raw: string)` — validates 3–40 chars `^[a-z0-9](?:[a-z0-9_-]{1,38}[a-z0-9])?$`, rejects `--` / `__` consecutive runs if desired or normalizes, runs `checkSlugSafety()`, returns typed discriminated union `{ ok: true; code: string; slugFold: string } | { ok: false; reason: 'invalid_format' | 'reserved' | 'offensive' | 'impersonation'; message: string }`.
- `formatShortUrl(link: ShortUrlInput, options?: FormatShortUrlOptions): string` — single source of truth:
  - Reads `options.domain || link.customDomain || getShortDomainHost()`.
  - Uses `NEXT_PUBLIC_SHORT_DOMAIN || SHORT_DOMAIN || new URL(APP_URL).host`.
  - Returns `https://{host}/{code}` when `link.rootAllowed !== false`; returns `https://{host}/${link.legacyPrefix || 's'}/{code}` ONLY when `link.rootAllowed === false`.

### `lib/short-url-allocator.ts` (Server DB Allocator + Auto-Growth)
- Export `allocateShortCode(opts: { tx?: Prisma.TransactionClient; customBackHalf?: string; actor: EntitlementActor; excludeLinkId?: string }): Promise<AllocateResult>`:
  - If `customBackHalf` is provided:
    1. Enforce `checkEntitlement(actor, 'custom_back_half')` — rejects `anonymous` with `403 account_required`.
    2. Run `validateCustomBackHalf(customBackHalf)`.
    3. Check collision across `QrLink.slugFold`, `LinkAlias.slugFold`, AND `MicroSaasItem(type='shortener', rootAllowed=true).slugFold` in a single parallel query.
  - If auto-generated:
    1. Read cached `ShortCodeMetrics` (60s in-memory TTL): `currentLength` starts at `5`.
    2. **Auto-growth threshold:** If `totalAllocated >= 5_000_000` (birthday-bound collision guard on 62^5 ≈ 916M where `n^2 / 2M` starts approaching >1.3%) OR rolling collision rate `recentCollisions / Math.max(100, recentAttempts) > 0.01` (1%), atomically bump `ShortCodeMetrics.currentLength` from `5` to `6` (and at `1_000_000_000` or >1% collision rate on 6 chars, bump to `7`).
    3. Generate with `generateBase62Code(currentLength)` and verify uniqueness across `QrLink`, `LinkAlias`, and `MicroSaasItem(shortener)`. Increment `recentAttempts` / `recentCollisions` asynchronously (non-blocking) and handle `P2002` retry up to 5 times.

### `lib/routing/resolve-cache.ts` (Hot-Path LRU + Negative Cache + 404 Rate Limit)
- In-process bounded LRU cache (`Map` capped at 5,000 positive entries + 10,000 negative entries; optional Upstash/Redis pluggable adapter via `REDIS_URL` env if configured):
  - **Positive cache (`60s` TTL):** keyed by `${host}:${slugFold}` -> stores minimal redirect payload `{ kind: 'qrlink' | 'shortener', id, shortCode, destinationUrl, published, isArchived, type, landingPagePublished, userTier, tracking, redirectCode, activatesAt, expiresAt, routingRules, spec }` (~600 bytes/entry).
  - **Negative cache (`60s` TTL):** keyed by `404:${host}:${slugFold}` -> avoids repeated DB hits for dead/scanned-typo codes.
  - **Explicit cache invalidation helper:** `invalidateShortCodeCache(slugFold: string, customDomain?: string | null)` called on every link update, alias creation, publish/unpublish, archive, delete, and routing-rule save.
  - **404 IP Rate Limiter:** Sliding window per `x-forwarded-for` / IP hash: max **60 unknown-code 404s per minute per IP**. Exceeding returns `429 Too Many Requests` with `Retry-After: 60` and friendly HTML/JSON before hitting Postgres.

---

## R.4 API Routes & Server Actions

| Route / Action | Method | Auth / RBAC / Entitlement | Behavior |
|---|---|---|---|
| `app/[code]/route.ts` | `GET`, `HEAD` | Public (lowest Next.js App Router priority; static routes always win) | 1) Reject dotfiles / `isReservedRootSlug(raw)` with friendly **HTTP 404** (`Cache-Control: public, max-age=300`). 2) Check IP 404 rate limiter. 3) Resolve via shared `resolveShortCodeRequest(req, code, { customDomainHost })` reading LRU positive/negative cache -> DB lookup order: `QrLink.slugFold` -> `LinkAlias.slugFold` -> `MicroSaasItem(type='shortener', slugFold)`. 4) Zero extra redirect hop — executes redirect logic directly (`307` or Ultra `301`, `applyTracking()`, `evaluateRules()`, `activatesAt`/`expiresAt`, async scan recording). 5) On miss: populate negative cache (`60s`), increment IP 404 bucket, return **HTTP 404** friendly branded HTML page (`X-Robots-Tag: noindex`, `Cache-Control: public, max-age=60`). |
| `app/id/[shortCode]/route.ts` | `GET`, `HEAD` | Public (permanent legacy resolver) | Zero extra hop: calls shared `resolveShortCodeRequest(req, shortCode, { legacySource: 'id' })` using `slugFold` (fixing mixed-case bug!) + `LinkAlias` fallback. |
| `app/s/[slug]/route.ts` | `GET`, `HEAD` | Public (permanent legacy resolver) | Zero extra hop: calls shared `resolveShortCodeRequest(req, slug, { legacySource: 's' })`, supporting PIN/expiry/maxClicks/OG unfurl AND `applyTracking()`. |
| `app/q/[code]/route.ts` | `GET`, `HEAD` | Public (new legacy resolver) | Zero extra hop: delegates to `resolveShortCodeRequest(req, code, { legacySource: 'q' })`. |
| `app/r/[pageId]/[linkIndex]/route.ts` | `GET` | Public (permanent legacy) | Kept 100% intact; add `applyTracking()` if parent `QrLink` has tracking. |
| `app/m/[slug]/page.tsx`, `app/c/[slug]/page.tsx`, `app/bio/[domain]/page.tsx` | `GET` | Public (permanent legacy) | Kept 100% live and untouched in URL structure; zero extra hops. |
| `middleware.ts` | Middleware | Public | For custom domains (`!isDefaultHost`): root `/` rewrites to `/bio/{hostname}`; any single-segment path `/{code}` (not starting with `/id/`, `/s/`, `/q/`, `/m/`, `/c/`, `/p/`, `/page/`, `/bio/`, `/r/`) rewrites internally to `/{code}` with header `x-custom-domain-host: {hostname}` so `app/[code]/route.ts` resolves custom-domain links directly at root (including `QrLink`, `LinkAlias`, and `MicroSaasItem` shorteners) after verifying `CustomDomain.status === 'verified'`. |
| `app/api/links/[id]/refresh-qr-payload/route.ts` | `POST` | Auth + `can(actor, 'links:write')` | Marks `qrPayloadKind = 'root'` on `QrLink` (or `MicroSaasItem`), invalidates preview cache, and returns the updated shorter `formatShortUrl()` + QR scannability metrics. |
| `app/api/microsaas/check-slug/route.ts` | `GET` | Public (rate-limited 30/min/IP) | Checks `validateCustomBackHalf()` + cross-table collision (`QrLink.slugFold`, `LinkAlias.slugFold`, `MicroSaasItem.slugFold`) when `type === 'shortener'` or `type === 'link'`. |

---

## R.5 UI Components, Responsive Mobile-First Spec & Accessibility

1. **All Short-URL Displays (`LinkForm`, `LinkList`, `QrCodeCard`, `QrArtStudio`, `ExportCustomizerModal`, `MicroSaasHub`, `/links/[id]`):**
   - Replace every hardcoded `/id/` and `/s/` concatenation with `formatShortUrl(record, { withProtocol: false })` for display and `formatShortUrl(record)` for `href`, copy clipboard, and QR payload.
   - `LinkForm.tsx`: Show `{host}/` as a read-only prefix pill next to the back-half input (leave blank for automatic 5-char Base62 code, or enter custom 3–40 char back-half).
2. **`components/RefreshQrShorterLinkDialog.tsx` (R3):**
   - Uses `components/ui/dialog.tsx` (`size="md"`, `mobileSheet`).
   - Shown as a subtle banner/action (`"Refresh QR with the shorter link"`) on `/links/[id]` and `QrStudioSheet` ONLY when `link.qrPayloadKind !== 'root'` AND `link.rootAllowed === true`.
   - Side-by-side comparison (stacked at `320px/375px/440px`, 2-column at `>=640px`):
     - **Before:** legacy URL (`dynamicqr.co/id/spring-sale`, QR Version e.g. V3 `29×29` modules)
     - **After:** root URL (`dqr.li/spring-sale`, QR Version e.g. V2 `25×25` modules — fewer modules, larger dots, faster scan from distance)
   - Explicit reassurance copy: `"Your old printed QR codes (/id/...) will keep working forever. Switching only updates future downloads."`
   - Primary CTA (`min-h-[44px]`): `"Switch future downloads to shorter link"` -> calls `POST /api/links/{id}/refresh-qr-payload`.
   - Uses `bg-surface-1`, `bg-surface-2`, `border-border`, `text-brand`, zero raw hex.
3. **Friendly 404 Page (`lib/routing/notFoundHtml.ts`):**
   - Clean, mobile-responsive (`320px+`), dark/light-aware HTML response returned with HTTP `404` status (never `302`): `"Link not found — This short link doesn't exist or has been removed."` + button to return to DynamicQR. No infra leaks, no stack traces.

---

## R.6 Verification & Test Plan

- **Unit Tests (`tests/short-url.test.ts` — expand existing):**
  1. `APP_ROUTE_SEGMENTS` vs real `fs.readdirSync('app')` build-time guard (already exists; add check that `app/q` is included).
  2. Unbiased CSPRNG distribution chi-squared test across 10,000 generated Base62 chars (`p > 0.001`), 5-char default, 6-char when growth flag triggers.
  3. `validateCustomBackHalf()` rejects `<3` chars, `>40` chars, leading/trailing hyphen, reserved routes, offensive terms, and brand-impersonation slugs (`paypal`, `paystack`, `google`, `whatsapp`, `gtbank`).
  4. **Static Analysis / CI Lint Test (`tests/no-legacy-url-concat.test.ts`):** Scans all `*.ts` and `*.tsx` under `app/`, `components/`, and `lib/` and FAILS if any string literal or template literal concatenates `/id/${`, `/s/${`, `"/id/"`, `"/s/"`, `'/id/'`, or `'/s/'` outside an explicit allowlist of legacy resolver files (`app/id/`, `app/s/`, `app/[code]/`, `lib/short-url.ts`, `components/AnnouncementBar.tsx`, `components/EntryPromoModal.tsx`).
- **Integration / Security Tests (`tests/short-url-resolver.test.ts`):**
  1. Exact mixed-case Base62 code (`Ab3x9`) resolves via `/Ab3x9`, `/ab3x9`, `/id/Ab3x9`, and `/q/Ab3x9` in **1 single HTTP 307 hop** (no intermediate redirect).
  2. Unknown code returns HTTP `404` (not `302`), populates negative cache (second hit executes 0 DB queries), and 61st unique unknown code from same IP within 60s returns HTTP `429`.
  3. Custom domain request with `Host: go.acme.com` resolves only links bound to verified `go.acme.com` (never leaks another tenant's link).
  4. Dry-run conflict script (`scripts/backfill-slug-fold.ts --dry-run`) tested against synthetic colliding `QrLink` + `MicroSaasItem` fixtures.
- **Playwright E2E (`e2e/short-url.spec.ts`):**
  - At `375×667` and `1280×800`: create link -> verify UI shows root URL without `/id/` -> copy URL -> navigate -> verify 307 redirect -> open `"Refresh QR with the shorter link"` dialog on legacy-flagged fixture -> confirm fewer modules and zero horizontal overflow.

---

## R.7 Commit Strategy

1. `feat(short-url): add slugFold, rootAllowed, LinkAlias, ShortCodeMetrics schema & backfill script`
2. `feat(short-url): add unbiased auto-growing allocator, safety filters & LRU/404-rate-limit resolver`
3. `feat(short-url): add root /[code] & /q/[code] zero-hop resolvers and custom domain middleware`
4. `refactor(short-url): migrate all UI/API/prompt /id/ and /s/ concatenations to formatShortUrl()`
5. `feat(short-url): add RefreshQrShorterLinkDialog and CI ban test for legacy URL concatenation`

---

# Workstream P — Tracking (UTM) Dialog

## P.1 Current State & Audited Gaps

| File & Exact Line(s) | Current State | Audited Defect / Gap |
|---|---|---|
| `components/TrackingDialog.tsx:1-244` | Standalone component with 0 imports anywhere in the codebase. | **Completely unwired.** Uses `size="md"` (576px, not 680px); flat vertical layout instead of numbered 1/2/3 sections + 2×2 grid; chips cannot toggle-clear; no config-driven presets; plain monospace `<p>` preview instead of color-coded destination vs accent `?utm_...` diff + 3-line expander + copy; no existing-UTM inline warning; buttons instead of `<input type="radio">` conflict policy; no `"Use spring_sale?"` normalization suggestion; non-sticky footer inside `<form>` with no anonymous vs signed-in reassurance; no `visualViewport` mobile handling; no dirty-state discard confirm; stale `useState` when `initialTracking` changes across opens. |
| `prisma/schema.prisma:32-64,399-414` | Neither `QrLink` nor `MicroSaasItem` has a `tracking` JSON column. | Editing a destination URL in `LinkList` or `MicroSaasHub` cannot preserve UTMs structurally; `MicroSaasItem` stores flat `spec.utmSource/utmMedium/utmCampaign`. |
| `app/id/[shortCode]/route.ts:98-125` | Redirects directly to `evaluation.destination`. | **Never calls `applyTracking()`!** Dynamic QR links have zero UTM injection at redirect time. |
| `app/s/[slug]/route.ts:133-144` | Manually sets `utm_source/medium/campaign/term/content` via `.searchParams.set()`. | Always overwrites existing destination UTMs; ignores `conflictPolicy`; does not read structural `item.tracking`. |
| `app/actions.ts:62,228` | Uses `normalizeUrl(destinationUrl)`. | **Bypasses `validateDestinationUrl()`** — allows `javascript:`, `localhost`, RFC1918 private IPs, self-redirect loops, and blocked third-party shorteners. Does not accept or save `tracking` JSON. |
| `app/api/shortener/route.ts:98,187` | Checks only `destinationUrl.startsWith("http")`. | **Bypasses `validateDestinationUrl()`**; saves flat UTM strings only. |
| `components/MicroSaasHub.tsx:2827-2881,3776-3825` | Renders bulky inline 3-column UTM boxes in Create & Edit Shortener modals. | Missing `utm_term`/`utm_content`, missing conflict policy, missing live URL preview, inconsistent with `TrackingDialog`. |
| `components/LinkForm.tsx`, `components/WorkspaceLocked.tsx` (QuickCreate Q), Create Hub (W1) | Zero tracking UI. | No compact `"Add tracking"` / `"Tracking · N"` trigger control. |

---

## P.2 Database & Prisma Schema Changes

Included in the additive schema migration (shared with R):

- `QrLink.tracking Json?` — stores normalized `LinkRecordTracking` (`{ params: { source?, medium?, campaign?, term?, content? }, conflictPolicy: 'keep_existing' | 'overwrite' }`).
- `MicroSaasItem.tracking Json?` — stores `LinkRecordTracking` for `type = 'shortener'`.
- **Non-breaking Backfill (`scripts/backfill-tracking-json.ts`):** For existing `MicroSaasItem` rows where `type = 'shortener'` and `tracking IS NULL` and `spec` contains any of `utmSource | utmMedium | utmCampaign | utmTerm | utmContent`, populate `tracking = { params: { source, medium, campaign, term, content }, conflictPolicy: 'overwrite' }` (matching prior overwrite behavior while new rows default to `'keep_existing'`). Keep reading legacy `spec.utm*` as fallback if `item.tracking` is null.

---

## P.3 Shared Types, Services & Validation Schemas

### `lib/url/trackingPresets.ts` (Config-Driven Presets & Normalization Helper)
```ts
export interface TrackingChipConfig {
  value: string;
  label: string;
  hint?: string;
}

export const TRACKING_SOURCE_CHIPS: readonly TrackingChipConfig[] = [
  { value: 'qr', label: 'qr', hint: 'Printed QR code' },
  { value: 'instagram', label: 'instagram' },
  { value: 'whatsapp', label: 'whatsapp' },
  { value: 'email', label: 'email' },
  { value: 'print', label: 'print' },
  { value: 'flyer', label: 'flyer' },
  { value: 'linkedin', label: 'linkedin' },
];

export const TRACKING_MEDIUM_CHIPS: readonly TrackingChipConfig[] = [
  { value: 'offline', label: 'offline' },
  { value: 'social', label: 'social' },
  { value: 'cpc', label: 'cpc' },
  { value: 'newsletter', label: 'newsletter' },
  { value: 'packaging', label: 'packaging' },
  { value: 'referral', label: 'referral' },
];

/** Returns a lowercase/underscore normalized suggestion if the raw value has uppercase or spaces. */
export function suggestNormalizedUtm(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const suggested = trimmed
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_.+~-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 100);
  if (!suggested || suggested === trimmed) return null;
  return suggested;
}
```

### `lib/url/validateAndTrack.ts` (Extend Existing Module)
- Add Zod schema `trackingSchema`:
  ```ts
  export const trackingParamsSchema = z.object({
    source: z.string().trim().max(100).optional(),
    medium: z.string().trim().max(100).optional(),
    campaign: z.string().trim().max(100).optional(),
    term: z.string().trim().max(100).optional(),
    content: z.string().trim().max(100).optional(),
  });
  export const linkRecordTrackingSchema = z.object({
    params: trackingParamsSchema,
    conflictPolicy: z.enum(['keep_existing', 'overwrite']).default('keep_existing'),
  });
  ```
- Export `detectExistingUtmParams(url: string): Array<{ key: string; value: string }>` — parses `destinationUrl` and returns any existing `utm_*` params (used to trigger the inline conflict warning banner inside `TrackingDialog`).
- Export `countActiveTrackingParams(tracking?: LinkRecordTracking | null): number` — counts non-empty fields among the 5 UTM keys (drives `"Add tracking"` vs `"Tracking · N"` badge).
- Export `buildColorCodedTrackingPreview(destinationUrl: string, tracking?: LinkRecordTracking | null): { baseUrl: string; existingQuery: string; addedUtmPairs: Array<{ key: string; value: string; isOverride: boolean }>; hash: string; fullUrl: string }` — pure structured output so UI renders destination in `text-foreground` and injected `?utm_...` pairs in `text-brand font-semibold` without string regex hacks.
- Export `parseAndValidateTracking(raw: unknown): LinkRecordTracking | null` — returns `null` if all 5 fields are empty; throws typed validation error on invalid characters/length.

---

## P.4 API Routes & Server Actions

| Route / Action | Changes Required | Auth / RBAC / Entitlement |
|---|---|---|
| `app/actions.ts` (`createLink`, `updateLink`) | 1) Replace `normalizeUrl()` with `validateDestinationUrl(destinationUrl, { ownHosts })`. Return field error `errors.destinationUrl` on failure (`unsafe_scheme`, `private_host`, `redirect_loop`, `blocked_shortener`). 2) Parse optional `formData.get('tracking')` JSON via `linkRecordTrackingSchema`. 3) Persist `tracking` on `QrLink`. On `updateLink`, if `tracking` is not passed in `formData`, preserve existing `link.tracking` untouched so editing destination never drops UTMs. 4) Call `invalidateShortCodeCache(link.slugFold, customDomain)`. | Auth + `can(actor, 'links:write')` + `checkEntitlement(actor, 'utm_tracking')` (true for all tiers including anonymous) |
| `app/api/shortener/route.ts` (`POST`, `PUT`) | 1) Validate `destinationUrl` (and optional `iosUrl`/`androidUrl`) with `validateDestinationUrl()`. 2) Accept structured `body.tracking` (`LinkRecordTracking \| null`) alongside backward-compatible flat `utmSource`..`utmContent`. 3) Persist `tracking` column on `MicroSaasItem`. | Auth + `can(actor, 'links:write')` |
| `app/api/anon/links/route.ts` (`POST`) & `app/api/anon/links/[id]/route.ts` (`PATCH`) | Accept optional `tracking?: LinkRecordTracking \| null`, validate with `linkRecordTrackingSchema`, persist on `QrLink.tracking`, return `tracking` in response JSON. | Anonymous HttpOnly HMAC cookie + `checkEntitlement({ tier: 'anonymous' }, 'utm_tracking')` |
| `app/api/v1/links/route.ts` (`POST`, `GET`) | Accept `tracking` object in `POST /api/v1/links` and include `tracking` in `GET`/`POST` responses. | Session or Bearer API key + RBAC |
| Redirect Hot Path (`app/[code]/route.ts`, `app/id/[shortCode]/route.ts`, `app/s/[slug]/route.ts`) | After `evaluateRules()` resolves `targetDestination`, apply `finalDestination = applyTracking(targetDestination, link.tracking)` before issuing the `307`/`301` redirect! Preserve existing query params & `#hash` fragments cleanly. | Public hot path (<10ms) |

---

## P.5 UI Components, Responsive Mobile-First Spec & Accessibility

### 1. Compact Trigger Control: `components/TrackingTriggerButton.tsx` (P1)
- Reusable compact button wired into **4 surfaces**:
  1. **QuickCreate** (Workstream Q — replaces `components/WorkspaceLocked.tsx`)
  2. **`components/LinkForm.tsx`** (above `PublishDraftBar`, with hidden `<input type="hidden" name="tracking" value={JSON.stringify(tracking)} />` and persisted in `savePendingDraft`)
  3. **`components/MicroSaasHub.tsx`** (replaces bulky inline UTM boxes in Create Shortener `lines 2827-2881` and Edit Shortener `lines 3776-3825`)
  4. **Create Hub** (Workstream W1 — Quick Link / QR creation bar)
- Appearance:
  - When 0 active params: `<Tag className="w-3.5 h-3.5" /> Add tracking` (`bg-surface-2 border-border text-muted-foreground hover:text-foreground`).
  - When `N > 0` active params: `<Tag className="w-3.5 h-3.5 text-brand" /> Tracking · {N}` (`bg-brand/10 border-brand/30 text-brand font-semibold`), with a subtle inline `×` clear button or click-to-edit.
  - Minimum touch target: `min-h-[44px]` (`px-3.5 rounded-xl`).

### 2. Upgraded `components/TrackingDialog.tsx` (P2 / P3)
- **Props:** `{ open, onClose, destinationUrl, initialTracking, isSignedIn, onSave }`.
- **State Sync:** `useEffect` resets internal `params`, `conflictPolicy`, `dirty`, `showDiscardConfirm`, and `previewExpanded` whenever `open` transitions from `false` to `true`.
- **Desktop Layout (`>=768px`):**
  - Uses `Dialog` with `className="md:max-w-[680px]"` (`680px` width), `mobileSheet`, and sticky `footer` prop.
  - **Numbered Sections (1 / 2 / 3):**
    - **Section `1` — Campaign parameters:** Numbered circle badge (`1`, `w-6 h-6 rounded-full bg-brand/15 text-brand text-xs font-bold`).
      - **2×2 grid (`grid-cols-1 md:grid-cols-2 gap-4`)** for:
        - `Source (utm_source)` + config-driven `TRACKING_SOURCE_CHIPS` below input. Clicking an active chip **toggles it off (clears field)**; active chip uses `bg-brand/15 border-brand text-brand` with `aria-pressed={active}`.
        - `Medium (utm_medium)` + config-driven `TRACKING_MEDIUM_CHIPS` with toggle-clear (`aria-pressed`).
        - `Campaign (utm_campaign)`
        - `Content (utm_content)`
      - Full-width collapsible or compact `Term (utm_term, optional)` input below the 2×2 grid.
      - **Lowercase/underscore suggestion pill:** Under any field where `suggestNormalizedUtm(val)` returns a suggestion (e.g., user typed `"Spring Sale"`), render inline helper:
        `Use spring_sale?` + `<button type="button">Use it</button>` (`text-brand underline font-semibold`). Clicking replaces the field value cleanly.
    - **Section `2` — Existing URL parameters (Conflict Policy):** Numbered badge `2`.
      - When `detectExistingUtmParams(destinationUrl).length > 0`, show an inline warning banner (`bg-warning/10 border-warning/30 text-foreground`): `"Your destination URL already includes utm_source=old. Choose how to handle conflicts:"`.
      - Semantic `<fieldset>` + `<legend>` with 2 accessible `<label>` radio cards (`<input type="radio" name="utm-conflict-policy" />`):
        - **Keep existing** (`keep_existing`, default) — `"Only add parameters that aren't already in the destination URL."`
        - **Overwrite with these** (`overwrite`) — `"Replace matching utm_* parameters on the destination URL."`
    - **Section `3` — Live destination preview:** Numbered badge `3`.
      - Uses `buildColorCodedTrackingPreview(destinationUrl, { params, conflictPolicy })`.
      - Renders destination base + existing non-UTM query in `text-foreground`, and injected `?utm_...` / `&utm_...` pairs in `text-brand font-semibold` (with `bg-brand/10 px-1 rounded`).
      - Clamped to **3 lines** (`line-clamp-3`) by default when long, with `"Show full URL"` / `"Collapse"` toggle button when rendered URL exceeds 140 chars or scrollHeight > clientHeight.
      - Top-right **Copy** button (`min-h-[36px]` desktop / `min-h-[44px]` mobile) copies `fullUrl` with `Check` feedback (`aria-live="polite"`).
- **Sticky Footer (`Dialog` `footer` prop):**
  - Left side: Reassurance micro-copy:
    - If `isSignedIn`: `"Saved separately from your destination — editing the URL keeps these tags."`
    - If `!isSignedIn` (anonymous QuickCreate): `"Included on your live link now. Sign up free to edit later."`
  - Right side: `Clear` (only visible when `hasAnyParam`), `Cancel`, and `Save tracking` (`bg-brand text-brand-foreground`, `min-h-[44px]`).
- **Focus Behavior:**
  - On desktop pointer (`window.matchMedia('(pointer: fine)').matches`), auto-focus `#utm-source` input 40ms after open (pass `initialFocusRef` or focus inside `useEffect`).
  - On coarse/touch pointers (`(pointer: coarse)`), **do NOT auto-focus any text input** so the virtual keyboard does not slam open and obscure the sheet on open.
- **Mobile Full-Height Sheet (`<768px`, `320px / 375px / 440px`):**
  - Override sheet height to `h-[calc(100dvh-16px)] max-h-[calc(100dvh-16px)] md:h-auto md:max-h-[90dvh]`.
  - Subscribe to `window.visualViewport` (`resize` and `scroll` events) to dynamically adjust container `maxHeight` to `${vv.height - 16}px` when the iOS/Android soft keyboard opens, ensuring the sticky footer remains visible above the keyboard without clipping.
- **Dirty-State Inline Discard Confirmation:**
  - Compute `isDirty = JSON.stringify(current) !== JSON.stringify(initial)`.
  - If user clicks Close (`×`), `Cancel`, backdrop, or presses `Escape` while `isDirty`: intercept close and show an inline confirmation bar in the sticky footer: `"Discard unsaved tracking changes?"` + `[Keep editing]` + `[Discard]` (`bg-destructive text-destructive-foreground`). Never use `window.confirm()`.
- **Motion & Reduced Motion:** Dialog/sheet enter/exit runs through `lib/motion.ts` (`enter(panel, isMobile ? 'sheet' : 'dialog')`), respecting `prefers-reduced-motion`.

---

## P.6 Verification & Test Plan

- **Unit Tests (`tests/url-tracking.test.ts` — expand existing):**
  1. `suggestNormalizedUtm('Spring Sale 2026!') === 'spring_sale_2026'`; already-normalized `'spring_sale'` returns `null`.
  2. `detectExistingUtmParams('https://x.com?a=1&utm_source=ig&utm_medium=bio#top')` returns 2 entries; non-UTM query returns `[]`.
  3. `buildColorCodedTrackingPreview()` separates base URL, existing query, added UTM tokens, and `#hash` without double-encoding or losing `#hash`.
  4. `applyTracking()` round-trip preserves existing params, `#hash`, and honors both `keep_existing` and `overwrite`; ignores invalid/unsafe schemes.
  5. Editing `QrLink.destinationUrl` via `updateLink()` preserves existing `QrLink.tracking` JSON.
- **Integration Tests:**
  - `POST /api/anon/links` with `tracking` -> `GET /{code}` returns `307` whose `Location` header contains exact injected `utm_*` params.
  - `createLink()` rejects `javascript:alert(1)`, `http://127.0.0.1/x`, and `https://bit.ly/abc` with structured validation error.
- **Playwright E2E (`e2e/tracking-dialog.spec.ts`):**
  - Desktop `1280×800`: open from LinkForm -> verify 680px width, 3 numbered sections, `#utm-source` auto-focused, chip toggle-on & toggle-off, type `"Spring Sale"` -> click `"Use it"` -> verify `"spring_sale"`, enter destination with existing `utm_source=old` -> verify inline warning & radio toggle -> verify color-coded preview + copy -> save -> verify trigger updates to `"Tracking · 2"`.
  - Mobile `375×667`: open from QuickCreate -> verify `calc(100dvh - 16px)` full-height sheet, NO input auto-focused, edit a field -> tap backdrop -> verify inline `"Discard unsaved tracking changes?"` prompt -> confirm discard.

---

## P.7 Commit Strategy

1. `feat(tracking): add tracking Json column to QrLink & MicroSaasItem and backfill script`
2. `feat(tracking): add trackingPresets, color-coded preview builder & wire validateDestinationUrl/applyTracking into actions and redirect hot path`
3. `feat(tracking): upgrade TrackingDialog to 680px desktop / full-height mobile sheet with dirty-state confirm`
4. `feat(tracking): mount TrackingTriggerButton in QuickCreate, LinkForm, Shortener & Create Hub`

---

# Workstream S — Links List, Link Details (`/links/[id]`), Edit Sheet & Unified QR Studio

## S.1 Current State & Audited Gaps

| Area & File:Line | Current State | Audited Defect / Gap |
|---|---|---|
| **Links List** (`components/LinkList.tsx:1-733`) | Heavy vertical cards with inline raw `<form>` edit (`lines 341-376`), hardcoded `/id/` URLs (`206-207`), hand-rolled `createPortal` modals (`597-672`), raw hex colors, only Active/Archived tabs + simple text filter. | No clean desktop table, no click-to-copy `formatShortUrl`, no destination favicon, no compact signal chips, no 7-day SVG sparkline (`lib/motion.ts`), whole row not clickable to `/links/[id]`, no sort/status/tag/folder filters, no multi-select bulk actions, no virtualization for 500–5000 links, poor mobile density. |
| **Unlabeled Reset Arrow** (`components/MicroSaasHub.tsx:1443,1669-1676,1826-1833,1998,2189`) | Renders bare `<RotateCcw className="w-2.5 h-2.5" />` next to click counts calling `handleResetScans()` with `window.confirm()`. | Dangerous, unlabeled icon button that silently wipes `scansCount` and `spec.scanEvents` right next to the clicks badge! Must be removed from list rows (if counter reset is ever retained, move strictly into destructive danger menu with typed confirmation or remove altogether). |
| **Link Details** (`app/links/[id]/page.tsx:1-196`) | Minimal read-only page with static `QRCodeSVG` (`line 184`) and hardcoded `fgHex: '#11140F'` (`lines 49-55`). | Missing: inline-editable title, Share sheet, Details card actions (Change back-half, Edit destination, Tags, Folder, Africa/Lagos timestamps), real QR card reading saved `qrStyle` + split PNG/SVG/PDF/Sheet download + Customise + Refresh shorter link, Pages card, interactive Dynamic routing card reusing K simulator + usage meter, Analytics card reusing T components + `/analytics?link={id}`, Activity timeline card, mobile sticky Copy/Share bar. |
| **Edit Link Sheet** | Does not exist. `LinkList.tsx:341-376` only swaps destination URL inline. | No 560px drawer / mobile sheet; no `"Edit back-half"` creating `LinkAlias` rows; no alias cap per tier; no destination reputation check; no Ultra `307`/`301` selector; no optional details (title, tags, folder); no Tracking (P) integration; no Plus+ activation/expiry dates; no `If-Match`/`version` optimistic concurrency (`412 stale_version`); no 10s Undo toast. |
| **QR Studio** (`components/QrArtStudio.tsx`, `ExportCustomizerModal.tsx`, `QrCodeCard.tsx`, `lib/qr/serverRenderer.ts`, `lib/qr/qrShapePrefs.ts`) | Split across 4 incompatible modals; shape persisted only in `localStorage`; `QrArtStudio.tsx:193-198,224-229` **hardcodes `score: 98, contrastRatio: 14.2`**; `lib/qr/serverRenderer.ts:152-207` ignores most shapes, logos, frames, and gradients on PNG/PDF export; `saveQrArtworkAction` (`lib/ai/features/qr-artist.ts:79-102`) has an **IDOR vulnerability** (no ownership check on `linkId`!). | Preview ≠ Export! Hardcoded fake 98/100 score; no DB-persisted `QrStyle`; locked controls either hidden or hard-blocking preview instead of staying visible with lock chip + diagonal `{Tier} preview` watermark + compact export-blocking popover; no client-side live QR decode verification (`BarcodeDetector` + `jsqr`). |
| **Competitor Strings** (`components/VCardInteractiveView.tsx:40,231,1018,1133,1225,1513,1515,1649`; `components/landing/ComparisonSection.tsx:23-222`; `tests/no-competitors.test.ts`) | `'linktree'` state tab & comments in `VCardInteractiveView.tsx`; full `Bitly` / `Linktree / Popl` table in `ComparisonSection.tsx`; `no-competitors.test.ts` checks only 10 files with narrow regexes. | Competitor strings leak in UI and source; CI test does not scan the entire `app/`, `components/`, `lib/` trees. |

---

## S.2 Database & Prisma Schema Changes

In addition to `QrLink` fields defined in R.2 (`slugFold`, `rootAllowed`, `qrPayloadKind`, `tracking`, `qrStyle`, `tags`, `folderId`, `redirectCode`, `activatesAt`, `expiresAt`, `version`) and `LinkAlias`:

```prisma
model LinkFolder {
  id          String   @id @default(cuid())
  userId      String
  user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  name        String
  color       String?  // semantic token key e.g. 'brand' | 'warning' | 'muted'
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  links       QrLink[]

  @@unique([userId, name])
  @@index([userId])
}

model LinkActivity {
  id          String   @id @default(cuid())
  qrLinkId    String
  qrLink      QrLink   @relation(fields: [qrLinkId], references: [id], onDelete: Cascade)
  actorId     String?
  actorName   String?
  action      String   // 'created' | 'destination_changed' | 'back_half_changed' | 'tracking_updated' | 'qr_style_updated' | 'published' | 'paused' | 'archived' | 'restored' | 'routing_updated' | 'refreshed_short_payload'
  summary     String
  diff        Json?    // { before, after }
  createdAt   DateTime @default(now())

  @@index([qrLinkId, createdAt])
}

model QrBrandKit {
  id          String   @id @default(cuid())
  userId      String
  user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  name        String
  style       Json     // QrStyle preset saved by Ultra accounts
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  @@unique([userId, name])
  @@index([userId])
}
```

- **Zero-downtime migration:** Additive tables (`LinkFolder`, `LinkActivity`, `QrBrandKit`) and nullable/defaulted columns on `QrLink`. Existing links get `version = 1`, `redirectCode = 307`, `tags = []`, `qrStyle = null` (interpreted as `DEFAULT_QR_STYLE`).

---

## S.3 Shared Types, Services & Validation Schemas

### 1. Structured `QrStyle` Model (`lib/qr/style.ts`)
```ts
export const qrStyleSchema = z.object({
  fgColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#11140F'),
  bgColor: z.union([z.literal('transparent'), z.string().regex(/^#[0-9a-fA-F]{6}$/)]).default('#FFFFFF'),
  gradient: z.object({
    enabled: z.boolean().default(false),
    type: z.enum(['linear', 'radial']).default('linear'),
    from: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#11140F'),
    to: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#2F6B4F'),
    angleDeg: z.number().min(0).max(360).default(135),
  }).default({ enabled: false, type: 'linear', from: '#11140F', to: '#2F6B4F', angleDeg: 135 }),
  eyeFrameColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  eyeBallColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  bodyShape: z.string().default('square'),
  eyeFrameShape: z.string().default('square'),
  eyeBallShape: z.string().default('square'),
  quietZoneModules: z.number().int().min(4).max(8).default(4), // Strict scannability floor (>= 4 modules for export; reject lower with 422 qr_not_scannable)
  errorCorrection: z.enum(['L', 'M', 'Q', 'H']).default('H'),
  logo: z.object({
    kind: z.enum(['none', 'emblem', 'upload']).default('none'),
    emblem: z.enum(['leaf', 'star', 'sparkles', 'diamond', 'shield', 'initial']).optional(),
    src: z.string().max(350_000).optional(), // validated S3/CDN URL or small sanitized PNG/JPEG data URI (NO SVG data URI uploads)
    crop: z.enum(['square', 'rounded', 'circle']).default('rounded'),
    coveragePct: z.number().min(10).max(20).default(16), // Capped <= 20% and forces errorCorrection: 'H' when logo active
  }).default({ kind: 'none', crop: 'rounded', coveragePct: 16 }),
  frame: z.object({
    kind: z.enum(['none', 'minimal', 'pill_bottom', 'card', 'poster']).default('none'),
    label: z.string().max(40).optional(),
    showShortUrl: z.boolean().default(false),
    showWatermark: z.boolean().default(true),
  }).default({ kind: 'none', showShortUrl: false, showWatermark: true }),
  aiArtStyleName: z.string().max(80).optional(),
});
export type QrStyle = z.infer<typeof qrStyleSchema>;
```

- **Entitlement Mapping Helper (`lib/qr/entitlements.ts`):**
  - Pure function `evaluateQrStyleEntitlements(style: QrStyle, actor: EntitlementActor, exportFormat?: 'png' | 'svg' | 'pdf' | 'sheet'): { allowed: boolean; lockedKeys: EntitlementKey[]; highestRequiredTier: PlanTier | null; watermarkLabel: string | null }`:
    - Custom foreground/background color (`fgColor !== '#11140F' || bgColor !== '#FFFFFF'`) -> requires `qr_custom_color` (**Free+**; blocked on `anonymous`).
    - Non-square body/eye shapes, custom frames, or center logo/emblem -> requires `qr_logo_shapes_frames` (**Pro+**).
    - Multi-stop gradient or AI art preset (`gradient.enabled || aiArtStyleName`) -> requires `qr_ai_art` (**Plus+**).
    - Saving/applying a Brand Kit -> requires `qr_brand_kits` (**Ultra**).
    - Removing DynamicQR frame watermark -> requires `white_label` (**Plus+** per `lib/entitlements.ts:290`).
    - Export formats: `png` -> `qr_export_png_300dpi` (**Free+**); `sheet` (print sheets) -> `qr_export_print_sheets` (**Pro+**); `svg` / `pdf` -> `qr_export_svg_pdf` (**Plus+**).
  - Returns `watermarkLabel: "${Tier} preview"` (e.g., `"Pro preview"`, `"Plus preview"`, `"Ultra preview"`) when any selected option exceeds the actor's tier!

### 2. Shared Server Renderer (`lib/qr/serverRenderer.ts`) — Preview === Export Parity
- **Critical Fix:** Replace the approximate pixel-painter in `renderServerQrPngBuffer()` (`lib/qr/serverRenderer.ts:129-229`) with a unified single-pipeline renderer so SVG preview, downloaded SVG, 300 DPI PNG, PDF, and Print Sheets are **pixel-identical**:
  1. `renderQrStyleToSvg(payload: string, style: QrStyle, opts?: { previewWatermark?: string | null; sizePx?: number }): string` — uses the full `generateQrPaths()` (all 22 body shapes, 15 eye frames, 18 eye balls), exact gradient defs, exact excavated center logo/emblem clipPath, optional frame/caption/short-URL pill, and when `previewWatermark` is set, encodes `${APP_URL}/preview-required` and draws the diagonal `{Tier} preview` ribbon.
  2. Rasterization for PNG (`1024px` or `1200px` 300 DPI) & PDF: rasterize the exact same SVG via `@resvg/resvg-js` (lightweight Rust-backed SVG-to-PNG binary, zero browser needed, crisp vector anti-aliasing, handles every path, gradient, frame text, and embedded image identically to the browser SVG). Add `@resvg/resvg-js` to `package.json` and `next.config.mjs` `serverComponentsExternalPackages`.
  3. Print Sheet PDF (`format = 'sheet'`): tiles 2×3, 3×4, or 4×6 identical QR cards onto A4/Letter PDF with crop marks.

### 3. Client-Side Live QR Decode Verification (`lib/qr/decodeVerify.ts`)
- Export `verifyQrCanvasDecodes(svgElement: SVGSVGElement, expectedPayload: string): Promise<{ status: 'verified' | 'failed' | 'unsupported'; decodedValue?: string; latencyMs: number }>`:
  1. Serializes the live SVG (without preview watermark when unlocked, or tests the real geometry on an offscreen `320×320` `<canvas>` with white backing if transparent).
  2. **Primary path:** If `'BarcodeDetector' in window` (Chromium/Android/Safari TP), runs `new BarcodeDetector({ formats: ['qr_code'] }).detect(canvas)`.
  3. **Fallback path:** Dynamically imports `jsqr` (`const jsQR = (await import('jsqr')).default`), reads `ctx.getImageData(0, 0, 320, 320)`, runs `jsQR(data, 320, 320, { inversionAttempts: 'attemptBoth' })`.
  4. Returns `status: 'verified'` iff `decoded.data === expectedPayload`; otherwise `status: 'failed'`.
  5. Combined with deterministic `evaluateQrScannability()` (fixing `QrArtStudio.tsx`'s hardcoded `98/100` bug: **always** compute contrast against actual `bgColor`, worst-case luminance stop when gradient is active, real `quietZoneModules`, real `logo.coveragePct`, and real `errorCorrection`).

### 4. Destination Reputation Check (`lib/security/reputation.ts` — Canonical Single Module)
- Pure + server async check `checkDestinationReputation(url: string)` (canonical module shared across `Q`, `S`, `M`, `AF`, and `W` — do **not** create a duplicate `lib/url/reputation.ts`):
  - Runs `validateDestinationUrl()` synchronously first.
  - Checks local phishing/malware host denylist, suspicious lookalike patterns (punycode + brand stem), and optional Google Safe Browsing API (`GOOGLE_SAFE_BROWSING_API_KEY` env if configured, graceful no-op fallback with timeout `1200ms`).
  - Returns `{ safe: boolean; severity: 'ok' | 'warn' | 'block'; reasons: string[] }`.
- **Note on `generateBase62Code()` (`R`):** Explicitly use CSPRNG **rejection sampling** (zero modulo bias) alongside the chi-square distribution test.
- **Note on Tracking Dialog (`P`):** Set `autocomplete="off" autocapitalize="none" spellcheck="false"` on all UTM input fields and use an inline mobile confirmation prompt (`"Discard tracking changes?"`, zero `window.confirm`).

### 5. Africa/Lagos Timezone Formatter (`lib/format/datetime.ts`)
- Export `formatLagosDateTime(date: Date | string | null, opts?: { relative?: boolean }): string` using `Intl.DateTimeFormat('en-NG', { timeZone: 'Africa/Lagos', dateStyle: 'medium', timeStyle: 'short' })` (appending `WAT`), guaranteeing deterministic Lagos timestamps across SSR and client hydration.

---

## S.4 API Routes & Server Actions

| Route | Method | Auth / RBAC / Entitlement / Concurrency | Payload & Response |
|---|---|---|---|
| `app/api/links/route.ts` | `GET` | Auth + `can(actor, 'links:read')` | Query params: `q`, `status` (`all\|active\|draft\|paused\|archived`), `tag`, `folderId`, `sort` (`newest\|clicks_desc\|clicks_asc\|updated`), `cursor`, `limit` (default 50, max 200). Returns links + 7-day daily click arrays (1 aggregated SQL query grouped by `qrLinkId` + UTC day) + `aliases` + `folder` + `routingRulesCount` + `hasTracking` + `hasLandingPage`. |
| `app/api/links/[id]/route.ts` | `GET` | Auth + `can(actor, 'links:read', resource)` | Full link details for `/links/[id]` including `aliases`, `routingRules`, `landingPage`, `customDomain`, `folder`, `activities` (last 30 `LinkActivity` rows), and 14-day sparkline. |
| `app/api/links/[id]/route.ts` | `PATCH` | Auth + `can(actor, 'links:write', resource)` + **`If-Match` / `version` optimistic concurrency** | Accepts `{ title?, destinationUrl?, backHalf?, tracking?, redirectCode?, tags?, folderId?, activatesAt?, expiresAt?, published?, isArchived?, qrStyle?, version }`. Checks `If-Match: W/"{version}"` or `body.version`: executes `prisma.qrLink.updateMany({ where: { id, userId, version: expectedVersion }, data: { ..., version: { increment: 1 } } })`. If `count === 0`, returns **HTTP `412 Precondition Failed`** `{ code: 'stale_version', error: 'This link was modified in another tab. Reload to see the latest version.', currentVersion }`. Enforces: `redirectCode === 301` -> `checkEntitlement(actor, 'redirect_301')`; `activatesAt/expiresAt` -> `checkEntitlement(actor, 'link_activation_expiry')`; `destinationUrl` -> `checkDestinationReputation()`; `backHalf` change -> creates `LinkAlias` for previous `shortCode` (keeping old code resolving forever!), checks `checkEntitlement(actor, 'aliases_per_link', existingAliases + 1)`, marks new alias/code primary, does **not** count alias against `links_total`. Writes `LinkActivity` diff row + invalidates redirect cache. Returns `ETag: W/"{newVersion}"` + `undoPayload`. |
| `app/api/links/[id]/route.ts` | `DELETE` | Auth + `can(actor, 'links:delete', resource)` | Archives or permanently deletes link, invalidates cache, records audit log. |
| `app/api/links/bulk/route.ts` | `POST` | Auth + `can(actor, 'links:write' \| 'links:delete')` | Batch actions for multi-select table (`action: 'archive' \| 'restore' \| 'pause' \| 'publish' \| 'add_tag' \| 'move_folder' \| 'delete'`, `ids: string[]` max 200). Strict `where: { id: { in: ids }, userId: actor.userId }` IDOR protection. |
| `app/api/links/[id]/qr-style/route.ts` | `PUT` | Auth + `can(actor, 'links:write', resource)` | Validates `qrStyleSchema`, saves `qrStyle` to `QrLink` (always allows saving draft style; export checks entitlements), logs `LinkActivity('qr_style_updated')`, returns updated `QrStyle` + `evaluateQrScannability()` report. |
| `app/api/qr/preview/route.ts` & `app/api/qr/export/route.ts` | `POST` | Auth (export) / optional auth (preview) + `evaluateQrStyleEntitlements()` | Reads saved `QrLink.qrStyle` merged with optional override `body.style`. Uses unified `renderQrStyleToSvg()` + `@resvg/resvg-js` PNG/PDF/Sheet renderer. If any selected style/export option exceeds tier, `/api/qr/preview` returns watermarked SVG with `{Tier} preview` ribbon (`isProtectedPreview: true`, `lockedKeys`, `requiredTier`), and `/api/qr/export` returns `403` with `{ code: 'entitlement_required', requiredTier, upgradePriceMonthlyUsd, lockedKeys }`. |
| `app/api/folders/route.ts` | `GET`, `POST` | Auth + `can(actor, 'links:write')` | List and create `LinkFolder` items for the workspace. |
| `lib/ai/features/qr-artist.ts` (`saveQrArtworkAction`) | Server Action | Auth + **IDOR fix** | Verify `prisma.qrLink.findFirst({ where: { id: linkId, userId: user.id } })` before creating `QrArtwork` AND update `QrLink.qrStyle` atomically. |

---

## S.5 UI Components, Responsive Mobile-First Spec & Accessibility

### 1. Rebuilt `components/LinkList.tsx` (S1)
- **Toolbar:**
  - Search input (`Search title, short link, destination, or tag…`), Status segmented filter (`All`, `Live`, `Draft`, `Paused`, `Archived`), Tag/Folder dropdown filters, Sort dropdown (`Newest`, `Most clicks`, `Recently updated`).
  - Bulk Selection Bar (appears smoothly via `enter(el, 'slideUp')` when `selectedIds.size > 0`): `"{N} selected"` + `[Tag]` `[Move folder]` `[Pause]` `[Archive]` `[Export QR ZIP]` `[Delete]`.
- **Desktop Table (`>=768px`, `1280px`):**
  - Clean 6-column table using `components/ui/table.tsx` tokens (`bg-surface-1`, `border-border`):
    1. **Checkbox** (`44×44` hit box wrapper)
    2. **Link** — Title (font-semibold) + click-to-copy `formatShortUrl(link, { withProtocol: false })` pill (click stops row propagation, copies with checkmark + `aria-live` announcement)
    3. **Destination** — Safe proxied/Google favicon fallback (`16×16` rounded-sm with `Globe` fallback) + truncated host/path + hover full URL tooltip
    4. **Signals** — Compact monochrome/semantic chips: `UTM`, `Rules · N`, `Page`, `Expires`, `Alias · N` (max 3 visible + `+N` overflow badge)
    5. **Clicks & 7d Trend** — Total clicks (`tabular-nums`) + inline **7-day SVG sparkline** (`64×20`, `stroke-brand`, animated via `lib/motion.ts` `drawPath()` once on viewport intersection, instant static path when `prefers-reduced-motion`)
    6. **Status + Actions** — Semantic status dot (`bg-success` Live, `bg-muted-foreground` Draft, `bg-warning` Paused) + `[Copy]` + `[QR]` (opens `QrStudioSheet`) + `[⋯]` overflow menu (`Edit link`, `View details`, `Analytics`, `Dynamic routing`, `Pause/Restore`, `Delete`).
  - **Whole row clickable** (`onClick` navigates to `/links/${link.id}`, ignoring clicks inside interactive buttons/links/checkboxes; keyboard `Enter` on focused row title link).
  - **Virtualization:** Uses lightweight windowing hook `hooks/useVirtualList.ts` (fixed row height `68px` desktop / estimated `132px` mobile card, `overscan: 6`) when `filteredLinks.length > 60` so 5,000 imported links scroll at 60fps with zero DOM bloat.
- **Mobile Card Layout (`<768px`: `320px`, `375px`, `440px`):**
  - Compact single-column cards (`p-3.5 rounded-2xl bg-surface-1 border-border`):
    - Row 1: Checkbox (in select mode) + Title (truncate) + Status dot + `[⋯]` `44×44` menu button.
    - Row 2: Monospace `formatShortUrl` copy pill + Clicks count + mini 7-day sparkline.
    - Row 3: Favicon + truncated destination + signal chips (`flex-wrap gap-1`).
    - Row 4: Full-width 2-button quick bar (`Copy link`, `QR`) with `min-h-[44px]`. Tapping card header/body opens `/links/${link.id}`.
- **Removal of Unlabeled Reset Arrow:** Remove `<RotateCcw />` click-reset buttons from `components/MicroSaasHub.tsx:1443, 1669-1676, 1826-1833, 1998, 2189` completely.

### 2. Complete Link Details Page (`app/links/[id]/page.tsx` + `components/links/LinkDetailsClient.tsx`) (S2)
- **Header:**
  - Back arrow to `/#workspace?section=links`, **Inline-editable title** (click or press `Enter` -> inline `<input>` with save on `Enter`/blur, `Escape` cancel, optimistic `PATCH /api/links/{id}` with `version`), Status badge, `[Share]` button (opens `ShareLinkSheet` with Copy, Native Web Share API, WhatsApp, X, Email, QR image), and `[Edit]` button (opens `EditLinkSheet`).
- **7 / 5 Responsive Grid (`grid-cols-1 lg:grid-cols-12 gap-6`):**
  - **Left 7 Columns:**
    1. **Details Card:** Short link with Copy + `"Change back-half"` button (opens `EditLinkSheet` scrolled to back-half) + alias pills showing previous codes that still resolve; Destination URL + health ping button + `"Edit destination"`; Tracking summary (`Tracking · N` chip opening `TrackingDialog`); Tags chips + Folder selector; Created / Updated / Last Scanned timestamps formatted in **`Africa/Lagos` (WAT)**.
    2. **Pages Card:** If a Landing Page / Bio Page is attached, shows live thumbnail, `/page/{code}` preview link, status, and `"Open Page Studio"` (`/builder/{id}`); otherwise compact CTA `"Attach a mobile page"`.
    3. **Dynamic Routing Card:** Reuses Workstream **K** live rule simulator (`components/routing/RuleSimulator.tsx` calling pure `evaluateRules()` with device/country/time-of-day inputs) + ordered rule list + plan usage meter (`2 / 3 rules on Pro`, `Unlimited` on Ultra — never `999999`) + `"Manage rules"` button.
    4. **Analytics Card:** Reuses Workstream **T** chart components (`DailyScansChart`, `DeviceBreakdownBar`, `TopCountriesList`) powered by `POST /api/analytics/query` scoped to `linkId` + `"Open full analytics →"` link to `/analytics?link={id}`.
    5. **Activity Timeline Card:** Chronological feed of `LinkActivity` entries (`"Destination updated"`, `"Back-half changed from old-slug → spring-26"`, `"QR style customized"`) with actor name and `Africa/Lagos` timestamps.
  - **Right 5 Columns (Sticky on desktop `lg:sticky lg:top-20`):**
    1. **Live QR Code Card:** Renders **real saved `link.qrStyle`** (via `StyledQrCode` / server SVG parity), live Scannability badge (`Excellent · 15.2:1 · Verified` or warning), **Split Download Button** (primary: `Download PNG`, dropdown: `Vector SVG [Plus]`, `Print PDF [Plus]`, `Print Sheet [Pro]`), `"Customise"` button (opens `QrStudioSheet`), and conditional `"Refresh QR with the shorter link"` banner when `link.qrPayloadKind !== 'root' && link.rootAllowed`.
- **Mobile Sticky Action Bar (`<768px`):**
  - Fixed bottom bar (`pb-[env(safe-area-inset-bottom)] bg-surface-1/95 backdrop-blur-md border-t border-border`) with two `min-h-[44px]` buttons: `[Copy short link]` (`bg-brand text-brand-foreground flex-1`) and `[Share]` (`bg-surface-2 border-border`).

### 3. `components/links/EditLinkSheet.tsx` (S3)
- **Container:** Uses `Dialog` (`mobileSheet`) with right-anchored desktop drawer variant (`md:fixed md:inset-y-0 md:right-0 md:w-[560px] md:max-w-[560px] md:h-dvh md:rounded-none md:rounded-l-2xl`, `enter(el, 'sheet')`).
- **Sections:**
  1. **Short Link & Back-Half Aliases:**
     - Shows current primary `formatShortUrl(link)` + `"Edit back-half"` expandable sub-panel.
     - Plain-English info banner (`bg-surface-2 border-border`): `"Your previous short link ({oldCode}) will keep redirecting forever so printed QR codes never break. Aliases don't count against your active link limit."`
     - Live availability check via `GET /api/microsaas/check-slug?type=link&slug=...`.
     - Displays existing `LinkAlias` chips with a `Primary` badge on the active code and remaining alias quota (`"{used} / {cap} aliases used on {Plan}"` from `ENTITLEMENTS[tier].aliases_per_link`: Free 1, Pro 3, Plus 10, Ultra 50).
  2. **Destination & Redirect Type:**
     - URL input with live `validateDestinationUrl()` + debounced reputation check badge (`Verified safe` / `Warning` / `Blocked`).
     - Redirect HTTP status radio (`307 Temporary — Editable anytime` vs `301 Permanent — Browser-cached [Ultra]` gated via `useEntitlement('redirect_301')`).
  3. **Optional Details:** Title, Folder dropdown (with inline `+ New folder`), Tag chip input (press `Enter`/`,` to add).
  4. **Tracking (UTM):** Mounts `<TrackingTriggerButton>` opening `TrackingDialog` (P).
  5. **Activation & Expiry Dates (Plus+):** `activatesAt` & `expiresAt` date-time pickers in `Africa/Lagos` timezone, gated via `useEntitlement('link_activation_expiry')` with inline lock badge + upgrade link when locked.
- **Optimistic Concurrency (`If-Match` / `version`):**
  - Sends `If-Match: W/"${link.version}"`.
  - On `412 stale_version`, displays non-destructive banner: `"Someone else updated this link while you were editing."` + `[Reload latest]` button (never silently overwrites).
- **10-Second Undo Toast:**
  - On successful save, closes sheet and triggers `Toast` (`role="status"`, `aria-live="polite"`) for **10,000ms**: `"Link updated"` + `[Undo]` button. Clicking `[Undo]` sends a `PATCH /api/links/{id}` restoring `undoPayload` with the new `version`.

### 4. Unified `components/qr/QrStudioSheet.tsx` (S4)
- **Replaces:** `QrArtStudio.tsx`, `ExportCustomizerModal.tsx`, and `MicroSaasHub.tsx`'s Quick QR modal with ONE unified studio sheet (`Dialog` `size="xl"` desktop 2-pane / `mobileSheet` stacked on mobile).
- **Left Pane — Controls (Accordion/Tabs):**
  1. **Style & Color:** Solid Ink / Gradient toggle (`Plus` lock chip on Gradient), hex color picker + curated swatches, background color / Transparent PNG toggle, AI Art direction presets (`Plus` lock chip).
  2. **Shapes & Eyes (`Pro` lock chip on non-square):** Reuses `QrShapeSelector` (22 body, 15 eye-frame, 18 eye-ball shapes).
- **Size Slider & Quiet Zone (Canonical E1/S4):** Logo size slider capped at `<= 20%` (automatically forces `errorCorrection: 'H'` whenever logo is active); quiet zone slider `min 4` modules for export (exporting `< 4` blocked with `422 qr_not_scannable`). Logo asset uploads flow through Workstream F media library (`logo.assetId`).
- **Locked-Option Preview UX (Exact Tier Gating from X):**
  - Locked controls remain **interactive and previewable** with a small `<Lock className="w-3 h-3" /> {Tier}` chip so users can try every style before upgrading!
  - Whenever `evaluateQrStyleEntitlements(style, actor).allowed === false`:
    - The live preview renders with a diagonal **`{Tier} preview`** watermark ribbon (e.g., `Pro preview`, `Plus preview`, `Ultra preview`) AND encodes `/preview-required` so screenshots cannot bypass entitlement.
    - Clicking any export button (`PNG`, `SVG`, `PDF`, `Print Sheet`) opens a **compact anchored popover** (`role="dialog"`, not a full-page takeover) listing the exact locked option(s), required tier + monthly price from `ENTITLEMENTS`, and actions: `[Upgrade to {Tier}]`, `[Reset locked options]`, and `[Not now]`.
- **Right Pane — Live Preview + Real Scannability + Live Decode Check:**
  - Calls `evaluateQrScannability()` dynamically on every style change (zero hardcoded `98/100`!). Computes worst-case contrast across both gradient stops against actual `bgColor` (white fallback for transparent preview).
  - Debounced (`300ms`) **`verifyQrCanvasDecodes()`** check runs `BarcodeDetector` / `jsqr` on the rendered matrix and displays live badge:
    - `✓ Verified scannable (14.8:1)` (`text-success`)
    - `⚠ Low contrast / decode risk — try darker ink or smaller logo` (`text-warning`)
    - `✕ Failed live decode test — export blocked until fixed` (`text-destructive`, blocks export unless user clicks `"Fix automatically"` which raises contrast & sets `EC=H`, `quietZone=4`).
  - Export bar: `[Save style]` + `[PNG 300 DPI]` + `[SVG]` + `[PDF]` + `[Print Sheet]` — all calling `POST /api/qr/export` backed by the exact same server renderer.

### 5. Competitor-String Sweep (S5)
- Clean `components/VCardInteractiveView.tsx`:
  - Line `231`, `1513`, `1515`, `1649`: rename `'linktree'` state tab to `'links'` (`useState<'actions' | 'links' | 'profile'>('actions')`).
  - Lines `40`, `1018`, `1133`, `1225`: replace `Linktree Style` comments with `Circular Bio Dock` / `DynamicQR Bio Footer` / `Circular Share Row`.
- Clean `components/landing/ComparisonSection.tsx`:
  - Replace competitor columns (`Bitly`, `Linktree / Popl`, `Mini Linktree`) with neutral category comparisons (`Standalone Shorteners`, `Bio-Link Tools`, `Static QR Generators`) or replace with DynamicQR capability comparison per Workstream B/S — zero named competitors anywhere in UI.
- Keep `BLOCKED_SHORTENER_HOSTS` in `lib/url/validateAndTrack.ts` strictly as a server-side security denylist (never displayed in UI copy; exempt ONLY that constant file in CI test).

---

## S.6 Verification & Test Plan

- **Unit Tests:**
  - `tests/qr-scannability.test.ts`: Verify dark-on-dark / Cyberpunk Neon / gradient worst-case contrast / oversized logo / `<4` quiet zone all produce accurate deterministic scores (never hardcoded `98`).
  - `tests/qr-entitlements.test.ts`: Table-driven check across `anonymous | free | pro | plus | ultra` verifying `watermarkLabel` (`Pro preview`, `Plus preview`, `Ultra preview`), `lockedKeys`, and `"Reset locked options"` sanitizer.
  - `tests/no-competitors.test.ts` (upgraded): Recursively scans **every** `.ts`/`.tsx` file in `app/` and `components/` (plus `lib/` excluding `lib/url/validateAndTrack.ts:BLOCKED_SHORTENER_HOSTS`) against `/\b(bitly|bit\.ly|tinyurl|linktree|linktr\.ee|uniqode|beaconstac|rebrandly|flowcode|hovercode|short\.io|qr-code-generator|qrcode-monkey|popl|framer\s+(engine|mode|style))\b/i` and `999999`.
- **Integration & IDOR Tests (`tests/links-crud-idor.test.ts`):**
  1. `PATCH /api/links/{id}` with stale `If-Match` version returns `412 stale_version` and preserves DB state.
  2. Changing back-half creates `LinkAlias` for previous code; both old code and new code resolve via `/[code]` with HTTP `307`; alias does NOT increment `links_total` quota; exceeding `aliases_per_link` returns `403`.
  3. Cross-tenant IDOR: User B calling `GET/PATCH/DELETE /api/links/{userA_linkId}`, `PUT /api/links/{userA_linkId}/qr-style`, `POST /api/links/bulk`, or `saveQrArtworkAction(userA_linkId, ...)` receives `403`/`404`.
  4. `POST /api/qr/export` with Free tier + `bodyShape: 'dots'` returns `403` (`requiredTier: 'pro'`); Free tier + `format: 'svg'` returns `403` (`requiredTier: 'plus'`).
  5. Server SVG + PNG parity test: `renderServerQrPngBuffer()` decodes via `jsqr` to the exact encoded short URL for every body/eye shape family.
- **Playwright E2E (`e2e/links-and-studio.spec.ts`):**
  - `320px`, `375px`, `440px`, `1280px` viewport matrix:
    - Links table desktop vs mobile card layout; click-to-copy pill; whole row navigation to `/links/[id]`; multi-select bulk archive.
    - `/links/[id]`: inline title edit, Africa/Lagos timestamp visible, dynamic routing simulator updates resolved destination live, mobile sticky Copy/Share bar present at `375×667`.
    - `EditLinkSheet`: change back-half -> verify alias chip -> verify 10s Undo toast restores previous state -> trigger concurrent edit `412` banner.
    - `QrStudioSheet`: select locked Pro shape on Free account -> verify `Pro preview` diagonal watermark -> click PNG export -> verify compact popover -> click `Reset locked options` -> verify watermark disappears and live decode badge shows `Verified scannable`.

---

## S.7 Commit Strategy

1. `feat(links): add LinkFolder, LinkActivity, QrBrandKit models and version/qrStyle/expiry columns`
2. `feat(links): add /api/links CRUD, bulk actions, optimistic If-Match concurrency & LinkAlias creation`
3. `feat(qr): unify QrStyle schema, entitlement gating, resvg server renderer & client decode verifier`
4. `feat(links-ui): rebuild LinkList (table + mobile cards + sparklines + virtualization) and remove reset arrow`
5. `feat(links-ui): complete /links/[id] details page, EditLinkSheet & unified QrStudioSheet`
6. `chore(brand): remove all remaining competitor strings and expand repo-wide CI test`

---

# Workstream M — Registry-Driven 5-Step Bulk Import Engine

## M.1 Current State & Audited Gaps

| File & Exact Line(s) | Current State | Audited Defect / Gap |
|---|---|---|
| `lib/import/registry.ts:1-105` | Only `validateBulkLinkRows()` and `exportBulkResultsCsv()`. | **No `registerImportKind()` registry**; supports only a flat 3-column link shape; missing all 5 resource kinds (`dynamic_link`, `short_link`, `wifi`, `vcard`, `business_profile`), `FieldDef` aliases, Zod schemas, `normalize()`, `naturalKey()`, `planCost()`, idempotent `commit()`, `revert()`, and `templateCsv()`. |
| `components/BulkImportWizard.tsx:1-339` | Single textarea calling naive `line.split(',')` (`lines 44-56`) and forcing AI `"Organize Campaigns"` (`line 247`). | Breaks on quoted commas, UTF-8 BOM, CRLF, Windows-1252, TSV, XLSX; no 5-step flow (`Source -> Map columns -> Review -> Options -> Import & Results`); context-blind (shows `url, label` even when launched from Guest Wi-Fi); not mounted in Guest Wi-Fi, vCards, Business Profiles, or Links -> Import tab. |
| `lib/ai/features/campaign-orchestrator.ts:74-136` | Synchronous loop creating `QrLink` rows one-by-one. | No `ImportJob` table, no background chunked execution (`100 rows/tx`), no `idempotencyKey`, no per-workspace concurrency=1 lock, no cancel/resume, no 24h guarded Undo, no Print ZIP export, no error report CSV, bypasses `validateDestinationUrl()`, hardcodes `ultra: 999999` (`line 89`). |
| `app/api/wifi/route.ts:116` | `` `WIFI:T:${authType};S:${ssid};P:${password};H:${isHidden};;` `` | **Unescaped Wi-Fi payload** (breaks whenever SSID/password contains `\`, `;`, `,`, `:`, or `"`); **Wi-Fi passwords stored/returned unmasked** with risk of leaking into logs, error CSVs, or AI prompts! |
| `prisma/schema.prisma` | No `ImportJob`, `ImportJobRow`, or `ImportMappingPreset` models. | Zero persistence for resumable jobs, error CSV generation, saved per-workspace column mappings, or 24h revert tracking. |

---

## M.2 Database & Prisma Schema Changes

Add to `prisma/schema.prisma`:

```prisma
model ImportJob {
  id                  String    @id @default(cuid())
  userId              String
  user                User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  workspaceId         String    // defaults to userId in single-tenant mode, workspace.id in AG
  kind                String    // 'dynamic_link' | 'short_link' | 'wifi' | 'vcard' | 'business_profile'
  mode                String    @default("create") // 'create' | 'update' | 'upsert'
  status              String    @default("pending") // 'pending' | 'running' | 'completed' | 'failed' | 'cancelled' | 'reverted'
  idempotencyKey      String    @unique
  sourceFileName      String?
  options             Json      // { folderId, tags, slugStrategy, customDomainId, utmTemplate, publishMode, routingTemplateId }
  totalRows           Int       @default(0)
  processedRows       Int       @default(0)
  createdCount        Int       @default(0)
  updatedCount        Int       @default(0)
  skippedCount        Int       @default(0)
  failedCount         Int       @default(0)
  cursorRow           Int       @default(0) // last committed rowNumber for resumable chunked worker
  errorSummary        String?
  revertAvailableUntil DateTime? // completedAt + 24h
  revertedAt          DateTime?
  startedAt           DateTime?
  completedAt         DateTime?
  createdAt           DateTime  @default(now())
  updatedAt           DateTime  @updatedAt

  rows                ImportJobRow[]

  @@index([workspaceId, status])
  @@index([userId, createdAt])
}

model ImportJobRow {
  id            String    @id @default(cuid())
  jobId         String
  job           ImportJob @relation(fields: [jobId], references: [id], onDelete: Cascade)
  rowNumber     Int
  naturalKey    String?
  action        String    // 'create' | 'update' | 'skip' | 'error'
  status        String    @default("pending") // 'pending' | 'committed' | 'failed' | 'reverted'
  targetId      String?   // created/updated QrLink.id or MicroSaasItem.id
  targetTable   String?   // 'QrLink' | 'MicroSaasItem'
  beforeSnapshot Json?    // redacted prior state for 'update' Undo (secrets masked/encrypted)
  normalizedData Json     // sanitized row payload (Wi-Fi password encrypted at rest via AES-256-GCM; NEVER plaintext in logs/exports)
  errors        String[]  @default([])
  warnings      String[]  @default([])
  createdAt     DateTime  @default(now())

  @@unique([jobId, rowNumber])
  @@index([jobId, status])
}

model ImportMappingPreset {
  id          String   @id @default(cuid())
  workspaceId String
  kind        String
  headerHash  String   // sha256 of sorted normalized CSV headers
  mapping     Json     // Record<sourceColumn, fieldKey>
  updatedAt   DateTime @updatedAt

  @@unique([workspaceId, kind, headerHash])
  @@index([workspaceId, kind])
}
```

- **Concurrency=1 Enforcement:** Enforce at both application and DB level via partial unique index in raw SQL migration:
  ```sql
  CREATE UNIQUE INDEX "ImportJob_workspace_active_lock"
  ON "ImportJob" ("workspaceId")
  WHERE "status" IN ('pending', 'running');
  ```
  Guarantees at most 1 active import job per workspace even under simultaneous multi-tab clicks or retries.

---

## M.3 Shared Types, Services & Validation Schemas

### 1. Registry Contract (`lib/import/registry.ts`)
```ts
export type ImportKindId =
  | 'dynamic_link'
  | 'short_link'
  | 'wifi'
  | 'vcard'
  | 'business_profile';

export interface FieldDef {
  key: string;
  label: string;
  required: boolean;
  aliases: readonly string[]; // case-insensitive auto-mapping synonyms
  secret?: boolean;           // true for wifi.password — NEVER logged, exported in CSV, or sent to AI
  example: string;
  description: string;
}

export interface ImportOptions {
  mode: 'create' | 'update' | 'upsert';
  publishMode: 'draft' | 'published';
  folderId?: string | null;
  tags?: string[];
  slugStrategy: 'auto_base62' | 'from_column' | 'from_label';
  customDomainId?: string | null;
  utmTemplate?: {
    source?: string;   // supports {{label}}, {{index}}, {{folder}}
    medium?: string;
    campaign?: string;
    term?: string;
    content?: string;
    conflictPolicy: 'keep_existing' | 'overwrite';
  } | null;
  routingTemplateId?: string | null;
}

export interface ImportKindHandler<TRow = Record<string, unknown>> {
  id: ImportKindId;
  label: string;
  pluralLabel: string;
  entitlementQuotaKey: EntitlementKey;
  fields: readonly FieldDef[];
  rowSchema: z.ZodType<TRow>;
  normalize: (raw: Record<string, string>, ctx: { rowNumber: number; options: ImportOptions }) => {
    ok: boolean;
    data?: TRow;
    errors: string[];
    warnings: string[];
  };
  naturalKey: (row: TRow) => string; // e.g., slugFold for links/short_links, normalized ssid+location for wifi, email/slug for vcard, slug/businessName for business_profile
  planCost: (rows: TRow[], ctx: { mode: ImportOptions['mode']; publishMode: ImportOptions['publishMode'] }) => {
    quotaNeeded: number;
    featuresRequired: EntitlementKey[];
  };
  commit: (
    tx: Prisma.TransactionClient,
    chunk: Array<{ rowNumber: number; data: TRow; action: 'create' | 'update'; existingId?: string }>,
    ctx: { userId: string; workspaceId: string; options: ImportOptions; actor: EntitlementActor }
  ) => Promise<Array<{ rowNumber: number; targetId: string; targetTable: 'QrLink' | 'MicroSaasItem'; beforeSnapshot?: unknown; status: 'committed' | 'failed'; error?: string }>>;
  revert: (
    tx: Prisma.TransactionClient,
    rows: Array<{ targetId: string; targetTable: 'QrLink' | 'MicroSaasItem'; action: string; beforeSnapshot?: unknown }>,
    ctx: { userId: string; workspaceId: string }
  ) => Promise<{ revertedCount: number; skippedDueToScans: number }>;
  templateCsv: () => string;
}

export function registerImportKind<T>(handler: ImportKindHandler<T>): void;
export function getImportKind(id: ImportKindId): ImportKindHandler;
export function listImportKinds(): ImportKindHandler[];
```

### 2. All 5 Registered Import Kinds (`lib/import/kinds/*.ts`)

| Kind (`id`) | Target Model | Fields & Aliases | `naturalKey` | Key Normalization & Security Rules |
|---|---|---|---|---|
| **`dynamic_link`** (`lib/import/kinds/dynamicLink.ts`) | `QrLink` | `destinationUrl` (`url`, `destination`, `target`, `link`, `href` — **required**), `label` (`title`, `name`, `campaign_item`), `backHalf` (`slug`, `short_code`, `code`, `vanity`), `tags` (`tag`, `labels`), `utmSource`, `utmMedium`, `utmCampaign`, `utmTerm`, `utmContent`, `activatesAt`, `expiresAt` | `slugFold` if `backHalf` set, else `normalizedUrl` | Validates via `validateDestinationUrl()`; expands `{{label}}`/`{{index}}` in `utmTemplate` via `renderUtmTemplate()`; validates `backHalf` via `validateCustomBackHalf()` or allocates CSPRNG Base62; persists structural `tracking` JSON and `slugFold`. |
| **`short_link`** (`lib/import/kinds/shortLink.ts`) | `MicroSaasItem` (`type='shortener'`) | `destinationUrl` (**required**), `title` (`label`, `name`), `slug` (`back_half`, `code`), `iosUrl` (`ios`, `app_store`), `androidUrl` (`android`, `play_store`), `ogTitle`, `ogDescription`, `maxClicks`, `expiresAt`, `utmSource/Medium/Campaign/Term/Content` | `slugFold` | Validates `destinationUrl`, `iosUrl`, `androidUrl` via `validateDestinationUrl()`; checks cross-table `slugFold` uniqueness; persists `tracking` JSON + `rootAllowed = true`. |
| **`wifi`** (`lib/import/kinds/wifi.ts`) | `MicroSaasItem` (`type='wifi'`) | `ssid` (`network`, `network_name`, `wifi_name` — **required**), `password` (`pass`, `passphrase`, `key`, `psk` — **`secret: true`**), `authType` (`security`, `encryption` — `WPA\|WPA2\|WPA3\|WEP\|nopass`, default `WPA`), `isHidden` (`hidden` — bool), `location` (`room`, `branch`, `table`, `zone`), `welcomeMessage` (`message`, `greeting`), `slug` | `normalizeSlug(ssid + '-' + location)` | Uses strict **`escapeWifiPayload()`** (escapes `\`, `;`, `,`, `:`, `"` with leading `\`) to build `WIFI:T:{auth};S:{escapedSsid};P:{escapedPass};H:{true|false};;`. **Secret masking:** `password` is encrypted before storing in `ImportJobRow.normalizedData`, replaced with `"••••••••"` in all Review UI/API responses/error CSVs, NEVER written to audit logs, and NEVER sent to AI `"Suggest organisation"`. |
| **`vcard`** (`lib/import/kinds/vcard.ts`) | `MicroSaasItem` (`type='vcard'`) | `firstName` (`first_name`, `given_name`), `lastName` (`last_name`, `surname`), `fullName` (`name`, `full_name` — required if first+last empty), `title` (`role`, `job_title`), `company` (`org`, `organization`), `email`, `phone` (`mobile`, `tel`), `whatsapp`, `website` (`url`), `address`, `slug` | `email.toLowerCase()` or `slugFold` | Sanitizes every field with `escapeVCardValue()` (CR/LF stripping from `lib/vcard.ts`); validates email/URL; builds normalized vCard spec. |
| **`business_profile`** (`lib/import/kinds/businessProfile.ts`) | `MicroSaasItem` (`type='menu'`) | `businessName` (`name`, `title`, `store_name` — **required**), `category` (`mode`, `type` — `restaurant\|retail\|salon\|services\|portfolio`), `tagline` (`description`, `bio`), `phone`, `whatsapp`, `email`, `website`, `address`, `currency` (`NGN\|USD\|GBP\|EUR`), `slug` | `slugFold` or `normalizeSlug(businessName)` | Maps `category` to valid `CatalogMode`, initializes sections via `lib/catalog/presets.ts`, validates `website` via `validateDestinationUrl()`. |

### 3. RFC 4180 CSV/TSV/XLSX Parser (`lib/import/parser.ts`)
- **Zero-bug file & paste ingestion:**
  - Enforces hard size/row limits: **2 MB max upload**, tier-based row cap from `ENTITLEMENTS[tier].bulk_import_rows_per_job` (`Free: 25`, `Pro: 100`, `Plus: 1000`, `Ultra: 5000`, absolute ceiling `5000`).
  - **Encoding detection:** Strips UTF-8 BOM (`\uFEFF`), attempts strict `new TextDecoder('utf-8', { fatal: true })`; on decode failure automatically falls back to `new TextDecoder('windows-1252')` with warning banner `"Detected Windows-1252 encoding and converted to UTF-8."`.
  - **RFC 4180 state-machine parser** (`parseDelimitedText(text, delimiter?)`): Auto-detects comma vs tab (`\t`) vs semicolon (`;`); accurately handles embedded commas inside `"quoted, fields"`, escaped quotes `""`, embedded newlines inside quoted cells, and CRLF (`\r\n`) / LF (`\n`).
  - **XLSX support:** Lightweight parser using `read-excel-file` or `xlsx` (dynamic client-side import on `.xlsx` upload only, parsing Sheet 1 into `{ headers: string[], rows: string[][] }`, rejecting macro-enabled `.xlsm` files and zip bombs >10MB uncompressed).
- **Wi-Fi Escaping & Secret Masking (`lib/import/wifiSecurity.ts`):**
  - `escapeWifiField(val: string): string` -> escapes `\`, `;`, `,`, `:`, `"` in exact order (`\` first!).
  - `buildWifiQrPayload({ authType, ssid, password, isHidden }): string` -> standard ZXing/iOS/Android `WIFI:T:...;S:...;P:...;H:...;;`.
  - `maskSecretValue(val?: string): string` -> returns `val ? '••••••••' : ''`.
  - `stripSecretFields(kind, row)` -> removes all `FieldDef.secret === true` keys before any logging, CSV error export, or AI call.
- **CSV Injection Guard (`lib/url/validateAndTrack.ts:201`):** Every cell written to error reports, results CSVs, or template downloads passes through `escapeCsvCell()` prefixing `'` on leading `=`, `+`, `-`, `@`, `\t`, `\r`.

### 4. Optional Step-3 `"Suggest organisation"` Service (`lib/import/suggestOrganization.ts`)
- Replaces the mandatory `"Organize Campaigns"` flow with an **optional** Step-3 action.
- **Pre-call transparency:** Shows estimated AI credit cost in cents (e.g., `"~2¢ of your $1.50 monthly AI credits"`) before user clicks confirm.
- **Secret-safe input:** Automatically strips all `FieldDef.secret` fields (e.g., Wi-Fi passwords) before constructing the prompt payload!
- **Schema-validated diff output:** Returns `{ summary: string; proposedFolder?: string; rowDiffs: Array<{ rowNumber: number; proposedLabel?: string; proposedTags?: string[]; proposedBackHalf?: string; reason: string }> }` validated by strict Zod schema. Users review and selectively accept/reject diffs before proceeding.
- **Deterministic non-AI fallback:** If AI credits are exhausted, provider times out, or user chooses `"Quick rules (free)"`, runs a zero-cost deterministic organizer grouping by destination hostname/path segments (or Wi-Fi `location` / vCard `company`) to propose tags and folder names.

---

## M.4 API Routes & Resumable Chunked Worker

| Route | Method | Auth / RBAC / Entitlement / Guards | Behavior |
|---|---|---|---|
| `app/api/imports/dry-run/route.ts` | `POST` | Auth + `can(actor, 'links:write')` + `checkEntitlement(actor, 'bulk_import_rows_per_job', rows.length)` | Accepts `{ kind, mapping, rows, options, headerHash }`. Runs kind handler `normalize()` + `naturalKey()` + DB lookup for existing natural keys (computing `before/after` diff for `update`/`upsert` mode!) + cross-table `slugFold` collision checks + quota preflight (`planCost()`). Optionally saves `ImportMappingPreset` for `(workspaceId, kind, headerHash)`. Masks all `secret: true` fields in the response. |
| `app/api/imports/suggest-org/route.ts` | `POST` | Auth + `can(actor, 'links:write')` + AI credit check | Strips secrets, estimates credit cost (`?estimateOnly=true`), runs schema-validated AI diff or deterministic fallback. |
| `app/api/imports/jobs/route.ts` | `POST` | Auth + `can(actor, 'links:write')` + `Idempotency-Key` header + concurrency=1 check | Validates `idempotencyKey` (returns existing job if duplicate retry!). Checks partial unique index / active job lock (`409 import_in_progress` if workspace already has a running job). Inserts `ImportJob` + `ImportJobRow[]` (encrypting any `secret: true` field values with AES-256-GCM using `IMPORT_SECRET_KEY` / derived app secret). Triggers first chunk (`POST /api/imports/jobs/{id}/step`) and returns `202 Accepted` with `{ jobId, status: 'running' }`. |
| `app/api/imports/jobs/[id]/route.ts` | `GET` | Auth + `can(actor, 'links:read', job)` (IDOR-checked by `workspaceId`/`userId`) | Returns live progress (`status`, `totalRows`, `processedRows`, `createdCount`, `updatedCount`, `skippedCount`, `failedCount`, `revertAvailableUntil`, `canRevert`). |
| `app/api/imports/jobs/[id]/step/route.ts` | `POST` | Auth (or internal signed worker token) + IDOR check | Resumable serverless-safe chunk worker: processes next **100 rows** (`rowNumber > job.cursorRow`) inside a single `prisma.$transaction` (15s timeout), updates `cursorRow` and counters, records audit log entry on completion, sets `revertAvailableUntil = now + 24h`, and returns `{ done, processedRows, totalRows }`. Safe to re-run after serverless timeout because each chunk is keyed by `(jobId, rowNumber)` and skips already-committed rows. |
| `app/api/imports/jobs/[id]/cancel/route.ts` | `POST` | Auth + `can(actor, 'links:write', job)` | Marks job `status = 'cancelled'`; worker halts before next chunk; already-committed rows remain revertible via Undo. |
| `app/api/imports/jobs/[id]/revert/route.ts` | `POST` | Auth + `can(actor, 'links:delete', job)` | **24h Guarded Undo:** Verifies `now <= job.revertAvailableUntil` and `job.status !== 'reverted'`. For each committed row in 100-row chunks: if `action === 'create'` and item has `0` scans (or user passed `forceWithScans: true` after explicit confirmation), deletes created row; if `action === 'update'`, restores `beforeSnapshot`. Marks `job.status = 'reverted'`, invalidates short-code cache, writes `AuditLog`. |
| `app/api/imports/jobs/[id]/errors.csv/route.ts` | `GET` | Auth + IDOR check | Streams UTF-8 BOM CSV of failed/skipped rows with `Row`, `Natural Key`, `Errors`, `Warnings` — **every cell passed through `escapeCsvCell()`** and **all `secret: true` fields completely omitted**. |
| `app/api/imports/jobs/[id]/print-zip/route.ts` | `GET` | Auth + IDOR check + `checkEntitlement(actor, 'qr_export_png_300dpi')` (`svg` requires `qr_export_svg_pdf`) | Generates a ZIP archive (`jszip` or zero-dep store/deflate ZIP writer) of 300 DPI PNGs and/or SVGs (using unified `lib/qr/serverRenderer.ts`) for all committed rows in the job (`?format=png\|svg\|both`, capped at 250 files per ZIP chunk with `?part=1` pagination for 1000–5000 row Ultra jobs). Never embeds secret Wi-Fi passwords in filenames. |
| `app/api/imports/template/[kind]/route.ts` | `GET` | Public | Downloads injection-safe sample CSV from `getImportKind(kind).templateCsv()`. |

---

## M.5 UI Components, Responsive Mobile-First Spec & Accessibility

### Single Context-Aware `<BulkImportWizard kind context />` (`components/import/BulkImportWizard.tsx`)
- **Mount Points:**
  1. **Links -> Import tab** (`WorkspaceShell.tsx` Links section): defaults `kind="dynamic_link"`, shows kind switcher (`Dynamic QR Links`, `Short Links`, `Guest Wi-Fi`, `Digital vCards`, `Business Profiles`).
  2. **Guest Wi-Fi tool dialog / header** (`MicroSaasHub.tsx` Wi-Fi tab): mounts `<BulkImportWizard kind="wifi" context={{ lockedKind: true }} />` with Wi-Fi template CSV and SSID/Password/Security columns!
  3. **Digital vCards tool dialog / header** (`MicroSaasHub.tsx` vCard tab): mounts `<BulkImportWizard kind="vcard" context={{ lockedKind: true }} />`.
  4. **Business Profiles tool header** (`MicroSaasHub.tsx` Menu tab): mounts `<BulkImportWizard kind="business_profile" context={{ lockedKind: true }} />`.
  5. **Shortener tool header** (`MicroSaasHub.tsx` Shortener tab): mounts `<BulkImportWizard kind="short_link" context={{ lockedKind: true }} />`.
- **Container:** Rendered inside unified `Dialog` (`size="xl"`, `mobileSheet`, fixed scrim `bg-overlay/[0.72] backdrop-blur-sm` — completely eliminating the old washed-out `backdrop-blur-xs` overlay bug!).
- **5-Step Progress Stepper (`role="list"`, `aria-current="step"`):**
  - Compact horizontal stepper on desktop (`1. Source`, `2. Map columns`, `3. Review`, `4. Options`, `5. Import & Results`); compact `"Step X of 5 — {Title}"` progress bar on `<640px` (`320px/375px/440px`).
- **Step 1 — Source:**
  - Drag-and-drop file zone (`.csv`, `.tsv`, `.xlsx`, max `2 MB`) + `"Paste CSV / lines"` toggle tab + `"Download {kind} template (.csv)"` button + 1-click realistic sample batch specific to `kind` (never shows URLs when `kind === 'wifi'`!).
  - Displays detected encoding, delimiter, and row count immediately; blocks >tier row cap with inline upgrade link or `"Import first {cap} rows"` option.
- **Step 2 — Map Columns:**
  - Auto-maps incoming headers to `handler.fields` via `FieldDef.aliases` (and restores saved `ImportMappingPreset` if workspace imported a similar sheet before).
  - Shows sample values from row 1–2 next to each dropdown (`min-h-[44px]` `<select>`). For `secret: true` fields (`password`), displays masked preview `"•••••••• (12 chars)"` with an explicit `"Reveal once"` eye button.
  - Highlights missing required fields before allowing Next.
- **Step 3 — Review (Dry-Run Table / Mobile Cards):**
  - Summary strip: `Valid (N)`, `Warnings (N)`, `Errors (N)`, `Updates (N)` + **Quota preflight badge** (`"Uses 18 of 50 Pro link slots"` or `"Exceeds Free limit — Save as drafts or Upgrade"`).
  - Virtualized table on desktop (`hooks/useVirtualList.ts`) / stacked editable cards on mobile (`320px–440px`) with status chips (`Ready`, `Update`, `Warning`, `Error`).
  - **Inline cell editing:** Click any errored cell (e.g., bad URL or taken back-half) to fix inline and re-validate row live without re-uploading!
  - **Optional `"Suggest organisation"` button** (renamed from `"Organize Campaigns"`): shows AI credit preview (`"~2¢ · or Free heuristic"`), opens inline diff review (`[Accept all]`, `[Accept selected]`, `[Dismiss]`) — never blocks proceeding directly to Step 4.
- **Step 4 — Options:**
  - Primary choices: Publish mode (`Publish immediately` vs `Save as drafts`), Import mode (`Create new only`, `Update existing matches`, `Upsert — create & update`). When `update` or `upsert` matches existing rows, displays a compact **Before / After diff preview** for matched rows.
  - Collapsed **`Advanced options`** accordion (`grid-template-rows` via `lib/motion.ts` `expand`/`collapse`):
    - Target Folder / Campaign & Tags (for link kinds)
    - Slug strategy (`Auto 5-char Base62`, `Use mapped column`, `Derive from label`)
    - Active verified Branded Custom Domain selector (gated via `useEntitlement('custom_domains')`)
    - UTM Template builder with variable chips `{{label}}`, `{{index}}`, `{{folder}}` + conflict policy (reuses `TrackingDialog` styling)
    - Routing template selector (attach an existing link's routing rules to imported links, Pro+)
- **Step 5 — Import & Results:**
  - Generates `crypto.randomUUID()` `idempotencyKey` once on click of `"Start import"`.
  - Live progress bar (`role="progressbar"`, `aria-valuenow`, `aria-valuemax`) advancing smoothly in 100-row chunks (`"Committed 300 of 450 rows…"`), with `[Cancel import]` button.
  - Completion card: Created / Updated / Skipped / Failed counts (`tabular-nums`, animated with `countUp()`), plus action buttons (`min-h-[44px]`):
    - `[Download Print ZIP (300 DPI PNG)]` (+ SVG toggle for Plus+)
    - `[Download Error Report (.csv)]` (shown when `failedCount > 0`)
    - `[Undo import (24h window)]` (inline confirm — warns if any imported link already received scans)
    - `[View imported {pluralLabel}]`

---

## M.6 Verification & Test Plan

- **Unit Tests (`tests/bulk-import.test.ts` — expand heavily):**
  1. **RFC 4180 Parser:** Quoted commas (`"Cafe, Lagos"`), escaped quotes (`"Chef ""A"" Menu"`), CRLF & LF, UTF-8 BOM stripping, Windows-1252 fallback (`£`, `é`, `—`), TSV auto-detection, empty trailing lines.
  2. **All 5 Registry Kinds:** Every `ImportKindHandler` (`dynamic_link`, `short_link`, `wifi`, `vcard`, `business_profile`) passes `templateCsv()` -> `parseDelimitedText()` -> `normalize()` -> `naturalKey()` -> `planCost()` round-trip with 0 errors.
  3. **Wi-Fi Escaping & Secret Masking:** SSID `My;Cafe:Guest,1\2` and password `P@ss;w,rd:"\` escape to exact RFC/ZXing format `WIFI:T:WPA;S:My\;Cafe\:Guest\,1\\2;P:P@ss\;w\,rd\:\"\\;H:false;;`; `stripSecretFields('wifi', row)` removes `password` 100% of the time; `errors.csv` never contains any Wi-Fi password string.
  4. **UTM Template Expansion:** `utm_campaign: "flyer_{{label}}_{{index}}"` expands & normalizes cleanly per row without mutating destination query/hash.
  5. **CSV Injection:** Leading `=`, `+`, `-`, `@`, `\t`, `\r` cells in `errors.csv` and `templateCsv()` are prefixed with `'`.
- **Integration & Security Tests (`tests/bulk-import-jobs.test.ts`):**
  1. **Idempotency:** Sending `POST /api/imports/jobs` twice with identical `Idempotency-Key` returns the exact same `jobId` and never double-creates rows.
  2. **Per-Workspace Concurrency=1:** Second concurrent job for same workspace returns `409 import_in_progress`; another workspace can import simultaneously.
  3. **Resumable Chunked Worker:** 250-row import commits in 3 chunks (`100 + 100 + 50`); simulating crash after chunk 1 and re-calling `/step` resumes at row 101 with 0 duplicates.
  4. **Upsert Before/After Diff & 24h Guarded Undo:** Updating existing link captures `beforeSnapshot`; calling `/revert` within 24h restores prior destination and deletes newly created 0-scan rows; calling `/revert` after 24h returns `410 revert_window_expired`.
  5. **IDOR Protection:** User B cannot read status, step, cancel, revert, download `errors.csv`, or download `print-zip` for User A's `ImportJob` (`403`/`404`).
- **Playwright E2E (`e2e/bulk-import.spec.ts`):**
  - Open Bulk Import from Guest Wi-Fi tab at `375×667` and `1280×800`: verify Wi-Fi context (NOT URL importer), upload CSV with quoted commas and special-char password, verify masked password in Step 2 & Step 3, fix 1 invalid row inline, run import, verify Print ZIP download and Undo button, and verify zero washed-out grey backdrop or horizontal overflow at `320px`.
  - Open Bulk Import from Links tab -> paste 5 URLs -> click optional `"Suggest organisation"` -> verify credit estimate + accept diff -> complete 5-step flow -> verify created links appear in rebuilt `LinkList`.

---

## M.7 Commit Strategy

1. `feat(import): add ImportJob, ImportJobRow, ImportMappingPreset models & active-lock partial index`
2. `feat(import): implement RFC 4180 CSV/TSV/XLSX parser, Wi-Fi escaping/masking & registerImportKind() for all 5 kinds`
3. `feat(import): add dry-run, suggest-org, idempotent chunked worker, 24h Undo, error CSV & Print ZIP routes`
4. `feat(import-ui): build 5-step BulkImportWizard and mount in Links, Guest Wi-Fi, vCards, Shortener & Business Profiles`
5. `test(import): add parser, 5-kind registry, Wi-Fi masking, concurrency, Undo & Playwright viewport tests`

---

## Cross-Workstream Acceptance Checklist (R, P, S, M)

- [ ] **Zero `/id/` or `/s/` UI/export string concatenation** remains outside legacy resolvers (verified by CI test `tests/no-legacy-url-concat.test.ts`).
- [ ] **Zero competitor brand names** (`Bitly`, `Linktree`, `Popl`, `TinyURL`, `Framer Engine`, etc.) or `999999` magic numbers remain in any product UI surface (verified by expanded `tests/no-competitors.test.ts`).
- [ ] **All legacy public URLs** (`/id/`, `/s/`, `/r/`, `/q/`, `/m/`, `/c/`, `/bio/`) resolve permanently in a single hop with zero broken printed QR codes.
- [ ] **Single `ENTITLEMENTS` (`checkEntitlement` / `useEntitlement`) + `can()` RBAC** enforced on every server route/action across R, P, S, and M.
- [ ] **Existing semantic tokens only** (`bg-background`, `bg-surface-1/2/3`, `border-border`, `text-foreground`, `text-muted-foreground`, `bg-brand`, `bg-overlay/[0.72]`), unified `Dialog`/`Sheet`, and `lib/motion.ts` with `prefers-reduced-motion` support across `320px`, `375px`, `440px`, and `1280px` viewports (`>=44px` touch targets, zero horizontal overflow).


---

## Deep Brief Line-by-Line Spec Lock (Pass 2 — `R, P, S, M`)

> Locked against `brief_extracted.txt` lines `552–616`, `781–849`, & `970–1052`. These exact specs supersede any looser wording earlier in this file.

- **R (Short-Link URL Format, `L970–992`):**
  - `STATIC_RESERVED_SLUGS` explicitly includes: `app, api, login, signup, pricing, admin, bio, c, m, p, r, s, q, wrapped, _next, static, assets, favicon.ico, robots.txt, sitemap.xml, .well-known, health, status, docs, terms, privacy`.
  - Custom domain root `/` rewrites to **`/p/${page.slug}`** when a verified `DomainRecord` has a `Page` with `isDomainRoot = true`, falling back to `/bio/${hostname}` for legacy bio pages.
  - `tests/no-legacy-url-concat.test.ts` bans `/id/`, `/s/`, **`/q/`**, and **`/r/`** string concatenation outside allowlisted legacy resolvers. Replace hardcoded `dqr.li` doc examples with `{short-domain}` / `formatShortUrl()`.
  - Add explicit tests: static route precedence over root dynamic route; QR payload encodes canonical `formatShortUrl()`; `formatShortUrl()` works with and without `SHORT_DOMAIN`.
- **P (Tracking Dialog, `L781–849`):**
  - Trigger button anatomy: `h-10` visual (`44px` hit box), `24px` rounded square with `Plus` -> `Check` swap when params set, `6px` accent dot, `"Tracking · N"`, preceding `13px` muted `"Link options"` label on desktop.
  - Dialog copy & 1/2/3 section order: Header `"Add tracking to your link"` / `"Add UTM parameters so you can see where clicks come from."`; **1 `Campaign parameters`** (`Source`, `Medium`, `Campaign name`, `Term (optional)` 2×2 grid + `Content (optional)` row w/ exact Brief helper text/placeholders); **2 `Destination URL`** (read-only when already set); **3 `Final link preview`** preceded by `state.warning` left-border conflict notice (`"This link already has tracking: utm_source."`, radio labels **`"Keep existing values"`** / **`"Replace with mine"`**), `"Show full link"` expander. `max-h-[min(760px,100dvh-48px)]`, `p-8`, `20px` gap, `48px` inputs.
  - Default chips (`32px` visual / `44px` hit): Source `['google', 'newsletter', 'instagram', 'qr']`; Medium `['cpc', 'email', 'social', 'print']`.
  - Zod regex `/^[a-zA-Z0-9_.+~-]*$/` (max `100` chars) on all 5 params, `aria-describedby`/`aria-invalid` + error icon. Footer: anon `"Your tracking is saved with your link. Sign up to see the results."`; signed in `"Tracking applies to all future clicks."`; create CTA `"Create with tracking"`; Enter submits only when valid.
  - Mobile sheet: sticky `56px` header, horizontal-scroll faded chip strip, `inputmode="url"` destination, `enterkeyhint="next"|"done"`, drag-to-dismiss on handle/header, `autocomplete="off" autocapitalize="none" spellcheck="false"`, inline `"Discard tracking changes?"` confirm.
  - `applyTracking` table tests add: unicode, `+` vs `%20`, trailing `?`, >100-char value, CR/LF/`javascript:`/`data:`/header injection, duplicate keys, empty values ignored.
- **S (Links, Details, Edit & QR Studio, `L993–1052`):**
  - Canonical `QrLink` column names: **`tracking`** and **`qrStyle`** (matching `01` & `07`). Simulator import uses **`components/routing/RoutingSimulator.tsx`** (matching `01`). Analytics deep link `/analytics?link={id}` supported as alias in `06`.
  - List: header `"Fast redirects with UTM tagging and device routing."`, filters incl. `kind: short link | QR | page`, sort incl. `last scanned`, status `Active | Paused | Expiring | Flagged`, signal chips w/ tooltips (`UTM`, `OS routing`, `schedule`, `geo`), `56×20` sparkline, overflow menu (`Open, Edit, Analytics, Duplicate, Print sheet, Pause, Archive, Delete`), bulk `Export CSV` (reusing M), delete confirm `"Printed QR codes for this link will stop working"`, illustration-free empty panel + `"Create a link"`.
  - `/links/[id]`: favicon/monogram tile + `…` menu, `"Created"` in user tz + `"Last edited by"`, Pages card empty `"Not on any pages yet"` + `"Create a page"` (opens U w/ link preselected), locked routing rule chip/popover, `'flagged'` activity action.
  - `EditLinkSheet`: adds `notes String?` + inline dirty-state discard confirm (`"Discard unsaved changes?"`).
  - Tests: assert `formatShortUrl()` usage, bulk actions respect entitlements, undo reverts exact last edit, locked-option popover Playwright checks at `375×667` & `1280×800`.
- **M (Bulk Import, `L552–616`):**
  - Pass `defaultFolderId`/`defaultTags` when launched from a filtered folder/campaign.
  - Auto-detect headerless 2-col `url, label` paste; Step 2 shows **3** sample rows w/ auto-map confidence badge.
  - Step 3: all 5 status chips (`ok, warning, error, duplicate, over-quota`), summary count bar, `"Errors only"` filter, per-row `"Skip row"`, `"Fix all trailing whitespace"`, exact draft-fallback message (`"N will import as drafts: your plan publishes M; upgrade to publish"`).
  - Step 4: inline `"Create new folder/campaign"`, `slugStrategy: 'from_label' | 'random_base62' | 'prefix_counter'` + collision policy (`append_suffix | skip | error`).
  - Step 5: `"Continue in background"`, error CSV (`Row, Original Row (secrets stripped), Error, Fix Hint`), Print ZIP with sanitized `{label}` filenames + **`manifest.csv`** (PNG on Free, SVG/PDF on Plus+), CSV formula-injection prefix `'` (`=`, `+`, `-`, `@`, `\t`, `\r`), and **`"Create mailing list from these"`** button.
  - Validation: bare-domain `https://` auto-prefix warning, IDN/punycode homograph warning, URL canonical dedupe, Wi-Fi `Buffer.byteLength(ssid,'utf8') <= 32` + WPA/2/3 password `8..63`, vCard E.164 phone; `10 jobs/hr` rate limit + daily row cap + DB unique retry loop on slug collision.
  - AI `"Suggest organisation"`: max `100` rows/batch; charge credits strictly on valid non-fallback response.
  - Mobile/a11y: unsaved confirm on ESC/backdrop, `aria-live="polite"` progress, keyboard-accessible `"Browse"` button + error state, `visualViewport` keyboard-aware inputs.
  - Tests: embedded newlines, ragged rows, empty lines, alias map, hostile URLs, collision retry, `naturalKey` dedupe, zero-write dry run, **1,000-row** chunked job, over-quota draft fallback, dual-entry (`Guest Wi-Fi` & `Links Import`) parity, CSV formula-injection neutralization, `<30s` 4-social-link print ZIP acceptance.
