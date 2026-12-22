# Production Implementation Plan: Analytics Hub, Wrapped, Unified Pages, Page Studio v2 & Looks

**Document ID:** `06-analytics-wrapped-pages-looks.md`  
**Workstreams Covered:** **T** (Analytics Hub & Retained Per-Item Modal), **J** (Wrapped Story Experience), **U & Appendix A** (Unified Pages, 3-Step Create Flow & All 50 Templates), **V** (Page Studio v2), **AD & Appendix D** (Looks & Capability Parity Contract)  
**Target Stack:** Next.js `14.2.5` App Router, React `18.2`, TypeScript `5`, Tailwind CSS `3.4.1`, Prisma `5.x` on Neon PostgreSQL, Zod `3.23`, Zustand `5.1` + Immer `11`, Vercel AI SDK `7`, `animejs@5.1` via `lib/motion.ts`.  
**Authoritative Cross-Workstream Contracts Already Verified in Repo:**
- **Design Tokens & Primitives (N):** `app/globals.css` (`--background`, `--foreground`, `--surface-1`/`--surface-2`/`--surface-3`, `--brand`/`--brand-foreground`, `--overlay`, `--success`, `--warning`, `--destructive`, `--border`, `--ring`, `--motion-fast`/`--motion-base`/`--motion-slow`, `--ease-standard`), `components/ui/dialog.tsx` (`<Dialog mobileSheet>`), `components/ui/button.tsx`, `components/ui/badge.tsx`, `components/ui/card.tsx`, `components/ui/tabs.tsx`, `components/ui/table.tsx`, `components/ui/eyebrow.tsx`.
- **Entitlements (X):** `lib/entitlements.ts` (`ENTITLEMENTS`, `checkEntitlement(actor, key, usage, { mode })`, `null` = Unlimited, zero `999999`).
- **RBAC (AG):** `lib/rbac/can.ts` (`can(actor, permission, resource)` strictly separated from plan entitlements).
- **Motion (AB):** `lib/motion.ts` (`enter`, `exit`, `countUp`, `staggerIn`, `drawPath`, `collapse`, `expand`, `prefersReducedMotion`).
- **Free 30-Day Page Trial (Y):** `lib/lifecycle/publication.ts` (`PagePublication`, `derivePublicationState()`, `startFreeTrialPublication()`, `applyOneTimeExtension()`, `getPublishCtaConfig()`).
- **Publicity Consent (H):** `lib/consent/publicity.ts` (`PublicityConsentRecord`, `canFeatureAccountPublicly()`).
- **Email Composer (F):** `lib/email/composer.ts` (`EmailBlock`, `EmailDocument`, `compileEmailDocument()`).
- **Short URL & Reserved Slugs (R):** `lib/short-url.ts`, `lib/short-url-reserved.ts` (`RESERVED_ROOT_SLUGS`, `isReservedRootSlug()`).
- **Bulk Import & URL/CSV Safety (M, P):** `lib/import/registry.ts`, `lib/url/validateAndTrack.ts` (`validateDestinationUrl()`, `escapeCsvCell()`).
- **Agent Proposals (AE):** `lib/agents/proposals.ts` (`AGENT_REGISTRY`, `createProposal()`, `applyProposal()`, `undoProposal()`, `campaign_analyst`, `page_builder`, `wrapped_narrator`).

---

## Cross-Workstream Architecture & Data Flow

```mermaid
flowchart LR
  subgraph Ingestion["Live Traffic & Telemetry Ingestion"]
    QR["/id/[code] & /[code]\nQrLink scans"]
    MS["/m/, /c/, /w/, /s/, /bio/\nMicroSaasItem hits"]
    PG["/p/[slug] & Custom Domain\nUnified Page views"]
  end

  subgraph Rollup["Shared Aggregation Layer (T3 & J2)"]
    EV["AnalyticsEvent\n(bot-filtered, salted daily visitorHash)"]
    DR["DailyScanRollup\n(Africa/Lagos date, workspaceId, sourceKind, sourceId)"]
  end

  subgraph Analytics["Workstream T: Analytics Hub"]
    AQ["POST /api/analytics/query\n(RBAC + Tier Clamp + p95 < 800ms)"]
    HUB["/analytics\n12-col Grid + 10 Cards + Insights Tab"]
    MOD["ScanAnalyticsModal\nShared Cards + Open in Analytics"]
  end

  subgraph Wrapped["Workstream J: Wrapped Story"]
    WD["WrappedDocument\n(Immutable versioned snapshot)"]
    WP["/wrapped/[slug]\nWrappedStoryPlayer + Satori Share Cards"]
    WS["Admin Wrapped Studio + Email Block"]
  end

  subgraph Pages["Workstreams U, V & AD: Unified Pages, Studio & Looks"]
    PM["Unified Page Model\n(kind, doc v2, lookId, lookOverrides, publication)"]
    CREATE["3-Step Create Flow\n50 Appendix A Templates"]
    STUDIO["Page Studio v2\nIsolated postMessage Canvas + Collections + Pre-Flight"]
    LOOK["LookRenderer\n18 Appendix D Looks + 19-Capability Parity"]
  end

  QR --> EV
  MS --> EV
  PG --> EV
  EV --> DR
  DR --> AQ
  AQ --> HUB
  AQ --> MOD
  DR --> WD
  WD --> WP
  WD --> WS
  CREATE --> PM
  STUDIO --> PM
  PM --> LOOK
  PM --> PG
```

---

# SECTION 1 — Workstream T: Analytics Hub & Retained Per-Item Modal

## 1.1 Current State & Audited Gaps

Direct inspection of the workspace revealed the following exact gaps:

| File & Lines | Current State | Production Gap |
|---|---|---|
| `prisma/schema.prisma:79-93` | `Scan` only links to `QrLink`, storing `scannedAt`, `country`, `city`, `device`, `userAgent`, `referrer`, `ruleFiredId`. | No `DailyScanRollup` table, no `AnalyticsEvent` unified event log, no `visitorHash`, no `utmSource`/`utmMedium`/`utmCampaign`, no `microSaasItemId`/`pageId`, no `AnalyticsLayout`, no `ScheduledReport`. |
| `lib/analytics/microSaasScan.ts:153-161` | Appends `MicroSaasScanEvent` into `MicroSaasItem.spec.scanEvents` truncated to the latest **250** events via `jsonb_set`. | Any menu/vCard/shortener with >250 scans silently loses historical telemetry; `/api/analytics/query` never reads `MicroSaasItem` events at all. |
| `lib/analytics/query.ts:1-59` | Only computes `totalScans`, UTC-bucketed `dailySeries`, `byDevice`, and `byCountry`. | Missing `Africa/Lagos` bucketing, period-over-period comparison deltas, unique visitors/repeat rate, city/region locations, referrer & UTM breakdown, 7×24 hour/day heatmap, top links leaderboard + 14d sparklines, routing rule performance, leads & mailing conversion, multi-dimension filter predicates, and table view export projections. |
| `app/api/analytics/query/route.ts:25-65` | Queries raw `prisma.scan.findMany({ take: 25_000 })`, only checks `ENTITLEMENTS[tier].analytics_range_days`, ignores `MicroSaasItem` and `Page` traffic. | Fails `p95 < 800ms` under volume; truncates at 25k raw scans; no Zod validation; no `can(actor, 'analytics:read')` check; does not clamp feature-gated cards (`analytics_location_heatmap`, `analytics_map_compare_utm`, `analytics_pdf_scheduled_ai`). |
| `app/analytics/page.tsx:1-218` | Static 3-KPI strip, 7-bar CSS div chart (`dailySeries.slice(-7)`), and 2 plain `<ul>` lists. | Not wired into `WorkspaceShell` sidebar (`components/WorkspaceShell.tsx:355-423`); no 12-column customizable grid, no drag reorder/resize, no sticky controls bar, no compare/scope/filters, none of the 10 full cards, no honest `"Sample data"` tier-locked overlays, no `Insights` tab or collapsed 3-chip strip. |
| `components/ScanAnalyticsModal.tsx:1-874` & `app/api/analytics/item/route.ts:1-344` | Completely separate modal & API reading up to 400 raw `Scan` rows or `spec.scanEvents`; hand-rolled portal with raw hex colors (`#11140F`, `#0E1017`, `#EEF0EA`); hardcoded admin email `oseghaleleonard39@gmail.com` at `item/route.ts:99`. | Violates T1 single-source architecture: must rebuild on `<Dialog mobileSheet>`, reuse the exact card components and `POST /api/analytics/query`, and include `"Open in Analytics"` deep-link (`/analytics?scope=item&kind=...&id=...&range=...`). |
| `components/CampaignAnalyst.tsx:82-250` | Standalone sidebar section (`section=analyst`) that auto-runs `getCampaignAnalysisAction` on mount (`lines 123-127`) and renders a full chat/prompt copilot box (`copilotQuery` / `handleAskCopilot`). | Must become the `Insights` tab of `/analytics` powered by `campaign_analyst` (AE), never auto-running expensive LLM calls on load, with collapsed 3-chip Insights strip and persisted `Proposal` action cards (NO chat drawer or free-text prompt box). |
| `app/admin/analytics/page.tsx:12`, `app/admin/ai-usage/page.tsx`, `app/admin/sessions/page.tsx` | Admin telemetry & session replay exist under `/admin/*`, but guard access via hardcoded `'oseghaleleonard39@gmail.com'`. | Must verify platform admin role cleanly and ensure AI Telemetry & Session Replay appear exclusively under Admin nav, never in tenant Analytics. |

---

## 1.2 Database & Prisma Schema Changes

Add the following additive models to `prisma/schema.prisma` (zero destructive changes to `Scan`, `QrLink`, or `MicroSaasItem`):

```prisma
enum AnalyticsSourceKind {
  qr_link
  microsaas_item
  page
}

/// High-granularity, bot-filtered event store backing rollups, recent activity,
/// and exact filtered queries across QrLink, MicroSaasItem, and unified Page.
model AnalyticsEvent {
  id           String              @id @default(cuid())
  workspaceId  String              // defaults to owner User.id during personal workspace phase
  sourceKind   AnalyticsSourceKind
  sourceId     String              // QrLink.id | MicroSaasItem.id | Page.id
  occurredAt   DateTime            @default(now())
  lagosDate    String              // 'YYYY-MM-DD' in Africa/Lagos (WAT, UTC+1)
  lagosHour    Int                 // 0..23 in Africa/Lagos
  lagosDow     Int                 // 0 (Sun)..6 (Sat) in Africa/Lagos
  visitorHash  String              // HMAC-SHA256(dailyRotatingSalt, ip + uaClass), 32-char hex
  device       String              // 'ios' | 'android' | 'desktop' | 'tablet' | 'other'
  os           String?
  browser      String?
  country      String?             // ISO-3166-1 alpha-2 uppercase e.g. 'NG', 'GB'
  region       String?
  city         String?
  referrerHost String?             // normalized hostname or 'direct'
  utmSource    String?
  utmMedium    String?
  utmCampaign  String?
  ruleFiredId  String?             // RoutingRule.id or null
  ruleLabel    String?             // denormalized at event time so deleted rules keep history
  locationSrc  String?             // 'gps_wifi' | 'manual_pin' | 'ip_triangulated' | 'edge_header'
  isBot        Boolean             @default(false)

  @@index([workspaceId, lagosDate])
  @@index([workspaceId, sourceKind, sourceId, lagosDate])
  @@index([workspaceId, occurredAt])
  @@index([sourceKind, sourceId, occurredAt])
  @@index([lagosDate, isBot])
}

/// Authoritative daily pre-aggregated rollup backing BOTH Workstream T and Workstream J.
/// One row per (workspaceId, lagosDate, sourceKind, sourceId).
model DailyScanRollup {
  id                String              @id @default(cuid())
  workspaceId       String
  lagosDate         String              // 'YYYY-MM-DD' in Africa/Lagos
  sourceKind        AnalyticsSourceKind
  sourceId          String
  sourceTitle       String              // latest known label/title snapshot
  sourceSlug        String              // shortCode or slug

  totalScans        Int                 @default(0)
  uniqueVisitors    Int                 @default(0)
  repeatScans       Int                 @default(0)
  leadsCaptured     Int                 @default(0) // vCard exchange + page lead form + mail subscribes
  ordersSubmitted   Int                 @default(0) // storefront WhatsApp/email orders

  // Compact JSON maps for sub-800ms multi-card aggregation without scanning raw events
  byDevice          Json                // { ios: n, android: n, desktop: n, tablet: n, other: n }
  byCountry         Json                // { NG: n, GB: n, ... }
  byCity            Json                // { "Lagos, NG": n, ... }
  byReferrer        Json                // { direct: n, "instagram.com": n, ... }
  byUtmSource       Json                // { instagram: n, flyer: n, ... }
  byUtmMedium       Json                // { qr: n, social: n, ... }
  byUtmCampaign     Json                // { ramadan26: n, ... }
  byHour            Json                // Int[24] array indexed 0..23 in Africa/Lagos
  byRuleFired       Json                // { [ruleId]: { label: string, count: number } }
  visitorHllSketch  Bytes?              // Optional 64-byte linear/HLL sketch for cross-day unique estimation

  updatedAt         DateTime            @updatedAt

  @@unique([workspaceId, lagosDate, sourceKind, sourceId])
  @@index([workspaceId, lagosDate])
  @@index([lagosDate])
  @@index([workspaceId, sourceKind, lagosDate])
}

/// Per-user saved 12-column Analytics Hub grid layout (drag order + card spans + visibility).
model AnalyticsLayout {
  id          String   @id @default(cuid())
  workspaceId String
  userId      String
  cards       Json     // Array<{ id: AnalyticsCardId, colSpan: 4|6|8|12, order: number, hidden?: boolean }>
  updatedAt   DateTime @updatedAt

  @@unique([workspaceId, userId])
  @@index([workspaceId])
}

/// Ultra-tier scheduled analytics email/PDF reports.
model ScheduledAnalyticsReport {
  id            String    @id @default(cuid())
  workspaceId   String
  createdById   String
  name          String
  cadence       String    // 'weekly' | 'monthly'
  dayOfWeek     Int?      // 0..6 (Lagos time) for weekly
  dayOfMonth    Int?      // 1..28 (Lagos time) for monthly
  hourLagos     Int       @default(8) // 08:00 WAT
  rangeDays     Int       @default(30)
  scopeJson     Json      // { kind: 'all' | 'qr_link' | 'microsaas_item' | 'page', id?: string }
  recipients    String[]  // max 10 verified emails
  includePdf    Boolean   @default(true)
  active        Boolean   @default(true)
  lastSentAt    DateTime?
  nextRunAt     DateTime
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  @@index([active, nextRunAt])
  @@index([workspaceId])
}
```

### Zero-Downtime Migration & Backfill Rollout
1. **Phase 1 (Additive Schema Deploy):** Apply Prisma migration adding `AnalyticsEvent`, `DailyScanRollup`, `AnalyticsLayout`, and `ScheduledAnalyticsReport`. Zero locks on existing `Scan`, `QrLink`, or `MicroSaasItem`.
2. **Phase 2 (Dual-Write Ingestion):** Update `lib/analytics/microSaasScan.ts` (`recordQrLinkScan` and `recordMicroSaasScanStatus`) and new `recordPageView()` so every non-bot scan writes:
   - Existing `QrLink.scanCount` / `Scan` (or `MicroSaasItem.scansCount` / `spec.scanEvents` during transition)
   - `AnalyticsEvent` (with `lagosDate`, `lagosHour`, `lagosDow`, salted `visitorHash`, `utm*`, `referrerHost`, `ruleLabel`)
   - Atomic upsert into `DailyScanRollup` via `INSERT ... ON CONFLICT ("workspaceId","lagosDate","sourceKind","sourceId") DO UPDATE` using PostgreSQL `jsonb` increment helpers (or transactional read-modify-write for rare concurrent bursts).
3. **Phase 3 (Idempotent Resumable Backfill — Shared with Workstream J2):** Run `scripts/backfill-daily-rollups.ts` / `lib/wrapped/backfill.ts` reading historical `Scan` rows, `MicroSaasItem.spec.scanEvents`, `MicroSaasItem.spec.leads`, `MicroSaasItem.spec.orders`, and `CustomerMailContact` in cursor chunks of `1,000` rows, upserting `DailyScanRollup` keyed on `(workspaceId, lagosDate, sourceKind, sourceId)`. Safe to re-run with `--force-recompute`.
4. **Phase 4 (Read Cutover):** Point `POST /api/analytics/query` to `DailyScanRollup` for all standard date-range queries (falling back to `AnalyticsEvent` only when fine-grained multi-dimension intersection filters like `country=NG AND device=ios AND utmCampaign=launch` are active, capped by composite index `[workspaceId, lagosDate]`).

---

## 1.3 Shared Types, Services & Validation Schemas

### 1.3.1 `lib/analytics/botFilter.ts`
Centralizes bot/prefetcher exclusion (shared by `recordQrLinkScan`, `recordMicroSaasScanStatus`, `recordPageView`, and backfill):
- Exports `isBotOrPrefetch(headers: HeadersLike, isPreviewParam?: boolean): boolean`.
- Rejects:
  - Prefetch/RSC headers: `purpose`, `sec-purpose`, `sec-fetch-purpose`, `x-purpose`, `x-moz` containing `prefetch|preview|prerender`; `rsc === '1'`, `next-router-prefetch`, `x-middleware-prefetch === '1'`, `x-nextjs-data`.
  - Known bots/crawlers/link-expanders: empty UA, `bot|crawler|spider|facebookexternalhit|twitterbot|telegrambot|slackbot|linkedinbot|discordbot|applebot|googlebot|bingbot|headless|lighthouse|vercel|uptimerobot|pingdom|curl|wget|python-requests|axios|node-fetch|postmanruntime|whatsapp|snapchat|pinterest` (when non-browser).
  - Query param `?preview=1` or `?studio=1`.

### 1.3.2 `lib/analytics/visitorHash.ts`
Privacy-preserving, salted short-lived unique visitor hashing (zero PII persisted):
- Exports `computeVisitorHash(ip: string, uaClass: string, lagosDate: string): string`.
- Derives daily rotating salt: `dailySalt = HMAC-SHA256(process.env.ANALYTICS_HASH_SECRET, "dqr:v1:" + lagosDate)` (never stored in DB; rotates automatically every midnight `Africa/Lagos`).
- Returns `HMAC-SHA256(dailySalt, "${normalizeIpSubnet(ip)}|${uaClass}").slice(0, 32)` where IPv4 is truncated to `/24` (`a.b.c.0`) and IPv6 to `/48` for privacy compliance while retaining accurate per-day unique visitor counts.

### 1.3.3 `lib/analytics/lagosTime.ts`
Authoritative IANA `Africa/Lagos` (`UTC+1`, no DST) calendar helper shared by T and J:
- Exports:
  - `LAGOS_TZ = 'Africa/Lagos' as const`
  - `toLagosDateParts(date: Date): { dateKey: string; year: number; month: number; day: number; hour: number; dow: number }` using `Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', ... })`.
  - `lagosDateRange(rangeDays: number, now?: Date): { fromDate: string; toDate: string; prevFromDate: string; prevToDate: string; allDates: string[] }`.
  - `lagosYearBounds(year: number): { startUtc: Date; endUtc: Date; startDateKey: string; endDateKey: string }` (`YYYY-01-01T00:00:00+01:00` = `YYYY-12-31T23:00:00Z` of previous year through `YYYY-12-31T23:59:59.999+01:00`).

### 1.3.4 `lib/analytics/schema.ts`
Zod request/response contracts & card registry:
```ts
import { z } from 'zod';

export const ANALYTICS_CARD_IDS = [
  'kpi_strip',
  'over_time',
  'device_split',
  'location',
  'referrer_utm',
  'heatmap',
  'top_links',
  'routing_performance',
  'leads_conversion',
  'ai_insights_brief',
] as const;
export type AnalyticsCardId = (typeof ANALYTICS_CARD_IDS)[number];

export const AnalyticsQueryRequestSchema = z.object({
  rangeDays: z.union([z.literal(7), z.literal(14), z.literal(30), z.literal(90), z.literal(365)]).default(30),
  compare: z.boolean().default(false),
  scope: z.object({
    kind: z.enum(['all', 'qr_link', 'microsaas_item', 'page']).default('all'),
    id: z.string().min(1).max(64).optional(),
  }).default({ kind: 'all' }),
  filters: z.object({
    country: z.string().length(2).toUpperCase().optional(),
    device: z.enum(['ios', 'android', 'desktop', 'tablet', 'other']).optional(),
    referrerHost: z.string().max(120).optional(),
    utmSource: z.string().max(100).optional(),
    utmCampaign: z.string().max(100).optional(),
    sourceKind: z.enum(['qr_link', 'microsaas_item', 'page']).optional(),
  }).default({}),
  timezone: z.literal('Africa/Lagos').default('Africa/Lagos'),
  includeRecentEvents: z.boolean().default(false), // true when opened from ScanAnalyticsModal
});
export type AnalyticsQueryRequest = z.infer<typeof AnalyticsQueryRequestSchema>;
```

### 1.3.5 `lib/analytics/query.ts` (Pure Aggregator Upgraded)
- Exports `aggregateRollups(input: AggregateRollupsInput): AnalyticsQueryResponse`.
- Computes all 10 card payloads deterministically:
  1. `kpi`: `{ totalScans, uniqueVisitors, repeatRatePct, activeItems, leadsCaptured, conversionRatePct, deltas: { totalScansPct, uniqueVisitorsPct, repeatRateDeltaPts, leadsPct } | null }`
  2. `overTime`: `Array<{ date: string; scans: number; uniqueVisitors: number; prevScans?: number; prevUniqueVisitors?: number }>` (dense zero-filled across every `Africa/Lagos` date in range).
  3. `devices`: `Array<{ device: 'ios'|'android'|'desktop'|'tablet'|'other'; scans: number; pct: number; prevPct?: number }>`.
  4. `locations`: `{ countries: Array<{ code: string; name: string; scans: number; pct: number }>, cities: Array<{ city: string; country: string; scans: number; pct: number }>, mapSupported: boolean }`.
  5. `referrersAndUtm`: `{ referrers: Array<{ host: string; scans: number; pct: number }>, utmSources: Array<{ value: string; scans: number }>, utmMediums: Array<{ value: string; scans: number }>, utmCampaigns: Array<{ value: string; scans: number }> }`.
  6. `heatmap`: `number[][]` (`7` rows Sun–Sat × `24` cols 00–23 in `Africa/Lagos`, plus `peakCell: { dow: number; hour: number; scans: number } | null`).
  7. `topLinks`: `Array<{ sourceKind: string; sourceId: string; title: string; slug: string; scans: number; uniqueVisitors: number; deltaPct: number | null; sparkline14d: number[] }>` (top 10).
  8. `routingPerformance`: `Array<{ ruleId: string; label: string; scans: number; sharePct: number; fallbackScans?: number }>`.
  9. `leadsAndMailing`: `{ totalLeads: number; vcardExchanges: number; pageLeads: number; mailSubscribes: number; storefrontOrders: number; scanToLeadRatePct: number; series: Array<{ date: string; leads: number }> }`.
  10. `aiBrief`: `{ cachedAt: string | null; chips: Array<{ id: string; tone: 'positive'|'warning'|'opportunity'; label: string; detail: string; proposalId?: string }>; stale: boolean }` (populated from latest cached `AgentRun` of `campaign_analyst`, NEVER triggering a synchronous LLM call inside `POST /api/analytics/query`).
- Also returns `clamping`:
  ```ts
  {
    requestedRangeDays: number;
    appliedRangeDays: number;
    maxAllowedDays: number;
    tier: ActorTier;
    lockedCards: Record<AnalyticsCardId, { locked: boolean; requiredTier: PlanTier | null; entitlementKey: EntitlementKey | null }>;
  }
  ```

### 1.3.6 `lib/analytics/sampleData.ts`
- Exports `getSampleCardPayload(cardId: AnalyticsCardId)` returning deterministic, clearly realistic Nigerian/global sample datasets for tier-locked cards (`heatmap` on Free -> Pro; `location` choropleth / `compare` / `referrer_utm` UTM breakdown on Free/Pro -> Plus; `ai_insights_brief` / PDF export on Free/Pro/Plus -> Ultra).
- **Strict Invariant:** Every sample payload is tagged `{ isSample: true }` and **NEVER** included in CSV, PNG, or PDF export serializers. Export endpoints assert `!card.isSample` and reject locked dimensions with `403`.

### 1.3.7 `lib/analytics/exportPdf.ts`
- Ultra-only server-side PDF generator (`analytics_pdf_scheduled_ai`). Renders a clean printable HTML report (KPI summary, SVG over-time chart, device/location/top-links tables, `Africa/Lagos` date header, zero sample data) compiled to PDF via lightweight PDF writer (`pdf-lib` or server Chromium print worker; zero heavy runtime bloat in Next.js serverless bundle by isolating to a dedicated route handler).

---

## 1.4 API Routes & Server Actions

| Route | Method | Auth / RBAC / Entitlement | Rate Limit | Request / Response Contract |
|---|---|---|---|---|
| `/api/analytics/query` | `POST` | `getCurrentUser()` + `can(actor, 'analytics:read', { workspaceId })` + server-side clamping via `checkEntitlement(actor, 'analytics_range_days', requestedDays, { mode: 'use' })`, `analytics_location_heatmap`, `analytics_map_compare_utm`, `analytics_pdf_scheduled_ai` | 60 req/min per user | Body: `AnalyticsQueryRequestSchema`. Clamps `rangeDays` to `ENTITLEMENTS[effectiveTier].analytics_range_days`; forces `compare=false` and strips UTM breakdown if `!analytics_map_compare_utm`; strips `heatmap` & `routingPerformance` if `!analytics_location_heatmap` (client renders labelled `"Sample data"` overlay). Returns `200` `AnalyticsQueryResponse` (`X-Query-Ms` header; p95 target `< 800ms`). Returns `401`, `403`, `400` (Zod issues), `404` (if `scope.id` not owned by workspace — prevents IDOR). |
| `/api/analytics/layout` | `GET`, `PUT` | `getCurrentUser()` + `can(actor, 'analytics:read')` | 30 req/min | `GET`: returns saved `AnalyticsLayout.cards` or default 12-col layout. `PUT`: validates exact `ANALYTICS_CARD_IDS` uniqueness + `colSpan ∈ {4,6,8,12}`, persists per `(workspaceId, userId)`. |
| `/api/analytics/export` | `POST` | `getCurrentUser()` + `can(actor, 'analytics:read')`; `format === 'pdf'` requires `checkEntitlement(actor, 'analytics_pdf_scheduled_ai')` | 10 req/min | Body: `{ query: AnalyticsQueryRequest, format: 'csv' | 'pdf', cardId?: AnalyticsCardId }`. All CSV cells passed through `escapeCsvCell()` (`lib/url/validateAndTrack.ts`). Explicitly excludes any locked/sample card data. Returns `text/csv` or `application/pdf` with `Content-Disposition: attachment`. |
| `/api/analytics/insights` | `GET`, `POST` | `getCurrentUser()` + `can(actor, 'analytics:read')`; `POST` (regenerate) requires `checkEntitlement(actor, 'agents_link_campaign')` (Pro+) and checks `AiCredit` budget | 6 req/min on `POST` | `GET`: returns latest cached `campaign_analyst` `AgentRun` + active `AgentProposal[]` (zero LLM spend). `POST`: executes `campaign_analyst` agent (AE) over `DailyScanRollup` summary + link/routing metadata, persists `AgentRun` + `Proposal[]` (never mutates links directly), returns top 3 insight chips + full structured report for the `Insights` tab. |
| `/api/analytics/reports` | `GET`, `POST`, `PATCH`, `DELETE` | `getCurrentUser()` + `can(actor, 'analytics:read')` + `checkEntitlement(actor, 'analytics_pdf_scheduled_ai')` (Ultra) | 20 req/min | CRUD for `ScheduledAnalyticsReport` (`weekly` | `monthly`, Lagos hour, max 10 recipients, idempotency key on `POST`). |
| `/api/cron/analytics-reports` | `POST` | `Authorization: Bearer ${CRON_SECRET}` | Cron only | Queries `ScheduledAnalyticsReport` where `active = true AND nextRunAt <= now`, generates snapshot + PDF attachment via `exportPdf.ts`, dispatches via `lib/email/send.ts`, advances `nextRunAt` in `Africa/Lagos` atomically. |
| `/api/analytics/item` | `GET` | **Deprecated Compatibility Adapter** | 60 req/min | Re-implemented as a thin wrapper calling the exact `POST /api/analytics/query` service with `scope: { kind, id }` and `includeRecentEvents: true`, replacing the hardcoded email admin check at `item/route.ts:99` with RBAC `can()` + platform admin check. |

---

## 1.5 UI Components, Responsive Mobile-First Spec & Accessibility

### 1.5.1 Navigation & Surface Placement (T1)
- **`components/WorkspaceShell.tsx`:**
  - Add **`Analytics`** (`/analytics`, `BarChart3` icon) as a first-class top-level item in the primary sidebar rail (aligned with AA 8-item rail).
  - Remove standalone `Campaign Analyst` (`section=analyst`) from the sidebar; redirect `#workspace?section=analyst` to `/analytics?tab=insights`.
  - Keep **AI Telemetry** (`/admin/ai-usage`), **Session Replay** (`/admin/sessions`), and **Platform Telemetry** (`/admin/analytics`) strictly under the **Admin** section (hidden from non-admin users; remove hardcoded email checks).

### 1.5.2 Component Tree
- `app/analytics/page.tsx` — Server shell resolving auth, workspace role, tier entitlements (`checkEntitlement`), saved `AnalyticsLayout`, and initial 7d/30d query; renders `<AnalyticsHubClient />`.
- `components/analytics/AnalyticsHubClient.tsx` — Tab shell (`Overview` | `Insights` via `components/ui/tabs.tsx`), sticky controls row, collapsed 3-chip Insights strip, 12-column grid host, and Scheduled Reports modal (Ultra).
- `components/analytics/AnalyticsControlsBar.tsx` — Sticky row (`sticky top-[56px] z-20 bg-surface-1/95 backdrop-blur-md border-b border-border`):
  - **Range** segmented selector/dropdown (`7d`, `14d`, `30d`, `90d`, `12m` with lock icons for options above `maxAllowedDays`).
  - **Compare** toggle (`vs previous period`, Plus+ badge; triggers quiet upgrade popover if clicked on Free/Pro).
  - **Scope** searchable combobox (`All workspace items`, or any specific `QrLink`, `MicroSaasItem`, or `Page`).
  - **Filters** popover button (Device, Country, Referrer, UTM Source/Campaign, Source Kind) with active filter pill count + `"Clear all"`.
  - **Edit Layout** toggle button (explicit drag/resize mode on mobile & desktop) + **Export** dropdown (`CSV`, `PDF` [Ultra], `Schedule Report` [Ultra]).
  - **Live summary line** below controls: `"1,482 scans · 914 unique · Dec 1 – Dec 22, 2026 · Africa/Lagos (WAT)"`.
- `components/analytics/AnalyticsGrid.tsx` — 12-column CSS grid (`grid-cols-1 md:grid-cols-12 gap-4`).
  - **Desktop drag reorder:** 6-dot `GripVertical` handle on each card header using Pointer/Keyboard drag-and-drop (zero heavy grid libs; keyboard reorder via `Space`/`Enter` + `ArrowUp`/`ArrowDown` with `aria-live="assertive"` announcements).
  - **Mobile Edit Layout mode (`<768px`):** Dragging is **off** by default so touch scrolling never misfires. Tapping `"Edit layout"` reveals explicit `Move up` / `Move down` / `Hide` controls (`44×44px` targets) + `"Done"` button.
  - **Card resize (Desktop `>=1024px`):** Width cycle button in overflow/edit toolbar (`4 cols` / `6 cols` / `8 cols` / `12 cols`, respecting each card's `minColSpan`), persisted debounced to `PUT /api/analytics/layout`.
- `components/analytics/AnalyticsCardFrame.tsx` — Shared anatomy for every card:
  - Header: 6-dot drag handle (when editable), card title + optional metric switcher dropdown (e.g. `Scans` vs `Unique visitors`), **vs-prev delta pill** (`+18.4%` in `text-success bg-success/10` or `-4.2%` in `text-destructive bg-destructive/10`, tabular numerals), quick download (`PNG` via SVG-to-Canvas rasterizer / `CSV`), and `⋮` overflow menu (`View as table`, `Resize width`, `Download CSV`, `Download PNG`, `Hide card`).
  - **`View as table` mode:** Every chart card flips in-place to an accessible `<Table>` (`components/ui/table.tsx`) with `<th scope="col">` headers for screen-reader & data-inspection parity.
  - **Honest `"Sample data"` tier-locked state:** When `lockedCards[cardId].locked === true`, renders the card using `getSampleCardPayload(cardId)` with a subtle blurred frost (`backdrop-blur-[2px]`), a prominent non-dismissible top-left badge **`Sample data`** (`bg-warning/15 text-warning border-warning/30`), disabled export buttons (tooltip: `"Sample data cannot be exported"`), and a single clean CTA `"Unlock with {Plan}"`.
- **All 10 Shared Card Components (`components/analytics/cards/*`):**
  1. `KpiStripCard.tsx` (default `12` cols): 4 metric tiles (`Total scans`, `Unique visitors`, `Repeat rate`, `Leads & orders`) animated via `countUp()` (`lib/motion.ts`), tabular-nums, period delta pills.
  2. `OverTimeChartCard.tsx` (default `8` cols): Pure responsive SVG line + area chart with dashed comparison series (`stroke-dasharray="4 4"`), hover crosshair tooltip, keyboard point stepping, `drawPath()` entrance via `lib/motion.ts`, and **Plus brush-zoom** (pointer drag across X-axis to zoom into sub-range with `"Reset zoom"` pill).
  3. `DeviceDonutCard.tsx` (default `4` cols): SVG donut chart (`iOS`, `Android`, `Desktop`, `Tablet`, `Other`) with center total, interactive legend rows, percentage bars, and `drawPath()` ring reveal.
  4. `LocationCard.tsx` (default `6` cols): Segmented toggle `Countries | Cities | Map (Plus)`. Table view shows ISO flag/code, count, share bar; **Plus choropleth world/Africa map** uses a compact embedded TopoJSON/SVG path dataset (`< 28 KB` gzipped, zero external map tiles) shaded with `--brand` opacity steps and keyboard-focusable country regions.
  5. `ReferrerUtmCard.tsx` (default `6` cols): Grouped horizontal bar chart switching between `Referrers` (all tiers) and `UTM Source / Medium / Campaign` (`Plus+`; shows honest `"Sample data"` on Free/Pro).
  6. `HeatmapCard.tsx` (default `6` cols, **Pro+**): 7-day (Sun–Sat) × 24-hour (`00–23 Africa/Lagos`) matrix grid with 5-level `--brand` luminance scale, peak-window callout badge, and focusable grid cells (`role="grid"`).
  7. `TopLinksCard.tsx` (default `6` cols): Ranked leaderboard of top 10 QR links, pages, and storefronts with source kind pill, scans, delta pill, inline 14-day SVG sparkline, and click-to-scope filter action.
  8. `RoutingPerformanceCard.tsx` (default `6` cols, **Pro+**): Horizontal split bar showing scans matched per `RoutingRule` vs default fallback destination, linking directly to rule editor.
  9. `LeadsConversionCard.tsx` (default `6` cols): Funnel metrics (Scans -> Leads/Subscribes/Orders -> Conversion %) with source breakdown (`vCard Exchange`, `Page Form`, `Mailing List`, `Storefront Orders`) and daily lead spark-bars.
  10. `AiInsightsBriefCard.tsx` (default `6` cols, **Pro+**, full detail on Ultra): Displays cached `campaign_analyst` executive brief + anomaly bullets + `"Open Insights tab"` link + `"Refresh brief"` button (never auto-runs on page load).
- `components/analytics/InsightsChipStrip.tsx` — Collapsed horizontal strip directly under `AnalyticsControlsBar` showing up to **3 actionable insight chips** from the latest cached `campaign_analyst` run (e.g. `"Peak window shifted to 7–9 PM WAT"`, `"3 links have zero scans in 14d"`, `"iOS traffic up 41% — add App Store rule"`). Clicking a chip expands a compact inline preview or opens the `Insights` tab / `ProposalSheet` (AE). **Explicitly zero chat drawer and zero free-text prompt box.**
- `components/analytics/InsightsTabView.tsx` — The `Insights` tab of `/analytics` replacing the legacy `CampaignAnalyst` sidebar page: shows cached `campaign_analyst` findings grouped by `Anomalies`, `Opportunities`, and `Recommended Proposals` (each proposal opens AE `ProposalSheet` with `before`/`after` diff and Undo support), plus a single explicit `"Run fresh analysis"` button displaying estimated AI credit cost.
- `components/ScanAnalyticsModal.tsx` (Rebuilt):
  - Mounted inside `<Dialog mobileSheet size="xl" title={...}>` (`components/ui/dialog.tsx`).
  - Fetches `POST /api/analytics/query` with `{ scope: { kind, id }, rangeDays, includeRecentEvents: true }`.
  - Renders the **exact same** `KpiStripCard`, `OverTimeChartCard`, `DeviceDonutCard`, `LocationCard` (compact), `ReferrerUtmCard`, and a recent-events `<Table>` (**zero automatic GPS prompts** — aligns with Workstream O deleting `clientGeo.ts`).
  - Header action button: **`"Open in Analytics"`** (`Link` to `/analytics?scope=${kind}&id=${itemId}&range=${rangeDays}` — also accepts legacy alias `?link={id}` mapped to `scope: { kind: 'qr_link', id }`).

### 1.5.3 Responsive & Accessibility Spec (320px / 375px / 440px / 1280px)
- **320px–440px:** Controls bar collapses Filters & Export into icon+label buttons (`min-h-[44px]`), range selector uses compact `7d/30d/90d` pills or native `<select>`, summary line wraps cleanly onto 2 lines without horizontal overflow (`overflow-x-hidden`), all 10 cards stack 1-column (`col-span-1`), heatmap scrolls horizontally inside its own bordered container with sticky day-of-week column, Insights 3-chip strip scrolls horizontally with snap points.
- **1280px:** Sticky single-row controls bar (`<= 52px`), 12-column Bento grid (`KPI 12`, `OverTime 8 + Device 4`, `Location 6 + Referrer/UTM 6`, `Heatmap 6 + TopLinks 6`, `Routing 6 + Leads 6`, `AI Brief 12`).
- **Tokens & Contrast:** Exclusively uses `bg-background`, `bg-surface-1`, `bg-surface-2`, `border-border`, `text-foreground`, `text-muted-foreground`, `text-brand`, `text-success`, `text-warning`, `text-destructive`. Zero raw hex colors.
- **Motion & Reduced Motion:** `countUp` and `drawPath` invoked exclusively via `lib/motion.ts`; instant final state when `prefers-reduced-motion: reduce`.
- **Keyboard & ARIA:** Every chart SVG has `role="img"` + descriptive `aria-label` + `"View as table"` toggle; drag reorder supports keyboard `Space` to grab, `ArrowUp`/`ArrowDown` to move, `Enter` to drop, `Escape` to cancel.

---

## 1.6 Verification & Test Plan (Workstream T)
1. **Unit Tests (`tests/analytics-query.test.ts` expanded):**
   - `lagosTime`: midnight boundary `2026-12-31T23:30:00Z` buckets to `2027-01-01` `00:30` `Africa/Lagos`.
   - `botFilter`: blocks `Googlebot`, `facebookexternalhit`, `Next-Router-Prefetch: 1`, `purpose: prefetch`, `?preview=1`; passes real iOS Safari / Android Chrome UAs.
   - `visitorHash`: deterministic within same Lagos day, rotates next day, truncates IPv4 `/24`, never contains raw IP.
   - `aggregateRollups`: verifies all 10 card outputs, period-over-period delta math (including `0 -> N` division guard), heatmap 7×24 matrix sums equal `totalScans`, and `MicroSaasItem` + `QrLink` + `Page` merging.
   - `sampleData` guard: asserts export serializer throws/strips if `isSample: true`.
2. **Integration & IDOR Tests (`tests/analytics-api.test.ts`):**
   - Unauthenticated `POST /api/analytics/query` -> `401`.
   - Viewer role can query (`200`), cannot mutate scheduled reports (`403`).
   - Workspace A querying `scope: { kind: 'qr_link', id: workspaceBLinkId }` -> `404` (zero data leak).
   - Free user requesting `rangeDays: 365, compare: true` -> server clamps `appliedRangeDays: 7`, `compare: false`, marks `heatmap` & `routing_performance` locked, returns zero real heatmap data.
   - `POST /api/analytics/export` with CSV formula cell (`=CMD|...`) -> escaped by `escapeCsvCell()`.
   - Benchmark test on 365 days × 50 sources (`18,250` `DailyScanRollup` rows): asserts query p95 `< 800ms`.
3. **Playwright Viewport & Visual Tests (`e2e/analytics.spec.ts`):**
   - Viewports `320×568`, `375×667`, `440×956`, `1280×800`: zero horizontal scroll, all 10 cards render, `"Sample data"` badge visible on Free locked cards, `"View as table"` toggles accessible table, mobile `"Edit layout"` moves card up/down and persists across reload, `ScanAnalyticsModal` opens from Links list and `"Open in Analytics"` navigates with preserved `scope` & `range`.

## 1.7 Commit Strategy (Workstream T)
1. `feat(analytics): add AnalyticsEvent, DailyScanRollup, AnalyticsLayout, and ScheduledAnalyticsReport schema + bot/Lagos/visitorHash libs`
2. `feat(analytics): dual-write QrLink, MicroSaasItem, and Page traffic into AnalyticsEvent and DailyScanRollup`
3. `feat(analytics): upgrade aggregateRollups and POST /api/analytics/query with RBAC, tier clamping, and export/report APIs`
4. `feat(analytics): build 12-column Analytics Hub UI, 10 shared cards, Insights tab, and sidebar integration`
5. `refactor(analytics): rebuild ScanAnalyticsModal on shared cards + /api/analytics/query and lock Admin telemetry guards`
6. `test(analytics): add unit, IDOR, p95 latency, CSV-injection, and Playwright responsive tests`

---

# SECTION 2 — Workstream J: Wrapped Story Experience

## 2.1 Current State & Audited Gaps

| File & Lines | Current State | Production Gap |
|---|---|---|
| `prisma/schema.prisma` | No `WrappedDocument`, `WrappedBackfillCursor`, `WrappedGenerationJob`, or `WrappedEmailDispatch` models. | Wrapped currently recomputes live on every page load (`app/wrapped/[slug]/page.tsx:33-45`), violating J1 immutable versioned snapshots and J4 revocation (`410 Gone`). |
| `lib/wrapped/compose.ts:12-106` | Only 6 slide kinds declared (`intro`, `total_scans`, `peak_day`, `top_country`, `device_split`, `outro`), only 5 emitted; zero archetypes; skips only when `totalScans === 0`. | Missing ALL 13 required slide kinds (`cover`, `total_scans`, `top_qr`, `peak_time`, `top_places`, `device_split`, `streak`, `leads`, `archetype`, `spotlight`, `promo`, `custom_text`, `outro`), all 7 data-driven archetypes with verbatim `evidence[]` numbers, `<3` scan threshold rule yielding honest 3-slide version, and `WrappedScope` (`workspace` \| `platform`). |
| `app/wrapped/[slug]/page.tsx:28-95` | Queries raw `prisma.scan` using `Date.UTC(targetYear, 0, 1)` (UTC, NOT `Africa/Lagos`), fakes `uniqueVisitors: b.scans` (line 89), ignores `MicroSaasItem`, has no snapshot lookup, no share toggle/revoke -> `410`, no city privacy floor (`<5`), and no `PublicityConsent` (H) check. | Must resolve immutable `WrappedDocument` by `slug`, enforce share flag & `410 Gone` on revoked links, enforce `<5` scan floor on both cities & countries, and verify `PublicityConsent` (`wrapped_spotlight`) before rendering any platform spotlight slide. |
| `components/WrappedStoryPlayer.tsx:1-163` | Basic prev/next buttons + 5.5s `setTimeout` + `ArrowLeft`/`ArrowRight`/`Space`. | Missing left/right tap zones, press-and-hold pause (`pointerdown`/`pointerup`/`pointercancel`), swipe-down & `Escape` close, `document.visibilitychange` auto-pause, `lib/motion.ts` animations (`countUp`, animated bars, `drawPath` rings, `staggerIn`), WCAG 2.2.2 progress bar pause/resume, and 9:16 / 1:1 share card download. |
| `lib/email/composer.ts:3-9` | Only supports 6 blocks (`heading`, `paragraph`, `image`, `button`, `divider`, `callout`). | Missing `wrapped` block (`variant: 'teaser' | 'stat-grid' | 'single-metric'`) and per-recipient platform Wrapped send queue. |
| Missing Admin & Dashboard surfaces | None exist. | Missing `/admin/wrapped` Wrapped Studio (scope/period picker, slide toggle/reorder, `custom_text`, phone preview, audit-logged `"preview as workspace X"`, Generate & Publish) and dismissible owner Home dashboard Wrapped card. |

---

## 2.2 Database & Prisma Schema Changes

Add to `prisma/schema.prisma`:

```prisma
enum WrappedScope {
  workspace
  platform
}

enum WrappedStatus {
  draft
  published
  revoked
}

enum WrappedJobStatus {
  queued
  running
  completed
  failed
  dead_letter
}

/// Immutable versioned Wrapped snapshot (Workstream J1 & J4).
model WrappedDocument {
  id                  String        @id @default(cuid())
  scope               WrappedScope
  workspaceId         String?       // null when scope === 'platform'
  periodKey           String        // e.g. '2026', '2026-Q4', '2026-12'
  periodLabel         String        // e.g. '2026 Year in Scans'
  periodStartLagos    String        // '2026-01-01'
  periodEndLagos      String        // '2026-12-31'
  version             Int           @default(1)
  slug                String        @unique // e.g. 'w-2026-x9k2p4' or '2026' (platform)
  status              WrappedStatus @default(draft)

  // Privacy & sharing defaults (J4: default share OFF & locations hidden)
  publicShareEnabled  Boolean       @default(false)
  showLocationsPublic Boolean       @default(false)
  revokedAt           DateTime?

  // Frozen immutable payload (Zod-validated WrappedDocumentPayload)
  totalScans          Int           @default(0)
  uniqueVisitors      Int           @default(0)
  archetypeKey        String?       // one of 7 ArchetypeKey values or null if <3 scans
  slidesJson          Json          // WrappedSlide[] frozen at generation/publish time
  metricsSnapshotJson Json          // Exact aggregate stats used to compose slides
  sourceRollupHash    String        // SHA-256 of contributing DailyScanRollup rows for determinism

  createdById         String?
  publishedAt         DateTime?
  createdAt           DateTime      @default(now())
  updatedAt           DateTime      @updatedAt

  @@unique([scope, workspaceId, periodKey, version])
  @@index([workspaceId, periodKey, status])
  @@index([slug])
}

/// Idempotent resumable cursor for DailyScanRollup backfill (J2).
model RollupBackfillCursor {
  id              String    @id // 'scan_table' | 'microsaas_events' | 'leads_orders'
  lastProcessedId String?
  processedCount  Int       @default(0)
  status          String    @default("idle") // 'idle' | 'running' | 'completed' | 'failed'
  lastError       String?
  updatedAt       DateTime  @updatedAt
}

/// Background Wrapped generation queue with retries & dead-letter (J2).
model WrappedGenerationJob {
  id              String           @id @default(cuid())
  batchId         String           // groups platform-wide generation runs
  scope           WrappedScope
  workspaceId     String?
  periodKey       String
  periodStart     String           // 'YYYY-MM-DD' Lagos
  periodEnd       String           // 'YYYY-MM-DD' Lagos
  customSlides    Json?            // Admin studio overrides (custom_text, promo, spotlight, disabled kinds)
  status          WrappedJobStatus @default(queued)
  attempts        Int              @default(0)
  maxAttempts     Int              @default(5)
  nextRetryAt     DateTime?
  lastError       String?
  resultDocId     String?
  idempotencyKey  String           @unique
  createdAt       DateTime         @default(now())
  updatedAt       DateTime         @updatedAt

  @@index([status, nextRetryAt])
  @@index([batchId])
}

/// Per-recipient personalized Wrapped email dispatch queue (J5).
model WrappedEmailDispatch {
  id                String           @id @default(cuid())
  campaignId        String           // links to NewsletterCampaign.id
  workspaceId       String
  recipientEmail    String
  wrappedDocumentId String
  blockVariant      String           // 'teaser' | 'stat-grid' | 'single-metric'
  status            WrappedJobStatus @default(queued)
  attempts          Int              @default(0)
  lastError         String?
  sentAt            DateTime?
  idempotencyKey    String           @unique
  createdAt         DateTime         @default(now())

  @@index([campaignId, status])
  @@index([status, createdAt])
}
```

### Zero-Downtime Migration & Rollout
1. Deploy additive Prisma migration for the 4 tables above.
2. Run `RollupBackfillCursor`-backed backfill job (`POST /api/admin/wrapped/backfill` or CLI `tsx scripts/backfill-daily-rollups.ts`) until all 3 cursors reach `completed`.
3. Update `/wrapped/[slug]` to read `WrappedDocument` by `slug` first; remove live 50,000-row raw `Scan` aggregation.

---

## 2.3 Shared Types, Services & Validation Schemas

### 2.3.1 `lib/wrapped/types.ts` — All 13 Slide Types & 7 Archetypes
```ts
export type WrappedPeriodKind = 'year' | 'quarter' | 'month' | 'custom';
export interface WrappedPeriod {
  key: string;        // '2026', '2026-Q4', '2026-12'
  kind: WrappedPeriodKind;
  label: string;      // '2026'
  startLagos: string; // '2026-01-01'
  endLagos: string;   // '2026-12-31'
  timezone: 'Africa/Lagos';
}

export type WrappedSlideKind =
  | 'cover'
  | 'total_scans'
  | 'top_qr'
  | 'peak_time'
  | 'top_places'
  | 'device_split'
  | 'streak'
  | 'leads'
  | 'archetype'
  | 'spotlight'
  | 'promo'
  | 'custom_text'
  | 'outro';

export type ArchetypeKey =
  | 'night_owl'        // >= 35% of scans between 20:00–03:59 WAT
  | 'early_bird'       // >= 35% of scans between 05:00–09:59 WAT
  | 'weekend_warrior'  // >= 45% of scans on Fri–Sun WAT
  | 'global_reach'     // >= 5 distinct countries meeting >= 5 scan privacy floor
  | 'local_hero'       // >= 80% of scans concentrated in 1 city/country & >= 50 scans
  | 'steady_climber'   // consistent multi-week growth / active streak >= 14 days
  | 'burst_launcher';  // deterministic fallback / high-concentration launch spike (>= 3 scans)

export interface ArchetypeResult {
  key: ArchetypeKey;
  title: string;
  tagline: string;
  /** Verbatim numeric evidence statements derived directly from metricsSnapshot */
  evidence: string[]; // e.g. ["42% of your 1,240 scans happened between 8 PM and 3 AM WAT"]
}
```

### 2.3.2 Exact 13 `WrappedSlide` Discriminated Union (`lib/wrapped/types.ts`)
Every slide shares `{ id: string; kind: WrappedSlideKind; eyebrow: string; headline: string; subcopy: string; visible: boolean; accentToken?: 'brand' | 'success' | 'warning' }` plus typed payload:
1. `cover`: `{ periodLabel: string; workspaceName: string; scope: 'workspace'|'platform'; generatedAt: string }`
2. `total_scans`: `{ totalScans: number; uniqueVisitors: number; repeatRatePct: number; activeItemsCount: number; yoyDeltaPct?: number | null }`
3. `top_qr`: `{ title: string; slug: string; sourceKind: string; scans: number; sharePct: number; runnerUps: Array<{ title: string; scans: number }> }`
4. `peak_time`: `{ peakDate: string; peakDateScans: number; peakHourLagos: number; peakHourLabel: string; peakDowLabel: string; hourlyProfile: number[] }`
5. `top_places`: `{ topCountry: { code: string; name: string; scans: number; pct: number } | null; cities: Array<{ city: string; country: string; scans: number }>; countriesCount: number; suppressedCount: number }`
6. `device_split`: `{ slices: Array<{ device: string; scans: number; pct: number }>; leader: string }`
7. `streak`: `{ longestStreakDays: number; streakStartDate: string; streakEndDate: string; activeDaysCount: number }`
8. `leads`: `{ totalLeads: number; vcardExchanges: number; mailSubscribes: number; storefrontOrders: number; conversionPct: number }`
9. `archetype`: `{ archetype: ArchetypeResult }`
10. `spotlight`: `{ featuredAccounts: Array<{ workspaceId: string; displayName: string; slug: string; blurb: string; consentVerifiedAt: string }> }` (strictly verified via `canFeatureAccountPublicly()` for scope `'wrapped_spotlight'`!)
11. `promo`: `{ promoCodeId: string; code: string; headline: string; badge: string; ctaLabel: string; ctaUrl: string }` (sourced via Workstream C `quote()`, zero hand-typed fake discounts)
12. `custom_text`: `{ body: string; ctaLabel?: string; ctaUrl?: string }` (admin-authored slide in Wrapped Studio)
13. `outro`: `{ shareSlug: string; canExportImage: boolean; analyticsUrl: string }`

### 2.3.3 Pure Composition Engine (`lib/wrapped/compose.ts`)
- Exports `composeWrappedDocument(input: ComposeWrappedInput): ComposedWrappedPayload`.
- **Rule-driven Threshold Omission (Exact Rules):**
  - **`totalScans < 3` (Honest 3-Slide Version):** Emits ONLY `['cover', 'total_scans', 'outro']`. Explicitly drops `top_qr`, `peak_time`, `top_places`, `device_split`, `streak`, `leads`, and `archetype` so we never fabricate an archetype or peak hour from 1–2 test scans.
  - **`totalScans >= 3`:**
    - `top_qr`: included if at least 1 source has `scans >= 1`.
    - `peak_time`: included only if `totalScans >= 3` AND `peakHourScans >= 2`.
    - `top_places`: enforces **strict `< 5` scan privacy floor** on BOTH cities AND countries (`countryScans >= 5`, `cityScans >= 5`). If zero countries reach `>= 5` scans, omits `top_places` completely. When `showLocationsPublic === false` on a public link, redacts `top_places` at serve-time (never stripped from owner's private preview).
    - `device_split`: included if `totalScans >= 3` and at least 1 known device.
    - `streak`: included only if `longestStreakDays >= 2`.
    - `leads`: included only if `totalLeads >= 1`.
    - `archetype`: evaluated via single data-driven `ARCHETYPE_RULES` table (`lib/wrapped/archetypes.ts`) in deterministic priority order matching Brief `J1`: **`global_reach` -> `night_owl` -> `early_bird` -> `weekend_warrior` -> `local_hero` -> `steady_climber` -> `burst_launcher`**, populating `evidence[]` with verbatim formatted numbers from `metricsSnapshot`.
    - `spotlight`: included only for `scope === 'platform'` when `featuredAccounts.length > 0` after filtering every candidate through `canFeatureAccountPublicly(consentRecord)` (`lib/consent/publicity.ts`).
    - `promo` / `custom_text`: included when configured in Admin Wrapped Studio; slide order honours studio ordering while pinning `cover` first and `outro` last.

### 2.3.4 Backfill & Worker Queue (`lib/wrapped/backfill.ts`, `lib/wrapped/worker.ts`)
- `runRollupBackfillBatch({ source, batchSize = 1000 })`: reads `RollupBackfillCursor`, fetches next `batchSize` rows ordered by `id > lastProcessedId`, buckets timestamps using `toLagosDateParts()` (`Africa/Lagos`), excludes bots via `isBotOrPrefetch`, upserts `DailyScanRollup`, and updates cursor inside a transaction. Idempotent and resumable.
- `processWrappedGenerationQueue({ limit = 25 })`: locks `queued` or retry-ready `failed` jobs (`nextRetryAt <= now`) via `FOR UPDATE SKIP LOCKED`, aggregates `DailyScanRollup` within `[periodStart, periodEnd]`, runs `composeWrappedDocument()`, creates immutable `WrappedDocument` (`version = maxVersion + 1`), marks job `completed`. On error, increments `attempts` with exponential backoff (`2^attempts * 30s`); moves to `dead_letter` once `attempts >= maxAttempts`.

### 2.3.5 Server-Side Share Image Renderer (`lib/wrapped/shareImage.tsx`)
- Uses Next.js built-in `next/og` (`ImageResponse` powered by Satori + resvg — zero extra native binaries needed!).
- Exports `renderWrappedShareImage(doc, { format: 'story' | 'square' | 'og', slideIndex?: number })`:
  - `story` (`1080×1920`, 9:16): Full vertical card with DynamicQR mark, period eyebrow, hero metric, archetype badge + 1 evidence line, and clean footer URL.
  - `square` (`1080×1080`, 1:1): Balanced grid card for Instagram/WhatsApp status/LinkedIn.
  - `og` (`1200×630`): Link preview card honoring `showLocationsPublic` redaction so private cities never leak into OG crawlers.
- Strictly uses DynamicQR semantic palette values (dark obsidian `#0A0D0A`, surface `#121612`, emerald brand `#34D399`, crisp ivory `#EEF0EA`).

### 2.3.6 Email `wrapped` Block Extension (`lib/email/composer.ts` — Canonical Shape Shared w/ `05`)
- Extend `EmailBlock` union in `lib/email/composer.ts` with:
  ```ts
  | {
      id: string;
      type: 'wrapped';
      wrappedId: string;
      mode: 'workspace' | 'per_recipient';
      variant: 'teaser' | 'stat-grid' | 'single-metric';
      metric?: string;
      periodLabel: string;
      ctaUrl: string;
      ctaLabel?: string;
      resolvedSnapshot?: {
        totalScans: number;
        uniqueVisitors: number;
        topLabel?: string;
        archetypeTitle?: string;
        highlightLabel?: string;
        highlightValue?: string;
      };
    }
  ```
- Table-based inline-styled HTML compiler renders all 3 variants cleanly across Gmail/Apple Mail/Outlook plus accurate plain-text fallback.

---

## 2.4 API Routes & Server Actions

| Route | Method | Auth / RBAC / Entitlement | Rate Limit | Behavior |
|---|---|---|---|---|
| `/api/wrapped` | `GET`, `POST` | `getCurrentUser()` + `can(actor, 'analytics:read')`; `POST` checks `wrapped_story` | 20 req/min | `GET`: lists workspace's `WrappedDocument` snapshots. `POST`: enqueues/generates a workspace Wrapped snapshot for `{ periodKey }` (idempotent on `workspaceId + periodKey + sourceRollupHash`). |
| `/api/wrapped/[id]/sharing` | `PATCH` | `getCurrentUser()` + `can(actor, 'pages:write')` + `checkEntitlement(actor, 'wrapped_public_and_email')` (Plus+) | 20 req/min | Updates `{ publicShareEnabled, showLocationsPublic, revoke?: boolean }`. Setting `revoke: true` sets `status = 'revoked'`, `publicShareEnabled = false`, `revokedAt = now()` so `/wrapped/[slug]` immediately returns HTTP `410 Gone`. |
| `/api/wrapped/[slug]/image` | `GET` | Public if `publicShareEnabled && status === 'published'`, else owner-only (`getCurrentUser()`); download button gated by `wrapped_share_images` (Pro+) | 30 req/min | Query `?format=story|square|og&slide=0`. Returns `410` if revoked, `404` if private/missing. Streams `image/png` with `Cache-Control: public, max-age=3600, immutable` (keyed by `version`). |
| `/api/admin/wrapped/backfill` | `POST`, `GET` | Platform Admin only | 5 req/min | `GET`: returns `RollupBackfillCursor` progress. `POST`: advances backfill chunk or resets cursor. |
| `/api/admin/wrapped/studio` | `POST` | Platform Admin only + `wrapped_platform_studio` | 20 req/min | Actions: `generate_platform`, `generate_all_workspaces` (enqueues `WrappedGenerationJob` batch), `publish`, `preview_as_workspace` (**writes `AuditLog` entry** `{ action: 'admin.wrapped.preview_workspace', actorId, targetWorkspaceId, periodKey }` before returning preview slides). |
| `/api/admin/wrapped/send-email` | `POST` | Platform Admin only + `email_blocks_per_recipient_wrapped` | 2 req/min | Enqueues `WrappedEmailDispatch` rows per active opted-in workspace owner (verifying `NewsletterSubscriber.status === 'active'`), referencing each owner's personal `WrappedDocument` snapshot. |
| `/api/cron/wrapped-worker` | `POST` | `Authorization: Bearer ${CRON_SECRET}` | Cron only | Drains `WrappedGenerationJob` and `WrappedEmailDispatch` queues in bounded batches (`25` per invocation). |
| `/wrapped/[slug]` | `GET` (SSR Page) | Snapshot lookup by `slug` | — | If `doc.status === 'revoked'` -> renders clean 410 page with HTTP status `410` (via route handler or custom status response + `noindex`). If `!doc.publicShareEnabled` and viewer is not workspace member -> `404`. Always sets `robots: { index: false, follow: false }` (`noindex, nofollow`). Strips `top_places` slide if `!doc.showLocationsPublic && !isWorkspaceMember`. |

---

## 2.5 UI Components, Responsive Mobile-First Spec & Accessibility

- **`components/WrappedStoryPlayer.tsx` (Full Production Upgrade):**
  - **Tap Zones:** Left 30% of story stage advances backward (`goPrev`), right 70% advances forward (`goNext`), excluding interactive buttons/links (`e.target.closest('button,a')`).
  - **Press-and-Hold Pause:** `onPointerDown` starts a 150ms hold timer setting `holdPaused = true` (pauses progress bar smoothly); `onPointerUp` / `onPointerCancel` / `onPointerLeave` resumes immediately.
  - **Swipe-Down & Escape Close:** Vertical pointer drag `> 90px` downward or `Escape` key invokes `onClose` (or navigates back to `/analytics` / workspace).
  - **Tab-Hidden Auto-Pause:** `document.addEventListener('visibilitychange', ...)` pauses timer while `document.hidden === true` and resumes cleanly when visible.
  - **Motion via `lib/motion.ts`:**
    - `total_scans` & `leads`: `countUp()` on primary metric.
    - `top_qr`, `peak_time`, `device_split`: `staggerIn()` on bars/rows and `drawPath()` on device ring SVG.
    - `archetype`: `enter(..., 'pop')` on badge + `staggerIn()` on verbatim `evidence[]` bullets.
    - `prefers-reduced-motion`: disables auto-advance timer by default (manual Next/Prev/Play still work), renders all metrics/bars/rings immediately at final values.
  - **WCAG 2.2.2 Compliance:** Visible persistent Pause/Resume button (`min-w-[44px] min-h-[44px]`), keyboard shortcuts (`ArrowLeft`, `ArrowRight`, `Space`, `Escape`), `aria-live="polite"` slide announcements, segmented progress bar where active bar fills smoothly over 6,000ms and freezes at exact elapsed fraction when paused.
  - **Share & Privacy Drawer (`<Dialog mobileSheet>`):** Owner sees toggles for `"Allow public link"` (default OFF, Plus+), `"Include city & country slide on public link"` (default OFF), `"Revoke link"` (marks `410 Gone`), plus 1-click download for **Story (9:16)** and **Square (1:1)** PNGs (Pro+; shows quiet upgrade prompt on Free).
- **`app/admin/wrapped/page.tsx` & `components/admin/WrappedStudioClient.tsx`:**
  - Scope picker (`Platform Wrapped` vs `All Workspaces Batch`), `WrappedPeriod` picker (`2026`, `2026-Q4`, custom Lagos dates), interactive slide list with enable/disable switches and drag/keyboard reorder, `custom_text` slide editor, Promo picker (bound to `PromoCode` C), Spotlight picker (only lists accounts with active `PublicityConsent` H), live 9:16 phone preview using `<WrappedStoryPlayer />`, `"Preview as workspace..."` searchable selector (triggers audit-logged preview), `"Backfill Rollups"` status meter, and `"Generate & Publish"` + `"Queue Personalized Email"` controls.
- **`components/WrappedDashboardCard.tsx`:**
  - Compact, dismissible card rendered on the owner Home dashboard when an unread published `WrappedDocument` exists (`localStorage` + user preference dismissal key `dqr_wrapped_dismissed_${doc.id}`), featuring total scans teaser, archetype chip, `"Open Story"` button, and `44×44px` dismiss `X`.
- **Viewports (320px–1280px):** At `320px`/`375px`/`440px`, story player fills `100dvh` edge-to-edge with `env(safe-area-inset-top/bottom)` padding; at `>=768px`, centers as a `420px × min(760px, 90dvh)` framed card with subtle backdrop and side prev/next buttons outside the frame.

---

## 2.6 Verification & Test Plan (Workstream J)
1. **Unit Tests (`tests/wrapped.test.ts` expanded):**
   - All 13 slide kinds compose cleanly when data thresholds are met.
   - `< 3` scans (`0`, `1`, `2`) produces exact 3-slide honest version (`cover`, `total_scans`, `outro`) with zero archetype/peak/location fabrication.
   - All 7 archetypes trigger deterministically on synthetic rollup fixtures and populate non-empty verbatim `evidence[]` strings matching exact input numbers.
   - Privacy floor `< 5` suppresses both countries AND cities with `1..4` scans while preserving `>= 5`.
   - `Africa/Lagos` boundary test: `2025-12-31T23:30:00Z` belongs to `2026` Wrapped, NOT `2025`.
   - `spotlight` slide rejects any candidate without active `PublicityConsent` (`wrapped_spotlight`).
   - Email `wrapped` block compiler tests all 3 variants (`teaser`, `stat-grid`, `single-metric`) for escaped HTML + plain-text output.
2. **Integration & Privacy Tests (`tests/wrapped-api.test.ts`):**
   - Newly generated `WrappedDocument` has `publicShareEnabled: false` and `showLocationsPublic: false`.
   - Unauthenticated `GET /wrapped/[slug]` returns `404` when `publicShareEnabled: false`, `200` with `X-Robots-Tag: noindex, nofollow` and redacted locations when `publicShareEnabled: true, showLocationsPublic: false`, and `410` after revocation.
   - `GET /api/wrapped/[slug]/image?format=story|square|og` returns valid PNG magic bytes (`89 50 4E 47`) at exact dimensions `1080×1920`, `1080×1080`, `1200×630`.
   - Admin `"preview as workspace X"` writes an `AuditLog` record; non-admin gets `403`.
   - Backfill idempotency: running `runRollupBackfillBatch` twice produces identical `DailyScanRollup` counts (zero double-counting).
   - Worker dead-letter: job failing 5 times transitions to `dead_letter`.
3. **Playwright Tests (`e2e/wrapped.spec.ts`):**
   - Verify tap left/right navigation, press-and-hold pauses progress bar, `Escape` closes, `prefers-reduced-motion` disables auto-advance, and `320×568` / `375×667` / `1280×800` layouts have zero overflow.

## 2.7 Commit Strategy (Workstream J)
1. `feat(wrapped): add WrappedDocument, RollupBackfillCursor, WrappedGenerationJob, and WrappedEmailDispatch Prisma models`
2. `feat(wrapped): implement 13-slide composer, 7 data-driven archetypes, <3/<5 thresholds, and Africa/Lagos bucketing`
3. `feat(wrapped): add idempotent rollup backfill, background generation queue, and Satori share image renderer`
4. `feat(wrapped): upgrade WrappedStoryPlayer with gestures, motion, WCAG 2.2.2, and snapshot /wrapped/[slug] with 410 revocation`
5. `feat(wrapped): add Email wrapped block, per-recipient send queue, Admin Wrapped Studio, and owner dashboard card`
6. `test(wrapped): add archetype, privacy floor, 410 revocation, backfill idempotency, and Playwright story tests`

---

# SECTION 3 — Workstream U & Appendix A: Unified Pages, 3-Step Create Flow & All 50 Templates

## 3.1 Current State & Audited Gaps

| File & Lines | Current State | Production Gap |
|---|---|---|
| `prisma/schema.prisma:109-116, 399-414, 452-453` | Page experiences are fragmented across **3 incompatible tables**: `LandingPage` (tied 1:1 to `QrLink`), `MicroSaasItem` (`menu`, `vcard`, etc. storing arbitrary `spec` JSON), and `DomainOrder.bioConfig` (JSON blob on domain registrar order). | No unified `Page` model with `kind` (8 kinds), `templateId`, `doc`, `publication`, `lookId`, `lookOverrides`, `domainId`, `seo`, `publicity`, `version`, or `PageVersion` history. |
| `lib/pages/templates.ts:1-131` | Defines all 50 Appendix A outlines (`PAGE_TEMPLATE_OUTLINES`) with verified counts (`link_in_bio: 8`, `digital_card: 7`, `storefront: 9`, `food: 7`, `services: 8`, `events: 6`, `community: 5`; `free: 14`, `pro: 18`, `plus: 12`, `ultra: 6`). | `createPageDocumentFromTemplate()` (`lines 110-131`) is a 2-block stub (`hero` + `contact` only!) that completely ignores `tpl.sections`, has zero style tags, zero required-slots metadata, and zero thumbnail generation pipeline. |
| `lib/page/config.ts:2-6` & `lib/page/schema.ts:1-92` | Legacy v1 schema only knows 6 templates (`LIVE_TEMPLATES = ["creator", "restaurant"]`) and 6 hardcoded color palettes. | Must be superseded by the unified `PageDocument` v2 schema while keeping a lossless converter (`lib/pages/migrateLegacy.ts`) for existing `LandingPage` rows. |
| Missing canonical routes & UI | Only legacy `/m/[slug]`, `/c/[slug]`, `/bio/[domain]`, `/page/[shortCode]` exist; no `/p/[slug]`, no `/pages` hub, no `/pages/new` 3-step create flow. | Need canonical `/p/[slug]` + custom-domain root resolution while keeping `/m/`, `/c/`, `/bio/`, `/page/` permanently live with zero URL breakage; need full `/pages` list view and full-screen 3-step Create Flow (`Template Picker` -> `Share Setup` -> `Studio Landing + Checklist`). |

---

## 3.2 Database & Prisma Schema Changes

Add unified `Page`, `PageVersion`, `PageCollection`, `PageCollectionRow`, and `PageAsset` models to `prisma/schema.prisma`:

```prisma
enum PageKind {
  link_in_bio
  digital_card
  business_profile
  storefront
  menu
  booking
  event
  landing
}
// Canonical collection kinds (`PageCollection.kind` in V): `menu_items | products | services | hours | links`
// Note: legacy/internal aliases `service_booking -> booking`, `event_promo -> event`, `community_hub -> landing`, `custom_landing -> landing` map cleanly during migration.

enum PagePublicationState {
  draft
  live_free
  live_extension
  paused_paywall
  live_paid
  archived
}

/// Unified Page entity (Workstreams U, V, Y, H, AD).
model Page {
  id                  String               @id @default(cuid())
  workspaceId         String               // User.id during personal-workspace phase
  createdById         String
  kind                PageKind
  title               String
  slug                String               // canonical slug for /p/[slug]
  slugFold            String               // lowercase folded slug for case-insensitive uniqueness
  templateId          String?              // Appendix A template id (e.g. 'tpl_jewellery_boutique') or null if blank

  // Unified PageDocument v2 JSON (strictly capped <= 512 KB on write)
  doc                 Json
  docVersion          Int                  @default(1) // optimistic concurrency version (V5)
  docSchemaVersion    Int                  @default(2)

  // Workstream Y: Free 30-day trial + publication lifecycle
  publicationState    PagePublicationState @default(draft)
  firstPublishedAt    DateTime?
  freeEndsAt          DateTime?
  extensionEndsAt     DateTime?
  extensionUsed       Boolean              @default(false)
  pausedAt            DateTime?
  archivedAt          DateTime?
  publishedDoc        Json?                // Frozen last-published PageDocument served on /p/[slug]
  publishedAt         DateTime?

  // Workstream AD: Publish-time Looks & overrides
  lookId              String               @default("look_signature")
  lookOverrides       Json?                // Validated LookOverrides JSON (colors, fontPair, radius, layoutVariants, customCss)
  detachedFromLookAt  DateTime?            // Non-null once Ultra owner performs one-way detach to Studio v2

  // Routing & Custom Domain binding
  customDomainId      String?
  customDomain        CustomDomain?        @relation(fields: [customDomainId], references: [id], onDelete: SetNull)
  isDomainRoot        Boolean              @default(false) // true -> serves at https://{customDomain}/
  linkedQrId          String?              @unique // Optional auto-provisioned QrLink.id

  // SEO & Publicity Consent (Workstream H)
  seo                 Json?                // { title, description, ogImageUrl, noIndex, faviconUrl }
  publicity           Json?                // PublicityConsentRecord { listedInDirectory, featuredInBroadcasts, grantedAt, withdrawnAt }

  // Onboarding checklist tracking (U1 Step 3)
  onboardingState     Json?                // { dismissed: boolean, completedSlots: string[] }

  // Non-breaking legacy bridges (never changes /m/, /c/, /bio/, /page/ URLs!)
  legacyLandingPageId String?              @unique
  legacyMicroSaasId   String?              @unique
  legacyDomainOrderId String?              @unique

  views30dCache       Int                  @default(0) // refreshed from DailyScanRollup
  createdAt           DateTime             @default(now())
  updatedAt           DateTime             @updatedAt

  versions            PageVersion[]
  collections         PageCollection[]
  assets              PageAsset[]

  @@unique([slugFold])
  @@unique([customDomainId, isDomainRoot]) // at most one root page per custom domain (partial index in raw SQL WHERE isDomainRoot = true)
  @@index([workspaceId, kind])
  @@index([workspaceId, publicationState])
  @@index([customDomainId])
}

model PageVersion {
  id            String   @id @default(cuid())
  pageId        String
  page          Page     @relation(fields: [pageId], references: [id], onDelete: Cascade)
  versionNumber Int
  label         String?  // e.g. "Published", "Before AI rewrite", "Manual snapshot"
  doc           Json
  lookId        String
  lookOverrides Json?
  createdById   String
  createdAt     DateTime @default(now())

  @@unique([pageId, versionNumber])
  @@index([pageId, createdAt])
}

/// Studio v2 CMS Collections (Plus/Ultra: studio_collections).
model PageCollection {
  id          String              @id @default(cuid())
  pageId      String
  page        Page                @relation(fields: [pageId], references: [id], onDelete: Cascade)
  workspaceId String
  name        String              // e.g. "Menu Items", "Services", "Team Members"
  slug        String
  fields      Json                // Array<{ key: string, label: string, type: 'text'|'number'|'price'|'image'|'url'|'boolean'|'tags' }>
  createdAt   DateTime            @default(now())
  updatedAt   DateTime            @updatedAt

  rows        PageCollectionRow[]

  @@unique([pageId, slug])
  @@index([workspaceId])
}

model PageCollectionRow {
  id           String         @id @default(cuid())
  collectionId String
  collection   PageCollection @relation(fields: [collectionId], references: [id], onDelete: Cascade)
  sortOrder    Int            @default(0)
  data         Json           // Record<fieldKey, unknown>
  published    Boolean        @default(true)
  createdAt    DateTime       @default(now())
  updatedAt    DateTime       @updatedAt

  @@index([collectionId, sortOrder])
}

/// Workspace-scoped uploaded media assets used in Studio v2 (replaces localStorage 'builder_assets').
model PageAsset {
  id          String   @id @default(cuid())
  workspaceId String
  pageId      String?
  page        Page?    @relation(fields: [pageId], references: [id], onDelete: SetNull)
  url         String
  mimeType    String   // 'image/webp' | 'image/png' | 'image/jpeg' | 'image/gif' (SVG rejected by Workstream F)
  sizeBytes   Int
  width       Int?
  height      Int?
  altText     String   @default("")
  createdAt   DateTime @default(now())

  @@index([workspaceId, createdAt])
  @@index([pageId])
}
```

### Zero-Downtime Migration Mapping Legacy Entities (Zero URL Breakage)
Create `lib/pages/migrateLegacy.ts` + idempotent script `scripts/migrate-legacy-pages.ts`:
1. **`LandingPage` -> `Page` (`kind: 'custom_landing'`):**
   - Copies `qrLink.userId -> workspaceId`, `qrLink.shortCode -> slug` (or `lp-${qrLink.shortCode}` if slug collides), converts `LandingPage.spec` (v1 `PageSchema` or v3 `DocSchema`) losslessly into `PageDocument` v2, sets `legacyLandingPageId = landingPage.id`, `publicationState = landingPage.published ? 'live_paid' : 'draft'`.
   - `/page/[shortCode]` continues serving cleanly by checking `Page` (`where: { legacyLandingPageId }`) first with fallback to `LandingPage.spec`.
2. **`MicroSaasItem` (`type === 'menu'`) -> `Page` (`kind: spec.catalogMode === 'restaurant' ? 'menu' : 'storefront'`):**
   - Sets `legacyMicroSaasId = item.id`, `lookId = 'look_signature'`, maps legacy `themePreset` + `accentColor` + `displayMode` into `lookOverrides` (AD7 lossless migration), preserves full catalog sections/items inside `doc.commerceData` AND mirrors into `PageCollection` (`slug: 'catalog'`).
   - **`/m/[slug]` URL NEVER CHANGES:** `app/m/[slug]/page.tsx` loads linked `Page` (if migrated) and renders `<LookRenderer />` around `MenuInteractiveView`, keeping `/m/[slug]` and `/m/[slug]/[orderRef]` 100% live forever.
3. **`MicroSaasItem` (`type === 'vcard'`) -> `Page` (`kind: 'digital_card'`):**
   - Sets `legacyMicroSaasId = item.id`, `lookId = 'look_classic'`, maps legacy `theme` + `accentColor` into `lookOverrides`, preserves all vCard contact/social/customLinks/showcase fields.
   - **`/c/[slug]` URL NEVER CHANGES:** `app/c/[slug]/page.tsx` loads linked `Page` and renders `<LookRenderer />` around `VCardInteractiveView`; `/api/vcard/[slug]/download` & `/exchange` stay intact.
4. **`DomainOrder` (`bioPageEnabled === true` or non-null `bioConfig`) -> `Page` (`kind: 'link_in_bio'`):**
   - Sets `legacyDomainOrderId = order.id`, `lookId = 'look_classic'`, populates `doc` from `bioConfig` + `desiredAlias@domainName`.
   - **`/bio/[domain]` URL NEVER CHANGES:** `app/bio/[domain]/page.tsx` resolves linked `Page` seamlessly.
5. **New Canonical Route `/p/[slug]` & Custom Domain Root:**
   - `app/p/[slug]/page.tsx` serves any unified `Page` where `publicationState ∈ {'live_free', 'live_extension', 'live_paid'}` (owner preview allowed for `draft`); renders neutral paused page for `paused_paywall` / `archived` (Workstream Y).
   - `middleware.ts` checks incoming `Host` header against verified `CustomDomain`: if `pathname === '/'` and domain has a `Page` with `isDomainRoot = true`, internally rewrites to `/p/${page.slug}` while preserving clean root URL in the browser bar!

---

## 3.3 Shared Types, Services & Validation Schemas

### 3.3.1 `lib/pages/slug.ts`
- Exports:
  - `normalizePageSlug(raw: string): string` (lowercase, strips diacritics, replaces whitespace/punctuation with `-`, collapses hyphens, length `3..60`, regex `/^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])?$/`).
  - `validatePageSlug(slug: string): { ok: boolean; error?: string }` — enforces `isReservedRootSlug(slug)` (`lib/short-url-reserved.ts` Workstream R) so no page slug can ever collide with app routes or reserved system paths.
  - `suggestAvailableSlugs(desired: string, existingFoldedSet: Set<string>): [string, string, string]` — deterministic generator returning **exactly 3** clean, non-reserved, available suggestions (e.g. `${base}-hq`, `${base}-ng`, `${base}-26`, or `${base}-${shortToken}`).

### 3.3.2 `lib/pages/templates.ts` (Upgraded Full 50-Template Hydrator)
- Upgrade `PageTemplateOutline` with:
  - `kind: PageKind`
  - `styleTags: ReadonlyArray<'minimal' | 'bold' | 'editorial' | 'dark' | 'light' | 'commerce'>`
  - `requiredSlots: ReadonlyArray<{ id: string; label: string; blockType: StudioBlockType; propPath: string }>` (drives Step 3 Studio onboarding checklist!)
  - `thumbnailPath: string` (`/thumbnails/templates/${id}.webp` generated in CI from real `PageRenderer`!)
  - `buildInitialDoc(params: { id: string; slug: string; title: string }): PageDocumentV2` — **NO MORE 2-BLOCK STUB!** Each of the 50 templates hydrates its exact `sections[]` into real typed Studio v2 blocks with realistic, editable placeholder copy flagged `placeholder: true` (caught by Studio Pre-Flight linter!).

### 3.3.3 CI Thumbnail Generation Pipeline (`scripts/generate-template-thumbnails.ts`)
- Runs in CI (`npm run thumbnails:templates` / GitHub Actions job when `lib/pages/templates.ts` or `lib/studio/PageRenderer.tsx` changes).
- Renders all 50 templates through the **exact same `PageRenderer`** component on an internal route `/internal/template-preview/[templateId]` at `390×824` (9:19 phone aspect ratio), captures via Playwright headless Chromium, encodes to WebP (`quality: 82`, `< 35 KB` each) into `public/thumbnails/templates/${tpl.id}.webp`, and writes `public/thumbnails/templates/manifest.json` with SHA-256 content hashes.
- CI contract test verifies all 50 `.webp` files exist, are non-empty, and match valid WebP magic bytes (`RIFF....WEBP`).

---

## 3.4 API Routes & Server Actions

| Route | Method | Auth / RBAC / Entitlement | Rate Limit | Behavior |
|---|---|---|---|---|
| `/api/pages` | `GET`, `POST` | `getCurrentUser()` + `can(actor, 'links:read')` / `can(actor, 'pages:write')` | 30 req/min | `GET`: lists workspace `Page` records with live `derivePublicationState(now, pub, tier)`, Y countdown days remaining, 30d views, kind, slug, domain, lookId. Supports `?kind=`, `?status=`, `?q=`, cursor pagination. `POST`: creates a draft `Page` from `{ templateId \| blank, title, slug, customDomainId?, isDomainRoot?, createLinkedQr?, qrStyle?, aiPrompt? }`. Checks `validatePageSlug()` + slug uniqueness (`409` with 3 suggestions on race collision) + template tier availability (drafts allowed on any template per Workstream Y/AD publish-time gating; publish enforces tier). |
| `/api/pages/check-slug` | `GET` | `getCurrentUser()` | 60 req/min | Query `?slug=...&domainId=...`. Debounced endpoint returning `{ available: boolean, normalized: string, reason?: 'reserved' | 'taken' | 'invalid', suggestions: [string, string, string] }`. |
| `/api/pages/[id]` | `GET`, `PATCH`, `DELETE` | `getCurrentUser()` + `can(actor, 'pages:write', { workspaceId })` | 60 req/min | Full CRUD for page metadata (`title`, `slug`, `seo`, `publicity`, `customDomainId`, `isDomainRoot`, `onboardingState`). Verifies workspace ownership (`404` on cross-workspace access). |
| `/api/pages/[id]/publish` | `POST` | `getCurrentUser()` + `can(actor, 'pages:write')` + `checkEntitlement(actor, 'pages_live', liveCount + 1)` + Workstream Y `FreePublishLedger` + Workstream AD Look tier check | 15 req/min | Body `{ mode: 'paid' | 'free_30d_trial' | 'extend_5d', lookId?, fallbackToFreeLook?: boolean, skipWarnings?: boolean }`. Runs Studio Pre-Flight gate (blocks on hard errors like broken links or >1MB budget), snapshots `PageVersion`, copies `doc` to `publishedDoc`, transitions `publicationState`, and returns live canonical URL + QR payload. |
| `/api/pages/[id]/duplicate` | `POST` | `getCurrentUser()` + `can(actor, 'pages:write')` | 15 req/min | Deep-clones `Page` + `PageCollection` + rows into a new draft with unique `${slug}-copy` slug. |

---

## 3.5 UI Components, Responsive Mobile-First Spec & Accessibility

### 3.5.1 Pages List View (`/pages` — U2)
- **`app/pages/page.tsx` + `components/pages/PagesListClient.tsx`:**
  - Header: `"Pages"` title, kind filter pills (`All`, `Link-in-bio`, `Digital card`, `Storefront`, `Menu`, `Services`, `Events`, `Community`), status filter (`All`, `Live`, `Draft`, `Trial`, `Paused`), search input, and primary `"+ New page"` CTA (`/pages/new`).
  - **Desktop (`>=768px`):** 3-column card grid (9:19 top thumbnail preview or live mini-frame, title, `/p/{slug}` or custom domain link, **kind chip**, **status chip**, **Workstream Y countdown chip** e.g. `"Free trial · 18 days left"` in `bg-warning/15 text-warning`, **30d views** metric from `DailyScanRollup`, and quick actions: `Edit in Studio`, `Copy link`, `Analytics`, `Share QR`, `⋮ Duplicate / Archive`).
  - **Mobile (`320px–767px`):** Dense vertical list rows (`min-h-[76px]`, 44×44px overflow menu button, thumbnail 44×76px on left, title + chips + 30d views in middle, zero horizontal scroll).

### 3.5.2 Full-Screen 3-Step Create Flow (`/pages/new` — U1)
Full-screen distraction-free wizard (`min-h-[100dvh] bg-background`) with top progress stepper (`1. Pick a template` -> `2. Share setup` -> `3. Studio`), `Escape`/Back confirm when dirty:

- **Step 1 — Template Picker (`components/pages/create/TemplatePickerStep.tsx`):**
  - Top bar: Search input (`"Search 50 templates..."`), Category pills (`All (50)`, `Link-in-bio (8)`, `Digital card (7)`, `Storefront (9)`, `Food & menus (7)`, `Services (8)`, `Events & promos (6)`, `Community (5)`), Style filter dropdown (`Minimal`, `Bold`, `Editorial`, `Dark`, `Light`, `Commerce`), Plan filter (`All`, `Free (14)`, `Pro (18)`, `Plus (12)`, `Ultra (6)`).
  - Hero quick-starts row:
    1. **`Start from scratch`** card (opens blank `PageDocument` v2 with selectable kind).
    2. **`Describe it with AI`** card (prompts user for 2-sentence business description -> calls `page_builder` agent AE to pick best template + hydrate blocks -> proceeds to Step 2).
  - **Template Grid:** 9:19 aspect-ratio phone preview cards (`aspect-[9/19]`) displaying CI-generated WebP thumbnails (`loading="lazy"`, `decoding="async"`), template name, category tag, and quiet tier pill (`Free` omitted for calm chrome; `Pro` / `Plus` / `Ultra` subtle badge).
  - **Hover (Desktop) / Tap (Mobile):** Reveals `Use template` + `Preview` actions. `Preview` opens `<Dialog mobileSheet size="xl">` rendering live interactive `PageRenderer` inside a phone/desktop toggle frame with `"Use this template"` sticky CTA.

- **Step 2 — Share Setup (`components/pages/create/ShareSetupStep.tsx`):**
  - Split layout (`lg:grid-cols-12`, stacked on mobile):
  - **Left (7 cols):**
    - Page title input (auto-generates initial slug).
    - **Domain selector** (`dynamicqr.io/p/` default + user's verified `CustomDomain` options; if user has no custom domain, renders a **quiet Plus custom-domain nudge** `"Use your own domain (e.g. menu.yourbrand.com) on Plus"` — single calm muted line, zero aggressive popup).
    - **Slug input** prefixed with `/p/` + debounced (`300ms`) call to `GET /api/pages/check-slug` showing live green check / reserved-word explanation (Workstream R) / taken state + **3 clickable suggestion chips**.
    - **Compact QR Studio accordion:** Color preset swatches, logo toggle (Pro+), frame caption, live scannability score badge from `evaluateQrScannability()` (`lib/qr/scannability.ts`).
  - **Right (5 cols):**
    - Live phone frame mockup with browser address bar displaying exact live URL (`https://dynamicqr.io/p/{slug}` or `https://{domain}/`) above a scaled `PageRenderer` preview of the chosen template + title.
  - Primary CTA: **`Create & Open Studio ->`** (`POST /api/pages` -> redirects to `/studio/${page.id}?onboarding=1`).

- **Step 3 — Studio Landing with Required-Slots Onboarding Checklist (`components/studio/OnboardingChecklistCard.tsx`):**
  - Floating non-blocking checklist card docked bottom-left of Studio (or collapsible pill on mobile `<768px`) listing the chosen template's `requiredSlots` (e.g., for `tpl_jewellery_boutique`: `1. Add brand logo & name`, `2. Replace hero cover photo`, `3. Add your first 3 products`, `4. Set WhatsApp order number`, `5. Preview & Publish`).
  - Clicking any slot selects and scrolls the exact target block on canvas and opens the corresponding Inspector field; completing a slot checks it off live via `onboardingState` and animates completion via `lib/motion.ts`.

---

## 3.6 Complete Appendix A Reference Table (All 50 Templates)

Exact verified counts: **50 total** | Categories: **Link-in-bio 8, Digital card 7, Storefront 9, Food 7, Services 8, Events 6, Community 5** | Tiers: **Free 14, Pro 18, Plus 12, Ultra 6**.

| # | Template ID | Name | Category | Kind | Min Tier | Default Look | Hydrated Section Blueprint (`sections[]`) | Required Onboarding Slots |
|---|---|---|---|---|---|---|---|---|
| 1 | `tpl_clean_links` | Clean Links | `link_in_bio` | `link_in_bio` | `free` | `look_classic` | `avatar_name`, `bio`, `link_list`, `social_row`, `footer` | Avatar/Name, Bio, Primary Link |
| 2 | `tpl_creator_hub` | Creator Hub | `link_in_bio` | `link_in_bio` | `pro` | `look_split` | `avatar_bio`, `featured_link`, `link_list`, `video`, `newsletter_form` | Profile, Featured Link, Mailing List |
| 3 | `tpl_musician_release` | Musician Release | `link_in_bio` | `link_in_bio` | `pro` | `look_midnight` | `cover_art`, `listen_buttons`, `tour_dates`, `merch_link`, `socials` | Cover Art, Streaming Links, Socials |
| 4 | `tpl_photographer_links` | Photographer Links | `link_in_bio` | `link_in_bio` | `pro` | `look_paper` | `hero`, `six_image_gallery`, `booking_button`, `socials` | Hero Title, 6-Image Gallery, Booking CTA |
| 5 | `tpl_podcast_home` | Podcast Home | `link_in_bio` | `link_in_bio` | `pro` | `look_compact` | `cover`, `latest_episodes`, `platform_buttons`, `subscribe_form` | Show Cover, Episode Links, Subscribe Form |
| 6 | `tpl_influencer_media_kit` | Influencer Media Kit | `link_in_bio` | `link_in_bio` | `plus` | `look_glass` | `hero`, `audience_stats`, `brand_work_gallery`, `rates_whatsapp`, `contact` | Audience Stats, Brand Gallery, WhatsApp Rates |
| 7 | `tpl_dj_mc_booking` | DJ and MC Booking | `link_in_bio` | `link_in_bio` | `plus` | `look_glass` | `hero`, `mixes_video`, `availability_countdown`, `whatsapp_booking`, `socials` | Mix Video, Availability Date, WhatsApp Booking |
| 8 | `tpl_launch_countdown` | Launch Countdown | `link_in_bio` | `link_in_bio` | `free` | `look_midnight` | `countdown`, `teaser_text`, `email_capture`, `socials` | Launch Date, Teaser Copy, Waitlist Form |
| 9 | `tpl_classic_card` | Classic Card | `digital_card` | `digital_card` | `free` | `look_classic` | `avatar`, `name_title`, `save_contact`, `call`, `whatsapp`, `email` | Full Name/Role, Phone/WhatsApp, Email |
| 10 | `tpl_executive_card` | Executive Card | `digital_card` | `digital_card` | `free` | `look_midnight` | `hero`, `save_vcard`, `about`, `links`, `location` | Executive Profile, vCard Fields, Office Address |
| 11 | `tpl_freelancer_card` | Freelancer Card | `digital_card` | `digital_card` | `pro` | `look_paper` | `card_header`, `services_list`, `portfolio_gallery`, `booking_button` | Profile, Services List, Portfolio Images |
| 12 | `tpl_sales_rep_card` | Sales Rep Card | `digital_card` | `digital_card` | `ultra` | `look_executive_gold` | `card_header`, `product_links`, `lead_form`, `regional_routing`, `calendar_link` | Rep Profile, Product Links, Lead Capture |
| 13 | `tpl_real_estate_agent` | Real Estate Agent | `digital_card` | `digital_card` | `plus` | `look_glass` | `card_header`, `listings_carousel`, `viewing_whatsapp`, `testimonials` | Agent Card, Listings Collection, WhatsApp |
| 14 | `tpl_team_directory` | Team Directory | `digital_card` | `digital_card` | `plus` | `look_split` | `company_hero`, `members_list`, `shared_contact`, `location` | Company Brand, Team Members Collection, Address |
| 15 | `tpl_event_badge_card` | Event Badge Card | `digital_card` | `digital_card` | `pro` | `look_badge` | `attendee_card`, `session_link`, `lead_exchange_form` | Attendee Details, Session URL, Lead Form |
| 16 | `tpl_mini_shop` | Mini Shop | `storefront` | `storefront` | `pro` | `look_showcase_grid` | `hero`, `six_product_grid`, `add_to_bag`, `order_whatsapp` | Store Name, 6 Products, WhatsApp Number |
| 17 | `tpl_jewellery_boutique` | Jewellery Boutique | `storefront` | `storefront` | `pro` | `look_signature` | `hero`, `collection_chips`, `product_cards`, `wishlist`, `brand_story`, `contact` | Brand Logo, Collections, Product Cards, WhatsApp |
| 18 | `tpl_fashion_lookbook` | Fashion Lookbook | `storefront` | `storefront` | `pro` | `look_lookbook` | `lookbook_gallery`, `product_cards`, `size_guide_faq`, `order_button` | Lookbook Photos, Products, Size Guide |
| 19 | `tpl_beauty_nails_studio` | Beauty and Nails Studio | `storefront` | `storefront` | `free` | `look_signature` | `hero`, `services_prices`, `product_row`, `booking_button` | Studio Name, Price List, Booking Link |
| 20 | `tpl_home_decor_store` | Home and Decor Store | `storefront` | `storefront` | `plus` | `look_editorial` | `hero`, `category_tiles`, `product_grid`, `delivery_info`, `faq` | Categories, Products, Delivery Terms |
| 21 | `tpl_pharmacy_wellness` | Pharmacy and Wellness | `storefront` | `storefront` | `plus` | `look_marketplace` | `hero`, `categories`, `product_list`, `delivery_zones`, `opening_hours` | Products, Delivery Zones, Opening Hours |
| 22 | `tpl_electronics_reseller` | Electronics Reseller | `storefront` | `storefront` | `plus` | `look_marketplace` | `hero`, `product_grid_specs`, `warranty_note`, `order_whatsapp` | Product Specs, Warranty Note, WhatsApp |
| 23 | `tpl_bookshop` | Bookshop | `storefront` | `storefront` | `free` | `look_catalogue_list` | `hero`, `featured_shelf`, `new_arrivals`, `newsletter`, `hours` | Bookshop Name, Book Shelf, Hours |
| 24 | `tpl_handmade_vendor` | Handmade Vendor | `storefront` | `storefront` | `pro` | `look_boutique_light` | `maker_story`, `product_grid`, `custom_order_form`, `reviews` | Maker Story, Products, Custom Order Form |
| 25 | `tpl_table_menu` | Table Menu | `food` | `menu` | `free` | `look_catalogue_list` | `header`, `menu_sections`, `allergen_note`, `hours`, `map_link` | Restaurant Name, Menu Sections, Opening Hours |
| 26 | `tpl_cafe_bakery` | Cafe and Bakery | `food` | `menu` | `free` | `look_signature` | `hero`, `menu`, `specials_carousel`, `hours`, `location` | Cafe Header, Menu, Daily Specials |
| 27 | `tpl_suya_grill_spot` | Suya and Grill Spot | `food` | `menu` | `pro` | `look_menu_first` | `hero`, `menu`, `combo_deals`, `order_whatsapp`, `location` | Grill Menu, Combos, WhatsApp Order Number |
| 28 | `tpl_time_based_restaurant` | Time-Based Restaurant | `food` | `menu` | `ultra` | `look_bold_poster` | `hero`, `time_bound_menus`, `reservations`, `gallery` | Breakfast/Lunch/Dinner Menus, Reservations |
| 29 | `tpl_bar_lounge` | Bar and Lounge | `food` | `menu` | `pro` | `look_lookbook` | `hero`, `drinks_menu`, `event_calendar`, `table_booking`, `dress_code` | Drinks Menu, Table Booking, Dress Code |
| 30 | `tpl_catering_service` | Catering Service | `food` | `menu` | `plus` | `look_editorial` | `hero`, `packages`, `tasting_booking`, `gallery`, `testimonials`, `quote_form` | Catering Packages, Gallery, Quote Form |
| 31 | `tpl_food_truck` | Food Truck | `food` | `menu` | `free` | `look_catalogue_list` | `todays_location`, `menu`, `weekly_schedule`, `socials` | Today's Spot, Menu Items, Schedule |
| 32 | `tpl_salon_booking` | Salon Booking | `services` | `service_booking` | `free` | `look_signature` | `services_prices`, `stylists`, `gallery`, `booking_button`, `hours` | Services & Prices, Booking CTA, Hours |
| 33 | `tpl_barber_shop` | Barber Shop | `services` | `service_booking` | `pro` | `look_showcase_grid` | `services`, `price_list`, `gallery`, `booking_button`, `location` | Cuts & Prices, Gallery, Location |
| 34 | `tpl_photographer_sessions` | Photographer Sessions | `services` | `service_booking` | `pro` | `look_boutique_light` | `session_categories`, `packages`, `availability`, `booking_form`, `gallery` | Packages, Booking Form, Portfolio |
| 35 | `tpl_fitness_trainer` | Fitness Trainer | `services` | `service_booking` | `free` | `look_signature` | `hero`, `programmes`, `transformations_gallery`, `pricing`, `whatsapp` | Programmes, Pricing, WhatsApp Contact |
| 36 | `tpl_tutor_lessons` | Tutor and Lessons | `services` | `service_booking` | `pro` | `look_boutique_light` | `hero`, `subjects`, `schedule`, `pricing`, `testimonials`, `enquiry_form` | Subjects, Schedule, Enquiry Form |
| 37 | `tpl_clinic_dentist` | Clinic or Dentist | `services` | `service_booking` | `plus` | `look_editorial` | `hero`, `services`, `doctors`, `hours`, `appointment_request`, `location` | Services, Doctors, Appointment Request |
| 38 | `tpl_auto_repair_wash` | Auto Repair and Car Wash | `services` | `service_booking` | `free` | `look_catalogue_list` | `services`, `price_list`, `booking`, `location`, `gallery` | Service List, Prices, Garage Map |
| 39 | `tpl_home_services` | Home Services | `services` | `service_booking` | `pro` | `look_showcase_grid` | `services`, `areas_served`, `quote_form`, `reviews`, `faq` | Services, Areas Served, Quote Form |
| 40 | `tpl_wedding_invite` | Wedding Invite | `events` | `event_promo` | `free` | `look_signature` | `couple_hero`, `countdown`, `schedule`, `venue_link`, `rsvp_form`, `gallery` | Couple Names, Wedding Date, Venue, RSVP |
| 41 | `tpl_conference_hub` | Conference Hub | `events` | `event_promo` | `ultra` | `look_bold_poster` | `hero`, `agenda`, `speakers`, `venue`, `ticket_button`, `sponsors` | Agenda Collection, Speakers, Tickets URL |
| 42 | `tpl_product_launch` | Product Launch | `events` | `event_promo` | `plus` | `look_glass_lux` | `hero`, `countdown`, `features`, `promo_block`, `email_capture` | Launch Date, Features, Email Waitlist |
| 43 | `tpl_seasonal_sale` | Seasonal Sale | `events` | `event_promo` | `ultra` | `look_bold_poster` | `announcement_bar`, `scheduled_promos`, `highlights`, `countdown`, `faq` | Sale Dates, Promo Highlights, Countdown |
| 44 | `tpl_concert_party_tickets` | Concert and Party Tickets | `events` | `event_promo` | `plus` | `look_glass_lux` | `hero`, `lineup`, `ticket_button`, `faq`, `venue` | Event Title, Lineup, Ticket Link, Venue |
| 45 | `tpl_birthday_fundraiser_rsvp` | Birthday or Fundraiser RSVP | `events` | `event_promo` | `free` | `look_signature` | `hero`, `details`, `rsvp_form`, `gift_links` | Event Details, RSVP Form, Gift/Donate Links |
| 46 | `tpl_church_ministry` | Church or Ministry | `community` | `community_hub` | `pro` | `look_boutique_light` | `hero`, `service_times`, `sermon_video`, `giving_links`, `events`, `prayer_form` | Service Times, Giving Links, Prayer Form |
| 47 | `tpl_school_academy` | School or Academy | `community` | `community_hub` | `plus` | `look_editorial` | `hero`, `programmes`, `admissions_steps`, `faq`, `enquiry_form`, `calendar` | Programmes, Admissions Steps, Enquiry Form |
| 48 | `tpl_ngo_donations` | NGO and Donations | `community` | `community_hub` | `pro` | `look_boutique_light` | `mission`, `impact_stats`, `project_gallery`, `donate_buttons`, `volunteer_form` | Mission, Donate Links, Volunteer Form |
| 49 | `tpl_estate_association` | Estate Association | `community` | `community_hub` | `ultra` | `look_bold_poster` | `notices`, `contacts_directory`, `payment_info`, `forms` | Notices, Estate Contacts, Dues Info |
| 50 | `tpl_multi_branch_directory` | Multi-Branch Directory | `community` | `community_hub` | `ultra` | `look_bold_poster` | `company_hero`, `branch_list`, `per_branch_hours`, `whatsapp`, `map_links` | Company Hero, Branches Collection, Map Links |

*Thumbnail artifact path convention for all 50 templates:* `/thumbnails/templates/{templateId}.webp` (e.g. `/thumbnails/templates/tpl_clean_links.webp`), generated in CI from `PageRenderer` at `390×824`.

## 3.7 Verification & Test Plan (Workstream U & Appendix A)
1. **Unit & Contract Tests (`tests/pages-templates.test.ts` expanded):**
   - Exact count `50`, exact category counts (`8/7/9/7/8/6/5`), exact tier counts (`14/18/12/6`), every `defaultLookId` exists in `LOOKS_CATALOG`.
   - Every single template's `buildInitialDoc()` validates cleanly against `PageDocumentV2Schema`, produces `>= tpl.sections.length` blocks (zero 2-block stubs!), and stays well under `512 KB`.
   - `validatePageSlug()` rejects every entry in `RESERVED_ROOT_SLUGS` (`admin`, `api`, `p`, `m`, `c`, `bio`, `analytics`, `wrapped`, etc.) and `suggestAvailableSlugs()` always returns 3 unique non-reserved slugs.
   - `migrateLegacy.ts` losslessly converts fixture `LandingPage` (v1 & v3), `MicroSaasItem` (`menu` & `vcard`), and `DomainOrder.bioConfig` without altering legacy route slugs.
   - CI thumbnail guard verifies all 50 `.webp` thumbnails exist with valid WebP headers.
2. **Integration & IDOR Tests (`tests/pages-api.test.ts`):**
   - Creating a page with a reserved slug -> `400`; duplicate slug -> `409` with 3 suggestions.
   - Cross-workspace `GET/PATCH/DELETE /api/pages/[id]` -> `404`.
   - Publishing on Free tier activates Workstream Y 30-day free trial (`live_free`), updates `FreePublishLedger`, and renders live at `GET /p/[slug]`; second Free business page publish returns `403` with upgrade prompt.
   - Legacy routes `/m/[slug]`, `/c/[slug]`, `/bio/[domain]`, `/page/[shortCode]` return `200` before AND after migration.
3. **Playwright E2E (`e2e/pages-create-flow.spec.ts`):**
   - Full 3-step Create flow across `320×568`, `375×667`, `440×956`, `1280×800`: filter templates by category & plan -> preview modal -> Step 2 slug conflict & suggestion pick -> Step 3 Studio opens with required-slots onboarding checklist.

## 3.8 Commit Strategy (Workstream U & Appendix A)
1. `feat(pages): add unified Page, PageVersion, PageCollection, PageCollectionRow, and PageAsset Prisma models`
2. `feat(pages): implement full 50 Appendix A template blueprints, slug validator/suggester, and lossless legacy migrator`
3. `feat(pages): add /api/pages/* CRUD/publish/check-slug endpoints, canonical /p/[slug] SSR route, and custom-domain root rewrite`
4. `feat(pages): build /pages list view and full-screen 3-step Create Flow (/pages/new) with CI WebP thumbnail generator`
5. `test(pages): add 50-template hydration, reserved-slug, legacy migration, IDOR, and Playwright 3-step flow tests`

---

# SECTION 4 — Workstream V: Page Studio v2

## 4.1 Current State & Audited Gaps

Direct audit of `components/builder/*`, `lib/builder/*`, `lib/page/*`, `components/PageEditor.tsx`, and `app/builder/[pageId]/page.tsx` uncovered the following critical defects:

| File & Lines | Current State | Production Gap |
|---|---|---|
| Three competing schemas & renderers (`lib/page/schema.ts`, `lib/builder/schema.ts`, `lib/pages/templates.ts`) | v1 `PageSchema` (`RenderPage`), v3 `DocSchema` (`RenderDoc`), and v2 `PageDocument` (no renderer) all coexist independently. | Must unify onto ONE canonical `PageDocument` v2 schema + ONE `BlockDefinition` registry (`lib/studio/blocks.ts`) + ONE `PageRenderer` (`lib/studio/PageRenderer.tsx`) shared across Studio, SSR `/p/[slug]`, previews, and CI thumbnails. |
| `app/builder/[pageId]/page.tsx:66-91, 97` | Hardcodes `"Yemuel Creative Studio"` (`founder@yemuel.io`, `@yemuel`, `14 Victoria Island, Lagos`, `₦150,000`) as fallback demo page when DB lookup misses, and checks admin via hardcoded `'oseghaleleonard39@gmail.com'`. | Must remove all hardcoded personal/studio fallback data (return `notFound()` for unknown page IDs or load clean neutral sample strictly for authenticated `/studio/demo`), and route auth/RBAC through `can(actor, 'pages:write')`. |
| `components/builder/RightInspector.tsx:152` | Renders competitor brand name **`Figma AI Copilot`** in the live UI! (Missed by `tests/no-competitors.test.ts`.) | Must purge `"Figma"` immediately, add `/Figma/i` and `RightInspector.tsx` to `tests/no-competitors.test.ts`, and rename to `"Page AI"`. |
| `components/builder/CanvasFrame.tsx:48-107, 248-256` & `CanvasOverlay.tsx:142` | Uses `iframeDoc.write()` + React `createPortal()` directly into the iframe DOM and polls bounding boxes every `200ms` via `setInterval(updateRects, 200)`. | Must move to an isolated same-origin `/studio/canvas` route inside `<iframe>` communicating strictly over typed `postMessage` (`CanvasHostMessage` / `CanvasFrameMessage`) with `ResizeObserver` / `MutationObserver` rect sync, smart alignment guides, and direct double-click inline text editing. |
| `lib/builder/render.tsx:292-330` | `qr` node renders a dummy dashed `"QR CODE"` box; `gallery`, `video`, `map`, `icon` fall through to empty `<div>`; no safe unknown-block placeholder; no 512KB doc size cap; no HTML/CSS allowlist sanitizer for Ultra Advanced CSS. | Must implement real QR SVG rendering, full block coverage, a non-crashing `UnknownBlockPlaceholder` card, strict `512 KB` byte cap, and strict CSS AST/allowlist sanitizer. |
| `components/builder/LeftPanel.tsx:48, 121-136, 386-405` | Only 3 tabs (`Layers`, `Add`, `Assets` stored in `localStorage` under `'builder_assets'`). | Must upgrade to `56px` icon rail + `280px` panel with 7 workspaces: **Layers** (ARIA `role="tree"` keyboard tree), **Add**, **Sections**, **Assets** (DB-backed `PageAsset`), **Data** (Collections spreadsheet + Workstream M CSV import), **Theme**, and **AI**. |
| `components/builder/RightInspector.tsx:313, 476` | Width `280px`, missing box-model widget, scrubbable unit inputs, `Behaviour` tab, `Data` binding tab, and Ultra `Advanced CSS`. | Must expand to `320px` Inspector with tabs: **Style** (visual margin/padding box-model, scrubbable numeric unit inputs, blue breakpoint override dots with click-to-reset), **Content**, **Behaviour** (links, actions, analytics event name, `lib/motion.ts` reveal preset), **Data** (collection field bindings), and **Advanced CSS** (Ultra only). |
| `components/builder/BuilderShell.tsx:131-147, 521` & `lib/builder/store.ts:40-42` | Top bar is `52–56px` without autosave status; `saveConflict` is unused dead state in `store.ts`; no 1.5s debounced autosave; no IndexedDB offline backup; AI mutates `draft` directly without diff review; `lib/builder/linter.ts` is NEVER called before publish and lacks alt-text/contrast/SEO/broken-link/1MB budget checks; no version history UI; mobile `<768px` lacks simplified Edit Mode. | Implement all V1–V7 specifications below completely. |

---

## 4.2 Database & Prisma Schema Changes

Page Studio v2 persists directly onto the unified tables defined in Section 3.2:
- `Page.doc` (`Json`, enforced `<= 524,288` bytes via `Buffer.byteLength(JSON.stringify(doc), 'utf8')`)
- `Page.docVersion` (`Int`, incremented atomically on every save via optimistic concurrency `WHERE id = $1 AND docVersion = $2`)
- `PageVersion` (auto-pruned on write to enforce exact plan retention limits from `ENTITLEMENTS[tier].studio_version_history`: **Free 3, Pro 10, Plus 30, Ultra 100**)
- `PageCollection` & `PageCollectionRow` (Plus/Ultra: `ENTITLEMENTS[tier].studio_collections`)
- `PageAsset` (replaces `localStorage.getItem('builder_assets')`)

---

## 4.3 Shared Types, Services & Validation Schemas

### 4.3.1 Unified `PageDocument` v2 Schema (`lib/studio/schema.ts`)
Reconciles `lib/builder/schema.ts` (responsive node tree + style tokens) and `lib/pages/templates.ts` (50 templates + high-level blocks) into ONE canonical document format:
```ts
export const MAX_PAGE_DOC_BYTES = 512 * 1024; // 512 KB hard cap

export const STUDIO_BLOCK_TYPES = [
  // Layout & Structural
  'section', 'stack', 'grid', 'card', 'divider', 'spacer', 'footer',
  // Content & Media
  'heading', 'text', 'badge', 'image', 'gallery', 'video', 'icon', 'map', 'qr',
  // Actions & Navigation
  'button', 'link_row', 'social_row', 'countdown', 'announcement_bar',
  // Commerce, Booking & Forms (Pro+ via studio_commerce_forms_motion)
  'catalog_grid', 'price_item', 'lead_form', 'newsletter_form', 'booking_cta', 'rsvp_form',
  // Social Proof & Info
  'accordion', 'testimonial', 'stats_row', 'contact_card', 'hours_card', 'promo_block',
  // Data-Bound Repeater (Plus+ via studio_collections)
  'collection_list',
] as const;
export type StudioBlockType = (typeof STUDIO_BLOCK_TYPES)[number];

export interface BlockMotionConfig {
  preset: 'none' | 'fade' | 'slideUp' | 'pop' | 'stagger';
  trigger: 'onLoad' | 'onScroll';
  delayMs?: number;
}

export interface StudioNode {
  id: string;                 // /^[a-z0-9_-]{4,32}$/
  type: StudioBlockType | string; // string allowed on read so unknown types safely hit UnknownBlockPlaceholder
  name?: string;
  parent: string | null;
  children: string[];
  locked?: boolean;
  placeholder?: boolean;      // flagged for Pre-Flight warning
  hidden?: Partial<Record<'mobile' | 'tablet' | 'desktop', boolean>>;
  style: {
    mobile: Style;            // allowlisted StyleSchema (same strict CSS vocabulary)
    tablet?: Partial<Style>;  // >= 768px overrides
    desktop?: Partial<Style>; // >= 1024px overrides
  };
  props: Record<string, unknown>;
  behaviour?: {
    href?: string;
    openInNewTab?: boolean;
    analyticsEvent?: string;
    motion?: BlockMotionConfig;
  };
  dataBinding?: {
    collectionSlug: string;
    fieldMap: Record<string, string>; // e.g. { title: 'name', price: 'price_ngn', imageUrl: 'photo' }
    filter?: { field: string; equals: string };
    limit?: number;
  };
}

export interface PageDocumentV2 {
  schemaVersion: 2;
  root: string;
  nodes: Record<string, StudioNode>;
  tokens: {
    colors: { bg: string; fg: string; accent: string; muted: string; surface: string; border: string; onAccent: string };
    fonts: { display: string; body: string; mono: string };
    radius: number;
    spacingUnit: number;
  };
  customCss?: string;         // Ultra-only sanitized scoped CSS (studio_custom_css), max 16 KB
  meta: {
    title: string;
    description: string;
    ogImageUrl?: string;
  };
  lockedDestinationUrl?: string; // preserved when page is attached to a QrLink
}
```

### 4.3.2 Single `BlockDefinition` Registry (`lib/studio/blocks.ts`)
- Exports `BLOCK_REGISTRY: Record<StudioBlockType, BlockDefinition>` where every block declares:
  - `type`, `label`, `category` (`layout | content | media | commerce | forms | data`), `icon`, `minTier` (`free | pro | plus | ultra`), `canContain: StudioBlockType[]`, `propSchema: z.ZodType`, `defaultProps`, `defaultStyle`, `inspectorFields`, and `render(ctx)`.
- Any block type not found in `BLOCK_REGISTRY` renders **`<UnknownBlockPlaceholder type={node.type} mode={mode} />`**:
  - In `editor` mode: muted bordered card showing `"Unsupported block type ({type}) — upgrade or remove"` with Delete action.
  - In `published` mode: renders `null` (never crashes visitor SSR!).

### 4.3.3 Strict HTML & CSS Allowlist Sanitizer (`lib/studio/sanitize.ts`)
- **Rich Text / Props Allowlist:** All text props are rendered as escaped React text nodes; optional inline markdown/formatted copy supports ONLY `<strong>`, `<em>`, `<u>`, `<br>`, `<a href="https://|mailto:|tel:" rel="noopener noreferrer">`. Strips `<script>`, `<iframe>`, `on*` handlers, `javascript:`, `data:` URIs.
- **Ultra Custom CSS Sanitizer (`sanitizeScopedCss(rawCss, scopeSelector)`):**
  - Rejects `@import`, `@charset`, `@namespace`, `expression(`, `behavior:`, `-moz-binding`, `javascript:`, `url(data:`, `url(http:` (allows `https://` CDN URLs only on background-image or blocks external `url()` completely unless allowlisted CDN host).
  - Parses rules with a lightweight CSS tokenizer and prefixes every selector with `.dqr-page-${pageId}` so custom CSS can NEVER leak into Studio chrome or global layout. Hard cap `16,384` bytes.

### 4.3.4 Single Shared `PageRenderer` (`lib/studio/PageRenderer.tsx`)
- Used identically across:
  1. Studio isolated canvas iframe (`/studio/canvas`)
  2. Public SSR route (`app/p/[slug]/page.tsx`) and legacy `/page/[shortCode]`
  3. Template Picker Preview modal (`Step 1`) & Share Setup phone frame (`Step 2`)
  4. CI WebP thumbnail generator (`scripts/generate-template-thumbnails.ts`)
- **Conditional `lib/motion.ts` Runtime on Published Pages (V7):**
  - Inspects `doc.nodes` at SSR time: `const hasMotion = Object.values(doc.nodes).some(n => n.behaviour?.motion && n.behaviour.motion.preset !== 'none')`.
  - If `hasMotion === false`: ships **ZERO** motion client JavaScript (`0 KB` overhead).
  - If `hasMotion === true`: mounts `<PageMotionHydrator />` which dynamically imports `lib/motion.ts` (`enter`, `staggerIn`), binds `IntersectionObserver` for `onScroll` nodes, and honours `prefersReducedMotion()` cleanly.

### 4.3.5 Typed `postMessage` Canvas Bridge (`lib/studio/bridge.ts`)
- Replaces direct `iframeDoc.write()` + `createPortal()` + `200ms` polling:
  - **Host -> Canvas (`CanvasHostMessage`):**
    - `{ type: 'STUDIO_SYNC_DOC', doc, collections, bp, mode, selection, customCss }`
    - `{ type: 'STUDIO_SELECT_NODE', nodeId }`
    - `{ type: 'STUDIO_START_INLINE_EDIT', nodeId }`
    - `{ type: 'STUDIO_SCROLL_TO_NODE', nodeId }`
  - **Canvas -> Host (`CanvasFrameMessage`):**
    - `{ type: 'CANVAS_READY' }`
    - `{ type: 'CANVAS_RECTS', rects: Record<string, NodeRect>, scrollY: number, docHeight: number }` (pushed via `ResizeObserver` + `MutationObserver` + passive `scroll` rAF throttle)
    - `{ type: 'CANVAS_SELECT', nodeId: string, shiftKey: boolean }`
    - `{ type: 'CANVAS_HOVER', nodeId: string | null }`
    - `{ type: 'CANVAS_INLINE_TEXT_COMMIT', nodeId: string, propKey: string, text: string }`
    - `{ type: 'CANVAS_GUIDES', guides: Array<{ axis: 'x'|'y', pos: number, kind: 'center'|'edge'|'spacing' }> }`
- Validates `event.origin === window.location.origin` on both sides before processing any message.

### 4.3.6 Command-Pattern Store, 1.5s Autosave & IndexedDB Offline Backup (`lib/studio/store.ts`, `lib/studio/offlineBackup.ts`)
- Command-pattern Zustand + Immer `produceWithPatches` stack (max 100 undo entries, labels displayed in Undo/Redo tooltips).
- **1.5s Debounced Autosave:** Subscribes to `doc` mutations -> writes immediately to IndexedDB (`dqr_studio_offline_v1`, keyed by `pageId`, storing `{ doc, docVersion, savedAt }`) -> schedules `1500ms` debounced `PATCH /api/pages/[id]/doc` with `If-Match: "${docVersion}"`.
- **Conflict Resolution (`409 Conflict`):** If another tab/member incremented `docVersion`, sets `saveState = 'conflict'` and opens a clean `<Dialog>` with 3 explicit choices: `Reload latest server version`, `Keep my local version (overwrite)`, or `Save my copy as duplicate page`.
- **Offline Recovery:** On load, compares IndexedDB `savedAt` & `docVersion` against server `updatedAt`; if unsynced offline edits exist, displays non-destructive banner `"Recovered unsaved offline changes from {time}"` with `Restore` / `Discard`.

### 4.3.7 Publish Quality Pre-Flight Gate (`lib/studio/preflight.ts`)
Upgrades `lib/builder/linter.ts` into a deterministic zero-AI pre-flight evaluator returning `{ pass: boolean, errors: PreflightIssue[], warnings: PreflightIssue[], stats: { estimatedBytes, imageCount, nodeCount } }`:
1. **Alt Text:** Every `image` / `gallery` item missing non-empty `alt` -> `warning` (with 1-click jump to block).
2. **WCAG AA Contrast Math:** Computes exact WCAG 2.1 relative luminance contrast ratio between resolved text `color` and ancestor `bg` (`>= 4.5:1` normal text, `>= 3.0:1` large text `>= 24px` or `>= 18.67px bold`) -> `error` when `< 3.0:1`, `warning` when `3.0–4.49:1`.
3. **SEO Title & Description:** Missing `meta.title` or `meta.description` -> `warning` (auto-fill button available).
4. **Broken / Invalid Links:** Any `button`/`link_row` with empty href, `"https://"`, non-http(s)/mailto/tel protocol, or rejected by `validateDestinationUrl()` (P) -> `error` (blocks publish).
5. **1 MB Page Weight Budget:** Sums `Buffer.byteLength(doc)` + compiled CSS + referenced `PageAsset.sizeBytes` (or `HEAD` estimate for external images); `> 1,048,576` bytes -> `error` (blocks publish with per-asset breakdown showing largest images to compress/remove).
6. **Placeholder Copy & Mobile Tap Targets / Overflow:** Retains `placeholder`, `< 44px` tap target, and `390/820/1280` overflow checks from `lib/builder/linter.ts`.

### 4.3.8 AI Prompt-to-Page, Rewrite & Translate Diff Engine (`lib/studio/aiDiff.ts`)
- Calls `page_builder` agent (AE) which NEVER mutates `Page.doc` directly!
- Supports 3 modes:
  1. `prompt_to_page`: generates full `PageDocumentV2` proposal from natural-language brief.
  2. `rewrite_copy`: rewrites selected block or full page copy (`tone: 'concise' | 'warm' | 'professional' | 'bold'`).
  3. `translate`: translates all text nodes/props (e.g. English <-> French, Yoruba, Hausa, Igbo, Pidgin, Spanish, Arabic) preserving URLs, prices, and layout styles.
- Computes structured block-level diff (`Array<{ nodeId, nodeName, changeType: 'added'|'modified'|'removed', beforeSummary, afterSummary }>`) rendered in a review bar where user accepts all, accepts per-block, or rejects — applying through a single Undo-able store `exec()` command.

---

## 4.4 API Routes & Server Actions

| Route | Method | Auth / RBAC / Entitlement | Rate Limit | Behavior |
|---|---|---|---|---|
| `/api/pages/[id]/doc` | `PATCH` | `getCurrentUser()` + `can(actor, 'pages:write', { workspaceId })` | 90 req/min | Validates `PageDocumentV2Schema`, asserts byte size `<= 512 KB`, sanitizes `customCss` (enforces `studio_custom_css` Ultra gate if non-empty), checks `If-Match` / `baseVersion === page.docVersion` (returns `409 Conflict` with latest server `{ doc, docVersion, updatedAt }` on mismatch), atomically increments `docVersion`. |
| `/api/pages/[id]/versions` | `GET`, `POST` | `getCurrentUser()` + `can(actor, 'pages:write')` | 30 req/min | `GET`: lists `PageVersion` snapshots up to tier limit (`3/10/30/100`). `POST`: creates named manual snapshot & prunes oldest versions exceeding `ENTITLEMENTS[tier].studio_version_history`. |
| `/api/pages/[id]/versions/[versionId]/restore` | `POST` | `getCurrentUser()` + `can(actor, 'pages:write')` | 15 req/min | Saves current `doc` as `"Before restore"` snapshot, restores target version into `Page.doc`, increments `docVersion`. |
| `/api/pages/[id]/collections` | `GET`, `POST` | `getCurrentUser()` + `can(actor, 'pages:write')` + `checkEntitlement(actor, 'studio_collections')` (Plus+) | 30 req/min | Lists or creates CMS `PageCollection` with typed field definitions. |
| `/api/pages/[id]/collections/[cid]/rows` | `GET`, `POST`, `PATCH`, `DELETE` | `getCurrentUser()` + `can(actor, 'pages:write')` + `studio_collections` | 60 req/min | Full spreadsheet row CRUD + batch reorder. |
| `/api/pages/[id]/collections/[cid]/import-csv` | `POST` | `getCurrentUser()` + `can(actor, 'pages:write')` + `studio_collections` + `bulk_import_rows_per_job` | 10 req/min | Reuses Workstream M CSV parser & column mapper to bulk-import rows into `PageCollectionRow` with dry-run preview & injection-safe sanitization. |
| `/api/pages/[id]/assets` | `GET`, `POST`, `DELETE` | `getCurrentUser()` + `can(actor, 'pages:write')` | 30 req/min | Persists uploaded images via Workstream F magic-byte/EXIF-stripped uploader (PNG/JPEG/WebP/GIF only, rejects SVG) into `PageAsset`. |
| `/api/pages/[id]/ai` | `POST` | `getCurrentUser()` + `can(actor, 'pages:write')` + `AiCredit` budget check | 10 req/min | Body `{ mode: 'prompt_to_page' | 'rewrite' | 'translate', prompt?, tone?, targetLang?, selectedNodeId? }`. Returns persisted AE `Proposal` + structured `diff[]` without writing `Page.doc`. |
| `/api/pages/[id]/preflight` | `POST` | `getCurrentUser()` + `can(actor, 'pages:write')` | 30 req/min | Runs server-side `runPreflightChecks(page, assets)` (including real `PageAsset.sizeBytes` 1MB weight budget & URL validation) and returns findings. |

---

## 4.5 UI Components, Responsive Mobile-First Spec & Accessibility

### 4.5.1 Desktop Studio Shell (`>=1024px`) — Exact Dimensions & Chrome
- **Top Bar (`52px` fixed height, `h-[52px] bg-surface-1 border-b border-border`):**
  - Left: Back arrow (`/pages`), editable inline Page Title, live Autosave indicator (`"Saved"` / `"Saving…"` / `"Offline backup"` / `"Conflict"`).
  - Center: Breakpoint switcher (`Mobile 390px [1]`, `Tablet 820px [2]`, `Desktop 1280px [3]`), Zoom dropdown (`50%`, `75%`, `100%`, `Fit`), Undo/Redo buttons with command label tooltips.
  - Right: `Version history` button (`3/10/30/100` badge), `Preview` toggle, `Save draft`, and primary `Publish` button (opens Pre-Flight Gate + Workstream Y/AD Look Picker Dialog!).
- **Left Icon Rail (`56px`, `w-14`) + Collapsible Left Panel (`280px`, `w-[280px]`):**
  1. **Layers:** WAI-ARIA `role="tree"` / `role="treeitem"` keyboard-navigable layer hierarchy (`ArrowUp`/`Down` move, `ArrowRight`/`Left` expand/collapse, `F2` rename, `Delete` remove, drag-to-reorder obeying `CAN_CONTAIN`).
  2. **Add:** Searchable categorized block palette from `BLOCK_REGISTRY` with tier lock tags (`Pro` / `Plus`) and click/drag-to-insert.
  3. **Sections:** Pre-built multi-block section recipes (Heroes, Pricing, Menus, Galleries, FAQs, Contact, Testimonials) that drop cleanly into `root`.
  4. **Assets:** Workspace `PageAsset` media library with drag-drop upload (Workstream F), alt-text editor, and 1-click insert.
  5. **Data:** Inline editable Collections spreadsheet (`PageCollection` / `PageCollectionRow`) with `"Add row"`, `"Add column"`, and **`"Import CSV"`** wizard reusing Workstream M.
  6. **Theme:** Global color token pickers (with live WCAG contrast badge!), font pairings, corner radius, spacing scale, and Look switcher.
  7. **AI:** Prompt-to-Page, Rewrite Copy, and Translate tools rendering side-by-side **Diff Acceptance Bar** (`Accept all` / `Accept selected` / `Discard`). Zero competitor names!
- **Center Canvas (`/studio/canvas` isolated `<iframe>`):**
  - Renders `PageRenderer` cleanly isolated from Studio CSS.
  - Overlay displays crisp selection handles (8-point resize + `Shift` lock ratio), live smart alignment guides (`center`, `edge`, `equal spacing`), floating quick toolbar (`Move up/down`, `Duplicate`, `Delete`), and double-click **inline text editing** directly on `heading`/`text`/`button` nodes.
- **Right Inspector (`320px`, `w-[320px] bg-surface-1 border-l border-border`):**
  - 5 clean tabs:
    1. **Style:** Visual interactive **box-model widget** (clickable/drag-scrubbable Top/Right/Bottom/Left Margin & Padding), **scrubbable numeric inputs** (pointer-drag horizontally on label/unit to scrub `px`/`%`/`em`, `Shift` for 10× step), typography, fill/border/radius/shadow, and **blue breakpoint override dots** (click dot to reset override to inherited Mobile/Tablet value).
    2. **Content:** Type-specific prop editors driven declaratively by `BLOCK_REGISTRY[node.type].inspectorFields`.
    3. **Behaviour:** Click action (`URL`, `WhatsApp`, `Tel`, `Mailto`, `Locked QR Destination`, `Scroll to section`), analytics event name, and `lib/motion.ts` reveal preset (`None`, `Fade`, `Slide up`, `Pop`, `Stagger` — Pro+).
    4. **Data:** Bind repeater/block properties to a `PageCollection` and map columns (`title -> name`, `price -> price`, `image -> photo_url` — Plus+).
    5. **CSS (Ultra):** Scoped CSS editor (`studio_custom_css`) with live sanitizer error feedback and `.dqr-page` scope preview; shows honest quiet upgrade banner on Free/Pro/Plus.

### 4.5.2 Phone Simplified Edit Mode (`<768px`: 320px / 375px / 440px)
- Desktop 3-pane Studio is replaced on viewports `< 768px` with a calm, touch-first **Simplified Edit Mode**:
  - `48px` top bar: Back, Page Title, Undo/Redo, `Publish`.
  - Full-width live preview canvas where tapping any block selects it and pops a **bottom sheet (`<Dialog mobileSheet>`)** with quick tabs: `Edit Content`, `Quick Style`, `Move Up / Down`, `Delete`.
  - Fixed bottom action bar (`min-h-[56px]` + safe-area inset): `+ Add Block`, `Theme`, `AI`, `Checklist`.
  - Explicit notice `"Switch to a larger screen for full multi-breakpoint layout & custom CSS."` Zero cramped 3-pane horizontal scrolling!

---

## 4.6 Verification & Test Plan (Workstream V)
1. **Unit Tests (`tests/studio-v2.test.ts`):**
   - `PageDocumentV2Schema` validates all 50 hydrated templates and rejects documents `> 512 KB`.
   - `PageRenderer` renders `UnknownBlockPlaceholder` for `{ type: 'legacy_unknown_v99' }` without throwing in editor mode and renders `null` in published mode.
   - `sanitizeScopedCss()` strips `@import`, `javascript:`, `expression()`, scopes every selector with `.dqr-page-${id}`, and rejects `> 16 KB`.
   - `runPreflightChecks()` catches missing alt text (warning), `< 3.0:1` contrast (error), empty/malicious URL (error), and `> 1 MB` combined weight (error).
   - Command-pattern store undo/redo maintains exact `doc` equality across 50 chained commands and preserves `lockedDestinationUrl` invariant.
   - `tests/no-competitors.test.ts` updated to scan `components/builder/RightInspector.tsx` and `/Figma/i`, asserting 0 matches; also asserts zero `"Yemuel Creative Studio"` in `app/builder/[pageId]/page.tsx`.
2. **Integration & Concurrency Tests (`tests/studio-api.test.ts`):**
   - Optimistic concurrency: concurrent `PATCH /api/pages/[id]/doc` with stale `baseVersion` returns `409 Conflict` with latest server payload.
   - Version retention: saving 6 versions on Free prunes oldest so exactly 3 remain; Pro keeps 10; Plus 30; Ultra 100.
   - Non-Ultra user sending non-empty `customCss` -> `403`.
   - Collections CSV import rejects formula injection and enforces tier `bulk_import_rows_per_job`.
   - Published SSR `/p/[slug]` with `motion: 'none'` loads zero `animejs` chunk; with `motion: 'slideUp'` hydrates `lib/motion.ts` and respects `prefers-reduced-motion`.
3. **Playwright E2E (`e2e/studio-v2.spec.ts`):**
   - Desktop `1280×800`: select block in `postMessage` iframe -> double-click inline edit -> scrub font size in 320px Inspector -> verify 1.5s autosave badge `"Saved"` -> run AI Rewrite -> review diff & click `Accept` -> Undo restores exact previous copy -> click `Publish` -> Pre-Flight catches broken link -> fix -> publish succeeds.
   - Mobile `375×667`: verifies Simplified Edit Mode bottom sheet opens on block tap, zero horizontal scroll, all controls `>= 44×44px`.

## 4.7 Commit Strategy (Workstream V)
1. `feat(studio): unify PageDocument v2 schema, BlockDefinition registry, CSS/HTML sanitizer, and shared PageRenderer`
2. `feat(studio): add isolated /studio/canvas postMessage bridge, command-pattern store, 1.5s autosave, conflict detection, and IndexedDB backup`
3. `feat(studio): build 52px top bar, 56px+280px 7-tab left rail (Layers/Add/Sections/Assets/Data/Theme/AI), and 320px Inspector`
4. `feat(studio): implement Phone Simplified Edit Mode, AI Diff review bar, Pre-Flight quality gate, Version History, and conditional motion runtime`
5. `fix(studio): remove hardcoded Yemuel Creative Studio demo fallback and Figma AI Copilot competitor string`
6. `test(studio): add sanitizer, preflight, 409 concurrency, version retention, and Playwright Studio E2E tests`

---

# SECTION 5 — Workstream AD & Appendix D: Looks & Capability Parity Contract

## 5.1 Current State & Audited Gaps

| File & Lines | Current State | Production Gap |
|---|---|---|
| `lib/looks/catalog.ts:7-58, 65-285` | Declares all 18 Appendix D Looks with exact tier counts (`8` vCard: 3 Free / 3 Pro / 1 Plus / 1 Ultra; `10` Storefront: 2 Free / 4 Pro / 3 Plus / 1 Ultra). | `REQUIRED_STOREFRONT_CAPABILITIES` (7) and `REQUIRED_VCARD_CAPABILITIES` (5) omit 7 real capabilities audited in `MenuInteractiveView.tsx` & `VCardInteractiveView.tsx`; zero CSS-variable token presets defined per Look. |
| `components/MenuInteractiveView.tsx:54-1808` | Hardcodes 4 legacy `CATALOG_THEMES` (`ink_ivory`, `obsidian_gold`, `rose_atelier`, `emerald_bistro`) and 1 fixed layout. Visitor cart/wishlist uses `dqr_cart_${storageScope}` & `dqr_wishlist_${storageScope}` (`lines 258-259`, already Look-independent!). | Does NOT accept Look token presets or layout variants (`header`, `collectionNav`, `defaultView`, `density`, `cart`); lacks explicit `open_status` indicator pill and visitor `share` button in its header controls; has no `<LookRenderer />` wrapper. |
| `components/VCardInteractiveView.tsx:40, 231, 728-787, 1018, 1133, 1225, 1513-1649` | Hardcodes 6 legacy `themeStyles` and 1 centered card layout. Contains competitor comments & internal tab key `'linktree'` (`lines 40, 231, 1018, 1133, 1225, 1513, 1515, 1649`). | Must purge `'linktree'` tab key/comments (rename to `'links'`), compose under `<LookRenderer />` with all 8 vCard layout/token variants without forking business logic, and persist visitor surface preference in Look-independent key `dqr_surface_${storageScope}`. |
| `components/PublishDraftBar.tsx` & Publish Dialogs | No Look Picker step exists before publishing a Storefront, Menu, Business Profile, or vCard. | Must wire Look Picker step with live owner-data preview into Publish dialog (Y/V5) with fallback-publish tier gating, plus tier customisation drawer (Free / Pro / Plus / Ultra + one-way detach to Studio v2). |
| `tests/looks-parity.test.ts:1-40` | Only checks static `supportedCapabilities` array on `LOOKS_CATALOG` objects in memory. | Must expand to a real DOM + Playwright **18-Look × 19-Capability Parity Matrix** verifying every required capability renders and works interactively across every Look! |

---

## 5.2 Complete Audited Capability Inventory (AD2)

Audited directly from `components/MenuInteractiveView.tsx` (1,808 lines) and `components/VCardInteractiveView.tsx` (2,145 lines). Every capability MUST be tagged with a canonical `data-capability="<key>"` attribute in the DOM so Playwright parity tests verify real runtime presence and operability across every Look:

| # | Capability Key | Surface | Audited Source (`file:line`) | Visitor / Owner | Required Behavior Across ALL Looks |
|---|---|---|---|---|---|
| 1 | `search` | Storefront / Menu | `MenuInteractiveView.tsx:782-793` | Visitor | Live case-insensitive filtering across item title, description, metaText, and tags when `showSearch !== false`. |
| 2 | `collections_nav` | Storefront / Menu | `MenuInteractiveView.tsx:1075-1206` | Visitor | Switch between `"All Categories"` and any section (`chips`, `tabs`, or `sidebar` variant per Look). |
| 3 | `tag_filter` | Storefront / Menu | `MenuInteractiveView.tsx:538-595` | Visitor | Filter items by dietary flags (`veg`/`gf`/`spicy`) or custom tags (`All Tags` + tag options). |
| 4 | `view_toggle` | Storefront / Menu | `MenuInteractiveView.tsx:493-534` | Visitor | Switch between `Cards` and `List` view (respecting Look's `defaultView` initial value). |
| 5 | `badges` | Storefront / Menu | `MenuInteractiveView.tsx:1430-1479` | Visitor | Render item badge (`Bestseller`, `NEW`), dietary chips, custom tag pills, and `Sold Out` state. |
| 6 | `spotlight` | Storefront / Menu | `MenuInteractiveView.tsx:815-1070` | Visitor | Featured showcase hero/card with multi-photo lineup switcher, wishlist toggle, and add-to-bag stepper. |
| 7 | `wishlist` | Storefront / Menu | `MenuInteractiveView.tsx:250-356, 630-641` | Visitor | Heart toggle on cards/spotlight + drawer tab persisted in Look-independent `dqr_wishlist_${storageScope}`. |
| 8 | `cart` | Storefront / Menu | `MenuInteractiveView.tsx:249-375, 642-664` | Visitor | Add/increment/decrement item quantities + live subtotal persisted in Look-independent `dqr_cart_${storageScope}`. |
| 9 | `order_bag_bar` | Storefront / Menu | `MenuInteractiveView.tsx:1243-1287` | Visitor | Persistent quick-access Bag & Wishlist bar/drawer/FAB (`variants.cart`: `bar` \| `drawer` \| `fab`) showing item count & total. |
| 10 | `whatsapp_handoff` | Storefront / Menu | `CartWishlistDrawer.tsx` + `MenuInteractiveView.tsx:150` | Visitor | Formatted order summary + server-persisted order receipt link (`/m/[slug]/[orderRef]`) dispatched to owner WhatsApp / optional email copy. |
| 11 | `orders_tracking` | Storefront / Menu | `MenuInteractiveView.tsx:189-218, 669-687` | Owner | Owner Orders badge (`pending`/`total`), `CatalogOrdersModal`, direct `/m/[slug]/[orderRef]` inspection & status updates. |
| 12 | `open_status` | Storefront / Menu | **Audit Gap -> Added in shared header slot** | Visitor | Deterministic `Open now` / `Closed · Opens {time}` pill computed from `spec.openingHours` in `Africa/Lagos` (or configured store timezone). |
| 13 | `inline_edit` | Storefront / Menu | `MenuInteractiveView.tsx:688-701` | Owner | Owner `"Inline Edit"` mode highlighting editable hero, spotlight, sections, and item cards directly on page. |
| 14 | `customize_page` | Storefront / Menu | `MenuInteractiveView.tsx:702-711` | Owner | Owner `"Customize Page"` action opening `CatalogFrontEditorModal` (and Look Customiser drawer). |
| 15 | `share` | Both (Storefront & vCard) | `VCardInteractiveView.tsx:877-887, 1153-1391` + **Added to Storefront header** | Visitor | Share sheet (`Copy link`, native Web Share API, social share channels, scannable QR). |
| 16 | `save_vcard` | vCard | `VCardInteractiveView.tsx:1008-1016` | Visitor | Primary CTA downloading RFC 6350 `.vcf` via `/api/vcard/[slug]/download`. |
| 17 | `lead_form` | vCard | `VCardInteractiveView.tsx:923-934, 1394-1477` | Visitor | `"Exchange Info"` modal submitting visitor contact details to `POST /api/vcard/[slug]/exchange`. |
| 18 | `scan_qr` | vCard | `VCardInteractiveView.tsx:1332-1351` | Visitor | Scannable QR modal/panel (`QRCodeSVG`) for instant phone-to-phone handoff (prominently surfaced on `look_badge`). |
| 19 | `light_dark_surface` | vCard | `VCardInteractiveView.tsx:888-903` | Visitor | Light/Dark surface toggle persisted in Look-independent `dqr_surface_${storageScope}`, respecting Look surface tokens with AA contrast. |

### Look-Independent Visitor State Storage Contract
Switching a page's `lookId` (e.g. from `look_signature` to `look_marketplace`, or `look_classic` to `look_glass`) MUST **NEVER** reset or orphan visitor browser state:
- Cart: `localStorage["dqr_cart_${slugOrId}"]`
- Wishlist: `localStorage["dqr_wishlist_${slugOrId}"]`
- vCard surface toggle: `localStorage["dqr_surface_${slugOrId}"]`
- View mode preference (visitor session override): `sessionStorage["dqr_view_${slugOrId}"]`
None of these keys include `lookId`.

---

## 5.3 Database & Prisma Schema Changes & Lossless Migration (AD7)

- Stored directly on `Page` (Section 3.2): `lookId String @default("look_signature")`, `lookOverrides Json?`, `detachedFromLookAt DateTime?`.
- Also mirrored into `MicroSaasItem.spec.lookId` and `MicroSaasItem.spec.lookOverrides` during the dual-read transition so existing `/m/[slug]` and `/c/[slug]` routes work seamlessly even before a full Page cutover.
- **Lossless Migration (`lib/looks/migrate.ts`):**
  - Existing Storefronts / Menus (`MicroSaasItem.type === 'menu'`):
    - Assigned `lookId: 'look_signature'` (exact visual parity baseline).
    - Preserves legacy `spec.themePreset` (`ink_ivory` | `obsidian_gold` | `rose_atelier` | `emerald_bistro`), `spec.accentColor`, and `spec.displayMode` into `lookOverrides: { legacyThemePreset, accentColor, defaultView }` so zero live storefronts change a single pixel on migration!
  - Existing vCards (`MicroSaasItem.type === 'vcard'`):
    - Assigned `lookId: 'look_classic'` (exact visual parity baseline).
    - Preserves legacy `spec.theme` (`minimal_dark` | `executive_white` | `emerald_luxe` | `sunset_glow` | `oceanic_blue` | `monochrome_slate`) and `spec.accentColor` into `lookOverrides: { legacyVcardTheme, accentColor }` so zero live vCards change visually on migration!

---

## 5.4 Shared Types, Services & Validation Schemas

### 5.4.1 Complete Appendix D Catalogue (`lib/looks/catalog.ts` Upgraded)
Every Look defines CSS custom property tokens (`--look-bg`, `--look-surface`, `--look-surface-2`, `--look-fg`, `--look-muted`, `--look-accent`, `--look-on-accent`, `--look-header-bg`, `--look-header-fg`, `--look-border`, `--look-radius-card`, `--look-radius-pill`, `--look-font-display`, `--look-font-body`, `--look-backdrop-blur`) AND layout variant flags consumed directly by `<LookRenderer />`:

#### All 8 vCard Looks (3 Free, 3 Pro, 1 Plus, 1 Ultra)
| # | Look ID | Name | Min Tier | Surface | Layout Variants (`header / actions / cardChrome`) | Token Signature |
|---|---|---|---|---|---|---|
| 1 | `look_classic` | Classic | `free` | `dark` | `band / stacked_dock / solid_elevated` | Today's default dark card (`#090A09` bg, `#121411` surface, `#34D399` accent, Inter/Sans) |
| 2 | `look_compact` | Compact | `free` | `adaptive` | `compact / inline_icon_row / tight_border` | Small horizontal header, dense single-row action bar, `16px` radii |
| 3 | `look_midnight` | Midnight | `free` | `dark` | `band / stacked_dock / accent_glow` | Deep obsidian `#07090D`, soft radial emerald/cyan glow behind avatar, subtle 1px border |
| 4 | `look_paper` | Paper | `pro` | `light` | `band / editorial_list / paper_rule` | Warm ivory `#F9F7F2`, ink `#161614`, Playfair Display serif name, hairline dividers |
| 5 | `look_split` | Split | `pro` | `adaptive` | `split / stacked_dock / overlap_card` | Full-bleed top cover photo (`220px`) with rounded profile card overlapping `-48px` upward |
| 6 | `look_badge` | Badge | `pro` | `dark` | `compact / badge_dock / lanyard_qr` | Conference-badge top slot notch, prominent inline scannable QR block at top of card |
| 7 | `look_glass` | Glass | `plus` | `adaptive` | `band / stacked_dock / frosted_glass` | Multi-stop mesh gradient backdrop + `backdrop-blur-xl` frosted translucent card surfaces |
| 8 | `look_executive_gold` | Executive Gold | `ultra` | `dark` | `poster / stacked_dock / metallic_monogram` | Matte charcoal `#0C0B09`, brushed gold `#D4AF37` accent & hairline border, monogram crest, Brand Kit aware |

#### All 10 Storefront / Business Profile / Menu Looks (2 Free, 4 Pro, 3 Plus, 1 Ultra)
| # | Look ID | Name | Applies To | Min Tier | Surface | Layout Variants (`header / collectionNav / defaultView / density / cart`) | Token Signature |
|---|---|---|---|---|---|---|---|
| 9 | `look_signature` | Signature | `storefront, business_profile, menu` | `free` | `adaptive` | `band / chips / cards / comfortable / bar` | Today's default: dark hero band `#11140F`, serif title, collection chips, cards or list |
| 10 | `look_catalogue_list` | Catalogue List | `storefront, business_profile, menu` | `free` | `light` | `compact / chips / list / compact / bar` | Crisp light `#F8F9F7`, list-first scannable rows with price aligned right |
| 11 | `look_boutique_light` | Boutique Light | `storefront, business_profile` | `pro` | `light` | `band / chips / cards / comfortable / drawer` | Airy `#FCFBF9`, generous whitespace, 4:5 large product imagery, quiet chrome |
| 12 | `look_lookbook` | Lookbook | `storefront, business_profile` | `pro` | `dark` | `poster / tabs / cards / comfortable / fab` | Full-bleed dark editorial `#0B0B0D`, tall aspect cards with subtle bottom gradient price/title overlay |
| 13 | `look_menu_first` | Menu First | `menu, storefront` | `pro` | `light` | `compact / tabs / list / compact / bar` | Warm linen `#F7F5EF`, sticky horizontal section tabs, bold price-forward dish rows |
| 14 | `look_showcase_grid` | Showcase Grid | `storefront, business_profile` | `pro` | `adaptive` | `compact / chips / cards / compact / bar` | Uniform 2-col mobile / 4-col desktop dense card grid with high-contrast promo/stock badges |
| 15 | `look_editorial` | Editorial | `storefront, business_profile` | `plus` | `light` | `split / tabs / cards / comfortable / drawer` | Magazine split hero + spotlight story band + horizontal scrolling collection shelves |
| 16 | `look_marketplace` | Marketplace | `storefront, business_profile` | `plus` | `light` | `compact / sidebar / cards / compact / drawer` | Desktop left filter sidebar (collections + tags + price sort), dense multi-collection cards |
| 17 | `look_glass_lux` | Glass Lux | `storefront, business_profile` | `plus` | `dark` | `band / chips / cards / comfortable / fab` | Deep gradient canvas with frosted `backdrop-blur-lg` panels & floating bag FAB |
| 18 | `look_bold_poster` | Bold Poster | `storefront, business_profile` | `ultra` | `dark` | `poster / tabs / cards / comfortable / fab` | Oversized display type, high-contrast color blocks, `lib/motion.ts` scroll reveal (`prefers-reduced-motion` aware) |

### 5.4.2 Tier Customisation Scope & Validation (`lib/looks/overrides.ts`)
Strictly enforced on both client UI and server `PATCH /api/pages/[id]/look` via `ENTITLEMENTS[effectiveTier]`:
- **Free:** Accent color + surface toggle (light/dark where adaptive) only; restricted to 3 Free vCard Looks & 2 Free Storefront Looks (`looks_vcard_count: 3`, `looks_business_count: 2`).
- **Pro (`looks_fonts_corners: true`):** Unlocks 6 vCard / 6 Storefront Looks + **Font pair** (`Sans`, `Editorial Serif`, `Modern Grotesk`, `Mono`) + **Corner radius** (`sharp 4px`, `soft 12px`, `rounded 24px`).
- **Plus (`looks_layout_variants: true`):** Unlocks 7 vCard / 9 Storefront Looks + **Layout variant overrides** (mix-and-match `header`, `collectionNav`, `defaultView`, `density`, `cart` independently of the base Look!).
- **Ultra (`looks_token_editor_detach: true`):** Unlocks all 8 vCard / 10 Storefront Looks + **Full CSS token editor** (all 12 `--look-*` variables) + **One-Way Detach to Studio v2** (`detachLookToStudioDoc(page)`):
  - Converts the Look + all live storefront/vCard data into an explicit, editable `PageDocumentV2` node tree, snapshots a `PageVersion` (`"Before detach from Look"`), and sets `detachedFromLookAt = now()`.
  - Clearly warns owner in confirmation `<Dialog>` that detaching is one-way (reversible only by restoring the pre-detach `PageVersion` snapshot).

---

## 5.5 API Routes & Server Actions

| Route | Method | Auth / RBAC / Entitlement | Rate Limit | Behavior |
|---|---|---|---|---|
| `/api/pages/[id]/look` | `PATCH` | `getCurrentUser()` + `can(actor, 'pages:write')` | 30 req/min | Saves `{ lookId, lookOverrides }` onto draft `Page` (any Look can be previewed in draft; server validates override schema and marks `requiresUpgradeTier` if Look or overrides exceed current plan). |
| `/api/pages/[id]/detach-look` | `POST` | `getCurrentUser()` + `can(actor, 'pages:write')` + `checkEntitlement(actor, 'looks_token_editor_detach')` (Ultra) | 5 req/min | Runs `detachLookToStudioDoc(page)`, snapshots `PageVersion`, writes `doc` + `detachedFromLookAt = now()`, redirects to `/studio/${page.id}`. |
| `/api/pages/[id]/publish` (AD integration) | `POST` | `getCurrentUser()` + `can(actor, 'pages:write')` + Look tier gate | 15 req/min | If selected `lookId` or `lookOverrides` exceeds `effectiveTier`: (a) when `fallbackToFreeLook: true` -> publishes cleanly using `look_signature` (storefront/menu) or `look_classic` (vCard) while keeping the desired premium Look saved on draft; (b) otherwise returns `403` with `{ code: 'LOOK_TIER_REQUIRED', requiredTier, fallbackLookId }` so Publish dialog offers `"Publish with {Signature|Classic} instead"` OR `"Upgrade to {Plan}"`. |

---

## 5.6 UI Components, Responsive Mobile-First Spec & Accessibility

### 5.6.1 `<LookRenderer />` Architecture (`components/looks/LookRenderer.tsx`)
**CRITICAL ARCHITECTURAL RULE — ZERO LOGIC FORKING:**
- `<LookRenderer />` NEVER duplicates cart math, wishlist persistence, search filtering, tag filtering, WhatsApp order serialization, vCard `.vcf` download, or lead exchange logic!
- Instead, `<LookRenderer lookId={...} lookOverrides={...} target="storefront" | "vcard" data={...} />`:
  1. Resolves the `LookDefinition` from `LOOKS_CATALOG` + merges validated `lookOverrides` into a deterministic CSS custom-property map (`style={{ '--look-bg': ..., '--look-surface': ..., ... }}`) and `data-look-id`, `data-look-header`, `data-look-nav`, `data-look-density`, `data-look-cart` attributes on a single scoped wrapper `<div className="dqr-look-root" ...>`.
  2. Passes `lookVariant` (`header`, `collectionNav`, `defaultView`, `density`, `cart`, `surface`, `motionEnabled`) directly as props into the **single refactored `MenuInteractiveView`** (for `storefront`/`menu`/`business_profile`) or **single refactored `VCardInteractiveView`** (for `digital_card`).
  3. Inside `MenuInteractiveView` & `VCardInteractiveView`, small presentational layout slots (e.g., `<StorefrontHeader variant={lookVariant.header} />`, `<CollectionsNav variant={lookVariant.collectionNav} />`, `<OrderBagChrome variant={lookVariant.cart} />`, `<VCardHero variant={lookVariant.header} />`) read `--look-*` CSS variables and render the exact same stateful handlers, hooks, and `data-capability="..."` elements!
  4. On `look_bold_poster`, conditionally invokes `lib/motion.ts` `staggerIn` on scroll when `!prefersReducedMotion()`.

### 5.6.2 Publish-Time Look Picker Step (`components/looks/PublishLookPickerStep.tsx`)
Wired directly into the Publish `<Dialog mobileSheet size="xl">` (shared by Workstreams Y, V5, and `/m/` / `/c/` editors):
- **Split View (Desktop) / Stacked Preview + Horizontal Strip (Mobile 320px–767px):**
  - Left/Top: Filterable grid of applicable Looks (8 for vCard, 10 for Storefront/Menu) with tier badges (`Pro`, `Plus`, `Ultra`), active selection ring (`ring-2 ring-brand`), and compact **Customise** drawer gated cleanly by tier (`Free`: accent color; `Pro`: fonts + corners; `Plus`: layout variant selectors; `Ultra`: full token editor + `"Detach to Studio v2"`).
  - Right/Bottom: **Live Owner-Data Preview** rendering `<LookRenderer />` with the owner's **actual** products, logo, prices, bio, and links (never fake lorem ipsum!).
  - **Fallback-Publish Tier Gating (Exact AD4 / Y 2-Button Contract):** If the owner previews a Pro/Plus/Ultra Look while on a lower tier:
    - Shows one calm inline line: **`"Publishing with {Signature|Classic}. {Look} is included in {Tier}."`** plus a quiet `"See plans"` text link (zero dead-end wall, zero 3rd button!).
    - **Keeps the normal two buttons from Y:** primary button keeps its exact label (**`Publish`** / **`Publish free for 30 days`**) and publishes with the last allowed Look while keeping the locked Look saved in draft; secondary button stays **`Save draft`**.

### 5.6.3 Responsive & Accessibility Spec
- **320px / 375px / 440px:** Every Look adapts `sidebar` nav (`look_marketplace`) cleanly to a collapsible Filter Sheet on `<768px`, keeps `order_bag_bar` / `fab` above `env(safe-area-inset-bottom)`, enforces `>= 44×44px` touch targets on all action buttons, and maintains `0px` horizontal overflow.
- **WCAG AA Contrast:** Every Look's default `--look-fg` / `--look-bg` and `--look-on-accent` / `--look-accent` pair is mathematically verified `>= 4.5:1` (`>= 3.0:1` large display text) in automated tests.
- **Zero Competitor Strings:** Remove all 8 occurrences of `'linktree'` / `'Linktree'` in `components/VCardInteractiveView.tsx:40, 231, 1018, 1133, 1225, 1513, 1515, 1649` (rename tab state to `'actions' | 'links' | 'profile'`).

---

## 5.7 Verification & Test Plan (Workstream AD & Appendix D)
1. **Unit & Contract Tests (`tests/looks-parity.test.ts` expanded):**
   - Verifies exact 18 Looks (`8` vCard + `10` Storefront), exact tier counts (`3/3/1/1` and `2/4/3/1`).
   - Verifies all 19 audited capability keys are mapped and satisfied by every Look in its target class.
   - Verifies WCAG AA contrast ratio (`>= 4.5:1`) for all 18 Looks' default CSS token palettes (both light and dark adaptive states).
   - Verifies `validateLookOverrides(tier, overrides)` rejects font/corner overrides on Free, rejects layout variant overrides on Free/Pro, rejects full token overrides/detach on Free/Pro/Plus, and permits all on Ultra.
   - Verifies `migrateLegacyStorefrontToLook()` -> `look_signature` and `migrateLegacyVcardToLook()` -> `look_classic` preserve 100% of legacy theme & accent fields in `lookOverrides`.
   - Verifies `detachLookToStudioDoc()` produces a valid `PageDocumentV2` (`<= 512 KB`) containing all items/links.
2. **Playwright 18-Look × 19-Capability Parity Matrix (`e2e/looks-parity-matrix.spec.ts`):**
   - Parameterized test iterating over **all 10 Storefront Looks** against a seeded storefront fixture at `375×667` AND `1280×800`:
     - Asserts zero horizontal overflow (`scrollWidth <= clientWidth`).
     - Verifies presence & live interactivity of every required storefront capability via `[data-capability="..."]`: `search` filters items, `collections_nav` switches category, `tag_filter` narrows items, `view_toggle` flips cards/list, `badges` visible, `spotlight` adds to bag, `wishlist` persists across Look switch, `cart` increments quantity and persists across Look switch (`dqr_cart_*`), `order_bag_bar` opens drawer, `whatsapp_handoff` generates valid `wa.me` URL, `open_status` pill renders, `share` opens modal; owner session verifies `orders_tracking`, `inline_edit`, `customize_page`.
   - Parameterized test iterating over **all 8 vCard Looks** against a seeded vCard fixture at `375×667` AND `1280×800`:
     - Verifies presence & live interactivity of `save_vcard` (`.vcf` `200`), `share`, `lead_form` modal submit, `scan_qr` SVG rendered, `light_dark_surface` toggle persists across Look switch (`dqr_surface_*`), direct channels, featured links, and showcase cards.
   - Verifies Publish Dialog Look Picker fallback-publish flow for a Free user selecting `look_lookbook` -> clicks `"Publish with Signature"` -> page publishes live with `look_signature`.

## 5.8 Commit Strategy (Workstream AD & Appendix D)
1. `feat(looks): expand capability inventory (19 capabilities), CSS token presets for all 18 Appendix D Looks, and tier override validator`
2. `feat(looks): implement LookRenderer and refactor MenuInteractiveView & VCardInteractiveView to consume Look tokens/variants without forking logic`
3. `fix(vcard): add open_status & storefront share capabilities and purge legacy 'linktree' identifiers/comments from VCardInteractiveView`
4. `feat(looks): add Publish-time Look Picker with live owner-data preview, fallback-publish tier gating, lossless migration, and Ultra one-way detach`
5. `test(looks): add AA contrast contract tests, tier override tests, and Playwright 18-Look x 19-Capability parity matrix`


---

## Deep Brief Line-by-Line Spec Lock (Pass 2 — `T, J, U, V, AD, App A, App D`)

> Locked against `brief_extracted.txt` lines `330–414`, `1053–1231`, `1561–1626`, & `1899–2010`. These exact specs supersede any looser wording earlier in this file.

- **T (Analytics Hub, `L1053–1094`):**
  - Remove duplicate `"Analytics Hub"` entry from Platform sidebar group alongside `Campaign Analyst`.
  - Query schema: `compare: 'none' | 'previous_period' | 'last_year'`, `range` adds `'custom'` (`customFrom`/`customTo`), `scope.kind` adds `'tag' | 'campaign'`.
  - UI: KPI strip includes `Top day`, `Top location`, `Top device`; card metric selector (`Engagements, Unique visitors, Scans, Leads`); Location table pagination + choropleth `0-to-max` legend; Referrers **grouped vertical bars (current vs previous)** gated to Pro+ (`analytics_location_heatmap`); `PUT /api/analytics/layout` gated to Ultra; sample states shown for **both zero-scan empty AND tier-locked cards**; mobile `"Filters"` sheet keeps date range visible; colour-blind-safe series with distinct dash/marker patterns.
  - Tests: query validator unit test, modal & hub return identical numbers for same scope, `axe` pass + table alternative present for every chart.
- **J (Wrapped, `L330–414`):**
  - Canonical `ArchetypeKey` in `lib/wrapped/archetypes.ts` (`ARCHETYPE_RULES`): `global_reach -> night_owl -> early_bird -> weekend_warrior -> local_hero -> steady_climber -> burst_launcher`.
  - Missing `WrappedSlide` fields: `total_scans.previousValue`, `streak.currentDays`, `leads.broadcastsSent` & `deliveryRatePct`, `custom_text.mediaAssetId?`, `outro.ctaLabel` & `ctaHref`.
  - `WrappedDocument` adds `themeJson` (`{ palette: { bg: [string,string]; accent; text }, motion }`), `timezone`, `sourceWatermark`, `hideLabelsPublic Boolean @default(false)` (redacts QR titles/slugs on public view & share images when `true && !isOwner`).
  - Cron triggers: `0 2 1 * *` (monthly) & `0 3 1 1 *` (annual).
  - Viewer: `aria-valuenow`/`valuemin`/`valuemax` on active progress segment, `role="region" aria-label={slide.headline}`, real HTML text numbers, preload next slide media, rotating gradient backdrop, final `outro` buttons (**Share, Download image, Replay, CTA**). `next/og` renders both **`1200×630`** (OG) and **`1080×1920`** (vertical story) PNGs + `noindex, nofollow`.
  - Sharing: `regenerateSlug: true` (`410` old slug), `hideLabels` toggle, `navigator.share` on mobile + copy/download fallbacks, never expose lead emails/names.
  - Email dispatch: per-recipient sends strictly to registered `User`/workspace subscribers (`userId IS NOT NULL`), falls back to generic platform recap, pre-renders PNGs in queue respecting Gmail SMTP limits; tests assert sanitiser pass, `alt` text, plain-text fallback, and byte-for-byte `BroadcastSnapshot` match.
  - Admin Studio: platform scope exposes aggregate-only stats; dashboard card title `"Your {period} Wrapped"`; owner notification email `"Your {period} Wrapped is ready"`.
  - Tests: `one-QR workspace`, `ties`, `DST boundary`, `previousValue: null`, zero raw IPs/UAs/visitor IDs in snapshot JSON, idempotent single version on double-run, hidden labels/suppressed buckets absent from HTML, swipe-down close + screenshots of every slide type at `375×667` and `440×956`.
- **U & Appendix A (Pages & Templates, `L1095–1163`, `1899–1956`):**
  - Sidebar keeps `"Business Profiles"` and `"Digital vCards"` as filtered views of `Pages`. Reconcile legacy `BioPage` (`L`) into `Page`. Add `templateVersion Int?` on `Page` and `status: 'draft' | 'published' | 'retired'` on template records (retiring never breaks existing pages).
  - Align Appendix A table `Kind` column (`#32–#50`): `service_booking -> booking`, `event_promo -> event`, `community_hub -> landing`. Preserve exact Brief detail on `#28` (`breakfast_lunch_dinner_menus (bound to routing rules)`), `#34` (`with starting prices`), `#43` (`with holiday routing`), `#46` (`prayer_request_form`), `#50` (`branch_list (per-branch hours, whatsapp, map_links)`).
  - Step 1: `"Choose a starting point"` / `"You can change everything later."`; `"Describe it with AI"` shows credit cost first; left rail (desktop) / top chip scroller (mobile); Style tags **`Minimal, Bold, Elegant, Playful`**; Plan filter `All, Free, Pro and above`; grid `2 cols mobile, 3 tablet, 4–5 desktop`; 1-line description; sample label; 2-size WebP thumbnails + LQIP + fixed dimensions.
  - Step 2: quiet nudge `"Use your own domain on Plus"`, QR note `"More options are available after creating"` (Free+ color / Pro+ logo), sticky `"Back"` + `"Create page"`.
  - Pages list: sort dropdown, inline-confirm `Delete`, empty state 1 sentence + `"Start from a template"`.
  - Tests: CI `a11y` check on every template, slot checklist derivation unit test, publish-time template-tier check.
- **V (Page Studio v2, `L1164–1231`):**
  - Breakpoint **`Tablet 768px`** (not `820px`) + drag-to-resize handle; top-bar `…` menu (`history, duplicate, page settings, export`); Layers eye/lock toggles; canvas hover toolbar includes `"Rewrite with AI"`.
  - Inspector additions: size (`hug, fill, fixed`), linked/unlinked box-model sides, auto-layout direction/alignment, bg gradient/image focal point, token steps + bounded range, button actions (`open link, call, WhatsApp prefilled, download vCard, scroll to section, open form`) + required alt, per-breakpoint visibility, hover effects, accessible label, conditional `"only when open now"`, `anchor id`, token picker, reset-to-default, `"Apply to all similar"`. Phone `<768px`: section list (reorder + show/hide) + full-width preview toggle.
  - `video` click-to-load allowlisted hosts; `product_card` add to bag; AI shows credit cost before Prompt-to-Page & never sends credentials or `isPrivate` collections; publish pre-flight shows estimated LCP, success sheet (Copy, QR download, **Share WhatsApp first**), visual compare in version history; published motion `transform`/`opacity` only; keyboard canvas nav + `aria-live` move announcements + virtualised layers + subtree re-render.
  - Tests: document migrations, responsive override resolution, public page equals Studio render, `axe` on Studio shell + published page.
- **AD & Appendix D (Looks, `L1561–1626`, `1985–2010`):**
  - Invariant: structured data, share previews, vCard file, QR code, SEO, and analytics events are Look-independent.
  - Add `cardRatio?: '1:1' | '4:5' | '3:4'` to `LookDefinition.variants`. Tier scopes: Free (`accent, logo, cover`), Plus (`cardRatio`, `"Made with DynamicQR"` removal), Ultra (`token editor, sanitised custom CSS, detach to Studio`).
  - Note on `Appendix D #9–#10`: `menu` added to `Applies to` intentionally for lossless `/m/` migration parity.
  - `PublishLookPickerStep`: add `Phone | Desktop` preview toggle; post-publish `"Change Look"` saves `PageVersion` with 1-click `"Rollback Look"`.
  - CI renders every Look against 5 fixtures: empty catalogue, long names, many collections, no images, **`dir="rtl"`**.
  - Tests: dark & light snapshots of every Look at `375×667` & `1280×800`, `axe` per Look, per-Look page weight budget, migration visual-diff (`Signature`/`Classic`).
