# DynamicQR Platform Implementation Plan — Promos, Entitlements & Subscription Lifecycle

**Document ID:** `docs/plans/02-promos-entitlements-lifecycle.md`  
**Workstreams Covered:** **C** (Promo & Discount Engine), **D** (Promo Modal & Admin Form), **X** (Entitlements Matrix SSOT), **Y** (Free-Tier 30-Day Business Page Publishing), **Z** (Downgrade & 30-Day Grace Window), and **Appendix C** (Defaults & `needs-decision` Reconciliation)  
**Target Stack:** Next.js 14.2.5 (App Router, React 18), TypeScript 5, Tailwind CSS 3.4.1, Prisma 5.22.0 on Neon PostgreSQL, Zod 3.23.8, Zustand 5.1.0, Vercel AI SDK (`ai@^7`), `animejs@5.1.0` (`lib/motion.ts`), Paystack REST + Stripe SDK, Nodemailer/Resend.  
**Audit Baseline:** Verified directly against live repository files as of `2026-12-22`.

---

## 0. Cross-Workstream Architecture & Dependency Graph

Workstreams **C, D, X, Y, Z** form a single commercial and access-control backbone. Implementing them independently causes pricing drift, promo bypasses, broken printed QR codes, or contradictory modal/banner chrome. They share five non-negotiable invariants:

1. **Single Authoritative Commercial Engine:** Every displayed discount, checkout charge, modal badge, banner copy, and renewal schedule originates from `quote()` (`lib/promos/quote.ts`) backed by persisted `PromoCode`, `PriceQuote`, and `PromoRedemption` records.
2. **Single Authoritative Entitlement Gate (`checkEntitlement` vs `can`):** Plan entitlements (`lib/entitlements.ts`) are strictly separated from workspace role permissions (`lib/rbac/can.ts`). Every API route, Server Action, and UI control evaluates `can(actor, permission, resource)` first, then `checkEntitlement(actor, key, usage, { mode })` (`'create'` for current plan only; `'use'` for current plan + active Workstream Z grace window). Zero `999999`, zero `$999.00`, zero raw `tier ===` checks.
3. **Printed QR Immortality Invariant:** No trial expiry (Y), downgrade (Z), dunning failure (Z), or post-grace freeze (Z) may ever return HTTP `404` or halt redirects on active printed QR links (`/id/[shortCode]`, `/s/[slug]`, `/[code]`). Links fall back to their default `destinationUrl`; paused business pages render a calm HTTP `200` neutral page (`"This page is taking a break"`).
4. **Wall-Clock Non-Resettable & Non-Stacking Lifecycles:** Workstream Y's 30-day free business page trial + one-time 5-day extension is tracked in an immutable `FreePublishLedger` (deleting/recreating/renaming never resets it) and **never** stacks with Workstream Z's 30-day downgrade grace window (which is itself capped at 30 cumulative grace days per rolling 90-day window).
5. **Existing Semantic Design Tokens & Single Motion Wrapper:** All UI uses existing HSL CSS variables (`app/globals.css:6-70`, `tailwind.config.ts:17-64`: `bg-background`, `bg-surface-1/2/3`, `text-foreground`, `text-muted-foreground`, `bg-brand`, `text-brand-foreground`, `border-border`, `bg-warning`, `bg-destructive`, `bg-overlay`), portal-mounted `<Dialog>` (`components/ui/dialog.tsx`), and `lib/motion.ts` (`enter`, `exit`, `collapse`, `expand`, `staggerIn`). Zero competitor names anywhere in code, copy, or tests.

```mermaid
flowchart TD
    X["X: Entitlements SSOT<br/>lib/entitlements.ts + useEntitlement()"]
    C["C: Promo & Discount Engine<br/>PromoCode + PriceQuote + PromoRedemption + Paystack Renewal"]
    D["D: Linked Promo Modal & Admin Form<br/>SiteModal + AnnouncementBar + AdminPromoManager"]
    Y["Y: Free 30-Day Business Page Trial<br/>FreePublishLedger + PagePublication + Neutral Paused Page"]
    Z["Z: Downgrade & 30-Day Grace Window<br/>GraceWindow + Dunning + Keep Selector + Freeze/Restore"]
    RBAC["AG: Workspace RBAC<br/>lib/rbac/can.ts"]

    X -->|"mode: 'use' / 'create'"| Z
    X -->|"pages_free_trial_business_page & Free Looks"| Y
    X -->|"TIER_PRICING & listMinor"| C
    C -->|"promoId FK + quote().label"| D
    C -->|"auto-apply eligible promo on trial upgrade"| Y
    C -->|"webhook upgrade triggers instant restore"| Z
    Y -->|"checkout start auto-grants 5d ext (unless Z active)"| Z
    RBAC -->|"billing:manage / pages:write / links:write"| X
    RBAC -->|"admin sovereignty"| C
    RBAC -->|"admin sovereignty"| D
```

**Recommended Execution Order (Zero-Downtime Safe):**
1. **X** (Unify `ENTITLEMENTS`, eliminate `999999` / `$999.00` / scattered tier ifs, wire `checkEntitlement` & `useEntitlement`)
2. **C** (Expand Prisma schema for Promos/Quotes/Redemptions/Subscriptions/WebhookEvents, harden checkout & webhooks)
3. **D** (Replace `aiCache` promo config with FK-linked `SiteModalConfig` / `PromoBannerConfig`, rebuild `SiteModal` & `AdminPromoManager`)
4. **Y** (Add `FreePublishLedger` + `PagePublication` columns, 2-button publish UX, Look step, cron, neutral/owner paused pages)
5. **Z** (Add `GraceWindow` + dunning + freeze columns, `/settings/billing/plan-change`, slim non-stacking notice bar, cron, webhook downgrade/restore)

---

## Workstream C — Promo & Discount Engine

### C.1 Current State & Audited Gaps

| File:Line | Observed Current State | Severity & Exact Defect |
|---|---|---|
| `prisma/schema.prisma:321-339` | `PromoCode` has only `id, code, campaignId, type, value, appliesTo, billingPeriod, maxRedemptions, redemptionsCount, perUserLimit, expiresAt, active`. | **Critical:** Missing `discountType`, `offUsdCents`, `offNgnKobo`, `durationKind`, `durationCycles`, `startsAt`, `endsAt`, `eligiblePlans`, `eligibleIntervals`, `perAccountLimit`, `newSubscribersOnly`, `stackableWithYearly`, `status`, `version`. No `PriceQuote`, `PromoRedemption`, `PromoClaimEligibility`, `PaymentWebhookEvent`, or `Subscription` tables exist. |
| `lib/promos/quote.ts:1-309` | Pure `quote()`, `lagosEndOfDayToUtcIso()`, `lagosStartOfDayToUtcIso()`, `addCalendarMonthsClamped()`, `formatDiscountLabel()` exist with unit tests (`tests/promo-quote.test.ts`). | **Medium:** `computeListMinor` (`quote.ts:146-158`) uses fallback FX `1400` rather than requiring resolved FX rate; `quote()` does not check `promo_email_not_eligible` for gated email-capture promos (`PromoClaimEligibility`). |
| `app/api/promo/validate/route.ts:1-46` | Directly queries `prisma.promoCode.findUnique` and manually checks `active`, `expiresAt`, `maxRedemptions`, `appliesTo`. | **Critical:** Completely bypasses `quote()`! Ignores `interval`, `currency`, `startsAt`, `perAccountLimit`, `newSubscribersOnly`, `stackableWithYearly`, `status`, and active `PromoRedemption` reservations. Line 41 hardcodes `$${promo.value} OFF` even when user views NGN pricing. |
| `app/api/billing/checkout/route.ts:48-115` | Synthesizes a fake `PromoCodeSpec` on lines 56–92 (`duration: 'once'`, `startsAt: createdAt`, `accountRedemptionsUsed: 0`, `newSubscribersOnly: false`, `stackableWithYearly: true`, `version: 1`). Calls `quote()` hardcoded to `currency: "USD"` (line 100) even though Paystack charges `currency: "NGN"` (line 130). | **Critical (2 bugs):** (1) **Silent list-price fallback** at lines 106–110: if `!quoteRes.ok` (expired, paused, cap reached, wrong plan/interval), checkout silently charges full list price instead of rejecting with HTTP `400/409/410`! (2) Fixed NGN promo amounts (`offNgnKobo`) are never honored; USD discount is re-multiplied by FX rate instead. (3) Never persists `PriceQuote` or reserves `PromoRedemption` atomically. (4) No Paystack recurring plan subscription scheduling at `nextChargeAt`. |
| `app/api/webhooks/paystack/route.ts:1-145` | Verifies HMAC-SHA512 using plain string `hash !== signature` (line 24). Handles only `charge.success` (line 30). Increments `promoCode.redemptionsCount` with `.catch(() => {})` (lines 126–131) outside a transaction. | **Critical (4 bugs):** (1) Non-constant-time signature comparison (timing attack). (2) **Zero event idempotency**: duplicate Paystack deliveries increment `redemptionsCount` multiple times and re-run provisioning. (3) No atomic transaction validating `PriceQuote` + transitioning `PromoRedemption` `reserved -> applied` + creating `Subscription` + scheduling Paystack recurring plan at `nextChargeAt`. (4) Ignores `charge.failed`, `subscription.create`, `invoice.payment_failed`, `subscription.disable`. |
| `app/billing/success/page.tsx:50-72` | Directly calls `prisma.user.update({ data: { tier: txTier } })` on page render without touching `PriceQuote`, `PromoRedemption`, `Subscription`, or `GraceWindow`. | **High:** Races with Paystack webhook and can upgrade a user while leaving `PromoRedemption` stuck in `reserved` or skipping subscription scheduling. Must delegate to the same idempotent `finalizeVerifiedPayment()` transaction as the webhook. |
| `app/admin/actions.ts:364-397` | `adminCreatePromoCode` saves `expiresAt: new Date(payload.expiresAt)` (UTC `00:00:00Z`!) and ignores start dates, NGN minor amounts, duration, per-account limit, stacking, and `newSubscribersOnly`. | **High:** A promo set to expire `2026-12-31` expires at `2026-12-31T00:00:00Z` (`01:00 AM Lagos`) — 23 hours early! Must use `lagosStartOfDayToUtcIso()` and `lagosEndOfDayToUtcIso()`. |

---

### C.2 Database & Prisma Schema Changes

Add the following additive columns and models to `prisma/schema.prisma`. Every existing column on `PromoCode` (`type`, `value`, `appliesTo`, `billingPeriod`, `perUserLimit`, `expiresAt`, `active`) is retained during the expand phase so zero running code breaks during rollout.

```prisma
enum DiscountType {
  percent
  fixed
}

enum PromoDurationKind {
  once
  repeating
  forever
}

enum PromoStatus {
  draft
  active
  paused
  archived
}

enum RedemptionState {
  reserved
  applied
  released
  expired
}

enum BillingCurrency {
  USD
  NGN
}

enum BillingIntervalEnum {
  monthly
  yearly
}

model PromoCode {
  id                  String              @id @default(cuid())
  code                String              @unique // Always stored UPPERCASE trimmed
  campaignId          String?
  campaign            PromoCampaign?      @relation(fields: [campaignId], references: [id], onDelete: SetNull)

  // Legacy columns (retained for expand-phase backward compatibility; dropped in contract migration)
  type                String              @default("percent")
  value               Decimal             @db.Decimal(10, 2)
  appliesTo           String              @default("all")
  billingPeriod       String              @default("both")
  perUserLimit        Int                 @default(1)
  expiresAt           DateTime?
  active              Boolean             @default(true)

  // Workstream C authoritative fields
  discountType        DiscountType        @default(percent)
  percentOff          Decimal?            @db.Decimal(5, 2) // 0.01 .. 100.00 when discountType = percent
  offUsdCents         Int?                // e.g. 100 = $1.00 OFF when discountType = fixed
  offNgnKobo          Int?                // e.g. 150000 = ₦1,500 OFF when discountType = fixed
  durationKind        PromoDurationKind   @default(once)
  durationCycles      Int?                // Required >= 2 when durationKind = repeating; null otherwise
  startsAt            DateTime            @default(now())
  endsAt              DateTime?           // Authored in Africa/Lagos (23:59:59 WAT -> 22:59:59Z)
  eligiblePlans       String[]            @default(["pro", "plus", "ultra"])
  eligibleIntervals   String[]            @default(["monthly", "yearly"])
  maxRedemptions      Int?                // null = unlimited
  redemptionsCount    Int                 @default(0) // Applied count (kept in sync transactionally)
  perAccountLimit     Int                 @default(1)
  newSubscribersOnly  Boolean             @default(false)
  stackableWithYearly Boolean             @default(false)
  requiresEmailLead   Boolean             @default(false)
  status              PromoStatus         @default(active)
  version             Int                 @default(1) // Incremented on commercial-term edit

  createdAt           DateTime            @default(now())
  updatedAt           DateTime            @updatedAt

  quotes              PriceQuote[]
  redemptions         PromoRedemption[]
  claimEligibilities  PromoClaimEligibility[]
  modalConfigs        SiteModalConfig[]
  bannerConfigs       PromoBannerConfig[]

  @@index([code, status])
  @@index([status, startsAt, endsAt])
}

model PriceQuote {
  id                  String              @id @default(cuid()) // Prefixed qt_ at app layer
  userId              String
  user                User                @relation(fields: [userId], references: [id], onDelete: Cascade)
  planId              String              // 'pro' | 'plus' | 'ultra'
  interval            BillingIntervalEnum
  currency            BillingCurrency
  fxRateNgnPerUsd     Decimal             @db.Decimal(12, 4)
  listMinor           Int                 // Minor units (USD cents or NGN kobo)
  promoId             String?
  promo               PromoCode?          @relation(fields: [promoId], references: [id], onDelete: SetNull)
  promoVersion        Int?
  promoCodeSnapshot   String?
  offMinor            Int                 @default(0)
  cyclesDiscounted    Int?                // 1 = once, >=2 = repeating, null = forever (when promoId != null)
  dueNowMinor         Int
  nextChargeMinor     Int
  nextChargeAt        DateTime            // Calendar-month clamped UTC
  expiresAt           DateTime            // Default now + 30 min
  label               String              @default("")
  checkoutRef         String?             @unique // Paystack reference or Stripe session ID
  status              String              @default("open") // 'open' | 'converted' | 'expired' | 'void'
  createdAt           DateTime            @default(now())

  redemption          PromoRedemption?

  @@index([userId, createdAt])
  @@index([expiresAt, status])
  @@index([promoId])
}

model PromoRedemption {
  id                String          @id @default(cuid())
  promoId           String
  promo             PromoCode       @relation(fields: [promoId], references: [id], onDelete: Cascade)
  promoVersion      Int
  userId            String
  user              User            @relation(fields: [userId], references: [id], onDelete: Cascade)
  quoteId           String          @unique
  quote             PriceQuote      @relation(fields: [quoteId], references: [id], onDelete: Cascade)
  state             RedemptionState @default(reserved)
  reservedUntil     DateTime        // Matches quote.expiresAt (30m)
  cyclesRemaining   Int?            // null = forever, 0 = exhausted, >=1 = remaining discounted cycles
  providerRef       String?         @unique // Paystack transaction reference / Stripe checkout session ID
  appliedAt         DateTime?
  releasedAt        DateTime?
  releaseReason     String?         // 'checkout_failed' | 'quote_expired' | 'charge_failed' | 'refunded'
  createdAt         DateTime        @default(now())
  updatedAt         DateTime        @updatedAt

  @@index([promoId, state, reservedUntil])
  @@index([promoId, userId, state])
  @@index([state, reservedUntil])
}

model PromoClaimEligibility {
  id                String          @id @default(cuid())
  promoId           String
  promo             PromoCode       @relation(fields: [promoId], references: [id], onDelete: Cascade)
  emailNormalized   String          // Lowercase trimmed email
  source            String          @default("promo_modal") // 'promo_modal' | 'banner' | 'admin'
  ipHash            String?
  claimedAt         DateTime        @default(now())
  consumedAt        DateTime?
  consumedByUserId  String?

  @@unique([promoId, emailNormalized])
  @@index([emailNormalized])
}

model PaymentWebhookEvent {
  id              String   @id @default(cuid())
  provider        String   // 'paystack' | 'stripe'
  eventKey        String   // Paystack: `${event}:${data.id || data.reference}` | Stripe: event.id
  eventType       String
  payloadHash     String   // SHA-256 of raw body
  processedAt     DateTime @default(now())
  status          String   @default("processed") // 'processing' | 'processed' | 'failed'
  errorMessage    String?

  @@unique([provider, eventKey])
  @@index([processedAt])
}

model Subscription {
  id                         String              @id @default(cuid())
  userId                     String              @unique
  user                       User                @relation(fields: [userId], references: [id], onDelete: Cascade)
  provider                   String              // 'paystack' | 'stripe'
  planId                     String              // 'pro' | 'plus' | 'ultra'
  interval                   BillingIntervalEnum
  currency                   BillingCurrency
  status                     String              @default("active") // 'active' | 'past_due' | 'canceled' | 'trialing'
  providerCustomerCode       String?             // Paystack CUS_... or Stripe cus_...
  providerSubscriptionCode   String?             @unique // Paystack SUB_... or Stripe sub_...
  providerEmailToken         String?             // Paystack email_token required for disable/enable API
  providerAuthorizationCode  String?             // Paystack AUTH_... reusable card auth for renewal scheduling
  providerPlanCode           String?             // Paystack PLN_... full-price plan attached for renewal
  currentPeriodStart         DateTime
  currentPeriodEnd           DateTime
  nextChargeMinor            Int
  cancelAtPeriodEnd          Boolean             @default(false)
  scheduledDowngradePlan     String?             // 'free' | 'pro' | 'plus' applied at currentPeriodEnd
  // Workstream Z Dunning fields
  dunningStartedAt           DateTime?
  dunningAttemptCount        Int                 @default(0)
  dunningNextRetryAt         DateTime?
  dunningLastFailureReason   String?
  createdAt                  DateTime            @default(now())
  updatedAt                  DateTime            @updatedAt

  @@index([status, currentPeriodEnd])
  @@index([status, dunningNextRetryAt])
}
```

Add reverse relations on `User` in `prisma/schema.prisma`:
```prisma
  priceQuotes        PriceQuote[]
  promoRedemptions   PromoRedemption[]
  subscription       Subscription?
  freePublishLedger  FreePublishLedger?
  graceWindows       GraceWindow[]
```

**Zero-Downtime Migration & Backfill Plan (`prisma/migrations/20261222_workstream_c_promos/`):**
1. **Step 1 (Expand — non-breaking):** `prisma migrate deploy` adds enums, new nullable/defaulted columns on `PromoCode`, and the 5 new tables (`PriceQuote`, `PromoRedemption`, `PromoClaimEligibility`, `PaymentWebhookEvent`, `Subscription`).
2. **Step 2 (Idempotent Backfill Script `scripts/backfill-promos.ts`):**
   ```sql
   UPDATE "PromoCode"
   SET
     "discountType"      = CASE WHEN lower("type") = 'fixed' THEN 'fixed'::"DiscountType" ELSE 'percent'::"DiscountType" END,
     "percentOff"        = CASE WHEN lower("type") = 'percent' THEN "value" ELSE NULL END,
     "offUsdCents"       = CASE WHEN lower("type") = 'fixed' THEN ROUND("value" * 100)::int ELSE NULL END,
     "offNgnKobo"        = CASE WHEN lower("type") = 'fixed' THEN (CEIL(("value" * 1400) / 100.0) * 100 * 100)::int ELSE NULL END,
     "startsAt"          = "createdAt",
     "endsAt"            = "expiresAt",
     "eligiblePlans"     = CASE WHEN "appliesTo" = 'all' THEN ARRAY['pro','plus','ultra'] ELSE ARRAY[lower("appliesTo")] END,
     "eligibleIntervals" = CASE WHEN "billingPeriod" = 'both' THEN ARRAY['monthly','yearly'] WHEN "billingPeriod" = 'annual' THEN ARRAY['yearly'] ELSE ARRAY['monthly'] END,
     "perAccountLimit"   = GREATEST(1, COALESCE("perUserLimit", 1)),
     "status"            = CASE WHEN "active" = true THEN 'active'::"PromoStatus" ELSE 'paused'::"PromoStatus" END
   WHERE "percentOff" IS NULL AND "offUsdCents" IS NULL;
   ```
3. **Step 3 (Dual-Write -> Contract):** Application reads/writes new columns while mirroring `type`/`value`/`active`/`expiresAt` until one release cycle completes, then a follow-up migration drops the 7 legacy columns.

---

### C.3 Shared Types, Services & Validation Schemas

| File Path | Exported Symbols & Exact Responsibilities |
|---|---|
| `lib/promos/schemas.ts` | Zod schemas: `ValidatePromoInputSchema` (`code`, `planId: z.enum(['pro','plus','ultra'])`, `interval: z.enum(['monthly','yearly'])`, `currency: z.enum(['USD','NGN'])`), `CheckoutInputSchema` (`planId`, `interval`, `currency`, `promoCode?`, `quoteId?`, `returnTo?`), `AdminPromoUpsertSchema` (discriminated union on `discountType`: `'percent'` requires `0 < percentOff <= 100`; `'fixed'` requires at least one of `offUsdCents > 0` or `offNgnKobo > 0`; `durationKind === 'repeating'` requires `durationCycles >= 2`; Lagos `startsAtDate` <= `endsAtDate` when both supplied). |
| `lib/promos/quote.ts` | Extend `QuoteResult` error union with `'promo_email_not_eligible'`, `'quote_expired'`, `'promo_version_mismatch'`. Keep `quote()`, `lagosStartOfDayToUtcIso()`, `lagosEndOfDayToUtcIso()`, `addCalendarMonthsClamped()`, `formatDiscountLabel()`, `computeListMinor()` 100% pure & deterministic. Add `lagosDateTimeToUtcIso(dateYmd: string, timeHm: string): string` for admin time-of-day precision if entered, defaulting start to `00:00:00 WAT` and end to `23:59:59 WAT`. |
| `lib/promos/mapper.ts` | `dbPromoToSpec(promo: PromoCode, counts: { activeReservedAndApplied: number; accountUsed: number }): PromoCodeSpec`. Strictly maps DB fields (`discountType`, `percentOff`, `offUsdCents`, `offNgnKobo`, `durationKind`, `durationCycles`, `startsAt`, `endsAt`, `eligiblePlans`, `eligibleIntervals`, `maxRedemptions`, `perAccountLimit`, `newSubscribersOnly`, `stackableWithYearly`, `status`, `version`). Never synthesizes fake defaults. |
| `lib/promos/service.ts` | `evaluatePromoForActor({ code, planId, interval, currency, user, fxRate, now })` — queries `PromoCode`, counts live `PromoRedemption` (`state IN ('applied') OR (state = 'reserved' AND reservedUntil > now)`), counts per-user redemptions, checks `Subscription` history for `newSubscribersOnly` (true if user has ever had a paid subscription), checks `PromoClaimEligibility` if `promo.requiresEmailLead`, and calls `quote()`. `createPersistedQuoteAndReserve({ ... })` — runs inside `prisma.$transaction` with `Prisma.TransactionIsolationLevel.Serializable` (or `SELECT ... FOR UPDATE` row lock on `PromoCode` via `$queryRaw`) to guarantee two concurrent checkouts on the last redemption slot cannot both reserve it; inserts `PriceQuote` (`expiresAt = now + 30m`) and `PromoRedemption` (`state = 'reserved'`, `reservedUntil = quote.expiresAt`, `cyclesRemaining`). `releaseReservation(quoteId, reason)` — idempotent `reserved -> released`. `expireStaleReservations(now)` — bulk transitions `state = 'reserved' AND reservedUntil < now` to `'expired'`. |
| `lib/promos/paystackRenewal.ts` | **Paystack Discounted First-Charge + Scheduled Full-Price Renewal Architecture:** Because Paystack Plans enforce a fixed recurring amount without native one-cycle coupons, `initializePaystackCheckout()` charges `quote.dueNowMinor` (in NGN kobo, or USD cents when USD channel enabled) on `/transaction/initialize` with `channels: ['card', 'bank', 'ussd', 'apple_pay']` and `metadata: { quoteId, userId, planId, interval, promoId, promoVersion, nextChargeAt }`. On `charge.success`, if `quote.dueNowMinor !== quote.nextChargeMinor` (i.e. `once` or `repeating`), and `event.data.authorization?.reusable === true`, `schedulePaystackRenewalSubscription()` calls `POST https://api.paystack.co/subscription` with `{ customer: customer_code, plan: resolvePaystackPlanCode(planId, interval, currency), authorization: authorization_code, start_date: quote.nextChargeAt.toISOString() }`. For `durationKind === 'repeating'` (`cycles >= 2`), we store `cyclesRemaining = cycles - 1` on `PromoRedemption`, and on `invoice.create` / scheduled renewal cron (`currentPeriodEnd - 24h`), we either charge the discounted amount via `transaction/charge_authorization` until `cyclesRemaining === 0` and then attach the full-price Paystack plan at the next clamped calendar-month date, or attach a dedicated discounted Paystack plan if `durationKind === 'forever'`. For non-reusable payment methods (bank transfer / USSD), we store `providerAuthorizationCode = null` and send a Paystack renewal invoice link 3 days before `currentPeriodEnd`. |

**Exact Paystack Plan Code Environment Contract (see Appendix C #4):**
- `PAYSTACK_PLAN_PRO_MONTHLY_NGN`, `PAYSTACK_PLAN_PRO_YEARLY_NGN`
- `PAYSTACK_PLAN_PLUS_MONTHLY_NGN`, `PAYSTACK_PLAN_PLUS_YEARLY_NGN`
- `PAYSTACK_PLAN_ULTRA_MONTHLY_NGN`, `PAYSTACK_PLAN_ULTRA_YEARLY_NGN`

---

### C.4 API Routes & Server Actions

| Route / Action | Method | Auth & RBAC | Rate Limit & Idempotency | Exact Contract & Error Shapes |
|---|---|---|---|---|
| `POST /api/promo/validate` | `POST` | Optional session (anon allowed for preview; logged-in checks `perAccountLimit`, `newSubscribersOnly`, `PromoClaimEligibility`) | 30 req/min per IP + userId (`429` with `Retry-After`) | Body validated by `ValidatePromoInputSchema`. Calls `evaluatePromoForActor()`. On `!ok`: returns `{ ok: false, code, error: message }` with HTTP `404` (`promo_not_found`), `410` (`promo_expired`/`promo_limit_reached`), `409` (`promo_account_limit_reached`/`promo_not_stackable_yearly`/`promo_new_subscribers_only`), `400` (`promo_ineligible_plan`/`promo_ineligible_interval`/`promo_currency_unavailable`/`promo_inactive`/`promo_not_started`). On `ok`: returns `{ ok: true, quote: { id, planId, interval, currency, listMinor, dueNowMinor, nextChargeMinor, nextChargeAt, expiresAt, label, discount } }`. |
| `POST /api/billing/checkout` | `POST` | Authenticated user + `can(actor, 'billing:manage', resource)` (single-user workspace defaults actor role to `'owner'`) | 10 req/min per user; accepts optional `Idempotency-Key` header | Validates `CheckoutInputSchema`. **Currency:** honors requested `currency` (`'NGN'` default for Paystack Nigeria cards/bank, `'USD'` if explicitly chosen & supported). **Strict rejection:** if `promoCode` is supplied and `!quoteRes.ok`, returns HTTP `400/409/410` with `{ ok: false, code: quoteRes.code, error: quoteRes.message }` — **NEVER** falls back to list price. Atomically persists `PriceQuote` + `PromoRedemption (state: 'reserved', reservedUntil: +30m)` in serializable tx before calling Paystack `transaction/initialize`. If Paystack HTTP call fails, calls `releaseReservation(quote.id, 'checkout_init_failed')` before returning `502`. If `quote.dueNowMinor === 0` (100% off promo), runs `finalizeZeroAmountCheckout()` atomically without Paystack redirect and returns `{ url: '/billing/success?ref=...' }`. Also triggers Workstream Y auto-extension check (Section Y.4). |
| `POST /api/webhooks/paystack` | `POST` | Raw body HMAC-SHA512 verified with `crypto.timingSafeEqual(Buffer.from(computedHex, 'hex'), Buffer.from(sigHex, 'hex'))` (after validating hex length === 128). Reject `401` if invalid or secret missing. | Idempotent via `PaymentWebhookEvent` unique `(provider: 'paystack', eventKey)`. Duplicate deliveries return `200 { received: true, duplicate: true }` immediately. | Inside single Prisma `$transaction`: (1) insert `PaymentWebhookEvent`; (2) handle `charge.success` -> load `PriceQuote` by `metadata.quoteId` or `checkoutRef`, verify `paidMinor >= quote.dueNowMinor` and `currency` match; transition `PromoRedemption` from `reserved` (or expired-but-paid grace recovery if cap allows) to `applied`, increment `PromoCode.redemptionsCount`, set `PriceQuote.status = 'converted'`; upsert `Subscription`; update `User.tier` and `AiCredit.monthlyLimitUsd` from `ENTITLEMENTS[planId].ai_credits_monthly_cents / 100`; call Workstream Y `promoteUserPagesToPaid()` and Workstream Z `cancelGraceAndRestoreFrozenAssets()`. Outside DB tx (with retry queue on failure): call `schedulePaystackRenewalSubscription()`. Also handles `charge.failed` (releases reservation), `invoice.payment_failed` (starts/advances Workstream Z dunning), `subscription.disable` / `subscription.not_renew` (schedules/opens Workstream Z `GraceWindow`). |
| `POST /api/webhooks/stripe` | `POST` | Strictly requires `STRIPE_WEBHOOK_SECRET` in `NODE_ENV === 'production'` (fix dev-bypass vulnerability at `app/api/webhooks/stripe/route.ts:17-20` so prod fails closed `401`). | Idempotent via `PaymentWebhookEvent` unique `(provider: 'stripe', eventKey: event.id)`. | Mirrors `finalizeVerifiedPayment()` for `checkout.session.completed`, handles `invoice.payment_failed` (Workstream Z dunning), `customer.subscription.updated` (`cancel_at_period_end`), and `customer.subscription.deleted` (opens Workstream Z `GraceWindow` instead of hard instant wipe). |
| `app/billing/success/page.tsx` | SSR Page | Authenticated user owning `ref` | Idempotent — calls shared `verifyAndFinalizePaystackReference(ref, user.id)` which acquires the exact same `PaymentWebhookEvent` key `charge.success:${txId}` as the webhook! | Eliminates race between callback redirect and webhook delivery; never double-increments promo redemptions and always shows exact receipt (`dueNowMinor`, `nextChargeMinor`, `nextChargeAt`). |
| `app/admin/actions.ts` (`adminCreatePromoCode`, `adminUpdatePromoCode`, `adminTogglePromoCode`, `adminArchivePromoCode`) | Server Actions | `verifyAdmin()` + RBAC super-admin check + persistent `AuditLog` | Validated by `AdminPromoUpsertSchema` | Persists `startsAt` via `lagosStartOfDayToUtcIso()` and `endsAt` via `lagosEndOfDayToUtcIso()`. On edit of commercial terms (`discountType`, `percentOff`, `offUsdCents`, `offNgnKobo`, `durationKind`, `durationCycles`, `eligiblePlans`, `eligibleIntervals`, `stackableWithYearly`), increments `version: { increment: 1 }` so open quotes retain pinned terms (`promoVersion`) while new quotes pick up updated terms. Never hard-deletes codes with existing `PromoRedemption` rows (`status: 'archived'` instead). |
| `POST /api/cron/promo-cleanup` | `POST` | `Authorization: Bearer ${CRON_SECRET}` (`timingSafeEqual`) | Idempotent, scheduled every 15 minutes | Calls `expireStaleReservations(new Date())` so abandoned checkouts release held slots after 30 minutes. |

---

### C.5 UI Components, Responsive Spec & Accessibility

- **`components/PricingTable.tsx`:**
  - Replace client-side `calcPrice()` (`PricingTable.tsx:168-176`) with server-returned `PriceQuote` values from `POST /api/promo/validate` (re-queried on interval or currency toggle, debounced `150ms`).
  - Render server-built `quote.label` (`$1 OFF`, `₦1,500 OFF`, `40% OFF`) inside a compact applied-code chip using `bg-brand/10 text-brand border-brand/25` — never hardcode `% OFF` or `$`.
  - Display clear renewal disclosure beneath discounted price: e.g. `"Today $3.99 · Renews at $4.99/mo on Jan 22, 2027"` (or `"₦5,500 today · Renews at ₦7,000/mo"`).
  - Surface structured validation error messages from `POST /api/promo/validate` and `POST /api/billing/checkout` in an inline `role="alert"` banner (`text-destructive bg-destructive/10 border-destructive/25`) instead of browser `alert()` (`PricingTable.tsx:156,159`).
  - **Responsive (320px / 375px / 440px / 1280px):** Promo bar stacks cleanly at `320px–440px` with `min-h-[44px]` input and submit button, zero horizontal overflow; on `>=640px` single horizontal row. Applied chip truncates long descriptions gracefully without pushing the `Remove` button (`min-h-[44px] min-w-[44px]`) off-screen.
  - **Accessibility & Motion:** `aria-live="polite"` region announces `"Promo code FESTIVESZN30 applied: $1 OFF"`; chip entrance uses `enter(el, 'pop')` from `lib/motion.ts` (instant when `prefers-reduced-motion: reduce`).

---

### C.6 Verification & Test Plan (Workstream C)

1. **Unit Tests (`tests/promo-quote.test.ts` — expand existing):**
   - Table-driven tests covering: `percent` (1%–100%), `fixed` USD & NGN explicit minor units, `once` / `repeating (cycles=3)` / `forever`, Lagos boundary `2026-12-31T22:59:59Z` vs `23:00:00Z`, leap-year & Jan 31 -> Feb 28/29 calendar clamping, below-zero clamping, `newSubscribersOnly`, `stackableWithYearly: false`, `perAccountLimit`, `maxRedemptions`, `requiresEmailLead` eligibility failure.
   - `lib/promos/mapper.ts` unit test confirming DB `PromoCode` fields map losslessly with zero fallback invention.
2. **Integration & Concurrency Tests (`tests/promo-checkout-webhook.test.ts`):**
   - **Last-slot race:** Two parallel `createPersistedQuoteAndReserve()` calls against `maxRedemptions = 1` -> exactly 1 succeeds, 1 returns `promo_limit_reached`.
   - **Abandoned checkout release:** Reserve slot -> advance clock +31m -> `expireStaleReservations()` -> next user succeeds.
   - **Strict rejection:** `POST /api/billing/checkout` with expired or wrong-plan promo returns `410`/`400` and does NOT invoke Paystack API.
   - **Webhook security & idempotency:** Invalid HMAC -> `401`; valid `charge.success` delivered 3 times -> `redemptionsCount` increments strictly once (`+1`), `PromoRedemption.state === 'applied'`, renewal subscription scheduled once at `quote.nextChargeAt`.
   - **IDOR test:** User B attempting to pass User A's `quoteId` to `POST /api/billing/checkout` -> `403`.
   - **Renewal lock-in test (`22 Dec -> 22 Jan`):** Fixed or percent `once` promo redeemed on `2026-12-22` charges discounted `dueNowMinor` on `2026-12-22` and schedules full-price renewal at `2027-01-22` (calendar-month clamped).
   - **Promo-edited-after-redemption version pinning:** Mutate `PromoCode.valueMinor` / `duration` after `PriceQuote` is redeemed -> existing `PromoRedemption` and `Subscription` retain the immutable snapshotted quote values without drift.
3. **Playwright E2E (`tests/e2e/promo-checkout.spec.ts`):**
   - Apply fixed `$1` promo on `/pricing` at `375×667` and `1280×800` -> assert badge reads `$1 OFF` (never `1% OFF`), renewal text matches `quote.nextChargeMinor`, switching to Yearly with `stackableWithYearly: false` shows clear inline error (no `window.alert`).

### C.7 Commit Strategy (Workstream C)
1. `feat(promos): expand Prisma schema with PromoCode commercial fields, PriceQuote, PromoRedemption, Subscription & PaymentWebhookEvent`
2. `feat(promos): add Zod schemas, DB-to-spec mapper, atomic reservation service & Paystack renewal scheduler`
3. `fix(billing): wire quote() into /api/promo/validate and /api/billing/checkout with strict rejection & NGN support`
4. `fix(webhooks): harden Paystack/Stripe HMAC verification, event idempotency & atomic promo consumption`
5. `test(promos): add concurrency, webhook replay, Lagos boundary & Playwright pricing promo tests`

---

## Workstream D — Promo Modal & Admin Form

### D.1 Current State & Audited Gaps

| File:Line | Observed Current State | Severity & Exact Defect |
|---|---|---|
| `app/admin/actions.ts:298-342` | `adminGetPromoConfig` & `adminSavePromoConfig` store banner + modal JSON in `prisma.aiCache` (`key: 'platform_promo_config'`). | **High:** Misuses ephemeral cache table (`aiCache`) for authoritative admin config; zero foreign key to `PromoCode`; zero Zod validation; zero token allowlist validation. |
| `lib/promo.ts:1-102` | `AdminPromoConfig.modal` stores free-text `discountPercent: number` and `promoCode: string`. `SAMPLE_PROMO_TEMPLATES` has only `black_friday` and `flash_sale` (both percent). | **High:** Duplicates commercial offer fields outside `PromoCode`, causing guaranteed badge/checkout drift (e.g., modal shows `"40% OFF"` while code is `$1 OFF` or paused). Missing `$1 Festive` fixed-discount sample template. |
| `app/api/promo/config/route.ts:1-38` | Returns raw `aiCache` JSON + `{ user: { loggedIn, tier, isPaidUser }, isPaidUser }`. | **Critical:** Never queries linked `PromoCode`, never invokes `evaluateLinkedPromoModal()`, never calls `quote()`, and returns stale/paused/expired promos to public visitors! |
| `components/EntryPromoModal.tsx:95-120` | Passes `isAuthenticated: Boolean(data?.isAuthenticated)` to `shouldShowSiteModal()`. | **Critical Bug:** `/api/promo/config` returns `data.user.loggedIn`, NOT `data.isAuthenticated` — so `isAuthenticated` is permanently `false`! Also uses raw `<Dialog>` instead of shared `SiteModal` (`variant="promo"` with two-pane desktop + `HeroArt`), renders duplicated `config.discountPercent` (lines 180–185), and submits `requireEmail` leads to `/api/newsletter/subscribe` (line 161) instead of `PromoClaimEligibility`. |
| `components/AdminPromoManager.tsx:577-919` | Modal tab still exposes free-text `Discount Percent (%)` (lines 761–776) and free-text `Promo Code` (lines 811–824). Live preview (lines 603–665) is a fake hardcoded dark card (`bg-[#0F120E]`) leaking `{frequencyDays}d cap`, with no Mobile/Desktop preview switch. | **High:** Admin cannot link a modal strictly by `promoId`, cannot preview the real `SiteModal`, cannot configure fixed per-currency USD/NGN discounts, Lagos start/end dates, duration (`once`/`repeating`/`forever`), eligible plans/intervals, `perAccountLimit`, `newSubscribersOnly`, or `stackableWithYearly`. Create Code modal (lines 1034–1211) is a hand-rolled `fixed inset-0 z-50` overlay instead of `<Dialog>`. |
| `components/WorkspaceShell.tsx:524, 651, 660, 978, 1210, 1359` | Exposes `Preview Promo` / `Test Promo Modal` triggers inside regular Workspace chrome. | **High:** Internal promo preview chrome leaks to end users; must be restricted strictly to `/admin`. |

---

### D.2 Database & Prisma Schema Changes

Replace the `aiCache` `'platform_promo_config'` key with first-class Prisma models linked strictly via `promoId` foreign key:

```prisma
model SiteModalConfig {
  id                  String     @id @default(cuid())
  slug                String     @unique @default("entry_promo") // 'entry_promo' | 'try_free'
  variant             String     @default("promo") // 'promo' | 'try_free'
  enabled             Boolean    @default(false)
  promoId             String?
  promo               PromoCode? @relation(fields: [promoId], references: [id], onDelete: SetNull)
  badgeTemplate       String     @default("") // Supports {{discount_label}}, {{ends_at}}, {{code}}
  headlineTemplate    String     @default("")
  bodyTemplate        String     @default("")
  ctaLabelTemplate    String     @default("Claim Offer")
  heroArtKey          String     @default("festive_spark") // Inline SVG HeroArt registry key
  audience            String     @default("free_and_anon") // 'anonymous' | 'free_and_anon' | 'all'
  triggerKind         String     @default("delay") // 'delay' | 'scroll_depth' | 'exit_intent'
  triggerValue        Int        @default(2500) // ms for delay/exit_intent, pct for scroll_depth
  cooldownDays        Int        @default(7)
  maxPerSession       Int        @default(1)
  includeRoutes       String[]   @default([])
  excludeRoutes       String[]   @default(["/pricing", "/newsletter", "/s/", "/page/", "/c/", "/m/", "/w/"])
  requireEmail        Boolean    @default(false)
  emailPlaceholder    String     @default("Enter your work email")
  emailButtonText     String     @default("Unlock Offer")
  updatedByEmail      String?
  updatedAt           DateTime   @updatedAt
  createdAt           DateTime   @default(now())

  @@index([slug, enabled])
  @@index([promoId])
}

model PromoBannerConfig {
  id                  String     @id @default(cuid())
  slug                String     @unique @default("top_announcement")
  enabled             Boolean    @default(false)
  promoId             String?
  promo               PromoCode? @relation(fields: [promoId], references: [id], onDelete: SetNull)
  badgeTemplate       String     @default("")
  messageTemplate     String     @default("")
  ctaLabelTemplate    String     @default("Claim Offer")
  ctaUrlOverride      String?    // Optional internal path; defaults to /pricing?promo={{code}}
  updatedByEmail      String?
  updatedAt           DateTime   @updatedAt
  createdAt           DateTime   @default(now())

  @@index([slug, enabled])
  @@index([promoId])
}
```

**Backfill Migration (`scripts/backfill-promo-surfaces.ts`):**
Reads `aiCache.findUnique({ where: { key: 'platform_promo_config' } })`. If present, attempts to match `modal.promoCode` / `banner.promoCode` to an existing `PromoCode.code` (case-insensitive) to populate `promoId`; if unmatched, saves `enabled: false` so no unlinked stale modal can auto-fire after deploy.

---

### D.3 Shared Types, Services & Validation Schemas

| File Path | Exported Symbols & Exact Responsibilities |
|---|---|
| `lib/promos/tokens.ts` | Strict template token engine for Workstream D. **Allowlist:** ONLY `{{discount_label}}`, `{{ends_at}}`, `{{code}}`. Exports: (1) `ALLOWED_PROMO_TOKENS = ['discount_label', 'ends_at', 'code'] as const`; (2) `validatePromoTemplate(raw: string): { ok: true; tokensUsed: string[] } \| { ok: false; unknownTokens: string[] }` — rejects any `{{...}}` token not in allowlist on admin save (also rejects raw HTML tags `<script`, `<img`, `onerror=`); (3) `escapeHtmlText(s: string): string` and `interpolatePromoTemplate(template: string, ctx: { discountLabel: string; endsAtLagosFormatted: string; code: string }): string` — replaces allowlisted tokens safely and returns plain text (React renders as text node, never `dangerouslySetInnerHTML`, plus HTML-escaped helper for SSR/email contexts). `formatLagosEndsAt(iso: string \| null): string` formats e.g. `"Dec 31, 2026 (11:59 PM WAT)"` using `Intl.DateTimeFormat('en-NG', { timeZone: 'Africa/Lagos', ... })`. |
| `lib/promos/modalLink.ts` | Upgrade `evaluateLinkedPromoModal()` to: (1) accept `currency: Currency` (default `'USD'` or inferred from Geo header `x-vercel-ip-country === 'NG' ? 'NGN' : 'USD'`); (2) require `modal.promoId` whenever `variant === 'promo'` (if `promoId` is null or missing in DB, return `{ canShow: false, reason: 'No active promo code linked.' }`); (3) probe `quote()` against the promo's first eligible plan & interval in the viewer's currency; (4) interpolate `badgeTemplate`, `headlineTemplate`, `bodyTemplate`, `ctaLabelTemplate` using `interpolatePromoTemplate()` with authoritative `probe.quote.label`, `formatLagosEndsAt(promo.endsAt)`, and `promo.code`. Export `evaluateLinkedPromoBanner()` with identical expiry/status suppression so banners never promote dead codes either. |
| `lib/promo.ts` | Update `SAMPLE_PROMO_TEMPLATES` to include **`festive_dollar` (`$1 Festive`)** alongside `black_friday` and `flash_sale`, using template tokens (`headlineTemplate: "Save {{discount_label}} on DynamicQR Pro"`, `bodyTemplate: "Use code {{code}} before {{ends_at}}."`, `ctaLabelTemplate: "Claim {{discount_label}}"`), plus companion `PromoCode` quick-create preset (`code: 'FESTIVE1'`, `discountType: 'fixed'`, `offUsdCents: 100`, `offNgnKobo: 150000`, `durationKind: 'once'`, `endsAt: lagosEndOfDayToUtcIso('2026-12-31')`, `eligiblePlans: ['pro', 'plus', 'ultra']`, `eligibleIntervals: ['monthly']`, `stackableWithYearly: false`). |

---

### D.4 API Routes & Server Actions

| Route / Action | Method | Auth & RBAC | Rate Limit | Exact Behavior & Response |
|---|---|---|---|---|
| `GET /api/promo/config` | `GET` | Public (reads optional session + `x-vercel-ip-country` header to resolve `'NGN'` vs `'USD'` display currency) | Cached `no-store` (per-user tier + live promo state) | Loads `SiteModalConfig (entry_promo)` and `PromoBannerConfig (top_announcement)` with `include: { promo: true }`. Counts active reservations/redemptions for linked promo. Runs `evaluateLinkedPromoModal()` & `evaluateLinkedPromoBanner()`. If `isPaidUser` or `!eval.canShow`, returns `modal.enabled = false` / `banner.enabled = false`. Returns `{ modal: ResolvedModalPayload \| null, banner: ResolvedBannerPayload \| null, user: { loggedIn: boolean, tier, isPaidUser }, currency: 'USD' \| 'NGN' }`. Never leaks internal admin metadata (`cooldownDays` only used inside `shouldShowSiteModal` logic, never rendered as copy). |
| `POST /api/promo/claim-lead` | `POST` | Public (used when `modal.requireEmail === true`) | 10 req/min per IP + email (`429`) | Validates `{ email: z.string().email(), promoId: z.string().cuid() }`. Verifies promo is currently active via `quote()`. Upserts `PromoClaimEligibility` (`(promoId, emailNormalized)`), optionally triggers double opt-in newsletter signup ONLY if user checked separate opt-in checkbox (no dark-pattern forced newsletter subscription), returns `{ ok: true, code: promo.code, discountLabel: quote.label, pricingUrl: '/pricing?promo=...' }`. |
| `app/admin/actions.ts` (`adminSaveSiteModalConfig`, `adminSavePromoBannerConfig`) | Server Actions | `verifyAdmin()` + `AuditLog` write | Zod-validated | Validates all template strings via `validatePromoTemplate()`; rejects unknown `{{tokens}}` or HTML tags with field-level errors. If `enabled === true` and `variant === 'promo'`, requires a valid `promoId` whose linked `PromoCode` exists (warns if paused/expired). Revalidates `/admin`, `/`, `/pricing`. |

---

### D.5 UI Components, Responsive Spec & Accessibility

1. **`components/SiteModal.tsx` (Shared Primitive — Workstream O + D):**
   - Renders inside unified `<Dialog open={open} onClose={onClose} size="lg" mobileSheet bare>` (`components/ui/dialog.tsx`).
   - **Desktop (`>=768px`):** Clean 2-pane horizontal split (`grid-cols-[220px_1fr]`). Left pane renders semantic-token inline SVG `HeroArt` (`bg-surface-2 border-r border-border`) — zero external image waterfalls. Right pane renders eyebrow badge (`{{discount_label}}`), H2 headline, body copy, code pill (when unlocked), single primary CTA (or inline email-unlock form when `requireEmail === true` — **never** two competing CTAs simultaneously).
   - **Mobile (`<768px`, tested at `320px`, `375px`, `440px`):** Automatically renders as bottom sheet (`mobileSheet`) with drag handle, compact top badge (omits side art to fit cleanly above keyboard without scroll), `min-h-[44px]` touch targets, `pb-[env(safe-area-inset-bottom)]`.
   - **Zero Internal Leaks:** Never prints `"Cooldown: N days"`, `"session_cap"`, or `"promoId"`.
   - **Preview Mode Prop (`previewMode?: 'desktop' | 'mobile'`):** Allows `AdminPromoManager` to render the **exact** `SiteModal` presentation inline inside a framed preview container (`375px` mobile frame or `680px` desktop frame) without portal mounting.
   - **Motion:** Enters via `enter(panelRef.current, isMobile ? 'sheet' : 'dialog')` from `lib/motion.ts`.

2. **`components/EntryPromoModal.tsx`:**
   - Thin runtime wrapper mounted once in `app/layout.tsx`.
   - Calls `GET /api/promo/config`, passes `isAuthenticated: Boolean(data?.user?.loggedIn)` (fixes live bug!) to `shouldShowSiteModal()`.
   - Tracks `inputFocusedOrRecentlyTyped` (true while any `<input|textarea|select|[contenteditable]>` is focused or within 3s of blur), `createdLinkThisSession` (via `sessionStorage` flag set by QuickCreate/LinkForm), and `dismissedAnyModalThisSession`.
   - Renders `<SiteModal variant="promo" ... />`.

3. **`components/AdminPromoManager.tsx` (Full Refactor):**
   - **Tab 3 — Promo Codes Engine (now primary authoring tab):**
     - Uses unified `<Dialog size="lg" mobileSheet>` (replacing hand-rolled `fixed inset-0` overlay at lines 1034–1211).
     - **Discount Type Switch:** Segmented toggle `Percent (%)` vs `Fixed Amount (USD + NGN)`.
       - When `Percent`: single input `1–100%`.
       - When `Fixed`: dual currency minor-unit inputs (`USD Off ($)` stored as `offUsdCents`, `NGN Off (₦)` stored as `offNgnKobo`) with live FX sanity hint.
     - **Lagos Timezone Window Picker:** `Start Date (WAT)` + `End Date (WAT)` with explicit badge `Africa/Lagos (UTC+1 · ends 11:59 PM WAT)` and live computed UTC ISO preview (`2026-12-31T22:59:59Z`).
     - **Duration Selector:** `Once (first cycle only)` | `Repeating (N cycles, min 2)` | `Forever (every cycle)`.
     - **Eligibility Controls:** Plan multi-select pills (`Pro`, `Plus`, `Ultra`), Interval checkboxes (`Monthly`, `Yearly`), `Stackable with Yearly 20% discount` switch, `New subscribers only` switch, `Require email unlock` switch, `Max total redemptions` (blank = unlimited), `Per-account limit` (default `1`).
     - **Quick Presets:** `$1 Festive` (`FESTIVE1`, fixed `$1 / ₦1,500`, once, Lagos Dec 31), `Black Friday 40%` (`BLACKFRIDAY40`), `Flash Sale 25%` (`FLASH25`).
     - Table shows `Version (v1)`, `Discount` (both `$1 / ₦1,500` for fixed), `Duration`, `Window (WAT)`, `Applied / Reserved / Max`, `Status` (`draft | active | paused | archived`), and inline `Edit` + `Archive` actions.
   - **Tab 2 — Entry Promo Modal (Strictly Linked):**
     - **REMOVES** free-text `Discount Percent (%)` (`lines 761-776`) and free-text `Promo Code` (`lines 811-824`).
     - Replaces with required **Linked Promo Code `<select>`** (`promoId`) listing active/draft `PromoCode` records with their server-computed label & Lagos expiry. Shows a read-only summary chip of the linked promo's real terms + `"Edit promo code"` jump link.
     - Template copy inputs (`Badge`, `Headline`, `Body`, `CTA Label`) include clickable token insertion pills (`{{discount_label}}`, `{{ends_at}}`, `{{code}}`) and real-time validation flagging unknown tokens.
     - **Live Preview with Mobile (`375px`) / Desktop (`680px`) + Currency (`USD`/`NGN`) Toggle:** Renders the real `<SiteModal previewMode={...} />` using interpolated output from `evaluateLinkedPromoModal()`.
   - **Tab 1 — Top Announcement Bar:** Same `promoId` link dropdown, token pills, and live preview backed by `evaluateLinkedPromoBanner()`.
   - **Cleanup:** Remove `Preview Promo` / `Test Promo Modal` buttons from `components/WorkspaceShell.tsx:524, 651, 660, 978, 1210, 1359`.

---

### D.6 Verification & Test Plan (Workstream D)

1. **Unit Tests (`tests/promo-modal-link.test.ts` + `tests/promo-tokens.test.ts`):**
   - `validatePromoTemplate()` accepts `{{discount_label}}`, `{{ends_at}}`, `{{code}}`; rejects `{{discount}}`, `{{user_email}}`, `<script>alert(1)</script>`, `<img onerror=...>`.
   - `interpolatePromoTemplate()` formats Lagos expiry accurately and escapes special characters.
   - `evaluateLinkedPromoModal()` suppresses modal when linked promo is `paused`, `archived`, `draft`, expired by 1 second in Lagos time, or at `maxRedemptions`, and updates badge automatically when linked promo changes from `40%` to fixed `$1`.
2. **Integration Tests (`tests/promo-config-api.test.ts`):**
   - `GET /api/promo/config` returns `modal: null` when linked promo is paused or when caller is a Pro/Plus/Ultra subscriber.
   - `GET /api/promo/config` with `x-vercel-ip-country: NG` resolves `₦1,500 OFF` badge from fixed NGN promo.
   - `POST /api/promo/claim-lead` creates `PromoClaimEligibility` idempotently and enforces rate limits.
   - Non-admin calling `adminSaveSiteModalConfig` -> `403` / throws Unauthorized.
3. **Playwright E2E (`tests/e2e/promo-modal-admin.spec.ts`):**
   - Admin loads `$1 Festive` preset -> creates `FESTIVE1` -> links in Modal tab -> toggles Mobile (`375px`) and Desktop (`1280px`) preview -> verifies real `SiteModal` renders `$1 OFF` and `FESTIVE1` with zero `Cooldown:` text.
   - Public visitor at `375×667` sees bottom-sheet `SiteModal` with single CTA; typing in QuickCreate input suppresses modal; dismissing sets cooldown and hides modal on reload.

### D.7 Commit Strategy (Workstream D)
1. `feat(promos): add SiteModalConfig & PromoBannerConfig Prisma models with PromoCode FK and aiCache backfill`
2. `feat(promos): add allowlisted template token validator/interpolator and upgrade evaluateLinkedPromoModal()`
3. `feat(promos): wire /api/promo/config and /api/promo/claim-lead to linked PromoCode quote engine`
4. `feat(ui): build shared SiteModal (promo variant) and fix EntryPromoModal auth-state & lead-claim wiring`
5. `feat(admin): refactor AdminPromoManager with promoId linkage, USD/NGN fixed inputs, Lagos picker, $1 Festive template & live Mobile/Desktop preview; remove non-admin preview triggers from WorkspaceShell`

---

## Workstream X — Entitlements Matrix SSOT

### X.1 Current State & Audited Gaps

#### A. Cross-File Discrepancy Audit (Real Codebase Verification)

| Capability | `lib/entitlements.ts` (Current) | `lib/plans.ts` (Current) | `lib/stripe.ts` / `app/page.tsx` | `PricingTable.tsx` / `ComprehensiveFeatureMatrix.tsx` | Authoritative Resolution (Workstream X) |
|---|---|---|---|---|---|
| **Ultra unlimited sentinel** | `null` (`lines 317,318,331,340,347`) | **`999999`** (`lines 181,182,187,190-199` — 13 times!) | `lib/stripe.ts:48` (`maxLinks: 999999`); `app/api/links/[id]/export/route.ts:59` (`999999`); `lib/ai/features/campaign-orchestrator.ts:89` (`999999`) | Displays `"Unlimited"` | **`null` everywhere.** Delete all `999999` literals; enforce via CI lint test. |
| **Admin AI limit display** | `isAdmin` resolves to `'ultra'` (`line 408`) | `isAdmin` returns `'ultra'` | **`app/page.tsx:174-175` hardcodes `999.0`** -> renders `$999.00` in `PlanUsageMeter.tsx:165` | N/A | Return `null` (Unlimited) for Admin AI budget in `PlanUsageMeter`; never show `$999.00`. |
| **Monthly AI credits** | `25 / 150 / 450 / 900` cents (`$0.25/$1.50/$4.50/$9.00`) (`lines 179,237,295,353`) | `$0.25 / $1.50 / $4.50 / $9.00` (`lines 84,117,150,183`) | `lib/ai/flags.ts:26-54` reads `lib/plans.ts` | **`PricingTable.tsx:363,446,537,628`** & **`ComprehensiveFeatureMatrix.tsx:1005-1008`** hardcode **`$0.50 / $5 / $15 / $50`**! | Drive ALL pricing cards & matrix rows from `ENTITLEMENTS[tier].ai_credits_monthly_cents`. Flagged in **Appendix C #3 (`needs-decision`)**: keeping margin-safe `$0.25/$1.50/$4.50/$9.00` as default until product owner approves raising. |
| **White-label (remove branding)** | Free `false`, Pro `false`, Plus **`true`**, Ultra **`true`** (`lines 174,232,290,348`) | `pro.branded_footer: false` (`line 122`); `white_label.requiredTier: 'pro'` (`line 302`) | `ExportCustomizerModal.tsx:62` & `PrintTemplateModal.tsx:651` allow `pro` | `ComprehensiveFeatureMatrix.tsx:561-566`: Plus `true` (Pro `false`); `570-575`: Ultra only | **Authoritative: Plus & Ultra (`white_label: true` on Plus/Ultra; `false` on Free/Pro).** Align `ExportCustomizerModal`, `PrintTemplateModal`, `lib/plans.ts`, and `ComprehensiveFeatureMatrix`. |
| **Pages / Business Profiles** | `pages_live: 1 / 3 / 10 / null` + Free `pages_free_trial_business_page: true` | `microsaas.menu: 0 / 2 / 10 / 999999`; `landing_page: 3 / 3 / 10 / 999999` (`line 100` gives Free 3!) yet `FEATURE_REQUIREMENTS.landing_page.requiredTier: 'plus'` (`line 308`) | `lib/ai/flags.ts:86`: `landing-page-builder` is `'free'` | Matrix has **3 conflicting rows**: `707-710` (`1/3/10/Unlim`), `859-862` (`false/false/3/Unlim`), `1254-1257` (`false/1/3/Unlim`), `1188-1191` (`false/2/10/Unlim`) | **Authoritative:** `pages_live: 1` (Free: 1 permanent vCard + 1 30-day trial business page via Y), Pro `3`, Plus `10`, Ultra `null`. Delete contradictory hardcoded rows; generate matrix from `ENTITLEMENTS`. |
| **AI QR Art** | Plus `true`, Ultra `true` (`line 267`) | `ai_qr_art.requiredTier: 'plus'` (`line 284`) | `lib/ai/flags.ts:96`: `'plus'` | `ComprehensiveFeatureMatrix.tsx:888-890`: Plus `false`, Ultra `true`! | **Authoritative:** Plus & Ultra (`qr_ai_art: true`). |
| **Webhooks** | Plus `true`, Ultra `true` (`line 276`) | Not modeled | N/A | `PricingTable.tsx:552` says Plus includes webhooks; `ComprehensiveFeatureMatrix.tsx:967-970` says Ultra only! | **Authoritative:** Plus & Ultra (`routing_webhooks: true`). |
| **Analytics retention / range** | `7 / 30 / 90 / 365` days (`lines 162,220,278,336`) | Not modeled | `lib/ai/features/campaign-analyst.ts:50,125` hardcodes `30 / 30 / 90 / 3650` | `ComprehensiveFeatureMatrix.tsx:829-832`: `7 / 30 / 90 / Unlimited Forever` | **Authoritative:** `analytics_range_days: 7 / 30 / 90 / 365`. Update `campaign-analyst.ts` & matrix. |
| **CSV scan export** | Add explicit `analytics_csv_export_rows: 0 / 100 / 1000 / null` | `csv_export.requiredTier: 'pro'` | `app/api/links/[id]/export/route.ts:59`: `Pro 100, Plus 1000, Ultra 999999` | `ComprehensiveFeatureMatrix.tsx:801-804`: Pro `false`, Plus `1,000`, Ultra `Uncapped` | **Authoritative:** Free `0` (false), Pro `100`, Plus `1000`, Ultra `null` (unlimited). |
| **Bulk import rows** | `25 / 100 / 1000 / 5000` (`lines 180,238,296,354`) | `bulk_import.requiredTier: 'pro'` (`line 314`) | `BulkImportWizard.tsx:91`: `['pro','plus','ultra']` | `ComprehensiveFeatureMatrix.tsx:916-920`: Ultra only (`500 URLs`) | **Authoritative:** Free `25` rows/job, Pro `100`, Plus `1000`, Ultra `5000`. |
| **Workspace seats** | `1 / 1 / 3 / 10` (`lines 192,250,308,366`) | Not modeled | N/A | `ComprehensiveFeatureMatrix.tsx:1023-1026`: Ultra `"Unlimited Seats & Roles"` | **Authoritative:** `1 / 1 / 3 / 10` (see Appendix C #6). |
| **QR Logo/Shapes/Frames & Custom Color** | Free color `true`, Pro logo/shapes/frames `true` | Not modeled | `QrArtStudio.tsx:163`: `['plus','ultra']` | `ComprehensiveFeatureMatrix.tsx:266-269`: Logo Plus+; `284-287`: Color Pro+ | **Authoritative:** `qr_custom_color: true` on Free+ (4 presets on anon); `qr_logo_shapes_frames: true` on Pro+; `qr_ai_art: true` on Plus+. |
| **300 DPI PNG export** | Free `true` (`line 153`) | Free `true` (`line 108`) | `PricingTable.tsx:378`: Free 300 DPI | `ComprehensiveFeatureMatrix.tsx:193`: Free `"150 DPI"` | **Authoritative:** `qr_export_png_300dpi: true` on Free+ (512px PNG on anonymous). |
| **Custom back-half** | Free `true` (`line 145`), Anon `false` (`line 87`) | Not modeled | `app/actions.ts:21-26` allows Free | `ComprehensiveFeatureMatrix.tsx:620-623`: Pro+ only | **Authoritative:** `custom_back_half: true` on Free+; `false` on Anonymous. |
| **Direct adoption of `checkEntitlement` / `useEntitlement`** | **0 runtime callers** in `app/`, `components/`, `lib/`! | **28+ files** still import `evaluatePublishRequirements` / `getPlanEntitlements` | **19 files** still run raw `tier ===` / `['plus','ultra'].includes(...)` | Static hardcoded JSX | Migrate every single call site below to `checkEntitlement()` / `useEntitlement()`. |

#### B. Complete Inventory of Scattered Tier Checks & Magic Numbers -> Exact Migration Target

| File:Line | Current Code | Target Replacement (`checkEntitlement` / `useEntitlement`) |
|---|---|---|
| `app/page.tsx:156-176` | Hardcoded `linkLimits`, `scanLimits`, and `aiLimitUsd = isAdmin ? 999.0 : ...` | `checkEntitlement(actor, 'links_total', activeLinksCount, { mode: 'use' })`, `scans_monthly`, `ai_credits_monthly_cents` (pass `null` for admin/unlimited; never `999.0`). |
| `app/id/[shortCode]/route.ts:78-96` | `if (userTier === 'free') ... else if (userTier === 'pro') ... else if (userTier === 'plus')` | Build `actor` with active `GraceWindow`, call `checkEntitlement(actor, 'routing_time_slots', count, { mode: 'use' })`, `routing_device_os`, `routing_geo_country`, `routing_rules_max`. |
| `app/domains-actions.ts:614, 651, 694` | `if (!isAdmin && userTier !== 'ultra')` (custom NS, catch-all, DMARC shield) | `checkEntitlement(actor, 'domain_fleet_enterprise', 1, { mode: 'create' })` (Ultra-only key added to matrix). |
| `app/domains-actions.ts:729, 772` | `if (!isAdmin && !['plus', 'ultra'].includes(userTier))` (bio page) | `checkEntitlement(actor, 'custom_domains', 1, { mode: 'use' })` (or `pages_live` + `white_label`). |
| `lib/domains/actions.ts:19, 31, 38` | `ALLOWED_TIERS = ['plus', 'ultra']` & `if (userTier === 'plus') existingCount >= 1` | `checkEntitlement(actor, 'custom_domains', existingCount + 1, { mode: 'create' })`. |
| `app/api/links/[id]/export/route.ts:50, 59` | `['pro','plus','ultra'].includes(userTier)` & `maxRows = ... ? 999999 : ...` | `checkEntitlement(actor, 'analytics_csv_export_rows', 1, { mode: 'use' })`; slice using `res.limit === null ? undefined : res.limit`. |
| `lib/ai/features/campaign-orchestrator.ts:89-104` | `const linkLimits = { free: 5, pro: 50, plus: 500, ultra: 999999 }` | `checkEntitlement(actor, 'links_total', currentActive + totalNew, { mode: 'create' })` & `bulk_import_rows_per_job`. |
| `lib/ai/features/campaign-analyst.ts:50, 125` | `retentionDays = userTier === "ultra" ? 3650 : userTier === "plus" ? 90 : 30` | `ENTITLEMENTS[resolveEffectiveTier(actor, 'use')].analytics_range_days`. |
| `lib/ai/features/landing-page-builder.ts:133-159` | `evaluatePublishRequirements` + `if (!isAdmin && userTier !== "ultra")` | `checkEntitlement(actor, 'pages_live', existingCount + 1, { mode: 'create' })` (plus Workstream Y trial path for Free). |
| `lib/ai/flags.ts:23-168` | `TIER_CONFIGS` reads `lib/plans.ts`; `assertFeatureAccess()` compares `tierConfig.level` | Read `ENTITLEMENTS[tier].ai_credits_monthly_cents / 100`; delegate `assertFeatureAccess()` to `checkEntitlement(actor, FEATURE_TO_ENTITLEMENT_KEY[feature], 1, { mode: 'use' })`. |
| `app/api/v1/links/route.ts:84-96` | Direct `ENTITLEMENTS[tier]?.links_total` (bypasses admin & grace) | `checkEntitlement(actor, 'links_total', currentCount + 1, { mode: 'create' })` + `can(rbacActor, 'links:write')`. |
| `app/api/v1/usage/route.ts:25-43` | Direct `ENTITLEMENTS[tier]` + hardcoded `grace: null` | Resolve `actor` with active `GraceWindow`; return both `limits` (`null` = unlimited) and live `grace` metadata. |
| `app/api/mcp/route.ts:51-130` | No auth or `mcp_writes_per_day` check | Authenticate API key/session + `can()` + `checkEntitlement(actor, 'mcp_writes_per_day', writesToday + 1, { mode: 'create' })`. |
| `app/actions.ts:65, 88, 204, 266` | `getPlanEntitlements` + `evaluatePublishRequirements` | `checkEntitlement()` batch helper `evaluateEntitlements(actor, checks, { mode: 'create' })`. |
| `app/api/menu/route.ts:30, 64, 78` | `evaluatePublishRequirements` blocking Free with `microsaas.menu = 0` | `checkEntitlement(actor, 'pages_live', ...)` + Workstream Y `FreePublishLedger` trial path. |
| `app/api/microsaas/[id]/route.ts:132-164` | `evaluatePublishRequirements` | `evaluateEntitlements()` + Workstream Y trial check. |
| `app/api/shortener/route.ts:20, 57, 223` / `app/api/vcard/route.ts:22, 51, 65` / `app/api/wifi/route.ts:21, 49, 63` | `getPlanEntitlements` + `evaluatePublishRequirements` | `evaluateEntitlements()` using `ENTITLEMENTS` (no `999999`). |
| `app/api/qr/export/route.ts:145` & `app/api/qr/preview/route.ts:70` | `evaluatePublishRequirements` | `checkEntitlement(actor, 'qr_export_svg_pdf' \| 'qr_export_print_sheets' \| 'white_label')`. |
| `components/BrandedDomainsManager.tsx:75-76` | `['plus','ultra'].includes(userTier)` | `useEntitlement('custom_domains', { tier, isAdmin, usage: domains.length + 1 })`. |
| `components/BulkImportWizard.tsx:91, 134` | `['pro','plus','ultra'].includes(userTier)` | `useEntitlement('bulk_import_rows_per_job', { tier, isAdmin, usage: rowCount })`. |
| `components/CampaignAnalyst.tsx:102-103` | `['pro','plus','ultra'].includes(userTier)` | `useEntitlement('agents_link_campaign', { tier, isAdmin })`. |
| `components/DomainFleetOperabilities.tsx:82` & `components/NameLaunchService.tsx:1131-1132` | `isUltraUser` / `isPlusOrUltra` raw array checks | `useEntitlement('domain_fleet_enterprise', ...)` and `useEntitlement('custom_domains', ...)`. |
| `components/ExportCustomizerModal.tsx:62-64, 811` & `components/PrintTemplateModal.tsx:651` | Raw `['pro','plus','ultra'].includes(tier)` for `white_label` (wrong tier!) and `['plus','ultra']` for SVG/PDF | `useEntitlement('white_label', ...)`, `useEntitlement('qr_export_svg_pdf', ...)`, `useEntitlement('qr_export_print_sheets', ...)`. |
| `components/LinkList.tsx:535, 554, 566, 715` | Raw `['plus','ultra']` and `['pro','plus','ultra']` inline checks | `useEntitlement('qr_ai_art', ...)`, `useEntitlement('qr_export_svg_pdf', ...)`, `useEntitlement('routing_device_os', ...)`. |
| `components/PageEditor.tsx:98, 190` | `['plus','ultra'].includes(userTier)` | `useEntitlement('pages_live', ...)` + Workstream Y trial eligibility. |
| `components/QrArtStudio.tsx:163, 827, 888` & `components/QrCodeCard.tsx:64, 271` | `['plus','ultra'].includes(userTier)` | `useEntitlement('qr_ai_art', ...)` & `useEntitlement('qr_export_svg_pdf', ...)`. |
| `components/WorkspaceOverviewTab.tsx:86-87` | `isPaid` / `isUltra` raw string comparisons | `useEntitlement()` per gated widget. |
| `lib/plans.ts:78-211` & `lib/stripe.ts:48` | Duplicate `PLANS` with `999999` | Derive `lib/plans.ts` & `lib/stripe.ts` strictly from `ENTITLEMENTS` (`null` for unlimited); deprecate `getPlanEntitlements` in favor of `ENTITLEMENTS`. |

---

### X.2 Complete 36-Row Authoritative Entitlements Matrix

Every row below has a 1:1 key in `ENTITLEMENTS` (`lib/entitlements.ts`) and drives **both** runtime enforcement and `/pricing` UI generation (`lib/pricing/matrixData.ts`). `null` strictly means Unlimited.

| # | Capability Row | `EntitlementKey` | Anonymous | Free | Pro (`$4.99/mo`) | Plus (`$11.99/mo`) | Ultra (`$19.99/mo`) |
|---|---|---|---|---|---|---|---|
| 1 | Active dynamic links | `links_total` | `5` (30d unclaimed) | `5` | `50` | `500` | `null` (Unlimited) |
| 2 | Monthly redirect scans | `scans_monthly` | `1,000` | `1,000` | `25,000` | `250,000` | `null` (Unlimited) |
| 3 | Custom back-half slug | `custom_back_half` | `false` | `true` | `true` | `true` | `true` |
| 4 | Historical aliases per link (on edit) | `aliases_per_link` | `0` | `1` | `3` | `10` | `50` |
| 5 | Permanent `301` redirect mode | `redirect_301` | `false` | `false` | `false` | `false` | `true` |
| 6 | UTM tracking builder & auto-append | `utm_tracking` | `true` | `true` | `true` | `true` | `true` |
| 7 | QR custom foreground/background colors | `qr_custom_color` | `false` (4 presets) | `true` | `true` | `true` | `true` |
| 8 | QR center logo, module shapes & frames | `qr_logo_shapes_frames` | `false` | `false` | `true` | `true` | `true` |
| 9 | AI QR Art Studio | `qr_ai_art` | `false` | `false` | `false` | `true` | `true` |
| 10 | Saved QR Brand Kits | `qr_brand_kits` | `false` | `false` | `false` | `false` | `true` |
| 11 | QR export: 300 DPI PNG | `qr_export_png_300dpi` | `false` (512px PNG) | `true` | `true` | `true` | `true` |
| 12 | QR export: print sheets (A4/Letter/table tents) | `qr_export_print_sheets` | `false` | `false` | `true` | `true` | `true` |
| 13 | QR export: vector SVG & commercial PDF | `qr_export_svg_pdf` | `false` | `false` | `false` | `true` | `true` |
| 14 | QR export: bulk styled ZIP archive | `qr_export_bulk_styled` | `false` | `false` | `false` | `false` | `true` |
| 15 | Smart routing: time-of-day slots | `routing_time_slots` | `0` | `0` | `2` | `5` | `null` (Unlimited) |
| 16 | Smart routing: device OS (iOS/Android/Desktop) | `routing_device_os` | `false` | `false` | `true` | `true` | `true` |
| 17 | Smart routing: geo-country, language & referrer | `routing_geo_country` | `false` | `false` | `false` | `true` | `true` |
| 18 | Scan webhooks (HMAC-signed) | `routing_webhooks` | `false` | `false` | `false` | `true` | `true` |
| 19 | Link activation/expiry & burn-cap schedules | `link_activation_expiry` | `false` | `false` | `false` | `true` | `true` |
| 20 | Analytics date range & retention | `analytics_range_days` | `0` (counts only) | `7` days | `30` days | `90` days | `365` days |
| 21 | Analytics: location breakdown, heatmap & CSV | `analytics_location_heatmap` / `analytics_csv_export_rows` | `false` / `0` | `false` / `100` *(7d range, Brief T3)* | `true` / `100` | `true` / `1,000` | `true` / `null` |
| 22 | Analytics: map view, compare periods & UTM attribution | `analytics_map_compare_utm` | `false` | `false` | `false` | `true` | `true` |
| 23 | Analytics: PDF reports, scheduled digests, AI narrative & custom layout | `analytics_pdf_scheduled_ai` / `analytics_custom_layout` | `false / false` | `false / false` | `false / false` | `false / false` | `true / true` |
| 24 | Live hosted Pages (vCard, Business, Menu, Bio) | `pages_live` / `pages_free_trial_business_page` | `0` | `1` (+ 1× 30d business trial) | `3` | `10` | `null` (Unlimited) |
| 25 | Page template library | `page_templates_count` | `0` | `14` | `32` | `44` | `50` |
| 26 | Page Studio: commerce/cart, forms, motion, collections, CSS, versions | `studio_commerce_forms_motion` / `studio_collections` / `studio_custom_css` / `studio_version_history` | `false / false / false / 0` | `false / false / false / 3` | `true / false / false / 10` | `true / true / false / 30` | `true / true / true / 100` |
| 27 | Publish-time Looks (vCard + Business/Storefront) & styling | `looks_vcard_count` / `looks_business_count` / `looks_fonts_corners` / `looks_layout_variants` / `looks_token_editor_detach` | `0 / 0` | `3 vCard / 2 Business` (+ accent, logo, cover) | `6 / 6` + fonts/corners | `7 / 9` + layout variants & badge removal | `8 / 10` + token editor, custom CSS, detach to Studio |
| 28 | Custom branded domains & `"Made with DynamicQR"` removal | `custom_domains` / `white_label` / `domain_fleet_enterprise` | `0 / false / false` | `0 / false / false` | `0 / false / false` | `1 / true / false` | `null / true / true` |
| 29 | Mailing list subscribers & rich email blocks | `mailing_subscribers` / `email_blocks_media` / `email_blocks_promo_spotlight` / `email_blocks_per_recipient_wrapped` | `0` | `10` (text) | `50` (+ media) | `100` (+ promo/spotlight) | `500` (+ per-recipient Wrapped) |
| 30 | Monthly AI credits allowance (Appendix C #3) | `ai_credits_monthly_cents` | `$0` (`0`) | `$0.25` (`25`) | `$1.50` (`150`) | `$4.50` (`450`) | `$9.00` (`900`) |
| 31 | Bulk import rows per job | `bulk_import_rows_per_job` | `0` | `25` | `100` | `1,000` | `5,000` |
| 32 | Wrapped story, share images, public/email & studio | `wrapped_story` / `wrapped_share_images` / `wrapped_public_and_email` / `wrapped_platform_studio` | `false` | Story only | + Share images | + Public & email | + Platform Studio |
| 33 | Remote MCP writes per day | `mcp_writes_per_day` | `0` | `20` | `100` | `500` | `2,000` |
| 34 | Developer REST API live keys & Sandbox/OAuth | `rest_api_live_keys` / `sandbox_keys_oauth` | `false / false` | `false / false` | `false / false` | `false / true` | `true / true` |
| 35 | In-app Agents (Inline brief -> Campaign -> Daily -> Command Bar plans) | `agents_inline_brief` / `agents_link_campaign` / `agents_daily_background` / `agents_command_bar_plans` | `false` | Inline brief | + Link/campaign | + Daily background | + Command Bar plans |
| 36 | Workspace seats & Activity log retention | `workspace_seats` / `activity_log_days` | `1 / 0d` | `1 / 30d` | `1 / 90d` | `3 / 365d` | `10 / 730d` |

*(Additional keys to add to `EntitlementConfig` in `lib/entitlements.ts`: `analytics_csv_export_rows: number | null`, `routing_rules_max: number | null`, `domain_fleet_enterprise: boolean`, `mailing_lists_max: number`, `mailing_campaigns_monthly: number` so zero resource check ever falls back to legacy `lib/plans.ts`.)*

---

### X.3 Database & Prisma Schema Changes

No destructive changes required. Ensure `AiCredit.monthlyLimitUsd` is updated on every tier change (upgrade, downgrade after grace ends, admin tier change) directly from `ENTITLEMENTS[tier].ai_credits_monthly_cents / 100` (`Decimal(10, 2)`), and add `McpDailyUsage` counter table for Row #33 (`mcp_writes_per_day`):

```prisma
model McpDailyUsage {
  id          String   @id @default(cuid())
  userId      String
  dateLagos   String   // YYYY-MM-DD in Africa/Lagos
  writeCount  Int      @default(0)
  updatedAt   DateTime @updatedAt

  @@unique([userId, dateLagos])
  @@index([dateLagos])
}
```

---

### X.4 Shared Types, Services & Validation Schemas

| File Path | Exported Symbols & Exact Responsibilities |
|---|---|
| `lib/entitlements.ts` | Add the 5 missing keys (`analytics_csv_export_rows`, `routing_rules_max`, `domain_fleet_enterprise`, `mailing_lists_max`, `mailing_campaigns_monthly`). Export `evaluateEntitlements(actor, requirements, options)` returning `{ allowed, lowestCoveringPlan, blockers, upgradeButtonLabel }` — directly replacing `evaluatePublishRequirements` from `lib/plans.ts`. |
| `lib/entitlements/server.ts` | `getActorEntitlementContext(user: User \| null): Promise<{ actor: EntitlementActor; rbac: RbacActor \| null; activeGrace: GraceWindow \| null }>`. Loads the user's active `GraceWindow` (Workstream Z) and `WorkspaceMember` role (Workstream AG, defaulting single-user workspaces to `'owner'`), detects super-admin, and returns a single context object passed to `can()` and `checkEntitlement()`. |
| `hooks/useEntitlement.ts` | Extend with `EntitlementProvider` (hydrated once in Workspace/App layout with `{ tier, isAdmin, graceFromTier, graceEndsAt }`) so components simply call `useEntitlement('qr_ai_art')` or `useEntitlement('links_total', { usage: count + 1, mode: 'create' })` without prop-drilling `userTier`/`isAdmin` across 20 components. Keep explicit `options` override backward-compatible. |
| `lib/pricing/matrixData.ts` | Pure generator building BOTH the 4-tier `PricingTable` summary specs AND the categorized `ComprehensiveFeatureMatrix` rows directly from `ENTITLEMENTS` and `TIER_PRICING` — making drift between pricing UI and server enforcement structurally impossible. |
| `lib/plans.ts` & `lib/stripe.ts` | Remove `999999` completely; replace `maxLinks: 999999` with `maxLinks: ENTITLEMENTS.ultra.links_total` (`null`). Keep `TIER_PRICING` and `PlanTier` in `lib/plans.ts`; forward `evaluatePublishRequirements` as a thin deprecated adapter over `evaluateEntitlements()` during transition, then delete once all callers migrate. |

---

### X.5 API Routes & Server Actions

Every protected route/action adopts the exact two-step gate pattern:
```ts
// 1. Auth + Workspace RBAC (AG)
const ctx = await getActorEntitlementContext(user);
if (!can(ctx.rbac, 'links:write', { workspaceId })) {
  return problemResponse({ code: 'forbidden', title: 'Insufficient role', status: 403, detail: 'Requires Editor role or higher.' });
}
// 2. Plan Entitlement (X + Z grace awareness)
const ent = checkEntitlement(ctx.actor, 'links_total', currentActiveCount + 1, { mode: 'create' });
if (!ent.allowed) {
  return problemResponse({
    code: ent.isQuotaCap ? 'limit_reached' : 'entitlement_required',
    title: ent.reason || 'Plan upgrade required',
    status: ent.isQuotaCap ? 402 : 403, // Canonical E14: 403 entitlement_required (plan gate), 402 limit_reached (quota/budget cap)
    detail: ent.reason || undefined,
    extra: { key: ent.key, limit: ent.limit, used: ent.used, upgradeTo: ent.upgradeTo },
  });
}
```
Apply this pattern across all 19 server routes/actions listed in Section X.1B, including `POST /api/mcp` (`mcp_writes_per_day` atomic upsert increment on canonical `McpDailyWriteCounter` keyed by `@@unique([workspaceId, dayKey])` in `Africa/Lagos` timezone).

> **Canonical Entitlement Keys Note (`X` / `T3`):**
> - Include explicit `routing_day_schedule` (`'none' | 'weekdays_weekends' | 'custom_recurring' | 'multi_calendar_holidays'`) and `routing_timezones` (`'none' | 'all' | 'per_branch_sync'`) keys inside `ENTITLEMENTS`.
> - Free-tier CSV export (`analytics_csv_export_rows`): align with Brief `T3` (`100` rows within Free's 7-day range) instead of `0`, ensuring every tier can export any visible card as CSV within its allowed date range.

---

### X.6 UI Components, Responsive Spec & Accessibility

- **`components/PricingTable.tsx`:** Reads every stat (`Links & Scans`, `Mailing & AI`, bullet limits) from `lib/pricing/matrixData.ts` (derived from `ENTITLEMENTS`). Replaces raw hex classes with semantic tokens (`bg-card`, `border-border`, `text-foreground`, `text-brand`). Segmented mobile selector (`Free | Pro | Plus | Ultra`) at `320px–767px` with `role="tablist"` & keyboard arrow navigation.
- **`components/ComprehensiveFeatureMatrix.tsx`:** Replaces hardcoded `MASTER_FEATURES` (1,260 lines of drifted static strings) with generated 36-row matrix from `lib/pricing/matrixData.ts` grouped into clean categories, zero competitor names, zero contradictory rows.
- **`components/PlanUsageMeter.tsx`:** Never renders `999999` or `$999.00`. When `maxLinks === null` / `maxScans === null` / `aiLimitUsd === null` (Ultra or Admin), displays `"Unlimited"` text badge with no fake 100%-filled bar (`PlanUsageMeter.tsx:120,150`). Moves full usage breakdown to `/settings` (Billing tab); Home only shows a 1-line compact warning when any capped metric reaches `>= 80%`.
- **`components/PublishDraftBar.tsx`:** Refactored to accept `EntitlementEvaluation` (from `lib/entitlements.ts`) and uses semantic tokens + `<Dialog mobileSheet>` for `FeatureUpgradeModal` (replacing hand-rolled `fixed inset-0 z-[120]` at line 197).

---

### X.7 Verification & Test Plan (Workstream X)

1. **Entitlements Contract Test (`tests/entitlements-contract.test.ts`):**
   - Iterates **all 36 matrix rows** and **every key in `EntitlementConfig`** across all 5 tiers (`anonymous`, `free`, `pro`, `plus`, `ultra`): verifies monotonic non-decreasing privileges (`anonymous <= free <= pro <= plus <= ultra`), verifies `null` (never `999999` or `99900`), verifies `formatEntitlementLimit(null) === 'Unlimited'`.
   - Imports `lib/pricing/matrixData.ts` and asserts every single tier cell displayed on `/pricing` matches `ENTITLEMENTS[tier]` exactly (zero drift possible).
   - Iterates a registry of every gated UI control (`GATED_UI_CONTROLS` covering Links, Routing, QR Studio, Exports, Domains, Pages, Looks, Mailing, Bulk Import, Wrapped, Agents, MCP, REST API, Seats) and asserts `useEntitlement` / `checkEntitlement` output matches expected unlock tier & `upgradePriceMonthlyUsd`.
2. **Static Regression CI Guard (`tests/no-scattered-entitlements.test.ts`):**
   - Scans `app/`, `components/`, `lib/` and FAILS if it finds:
     - literal `999999` or `999.0` (AI cap) or `$999.00`
     - raw `['plus', 'ultra'].includes(`, `['pro', 'plus', 'ultra'].includes(`, `userTier === 'ultra'` outside `lib/entitlements.ts`, `app/api/webhooks/*`, `app/admin/actions.ts`, and `lib/domains/fxEngine.ts` (which uses `'premium'/'standard'` for TLD wholesale tiers, not user plans).
     - any competitor names (`Bitly`, `TinyURL`, `Linktree`, `Framer`, `Dub`).
3. **Grace Mode Tests (`tests/entitlements.test.ts`):** Verify `mode: 'create'` blocks over-cap creation immediately during grace while `mode: 'use'` permits existing resources until `graceEndsAt`.
4. **Playwright E2E (`tests/e2e/entitlements-ui.spec.ts`):** At `320×568`, `375×667`, `440×956`, `1280×800`: load `/pricing` and Workspace as Free, Pro, Plus, Ultra, and Admin; assert `0` occurrences of `999999` or `$999.00` in DOM text; assert every pricing card matches `GET /api/v1/usage` limits.

### X.8 Commit Strategy (Workstream X)
1. `feat(entitlements): complete 36-row ENTITLEMENTS config, McpDailyUsage model, server context helper & EntitlementProvider`
2. `refactor(entitlements): eliminate 999999/$999.00 from lib/plans.ts, lib/stripe.ts, app/page.tsx, export & campaign-orchestrator`
3. `refactor(api): migrate all server actions, API routes, redirect router & MCP endpoint to can() + checkEntitlement()`
4. `refactor(pricing): generate PricingTable & ComprehensiveFeatureMatrix directly from ENTITLEMENTS and migrate UI gates to useEntitlement()`
5. `test(entitlements): add 36-row contract test, static regression CI guard & Playwright viewport verification`

---

## Workstream Y — Free-Tier 30-Day Business Page Publishing

### Y.1 Current State & Audited Gaps

| File:Line | Observed Current State | Severity & Exact Defect |
|---|---|---|
| `lib/lifecycle/publication.ts:1-123` | Pure state machine (`startFreeTrialPublication`, `applyOneTimeExtension`, `derivePublicationState`, `getPublishCtaConfig`) exists with unit tests (`tests/lifecycle-publication.test.ts`). | **Critical:** Imported **0 times** in `app/`, `components/`, or `lib/`. Also lacks Day 20 / Day 25 / Day 30 / Day 35 / Day 125 notice scheduler, lacks `FreePublishLedger` abuse guard, and lacks Z non-stacking check. |
| `prisma/schema.prisma:109-116, 399-414` | `LandingPage` has only `published: Boolean`; `MicroSaasItem` has only `active: Boolean`. | **Critical:** No `FreePublishLedger` table (so delete + recreate would reset trial), no `publicationState`, `firstPublishedAt`, `freeEndsAt`, `extensionEndsAt`, `extensionUsed`, `pausedAt`, `archivedAt`, `lookId`, or `PublicationNoticeLog`. |
| `app/api/menu/route.ts:70-102` & `app/api/microsaas/[id]/route.ts:110-177` | Rejects Free users publishing a business profile (`microsaas.menu = 0`) with HTTP `403`. | **High:** Free users cannot publish their 1 free 30-day business page at all! |
| `components/PublishDraftBar.tsx:44-170` | Renders generic `Publish` + `Save to Draft`; on Free business page, forces immediate `Upgrade to Pro` wall. | **High:** Missing exact 2-button UX (`Publish free for 30 days` + `Save draft`, `Upgrade to Pro to publish` + `Save draft`, `Publish` + `Save draft`), missing helper line `"Keep it live after 30 days with Pro."`, missing publish-time Look picker step (Free Looks only) and auto-applied eligible promo from C. |
| `lib/catalog/loadMenuPage.ts:96-98` & `app/page/[shortCode]/page.tsx:79-81` | Redirects inactive/unpublished pages to `/preview-required` (`"Publish to activate this code"` + `"Open Workspace"` / `"View Plans"`). | **High:** Exposes internal draft/paywall UI to customers scanning a QR code! Must render neutral visitor paused page (`"This page is taking a break"`, HTTP `200`, `noindex`) when `paused_paywall`/`archived`, and a calm owner paused screen with JSON/vCard export, 5-day extension CTA, and upgrade CTA (with auto-applied promo). |
| Missing Cron & Emails | No `/api/cron/publication-lifecycle` route and no Day 0/20/25/30/35/125 emails. | **High:** Trials never transition in DB or notify owners before pausing. |

---

### Y.2 Database & Prisma Schema Changes

```prisma
enum PublicationStateEnum {
  draft
  live_free
  live_extension
  paused_paywall
  live_paid
  archived
}

// Immutable per-account wall-clock ledger — NEVER deleted on page delete or slug rename
model FreePublishLedger {
  id                  String    @id @default(cuid())
  userId              String    @unique
  user                User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  trialItemId         String?   // MicroSaasItem.id or LandingPage.id that consumed the trial (nullable if user later deleted the page)
  trialItemKind       String    @default("menu") // 'menu' | 'business_profile' | 'landing_page'
  firstPublishedAt    DateTime  // Immutable Day 0 wall-clock anchor
  freeEndsAt          DateTime  // Immutable firstPublishedAt + 30 days
  extensionUsed       Boolean   @default(false)
  extensionGrantedAt  DateTime?
  extensionSource     String?   // 'manual_tap' | 'checkout_auto_grant'
  extensionEndsAt     DateTime? // max(freeEndsAt, grantedAt) + 5 days
  createdAt           DateTime  @default(now())
  updatedAt           DateTime  @updatedAt

  @@index([freeEndsAt])
  @@index([extensionEndsAt])
}

model PublicationNoticeLog {
  id          String   @id @default(cuid())
  userId      String
  itemId      String
  noticeKey   String   // 'day_0' | 'day_20' | 'day_25' | 'day_30_paused' | 'day_35_ext_ended' | 'day_125_archived'
  sentAt      DateTime @default(now())

  @@unique([itemId, noticeKey])
  @@index([userId, sentAt])
}
```

Add additive publication lifecycle columns to **both** `MicroSaasItem` and `LandingPage` (and mirrored on unified `Page` model when U lands):

```prisma
  // Added to MicroSaasItem (lines 399-414) and LandingPage (lines 109-116)
  publicationState   PublicationStateEnum @default(draft)
  lookId             String               @default("look_signature")
  firstPublishedAt   DateTime?
  freeEndsAt         DateTime?
  extensionEndsAt    DateTime?
  extensionUsed      Boolean              @default(false)
  pausedAt           DateTime?
  archivedAt         DateTime?
  frozenAt           DateTime?            // Used by Workstream Z post-grace freeze
  frozenReason       String?              // 'downgrade_over_cap' | 'trial_expired'
```

Add composite index on both tables: `@@index([publicationState, freeEndsAt, extensionEndsAt])` and `@@index([userId, publicationState])`.

**Zero-Downtime Backfill (`scripts/backfill-publication-state.ts`):**
- Existing `MicroSaasItem` rows where `active = true` and owner `tier != 'free'` -> `publicationState = 'live_paid'`, `firstPublishedAt = createdAt`.
- Existing `MicroSaasItem` rows where `active = true` and owner `tier == 'free'` and `type == 'vcard'` -> `publicationState = 'live_paid'` (permanent Free vCard slot — NOT trial-gated).
- Existing `MicroSaasItem` rows where `active = false` -> `publicationState = 'draft'`.
- Existing `LandingPage` rows follow the identical rule.

---

### Y.3 Shared Types, Services & Validation Schemas

| File Path | Exported Symbols & Exact Responsibilities |
|---|---|
| `lib/lifecycle/publication.ts` | Extend existing pure module with: (1) `PublicationNoticeKey = 'day_0' \| 'day_20' \| 'day_25' \| 'day_30_paused' \| 'day_35_ext_ended' \| 'day_125_archived'`; (2) `getDuePublicationNotices(now, pub, tier, sentKeys)` implementing the exact timeline: Day 0 (published confirmation), Day 20 (10 days left), Day 25 (5 days left + 5-day extension unlocked), Day 30 (paused if no extension), Day 35 (paused after extension ends), Day 125 (`pausedAt + 90d` -> archived); (3) `isExtensionEligible({ now, pub, ledger, hasActiveGraceWindow }): { eligible: boolean; reason?: string }` — returns `true` ONLY during Day 25–35 (`now >= freeEndsAt - 5d` and `now <= freeEndsAt + 5d`), when `!ledger.extensionUsed`, and strictly **`!hasActiveGraceWindow`** (never stacks with Workstream Z!); (4) `resolveRemainingTrialDays(now, pub): number`. |
| `lib/lifecycle/publicationService.ts` | **Abuse-Proof Trial Ledger Enforcement:** (1) `publishBusinessPage({ userId, itemId, itemKind, lookId, now })` inside `prisma.$transaction`: checks `can(rbac, 'pages:write')`; verifies `lookId` against `LOOKS_CATALOG` and `checkEntitlement(actor, 'looks_business_count')` (Free users may ONLY pick Free Looks: `look_signature` or `look_catalogue_list`; selecting a Pro+ Look returns `402` with `requiredTier`). If `actor.tier !== 'free'`, checks `pages_live` quota and sets `publicationState = 'live_paid'`. If `actor.tier === 'free'`: queries `FreePublishLedger` for `userId`. If **no ledger exists**, creates immutable `FreePublishLedger` (`firstPublishedAt = now`, `freeEndsAt = now + 30d`, `trialItemId = itemId`) and sets item `publicationState = 'live_free'`. If **ledger already exists**: if `now < effectiveEnd` AND no other active business page exists for this user, binds this page to the **remaining** wall-clock (`firstPublishedAt = ledger.firstPublishedAt`, `freeEndsAt = ledger.freeEndsAt`, `extensionEndsAt = ledger.extensionEndsAt`) — **deleting/recreating or changing slugs NEVER adds a single extra second!** If `now >= effectiveEnd`, rejects with HTTP `402` (`trial_used`, `"Upgrade to Pro to publish"`). (2) `grantOneTimeTrialExtension({ userId, itemId, source: 'manual_tap' \| 'checkout_auto_grant', now })` — atomic transaction checking `!ledger.extensionUsed`, Day 25–35 window, and `!activeGraceWindow`; updates both `FreePublishLedger` and page to `live_extension` (`extensionEndsAt = max(freeEndsAt, now) + 5d`). (3) `promoteUserPagesToPaid(userId)` — called on any Pro/Plus/Ultra payment confirmation; transitions all `live_free`, `live_extension`, `paused_paywall`, and `archived` pages owned by `userId` (within the new plan's `pages_live` cap, prioritized by `updatedAt DESC`) immediately to `live_paid` (`active = true`, `pausedAt = null`, `archivedAt = null`). (4) `exportBusinessPageData(item)` — returns clean structured JSON bundle + RFC 6350 `.vcf` contact card (via hardened `lib/vcard.ts`) so owners can always export their data even while paused. |
| `lib/promos/autoEligible.ts` | `findBestAutoEligiblePromo({ userId, planId: 'pro', interval: 'monthly', currency, now })` — queries active, non-email-gated, public `PromoCode` records eligible for `pro`, evaluates `quote()` for the user, and returns the highest-savings valid `PriceQuote` preview to auto-attach to the Upgrade CTA inside the Publish dialog and Owner Paused screen. |

---

### Y.4 API Routes & Server Actions

| Route / Action | Method | Auth & RBAC | Rate Limit & Idempotency | Exact Contract |
|---|---|---|---|---|
| `POST /api/pages/[id]/publish` (and unified hook in `POST /api/menu` & `PATCH /api/microsaas/[id]`) | `POST` | Auth + `can(rbac, 'pages:write', resource)` + ownership check | 20 req/min per user | Body: `z.object({ saveMode: z.enum(['publish', 'draft']), lookId: z.string().optional(), itemKind: z.enum(['menu', 'landing_page']).default('menu') })`. Calls `publishBusinessPage()`. Returns `{ ok: true, publicationState, freeEndsAt, extensionEndsAt, publicUrl, trialEligibleAfter }`. On `trial_used` or paid Look selected on Free: returns `402` with `{ code, upgradeTo, autoPromo: { code, label, dueNowMinor, listMinor } \| null }`. |
| `POST /api/pages/[id]/extend-trial` | `POST` | Auth + `can(rbac, 'pages:write', resource)` + ownership check | 5 req/min per user; idempotent | Calls `grantOneTimeTrialExtension({ source: 'manual_tap' })`. Rejects `409` if already used, outside Day 25–35 window, or if user has an active Workstream Z `GraceWindow`. Returns `{ ok: true, state: 'live_extension', extensionEndsAt }`. |
| `GET /api/pages/[id]/export?format=json\|vcard` | `GET` | Auth + owner/workspace member (`pages:write` or `links:read`) | 20 req/min per user | Works in **all** states (`draft`, `live_free`, `paused_paywall`, `archived`, `live_paid`) so owners never lose access to their content. Returns `application/json` attachment or `text/vcard; charset=utf-8` built via `lib/vcard.ts`. |
| `POST /api/billing/checkout` (Workstream Y Hook) | `POST` | Same as C.4 | Idempotent | When a Free user with a `live_free` or `paused_paywall` page in Day 25–35 initiates Pro/Plus/Ultra checkout, calls `grantOneTimeTrialExtension({ source: 'checkout_auto_grant' })` automatically (silently no-ops if already used or if Z `GraceWindow` is active) so the visitor's page stays live while the owner completes payment. |
| `POST /api/cron/publication-lifecycle` | `POST` | `Authorization: Bearer ${CRON_SECRET}` (`timingSafeEqual`) | Idempotent (`PublicationNoticeLog` unique `(itemId, noticeKey)`). Runs hourly via Vercel Cron / Neon Function Trigger. | Scans all `MicroSaasItem` & `LandingPage` with `publicationState IN ('live_free', 'live_extension', 'paused_paywall')` (batch size `200`). Derives exact next state via `derivePublicationState(now, pub, user.tier)`. Updates `publicationState`, `pausedAt`, `archivedAt` atomically; sends due emails (`day_0`, `day_20`, `day_25`, `day_30_paused`, `day_35_ext_ended`, `day_125_archived`) using `lib/email/send.ts` and inserts `PublicationNoticeLog` inside the same flow to guarantee zero duplicate emails. |

---

### Y.5 UI Components, Responsive Spec & Accessibility

1. **Publish Dialog & Two-Button Bar (`components/PublishPageDialog.tsx` + `components/PublishDraftBar.tsx`):**
   - Uses `<Dialog size="lg" mobileSheet>` (`components/ui/dialog.tsx`).
   - **Step 1 — Choose Look (Workstream AD + Y):** Shows all 10 Storefront Looks; Free Looks (`Signature`, `Catalogue List`) are selectable immediately; Pro/Plus/Ultra Looks show a subtle lock pill (`Pro`, `Plus`, `Ultra`). **Per AD4 (zero dead-end / 2-button rule):** selecting a locked Look **keeps the primary button's normal label** and publishes with the last allowed Look, displaying one calm notice line: `"Publishing with {Fallback}. {Look} is included in {Tier}."` plus a quiet `"See plans"` text link.
   - **Step 2 — Exact Two-Button Footer (Zero 3rd competing button):**
     - Free + trial eligible: Primary **`Publish free for 30 days`** (`bg-brand text-brand-foreground min-h-[44px]`) + Secondary **`Save draft`** (`bg-surface-2 border-border min-h-[44px]`), with quiet inline `'Pro'` plan chip + `"See Pro plans"` text link (`"Keep it live after 30 days with Pro."`).
     - Free + trial already used: Primary **`Upgrade to Pro to publish`** (with inline auto-applied eligible promo pill from Workstream C when available, e.g. `"$1 OFF with FESTIVE1"`) + Secondary **`Save draft`**.
     - Paid (`pro`/`plus`/`ultra`) within `pages_live` quota: Primary **`Publish`** + Secondary **`Save draft`**.
   - **Mobile (`320px`, `375px`, `440px`):** Bottom sheet with stacked full-width buttons (`flex-col-reverse sm:flex-row`) so Primary sits above Secondary or Thumb-reachable at sticky footer; zero horizontal overflow.

2. **Neutral Visitor Paused Page (`components/PublicPagePausedView.tsx`):**
   - Rendered directly by `app/m/[slug]/page.tsx` and `app/page/[shortCode]/page.tsx` when `derivePublicationState() === 'paused_paywall' || 'archived'` AND `!isOwner`.
   - **HTTP Status:** `200 OK` (NEVER `404` — printed QR codes never look broken!), `<meta name="robots" content="noindex, nofollow" />`.
   - **Copy (Calm, Neutral, Zero Paywall Shaming):**
     - Heading: **`This page is taking a break`**
     - Body: `"Check back soon — the owner has temporarily paused this page."`
     - Optional clean brand title/logo from the page (no pricing links, no `"owner didn't pay"` leak, no `"Upgrade"` button for visitors!).
   - Uses `bg-background text-foreground` + `bg-surface-1 border-border` centered card (`max-w-md`), WCAG AA contrast in light & dark mode.

3. **Calm Owner Paused Screen (`components/OwnerPagePausedView.tsx`):**
   - Rendered when `isOwner === true` and `state === 'paused_paywall' || 'archived'` (both on the public URL with owner banner and inside Workspace editor).
   - Displays calm status: `"Your 30-day free preview ended on [Date]. Your page and data are safely saved until [pausedAt + 90d]."`
   - **Actions:**
     1. Primary: **`Upgrade to Pro to republish`** (links to `/pricing?plan=pro&returnTo=...&promo=[autoPromo.code]` with live `quote.label` badge if an eligible promo exists).
     2. Conditional (Day 25–35, `!extensionUsed`, `!activeGraceWindow`): **`Add 5 free days (one-time)`** calling `POST /api/pages/[id]/extend-trial`.
     3. Calm Export Row: **`Export JSON`** + **`Export vCard (.vcf)`** calling `GET /api/pages/[id]/export?format=json|vcard`.
   - Accessible: `role="status"`, keyboard-focusable controls with `min-h-[44px]`, motion via `enter(el, 'fade')` from `lib/motion.ts`.

---

### Y.6 Verification & Test Plan (Workstream Y)

1. **Fake-Clock Unit & Service Tests (`tests/lifecycle-publication.test.ts` — expand):**
   - Exact timeline assertions: Day 0 (`live_free`, `day_0` notice), Day 20 (`live_free`, `day_20` notice), Day 25 (`live_free`, `day_25` notice + `extensionEligible === true`), Day 29 (`live_free`), Day 30 (`paused_paywall`, `day_30_paused` notice), Day 30 manual tap -> `live_extension` through Day 34, Day 35 (`paused_paywall`, `day_35_ext_ended` notice), Day 125 (`archived`, `day_125_archived` notice), Upgrade on Day 32 or Day 125 -> instant `live_paid`.
   - **Non-stacking with Z:** Account with active `GraceWindow` -> `isExtensionEligible() === false`; `POST /api/pages/[id]/extend-trial` returns `409`.
   - **Abuse protection:** Publish page A on Day 0 -> delete page A on Day 15 -> create page B on Day 20 -> page B receives `freeEndsAt = Day 30` (only 10 days left, NOT 30!). Delete page B on Day 31 -> create page C on Day 32 -> rejected `402 trial_used`. Changing slug never touches `FreePublishLedger`.
   - **Cron idempotency:** Running `POST /api/cron/publication-lifecycle` 5 times at Day 25 sends `day_25` email strictly once.
2. **IDOR & Security Tests:**
   - User B calling `GET /api/pages/[pageA]/export` or `POST /api/pages/[pageA]/extend-trial` -> `403`.
   - Visitor hitting `/m/[paused-slug]` receives HTTP `200` with `"This page is taking a break"` and ZERO `"Upgrade"`, `"Pro"`, or private order/lead JSON in SSR HTML.
3. **Playwright E2E (`tests/e2e/free-trial-publish.spec.ts`):**
   - Free user at `375×667` and `1280×800` creates business profile -> opens Publish dialog -> verifies only 2 buttons (`Publish free for 30 days` + `Save draft`) + helper line + Free Looks selectable, Pro Looks locked -> publishes -> visits `/m/[slug]` -> advances state to `paused_paywall` -> anonymous browser context verifies neutral `"This page is taking a break"` page; owner context verifies calm paused screen + JSON/vCard export downloads + 5-day extension button.

### Y.7 Commit Strategy (Workstream Y)
1. `feat(lifecycle): add FreePublishLedger, PublicationNoticeLog & PagePublication Prisma columns + backfill`
2. `feat(lifecycle): implement abuse-proof publicationService, auto-promo lookup, JSON/vCard export & Z non-stacking guard`
3. `feat(api): add /api/pages/[id]/publish, /extend-trial, /export, checkout auto-extension hook & /api/cron/publication-lifecycle`
4. `feat(ui): build PublishPageDialog (2-button UX + Look step), PublicPagePausedView & OwnerPagePausedView`
5. `test(lifecycle): add fake-clock Day 0–125, abuse-protection, IDOR & Playwright viewport tests`

---

## Workstream Z — Downgrade & 30-Day Grace Window

### Z.1 Current State & Audited Gaps

| File:Line | Observed Current State | Severity & Exact Defect |
|---|---|---|
| `lib/lifecycle/grace.ts:1-103` | Pure `createGraceWindow()`, `getDueGraceNotices()`, `canLinkRedirectAfterDowngrade()` exist with unit tests (`tests/lifecycle-grace.test.ts`). | **Critical:** Imported **0 times** in `app/`, `components/`, or `lib/`. |
| `prisma/schema.prisma` | No `GraceWindow` model, no `Subscription` dunning fields, no `frozenAt` / `frozenReason` on links/domains/pages/lists/rules/API keys. | **Critical:** No persistence layer for downgrade grace, keep-selections, scheduled notices, or 90-day frozen retention. |
| `app/api/webhooks/stripe/route.ts:63-88` | `customer.subscription.deleted` immediately downgrades `user.tier` to `'free'` and slashes `AiCredit` with zero grace window. No `invoice.payment_failed` handler. | **Critical:** Breaks published pricing promise (`app/pricing/page.tsx:159`) and cuts off paid routing/domains instantaneously on cancel or failed charge. |
| `app/api/webhooks/paystack/route.ts:1-145` | Handles only `charge.success`. Zero handling of `invoice.payment_failed`, `subscription.disable`, `subscription.not_renew`. | **Critical:** Paystack cancellations and failed renewals are completely unhandled. |
| `app/admin/actions.ts:73-107` | `adminUpdateUserTier` directly overwrites `user.tier` without opening a `GraceWindow` on downgrade. | **High:** Admin downgrades violate the 30-day grace invariant unless explicitly bypassed for abuse/fraud. |
| `app/id/[shortCode]/route.ts:78-96` | Strips routing rules based solely on `link.user.tier` (no `GraceWindow` check). | **High:** During active 30-day grace, existing routing rules must continue executing (`mode: 'use'`). |
| Missing `/settings/billing/plan-change` & Notice Bar | `app/settings/page.tsx:217-231` has only a static paragraph + link to `/pricing`. No Plan Change Summary, no "Choose what to keep", no slim non-stacking notice bar in App Shell. | **High:** Users cannot preview downgrade impact, select which assets to keep within the new plan cap, or track remaining grace days. |
| `app/api/v1/usage/route.ts:43` | Hardcodes `grace: null`. | **Medium:** API & client apps cannot inspect active grace state. |

---

### Z.2 Database & Prisma Schema Changes

```prisma
enum GraceReasonEnum {
  user_downgrade
  cancellation
  payment_failed
  admin
}

enum GraceStatusEnum {
  active
  ended
  cancelled_by_upgrade
}

model GraceWindow {
  id                  String          @id @default(cuid())
  userId              String
  user                User            @relation(fields: [userId], references: [id], onDelete: Cascade)
  fromPlan            String          // 'pro' | 'plus' | 'ultra'
  toPlan              String          // 'free' | 'pro' | 'plus'
  reason              GraceReasonEnum
  effectiveAt         DateTime        // UTC start of grace window
  graceEndsAt         DateTime        // effectiveAt + remainingGraceDays (0..30 under rolling 90d cap)
  retentionEndsAt     DateTime        // graceEndsAt + 90 days
  status              GraceStatusEnum @default(active)
  keepSelections      Json            @default("{}") // { links: string[], pages: string[], domains: string[], mailLists: string[], seats: string[] }
  noticesSent         Json            @default("[]") // [{ key: GraceNoticeKey, at: ISO }]
  freezeAppliedAt     DateTime?       // Populated once Day 30 post-grace freeze finishes
  restoredAt          DateTime?       // Populated if cancelled_by_upgrade
  createdAt           DateTime        @default(now())
  updatedAt           DateTime        @updatedAt

  @@index([userId, status])
  @@index([status, graceEndsAt])
  @@index([status, retentionEndsAt])
}
```

Add `frozenAt DateTime?` and `frozenReason String?` (values `'downgrade_over_cap' | 'payment_failed_post_grace'`) to:
- `QrLink` (for over-cap links frozen to read-only **while redirects remain 100% live**)
- `RoutingRule` (for over-cap / higher-tier rules frozen after grace)
- `CustomDomain` (for over-cap domains suspended from new bindings while existing short links redirect via fallback or CNAME grace)
- `MicroSaasItem` & `LandingPage` (for over-cap pages frozen after grace -> neutral paused page)
- `CustomerMailList` (for over-cap lists frozen to read-only export)

*(Note: `Subscription` dunning fields — `dunningStartedAt`, `dunningAttemptCount`, `dunningNextRetryAt`, `dunningLastFailureReason`, `cancelAtPeriodEnd`, `scheduledDowngradePlan` — are defined in Section C.2 and shared seamlessly by Workstream Z.)*

---

### Z.3 Complete 15-Row During-Grace & Post-Grace Behavior Matrix

This matrix is the authoritative specification enforced by `checkEntitlement(..., { mode })`, `lib/lifecycle/freezeRestore.ts`, and `app/id/[shortCode]/route.ts`.

| # | Resource / Feature | During 30-Day Grace Window (`now < graceEndsAt`) | After Grace Ends (`now >= graceEndsAt`, retained 90 days until `retentionEndsAt`) | On Re-Upgrade (Any Time Within 90-Day Retention) |
|---|---|---|---|---|
| 1 | **Printed QR codes & active dynamic link redirects** | **100% LIVE.** All links keep redirecting at full speed (`307`). Creating new links above `toPlan` cap blocked (`mode: 'create'`). | **NEVER STOPS REDIRECTING.** Kept links remain editable; over-cap links become **frozen (read-only)** (`frozenAt != null`) but **continue redirecting permanently to `destinationUrl`**. Never `404`. | Instant unfreeze (`frozenAt = null`); full editability restored. |
| 2 | **Conditional routing rules (time, OS, geo)** | **100% LIVE** (`mode: 'use'` evaluates rules under `fromPlan`). Adding new higher-tier rules blocked (`mode: 'create'`). | Higher-tier & over-cap rules frozen (`frozenAt != null`); links fall back cleanly to default `destinationUrl` (never broken). | Frozen rules reactivate instantly on upgrade. |
| 3 | **Custom branded domains** | **100% LIVE** for existing links; adding new domains above `toPlan` cap blocked. | Over-cap domains marked `frozenAt != null` (cannot assign new links; existing links continue redirecting cleanly via `destinationUrl` or canonical fallback if CNAME removed). Kept domains stay live. | Instant reactivation of frozen custom domains (re-checks DNS health). |
| 4 | **Business Pages, Storefronts, Menus & Landing Pages** | **100% LIVE** (`mode: 'use'`). Editing existing pages allowed; publishing new pages over `toPlan.pages_live` blocked. | Kept pages (up to `toPlan.pages_live`) stay live. Over-cap pages transition to `paused_paywall` (`frozenAt != null`) -> visitors see calm `"This page is taking a break"` (HTTP `200`, `noindex`); owners can export JSON/vCard. | Instant restore to `live_paid` (`frozenAt = null`). |
| 5 | **Publish-time Looks (Pro/Plus/Ultra Looks)** | Existing pages keep their active Look (`mode: 'use'`). Switching to another higher-tier Look blocked (`mode: 'create'`). | **Page keeps rendering its current Look** (AD8 invariant — never forced back to Free Look!); owner can switch only to allowed Looks on `toPlan`; above-tier `lookOverrides` freeze read-only. | Automatically restores full editing of above-tier `lookOverrides` on upgrade. |
| 6 | **QR Styling (logos, frames, AI QR Art, Brand Kits)** | Existing exported & stored `QrArtwork` stays downloadable; generating new AI Art or Brand Kits blocked. | Existing QR images remain downloadable (read-only); AI Art Studio & Brand Kit editing locked behind `toPlan`. | Instant unlock of saved Brand Kits & Art Studio. |
| 7 | **QR Exports (Print Sheets, SVG, PDF, Bulk ZIP)** | Existing formats stay accessible under `mode: 'use'` for active assets? **No** — export creation is a new action (`mode: 'create'`), except existing generated artifacts remain downloadable. Standard 300 DPI PNG always available on Free+. | Strictly capped to `toPlan` export formats; Free retains 300 DPI PNG. | Instant unlock of Print Sheets, SVG, PDF, Bulk ZIP. |
| 8 | **Analytics date range, heatmaps, maps & CSV export** | Historical dashboard views retain `fromPlan.analytics_range_days` (`mode: 'use'`) so owners can export before grace ends. | Dashboard clamps to `toPlan.analytics_range_days` (e.g. `7` days on Free); raw scans beyond window remain stored for 90 days (hidden, not deleted). | Full historical window immediately visible again. |
| 9 | **Customer Mailing Lists & Subscribers** | Existing lists & subscribers remain readable/exportable; sending broadcasts capped to `toPlan.mailing_subscribers` for new imports (`mode: 'create'`). | Over-cap lists frozen (read-only + CSV export always allowed); existing unsubscribe links (`RFC 8058`) ALWAYS keep working. | Over-cap lists & contacts unfreeze immediately. |
| 10 | **White-label (branding removal)** | Existing pages/exports retain white-label (`mode: 'use'`). | On plans with `white_label: false`, subtle `"Powered by DynamicQR"` footer reappears on hosted pages. | White-label restored immediately. |
| 11 | **Monthly AI Credits & In-App Agents** | Remaining balance from `fromPlan` usable for existing inline assists (`mode: 'use'`); starting higher-tier autonomous agents (`daily_background`, `command_bar_plans`) blocked (`mode: 'create'`). | `AiCredit.monthlyLimitUsd` drops to `toPlan` (`ENTITLEMENTS[toPlan].ai_credits_monthly_cents / 100`); higher-tier agents paused (pending proposals expire cleanly). | `AiCredit.monthlyLimitUsd` raised immediately; agents re-enabled. |
| 12 | **REST API Live Keys, Sandbox Keys & OAuth Apps** | Existing live API keys keep serving reads (`GET`) & existing integrations (`mode: 'use'`); minting new keys blocked (`mode: 'create'`). | Live keys (`dqr_live_`) suspended (`status: 'frozen'`, returning RFC 9457 `402 entitlement_required`) when `toPlan.rest_api_live_keys === false`; Sandbox keys suspended when `sandbox_keys_oauth === false`. | Frozen keys reactivate with zero key rotation needed. |
| 13 | **Scan Webhooks** | Existing webhooks keep delivering (`mode: 'use'`); creating new webhooks blocked. | Webhooks paused (`frozenAt != null`) on Free/Pro; delivery logs retained 90 days. | Webhooks resume immediately. |
| 14 | **Remote MCP Server writes/day** | Keeps `fromPlan.mcp_writes_per_day` for existing tokens (`mode: 'use'`). | Clamped to `toPlan.mcp_writes_per_day` (`20/day` Free, `100/day` Pro, `500/day` Plus). | Clamped ceiling raised immediately. |
| 15 | **Workspace Seats & Activity Log** | All existing members keep access (`mode: 'use'`); inviting new members above `toPlan.workspace_seats` blocked (`mode: 'create'`). | Owner stays active; kept members (up to `toPlan.workspace_seats`) stay active; over-cap members marked `frozenAt != null` (read-only lockout, never deleted for 90 days). Activity log view clamps to `toPlan.activity_log_days`. | Frozen members regain exact previous roles instantly. |

---

### Z.4 Shared Types, Services & Validation Schemas

| File Path | Exported Symbols & Exact Responsibilities |
|---|---|
| `lib/lifecycle/grace.ts` | Extend existing pure module with: (1) `getGraceNoticeSeverity(window, now): 'info' \| 'warning' \| 'urgent' \| null` (`>7d` -> `'info'`, `<=7d` -> `'warning'`, `<=48h` -> `'urgent'`); (2) `DEFAULT_DUNNING_DAYS = [1, 3, 5, 7] as const` (Day 1 initial failure email + retry 1, Day 3 retry 2, Day 5 retry 3 + warning, Day 7 final failure -> downgrade to `'free'` + open `GraceWindow (reason: 'payment_failed')`). |
| `lib/lifecycle/keepSelections.ts` | `computeDefaultKeepSelections(userId, toPlan)` — queries user's `QrLink`, `MicroSaasItem`, `LandingPage`, `DomainRecord`, `CustomerMailList`, and `WorkspaceMember` records, sorts each category by **most recently scanned or edited** (`COALESCE(lastScannedAt, updatedAt) DESC` for links; `updatedAt DESC` for pages/domains/lists; **`role = 'owner'` first then earliest `joinedAt ASC` for seats** per Brief Z:1425), and pre-selects up to `ENTITLEMENTS[toPlan][capKey]` IDs per category. `validateKeepSelections(userId, toPlan, selections)` — Zod-validated; ensures every ID belongs to `userId` (IDOR-safe) and array lengths do not exceed `toPlan` caps. |
| `lib/lifecycle/graceService.ts` | (1) `openGraceWindow({ userId, fromPlan, toPlan, reason, effectiveAt })`: inside `prisma.$transaction`, fetches prior `GraceWindow` records for `userId` in the last 90 days, invokes pure `createGraceWindow()` (enforcing the rolling 90-day 30-day anti-cycling cap!), pre-computes `defaultKeepSelections`, persists `GraceWindow`, updates `User.tier = toPlan`, and queues immediate `'effective'` transactional email. Note: if `remainingGraceDays === 0` (cycling abuse detected), immediately invokes `applyPostGraceFreeze()`. (2) `cancelGraceAndRestoreFrozenAssets(userId, newTier)`: called atomically on any upgrade webhook or admin upgrade; sets active/recently-ended `GraceWindow.status = 'cancelled_by_upgrade'` (`restoredAt = now`), unfreezes all `frozenAt != null` assets (`QrLink`, `RoutingRule`, `CustomDomain`, `MicroSaasItem`, `LandingPage`, `CustomerMailList`) within `newTier` limits, restores `previousLookId`, and updates `AiCredit.monthlyLimitUsd`. |
| `lib/lifecycle/freezeRestore.ts` | `applyPostGraceFreeze(graceWindowId, now)` — idempotent transaction executed when `now >= graceEndsAt` and `freezeAppliedAt === null`: loads `keepSelections` (falling back to `computeDefaultKeepSelections()` if user never customized), marks every over-cap `QrLink` with `frozenAt = now, frozenReason = 'downgrade_over_cap'` (**NEVER** sets `published = false` or `isArchived = true` so redirects stay 100% immortal!), marks over-cap/higher-tier `RoutingRule`, `CustomDomain`, `MicroSaasItem` (`publicationState = 'paused_paywall'`), `LandingPage`, `CustomerMailList` as frozen, clamps `AiCredit.monthlyLimitUsd` to `toPlan`, and sets `GraceWindow.status = 'ended'`, `freezeAppliedAt = now`. |
| `lib/lifecycle/dunning.ts` | `handlePaymentFailure({ userId, provider, reason, now })` — starts or advances dunning on `Subscription` (`status = 'past_due'`, `dunningStartedAt`, `dunningAttemptCount`), schedules next retry (`+2d` -> Day 3, `+2d` -> Day 5, `+2d` -> Day 7), sends dunning notice email for Day 1/3/5. `processDunningProgression(now)` — run by cron: on Day 7 (`now >= dunningStartedAt + 7d` and still `past_due`), cancels subscription with Paystack/Stripe, sets `Subscription.status = 'canceled'`, and calls `openGraceWindow({ fromPlan, toPlan: 'free', reason: 'payment_failed', effectiveAt: now })`. |
| `lib/email/lifecycleTemplates.ts` | Transactional HTML + plain-text email builders (clean single-column semantic table layout, zero marketing fluff, always sent regardless of marketing opt-out) for: (a) Y trial notices (`day_0`, `day_20`, `day_25`, `day_30_paused`, `day_35_ext_ended`, `day_125_archived`), (b) Z dunning (`dunning_day_1`, `dunning_day_3`, `dunning_day_5`), and (c) Z grace notices (`effective`, `day_7`, `day_21`, `day_27`, `final_day`) — each linking directly to `/settings/billing/plan-change` and `/pricing`. |

---

### Z.5 API Routes & Server Actions

| Route / Action | Method | Auth & RBAC | Rate Limit & Idempotency | Exact Behavior |
|---|---|---|---|---|
| `GET /api/billing/plan-change/preview?toPlan=free\|pro\|plus` | `GET` | Auth + `can(rbac, 'billing:manage')` | 30 req/min | Computes current vs `toPlan` resource counts across Links, Routing Rules, Pages, Custom Domains, Mailing Lists, Seats, API Keys, Webhooks; computes default `keepSelections` (most recently scanned/edited); computes exact `remainingGraceDays` (accounting for rolling 90d cap) and `effectiveAt` (`currentPeriodEnd` for scheduled user downgrade, or `now` if no active period). |
| `POST /api/billing/plan-change` | `POST` | Auth + `can(rbac, 'billing:manage')` | 5 req/min; idempotent | Body: `z.object({ targetPlan: z.enum(['free', 'pro', 'plus']), mode: z.enum(['at_period_end', 'cancel']), keepSelections: KeepSelectionsSchema.optional() })`. Validates `targetPlan` is lower than current tier. Calls Paystack `POST /subscription/disable` (using stored `providerSubscriptionCode` + `providerEmailToken`) or Stripe `subscriptions.update({ cancel_at_period_end: true })`. Saves `cancelAtPeriodEnd = true`, `scheduledDowngradePlan = targetPlan`, and pre-saved `keepSelections`. If no active paid period remains, invokes `openGraceWindow()` immediately. |
| `PUT /api/billing/grace/keep-selections` | `PUT` | Auth + `can(rbac, 'billing:manage')` | 20 req/min | Updates `GraceWindow.keepSelections` while `status === 'active'` (after `validateKeepSelections()` ownership & cap verification). Returns updated selections + count summary. |
| `app/admin/actions.ts` (`adminUpdateUserTier`) | Server Action | `verifyAdmin()` | Zod-validated | When `TIER_ORDER.indexOf(normalizedTier) < TIER_ORDER.indexOf(currentTier)` (downgrade), calls `openGraceWindow({ userId, fromPlan: currentTier, toPlan: normalizedTier, reason: 'admin', effectiveAt: new Date() })` (unless `options?.immediateAbuseTerminate === true`). When upgrading, calls `cancelGraceAndRestoreFrozenAssets()` and `promoteUserPagesToPaid()`. |
| `app/id/[shortCode]/route.ts` & `app/[code]/route.ts` | `GET` | Public edge redirect | Zero-cache `307` | Loads link + owner's active `GraceWindow`. Calls `checkEntitlement(actor, ..., { mode: 'use' })` for routing rule evaluation. **Invariant:** Even when `link.frozenAt !== null`, `canLinkRedirectAfterDowngrade()` returns `true` and redirects to `link.destinationUrl` (HTTP `307`) — **NEVER** returns `404` or `/inactive`! |
| `POST /api/cron/grace-lifecycle` | `POST` | `Authorization: Bearer ${CRON_SECRET}` (`timingSafeEqual`) | Idempotent; runs hourly | (1) Applies scheduled period-end downgrades (`Subscription.cancelAtPeriodEnd = true && currentPeriodEnd <= now`) -> calls `openGraceWindow()`. (2) Runs `processDunningProgression(now)` (Day 1/3/5 retries & Day 7 downgrade to Free). (3) Scans `GraceWindow` where `status = 'active'`: dispatches due emails from `getDueGraceNotices()` (`effective`, `day_7`, `day_21`, `day_27`, `final_day`), appending `{ key, at }` to `noticesSent` atomically. (4) For `status = 'active' && graceEndsAt <= now`, executes `applyPostGraceFreeze()`. (5) For `status = 'ended' && retentionEndsAt <= now`, archives expired frozen snapshots per 90-day retention policy while keeping active `QrLink` redirects intact. |

---

### Z.6 UI Components, Responsive Spec & Accessibility

1. **Plan Change Summary Page (`app/settings/billing/plan-change/page.tsx` + `components/billing/PlanChangeSummaryClient.tsx`):**
   - Linked from `/settings` (`Billing & Usage` tab) and from every grace email & notice bar.
   - **Section 1 — Plan Transition Header:** Clear `From [Current Plan] -> To [Target Plan]` card with exact `effectiveAt` date, `graceEndsAt` date (e.g. `"30-day grace window through Jan 21, 2027"`), or anti-cycling disclosure if `<30` days remain in the rolling 90-day window.
   - **Section 2 — Reassurance Banner:** `"Your printed QR codes and links will never stop redirecting — even after your grace window ends."`
   - **Section 3 — Resource Impact Table:** Shows exact current counts vs `toPlan` limits for Links, Pages, Custom Domains, Mailing Lists, Routing Rules, and Workspace Seats (highlighting over-cap categories with `text-warning`).
   - **Section 4 — Interactive "Choose what to keep":** Grouped accordion/tabs for every over-cap resource type. Pre-checked with `computeDefaultKeepSelections()` (labeled `"Default: most recently scanned & edited"`). Counter badge (`3 / 3 kept`) prevents exceeding `toPlan` cap; checkboxes have `min-h-[44px]` touch rows and keyboard Space/Enter support. Autosaves via `PUT /api/billing/grace/keep-selections` when grace is active, or submits with `POST /api/billing/plan-change`.
   - **Responsive (`320px`, `375px`, `440px`, `1280px`):** Single-column stacked cards on mobile with sticky bottom action bar (`pb-[env(safe-area-inset-bottom)]`); 2-column layout (`summary + keep selector`) on `>=1024px`.

2. **Slim Non-Stacking Notice Bar (`components/AppShellNoticeBar.tsx`):**
   - Mounted in ONE dedicated slot inside App Shell (`WorkspaceShell.tsx` / `HomeTabs.tsx`) directly beneath the 56px/48px app bar.
   - **Strict Single-Bar Arbiter (Never Stacks):** Evaluates priority in exact order:
     1. **Workstream Z Dunning / Grace Window** (highest priority)
     2. **Workstream Y Free 30-Day Trial Countdown** (only shown from Day 20 onward or when paused)
     3. **Workstream D Promo Announcement Bar** (suppressed whenever #1 or #2 is active, and always suppressed for paid users)
   - **Grace Severity Progression (using existing semantic tokens):**
     - `> 7 days left` (`info`): `bg-surface-2 text-foreground border-b border-border` — `"Pro features remain active for N days after your downgrade. Choose what to keep →"`
     - `<= 7 days left` (`warning`): `bg-warning/15 text-foreground border-b border-warning/35` — `"N days left in your grace window. Select items to keep or re-upgrade →"`
     - `<= 48 hours left` (`urgent`): `bg-destructive/15 text-foreground border-b border-destructive/35` — `"Grace window ends in <48h. Over-limit items will freeze (QR codes keep redirecting). Review →"`
   - Slim height (`min-h-[40px]` desktop, wraps cleanly to 2 compact lines max on `320px–375px`), `role="status"` (`role="alert"` when `urgent`), `enter(el, 'fade')` via `lib/motion.ts`.

3. **Settings Billing Integration (`app/settings/page.tsx`):**
   - Upgrade the `billing` tab (`lines 217-231`) to fetch live `Subscription`, active `GraceWindow`, and `GET /api/v1/usage` capped meters, with direct buttons: `"Manage plan / Downgrade"` (`/settings/billing/plan-change`), `"Choose what to keep"` (when grace active), and `"Re-upgrade & restore"` (`/pricing`).

---

### Z.7 Verification & Test Plan (Workstream Z)

1. **Fake-Clock Unit & Service Tests (`tests/lifecycle-grace.test.ts` + `tests/lifecycle-dunning-freeze.test.ts`):**
   - **Rolling 90-day anti-cycling cap:** Downgrade #1 gets 30d; upgrade on Day 20 (used 20d) -> downgrade #2 on Day 40 gets strictly `10d`; downgrade #3 on Day 60 gets `0d` (immediate freeze); downgrade #4 on Day 135 (>90d after Window #1 ended) gets full `30d`.
   - **Dunning ladder:** `invoice.payment_failed` Day 1 -> `past_due` (tier unchanged); Day 3 retry -> still `past_due`; Day 5 retry -> warning email; Day 7 -> downgrades to `free`, opens 30-day `GraceWindow (reason: 'payment_failed')`. Payment succeeding on Day 4 clears dunning with zero downgrade.
   - **Notice schedule:** Verifies all 5 notice keys (`effective`, `day_7`, `day_21`, `day_27`, `final_day`) fire strictly once and never duplicate on repeated cron runs.
   - **All 15-row post-grace behaviors:** Assert frozen `QrLink` still returns `307` redirect to `destinationUrl`; frozen routing rules are skipped; frozen business page renders neutral `"This page is taking a break"`; frozen API key returns `402`; frozen `QrLink` cannot be edited (`402`), **then** on simulated upgrade webhook, assert `cancelGraceAndRestoreFrozenAssets()` unfreezes every single asset and restores `previousLookId` within 1 transaction.
2. **IDOR & Authorization Tests:**
   - Editor/Viewer member calling `POST /api/billing/plan-change` or `PUT /api/billing/grace/keep-selections` -> `403` (`can(rbac, 'billing:manage') === false`).
   - Owner passing another account's `QrLink.id` inside `keepSelections` -> `400/403` rejected.
3. **Playwright E2E (`tests/e2e/downgrade-grace.spec.ts`):**
   - At `320×568`, `375×667`, `440×956`, `1280×800`: visit `/settings/billing/plan-change`, verify resource counts, default most-recently-scanned keep selections, change selections, confirm downgrade -> verify single slim `AppShellNoticeBar` renders (and does NOT stack with `AnnouncementBar`), verify severity styling at Day 10 (`info`), Day 25 (`warning`), Day 29 (`urgent`), and verify scanning a frozen over-cap link still `307` redirects.

### Z.8 Commit Strategy (Workstream Z)
1. `feat(grace): add GraceWindow Prisma model & frozenAt/frozenReason columns across workspace assets`
2. `feat(grace): implement keepSelections, graceService, freezeRestore, 1/3/5/7d dunning & transactional email templates`
3. `feat(api): add /api/billing/plan-change, /grace/keep-selections, /api/cron/grace-lifecycle & wire Paystack/Stripe/Admin/Redirect/Usage routes`
4. `feat(ui): build /settings/billing/plan-change, slim non-stacking AppShellNoticeBar & live Settings Billing view`
5. `test(grace): add rolling-90d anti-cycling, dunning ladder, 15-row freeze/restore, redirect immortality & Playwright tests`

---

## Appendix C — Defaults & `needs-decision` Reconciliation Checklist

All 8 Appendix C defaults audited against live code (`docs/audit-2026-12.md` + source verification) with explicit production defaults, config knobs, and sign-off status:

| # | Decision Area | Audited Codebase Reality | Recommended Production Default | Env / Code Knob | Status & Action Required |
|---|---|---|---|---|---|
| **C.1** | **Authoritative Platform Timezone** | `Africa/Lagos` (`UTC+1`, no DST) implemented in `lib/promos/quote.ts:99-109`, `app/settings/page.tsx:237`, `app/api/v1/usage/route.ts:34`. Admin `adminCreatePromoCode` (`app/admin/actions.ts:389`) currently violates this by storing raw `new Date(expiresAt)`. | Standardize on **`Africa/Lagos` (`UTC+1`)** for all promo start/end authoring, daily MCP/analytics rollups, and default workspace timezone (display-overridable per user profile in AG). | `DEFAULT_TIMEZONE = 'Africa/Lagos'` | **Default Adopted** — fix `adminCreatePromoCode` in Workstream C to call `lagosEndOfDayToUtcIso()`. |
| **C.2** | **Unclaimed Anonymous Link TTL (`Q6`)** | `docs/audit-2026-12.md:151-152` sets `30 days`; landing/pricing copy (`app/pricing/page.tsx:159`, `PricingTable.tsx:342`) still says `"permanent"` without distinguishing unclaimed anon links. | **`30 days`** (`UNCLAIMED_LINK_TTL_DAYS = 30`) with `"Expires in N days"` pill from Day 23 and friendly `/expired` page (never `404`). Update anonymous QuickCreate copy to `"Active for 30 days — sign up free to keep permanently"`. | `UNCLAIMED_LINK_TTL_DAYS` env var | **`needs-decision`** — Product owner sign-off on 30-day anonymous TTL vs marketing copy update. |
| **C.3** | **Monthly AI Credit Allowance (`X`)** | `lib/entitlements.ts:179,237,295,353` & `lib/plans.ts:84,117,150,183` enforce **`$0.25 / $1.50 / $4.50 / $9.00`** (margin-safe ~30% of plan revenue); `PricingTable.tsx:363,446,537,628` & `ComprehensiveFeatureMatrix.tsx:1005-1008` still display **`$0.50 / $5 / $15 / $50`**. | Default to margin-safe **`$0.25 / $1.50 / $4.50 / $9.00`** (`25 / 150 / 450 / 900` cents) and generate `PricingTable` & `ComprehensiveFeatureMatrix` directly from `ENTITLEMENTS` so zero discrepancy exists. | `ENTITLEMENTS[tier].ai_credits_monthly_cents` | **`needs-decision`** — Confirm keeping margin-safe caps vs raising to `$0.50/$5/$15/$50`. Updating one constant updates both UI & enforcement. |
| **C.4** | **Paystack Discounted First-Charge + Renewal Plan Codes (`C`)** | `app/api/billing/checkout/route.ts:121-171` initializes a one-time NGN charge with no recurring Paystack subscription. | Charge `quote.dueNowMinor` upfront with reusable card auth; in verified `charge.success` webhook, attach full-price Paystack Plan (`PLN_...`) with `start_date = quote.nextChargeAt` (calendar-month clamped). Non-reusable channels (bank/USSD) receive renewal payment link 3 days pre-renewal. | `PAYSTACK_PLAN_{PRO,PLUS,ULTRA}_{MONTHLY,YEARLY}_NGN` | **`needs-decision`** — Create the 6 production Paystack Plan Codes in Paystack Dashboard and add to `.env` before deploying C. |
| **C.5** | **Semantic Design Token Additions (`N2`)** | `app/globals.css:21-38, 57-69` & `tailwind.config.ts:43-55` already define `--brand`, `--brand-foreground`, `--surface-1/2/3`, `--overlay`, `--success`, `--warning`, `--motion-fast/base/slow`, `--ease-standard`. | Keep these semantic HSL tokens as the **only** approved palette additions; forbid adding new hex colors in C/D/X/Y/Z UI components. | `app/globals.css` & `tailwind.config.ts` | **Default Adopted (Confirmation Requested)** — Formal sign-off on token additions in `app/globals.css`. |
| **C.6** | **Workspace Seat Caps (`X` / `AG`)** | `lib/entitlements.ts:192,250,308,366` sets `Free: 1, Pro: 1, Plus: 3, Ultra: 10`; `ComprehensiveFeatureMatrix.tsx:1026` says `"Unlimited Seats & Roles"` on Ultra. | Enforce **`1 / 1 / 3 / 10`** seats (`workspace_seats`) across `ENTITLEMENTS`, `ComprehensiveFeatureMatrix`, and Workstream Z post-grace member freezing. | `ENTITLEMENTS[tier].workspace_seats` | **`needs-decision`** — Confirm `1/1/3/10` seat caps and whether extra-seat add-ons are deferred to Phase 2. |
| **C.7** | **Teams & Enterprise SSO (`AG`)** | No `Team` or SAML/OIDC SSO tables exist in `prisma/schema.prisma`. | Defer full Teams/SSO UI to Phase 2; keep non-breaking nullable hooks (`teamId`, `ssoEnabled`) out of blocking billing/entitlement paths. | Feature flag `ENABLE_ENTERPRISE_SSO=false` | **`needs-decision`** — Confirm deferral of Teams/SSO until after Workstreams X/Y/Z/AG ship. |
| **C.8** | **Public REST API Rate Limits, SDK Licence & Lifecycle Windows (`AF` / `Y` / `Z`)** | `app/api/v1/*` has no rate-limit middleware yet; `lib/lifecycle/publication.ts` & `grace.ts` codify 30d/5d/90d defaults. | **API Limits:** Ultra `600 req/min` (burst `100`), Plus sandbox `60 req/min` (burst `20`). **SDK Licence:** `MIT` for `@dynamicqr/sdk` and `@dynamicqr/qr`. **Lifecycle Constants:** Free business trial `30d` + one-time `5d` extension (Day 25–35, non-stacking with Z) + `90d` paused retention; Downgrade grace `30d` max per rolling `90d` + `1/3/5/7d` dunning + `90d` post-grace retention. | `lib/lifecycle/publication.ts`, `lib/lifecycle/grace.ts`, `lib/api/v1/rateLimit.ts` | **`needs-decision`** — Confirm `MIT` vs `Apache-2.0` for SDKs and `600/60 req/min` rate limits; confirm 30d/5d/90d & 1/3/5/7d lifecycle windows. |


---

## Deep Brief Line-by-Line Spec Lock (Pass 2 — `C, D, X, Y, Z`)

> Locked against `brief_extracted.txt` lines `141–219` & `1294–1444`. These exact specs supersede any looser wording earlier in this file.

- **C (Promos, `L141–200`):**
  - Remove hardcoded FX fallback `1400` in `computeListMinor()`; fail with `promo_fx_unavailable` if resolved `fxRateNgnPerUsd` is missing.
  - For `durationKind === 'forever'`, explicitly create/cache a discounted Paystack plan `PLN_...` on first redemption and attach it; record verified Paystack Subscriptions/Plans API docs & URLs in `docs/audit-2026-12.md`.
  - `POST /api/promo/claim-lead` (**Auth: `Public`**, fixing truncated cell `c`): always upsert a promo lead record (`source: 'promo_modal'`, `emailNormalized`, `promoId`, `consentTextSnapshot`) + reservation-free `PromoClaimEligibility` row; only subscribe to marketing newsletter if separate unchecked opt-in box is checked. Enqueue transactional email sending the promo code once.
  - Handle `refund.processed` webhook transitioning `PromoRedemption.state -> 'refunded'` (audit-logged; keeps `perAccountLimit` abuse guard).
  - Rate limit `POST /api/promo/validate`: `10 req/min` per IP + `20 req/hr` per account (`429 rate_limited` + `Retry-After`).
  - For `repeating` promos, include remaining-cycle copy on renewal receipts (`"Cycle 2 of 3 at ...; full price ... resumes ..."`). Checkout `"Remove"` promo chip announces `"Promo removed"` via `aria-live="polite"`.
  - Table-driven unit tests add: `ineligible plan`, `ineligible interval`, `paused`, `archived`, `22 Dec -> 22 Jan` renewal lock-in, and version pinning when promo edited post-redemption.
- **D (Promo Modal & Admin, `L201–219`):**
  - Defaults: `emailButtonText: "Get code"`, `ctaLabelTemplate: "Claim {{discount_label}}"`, explicit consent micro-copy under email input (`"By entering your email, you agree to receive this promo code once."`), secondary link removed when email capture off.
  - Mobile sheet enforces `max-h-[90dvh]`, `overflow-y-auto`, `overscroll-behavior: contain`, `visualViewport` keyboard-aware scroll.
  - Optional countdown to `endsAt` auto-hides modal at 0; cooldown key scoped `dqr_modal_dismissed:${accountId ?? 'anon'}:${signature}` (never displayed).
  - Public `GET /api/promo/modal` DTO unit test asserts zero leak of `cooldownDays`, `redemptionsCount`, or `internalNotes`.
  - Admin editor includes live Desktop/Mobile preview toggle + `"2 Months Free"` preset alongside `"$1 Festive"` and `"25% Launch"`.
- **X (Entitlements Matrix, `L1294–1349`):**
  - Row 2 Anonymous `scans_monthly` = `Basic counts (display-only; no monthly breakdown)`.
  - Explicit matrix rows added for `routing_day_schedule`, `routing_timezones`, `analytics_custom_layout` (Ultra), `sandbox_access: 'none' | 'read_only_quota' | 'full'` (Plus read-only quota vs Ultra full), `agents_auto_apply` (Ultra), `agents_workspace_instructions` (Ultra), and `activity_log_csv_export` (Plus+).
  - Canonical badge string everywhere: **`"Made with DynamicQR"`** (never `"Powered by DynamicQR"`).
  - Canonical MCP counter table everywhere: **`McpDailyWriteCounter`** (`@@unique([workspaceId, dayKey])` in `Africa/Lagos`).
  - Reconcile `analytics_csv_export_rows`: Free `100` rows within 7-day range (per Brief `T3`), Pro `100` / Plus `1,000` / Ultra `null` (flag in `docs/audit-2026-12.md` if overridden).
  - `LockedFeature` UI copy: popover shows `"Included in {Tier}"`, price from `PLANS`, `"Upgrade"`, and **`"Not now"`**. Preview-first controls show **`"{Tier} preview"`** watermark. Anonymous visitors see **`"Create an account to unlock"`**. Usage meters format `"{used} of {limit} {resource}"` with upgrade hint only at `>= 80%`.
  - Static contract test asserts every `ENTITLEMENTS` key appears in `>= 1` server `checkEntitlement()` callsite and `>= 1` UI reference; snapshot test of generated `/pricing` comparison table.
- **Y (Free 30-Day Business Page Trial, `L1350–1391`):**
  - `trialItemKind`: `'business_profile' | 'storefront' | 'menu' | 'booking' | 'landing_page'`.
  - Exact copy: Day 20 quiet chip on card & Studio **`"10 days left"`**; Day 25 banner **`"5 days left. Pro keeps it live."`** (synced with AA); Day 25–35 button **`"Extend by 5 days"`**; Owner paused actions **`"Upgrade to Pro to bring it back"`**, **`"Download my page data"`** (JSON & vCard), and **`"Keep as draft"`** (`paused_paywall -> draft`, never resets `FreePublishLedger`).
  - **4-nudge budget** across 35 days: (1) Day 20 chip, (2) Day 25 banner, (3) Day 25 email, (4) final-day banner (Day 30 or Day 35). Zero repeating modals (`day_0` is a one-time transactional publish receipt).
  - Unpublishing does **not** pause trial; editing content does **not** restart `freeEndsAt` (both covered by unit tests).
  - Playwright tests all 3 user types: Eligible Free, Ineligible Free, and Paid.
- **Z (Downgrade & 30-Day Grace, `L1392–1444`):**
  - Summary impact counts include **`"Mailing subscribers X of Y"`**; keep selections remain editable until `graceEndsAt`.
  - Notice bar is **dismissible per session** (`sessionStorage`), returning on next login; **first-login toast** after `effectiveAt` links to `/settings/billing/plan-change`.
  - Transactional emails format all dates in **`user.timezone`** (default `Africa/Lagos`).
  - `/settings/billing` displays visual **3-milestone timeline**: `effectiveAt -> graceEndsAt -> retentionEndsAt`.
  - Add 3 missing rows to 15-row post-grace matrix & tests: (a) *Templates & Studio blocks above tier* -> editing locked, page keeps rendering; (b) *Broadcast features above tier* -> composer limited to Free blocks; (c) *Wrapped public share* -> switched off, snapshots kept.
  - Clarify rows: *QR styles after grace* -> new exports use Free styles while saved styles persist; *Custom domains* -> pages disconnect while domain ownership stays intact until domain expiry (`E`); *Mailing subscribers* -> during grace `"Sending allowed (new imports blocked)"`, after grace `"Sending blocked; data kept 90 days; unsubscribe links stay live"`.
  - Cross-workstream test in `tests/lifecycle-dunning-freeze.test.ts`: active `GraceWindow` blocks Y's 5-day extension.
