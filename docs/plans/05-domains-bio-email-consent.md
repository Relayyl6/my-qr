# DynamicQR Production Implementation Plan — Workstreams E, L, F, G, H
## Domains & Business Email, Bio Hub & vCard, Block Email Composer & Media Pipeline, Broadcast Snapshots, and Publicity Consent

**Target Stack:** Next.js 14.2.5 (App Router), React 18.2, Tailwind CSS 3.4, Prisma 5.0 on Neon Postgres, Zod 3.23, Zustand 5.1, `animejs` 5.1 (wrapped exclusively by `lib/motion.ts`), Nodemailer 10.1, AWS S3 SDK v3 (Neon Object Storage).  
**Design System Contract:** All UI MUST use existing semantic CSS variables from `app/globals.css` & `tailwind.config.ts` (`bg-background`, `bg-surface1`/`bg-surface-1`, `bg-surface-2`/`bg-surface-2`, `bg-surface3`/`bg-surface-3`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-brand`, `text-brand-foreground`, `text-success`, `text-warning`, `text-destructive`, `bg-overlay/[0.72]`), unified `<Dialog mobileSheet>` from `components/ui/dialog.tsx`, and `lib/motion.ts` primitives. Zero competitor names or internal infrastructure vendor names in customer-facing UI.

---

## Executive Cross-Workstream Architecture & Dependency Graph

Workstreams **E, L, F, G, and H** form the customer identity, communication, and trust spine of DynamicQR. They share strict single-source-of-truth boundaries:

```mermaid
flowchart LR
  E["Workstream E\nDomainRecord + ProvisionStep\nDomainStatus State Machine"] -->|"domainStatus\nverified tick"| L["Workstream L\nUnified Page (Bio Hub) + vCard\nLeads + Split-View Admin"]
  H["Workstream H\nPublicityConsent Ledger\n(Default Opt-Out)"] -->|"featured filter\n(Bio Featured Items)"| L
  H -->|"Spotlight picker filter\n+ send-time snapshot"| F["Workstream F\n11-Block EmailDocument Composer\n+ Hardened Media Pipeline"]
  F -->|"compileEmailDocument()\n+ sharp media/QR export"| G["Workstream G\nImmutable BroadcastSnapshot\n+ Sandboxed Preview Modal"]
  F -.->|"Shared QR/Print\nExport Service"| MS["Workstreams M & S\n(Print Templates & Wrapped Cards)"]
```

### Critical Security & Correctness Defects Uncovered in Live Codebase Audit

| Severity | File & Line | Defect Found | Fixed In |
|---|---|---|---|
| **CRITICAL (Auth Bypass)** | `app/api/domains/[orderId]/dns/route.ts:14-28` | `getAuthorizedOrder()` checks `if (!isAdmin && user && order.userId && order.userId !== user.id)` — when `user` is `null` (unauthenticated), it skips the check and **returns the order**, allowing anonymous DNS reads/writes/deletes on any domain! | Workstream E |
| **CRITICAL (IDOR)** | `app/domains-actions.ts:24-40` | `getUserDomainOrders(emailQuery?)` allows any caller (authenticated or not) to pass an arbitrary `emailQuery` and retrieve another user's `DomainOrder` rows, including `eppCode`, `paystackRef`, `emailAliases`, and `bioConfig`. | Workstream E |
| **CRITICAL (IDOR)** | `app/domains-actions.ts:864-890` | `getDomainContacts(domainName)` and `deleteDomainContact(contactId)` only check `if (!user)` with zero domain/contact ownership verification; any logged-in user can read or delete any domain's leads. | Workstream E & L3 |
| **HIGH (Stored XSS)** | `components/CustomerMailingListManager.tsx:1388, 2145` & `components/AdminPlatformMailingList.tsx:973` | Raw user/admin HTML rendered via `dangerouslySetInnerHTML` without server sanitization or iframe sandboxing. | Workstream F & G |
| **HIGH (Email Injection / XSS)** | `lib/email/send.ts:524-527, 676-680` | Merge tag `{{first_name}}` interpolated directly into HTML without `escapeEmailHtml()`. | Workstream F |
| **HIGH (Broken Email Images)** | `lib/storage.ts:54` vs `lib/email/composer.ts:71-72` | `uploadObjectToCloud()` returns relative URL `/api/cdn/...`, which breaks in email clients and is rejected by `sanitizeEmailUrl()` (`https://` required). | Workstream F |
| **HIGH (Open Redirect + Missing 404)** | `app/bio/[domain]/page.tsx:59-67` | Any nonexistent domain renders a live Bio page; `order.urlRedirectUrl` is passed straight to `redirect()` without scheme/IP validation and ignores `301` vs `302`. | Workstream E & L1 |
| **HIGH (vCard Spoofing)** | `app/api/domains/vcard/route.ts:12-20` | Without `orderId`, route accepts arbitrary `email`, `phone`, `name`, `website` query params to mint spoofed `.vcf` downloads from our origin. | Workstream L2 |
| **HIGH (EPP Auth Bypass)** | `app/domains-actions.ts:579` & `components/DomainFleetOperabilities.tsx:89` | `reauthenticated: true` is hardcoded in both client and server action; EPP code is randomly generated locally (`crypto.randomBytes`) instead of fetched from registrar. | Workstream E |
| **HIGH (Entitlement Bypass)** | `app/api/domains/checkout/initialize/route.ts:179-180, 205, 225` | `enableCatchAll` and `enableBioPage` are not checked against plan entitlements server-side; `spamShieldActive: true` is blindly set on unpaid orders before DNS exists. | Workstream E |
| **MEDIUM (State & UI Bugs)** | `components/DomainFleetOperabilities.tsx:100-102, 118, 120, 126, 134` | `!== false` makes `catchAllEnabled`, `spamShieldActive`, `bioPageEnabled` default to `true` when undefined; `inquiries` reads from non-existent `initialBio.inquiries` instead of `DomainContact` table. | Workstream E & L |
| **MEDIUM (Hardcoded Leaks)** | `components/NameLaunchService.tsx:1378`, `components/HostingConnectionHub.tsx:18, 518`, `components/DomainFleetOperabilities.tsx:622, 798, 979`, `components/DomainFeatureComparisonMatrix.tsx:25, 101, 151`, `lib/email/send.ts:17` | Hardcoded `"yemuel.xyz"` and `"yemuelinc@gmail.com"`, plus customer-facing leaks of `"Namecheap"`, `"GoDaddy"`, `"Cloudflare"`, and `"DNA"`. | Workstream E & F |

---

# WORKSTREAM E — Domains & Business Email Audit & Hardening

## E.1 Current State & Audited Gaps

1. **Fragmented Domain State & Provisioning Visibility**
   - `prisma/schema.prisma:417-462` stores everything in `DomainOrder` with a 5-state legacy string (`PENDING_PAYMENT | PAID_AWAITING_FUNDS | PROVISIONING | ACTIVE | FAILED`) and no per-step provisioning records.
   - `lib/domains/stateMachine.ts:7-120` defines the authoritative 12-state `DomainStatus` and `canPerformDomainAction()`, but it is **not persisted** in Prisma and is only partially consulted on the client (`DomainFleetOperabilities.tsx:83-92`).
   - `components/NameLaunchService.tsx:1394-1409` renders status badges directly from raw legacy strings (`ACTIVE`, `PAID_AWAITING_FUNDS`), and line `1458` allows clicking `"Use for QR Links"` regardless of `DomainStatus`.
   - `app/domains-actions.ts:246` explicitly allows `linkDomainToQrWorkspace()` when `order.status === 'PAID_AWAITING_FUNDS'`, violating `canPerformDomainAction(..., 'use_for_qr_links')` which requires `active`.
   - `app/domains-actions.ts:219-231` catches all provisioning failures and silently rewrites status to `PAID_AWAITING_FUNDS` while returning `{ success: true }`, masking real DNS/registrar errors with no retry counter or step breakdown.
   - `components/NameLaunchService.tsx:1378` passes hardcoded `activeDomainName="yemuel.xyz"` to `<HostingConnectionHub />`, and `components/HostingConnectionHub.tsx:18` falls back to `'yemuel.xyz'`.

2. **Boolean Default Bugs & Batch Security Toggles**
   - `components/DomainFleetOperabilities.tsx:100-102, 118, 120, 126` initializes React state with `!== false`, flipping `catchAllEnabled`, `spamShieldActive`, and `bioPageEnabled` to `true` whenever undefined/null.
   - `components/DomainFleetOperabilities.tsx:505-584` requires clicking a separate `"Save Security Toggles"` batch button instead of per-toggle optimistic autosave with rollback and toast feedback.
   - `updateDomainFleetSettings()` (`app/domains-actions.ts:407-437`) only updates DB columns — it never calls the registrar API to toggle WHOIS privacy or registrar transfer lock, never checks `canPerformDomainAction(..., 'edit_security_toggles')`, and toggles `autoRenew` without stored billing consent or a reusable Paystack authorization token.

3. **EPP Code Reveal Bypass**
   - `app/domains-actions.ts:575-582` hardcodes `reauthenticated: true`, uses `order.createdAt` instead of actual `registeredAt`, allows admins to bypass ICANN 60-day lock checks without an audit trail, and fabricates a fake random `EPP-...` string (`line 589`) instead of requesting the real authorization code from the registrar.
   - `components/DomainFleetOperabilities.tsx:85-92` also hardcodes `reauthenticated: true` and has no re-authentication challenge UI.

4. **Customer-Facing Vendor & Competitor Leaks**
   - `components/DomainFleetOperabilities.tsx:622`: `"Upstream Registrar: Namecheap / Registry API • Managed via Paystack"`
   - `components/DomainFleetOperabilities.tsx:798`: `"SPF (Cloudflare Edge) and DMARC quarantine policies are automatically active."`
   - `components/DomainFleetOperabilities.tsx:979`: `title="Resolves on root nameservers once live registrar (DNA) credentials register the domain"`
   - `components/DomainFeatureComparisonMatrix.tsx:25`: `"Cloudflare globally distributed anycast nameservers..."`
   - `components/DomainFeatureComparisonMatrix.tsx:101`: `"Namecheap / GoDaddy / Legacy"`
   - `components/DomainFeatureComparisonMatrix.tsx:151`: `"automated Cloudflare Edge DNS"`
   - `components/HostingConnectionHub.tsx:518`: `"Cloudflare DDoS & Edge Routing"`
   - `app/domains-actions.ts:629`: `'Reverted to Cloudflare Managed DNS.'`
   - `components/ImageUploadField.tsx:292`: `'S3 Cloud Hosted'`

5. **Security & Functional Gaps Across All 6 Tabs**
   - **Auth/IDOR:** `app/api/domains/[orderId]/dns/route.ts:14-28` unauthenticated bypass; `app/domains-actions.ts:24-40` `getUserDomainOrders(emailQuery)` IDOR; `app/domains-actions.ts:864-890` `getDomainContacts`/`deleteDomainContact` IDOR.
   - **Tab 2 (Email / Catch-All / Spam Shield):** `addDomainEmailAlias()` (`app/domains-actions.ts:477-534`) does not verify forwarding destination ownership, does not prevent catch-all/alias mail loops (e.g., forwarding `hello@brand.com` to `anything@brand.com`), silently ignores Cloudflare API failures (`line 522`), and `removeDomainEmailAlias()` (`line 539-559`) never deletes the remote routing rule. `activateDomainDeliverabilityShield()` (`line 683-713`) sets `spamShieldActive: true` without verifying live SPF, DKIM, or DMARC DNS records.
   - **Tab 4 (Lead Inquiries):** `DomainFleetOperabilities.tsx:133-135` reads `initialBio.inquiries` (always `[]`), completely ignoring `DomainContact` rows in Postgres!
   - **Tab 5 (Web / URL Forwarding):** `setDomainWebForwarding()` (`app/domains-actions.ts:442-472`) accepts ANY string (`javascript:`, `http://169.254.169.254`, `https://brand.com` self-loop) with zero URL/IP validation and never syncs a redirect rule to the edge/middleware cleanly.
   - **Tab 6 (Custom Nameservers):** `updateDomainCustomNameservers()` (`app/domains-actions.ts:602-631`) has no hostname validation, no min-2 nameserver check, no destructive confirmation warning that switching away disables Managed DNS/SSL/Email/Bio Hub, and never pushes nameserver delegation changes to the registrar.
   - **Lifecycle Automation:** No registrar reconciliation cron job, no 30/7/1-day expiry reminder job, no auto-renew charge job.
   - **Mobile UX:** `DomainFleetOperabilities.tsx:435` uses plain `overflow-x-auto` with no scroll-fade affordance cues, tiny tap targets (`py-1.5`), and missing ARIA `tablist`/`tab`/`tabpanel` semantics.

---

## E.2 Database & Prisma Schema Changes

Add the following authoritative models to `prisma/schema.prisma` (keeping `DomainOrder` during expand-and-contract migration so existing billing records remain intact, while `DomainRecord` becomes the single operational source of truth):

```prisma
enum DomainLifecycleStatus {
  awaiting_payment
  paid
  registering
  configuring_dns
  issuing_ssl
  configuring_email
  active
  failed
  refund_pending
  refunded
  expired
  transferred_out
}

enum ProvisionStepType {
  register
  dns
  ssl
  email_routing
  whois_privacy
}

enum ProvisionStepStatus {
  pending
  running
  succeeded
  failed
  skipped
}

model DomainRecord {
  id                       String                @id @default(cuid())
  workspaceId              String                // Maps to owner User.id until multi-seat Workspace FK lands
  userId                   String
  user                     User                  @relation(fields: [userId], references: [id], onDelete: Cascade)
  orderId                  String?               @unique
  order                    DomainOrder?          @relation(fields: [orderId], references: [id], onDelete: SetNull)
  customDomainId           String?               @unique
  customDomain             CustomDomain?         @relation(fields: [customDomainId], references: [id], onDelete: SetNull)

  domainName               String                @unique // Lowercase punycode ASCII normalized
  status                   DomainLifecycleStatus @default(awaiting_payment)
  registrarName            String                @default("primary_registrar") // Internal only, never exposed to UI
  registrarDomainId        String?
  zoneId                   String?               // Internal edge DNS zone identifier
  nameservers              String[]
  customNameservers        String[]
  usingCustomNameservers   Boolean               @default(false)

  // Authoritative lifecycle timestamps
  registeredAt             DateTime?
  expiresAt                DateTime?
  gracePeriodEndsAt        DateTime?
  lastReconciledAt         DateTime?
  registrationYears        Int                   @default(1)

  // Security & Privacy controls (explicit booleans, never nullable)
  whoisPrivacy             Boolean               @default(true)
  transferLocked           Boolean               @default(true)
  autoRenew                Boolean               @default(false) // Default false until explicit consent + reusable auth
  autoRenewConsentAt       DateTime?
  autoRenewConsentIpHash   String?
  autoRenewConsentVersion  String?               // e.g. "2026-12-v1"
  paystackAuthCode         String?               // Encrypted at rest (AES-256-GCM via lib/crypto/secrets.ts)
  paystackCardBrand        String?
  paystackCardLast4        String?
  paystackCardExpMonth     Int?
  paystackCardExpYear      Int?

  // Email & Deliverability
  primaryAlias             String                @default("hello")
  primaryForwardTo         String
  catchAllEnabled          Boolean               @default(false)
  catchAllEmail            String?
  spfVerified              Boolean               @default(false)
  dkimVerified             Boolean               @default(false)
  dmarcVerified            Boolean               @default(false)
  deliverabilityCheckedAt  DateTime?
  deliverabilityReport     Json?                 // { spf: { ok, record, expected }, dkim: {...}, dmarc: {...} }

  // Web / URL Forwarding
  urlRedirectUrl           String?
  urlRedirectType          String                @default("301") // '301' | '302' | 'cloaked'

  // Relations
  provisionSteps           ProvisionStep[]
  emailAliases             DomainEmailAlias[]
  auditLogs                DomainAuditLog[]
  expiryNotices            DomainExpiryNotice[]
  leads                    Lead[]
  page                     Page?

  createdAt                DateTime              @default(now())
  updatedAt                DateTime              @updatedAt

  @@index([userId, status])
  @@index([workspaceId, status])
  @@index([status, expiresAt])
  @@index([status, lastReconciledAt])
}

model ProvisionStep {
  id           String              @id @default(cuid())
  domainId     String
  domain       DomainRecord        @relation(fields: [domainId], references: [id], onDelete: Cascade)
  step         ProvisionStepType
  status       ProvisionStepStatus @default(pending)
  attempts     Int                 @default(0)
  maxAttempts  Int                 @default(5)
  lastError    String?
  metadata     Json?               // e.g. { remoteTaskId, zoneStatus, certStatus }
  startedAt    DateTime?
  completedAt  DateTime?
  nextRetryAt  DateTime?
  createdAt    DateTime            @default(now())
  updatedAt    DateTime            @updatedAt

  @@unique([domainId, step])
  @@index([status, nextRetryAt])
}

model DomainEmailAlias {
  id                 String       @id @default(cuid())
  domainId           String
  domain             DomainRecord @relation(fields: [domainId], references: [id], onDelete: Cascade)
  alias              String       // Local-part e.g. "hello", "sales"
  forwardTo          String       // Verified external destination email
  enabled            Boolean      @default(true)
  isPrimary          Boolean      @default(false)
  remoteRuleId       String?      // Edge email routing rule ID for clean DELETE/PUT
  verifiedAt         DateTime?
  verificationToken  String?      @unique
  verificationSentAt DateTime?
  createdAt          DateTime     @default(now())
  updatedAt          DateTime     @updatedAt

  @@unique([domainId, alias])
  @@index([forwardTo])
}

model DomainAuditLog {
  id         String       @id @default(cuid())
  domainId   String
  domain     DomainRecord @relation(fields: [domainId], references: [id], onDelete: Cascade)
  actorId    String
  actorEmail String
  action     String       // 'epp_revealed' | 'whois_toggled' | 'transfer_lock_toggled' | 'auto_renew_enabled' | 'auto_renew_disabled' | 'nameservers_changed' | 'forwarding_updated' | 'alias_added' | 'alias_removed' | 'reconciled'
  ipHash     String?
  userAgent  String?
  metadata   Json?
  createdAt  DateTime     @default(now())

  @@index([domainId, createdAt])
  @@index([actorId, createdAt])
}

model DomainExpiryNotice {
  id            String       @id @default(cuid())
  domainId      String
  domain        DomainRecord @relation(fields: [domainId], references: [id], onDelete: Cascade)
  termExpiresAt DateTime     // Exact expiresAt this reminder corresponds to
  daysBefore    Int          // 30 | 7 | 1
  sentAt        DateTime     @default(now())
  channel       String       @default("email")

  @@unique([domainId, termExpiresAt, daysBefore])
  @@index([sentAt])
}

model ReauthChallenge {
  id           String    @id @default(cuid())
  userId       String
  purpose      String    // 'reveal_epp_code' | 'change_nameservers'
  resourceId   String    // domainId
  method       String    // 'password' | 'email_otp'
  otpHash      String?   // bcrypt/sha256 hash when method === 'email_otp'
  tokenHash    String?   @unique // Short-lived verified token (valid 5 min, single-use)
  attempts     Int       @default(0)
  verifiedAt   DateTime?
  consumedAt   DateTime?
  expiresAt    DateTime
  createdAt    DateTime  @default(now())

  @@index([userId, purpose, resourceId])
  @@index([expiresAt])
}
```

### Zero-Downtime Migration & Backfill Plan
1. **Expand Migration (`20261222_domains_v2_expand`):** Create enums and tables (`DomainRecord`, `ProvisionStep`, `DomainEmailAlias`, `DomainAuditLog`, `DomainExpiryNotice`, `ReauthChallenge`). Keep `DomainOrder` completely untouched and readable.
2. **Idempotent Backfill Script (`scripts/backfill-domain-records.ts`):**
   - Iterates `DomainOrder` in batches of 100.
   - Creates `DomainRecord` via `upsert({ where: { domainName } })`, mapping `order.status` through `mapLegacyOrderStatus()`, setting `registeredAt = order.status === 'ACTIVE' ? order.createdAt : null`, `autoRenew = false` (forcing explicit consent before automated billing), `spfVerified/dkimVerified/dmarcVerified = false` until verified by live DNS check.
   - Seeds the 5 `ProvisionStep` rows (`register`, `dns`, `ssl`, `email_routing`, `whois_privacy`): for `ACTIVE` orders mark all 5 `succeeded`; for `PENDING_PAYMENT` mark all `pending`; for `PAID_AWAITING_FUNDS`/`PROVISIONING` mark `register = pending` so the reconciliation cron picks them up.
   - Migrates `order.desiredAlias` + `order.emailAliases` JSON entries into `DomainEmailAlias` rows (marking `order.userEmail` as `verifiedAt: order.createdAt` since the user owns that account email; any third-party forwardTo address gets `verifiedAt: null` requiring verification).
3. **Dual-Write Cutover:** Update checkout, Paystack webhook, and server actions to write to `DomainRecord` + `ProvisionStep` (and keep `DomainOrder.status` synced for legacy admin views until deprecated).
4. **Contract Migration (post-soak):** Remove deprecated operational columns from `DomainOrder` after 14 days of zero errors (retain billing columns `wholesaleUsd`, `exchangeRate`, `platformMarkupNgn`, `totalPaidNgn`, `paystackRef` as the immutable invoice ledger).

---

## E.3 Shared Types, Services & Validation Schemas

1. **`lib/domains/stateMachine.ts` (Extend existing module)**
   - Keep existing `DomainStatus`, `DomainAction`, `canPerformDomainAction()`, `isWithinIcannTransferLock()`, `mapLegacyOrderStatus()`, `deriveBioHubVisibility()`.
   - Add `PROVISION_STEP_ORDER: readonly ProvisionStepType[] = ['register', 'dns', 'ssl', 'email_routing', 'whois_privacy']`.
   - Add `deriveStatusFromProvisionSteps(currentStatus: DomainStatus, steps: ProvisionStepSummary[]): DomainStatus`:
     - If `currentStatus` is `awaiting_payment | refund_pending | refunded | expired | transferred_out`, return unchanged.
     - If any required step (`register`, `dns`, `ssl`, `email_routing`) has `status === 'failed'` and `attempts >= maxAttempts`, return `'failed'`.
     - If `register !== 'succeeded'` return `'registering'`.
     - If `dns !== 'succeeded'` return `'configuring_dns'`.
     - If `ssl !== 'succeeded'` return `'issuing_ssl'`.
     - If `email_routing !== 'succeeded'` return `'configuring_email'`.
     - Otherwise return `'active'`.
   - Add `getDomainUiBadge(status: DomainStatus)` returning `{ label: string; tone: 'success' | 'warning' | 'destructive' | 'muted' | 'brand'; description: string }` — single source of truth used by `NameLaunchService`, `DomainFleetOperabilities`, and Bio Hub.
   - Add `isIcannLockActive` helper returning `{ locked: boolean; unlocksAt: string | null; daysRemaining: number }`.

2. **`lib/domains/validation.ts` (New Zod & Security Validators)**
   - `DomainToggleSchema`: `z.object({ field: z.enum(['whoisPrivacy', 'transferLocked', 'autoRenew']), value: z.boolean(), consentVersion: z.string().optional() })`
   - `WebForwardingSchema`: validates `targetUrl` (empty string disables forwarding) and `redirectType: z.enum(['301', '302', 'cloaked'])`.
   - `validateSafeForwardingUrl(rawUrl: string, ownDomain: string): Promise<{ ok: true; normalized: string } | { ok: false; code: string; message: string }>`:
     - Parses via `new URL()`; allows **only** `https:` or `http:` (auto-rejects `javascript:`, `data:`, `file:`, `ftp:`, credentials-in-URL `user:pass@host`).
     - Rejects self-redirect loops (`parsed.hostname === ownDomain || parsed.hostname === 'www.' + ownDomain`).
     - Resolves DNS `A`/`AAAA` records via `dns.promises.lookup(hostname, { all: true })` and rejects any private/reserved IP range: `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16` (cloud metadata), `100.64.0.0/10` (CGNAT), `0.0.0.0/8`, `::1`, `fc00::/7`, `fe80::/10`, `::ffff:127.0.0.0/104`.
   - `EmailAliasCreateSchema`: `alias` regex `/^[a-z0-9](?:[a-z0-9._-]{0,62}[a-z0-9])?$/`, `forwardTo` valid email, plus **loop guard**: rejects if `forwardTo.split('@')[1].toLowerCase() === domainName` (prevents infinite catch-all/alias bounce loop!).
   - `CustomNameserversSchema`: either empty array (revert to Managed Edge DNS) OR 2–4 distinct valid RFC 1123 hostnames (`/^(?=.{1,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/`), disallowing IPs, disallowing `*.ownDomain` unless glue records exist, and requiring `confirmedDestructiveImpact: z.literal(true)` when switching from Managed DNS to custom nameservers.

3. **`lib/domains/deliverability.ts` (Live DNS Verification Service)**
   - `verifyDomainEmailDeliverability(domainName: string): Promise<DeliverabilityReport>`:
     - Queries real DNS TXT records using `dns.promises.resolveTxt`:
       - **SPF:** Checks `@` TXT for `v=spf1` containing authorized routing include and valid mechanism (`~all` or `-all`).
       - **DMARC:** Checks `_dmarc.${domainName}` TXT for `v=DMARC1` and policy `p=quarantine` or `p=reject` (warns if `p=none`).
       - **DKIM:** Checks configured selector `_domainkey` (e.g., `cf2024-1._domainkey.${domainName}` / `default._domainkey.${domainName}`) CNAME/TXT presence.
     - Persists `spfVerified`, `dkimVerified`, `dmarcVerified`, `deliverabilityCheckedAt`, `deliverabilityReport` onto `DomainRecord`. Never claims "100% Protected" unless all checked records actually resolve!

4. **`lib/domains/registrarAdapter.ts` (Provider-Agnostic Registrar & Edge DNS Facade)**
   - Encapsulates all upstream registrar + edge DNS HTTP calls behind neutral domain interfaces (`registerDomain`, `getDomainInfo`, `setWhoisPrivacy`, `setTransferLock`, `getRealEppCode`, `updateNameservers`, `renewDomainAtRegistrar`, `createForwardingRule`, `deleteForwardingRule`, `setCatchAllRule`, `ensureZoneAndSsl`).
   - Strips all upstream vendor names from thrown user-facing errors (logs raw upstream error server-side with correlation ID; returns neutral customer message e.g. `"Registry temporarily unavailable. Automatic retry scheduled."`).
   - Encrypts `paystackAuthCode` via `lib/crypto/secrets.ts` (AES-256-GCM with `SECRETS_ENCRYPTION_KEY`).

5. **`lib/domains/reauth.ts` (Real Re-Authentication Service)**
   - `createReauthChallenge({ userId, purpose, resourceId, method })`:
     - If user has password: verifies password via `verifyPassword()` (`lib/auth.ts:28`) and issues a single-use random 32-byte token (stored hashed in `ReauthChallenge.tokenHash`, 5-minute TTL).
     - If passwordless or user selects Email OTP: sends a 6-digit numeric OTP to `user.email`, stores SHA-256 hash in `ReauthChallenge.otpHash` (10-minute TTL, max 5 attempts).
   - `verifyAndConsumeReauthToken({ userId, purpose, resourceId, reauthToken })`: atomic `updateMany` where `tokenHash = hash`, `consumedAt IS NULL`, `expiresAt > now()`. Returns `boolean`. Zero hardcoded `reauthenticated: true` anywhere in codebase!

6. **`lib/domains/reconcile.ts` (Provisioning & Lifecycle Engine)**
   - `reconcileDomainProvisioning(domainId: string)`: idempotent step runner advancing `ProvisionStep` rows (`register` -> `dns` -> `ssl` -> `email_routing` -> `whois_privacy`), updating `attempts`, `lastError`, `startedAt`, `completedAt`, exponential backoff `nextRetryAt = now + min(60m, 2^attempts * 30s)`, then recomputing `DomainRecord.status = deriveStatusFromProvisionSteps(...)`. Automatically upserts `CustomDomain` **only when** `status === 'active'`.
   - `processExpiryReminders(now: Date)`: queries `active` domains where `expiresAt` is within 30, 7, or 1 day; checks `DomainExpiryNotice` unique key; sends branded transactional reminder email (using `renderEmailLayout`) and records notice. At T-7 days, if `autoRenew === true && autoRenewConsentAt !== null && paystackAuthCode !== null`, executes Paystack `/transaction/charge_authorization` with idempotency reference `AUTORENEW_${domainId}_${expiresAtYYYYMMDD}` and calls `renewDomainAtRegistrar`.

---

## E.4 API Routes & Server Actions

All endpoints enforce:
1. Session auth (`getCurrentUser()` -> `401` if missing)
2. Workspace RBAC via `can(actor, 'domains:manage', { workspaceId: domain.workspaceId })` (`403` if denied) — plus strict ownership check (`domain.userId === user.id || isAdmin`). **Closes all 3 IDOR/auth bypass bugs.**
3. Entitlements via `checkEntitlement(entitlementActor, key, usage)` (replacing ad-hoc `userTier === 'ultra'` string checks).

| Endpoint / Action | Method | Auth / RBAC / Entitlement | Behavior & Contracts |
|---|---|---|---|
| `GET /api/domains` (replaces insecure `getUserDomainOrders(emailQuery)`) | `GET` | Auth + `domains:manage` (own workspace only; ignores arbitrary `emailQuery` for non-admins) | Returns `DomainRecord[]` with embedded `provisionSteps`, `emailAliases`, `deliverabilityReport`, `leadCount`, derived `uiBadge`, and `icannLock` status. Never returns `eppCode` or `paystackAuthCode`. |
| `PATCH /api/domains/[domainId]/toggles` | `PATCH` | Auth + `domains:manage` + `canPerformDomainAction('edit_security_toggles')` (requires `active`) | Per-toggle autosave (`whoisPrivacy`, `transferLocked`, `autoRenew`). For `autoRenew: true`, requires `consentAccepted: true` AND existing `paystackAuthCode` (returns `409 { code: 'REUSABLE_CARD_REQUIRED' }` if missing). Calls registrar API first; rolls back on failure; writes `DomainAuditLog`. Rate limit: 30 req/min/user. |
| `POST /api/domains/[domainId]/reauth` | `POST` | Auth + `domains:manage` | Body: `{ purpose: 'reveal_epp_code', method: 'password' | 'email_otp', password?: string, otpCode?: string, challengeId?: string }`. Rate limit: 5 attempts / 15 min / user. Returns `{ reauthToken, expiresAt }` on verification. |
| `POST /api/domains/[domainId]/epp` | `POST` | Auth + `domains:manage` + `canPerformDomainAction('reveal_epp_code')` (`active` + past 60d ICANN lock + real `reauthToken`) | Consumes single-use `reauthToken`, calls `registrarAdapter.getRealEppCode(domainName)`, writes `DomainAuditLog(action: 'epp_revealed', ipHash, userAgent)`, returns `{ eppCode, expiresInSeconds: 300 }` with `Cache-Control: no-store`. Never persists plaintext EPP code permanently in DB. |
| `POST /api/domains/[domainId]/link-qr` (hardens `linkDomainToQrWorkspace`) | `POST` | Auth + `domains:manage` + `canPerformDomainAction('use_for_qr_links')` + `checkEntitlement('custom_domains', count)` | Rejects any status other than `active` (`409 Conflict` with clear reason). Upserts `CustomDomain(status: 'verified')` and links `DomainRecord.customDomainId`. |
| `GET/POST/DELETE /api/domains/[orderId]/dns` | `GET`/`POST`/`DELETE` | **FIXED:** `if (!user) return 401`; checks `domain.userId === user.id \|\| isAdmin` + `canPerformDomainAction('manage_dns')` | Validates DNS record payloads with Zod (IPv4 for A, valid hostname for CNAME/MX, length <= 255 for TXT). |
| `POST /api/domains/[domainId]/aliases` & `DELETE /api/domains/[domainId]/aliases/[aliasId]` | `POST`/`DELETE` | Auth + `domains:manage` + `canPerformDomainAction('configure_email')` | Validates loop prevention (`forwardTo` domain !== `domainName`). If `forwardTo` is not the user's verified account email, sends verification token email (`GET /api/domains/aliases/verify?token=...`) and creates alias in `unverified` state; activates edge routing rule only upon verification. `DELETE` removes remote rule via `remoteRuleId` AND DB row. |
| `PUT /api/domains/[domainId]/catch-all` | `PUT` | Auth + `domains:manage` + `checkEntitlement('custom_domains')` (Ultra gate) + `canPerformDomainAction('configure_email')` | Enforces loop prevention (`catchAllEmail` domain !== `domainName`) and verified destination check before enabling edge catch-all. |
| `POST /api/domains/[domainId]/deliverability/verify` | `POST` | Auth + `domains:manage` + `canPerformDomainAction('configure_email')` | Runs `verifyDomainEmailDeliverability(domainName)` (live DNS TXT/CNAME checks for SPF, DKIM, DMARC) + optional auto-remediation of missing edge records; returns real per-record pass/fail breakdown. Rate limit: 6/min. |
| `PUT /api/domains/[domainId]/forwarding` | `PUT` | Auth + `domains:manage` + `canPerformDomainAction('manage_dns')` | Runs `validateSafeForwardingUrl()` (scheme allowlist + DNS/IP SSRF blocklist + self-loop check). Rejects private IPs/unsafe schemes with `422`. Writes `DomainAuditLog`. |
| `PUT /api/domains/[domainId]/nameservers` | `PUT` | Auth + `domains:manage` + Ultra entitlement + `canPerformDomainAction('manage_dns')` | Validates `CustomNameserversSchema` (`confirmedDestructiveImpact: true` required when leaving Managed Edge DNS). Pushes delegation to registrar, updates `usingCustomNameservers`, writes `DomainAuditLog`. |
| `POST /api/cron/domains/reconcile` | `POST` | Bearer `CRON_SECRET` timing-safe check | Acquires stuck rows via `SELECT id FROM "DomainRecord" WHERE status IN ('paid','registering','configuring_dns','issuing_ssl','configuring_email') FOR UPDATE SKIP LOCKED LIMIT 25`; runs `reconcileDomainProvisioning()` per domain. Idempotent. |
| `POST /api/cron/domains/expiry-reminders` | `POST` | Bearer `CRON_SECRET` timing-safe check | Runs daily at 08:00 UTC via Vercel Cron; dispatches 30/7/1-day reminders and T-7 auto-renew charges. |
| `POST /api/domains/checkout/initialize` | `POST` | Auth required (`401` if guest, or verified session) + `checkEntitlement` for Catch-All (Ultra) & Bio Hub (Plus/Ultra) | Removes unverified `spamShieldActive: true` write; creates `DomainOrder` + `DomainRecord(status: 'awaiting_payment')` + 5 `ProvisionStep(status: 'pending')` atomically in a Prisma `$transaction`. |

---

## E.5 UI Components, Responsive Mobile-First Spec & Accessibility

1. **Single-Source Status Header & Provisioning Checklist (`components/domains/DomainProvisioningChecklist.tsx`)**
   - Reads strictly from `domainRecord.status` + `domainRecord.provisionSteps[]`.
   - Displays a compact 5-step horizontal progress rail on desktop (`sm:grid-cols-5`) and vertical timeline on `<640px` mobile: `1. Registration` · `2. Managed DNS` · `3. Edge SSL` · `4. Email Routing` · `5. Privacy Shield`.
   - Failed steps show neutral error reason, attempt count (`Attempt 2/5`), and next automatic retry timestamp (plus manual `"Retry Step"` button for admins).
   - Header badge, `"Use for QR Links"` button, `"Renew"`, and every tab control compute `disabled` + tooltip from `canPerformDomainAction(ctx, action)`.

2. **Per-Toggle Optimistic Autosave & Auto-Renew Consent (`components/DomainFleetOperabilities.tsx`)**
   - Remove `"Save Security Toggles"` button entirely.
   - Replace raw `<input type="checkbox">` with accessible `role="switch"` (`aria-checked`, `min-h-[44px]` hit target row) for **WHOIS Privacy**, **Transfer Lock**, and **Auto-Renew**.
   - On toggle: immediately flip local state optimistically, show inline spinner badge (`Saving…`), call `PATCH /api/domains/[id]/toggles`, show success toast (`"WHOIS Privacy enabled"`), or roll back to previous value + error toast on failure.
   - Clicking **Auto-Renew** ON opens `<Dialog mobileSheet size="sm" title="Enable Automatic Annual Renewal">` displaying the saved card (`Visa •••• 4242`), estimated renewal amount, explicit consent checkbox (`"I authorize DynamicQR to automatically charge my saved payment method 7 days before expiration"`), or a `"Save Card via Paystack"` CTA if `paystackCardLast4` is null.
   - Fix all `!== false` initializers: use `Boolean(domain.whoisPrivacy)`, `Boolean(domain.transferLocked)`, `Boolean(domain.autoRenew)`, `Boolean(domain.catchAllEnabled)`, `Boolean(domain.spfVerified && domain.dmarcVerified)`.

3. **Real EPP Reveal Modal (`components/domains/EppRevealDialog.tsx`)**
   - Built on `<Dialog mobileSheet size="sm">`.
   - If `isIcannLockActive` is true, `"Get Transfer EPP Code"` button is disabled with clear inline notice: `"Transfer code unlocks on {date} (ICANN 60-day new registration lock)."`
   - When unlocked, clicking `"Reveal Transfer Code"` opens the Re-Authentication challenge dialog (password input OR `"Send 6-digit code to {maskedEmail}"` OTP flow).
   - On verification, calls `POST /api/domains/[id]/epp`, displays the EPP code in a masked/revealable monospace box with one-click Copy, and auto-clears from memory after 5 minutes or dialog close.

4. **Zero Vendor Leaks & Hardcoded Domain Removal**
   - `components/NameLaunchService.tsx:1378` & `components/HostingConnectionHub.tsx:18`: Replace `"yemuel.xyz"` with neutral placeholder `"yourdomain.com"` when user owns zero domains.
   - `components/DomainFleetOperabilities.tsx:622, 798, 979`: Replace `"Namecheap / Registry API"`, `"Cloudflare Edge"`, and `"DNA"` with `"Accredited Registry · Managed via Paystack"`, `"DynamicQR Managed Edge DNS"`, and `"Active once domain registration completes"`.
   - `components/DomainFeatureComparisonMatrix.tsx:25, 101, 151`: Replace `"Namecheap / GoDaddy / Legacy"` with `"Traditional Registrars"` and `"Cloudflare"` with `"DynamicQR Managed Edge DNS"`.
   - `components/HostingConnectionHub.tsx:518`: Replace `"Cloudflare DDoS & Edge Routing"` with `"Managed Edge DDoS & Global Anycast DNS"`.

5. **Hardened Tab 2 (Email), Tab 5 (Forwarding), Tab 6 (Custom Nameservers) & Mobile Fade-Edge Tab Strip**
   - **Mobile Horizontal Fade-Edge Tab Strip (`components/domains/DomainTabsBar.tsx`):**
     - Uses `role="tablist"` with roving `tabindex` (`ArrowLeft`/`ArrowRight`/`Home`/`End` keyboard navigation) and `aria-controls` / `aria-selected`.
     - Container wraps an `overflow-x-auto snap-x snap-mandatory flex gap-1.5` strip inside a `relative` wrapper with pointer-events-none left/right fade masks (`bg-gradient-to-r from-surface1 to-transparent`) that dynamically show/hide based on `scrollLeft > 4` and `scrollLeft + clientWidth < scrollWidth - 4`.
     - All tab buttons enforce `min-h-[44px] px-3.5 shrink-0 snap-start` so zero crowding or clipping occurs at 320px/375px/440px.
   - **Tab 2 (Email):** Displays individual status pills for **SPF**, **DKIM**, and **DMARC** (`Verified` / `Missing` / `Action needed`) with `"Re-verify DNS"` button; alias rows display `Verified` or `Pending verification (Resend)` badge; Catch-All input validates non-loop address inline.
   - **Tab 5 (Forwarding):** Inline validation error on unsafe scheme, private IP, or self-loop; warning callout on `cloaked` mode explaining third-party `X-Frame-Options` restrictions.
   - **Tab 6 (Custom Nameservers):** Switching from Managed Edge DNS to Custom Nameservers opens a `<Dialog mobileSheet size="sm">` confirmation warning listing every feature that will stop working (`Automated Edge SSL`, `Business Email Forwarding & Catch-All`, `Instant Bio Hub`, `Web Forwarding`) and requiring explicit confirmation before `PUT /api/domains/[id]/nameservers`.

6. **Motion & Responsive Viewports**
   - Tab content transitions and toast alerts use `enter(el, 'fade')` from `lib/motion.ts` (automatically bypassed under `prefers-reduced-motion: reduce`).
   - Verified at **320px** (no horizontal body overflow; fade-edge tab strip scrolls smoothly; switches stack 1-column), **375px / 440px** (stacked cards, 44px hit targets), and **1280px** (3-col security toggle grid, inline alias form).

---

## E.6 Verification & Test Plan

1. **Unit Tests (`tests/domain-state.test.ts` — extend existing; plus `tests/domain-validation.test.ts`)**
   - `deriveStatusFromProvisionSteps()` across all 5 steps including retries & terminal failures.
   - `validateSafeForwardingUrl()`: rejects `javascript:alert(1)`, `data:text/html,...`, `http://127.0.0.1`, `http://169.254.169.254/latest/meta-data`, `http://10.0.0.1`, `https://brand.com` self-loop; accepts `https://instagram.com/brand`.
   - `EmailAliasCreateSchema`: rejects `hello@brand.com -> support@brand.com` loop; accepts external email.
   - `CustomNameserversSchema`: rejects 1 nameserver, rejects IP addresses, rejects `confirmedDestructiveImpact: false`.
   - `tests/no-competitors.test.ts`: extend `FILES_TO_CHECK` and `FORBIDDEN_UI_PATTERNS` to assert zero occurrences of `Namecheap`, `GoDaddy`, `Cloudflare`, `DNA`, and `yemuel.xyz` in `DomainFleetOperabilities.tsx`, `DomainFeatureComparisonMatrix.tsx`, `NameLaunchService.tsx`, and `HostingConnectionHub.tsx`.

2. **Integration & IDOR Security Tests (`tests/domain-api-security.test.ts`)**
   - Unauthenticated `GET/POST/DELETE /api/domains/[id]/dns` -> MUST return `401`.
   - User B calling `GET /api/domains`, `PATCH /api/domains/[userADomainId]/toggles`, `POST /api/domains/[userADomainId]/epp`, `GET/DELETE` leads -> MUST return `403`/`404`.
   - `POST /api/domains/[id]/link-qr` when status is `paid` or `registering` -> MUST return `409`.
   - `POST /api/domains/[id]/epp` without `reauthToken`, with expired/reused `reauthToken`, or within 60 days of `registeredAt` -> MUST return `403`, and on valid flow MUST create a `DomainAuditLog(action: 'epp_revealed')` row.
   - `PATCH /api/domains/[id]/toggles` with `{ field: 'autoRenew', value: true }` without `paystackAuthCode` -> MUST return `409 REUSABLE_CARD_REQUIRED`.

3. **Playwright E2E & Visual Regression (`e2e/domains.spec.ts`)**
   - Viewports `320x568`, `375x812`, `440x956`, `1280x800`: assert `document.documentElement.scrollWidth <= window.innerWidth` across all 6 tabs.
   - Toggle WHOIS Privacy -> verify optimistic switch + toast; mock `500` failure -> verify automatic rollback + error toast.
   - Tab strip keyboard nav (`ArrowRight`/`ArrowLeft`) + fade-edge gradient visibility on mobile.
   - Custom nameservers confirmation modal blocks save until checkbox confirmed.

---

## E.7 Commit Strategy (Workstream E)

1. `feat(domains): add DomainRecord, ProvisionStep, DomainEmailAlias, DomainAuditLog, DomainExpiryNotice, ReauthChallenge schema and backfill script`
2. `fix(domains): close unauthenticated DNS bypass, getUserDomainOrders IDOR, and linkDomainToQrWorkspace status bug`
3. `feat(domains): implement step-driven DomainStatus engine, registrar adapter, live SPF/DKIM/DMARC verifier, and URL/alias/NS validators`
4. `feat(domains): add real password/OTP re-authentication EPP reveal flow with audit logging and Paystack auto-renew consent`
5. `feat(domains): add reconciliation and 30/7/1-day expiry reminder cron endpoints`
6. `refactor(domains): per-toggle optimistic autosave, mobile fade-edge tab strip, remove vendor leaks and yemuel.xyz defaults`
7. `test(domains): add unit, IDOR/auth security, no-vendor-leak, and Playwright responsive tests`

---

# WORKSTREAM L — Bio Hub Public Page & Admin Split-View

## L.1 Current State & Audited Gaps

1. **Fragmented Bio Model & Missing Public Guards**
   - Currently Bio Hub data lives inside an untyped `DomainOrder.bioConfig` JSON blob (`prisma/schema.prisma:453`) completely disconnected from the unified `Page` model (`LandingPage` / `MicroSaasItem` / Workstream U `Page`).
   - `app/bio/[domain]/page.tsx:59-67` performs **zero existence or visibility guard**: visiting `/bio/random-nonexistent.com` renders a full live page instead of `notFound()`, and `bioPageEnabled === false` is never checked!
   - `app/bio/[domain]/page.tsx:83-227` is a hardcoded dark (`#0C0F0D`) 2-column 5xl layout showing the QR code on mobile touch screens, missing verified domain badge, missing themes, missing reorderable links, missing About/Hours/Location/Gallery/Featured sections, missing collapsed Contact sheet, missing footer attribution/white-label removal, and missing `opengraph-image.tsx` + `<link rel="canonical">`.
   - `components/DomainFleetOperabilities.tsx:953` displays `"Live & Active"` even when the underlying domain is `registering` or `paid`, contradicting `deriveBioHubVisibility()` (`lib/domains/stateMachine.ts:113-120`).

2. **vCard Gaps (L2)**
   - `lib/vcard.ts:69-122` only emits vCard `3.0` (no optional `4.0` support).
   - `app/api/domains/vcard/route.ts:24-38` omits `whatsapp`, `instagram`, and `photoBase64` (`avatarUrl`) even though `lib/vcard.ts` accepts them, fails to look up by `domain` if `orderId` is omitted, and lets arbitrary query parameters spoof contact cards!
   - `app/api/vcard/[slug]/download/route.ts:24-37` omits `photoBase64` resizing (`<=30KB`) from `spec.avatarUrl`.

3. **Contact Form Spam & Lead Pipeline Gaps (L3)**
   - `app/domains-actions.ts:795-859` (`submitDomainContactInquiry`) has NO Zod schema, NO E.164 phone validation, NO honeypot, NO minimum submit-time check, NO per-IP/per-page rate limiting (trivial email-bombing vector!), NO optional Turnstile check, and saves to `DomainContact` which `DomainFleetOperabilities.tsx:134` never reads!
   - Line `829` places raw visitor `name` directly into the email `Subject` header without stripping CR/LF (SMTP header injection risk).

4. **Admin Editor UX Gaps (L4)**
   - `components/DomainFleetOperabilities.tsx:936-1075` is a basic 5-input static form with a mystery unlabeled `<input type="checkbox">` on line `984`, no live preview iframe, no split-view, no autosave draft vs Publish, no undo/redo, no section toggles, no theme picker, and no Publicity consent toggle (H).

---

## L.2 Database & Prisma Schema Changes

Reconcile Bio Hub into the unified `Page` model (aligned with Workstream U `kind: 'link_in_bio' | 'digital_card' | 'storefront' | 'landing'`) and replace `DomainContact` with a tenant-scoped `Lead` table:

```prisma
enum PageKind {
  link_in_bio
  digital_card
  storefront
  landing
}

enum PagePublishStatus {
  draft
  coming_soon
  live
  paused
}

enum LeadStatus {
  new
  contacted
  archived
  spam
}

model Page {
  id               String            @id @default(cuid())
  workspaceId      String
  userId           String
  user             User              @relation(fields: [userId], references: [id], onDelete: Cascade)
  kind             PageKind          @default(link_in_bio)
  slug             String            @unique
  domainRecordId   String?           @unique
  domainRecord     DomainRecord?     @relation(fields: [domainRecordId], references: [id], onDelete: SetNull)

  status           PagePublishStatus @default(coming_soon)
  themeId          String            @default("forest") // 'forest' | 'editorial' | 'obsidian' | 'sandstone' | 'cobalt' | 'terracotta'
  accentColor      String?           // Optional custom hex override validated for WCAG AA
  hideBranding     Boolean           @default(false) // Enforced via Plus/Ultra 'white_label' entitlement

  draftContent     Json              // Validated BioHubContentSchema (autosaved on every edit)
  publishedContent Json?             // Frozen snapshot served to public visitors (updated on Publish)
  publishedAt      DateTime?
  moderationStatus String            @default("approved") // 'approved' | 'flagged' | 'suspended'
  isArchived       Boolean           @default(false)

  // Denormalized Workstream H consent flags (backed by PublicityConsent ledger)
  listedInDirectory    Boolean       @default(false)
  featuredInBroadcasts Boolean       @default(false)

  leads            Lead[]
  publicityConsent PublicityConsent?

  createdAt        DateTime          @default(now())
  updatedAt        DateTime          @updatedAt

  @@index([userId, kind])
  @@index([workspaceId, status])
  @@index([listedInDirectory, status, moderationStatus])
}

model Lead {
  id             String       @id @default(cuid())
  workspaceId    String
  pageId         String?
  page           Page?        @relation(fields: [pageId], references: [id], onDelete: SetNull)
  domainRecordId String?
  domainRecord   DomainRecord? @relation(fields: [domainRecordId], references: [id], onDelete: SetNull)
  domainName     String       // Denormalized for fast lookup/display even if domain unlinked
  name           String
  email          String
  phoneE164      String?
  message        String?
  status         LeadStatus   @default(new)
  ipHash         String?
  referrer       String?
  createdAt      DateTime     @default(now())
  updatedAt      DateTime     @updatedAt

  @@index([workspaceId, createdAt])
  @@index([domainRecordId, status, createdAt])
  @@index([pageId, createdAt])
}
```

### Zero-Downtime Migration & Backfill Plan
1. **Expand:** Create `Page`, `Lead`, and enums (`PageKind`, `PagePublishStatus`, `LeadStatus`).
2. **Backfill (`scripts/backfill-bio-pages-and-leads.ts`):**
   - For each `DomainRecord` (backed by legacy `DomainOrder`), create a linked `Page` (`kind: 'digital_card'`, `slug: domainName.replace(/\./g, '-')`, `status: order.bioPageEnabled ? (domain.status === 'active' ? 'live' : 'coming_soon') : 'paused'`), transforming legacy `bioConfig` (`title`, `bio`, `whatsapp`, `phone`, `instagram`, `avatarUrl`) into valid `BioHubContent` stored in both `draftContent` and `publishedContent`.
   - Copy all existing `DomainContact` rows into `Lead`, matching `domainName` to `DomainRecord.id`, `workspaceId`, and `Page.id`.
3. **Cutover:** Public `/bio/[domain]` route, vCard route, Lead Inquiries tab, and Admin Bio Editor read/write exclusively from `Page` + `DomainRecord` + `Lead`. Retain `DomainContact` read-only for 14 days before dropping.

---

## L.3 Shared Types, Services & Validation Schemas

1. **`lib/bio/schema.ts` (Zod Schemas for Bio Hub Content & Links)**
   ```ts
   export const BIO_THEME_IDS = ['midnight', 'paper', 'sand', 'mono', 'aurora', 'glass'] as const; // Exact Brief L1 theme IDs
   export type BioThemeId = (typeof BIO_THEME_IDS)[number];

   export const BioLinkItemSchema = z.object({
     id: z.string().min(1).max(64),
     label: z.string().trim().min(1).max(80),
     url: z.string().url().refine((u) => /^https?:\/\//i.test(u), 'Only http/https links allowed'),
     subtitle: z.string().trim().max(100).optional(),
     icon: z.enum(['globe', 'shop', 'calendar', 'video', 'file', 'instagram', 'twitter', 'linkedin', 'youtube', 'tiktok', 'map']).default('globe'),
     enabled: z.boolean().default(true),
     order: z.number().int().min(0),
   });

   export const DayHoursRangeSchema = z.object({
     open: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),  // "09:00"
     close: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), // "02:00" allowed for overnight!
   });

   export const BusinessHoursSchema = z.object({
     enabled: z.boolean().default(false),
     timezone: z.string().min(1).default('UTC'), // Validated against Intl.supportedValuesOf('timeZone')
     days: z.record(z.enum(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']), z.array(DayHoursRangeSchema).max(3)),
   });

   export const BioGalleryItemSchema = z.object({
     id: z.string().min(1),
     url: z.string().url().refine((u) => u.startsWith('https://'), 'Must be HTTPS'),
     alt: z.string().trim().min(1, 'Alt text is required').max(140),
     caption: z.string().trim().max(120).optional(),
   });

   export const BioHubContentSchema = z.object({
     title: z.string().trim().min(1).max(80),
     roleOrCategory: z.string().trim().max(80).optional(),
     tagline: z.string().trim().max(260).optional(),
     avatarUrl: z.string().url().refine((u) => u.startsWith('https://')).optional().or(z.literal('')),
     coverUrl: z.string().url().refine((u) => u.startsWith('https://')).optional().or(z.literal('')),
     whatsapp: z.string().trim().max(25).optional(),
     phone: z.string().trim().max(25).optional(),
     email: z.string().email().optional().or(z.literal('')),
     instagram: z.string().trim().max(60).optional(),
     links: z.array(BioLinkItemSchema).max(20).default([]),
     about: z.object({ enabled: z.boolean().default(false), body: z.string().trim().max(1200).default('') }).default({ enabled: false, body: '' }),
     hours: BusinessHoursSchema.default({ enabled: false, timezone: 'UTC', days: { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] } }),
     location: z.object({
       enabled: z.boolean().default(false),
       label: z.string().trim().max(120).default(''),
       address: z.string().trim().max(240).default(''),
       mapsUrl: z.string().url().refine((u) => /^https:\/\/(maps\.google\.|www\.google\.com\/maps|goo\.gl\/maps|maps\.app\.goo\.gl|maps\.apple\.com)/.test(u)).optional().or(z.literal('')),
     }).default({ enabled: false, label: '', address: '', mapsUrl: '' }),
     gallery: z.object({ enabled: z.boolean().default(false), items: z.array(BioGalleryItemSchema).max(6).default([]) }).default({ enabled: false, items: [] }),
     featured: z.object({
       enabled: z.boolean().default(false),
       itemIds: z.array(z.string()).max(4).default([]), // Cross-referenced against H-consented published pages/items
     }).default({ enabled: false, itemIds: [] }),
     contactForm: z.object({
       enabled: z.boolean().default(true),
       buttonLabel: z.string().trim().min(1).max(40).default('Send a message'),
       prompt: z.string().trim().max(160).default('Leave your details and we will reply directly to your inbox.'),
     }).default({ enabled: true, buttonLabel: 'Send a message', prompt: 'Leave your details and we will reply directly to your inbox.' }),
   });
   ```

2. **`lib/bio/hours.ts` (`isOpenNow` DST + Overnight Pure Engine)**
   - `isOpenNow(hours: BusinessHours, tz: string, now: Date = new Date()): { isOpen: boolean; label: string; nextChangeLabel: string | null }`:
     - Uses `Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })` to convert `now` into exact local `(weekday, minutesSinceMidnight)` — naturally handles all IANA DST spring-forward / fall-back shifts without hardcoded offsets!
     - Checks **today's** intervals: if `close > open`, open when `open <= localMin < close`; if `close < open` (overnight e.g. `22:00`–`02:00`), open when `localMin >= open`.
     - Checks **yesterday's** overnight spillover intervals (`close < open`): open when `localMin < close`!
     - Computes `nextChangeLabel` (e.g. `"Closes at 11:00 PM"` or `"Opens Tue 9:00 AM"`).

3. **`lib/bio/themes.ts` (6 Curated Themes + WCAG AA Contrast Solver)**
   - Defines 6 exact Brief `L1` themes as pure CSS custom property maps (`--bio-bg`, `--bio-surface`, `--bio-surface-2`, `--bio-border`, `--bio-fg`, `--bio-muted`, `--bio-accent`, `--bio-accent-fg`), plus `themeId === 'auto'` honoring `prefers-color-scheme`:
     1. `midnight` (Deep Charcoal `#0C0F0D` + Mint `#34D399` — default)
     2. `paper` (Pure Paper `#FFFFFF` + Ink `#11140F`)
     3. `sand` (Warm Linen `#FAF6F0` + Umber `#8A4B2A`)
     4. `mono` (Neutral Crisp Slate `#F4F5F6` + Charcoal `#111827`)
     5. `aurora` (Deep Forest `#0B1A16` + Emerald Glow `#10B981`)
     6. `glass` (Translucent Frosted Surface over Subtle Brand Gradient)
   - `contrastRatio(hexA: string, hexB: string): number` (WCAG 2.1 relative luminance formula).
   - `resolveAccentContrast(accentHex: string, surfaceHex: string): { accent: string; accentFg: string; ratioOnSurface: number }`:
     - Picks `#FFFFFF` or `#0B0F0C` for `accentFg` guaranteeing `>= 4.5:1` button text contrast; if custom `accentHex` fails `>= 4.5:1` against both white and black (mid-tone yellow/neon), iteratively darkens/lightens luminance in HSL until `>= 4.5:1` is met.

4. **`lib/bio/previewToken.ts` (IDOR-Safe Signed Preview Token)**
   - `signBioPreviewToken({ userId, pageId, ttlSeconds = 300 })`: HMAC-SHA256 signed base64url payload `{ u: userId, p: pageId, exp }`.
   - `verifyBioPreviewToken(token: string, expectedPageId: string): { valid: boolean; userId?: string }`: timing-safe verification + expiry check. Allows the admin split-view iframe (`/bio/[domain]?preview=<token>`) to render `draftContent` ONLY for that specific `pageId` without leaking drafts to unauthenticated users or other tenants!

5. **`lib/vcard.ts` (Extend for vCard 3.0 + Optional 4.0 + `<=30KB` Photo Resizer)**
   - Extend `generateVCard(contact: VCardContact, options?: { version?: '3.0' | '4.0' }): string`:
     - Default `3.0` (maximum iOS/Android/Outlook compatibility); when `version === '4.0'`, emits `VERSION:4.0`, `TEL;VALUE=uri;TYPE=cell,voice:tel:...`, `IMPP;X-SERVICE-TYPE=WhatsApp:whatsapp:...`, `PHOTO:data:image/jpeg;base64,...`, `REV:${isoCompact}`.
     - Ensures `whatsapp`, `instagram`, and `photoBase64` (`<= 30_720` base64 chars = `<= 23KB` raw JPEG) are always emitted safely with RFC 6350 escaping and 75-octet folding.
   - Add `lib/vcard/photo.ts` -> `fetchAndResizeVCardPhoto(avatarUrl: string): Promise<{ photoBase64: string; photoType: 'JPEG' } | null>`:
     - Validates URL against `validateSafeForwardingUrl()` (SSRF protection; allows internal CDN URLs directly via S3 client!).
     - Uses `sharp` to resize `256x256` cover JPEG at quality `78` (stepping down to `60` / `192px` if base64 length > `30_000` bytes). Caches result in `AiCache` (`vcard_photo_<sha256>`, TTL 24h).

6. **`lib/bio/leadValidation.ts` (L3 Anti-Spam & E.164 Schema)**
   - `LeadSubmissionSchema`:
     - `domainName`: valid domain string
     - `name`: `z.string().trim().min(2).max(100)` (strips CR/LF)
     - `email`: `z.string().trim().email().max(180)` (rejects CR/LF)
     - `phone`: optional, normalized to E.164 (`/^\+[1-9]\d{6,14}$/`) when provided
     - `message`: `z.string().trim().min(5).max(2000)`
     - `websiteUrl`: honeypot field — MUST be empty (`max(0)`); if non-empty, return synthetic `200 { success: true }` silently without storing or emailing!
     - `formToken`: HMAC-signed timestamp from SSR render; rejects submissions faster than `2500ms` (bot speed trap) or older than `24h`.
     - `turnstileToken`: verified against `https://challenges.cloudflare.com/turnstile/v0/siteverify` whenever `process.env.TURNSTILE_SECRET_KEY` is configured.

---

## L.4 API Routes & Server Actions

| Endpoint | Method | Auth / RBAC / Entitlement | Behavior |
|---|---|---|---|
| `GET /bio/[domain]` (SSR page) | `GET` | Public (or `?preview=<signedToken>` for draft preview) | 1. Checks `DomainRecord` + linked `Page`. If neither exists -> `notFound()` (404). 2. If `domainRecord.urlRedirectUrl` is set -> re-validates safe URL and executes `permanentRedirect()` (301) or `redirect()` (302). 3. Calls `deriveBioHubVisibility(domainStatus, page.status)`: `draft` (without valid preview token) -> `notFound()`; `paused` -> renders clean Paused screen (`noindex`); `coming_soon` -> renders Bio Hub with Coming Soon banner; `live` -> renders full Bio Hub. 4. Filters `featured.itemIds` strictly via H `canFeaturePublicly`. 5. Emits `<link rel="canonical" href="https://${domain}" />` and OpenGraph metadata. |
| `GET /bio/[domain]/opengraph-image` | `GET` | Public | Next.js `ImageResponse` (`1200x630`) rendering brand title, tagline, verified badge (if `active`), theme background, and monogram/avatar. |
| `GET /api/domains/vcard` | `GET` | Public (DB-backed only; **NO arbitrary query-param spoofing!**) | Looks up `DomainRecord` + `Page` by `domain` or `orderId`. Returns `404` if missing or page `draft`/`paused`. Supports `?version=3.0\|4.0`. Embeds `whatsapp`, `instagram`, and `fetchAndResizeVCardPhoto(avatarUrl)` (`<=30KB`). |
| `GET /api/vcard/[slug]/download` | `GET` | Public | Looks up `MicroSaasItem(type: 'vcard', slug)`. Supports `?version=3.0\|4.0`. Embeds `whatsapp`, `instagram`, and `fetchAndResizeVCardPhoto(spec.avatarUrl)` (`<=30KB`). |
| `POST /api/bio/[domain]/leads` | `POST` | Public + Anti-spam + Sliding-window Rate Limit (5/15m per IP, 20/hr per page -> `429` with `Retry-After`) | Validates `LeadSubmissionSchema` (Zod + E.164 + honeypot + min-submit-time + optional Turnstile). Persists `Lead` row linked to `Page` & `DomainRecord`. Dispatches safe owner email: `From: "DynamicQR" <notifications@dynamicqr.co>`, `Reply-To: sanitizedEmail`, subject stripped of CR/LF, HTML fully escaped via `escapeEmailHtml()`. |
| `GET /api/domains/[domainId]/leads`, `PATCH /api/domains/[domainId]/leads/[leadId]`, `DELETE /api/domains/[domainId]/leads/[leadId]` | `GET`/`PATCH`/`DELETE` | Auth + `can(actor, 'domains:manage')` + strict `lead.domainRecordId === domain.id` | Lists real `Lead` rows with pagination, status filter (`new\|contacted\|archived`), CSV export, status triage, and IDOR-safe delete. |
| `GET /api/domains/[domainId]/bio` & `PATCH /api/domains/[domainId]/bio/draft` & `POST /api/domains/[domainId]/bio/publish` | `GET`/`PATCH`/`POST` | Auth + `can(actor, 'pages:write')` + `checkEntitlement('pages_live')` / Plus+Ultra Bio gate | `PATCH .../draft` validates `BioHubContentSchema` + `themeId` + `accentColor` + `hideBranding` (checks `white_label` entitlement) and autosaves `draftContent` + returns fresh `previewToken`. `POST .../publish` validates `status` (`coming_soon \| live \| paused` — rejecting `live` with `409` if `domainStatus !== 'active'`), copies `draftContent -> publishedContent`, updates `publishedAt`, and revalidates `/bio/[domain]`. |

---

## L.5 UI Components, Responsive Mobile-First Spec & Accessibility

### L1 — Public Bio Hub Redesign (`app/bio/[domain]/page.tsx` + `components/bio/*`)
- **Layout:** Centered single column `w-full max-w-[480px] mx-auto px-4 py-6 sm:py-10` on ALL viewports (no sprawling 2-column grid).
- **Theme Scoping:** Root wrapper applies `data-bio-theme={themeId}` and inline CSS vars computed by `resolveAccentContrast()` so every card, button, and border guarantees `>= 4.5:1` WCAG AA contrast.
- **Hero (`BioHero.tsx`):** Optional 16:6 rounded cover banner (`overflow-hidden`), 80px overlapping avatar (or crisp 2-letter monogram fallback), `<h1>` brand title + verified checkmark SVG (`aria-label="Verified domain"`, rendered **strictly** when `domainRecord.status === 'active'`), optional role subtitle, tagline, and (when `visibility === 'coming_soon'`) a clean semantic status pill `"Launching soon"`.
- **Primary Action Row (`BioActionRow.tsx`):**
  - Full-width primary CTA: `"Save Contact"` (`min-h-[48px]`, downloads `/api/domains/vcard?domain=...`).
  - Horizontal icon-action bar (`grid-cols-4` or auto-fit): `WhatsApp` (`https://wa.me/...`), `Call` (`tel:...`), `Email` (`mailto:...`), and single `Share` button (`navigator.share` with clipboard fallback + live-region toast `"Link copied"`).
- **Reorderable Links List (`BioLinksList.tsx`):** High-contrast tap cards (`min-h-[52px]`), leading icon, title + optional subtitle, external arrow, subtle `staggerIn` via `lib/motion.ts`.
- **Toggleable Sections:**
  - **About (`BioAboutSection.tsx`):** Expandable editorial card when >280 chars.
  - **Business Hours (`BioHoursSection.tsx`):** Live pill (`Open now · Closes 6:00 PM` or `Closed · Opens Tue 9:00 AM`) computed client-side + SSR via `isOpenNow(hours, tz, now)`, expandable 7-day schedule (`<details>` / controlled disclosure).
  - **Location (`BioLocationSection.tsx`):** Address card with `"Open in Maps"` external link.
  - **Gallery (`BioGallerySection.tsx`):** 2-column / 3-column grid (up to 6 images, `aspect-square`, lazy-loaded with required `alt` text); tapping opens `<Dialog mobileSheet size="lg" bare>` lightbox with Left/Right keyboard navigation.
  - **Featured Items (`BioFeaturedSection.tsx`):** Displays up to 4 cross-linked pages/items **only** if still published, non-flagged, and Workstream H consented (`listedInDirectory === true`).
- **Collapsed Contact Form (`BioContactTrigger.tsx` + `BioContactForm.tsx`):**
  - Renders a single clean button (`"Send a message"`, `min-h-[48px]`) — never clutters the first screen with a huge form.
  - On `<768px` mobile: opens `<Dialog mobileSheet title="Message {brand}">` bottom sheet.
  - On `>=768px` desktop: smoothly expands inline card via `expand()` from `lib/motion.ts` (or opens Dialog if user prefers).
  - Includes hidden honeypot `<input name="websiteUrl" tabIndex={-1} autoComplete="off" className="sr-only" aria-hidden="true" />`, signed `formToken`, optional Turnstile widget, E.164 phone hint, and accessible error summary (`role="alert"`).
- **Desktop-Only QR Card (`BioDesktopQrCard.tsx`):** Hidden on mobile and touch devices via `hidden lg:flex [@media(pointer:coarse)]:hidden`. Renders crisp SVG QR + `"Scan to open on phone"`.
- **Clean Footer (`BioFooter.tsx`):** Always displays `"Messages go to {brand}."` (never leaks internal infrastructure or personal Gmail). Displays `"Made with DynamicQR"` link unless `page.hideBranding === true` AND owner has `white_label` entitlement (Plus/Ultra).

### L4 — Admin Split-View Bio Studio (`components/domains/BioHubSplitEditor.tsx`)
Replaces lines `936-1075` of `DomainFleetOperabilities.tsx`:
- **Top Status & Action Bar:**
  - Removes the unlabeled mystery checkbox completely!
  - 3-state segmented switch (`role="radiogroup"`): **`Coming soon` | `Live` | `Paused`**. If `domainStatus !== 'active'`, the **`Live`** radio is `disabled` with inline helper text `"Available once domain activation finishes"`.
  - Shows real-time autosave indicator (`Saved 2s ago` / `Saving draft…` / `Unsaved changes`), **Undo** / **Redo** buttons (`Cmd/Ctrl+Z`, `Cmd/Ctrl+Shift+Z`, 50-state history stack), and primary **`Publish`** button (disabled when draft matches published).
  - Mobile (`<1024px`) renders a sticky segmented **`Edit` | `Preview`** toggle bar; Desktop (`>=1024px`) renders a 12-column split view (7 cols scrollable editor left, 5 cols sticky phone-bezel live iframe preview right).
- **Live Preview Iframe (`BioLivePreviewPane.tsx`):**
  - Renders `<iframe src="/bio/${domainName}?preview=${previewToken}" title="Live Bio Hub preview" className="w-[375px] h-[680px] rounded-[28px] border border-border bg-background" />`.
  - On every keystroke (debounced 120ms), posts `{ type: 'BIO_PREVIEW_UPDATE', payload: draftContent, themeId, accentColor, status, hideBranding }` to `iframe.contentWindow.postMessage(..., window.location.origin)`. The Bio page preview listener strictly validates `event.origin === window.location.origin` and updates React preview state instantaneously with zero page reload!
- **Collapsible Editor Cards (using `expand`/`collapse` tokens, keyboard accessible `<button aria-expanded>`):**
  1. **Identity & Media** (Title, Role, Tagline, Avatar upload via hardened `<ImageUploadField>`, Cover upload)
  2. **Quick Contact Actions** (WhatsApp, Phone E.164, Email, Instagram)
  3. **Links** (Drag-and-drop + keyboard `Move Up`/`Move Down` reorder, add/edit/toggle/delete up to 20 links)
  4. **About, Hours & Location** (Section toggles, IANA timezone picker, 7-day time ranges with overnight support, Maps URL)
  5. **Gallery & Featured** (Up to 6 images with mandatory alt text; Featured item selector showing only H-consented items)
  6. **Theme & Branding** (6 curated theme swatches with live AA contrast badge, optional custom accent color with auto-contrast preview, `"Remove 'Made with DynamicQR'"` switch gated by Plus/Ultra)
  7. **Visibility & Directory Publicity (Workstream H)** (Explicit opt-in toggles for `listedInDirectory` and `featuredInBroadcasts`, default OFF, with plain-language explanation and instant revoke).

---

## L.6 Verification & Test Plan

1. **Unit Tests (`tests/bio-hub.test.ts` + extend `tests/vcard.test.ts`)**
   - `isOpenNow()`: tests standard daytime, closed midday break (split shift), overnight wrap (`22:00`–`02:00` checked at `23:30` same day AND `01:15` next day), and DST transition dates (`America/New_York` March/November).
   - `resolveAccentContrast()`: asserts every one of the 6 themes and arbitrary low-contrast hex inputs (`#FFFF00`, `#CCCCCC`) output `contrastRatio >= 4.5`.
   - `generateVCard()` v3.0 & v4.0: includes `TEL;TYPE=WHATSAPP`, `X-SOCIALPROFILE;TYPE=instagram`, `PHOTO` <= 30KB base64, rejects CR/LF injection.
   - `verifyBioPreviewToken()`: rejects tampered signature, wrong `pageId`, and expired tokens.
   - `LeadSubmissionSchema`: validates E.164 phone, flags honeypot, flags `<2.5s` submit speed.

2. **Integration & Security Tests (`tests/bio-api.test.ts`)**
   - `GET /bio/nonexistent-domain.test` -> `404`.
   - `GET /bio/[pausedDomain]` -> renders paused view (not live Bio Hub).
   - `GET /bio/[draftDomain]` without token -> `404`; with valid `previewToken` -> `200` draft view; with User B's token for User A's page -> `404`.
   - `GET /api/domains/vcard?domain=spoof.com&email=evil@attacker.com` (no DB record) -> `404`.
   - `POST /api/bio/[domain]/leads`: honeypot returns silent `200` with 0 DB inserts; 6th rapid request from same IP returns `429` with `Retry-After`; valid request persists `Lead`, increments `Lead Inquiries (n)`, and dispatches sanitized email with platform `From` + visitor `Reply-To`.

3. **Playwright E2E & Viewport Tests (`e2e/bio-hub.spec.ts`)**
   - Public `/bio/[domain]` at `320px`, `375px`, `440px`, `1280px`: single column `<=480px`, zero horizontal overflow, QR card hidden on mobile (`375px`) and visible on desktop (`1280px`), tapping `"Send a message"` opens bottom sheet on `375px` and inline card on `1280px`.
   - Admin split-view at `1280px`: typing in Brand Title updates preview iframe within 250ms; Undo/Redo restores previous title; `Live` radio disabled when domain is `registering`.
   - Admin mobile (`375px`): Edit/Preview toggle switches cleanly without horizontal scroll.

---

## L.7 Commit Strategy (Workstream L)

1. `feat(bio): add unified Page and Lead Prisma models with zero-downtime backfill from DomainOrder.bioConfig and DomainContact`
2. `feat(bio): add BioHubContent Zod schemas, DST/overnight isOpenNow engine, 6 WCAG AA themes, and signed preview tokens`
3. `feat(vcard): add vCard 3.0/4.0 support, <=30KB sharp PHOTO embedding, and remove query-param spoofing on /api/domains/vcard`
4. `feat(bio): add hardened /api/bio/[domain]/leads anti-spam endpoint and ownership-enforced Lead Inquiries CRUD`
5. `feat(bio): rebuild public /bio/[domain] page with mobile-first layout, OG image, 404/status guards, and safe redirects`
6. `feat(bio): build L4 Admin Split-View Bio Studio with live postMessage preview, autosave draft, Publish, undo/redo, and 3-state switch`
7. `test(bio): add unit, vCard, lead rate-limit/IDOR, and Playwright responsive split-view tests`

---

# WORKSTREAM F — Block-Based Email Composer & Hardened Media Pipeline

## F.1 Current State & Audited Gaps

1. **Fragile Raw-HTML `<textarea>` Composers & Stored XSS**
   - `components/CustomerMailingListManager.tsx:1946-2090` and `components/AdminPlatformMailingList.tsx:861-930` use raw HTML `<textarea>` editors with cursor-string insertion (`insertSnippet` / `insertFormat`) and native browser `prompt()` dialogs (`CustomerMailingListManager.tsx:2009, 2026, 2043`).
   - Both composers preview unsanitized user HTML directly via `dangerouslySetInnerHTML` (`CustomerMailingListManager.tsx:2145` & `1388`; `AdminPlatformMailingList.tsx:973`) — direct Stored/Reflected XSS in customer and super-admin sessions!
   - `lib/email/composer.ts:3-10` defines only 6 minimal block types (`heading`, `paragraph`, `image`, `button`, `divider`, `callout`) — missing `text` (rich TipTap formatting), `gif` with static poster frame, `columns` (2/3), `spacer`, `promo`, `spotlight`, `wrapped`, and non-deletable `footer`, and is **not wired into either UI or broadcast API route!**
   - `CustomerMailingListManager.tsx` has no preheader input, no Send Test button, no draft autosave, no undo/redo, and no drag-reorderable blocks.

2. **Broken & Unhardened Media Upload Pipeline**
   - `app/api/upload/route.ts:34-58` runs `validateUploadedImage()` (magic bytes + 5MB/2MB caps) but:
     - Never decodes/re-encodes through `sharp` (so malicious EXIF GPS/metadata, malformed trailing payloads, and 20,000×20,000 pixel decompression bombs pass straight through!).
     - Uses `Date.now()-Math.random()` instead of deterministic SHA-256 content-hash filenames (no dedupe, no integrity verification).
     - Does NOT generate a static poster frame for uploaded GIFs (breaks Outlook Desktop, which freezes on frame 1 or fails without a static MSO fallback).
     - Enforces **zero** per-workspace storage quota and tracks no `WorkspaceAsset` DB records.
   - `lib/storage.ts:54` returns relative URL `/api/cdn/uploads/...` — **completely broken in all email clients** and rejected by `lib/email/composer.ts:72` (`!safeSrc.startsWith('https://')`)!
   - `app/api/cdn/[...path]/route.ts:15-28` does not reject `..` path traversal or emit `X-Content-Type-Options: nosniff` / `Content-Security-Policy: default-src 'none'`.
   - `components/ImageUploadField.tsx:292` still advertises `"SVG (Original Quality • S3 Cloud Hosted)"`, uses `accept="image/*"` (`line 336`), allows arbitrary `javascript:`/`data:` URLs in `handleApplyUrl()` (`line 83`), and has no actual drag-and-drop handlers despite saying `"drop image here"` (`line 285`).

3. **Email Delivery, Security & Quota Defects**
   - `lib/email/send.ts:17` falls back to hardcoded personal email `"yemuelinc@gmail.com"`.
   - `lib/email/send.ts:524-527` & `676-680` interpolate `{{first_name}}` into HTML **unescaped**, enabling HTML injection from subscriber names.
   - `lib/email/send.ts:522-554` & `674-707` loop sequentially through all recipients inside a single synchronous HTTP request with zero batching, zero inter-message pacing, zero exponential backoff on transient SMTP `421`/`450`/`451` errors, and no partial-failure retry mechanism (will timeout on Vercel serverless with >40 recipients).
   - `app/api/admin/newsletter/broadcast/route.ts:89-90` reports `gmailDailyLimit: 450` while `lib/email/send.ts:507` enforces `490` — inconsistent quota reporting!
   - `app/api/newsletter/unsubscribe/route.ts` needs RFC 8058 `POST` one-click verification parity with `app/api/mailing-lists/[id]/unsubscribe/route.ts:36-66`.

---

## F.2 Database & Prisma Schema Changes

Add asset tracking, email drafts, and resumable batch delivery jobs to `prisma/schema.prisma`, and extend campaign models to store structured `EmailDocument` JSON:

```prisma
model WorkspaceAsset {
  id           String   @id @default(cuid())
  workspaceId  String
  userId       String
  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  folder       String   // 'email' | 'bio' | 'avatar' | 'banner' | 'logo' | 'qr-export' | 'wrapped-card'
  sha256       String
  key          String   @unique
  publicUrl    String   // Absolute HTTPS URL (never relative, never data:)
  posterKey    String?  // Static PNG/JPEG poster key when mime === 'image/gif'
  posterUrl    String?  // Absolute HTTPS URL of static poster frame
  mimeType     String   // 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif'
  bytes        Int
  width        Int
  height       Int
  altText      String?
  createdAt    DateTime @default(now())

  @@unique([workspaceId, sha256, folder])
  @@index([workspaceId, createdAt])
  @@index([userId])
}

model EmailSendJob {
  id                 String    @id @default(cuid())
  campaignType       String    // 'customer' | 'platform'
  customerCampaignId String?
  platformCampaignId String?
  workspaceId        String
  status             String    @default("queued") // 'queued' | 'processing' | 'completed' | 'partial_failed' | 'failed'
  totalRecipients    Int       @default(0)
  processedCount     Int       @default(0)
  sentCount          Int       @default(0)
  failedCount        Int       @default(0)
  batchSize          Int       @default(25)
  cursorIndex        Int       @default(0)
  lastError          String?
  startedAt          DateTime?
  completedAt        DateTime?
  createdAt          DateTime  @default(now())
  updatedAt          DateTime  @updatedAt

  deliveries         EmailDeliveryAttempt[]

  @@index([status, updatedAt])
  @@index([customerCampaignId])
  @@index([platformCampaignId])
}

model EmailDeliveryAttempt {
  id           String       @id @default(cuid())
  jobId        String
  job          EmailSendJob @relation(fields: [jobId], references: [id], onDelete: Cascade)
  recipientId  String?
  email        String
  firstName    String?
  unsubToken   String
  status       String       @default("pending") // 'pending' | 'sent' | 'failed' | 'retrying'
  attempts     Int          @default(0)
  lastSmtpCode String?
  error        String?
  messageId    String?
  sentAt       DateTime?
  nextRetryAt  DateTime?
  createdAt    DateTime     @default(now())
  updatedAt    DateTime     @updatedAt

  @@unique([jobId, email])
  @@index([jobId, status, nextRetryAt])
}
```

Also add optional columns to existing `CustomerMailCampaign` and `NewsletterCampaign`:
- `preheader String?` (already on `NewsletterCampaign`, add to `CustomerMailCampaign`)
- `documentJson Json?` (structured `EmailDocument` AST for drafts & editing)
- `bodyText String?` (add to `CustomerMailCampaign`)
- `updatedAt DateTime @updatedAt` (add to `CustomerMailCampaign`)
- `snapshotId String? @unique` -> FK to `BroadcastSnapshot` (Workstream G)

### Package Additions (Exact Dependencies)
- `sharp` (`^0.33.5`): server-side EXIF stripping, dimension cap, GIF frame-0 poster extraction, vCard `<=30KB` avatar resize, and shared QR/print composite export.
- `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `@tiptap/extension-link`, `@tiptap/extension-underline` (`^2.10.x`): structured inline rich-text editor inside `text` blocks (zero raw HTML textarea!).
- `@react-email/components` (`^0.0.29`) & `@react-email/render` (`^1.0.3`): pure-JS/React server-side email HTML renderer producing 600px table-layout, Outlook MSO conditional ghost tables, and dark-mode-safe CSS without native binary bundling issues on Vercel serverless (preferred over `mjml` which requires native C++/webpack workarounds in Next.js 14 App Router).
- `sanitize-html` (`^2.13.1`) + `@types/sanitize-html`: defense-in-depth strict allowlist HTML sanitizer on compiled inline rich text.
- `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`: accessible pointer + keyboard drag-and-drop block reordering.

---

## F.3 Shared Types, Services & Validation Schemas

### 1. All 11 `EmailBlock` Types & Zod Schemas (`lib/email/schema.ts`)

```ts
export const SafeEmailHrefSchema = z.string().trim().refine((raw) => {
  if (/^\{\{(site_url|unsubscribe_url)\}\}$/.test(raw)) return true;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'mailto:' || u.protocol === 'tel:';
  } catch {
    return false;
  }
}, 'Only https://, mailto:, or tel: URLs are permitted.');

export const PublicHttpsAssetUrlSchema = z.string().trim().url().refine(
  (u) => u.startsWith('https://') && !u.startsWith('data:'),
  'Images must be hosted on a public HTTPS URL (data: base64 is forbidden).'
);

export const LeafEmailBlockSchema = z.discriminatedUnion('type', [
  z.object({
    id: z.string().min(1),
    type: z.literal('heading'),
    level: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(2),
    text: z.string().trim().min(1).max(200),
    align: z.enum(['left', 'center', 'right']).default('left'),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal('text'),
    html: z.string().max(15_000), // Strict allowlist sanitized TipTap HTML subset
    align: z.enum(['left', 'center', 'right']).default('left'),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal('image'),
    src: PublicHttpsAssetUrlSchema,
    alt: z.string().trim().min(1, 'Alt text is required for accessibility').max(200),
    href: SafeEmailHrefSchema.optional().or(z.literal('')),
    caption: z.string().trim().max(160).optional(),
    widthPct: z.number().int().min(25).max(100).default(100),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal('button'),
    label: z.string().trim().min(1).max(60),
    href: SafeEmailHrefSchema,
    variant: z.enum(['primary', 'secondary', 'outline']).default('primary'),
    align: z.enum(['left', 'center', 'right']).default('left'),
  }),
]);

export const EmailBlockSchema = z.discriminatedUnion('type', [
  ...LeafEmailBlockSchema.options,
  z.object({
    id: z.string().min(1),
    type: z.literal('gif'),
    src: PublicHttpsAssetUrlSchema,
    posterUrl: PublicHttpsAssetUrlSchema, // Generated server-side on GIF upload for Outlook MSO fallback
    alt: z.string().trim().min(1, 'Alt text is required for GIFs').max(200),
    href: SafeEmailHrefSchema.optional().or(z.literal('')),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal('columns'),
    columnCount: z.union([z.literal(2), z.literal(3)]),
    columns: z.array(z.array(LeafEmailBlockSchema).max(4)).min(2).max(3),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal('divider'),
    style: z.enum(['line', 'spacer']).default('line'),
    heightPx: z.number().int().min(8).max(64).default(24),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal('promo'),
    promoId: z.string().min(1), // Bound to real PromoCampaign or PromoCode verified server-side
    headlineOverride: z.string().trim().max(120).optional(),
    ctaLabelOverride: z.string().trim().max(40).optional(),
    // Resolved snapshot populated server-side at send time:
    resolvedSnapshot: z.object({
      code: z.string(),
      headline: z.string(),
      discountSummary: z.string(),
      expiresAt: z.string().nullable(),
      ctaUrl: SafeEmailHrefSchema,
    }).optional(),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal('spotlight'),
    targetPageId: z.string().min(1), // Must pass Workstream H consent + published + non-flagged check
    note: z.string().trim().max(240).optional(),
    // Frozen at send time (Workstream H):
    resolvedSnapshot: z.object({
      pageId: z.string(),
      title: z.string(),
      tagline: z.string(),
      avatarUrl: PublicHttpsAssetUrlSchema.nullable(),
      publicUrl: PublicHttpsAssetUrlSchema,
      consentAuditId: z.string(),
      capturedAt: z.string(),
    }).optional(),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal('wrapped'),
    periodLabel: z.string().trim().min(1).max(40), // e.g. "2026" or "Q4 2026"
    mode: z.enum(['workspace', 'per_recipient']).default('workspace'),
    ctaLabel: z.string().trim().min(1).max(50).default('Open Your Wrapped Story'),
    // Resolved server-side via lib/wrapped/compose.ts + lib/media/qrExportService.ts:
    resolvedSnapshot: z.object({
      totalScans: z.number().int().min(0),
      peakDayLabel: z.string().nullable(),
      topRegionLabel: z.string().nullable(),
      cardImageUrl: PublicHttpsAssetUrlSchema,
      ctaUrl: PublicHttpsAssetUrlSchema,
    }).optional(),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal('footer'),
    locked: z.literal(true), // Non-deletable invariant
    senderName: z.string().trim().min(1).max(100),
    mailingAddress: z.string().trim().min(4).max(200),
    showPoweredBy: z.boolean().default(true), // Forced true unless owner has white_label entitlement
    customNote: z.string().trim().max(200).optional(),
  }),
]);

export const EmailDocumentSchema = z.object({
  version: z.literal(2).default(2),
  subject: z.string().trim().min(1).max(150),
  preheader: z.string().trim().max(180).default(''),
  brandName: z.string().trim().min(1).max(80).default('DynamicQR'),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#2F6B4F'),
  blocks: z.array(EmailBlockSchema).min(2).max(40).refine(
    (blocks) => blocks[blocks.length - 1]?.type === 'footer',
    'EmailDocument must end with the non-deletable footer block.'
  ),
});
```

### 2. Strict HTML Sanitizer & Safe Merge Tags (`lib/email/sanitize.ts`)
- `sanitizeRichTextFragment(rawHtml: string): string`:
  - Uses `sanitize-html` with strict allowlist: `allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'a', 'ul', 'ol', 'li', 'span']`, `allowedAttributes: { a: ['href', 'target', 'rel'] }`, `allowedSchemes: ['https', 'mailto', 'tel']`, stripping all `style`, `class`, `on*`, `<script>`, `<iframe>`, `<svg>`, `<object>`, `javascript:`, `data:`.
  - Forces `target="_blank" rel="noopener noreferrer"` on every `<a>`.
- `interpolateEscapedMergeTags(renderedHtml: string, renderedText: string, vars: { firstName?: string | null; workspaceName?: string; promoCode?: string; listName?: string; siteUrl: string; unsubscribeUrl: string })`:
  - Replaces `{{first_name}}` with `escapeHtml(vars.firstName?.trim() || 'there')` in HTML and raw sanitized string in plain-text (never raw unescaped HTML!).
  - Replaces all canonical Brief merge tags **`{{workspace_name}}`**, **`{{promo_code}}`**, **`{{unsubscribe_url}}`** (plus optional aliases `{{list_name}}`, `{{site_url}}`) safely.
  - Canonical `EmailBlock` (`type: 'wrapped'`) shape shared across Workstreams `F` (`05`) and `J` (`06`): `{ id: string, type: 'wrapped', wrappedId: string, mode: 'workspace' | 'per_recipient', variant: 'teaser' | 'stat-grid' | 'single-metric', metric?: string, periodLabel: string, ctaLabel?: string, resolvedSnapshot?: WrappedBlockSnapshot }`.
  - **Notes (`E` & `H`):** On `DomainRecord` (`E.2`), persist `autoRenewAuthorizationRef` for Paystack reusable card consent. In `canFeatureAccountPublicly()` (`H.3`), explicitly require `page.moderationStatus === 'approved'` (never flagged by Trust & Safety).

### 3. React Email 600px Dark-Mode-Safe Compiler (`lib/email/renderEmailDocument.tsx` + `lib/email/composer.ts`)
- `resolveDynamicEmailBlocks(doc: EmailDocument, ctx: { workspaceId: string; userId: string; actor: EntitlementActor; isPlatformAdmin: boolean })`:
  - Validates entitlements per block type before send:
    - `image` / `gif`: requires `checkEntitlement(actor, 'email_blocks_media')` (Pro+)
    - `promo` / `spotlight`: requires `checkEntitlement(actor, 'email_blocks_promo_spotlight')` (Plus+)
    - `wrapped` with `mode === 'workspace'`: requires `checkEntitlement(actor, 'wrapped_public_and_email')` (Plus+)
    - `wrapped` with `mode === 'per_recipient'`: requires `checkEntitlement(actor, 'email_blocks_per_recipient_wrapped')` (Ultra / Platform Admin)
  - Resolves `promo` block from Prisma `PromoCampaign`/`PromoCode` (rejects invalid/inactive/expired promo).
  - Resolves `spotlight` block strictly via Workstream H `loadEligibleSpotlightSnapshot(targetPageId)` (rejects if consent revoked, unpublished, archived, or moderation-flagged!).
  - Resolves `wrapped` block (`mode: 'workspace'`) via `composeWrappedStory()` (`lib/wrapped/compose.ts`) and renders a crisp 1200×630 PNG card via `lib/media/qrExportService.ts` hosted on public HTTPS CDN; for `mode: 'per_recipient'`, computes per-recipient rollups lazily during batch delivery with a fallback static summary for recipients with 0 scans!
- `compileEmailDocument(resolvedDoc: EmailDocument): Promise<{ subject: string; preheader: string; html: string; text: string; assetUrls: string[]; renderVersion: string }>`:
  - Renders with `@react-email/components` (`Html`, `Head`, `Preview`, `Body`, `Container` max-w `600px`, `Section`, `Row`, `Column`, `Heading`, `Text`, `Img`, `Button`, `Hr`) into inline-styled table-layout HTML.
  - Emits `<meta name="color-scheme" content="light dark" />`, `<meta name="supported-color-schemes" content="light dark" />`, and `@media (prefers-color-scheme: dark)` surface/text rules so Apple Mail, iOS Mail, and Outlook respect dark mode cleanly without unreadable black-on-black text.
  - For `gif` blocks, wraps animated GIF inside `<!--[if !mso]><!--><img src="${gif}" ... /><!--<![endif]--><!--[if mso]><img src="${posterUrl}" ... /><![endif]-->` so Outlook desktop always shows the crisp static poster frame!
  - Collects every external HTTPS image URL into `assetUrls: string[]` for `BroadcastSnapshot` (Workstream G).
  - Deterministically generates matching plain-text body (`text`) including links, promo code, spotlight URL, wrapped metrics, and plain-text unsubscribe URL.
  - `renderVersion = 'react-email-v2.0'`.

### 4. Hardened Signed Media Upload Pipeline & Shared QR/Print Export Service
- **`lib/media/pipeline.ts`:**
  - `processAndUploadImage({ buffer, workspaceId, userId, folder, altText, userTier })`:
    1. Magic-byte sniff via `validateUploadedImage(buffer)` (`lib/upload/magicBytes.ts`) — rejects SVG, HTML, polyglots, >5MB static / >2MB GIF.
    2. Quota check: sums `WorkspaceAsset.bytes` for `workspaceId` against plan storage cap (`free: 50MB`, `pro: 250MB`, `plus: 1GB`, `ultra: 5GB`); throws `413 STORAGE_QUOTA_EXCEEDED` if exceeded.
    3. Decode via `sharp(buffer, { limitInputPixels: 16_777_216, animated: isGif })`:
       - Rejects images exceeding `4096x4096` dimensions.
       - Static images (`PNG`/`JPEG`/`WebP`): `.rotate()` (auto-orient from EXIF), strip all EXIF/XMP/IPTC metadata (default in sharp when omitting `.withMetadata()`), resize inside `1600x1600` (`withoutEnlargement: true`), re-encode cleanly to original safe format (or JPEG/PNG for email compatibility: note Outlook/Gmail support JPEG/PNG/GIF universally; when `folder === 'email'` and input is WebP, transcode to PNG or JPEG q=86 for 100% inbox rendering!).
       - Animated `GIF`: preserve animation (stripped of comment extensions), AND extract frame 0 via `sharp(buffer, { page: 0 }).png({ compressionLevel: 9 }).toBuffer()` as static `posterBuffer`!
    4. Content-hash filename: `sha256 = crypto.createHash('sha256').update(cleanBuffer).digest('hex')`; key = `uploads/${workspaceId}/${folder}/${sha256}.${ext}` (plus `uploads/${workspaceId}/${folder}/${sha256}-poster.png` for GIF).
    5. Upload to Neon Object Storage (`lib/storage.ts`) with `ContentType`, `CacheControl: 'public, max-age=31536000, immutable'`.
    6. Construct **absolute public HTTPS URL** using `getPublicAssetOrigin()` (`process.env.PUBLIC_ASSET_ORIGIN || process.env.NEXT_PUBLIC_APP_URL` — guaranteed `https://...`, never relative `/api/cdn/...` in production!).
    7. Persist `WorkspaceAsset` via `upsert` and return `{ assetId, url, posterUrl, sha256, bytes, width, height, contentType }`.
- **`lib/media/qrExportService.ts` (Shared Service Reused by Workstreams F, M & S):**
  - Unifies `lib/qr/serverRenderer.ts` (`renderServerQrSvg`, `renderServerQrPngBuffer`, `renderServerQrPdfBuffer`) with `sharp` rasterization/print-sheet compositing and content-addressed CDN upload:
    - `exportQrArtifact({ workspaceId, userId, options, format: 'png' | 'svg' | 'pdf', dpi?: 300, persistToCdn?: boolean })`: used by **Workstream M** (Print Template Sheets & 300 DPI downloads) and **Workstream F** (embedding QR cards in emails).
    - `renderAndHostWrappedShareCard({ workspaceId, userId, story, theme })`: composites Wrapped metrics SVG template via `sharp(Buffer.from(svg)).png().toBuffer()` -> uploads via `processAndUploadImage(folder: 'wrapped-card')` -> returns public HTTPS URL reused by **Workstream S** (Wrapped share images) and **Workstream F** (`wrapped` email block)!
- **`app/api/cdn/[...path]/route.ts` Hardening:**
  - Reject any segment containing `..`, `\`, null bytes, or keys not starting with `uploads/`.
  - Emit security headers: `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`, `Cross-Origin-Resource-Policy: cross-origin` (required so email proxies like Gmail's `googleusercontent` image proxy can fetch images cleanly).

### 5. Resumable Gmail SMTP Batch Queue & Backoff (`lib/email/queue.ts`)
- Removes hardcoded `"yemuelinc@gmail.com"` fallback from `lib/email/send.ts:17` — requires explicit `GMAIL_USER` + `GMAIL_APP_PASSWORD` or `SMTP_HOST/USER/PASS` (failing cleanly in production if unconfigured, mocking only when `NODE_ENV !== 'production'`).
- Unifies Gmail daily ceiling constant `GMAIL_DAILY_CEILING = 490` across both `GET /api/admin/newsletter/broadcast` and `lib/email/queue.ts`.
- `enqueueAndProcessBroadcastBatch(jobId: string)`:
  - Creates `EmailSendJob` + bulk-inserts `EmailDeliveryAttempt` rows (`status: 'pending'`).
  - Processes batches of `25` recipients using a pooled Nodemailer transporter (`pool: true, maxConnections: 2, rateDelta: 1000, rateLimit: 1`) to avoid Gmail burst-throttle locks.
  - On transient SMTP codes (`421`, `450`, `451`, `452`, `ETIMEDOUT`): increments `attempts` (max 3), sets `status = 'retrying'`, `nextRetryAt = now + 2^attempts * 30s`.
  - On permanent SMTP errors (`550`, `552`, `553`, `554`): marks `status = 'failed'`, records `lastSmtpCode` and sanitized `error`; if bounce code `550 5.1.1`, flags contact `status = 'bounced'`.
  - If recipients remain after request budget (e.g., 20s), returns `202 Accepted` with `{ jobId, status: 'processing', processedCount, totalRecipients }` and Vercel Cron `/api/cron/email/process-queue` (every 1 minute) finishes remaining batches & retries!
  - Updates final campaign status to `'sent'` (0 failures) or `'partial_failed'` (`sentCount > 0 && failedCount > 0`), exposing a `"Retry Failed Recipients"` button in the Broadcast Details modal.

---

## F.4 API Routes & Server Actions

| Endpoint | Method | Auth / RBAC / Entitlement | Behavior |
|---|---|---|---|
| `POST /api/upload` | `POST` | Auth + Rate limit (30/10m per user) + Workspace storage quota | Accepts `multipart/form-data` (`file`, `folder`, `altText`). Runs `processAndUploadImage()`. Returns absolute HTTPS `url`, GIF `posterUrl`, `width`, `height`, `sha256`, `bytes`. Rejects SVG/polyglots/oversized with `400`/`413`. |
| `POST /api/upload/presign` | `POST` | Auth + Quota check | Optional direct-upload presigned PUT ticket (`60s` expiry, exact `ContentLength` & `ContentType` lock) followed by `POST /api/upload/finalize` running `sharp` inspection & EXIF strip. |
| `POST /api/mailing-lists/[id]/drafts` & `PUT /api/mailing-lists/[id]/drafts/[campaignId]` | `POST`/`PUT` | Auth + `can(actor, 'links:write')` + tenant `list.userId === user.id` | Validates `EmailDocumentSchema` (relaxed draft mode allowing empty subject while typing), autosaves `CustomerMailCampaign(status: 'draft', documentJson)`. |
| `POST /api/mailing-lists/[id]/preview` | `POST` | Auth + tenant ownership | Runs `resolveDynamicEmailBlocks()` + `compileEmailDocument()` and returns `{ html, text, warnings }` for sandboxed `<iframe srcDoc>` preview. |
| `POST /api/mailing-lists/[id]/test-send` | `POST` | Auth + tenant ownership + Rate limit (10/hr) | Compiles `EmailDocument` with sample recipient `{ firstName: 'Alex' }`, sends single `[TEST]` email via Nodemailer to specified verified address. |
| `POST /api/mailing-lists/[id]/broadcast` | `POST` | Auth + tenant ownership + `checkEntitlement` (monthly campaign cap, subscriber cap, block entitlements) + `Idempotency-Key` header | Validates `EmailDocumentSchema`, resolves dynamic blocks (`promo`, `spotlight`, `wrapped`), compiles HTML+Text, **atomically creates `BroadcastSnapshot` (Workstream G)**, creates `EmailSendJob`, processes initial batch, returns `{ campaignId, jobId, snapshotId, status, sentCount, failedCount }`. |
| `POST /api/mailing-lists/[id]/campaigns/[campaignId]/retry-failed` | `POST` | Auth + tenant ownership | Re-queues ONLY `EmailDeliveryAttempt(status: 'failed')` rows from a `partial_failed` campaign using the exact immutable `BroadcastSnapshot` HTML/Text! |
| `POST /api/admin/newsletter/broadcast` & `POST /api/admin/newsletter/test-send` | `POST` | Super-admin RBAC + `Idempotency-Key` | Uses identical `EmailDocumentSchema` -> `resolveDynamicEmailBlocks` (including `wrapped` `per_recipient` mode!) -> immutable `BroadcastSnapshot` -> `EmailSendJob` batch pipeline. |
| `POST /api/newsletter/unsubscribe` & `GET /api/newsletter/unsubscribe` | `GET`/`POST` | Token-based (RFC 8058 One-Click) | Unsubscribes `NewsletterSubscriber` immediately on `POST` (`List-Unsubscribe=One-Click`) and renders confirmation page on `GET`. |
| `POST /api/cron/email/process-queue` | `POST` | Bearer `CRON_SECRET` | Drains `EmailSendJob(status IN ['queued','processing'])` and due `retrying` deliveries within daily 490 Gmail ceiling. |

---

## F.5 UI Components, Responsive Mobile-First Spec & Accessibility

1. **Unified Block Email Composer (`components/email/EmailBlockComposer.tsx`)**
   - Replaces BOTH textarea modals in `CustomerMailingListManager.tsx` and `AdminPlatformMailingList.tsx`!
   - Hosted inside `<Dialog mobileSheet size="full" title="Compose Broadcast">` with sticky top bar (Autosave pill, Undo/Redo buttons, `Edit | Preview` toggle, `Send Test`, `Review & Send`) so mobile (`320px–440px`) gets a full-height sheet and desktop (`1280px`) gets a spacious studio canvas.
   - **Header Fields:** Subject Line (with merge-tag pill inserter `{{first_name}}`, `{{list_name}}`), Preheader Text (with 90-char inbox snippet counter), and Template Presets (migrated from raw HTML strings to structured `EmailDocument` JSON presets!).
   - **Block Canvas (`EmailBlockCanvas.tsx`):**
     - Uses `@dnd-kit/sortable` with explicit drag handle (`aria-roledescription="sortable"`) PLUS keyboard reorder buttons (`Move Up` / `Move Down`, `Alt+ArrowUp` / `Alt+ArrowDown`) and duplicate/delete actions (`min-h-[44px]` on mobile).
     - `text` blocks render a scoped `<TipTapEmailEditor>` toolbar (`Bold`, `Italic`, `Underline`, `Link` popover — NO `window.prompt()`!, `Bullet List`, `Numbered List`, `Merge Tag`).
     - `image` and `gif` blocks integrate hardened `<ImageUploadField>` with **mandatory Alt Text input** (Send button disabled + inline validation badge if any image/GIF lacks alt text).
     - `promo` block renders a searchable `<PromoPicker>` fetching only real active `PromoCampaign`/`PromoCode` records.
     - `spotlight` block renders `<SpotlightProfilePicker>` querying `GET /api/spotlight/eligible` (strictly H-consented published non-flagged pages — shows plan upgrade badge if user lacks `email_blocks_promo_spotlight`).
     - `wrapped` block offers `Workspace Summary` (Plus/Ultra) and `Personalized Per-Recipient` (Ultra/Platform Admin) toggle with live preview card.
     - `footer` block sits locked at the bottom (`draggable={false}`, delete button hidden, lock icon + `"Required for email compliance"` caption) allowing editable sender name & physical mailing address while enforcing RFC 8058 unsubscribe and plan-gated `"Powered by DynamicQR"`.
   - **Block Palette (`EmailBlockPalette.tsx`):**
     - Desktop: left sidebar (`240px`) categorized into `Content` (Heading, Text, Image, GIF, Button, Columns, Divider/Spacer) and `Dynamic` (Promo, Spotlight, Wrapped).
     - Mobile (`<1024px`): `+ Add Block` floating/inline button opening a bottom sheet (`<Dialog mobileSheet size="sm">`) grid of 10 insertable block cards (`min-h-[44px]`).
   - **Live Sandboxed Preview (`EmailLivePreview.tsx`):**
     - Renders compiled HTML from `POST .../preview` strictly inside `<iframe sandbox="" referrerPolicy="no-referrer" srcDoc={compiledHtml} />` (ZERO `dangerouslySetInnerHTML`!) with Desktop (`600px`) / Mobile (`375px`) width toggle and HTML / Plain-text toggle.
   - **Hardened `<ImageUploadField>` (`components/ImageUploadField.tsx`):**
     - Fix line 292 copy: `"PNG, JPG, WebP, or GIF (Max 5MB · GIF 2MB)"` (remove `"SVG"` and `"S3"`).
     - Fix line 336: `accept="image/png,image/jpeg,image/webp,image/gif"`.
     - Wire real `onDragOver`, `onDragLeave`, `onDrop` handlers.
     - Validate pasted URLs in `handleApplyUrl()` strictly to `https://` (reject `javascript:`, `data:`, `http://`).
     - Return both `url` and `posterUrl` (optional `onUploadComplete` callback) for GIF blocks.

---

## F.6 Verification & Test Plan

1. **Unit Tests (`tests/email-composer-v2.test.ts` + extend `tests/email-upload.test.ts`)**
   - Schema tests for all 11 block types: verifies missing `footer` is rejected, missing `alt` text on `image`/`gif` is rejected, `data:image/png;base64,...` is rejected, `javascript:` / `http:` links are rejected.
   - Compiler tests: verifies `compileEmailDocument()` produces valid 600px table HTML + plain text, MSO `<!--[if mso]>` poster fallback for GIFs, dark-mode `<meta name="color-scheme">`, escaped `{{first_name}}` (`<img src=x onerror=alert(1)>` -> `&lt;img...`), and zero `<script>` tags.
   - Media pipeline tests: real `sharp` test verifying EXIF GPS tag stripped from sample JPEG buffer, 5000×5000 image rejected, animated 2-frame GIF generates valid PNG poster buffer, deterministic SHA-256 key generation.
   - Shared `qrExportService` test: verifies 300 DPI PNG, SVG, PDF, and Wrapped share card PNG generation.

2. **Integration & Queue Tests (`tests/email-broadcast-queue.test.ts`)**
   - `POST /api/upload`: unauthenticated -> `401`; SVG disguised as `.png` -> `400`; workspace exceeding storage cap -> `413`; valid JPEG -> `200` with absolute `https://` URL and `WorkspaceAsset` row.
   - `POST /api/mailing-lists/[id]/broadcast`: missing entitlement for `spotlight` block on Free/Pro -> `403`; unconsented `targetPageId` in `spotlight` -> `422`; simulated SMTP `421` transient failure -> retries with backoff; simulated `550` permanent failure -> marks campaign `partial_failed` and `"Retry Failed"` only dispatches failed subset.
   - Duplicate `Idempotency-Key` returns cached broadcast response without double-sending.

3. **Playwright E2E (`e2e/email-composer.spec.ts`)**
   - Compose email with Heading, TipTap Text (bold + link), Image (verifying send blocked until alt text entered), 2-Column block, Button, and verify Footer cannot be deleted.
   - Drag-reorder blocks via keyboard (`Alt+ArrowUp`/`Alt+ArrowDown`) and verify preview iframe updates.
   - Verify mobile (`375px`) and desktop (`1280px`) layouts have zero horizontal overflow and zero `window.prompt` calls.

---

## F.7 Commit Strategy (Workstream F)

1. `feat(media): add WorkspaceAsset schema, sharp EXIF-strip/dimension/GIF-poster pipeline, absolute HTTPS CDN URLs, and shared qrExportService`
2. `fix(media): harden /api/cdn path traversal + nosniff headers and fix ImageUploadField drag-drop, SVG/S3 copy, and URL validation`
3. `feat(email): add 11-block EmailDocument Zod schemas, sanitize-html purifier, escaped merge tags, and React Email 600px dark-mode compiler`
4. `feat(email): add EmailSendJob + EmailDeliveryAttempt resumable SMTP queue, backoff, partial-failure retry, and unify 490/day quota`
5. `feat(email): build unified EmailBlockComposer (TipTap + dnd-kit + all 11 blocks + sandboxed preview + drafts + undo/redo + Test Send)`
6. `refactor(email): replace raw HTML textarea composers in CustomerMailingListManager and AdminPlatformMailingList with EmailBlockComposer`
7. `test(email): add 11-block compiler, sharp media pipeline, SMTP retry queue, and Playwright composer tests`

---

# WORKSTREAM G — Broadcast Details Immutable Snapshot & Sandboxed Preview

## G.1 Current State & Audited Gaps

1. **No Persisted Snapshot Table**
   - `prisma/schema.prisma:275-293` (`NewsletterCampaign`) and `381-396` (`CustomerMailCampaign`) only store mutable `bodyHtml` strings with no `BroadcastSnapshot` table, no `documentJson`, no `plainText`, no `assetUrls`, no `renderVersion`, and no `sha256` integrity digest.
   - `lib/broadcasts/snapshot.ts:1-46` is currently an **in-memory-only** pure helper (`createBroadcastSnapshot`, `SANDBOXED_PREVIEW_IFRAME_ATTRS`) that is **never called** by `lib/email/send.ts`, `app/api/mailing-lists/[id]/broadcast/route.ts`, `app/api/admin/newsletter/broadcast/route.ts`, or `app/admin/actions.ts`!

2. **XSS-Vulnerable & Unmigrated Broadcast Details Modals**
   - `components/CustomerMailingListManager.tsx:1327-1403` renders a hand-rolled `fixed inset-0` overlay (not `<Dialog mobileSheet>`) and renders `inspectingCampaign.bodyHtml` via **`dangerouslySetInnerHTML`** (`line 1388`)!
   - `components/AdminPlatformMailingList.tsx:1077-1156` renders a hand-rolled `fixed inset-0` overlay that shows ONLY subject/status/recipient log — **zero email preview tab at all**!
   - Neither modal supports Desktop/Mobile width toggling, HTML/Plain-text toggling, `"View as recipient"` merge-tag preview, SHA-256 verification badge, or a clean `"Snapshot not stored"` state for legacy broadcasts.

---

## G.2 Database & Prisma Schema Changes

Add an append-only `BroadcastSnapshot` table to `prisma/schema.prisma`:

```prisma
model BroadcastSnapshot {
  id                 String                @id @default(cuid())
  campaignType       String                // 'customer' | 'platform'
  workspaceId        String?               // Null for platform broadcasts; owner userId/workspaceId for customer broadcasts
  customerCampaignId String?               @unique
  customerCampaign   CustomerMailCampaign? @relation(fields: [customerCampaignId], references: [id], onDelete: Cascade)
  platformCampaignId String?               @unique
  platformCampaign   NewsletterCampaign?   @relation(fields: [platformCampaignId], references: [id], onDelete: Cascade)

  subject            String
  preheader          String?
  documentJson       Json                  // Frozen resolved EmailDocument (including promo, spotlight, wrapped snapshots)
  renderedHtml       String                // Complete 600px HTML sent at dispatch time (with merge-tag placeholders)
  plainText          String                // Complete plain-text MIME part sent at dispatch time
  assetUrls          String[]              // All external HTTPS media URLs referenced at send time
  renderVersion      String                // e.g. 'react-email-v2.0'
  sha256             String                // Lowercase 64-char hex SHA-256 of canonical(subject + preheader + renderedHtml + plainText)
  recipientCount     Int                   @default(0)
  sentAt             DateTime              @default(now())
  createdAt          DateTime              @default(now())

  @@index([workspaceId, sentAt])
  @@index([campaignType, sentAt])
}
```

### Immutability Enforcement & Migration
1. **Migration SQL (`20261222_broadcast_snapshot_immutable`):**
   - Creates `"BroadcastSnapshot"` table + indexes.
   - Adds a PostgreSQL `BEFORE UPDATE` trigger (`prevent_broadcast_snapshot_update()`) raising `EXCEPTION 'BroadcastSnapshot rows are immutable once persisted'` so even raw SQL or accidental Prisma `.update()` calls cannot tamper with historical audit records! (Deletion cascades only if the parent campaign is explicitly deleted by owner/admin.)
2. **Legacy Broadcasts:** Existing `CustomerMailCampaign` and `NewsletterCampaign` rows have `snapshot: null` — explicitly handled as legacy records without fabricating fake snapshots.

---

## G.3 Shared Types, Services & Validation Schemas

1. **`lib/broadcasts/snapshot.ts` (Extend existing module)**
   - Keep `SANDBOXED_PREVIEW_IFRAME_ATTRS` (`sandbox: ''`, `referrerPolicy: 'no-referrer'`).
   - Update `computeSnapshotSha256({ subject, preheader, renderedHtml, plainText }): string` using deterministic newline-delimited canonical encoding.
   - Add `persistBroadcastSnapshot(tx: Prisma.TransactionClient, params: { campaignType, workspaceId, campaignId, document, compiled, recipientCount, sentAt })`:
     - Calls `createBroadcastSnapshot(...)` and inserts into `tx.broadcastSnapshot.create(...)`.
   - Add `renderRecipientPreviewCopy(snapshot: { renderedHtml: string; plainText: string; subject: string }, recipient: { email: string; firstName?: string | null }, context: { listName: string; siteUrl: string }): { subject: string; html: string; text: string }`:
     - Pure function interpolating escaped merge tags (`{{first_name}}`, `{{list_name}}`, `{{site_url}}`, `{{unsubscribe_url}}` -> `#unsubscribe-preview`) on an in-memory copy for the `"View as recipient"` preview mode without ever mutating the stored snapshot.
   - Add `verifySnapshotIntegrity(snapshot): boolean`: recomputes SHA-256 and compares timing-safely with `snapshot.sha256`.

---

## G.4 API Routes & Server Actions

| Endpoint | Method | Auth / RBAC | Response Shape |
|---|---|---|---|
| `GET /api/mailing-lists/[id]/campaigns/[campaignId]/snapshot` | `GET` | Auth + `can(actor, 'links:read')` + strict `campaign.userId === user.id && campaign.listId === id` | Returns `{ campaign, snapshot: BroadcastSnapshotDTO \| null, integrityVerified: boolean, isLegacy: boolean, deliveries: EmailDeliveryAttemptDTO[] }`. Returns `404` for other tenants. |
| `GET /api/admin/newsletter/campaigns/[campaignId]/snapshot` | `GET` | Super-admin RBAC | Same DTO shape for `NewsletterCampaign` + `BroadcastSnapshot`. |
| *(No `PATCH`/`PUT` route)* | — | — | Intentionally absent; snapshots are strictly read-only after creation at send time. |

---

## G.5 UI Components, Responsive Mobile-First Spec & Accessibility

### Shared `<BroadcastDetailsModal>` (`components/email/BroadcastDetailsModal.tsx`)
Replaces BOTH hand-rolled details modals in `CustomerMailingListManager.tsx:1327-1403` and `AdminPlatformMailingList.tsx:1077-1156`:
- **Container:** Uses `<Dialog open={open} onClose={onClose} mobileSheet size="xl" title={campaign.subject} description={sentMetadata}>` from `components/ui/dialog.tsx` (portal-mounted over viewport with `bg-overlay/[0.72]`, focus trap, ESC close, 44px close button, bottom sheet on `<768px`).
- **Two Accessible Tabs (`role="tablist"`):**
  1. **`Overview & Delivery` Tab:**
     - Summary metric cards (Status badge, Delivered / Failed / Total counts, Provider, Render Version, Immutable SHA-256 fingerprint truncated with copy-full-hash button + verified green check).
     - If `campaign.status === 'partial_failed'`, shows `"Retry {failedCount} Failed Recipients"` CTA.
     - Searchable, scrollable Recipient Delivery Audit table (Email, Status pill, SMTP code/error tooltip, Timestamp).
  2. **`Preview` Tab:**
     - **Toolbar (`flex-wrap gap-2`):**
       - **Viewport Toggle:** `Desktop (600px)` | `Mobile (375px)` (`min-h-[44px]` segmented buttons, `aria-pressed`).
       - **Format Toggle:** `HTML` | `Plain Text` (`min-h-[44px]`).
       - **`"View as recipient"` Selector (optional combobox):** Lists `"Default preview (Alex)"` + recipients from the campaign's delivery log; selecting a recipient updates the sandboxed preview with their escaped merge tags (`firstName`, `email`).
     - **Sandboxed HTML Frame:**
       ```tsx
       <iframe
         sandbox=""
         referrerPolicy="no-referrer"
         title={`Sandboxed email preview: ${snapshot.subject}`}
         srcDoc={previewHtml}
         className={cn(
           'mx-auto bg-white border border-border rounded-xl shadow-elevation-1 transition-[width] duration-200',
           previewDevice === 'mobile' ? 'w-[375px] max-w-full h-[560px]' : 'w-full max-w-[640px] h-[600px]'
         )}
       />
       ```
       - **Zero scripts, zero same-origin access, zero forms, zero popups, zero `dangerouslySetInnerHTML`!**
     - **Plain Text View:** Monospace `<pre className="whitespace-pre-wrap break-words rounded-xl bg-surface-2 border border-border p-4 text-xs text-foreground font-mono max-h-[560px] overflow-y-auto">`.
     - **Legacy Broadcast Empty State (`snapshot === null`):**
       - Displays an explicit semantic callout card: `"Immutable snapshot not stored"` with subcopy `"This broadcast was dispatched before immutable email snapshots were enabled. Delivery logs remain available in the Overview tab."` (If legacy `bodyHtml` exists, offers an optional `"View legacy raw HTML (sandboxed)"` disclosure rendering inside `<iframe sandbox="" srcDoc={legacyHtml} />` — never `dangerouslySetInnerHTML`!).
- **Responsive Viewports:** At `320px`/`375px`/`440px`, renders as a `90dvh` bottom sheet; iframe constrains to `max-w-full` so zero horizontal scroll occurs; controls wrap cleanly with `44px` tap targets.

---

## G.6 Verification & Test Plan

1. **Unit Tests (`tests/broadcast-consent.test.ts` — extend existing)**
   - `computeSnapshotSha256()` determinism & `verifySnapshotIntegrity()` detects 1-byte tampering.
   - `renderRecipientPreviewCopy()` escapes HTML in recipient `firstName` (`<b>Bob</b>` -> `&lt;b&gt;Bob&lt;/b&gt;`) and does not mutate input snapshot object.
   - Static audit test: asserts zero `dangerouslySetInnerHTML` occurrences remain in `CustomerMailingListManager.tsx`, `AdminPlatformMailingList.tsx`, and `BroadcastDetailsModal.tsx`.

2. **Integration & DB Immutability Tests (`tests/broadcast-snapshot-api.test.ts`)**
   - Sending a customer or platform broadcast persists a `BroadcastSnapshot` row with matching `sha256`, `documentJson`, `renderedHtml`, `plainText`, `assetUrls`, and `renderVersion`.
   - Attempting `prisma.broadcastSnapshot.update(...)` throws PostgreSQL immutability trigger error.
   - Tenant B requesting `GET /api/mailing-lists/[listA]/campaigns/[campA]/snapshot` returns `404`.
   - Legacy campaign (no snapshot row) returns `{ snapshot: null, isLegacy: true }`.

3. **Playwright E2E & XSS Proof (`e2e/broadcast-preview.spec.ts`)**
   - Open Broadcast Details modal -> switch to `Preview` tab -> assert `<iframe sandbox="">` attribute is exact empty string `""` and `referrerpolicy="no-referrer"`.
   - Inject synthetic `<script>window.__xss=1</script>` test into legacy fallback -> confirm `window.__xss` remains `undefined` and iframe cannot access parent DOM.
   - Toggle `Desktop (600px)` / `Mobile (375px)`, toggle `HTML` / `Plain Text`, select recipient in `"View as recipient"`, verify legacy `"not stored"` state renders cleanly at `375px` and `1280px`.

---

## G.7 Commit Strategy (Workstream G)

1. `feat(broadcasts): add immutable BroadcastSnapshot Prisma model with Postgres BEFORE UPDATE immutability trigger`
2. `feat(broadcasts): persist BroadcastSnapshot at send time for customer and platform broadcasts with SHA-256 verification`
3. `feat(broadcasts): add tenant-scoped customer and admin snapshot GET endpoints`
4. `feat(broadcasts): build shared BroadcastDetailsModal on Dialog mobileSheet with sandboxed iframe Preview tab, device/format/recipient toggles, and legacy state`
5. `refactor(broadcasts): replace legacy modals and remove all dangerouslySetInnerHTML sinks in CustomerMailingListManager and AdminPlatformMailingList`
6. `test(broadcasts): add snapshot immutability, IDOR, XSS-sandbox, and Playwright viewport tests`

---

# WORKSTREAM H — Publicity Consent Ledger & Spotlight Governance

## H.1 Current State & Audited Gaps

1. **Pure Helper Only — Zero Database Persistence or UI Wiring**
   - `lib/consent/publicity.ts:1-55` defines `PublicityConsentRecord`, `createDefaultConsent()`, `grantPublicityConsent()`, `withdrawPublicityConsent()`, and `canFeatureAccountPublicly()`, but it is **completely disconnected from Prisma, APIs, and every UI component**!
   - `prisma/schema.prisma` has **zero** `PublicityConsent` columns or tables on `User`, `Page`, `LandingPage`, `MicroSaasItem`, or `DomainOrder`.
   - No opt-in toggle exists in Page/Storefront/vCard create/edit flows (`components/MicroSaasHub.tsx`, `components/LandingPageEditor.tsx`, `components/builder/BuilderShell.tsx`, L4 Bio Hub editor) or Settings (`app/settings/page.tsx`, `components/AccountSettingsModal.tsx`).
   - There is no Spotlight picker eligibility endpoint (`GET /api/spotlight/eligible`) or public showcase filter enforcing `published && !archived && !flagged && consented`.

---

## H.2 Database & Prisma Schema Changes

Add a persisted `PublicityConsent` ledger + immutable `PublicityConsentEvent` audit table to `prisma/schema.prisma`, plus denormalized fast-filter booleans on `MicroSaasItem` and `LandingPage` (matching `Page` from Workstream L):

```prisma
model PublicityConsent {
  id                   String         @id @default(cuid())
  workspaceId          String
  userId               String
  user                 User           @relation(fields: [userId], references: [id], onDelete: Cascade)

  // Polymorphic target (exactly one set, OR all null for workspace-level default)
  pageId               String?        @unique
  page                 Page?          @relation(fields: [pageId], references: [id], onDelete: Cascade)
  microSaasItemId      String?        @unique
  microSaasItem        MicroSaasItem? @relation(fields: [microSaasItemId], references: [id], onDelete: Cascade)
  landingPageId        String?        @unique
  landingPage          LandingPage?   @relation(fields: [landingPageId], references: [id], onDelete: Cascade)

  // Strict default-false opt-in flags
  listedInDirectory    Boolean        @default(false)
  featuredInBroadcasts Boolean        @default(false)

  consentedAt          DateTime?
  consentedBy          String?        // Actor User.id who opted in
  revokedAt            DateTime?
  revokedBy            String?        // Actor User.id who revoked
  consentVersion       String         @default("2026-12-v1")
  source               String         @default("settings") // 'create_flow' | 'edit_flow' | 'bio_editor' | 'settings'

  events               PublicityConsentEvent[]

  createdAt            DateTime       @default(now())
  updatedAt            DateTime       @updatedAt

  @@index([workspaceId, listedInDirectory])
  @@index([workspaceId, featuredInBroadcasts])
  @@index([listedInDirectory, revokedAt])
  @@index([featuredInBroadcasts, revokedAt])
}

model PublicityConsentEvent {
  id                   String           @id @default(cuid())
  consentId            String
  consent              PublicityConsent @relation(fields: [consentId], references: [id], onDelete: Cascade)
  actorId              String
  action               String           // 'granted' | 'updated' | 'revoked'
  listedInDirectory    Boolean
  featuredInBroadcasts Boolean
  consentVersion       String
  source               String
  ipHash               String?
  createdAt            DateTime         @default(now())

  @@index([consentId, createdAt])
}
```

Add fast-query moderation & consent fields on existing `MicroSaasItem` and `LandingPage` (in addition to `Page` in L.2):
- `MicroSaasItem`: `moderationStatus String @default("approved")`, `isArchived Boolean @default(false)`, `listedInDirectory Boolean @default(false)`, `featuredInBroadcasts Boolean @default(false)`, `publicityConsent PublicityConsent?`
- `LandingPage`: `moderationStatus String @default("approved")`, `listedInDirectory Boolean @default(false)`, `featuredInBroadcasts Boolean @default(false)`, `publicityConsent PublicityConsent?`

### Zero-Downtime Migration & Backfill Plan
1. **Expand:** Add `PublicityConsent`, `PublicityConsentEvent`, and new columns with `@default(false)` / `@default("approved")`. Zero rows are ever auto-opted-in (strict GDPR/consent-first opt-out default).
2. **No backfill opting anyone in:** Existing pages start at `listedInDirectory = false, featuredInBroadcasts = false` until the owner explicitly toggles them ON.

---

## H.3 Shared Types, Services & Validation Schemas

1. **`lib/consent/publicity.ts` (Extend existing module)**
   - Keep backwards-compatible exports (`PublicityScope`, `PublicityConsentRecord`, `createDefaultConsent`, `grantPublicityConsent`, `withdrawPublicityConsent`, `canFeatureAccountPublicly`).
   - Add Zod schemas:
     ```ts
     export const PublicityConsentUpdateSchema = z.object({
       targetType: z.enum(['page', 'micro_saas', 'landing_page', 'workspace_default']),
       targetId: z.string().min(1).optional(),
       listedInDirectory: z.boolean(),
       featuredInBroadcasts: z.boolean(),
       source: z.enum(['create_flow', 'edit_flow', 'bio_editor', 'settings']),
       consentVersion: z.string().default('2026-12-v1'),
     });
     ```
   - Add `isEligibleForPublicShowcase(item)` & `isEligibleForBroadcastSpotlight(item)`:
     - Pure predicate: `published === true && !isArchived && moderationStatus === 'approved' && !ownerDeactivated && (listedInDirectory === true /* or featuredInBroadcasts === true */) && consentRevokedAt === null`.
   - Add `buildPublicShowcaseWhere(mode: 'directory' | 'spotlight')` returning the exact Prisma `where` filter used everywhere (eliminating filter drift between Showcase, Bio Featured Items, and Spotlight Picker!).

2. **`lib/consent/service.ts` (Transactional Consent & Instant Revocation Service)**
   - `updatePublicityConsent({ actor, input, ipHash })`:
     1. Verifies ownership & RBAC (`can(actor, 'pages:write', { workspaceId })`).
     2. Inside `prisma.$transaction`:
        - Computes `isGranting = input.listedInDirectory || input.featuredInBroadcasts`, `isRevoking = !input.listedInDirectory && !input.featuredInBroadcasts`.
        - Upserts `PublicityConsent` with `consentedAt` (set on grant), `consentedBy`, `revokedAt` (set to `new Date()` when revoking, `null` when granting), `revokedBy`.
        - Syncs denormalized `listedInDirectory` & `featuredInBroadcasts` on the target `Page` / `MicroSaasItem` / `LandingPage`.
        - Appends immutable `PublicityConsentEvent` audit row.
     3. **Instant Removal on Revoke:** Calls `revalidateTag('public-showcase')`, `revalidateTag('spotlight-eligible')`, `revalidatePath('/showcase')`, and `revalidatePath('/')` immediately after commit so revoked profiles disappear on the very next request with zero stale cache window!
   - `loadEligibleSpotlightSnapshot(targetPageId: string)`:
     - Queries target with `buildPublicShowcaseWhere('spotlight')`.
     - If not found (unpublished, archived, flagged, deactivated, or consent revoked), throws `422 SPOTLIGHT_TARGET_INELIGIBLE`.
     - Returns immutable snapshot `{ pageId, title, tagline, avatarUrl, publicUrl, consentAuditId, capturedAt }` embedded into Workstream F's `spotlight` block and frozen in Workstream G's `BroadcastSnapshot`.

---

## H.4 API Routes & Server Actions

| Endpoint | Method | Auth / RBAC | Behavior |
|---|---|---|---|
| `GET /api/consent/publicity` | `GET` | Auth + `can(actor, 'pages:write')` | Returns all `PublicityConsent` records for the current user's workspace (workspace default + per-page/storefront/vCard entries + audit event history). |
| `PUT /api/consent/publicity` | `PUT` | Auth + `can(actor, 'pages:write')` + strict target ownership | Validates `PublicityConsentUpdateSchema`, runs `updatePublicityConsent()`, triggers instant cache revalidation on revoke. |
| `POST /api/consent/publicity/revoke-all` | `POST` | Auth + `can(actor, 'pages:write')` | One-click emergency revoke across every page/storefront/vCard in the user's workspace; logs `revoked` events and immediately purges showcase caches. |
| `GET /api/spotlight/eligible` | `GET` | Auth + `checkEntitlement('email_blocks_promo_spotlight')` (or Super Admin) | Paginated searchable picker for Workstream F's `spotlight` block. Strictly filtered via `buildPublicShowcaseWhere('spotlight')` (`published`, `!isArchived`, `moderationStatus === 'approved'`, `!owner.isDeactivated`, `featuredInBroadcasts === true`, `revokedAt === null`). |
| `GET /api/showcase` | `GET` | Public (cached with tag `'public-showcase'`, `revalidate: 60` + instant on-demand `revalidateTag`) | Public directory feed strictly filtered via `buildPublicShowcaseWhere('directory')`. Never leaks private emails or unconsented pages. |

---

## H.5 UI Components, Responsive Mobile-First Spec & Accessibility

1. **Reusable `<PublicityConsentCard>` (`components/consent/PublicityConsentCard.tsx`)**
   - Clean, non-dark-pattern opt-in component using semantic tokens (`bg-surface-2`, `border-border`, `text-foreground`, `text-muted-foreground`):
     - Two independent `role="switch"` controls (`min-h-[44px]` rows, **always default `false`** on create):
       1. **`List in DynamicQR Public Showcase`** — *"Allow visitors to discover this published page in our public showcase directory."*
       2. **`Allow Feature in DynamicQR Spotlight Broadcasts`** — *"Allow DynamicQR to feature this page's title, avatar, and link in community newsletter spotlights."*
     - Plain-language notice: *"Off by default. You can revoke consent anytime — revoking immediately removes your page from the showcase and prevents future newsletter spotlights."*
     - Displays `"Opted in on {date}"` or `"Not listed (Private)"` status pill, plus instant optimistic save + toast.

2. **Exact Integration Points Wired Across Create, Edit & Settings Flows**
   - **Bio Hub Split-View Editor (L4):** `components/domains/BioHubSplitEditor.tsx` -> collapsible card #7 `"Visibility & Directory Publicity"`.
   - **Micro-SaaS Storefronts & vCards:** `components/MicroSaasHub.tsx` -> create & edit drawers for `vcard`, `menu` (storefront), and `form` items.
   - **Landing Page & Visual Builder:** `components/LandingPageEditor.tsx` and `components/builder/BuilderShell.tsx` -> Publish Settings popover/drawer.
   - **Workspace Settings (`app/settings/page.tsx`):** Add `"Publicity & Showcase"` section in `NAV_GROUPS` under `Workspace` listing every published page/storefront/vCard with individual switches, consent timestamps, audit log drawer, and a destructive `"Revoke All Publicity Permissions"` button (using `<ConfirmModal>`).
   - **Account Settings Modal (`components/AccountSettingsModal.tsx`):** Inside the existing `Privacy` tab, render a summary card with quick link to Manage Publicity Permissions and one-click Revoke All.

3. **Spotlight Picker Modal (`components/email/SpotlightProfilePicker.tsx`)**
   - Used by Workstream F's `spotlight` block inside `<Dialog mobileSheet size="md" title="Select Consented Profile">`.
   - Shows avatar, title, kind badge (`Bio Hub` / `Storefront` / `vCard`), public URL, and `"Consent verified {date}"` badge.
   - Explains clearly when list is empty: `"Only published, moderated pages whose owners have explicitly opted into broadcast spotlights appear here."`

4. **Accessibility & Mobile**
   - Switches use `role="switch"`, `aria-checked`, `aria-describedby` linking to the consent explanation text.
   - Verified at `320px`, `375px`, `440px`, and `1280px` with zero text truncation on consent disclaimers and `>=44px` tap targets.

---

## H.6 Verification & Test Plan

1. **Unit Tests (`tests/broadcast-consent.test.ts` — extend existing)**
   - Default state on newly created Page/Storefront/vCard is strictly `listedInDirectory: false, featuredInBroadcasts: false`.
   - `isEligibleForPublicShowcase()` and `isEligibleForBroadcastSpotlight()` reject every failure permutation: `draft`, `paused`, `isArchived: true`, `moderationStatus: 'flagged'`, `moderationStatus: 'suspended'`, `owner.isDeactivated: true`, `revokedAt !== null`, `listedInDirectory: false`.

2. **Integration & Instant-Revocation Tests (`tests/publicity-consent-api.test.ts`)**
   - Grant consent on published Page A -> `GET /api/showcase` and `GET /api/spotlight/eligible` BOTH include Page A.
   - Revoke consent via `PUT /api/consent/publicity` -> immediate subsequent `GET /api/showcase` and `GET /api/spotlight/eligible` exclude Page A (`0ms` delay), AND `PublicityConsentEvent(action: 'revoked')` row exists.
   - Flag Page A (`moderationStatus = 'flagged'`) even while `featuredInBroadcasts = true` -> immediately excluded from BOTH endpoints.
   - Send broadcast featuring Page A -> snapshot captures `{ title, tagline, avatarUrl, publicUrl, consentAuditId }` -> revoke Page A consent -> historical `BroadcastSnapshot` still renders its frozen snapshot, while a **new** broadcast attempting to reference Page A returns `422 SPOTLIGHT_TARGET_INELIGIBLE`!
   - IDOR test: User B calling `PUT /api/consent/publicity` for User A's `pageId` returns `403`/`404`.

3. **Playwright E2E (`e2e/publicity-consent.spec.ts`)**
   - Create a new vCard & Bio Hub -> verify both publicity switches start unchecked (`aria-checked="false"`).
   - Toggle ON in Bio Hub editor -> verify Settings > Publicity & Showcase reflects `"Opted in"`.
   - Click `"Revoke All"` in Settings -> verify Spotlight Picker no longer lists the page.

---

## H.7 Commit Strategy (Workstream H)

1. `feat(consent): add PublicityConsent and PublicityConsentEvent Prisma models and denormalized moderation/consent flags`
2. `feat(consent): implement transactional updatePublicityConsent, instant cache revocation, buildPublicShowcaseWhere, and spotlight snapshot loader`
3. `feat(consent): add /api/consent/publicity, revoke-all, /api/spotlight/eligible, and /api/showcase API routes`
4. `feat(consent): build PublicityConsentCard and wire into BioHubSplitEditor, MicroSaasHub, LandingPageEditor, BuilderShell, Settings, and AccountSettingsModal`
5. `test(consent): add eligibility matrix, instant-revocation, send-time snapshot preservation, IDOR, and Playwright E2E tests`

---

# Master Execution Order & Release Gates (E -> H -> L -> F -> G)

To guarantee zero broken foreign keys and clean incremental deploys on Neon Postgres + Vercel:

1. **Phase 1 — Workstream E (Security & Domain Foundation):** Ship `DomainRecord` + `ProvisionStep` + auth/IDOR fixes first so `DomainStatus` and real domain verification exist before Bio Hub consumes them.
2. **Phase 2 — Workstream H (Consent Ledger):** Ship `PublicityConsent` + `buildPublicShowcaseWhere` next so both Workstream L (Bio Featured Items & L4 toggle) and Workstream F (`spotlight` block) bind to the real persisted ledger on day one.
3. **Phase 3 — Workstream L (Bio Hub, vCard, Leads, Split-View):** Ship unified `Page` + `Lead` + public `/bio/[domain]` redesign + hardened vCard 3.0/4.0 + L4 Admin Split-View.
4. **Phase 4 — Workstream F (Media Pipeline & 11-Block Email Composer):** Ship `WorkspaceAsset` + `sharp` pipeline + `qrExportService` + `EmailBlockComposer` + resumable SMTP queue.
5. **Phase 5 — Workstream G (Immutable Broadcast Snapshots & Sandboxed Preview):** Ship `BroadcastSnapshot` + DB immutability trigger + shared `<BroadcastDetailsModal>` replacing all `dangerouslySetInnerHTML` surfaces.

### Mandatory Pre-Merge CI Gate for Every Commit
- `npx prisma validate` && `npx prisma generate`
- `npm run lint` && `npx tsc --noEmit`
- `npm test` (all `tests/*.test.ts` pass via `tsx --test`)
- `npx playwright test` across `320px`, `375px`, `440px`, and `1280px` viewports with zero horizontal scroll (`scrollWidth <= innerWidth`), zero console errors, and zero competitor/vendor string leaks.


---

## Deep Brief Line-by-Line Spec Lock (Pass 2 — `E, L, F, G, H`)

> Locked against `brief_extracted.txt` lines `220–318` & `473–551`. These exact specs supersede any looser wording earlier in this file.

- **E (Domains & Business Email, `L220–261`):**
  - `DomainRecord` money fields: add `fxSource String?` and `fxRoundingRule String?`; expose `{ chargedMinor, currency, upstreamUsdCents, fxRateSnapshot, fxSource, fxRoundingRule }` in `GET /api/domains` DTO. Standardize column name **`paystackAuthCode`** (aliasing `autoRenewAuthorizationRef`).
  - DNS Zod validation: FQDN names, record allowlist (`A, AAAA, CNAME, MX, TXT`), IPv4/IPv6 syntax, MX priority `0–65535`, TXT `<=255` chars/chunk, TTL `60–86400s`.
  - Failure & diagnostics: typed `DnsDiagnosticCode = 'nxdomain' | 'wrong_target' | 'caa_blocked' | 'proxy_detected' | 'timeout'` + copyable expected record table; step retry requires `retryCount < 5` + idempotency key; terminal `register` failure triggers Paystack Refund API (`failed -> refund_pending -> refunded`); daily reconciliation cron scans **`active`** domains too (detecting drift & `transferred_out`); `Idempotency-Key` on checkout init + `AbortSignal.timeout(10_000)` in `registrarAdapter.ts`.
  - Email & lapse: auto-provision SPF/DKIM/DMARC during `configuring_email`; forwarding rate cap + spam-score reject + abuse suspend flag; pause mail routing on domain expiry with dates in 30/7/1d notices. Model registrar grace (days 1–30) & redemption (days 31–60); **domain ownership is independent of plan changes (Z)**.
  - Mobile tabs: `activeTabRef.scrollIntoView({ inline: 'center', block: 'nearest' })` + reachable pinned primary action on `<640px`.
  - Tests: full 12-status × action transition matrix test in `tests/domain-state.test.ts` + CI check asserting zero vendor strings & empty/loading/error states across all 6 tabs.
- **L (Bio Hub & vCard, `L473–551`):**
  - Use unified **8-kind `Page` model** from `06` (`doc`/`publishedDoc`/`publicationState`/`domainRecordId`/`seoIndexable`/`publicity`/`branding`). Remove duplicate `model Page` from `05`.
  - Exact Brief `L1` themes: `midnight | paper | sand | mono | aurora | glass` (default `'midnight'`) + `'auto'` honoring `prefers-color-scheme`.
  - Public page: coming-soon banner **`"Full website coming soon"`**, `seoIndexable Boolean @default(false)` (`noindex, nofollow` unless opted in or `coming_soon`), canonical link to custom domain **only** when `status === 'active'`, never present fallback app URL as primary brand address, LCP `<2s` on 4G check.
  - Contact form: `autoComplete="name"|"email"|"tel"`, `<label htmlFor>`, inline confirmation `"Message sent to {brand}."`, `Lead.consentTextSnapshot`, `Lead.notificationStatus` (`pending|sent|failed`, retried by cron), per-page `captchaEnabled` switch.
  - vCard: safe `${safeSlug}.vcf` `Content-Disposition`, CRLF (`\r\n`), 75-octet folding, `;,\` escaping, `<=30KB` photo cap, manual iOS Safari & Android Chrome test note in `docs/audit-2026-12.md`. **Note:** verify `VERSION:3.0` (RFC 2426, Brief `E8` & mobile compatibility) vs `4.0` (RFC 6350) consistently in `lib/vcard.ts`.
  - Admin split-view: shares identical `<BioHubRenderer>` component, secondary `"Open in new tab"` link, collapsible card #8 **`SEO`** (`indexable` default off + OG upload), `"Open in Studio v2"` link, Instagram `@`/URL normaliser, mobile sticky Save/Publish bar.
  - Tests: unit `live` rejected when `domainStatus !== 'active'`, draft edits never leak before Publish, Playwright screenshots for **both `coming-soon` AND `live`** at `320/375/440/1280px`, zero infra strings, axe + bottom-sheet focus trap.
- **F (Email Composer, `L262–297`):**
  - `EmailDocument.theme: { background, accent, fontStack }` (replacing bare `accentColor`) + optional `header: { logoAssetId?, navLinks? }`, `image.fullBleed?: boolean`, `assetId`/`posterAssetId` referencing `WorkspaceAsset`, `"Promotional Launch"` starter preset.
  - `wrapped` block Zod schema carries `wrappedId`, `mode`, `variant: 'teaser'|'stat-grid'|'single-metric'`, `metric?`, `periodLabel`, `ctaLabel?`, `resolvedSnapshot?`.
  - `columns` block compiles to fluid hybrid MSO-safe 2-column table stacking single-column `<480px`.
  - `sharp` strips EXIF/GPS metadata on upload (unit test asserts stripped GPS tags), WebP/JPEG poster frame generated for animated GIFs.
  - Composer: autosave indicator (`"Saved 4s ago"`), `5/hr` test-send limit, 7-item pre-send checklist, RFC 8058 `List-Unsubscribe-Post` verified in test.
- **G (Broadcast Preview, `L298–310`):**
  - `renderRecipientPreviewCopy()` supports all 4 Brief merge tags (`{{first_name}}`, `{{workspace_name}}`, `{{promo_code}}`, `{{unsubscribe_url}}`) + aliases `{{list_name}}`/`{{site_url}}`.
  - Toolbar adds **`"Copy HTML"`** and **`"Download .eml"`** alongside `sandbox=""` `srcdoc`. Mobile modal is **full-screen sheet (`h-[100dvh] rounded-none md:h-auto md:max-h-[90dvh] md:rounded-2xl`)**.
- **H (Publicity Consent, `L311–318`):**
  - `<PublicityConsentCard>` heading copy: **`"Feature on the DynamicQR public site / newsletters"`** above the 2 independent default-`OFF` switches.
  - Store `consentCopyVersion String` on `PublicityConsentEvent`. Wire into `PageCreateFlow (/pages/new)`.
