# DynamicQR Production Implementation Plan — Part 1: Landing, Pricing & Growth Surface

**Assigned Workstreams:** `A` (Hero & Small-Phone Layout), `B` (Pricing Page De-clutter & Unified Source of Truth), `I` (Platform Suite Expanding-Panel Gallery), `K` (Industry Playbooks & Live Routing Simulator), `O` (Unified Site Modals & Geolocation Removal), `Q` (Anonymous Quick-Create & Claim Lifecycle)  
**Target Stack:** Next.js 14.2.5 App Router · React 18.2 · Tailwind CSS 3.4 · Prisma 5 on Neon Postgres · Zod 3.23 · Zustand 5.1 · animejs 5.1 (`lib/motion.ts`)  
**Status:** Production Architecture & Execution Blueprint (Zero-Stub Specification)  
**Last Audited Against Workspace:** `2026-12-22`

---

## Cross-Workstream Architectural Invariants

Every workstream in this document obeys six platform-wide invariants verified against the live repository:

1. **Token-Only Styling (`app/globals.css:6-70`, `tailwind.config.ts:17-64`):** New and refactored UI components consume semantic HSL tokens (`bg-background`, `bg-surface-1`, `bg-surface-2`, `bg-surface-3`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-brand`, `text-brand-foreground`, `bg-overlay`, `text-success`, `text-warning`, `text-destructive`, `ring-ring`) rather than raw hex literals (`#11140F`, `#F7F8F5`, `#34D399`).
2. **Single Motion Wrapper (`lib/motion.ts:1-274`):** Zero direct imports of `animejs` inside React components. All programmatic transitions (`enter`, `exit`, `expand`, `collapse`, `staggerIn`, `drawPath`, and new `springSnapBack`) live in `lib/motion.ts`, read `--motion-fast` (150ms) / `--motion-base` (220ms) / `--motion-slow` (320ms), and short-circuit under `prefersReducedMotion()`.
3. **Single Overlay Primitive (`components/ui/dialog.tsx:54-216`):** All modals, sheets, and popovers requiring backdrop scrims mount via `createPortal(..., document.body)` at `z-[100]` (`bg-overlay/[0.72] backdrop-blur-sm`) so they sit above fixed headers and sidebars without mutating ancestor opacity.
4. **Single Entitlement & Pricing Authority (`lib/entitlements.ts`, `lib/plans.ts`, `lib/promos/quote.ts`):** Zero hardcoded quotas, zero `999999` magic numbers (`null` = Unlimited), zero client-side discount math, and zero discrepancies between advertised limits and enforced limits.
5. **Single Short-URL Authority (`lib/short-url.ts:100-118`):** Every displayed short link and QR payload in landing demos, playbooks, QuickCreate results, and `/links/[id]` is built exclusively through `formatShortUrl()` producing root-level `https://{host}/{code}`.
6. **Zero Competitor Names & Zero Unverified Metrics:** No competitor brand names (`Bitly`, `TinyURL`, `Namecheap`, `GoDaddy`, `Linktree`, `Popl`, `Mailchimp`, `Framer`) and no invented marketing numbers (`$1,800/yr`, `94.2%`, `+38%`, `12,000+ live scans`, `$140+/mo`) anywhere in public UI surfaces.

---

# Workstream A — Hero & Landing Layout on Small Phones

## A.1 Current State & Audited Gaps

Direct inspection of the live landing shell and navigation surfaces reveals seven concrete defects on small phones (`320px–440px` wide) and short/landscape viewports (`<=700px` tall):

1. **Missing `xs:` Breakpoint Breaks `HeaderNav` Labels (`tailwind.config.ts:11-71`, `components/HeaderNav.tsx:273-274`):**
   - `tailwind.config.ts` does not define `screens.xs` (default Tailwind starts at `sm: 640px`).
   - `components/HeaderNav.tsx:273-274` renders `<span className="hidden xs:inline">Workspace</span><span className="xs:hidden">App</span>`. Because `xs:` does not exist in generated CSS, `"Workspace"` is **permanently hidden at all viewports** (even 1440px desktop) and `"App"` is shown everywhere.
2. **Crowded Top Nav Under `400px` & Missing Mark-Only Mode Under `340px` (`components/HeaderNav.tsx:237-328, 523-537`):**
   - At `320px`, `HeaderNav` renders brand mark + `"DynamicQR"` text (`13.5px`), center segmented switch (`App` + `Tour`), `40×40` search icon button, and `"Start"` button all in one row (`gap-1`, `px-2.5`). Combined intrinsic width reaches `~336px`, causing clipping or horizontal overflow at `320×568`.
   - There is no mark-only brand collapse at `<=340px`, and the mobile search icon (`w-10 h-10`) sits below the `44×44` WCAG 2.5.8 target minimum (`HeaderNav.tsx:316`).
3. **Oversized Fixed Hero Typography & Non-Fluid Padding (`components/landing/HeroSection.tsx:47, 89-125`):**
   - `HeroSection.tsx:47` forces `min-h-[100svh]` with `pt-16 sm:pt-20`, pushing the headline down even when `AnnouncementBar` is active (`--announcement-bar-height` is applied to the fixed header in `HomeTabs.tsx:107-109`, NOT added to Hero top padding — causing overlap when an announcement bar is enabled!).
   - `HeroSection.tsx:92` hardcodes `text-[2.1rem]` (`33.6px`) from `320px` through `639px` (exceeding the `28–32px` target at `360–375px` and wrapping into 4–5 tall lines on `320px`).
   - `HeroSection.tsx:98` sets body copy to `text-[14.5px]` without `clamp()`, and CTAs (`HeroSection.tsx:110, 119`) use `min-h-[44px]` with `px-5` which wraps awkwardly into 2 rows on `320px`.
4. **Static Screenshot + Giant Hills Push Value Prop & QuickCreate Below the Fold (`components/landing/HeroSection.tsx:128-159`, `app/page.tsx:178-242`):**
   - At `375×667` (iPhone SE / standard small phone), the hero headline + subcopy + 2 pill buttons + `210px` static dashboard screenshot (`HeroSection.tsx:131`) + `175px` hills PNG (`HeroSection.tsx:152`) consume `~740px` (`>110%` of viewport height).
   - Worse, anonymous visitors land on `activeTab = 'overview'` (`HomeTabs.tsx:34, 61-63`), where **QuickCreate does not even render** — visitors must click `"Start for free"` to switch to `#workspace`, which currently renders `WorkspaceLocked.tsx` (a localStorage draft box with a watermarked preview QR). QuickCreate is completely invisible above the fold at `375×667`.
5. **No Short-Viewport / Landscape Rules (`app/globals.css:1-133`, `components/landing/HeroSection.tsx:47-159`):**
   - Zero `@media (max-height: 700px)` rules exist. At `667×375` landscape or `375×667` with an active announcement bar, `min-h-[100svh]` + vertical `py-6` + decorative clouds + hills push the primary CTA or QuickCreate input completely off-screen.
6. **Raw Hex & Missing Explicit Image Dimensions (`components/landing/HeroSection.tsx:133-153`):**
   - `workspace-overview-real.jpg` and `hero-hills.png` lack `width` and `height` attributes (CLS risk), and `HeroSection` uses raw hex classes instead of semantic tokens.
7. **Zero Playwright Responsive Matrix:**
   - `package.json` currently has `tsx --test tests/*.test.ts` (unit tests only); no Playwright viewport suite tests `320×568` through `667×375` landscape.

---

## A.2 Database & Prisma Schema Changes

None required exclusively for Workstream A. (Workstream A mounts `<QuickCreate mode="anonymous" />` above the fold, whose persistence schema is defined in Workstream Q.2.)

---

## A.3 Shared Types, Services & Validation Schemas

1. **Tailwind Custom Breakpoints (`tailwind.config.ts`):**
   - Add explicit `screens` under `theme.extend` (or `theme.screens` preserving Tailwind defaults) so `xs:` and fine-grained mobile breakpoints are real generated utilities:
     ```ts
     // tailwind.config.ts
     theme: {
       screens: {
         xxs: '340px',   // Mark-only -> Brand wordmark threshold
         xs: '400px',    // Compact nav -> Full mobile nav threshold
         sm: '640px',
         md: '768px',
         lg: '1024px',
         xl: '1280px',
         '2xl': '1536px',
       },
       extend: { /* existing fontFamily, colors, borderRadius */ }
     }
     ```
   - Add fluid spacing/typography custom properties in `app/globals.css` inside `@layer base :root`:
     ```css
     :root {
       --header-height: 3.5rem;              /* 56px on <=400px */
       --announcement-bar-height: 0px;
       --hero-h1-size: clamp(1.75rem, 0.97rem + 3.75vw, 3.25rem); /* 28px@320, 29px@360, 29.6px@375, 32px@440, 52px@973+ */
       --hero-body-size: clamp(0.875rem, 0.71rem + 0.83vw, 1.0625rem); /* 14px@320, 14.5px@375, 15px@440, 17px@683+ */
       --hero-pad-x: clamp(0.875rem, 0.5rem + 1.5vw, 2rem);       /* 14px -> 32px */
       --hero-pad-y: clamp(0.75rem, 0.5rem + 1.25vw, 2.5rem);     /* 12px -> 40px */
       --cta-height: clamp(2.75rem, 2.65rem + 0.25vw, 3rem);      /* 44px -> 48px */
     }
     @media (min-width: 640px) {
       :root {
         --header-height: 4.25rem;          /* 68px on tablet/desktop */
       }
     }
     ```
2. **Short-Viewport Media Query Rules (`app/globals.css`):**
   - Add dedicated `@media (max-height: 700px)` rules under `@layer utilities`:
     ```css
     @media (max-height: 700px) {
       .hero-stage {
         min-height: auto;
         padding-top: calc(var(--header-height) + var(--announcement-bar-height, 0px) + 0.5rem);
         padding-bottom: 1rem;
       }
       .hero-decorative-backdrop {
         display: none;
       }
       .hero-subcopy {
         display: -webkit-box;
         -webkit-line-clamp: 2;
         -webkit-box-orient: vertical;
         overflow: hidden;
       }
     }
     @media (max-height: 450px) and (orientation: landscape) {
       .hero-stage {
         padding-top: calc(var(--header-height) + var(--announcement-bar-height, 0px) + 0.25rem);
       }
       .hero-kicker-pills {
         display: none;
       }
     }
     ```
3. **Viewport Audit Contract (`lib/layout/responsiveTokens.ts`):**
   - Export typed constants shared between UI and Playwright tests:
     ```ts
     export const HERO_VIEWPORT_MATRIX = [
       { name: 'iphone-se-1', width: 320, height: 568, orientation: 'portrait' },
       { name: 'android-compact', width: 360, height: 640, orientation: 'portrait' },
       { name: 'iphone-se-2', width: 375, height: 667, orientation: 'portrait' },
       { name: 'iphone-14', width: 390, height: 844, orientation: 'portrait' },
       { name: 'iphone-15', width: 393, height: 852, orientation: 'portrait' },
       { name: 'iphone-15-pro-max', width: 430, height: 932, orientation: 'portrait' },
       { name: 'iphone-16-pro-max', width: 440, height: 956, orientation: 'portrait' },
       { name: 'iphone-se-landscape', width: 667, height: 375, orientation: 'landscape' },
     ] as const;
     ```

---

## A.4 API Routes & Server Actions

- No new API routes specific to Workstream A.
- `app/page.tsx`: Pass initial anonymous link count (read server-side via `verifyAnonSessionToken(cookies().get(ANON_COOKIE_NAME)?.value)` and `prisma.qrLink.count(...)`) into `<HomeTabs>` → `<AppleProductTour>` → `<HeroSection>` so `<QuickCreate mode="anonymous" initialLinks={anonLinks} />` hydrates with **zero layout shift** and **zero loading spinner flash** above the fold on SSR.

---

## A.5 UI Components, Responsive Mobile-First Spec & Accessibility

### 1. `components/HeaderNav.tsx` Refactor
- **Height & Padding:** `h-14 sm:h-[68px]` (`56px` mobile / `68px` desktop) matching `--header-height`. Horizontal padding `px-3 xs:px-4 sm:px-6 md:px-8`.
- **Brand Mark Collapse (`<=340px` mark-only, `>340px` wordmark):**
  - Wrap wordmark in `<span className="hidden xxs:inline font-bold tracking-tight text-[clamp(0.875rem,0.8rem+0.35vw,1.0625rem)] text-foreground whitespace-nowrap">DynamicQR</span>`.
  - Brand `<a>` has `aria-label="DynamicQR home"` and `min-h-[44px] min-w-[44px]` so mark-only mode at `320px` remains an accessible 44px touch target.
- **Compact Segmented Switch (`<=400px` vs `>=400px`):**
  - Replace broken `xs:` classes on lines 273–274:
    - Below `400px` (`<xs`): compact pills `App` / `Tour` with `px-2.5 min-h-[44px]` and `text-[0.75rem]`.
    - `>=400px` (`xs:`): `Workspace` / `Overview` with `px-3.5 sm:px-4 min-h-[44px]`.
  - Add `role="tablist"` / `role="tab"` / `aria-selected` semantics to the switch.
- **Right Controls (`<=400px`):**
  - Search button: `min-w-[44px] min-h-[44px]` (`w-11 h-11 md:h-10 md:w-[210px] lg:w-[250px]`) — hides on `<360px` into the user/menu popover OR stays `44×44` when signed-out by collapsing the `"Log in"` text button below `sm:` and shortening primary CTA to `"Sign up"` (`px-3 min-h-[44px] text-[0.75rem]`).
  - Budget verification at `320px`:
    - Outer padding `12px × 2 = 24px` → `296px` inner budget.
    - Left mark (`44px`) + gap (`6px`) + Center switch (`~124px` for `App | Tour`) + gap (`6px`) + Search icon (`44px`) + gap (`6px`) + Primary CTA `"Start"` (`64px`) = `294px <= 296px`. **Zero horizontal overflow at `320px`.**

### 2. `components/landing/HeroSection.tsx` Refactor
- **Root Container:**
  - `className="hero-stage relative w-full min-h-[100dvh] min-h-[100svh] flex flex-col justify-between overflow-x-clip bg-gradient-to-b from-surface-2 via-surface-1 to-background text-foreground"`
  - Inline top padding: `paddingTop: 'calc(var(--header-height) + var(--announcement-bar-height, 0px) + var(--hero-pad-y))'`.
- **Above-the-Fold Composition (375×667 target):**
  - **Headline (`<h1>`):** `fontSize: 'var(--hero-h1-size)'`, `lineHeight: 1.08`, `letterSpacing: '-0.03em'`, concise 6–8 word headline: `"Short links & QR codes that adapt."` (guaranteed `<=2` lines at `375px` → `~64px` height).
  - **Subcopy (`<p className="hero-subcopy">`):** `fontSize: 'var(--hero-body-size)'`, `max-w-[48ch]`, 1–2 concise sentences (`~44px` height at `375px`).
  - **Embedded Above-the-Fold `<QuickCreate mode="anonymous" variant="hero" />`:**
    - Rendered **directly inside `HeroSection`** immediately below the subcopy (replacing the passive `workspace-overview-real.jpg` screenshot on mobile and sitting prominently above the decorative horizon on desktop).
    - Vertical height budget at `375×667`:
      - Header (`56px`) + top gap (`12px`) = `68px`
      - H1 (`62px`) + gap (`8px`) + Subcopy (`42px`) + gap (`14px`) = `126px`
      - Compact `<QuickCreate variant="hero" />` (tabs `40px` + 5-dot counter `24px` + attached 56px input & 48px primary CTA `112px` + tracking/options row `36px` + padding `32px`) = `244px`
      - Secondary action link (`Explore all tools ↓`, `44px`) = `44px`
      - **Total above-the-fold content height = `482px < 667px`** (leaving `185px` breathing room, ensuring the QuickCreate URL input AND primary CTA button are 100% visible above the fold at `375×667` AND `360×640`!).
  - **Decorative Clouds & Hills (`hero-decorative-backdrop`):**
    - Hidden via CSS when `max-height: 700px` or on `<640px` mobile screens where QuickCreate owns the stage; shown on `md:` (`>=768px`) desktop viewports with explicit `width={1440} height={340}` on `hero-hills.png` and `aria-hidden="true"`.
    - Cloud drift animations stop immediately under `@media (prefers-reduced-motion: reduce)` (`app/globals.css:78-87`).
- **CTA Sizing & Contrast:**
  - All hero CTAs enforce `min-h-[44px] h-[var(--cta-height)]` (`44px–48px`), `bg-brand text-brand-foreground`, WCAG AA contrast `>=4.5:1`, and unified `:focus-visible` ring (`2px solid hsl(var(--ring))`).

### 3. `components/HomeTabs.tsx` Integration
- Keep `AnnouncementBar` at top of document flow; `HomeTabs` top fixed wrapper uses `top: 'var(--announcement-bar-height, 0px)'`.
- Add `id="quick-create"` anchor on Hero's `<QuickCreate>` so clicking `"Start for free"` smoothly scrolls/focuses the QuickCreate URL input (`input.focus({ preventScroll: false })`) when signed out, instead of bouncing the user to a dead `WorkspaceLocked` screen.

---

## A.6 Verification & Test Plan

1. **Unit Tests (`tests/responsive-tokens.test.ts`):**
   - Assert `tailwind.config.ts` exports `screens.xxs === '340px'` and `screens.xs === '400px'`.
   - Assert `components/HeaderNav.tsx` has zero orphaned breakpoints and includes `aria-label` on the brand anchor.
   - Assert `app/globals.css` contains `clamp(`, `100svh` / `100dvh`, and `@media (max-height: 700px)`.
2. **Playwright E2E & Visual Regression Matrix (`e2e/hero-mobile-matrix.spec.ts`):**
   - Iterate all 8 viewports in `HERO_VIEWPORT_MATRIX` (`320×568`, `360×640`, `375×667`, `390×844`, `393×852`, `430×932`, `440×956`, `667×375` landscape) in both light and dark modes:
     - **Zero horizontal overflow:** `await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)` is strictly `true`.
     - **Fluid H1 bounds:** At `360×640` and `375×667`, computed `h1` `fontSize` is `>= 28` and `<= 32` px; at `440×956`, `fontSize` scales smoothly (`> 30` and `<= 35` px). Body `<p>` computed `fontSize` is `>= 14` and `<= 15.5` px on small phones.
     - **Touch target compliance:** Every visible `<button>` and `<a>` inside `<header>` and `<section data-testid="hero-section">` has `boundingBox.height >= 44`.
     - **Nav collapse:** At `320×568` (`<=340px`), `[data-testid="nav-brand-wordmark"]` is `hidden` (`!isVisible()`), while `[data-testid="nav-brand-mark"]` is visible. At `360×640` (`<=400px`), compact tab labels (`App`, `Tour`) are visible; at `430×932` (`>400px`), full labels (`Workspace`, `Overview`) are visible.
     - **QuickCreate above the fold at `375×667`:** Both `[data-testid="quick-create-url-input"]` and `[data-testid="quick-create-submit"]` satisfy `box.y + box.height <= 667` with zero scrolling.
     - **Short landscape (`667×375`):** `[data-testid="quick-create-url-input"]` is visible inside `<= 375px` vertical fold without overlapping the header (`box.y >= headerBox.y + headerBox.height`).
     - **Visual snapshots:** Capture `toHaveScreenshot('hero-${vp.name}-${theme}.png', { maxDiffPixelRatio: 0.01 })`.

---

## A.7 Commit Strategy

1. `feat(theme): add xxs/xs Tailwind breakpoints, fluid clamp() tokens, and max-height 700px rules` (`tailwind.config.ts`, `app/globals.css`, `lib/layout/responsiveTokens.ts`)
2. `fix(nav): make HeaderNav responsive <=400px compact and <=340px mark-only with 44px targets` (`components/HeaderNav.tsx`, `components/HomeTabs.tsx`)
3. `feat(hero): refactor HeroSection with fluid typography, svh/dvh stage, and above-the-fold QuickCreate` (`components/landing/HeroSection.tsx`, `app/page.tsx`)
4. `test(e2e): add 8-viewport Playwright responsive and visual regression matrix for hero & nav` (`e2e/hero-mobile-matrix.spec.ts`, `tests/responsive-tokens.test.ts`)

---

# Workstream B — Pricing Page De-clutter & Single Source of Truth

## B.1 Current State & Audited Gaps

Auditing `app/pricing/page.tsx`, `components/PricingTable.tsx`, `components/ComprehensiveFeatureMatrix.tsx`, `components/landing/ComparisonSection.tsx`, `components/DomainFeatureComparisonMatrix.tsx`, `lib/entitlements.ts`, `lib/plans.ts`, `lib/stripe.ts`, and `lib/promos/quote.ts` uncovers **ten severe discrepancies and UX clutter bugs**:

1. **Contradictory AI Credit Limits Across the Codebase (`$0.50/$5/$15/$50` vs `$0.25/$1.50/$4.50/$9`):**
   - `components/PricingTable.tsx:363, 446, 537, 628` hardcodes `$0.50`, `$5/mo`, `$15/mo`, `$50/mo`.
   - `components/ComprehensiveFeatureMatrix.tsx:1005-1008` ALSO hardcodes `$0.50 / mo`, `$5.00 / mo`, `$15.00 / mo`, `$50.00 / mo`.
   - Meanwhile, the authoritative backend enforcers — `lib/entitlements.ts:179, 237, 295, 353` (`ai_credits_monthly_cents: 25, 150, 450, 900`), `lib/plans.ts:84, 117, 150, 183` (`ai_budget_usd: 0.25, 1.50, 4.50, 9.00`), and `lib/ai/flags.ts:26, 33, 40, 54` — enforce **`$0.25 / $1.50 / $4.50 / $9.00`**.
   - **Resolution (`needs-decision` reconciled):** The database & API runtime already enforces `ENTITLEMENTS.*.ai_credits_monthly_cents` (`$0.25`, `$1.50`, `$4.50`, `$9.00`) calibrated to Gemini Flash token economics (~750 / ~4,500 / ~13,500 / ~27,000 ops/mo). Every UI card and matrix row MUST read from `ENTITLEMENTS.*.ai_credits_monthly_cents` (formatted via `formatUsdCents()`), eliminating the false advertising discrepancy.
2. **Duplicate `999999` Magic Numbers & Split Plan Definitions:**
   - `lib/plans.ts:181-200` and `lib/stripe.ts:48` still use `999999` for Ultra unlimited caps, while `lib/entitlements.ts:317-348` uses `null`.
   - `app/page.tsx:156-167` re-declares local `linkLimits` / `scanLimits` objects instead of reading `ENTITLEMENTS`.
   - `ComprehensiveFeatureMatrix.tsx` has 127 manually typed rows (`MASTER_FEATURES`), several contradicting `ENTITLEMENTS` (e.g., line 707 says `free: '1 Page'`, line 1254 says `free: false`, while `lib/plans.ts:100` says `landing_page: 3` and `lib/entitlements.ts:166` says `pages_live: 1`; line 889 says AI QR Art is Ultra-only while `ENTITLEMENTS.plus.qr_ai_art === true`!).
3. **Client-Side Discount Math Instead of Server `quote()` (`components/PricingTable.tsx:86-114, 168-194`):**
   - `PricingTable.tsx:94` sends hardcoded `plan: 'pro'` to `/api/promo/validate`, then calculates discounted prices locally via `calcPrice()` (`lines 168-176`), ignoring `lib/promos/quote.ts` (fixed NGN minor units, yearly non-stacking rules, expiry windows, per-account limits, and server-built discount labels).
4. **Two Redundant Trust/Guarantee Boxes (`components/PricingTable.tsx:679-687` + `app/pricing/page.tsx:152-162`):**
   - Two large rounded cards stacked back-to-back ("Instant Automated Activation" + "Cancel or switch plans anytime") bloat vertical height by `~280px`.
5. **Duplicate "One Subscription, Six Tools" Grid (`app/pricing/page.tsx:165-246`):**
   - Duplicates the landing page's `PlatformToolsSection`, pushing the feature matrix way below the fold on mobile.
6. **Competitor Names & Market Comparison Still Live in UI (`components/landing/ComparisonSection.tsx:30-228`, `components/DomainFeatureComparisonMatrix.tsx:101`):**
   - `ComparisonSection.tsx` renders columns for `Bitly`, `Namecheap`, `Linktree / Popl`, `Mailchimp` and claims `"$140+/mo"`.
   - `DomainFeatureComparisonMatrix.tsx:101` renders `"Namecheap / GoDaddy / Legacy"`.
   - `tests/no-competitors.test.ts:16-27` omits both files from `FILES_TO_CHECK`!
7. **Bulky Applied Promo Box (`components/PricingTable.tsx:207-264`):**
   - Takes a full `max-w-xl` card even after a code is applied, pushing plan cards down on mobile.
8. **Poor Mobile Plan Comparison UX (`components/PricingTable.tsx:300-328`, `components/ComprehensiveFeatureMatrix.tsx:1397-1466`):**
   - Mobile pricing uses a horizontal swipe carousel (`w-[82vw] snap-x`) with no sticky CTA bar and no feature disclosure toggle.
   - `ComprehensiveFeatureMatrix.tsx` renders a wide 5-column HTML `<table>` (`min-w-[260px]` + 4 columns) requiring awkward horizontal panning on 375px screens.
9. **Free Card Copy (`components/PricingTable.tsx:352`):**
   - Currently reads `"Free forever · no card needed"` instead of `"No sign-up needed to try"` (reflecting Workstream Q anonymous quick-create).
10. **FAQ Focus Ring (`app/pricing/page.tsx:277-306`):**
    - `<details>`/`<summary>` elements lack unified `:focus-visible` ring styling (`rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`) and WebKit marker suppression.

---

## B.2 Database & Prisma Schema Changes

No destructive schema migrations required for Workstream B. To ensure server `quote()` enforces full promo metadata consistently from DB (supporting Workstream B + O6), add optional non-breaking columns to `PromoCode` if not yet present in `prisma/schema.prisma:321-339`:

```prisma
model PromoCode {
  id                 String         @id @default(cuid())
  code               String         @unique
  campaignId         String?
  campaign           PromoCampaign? @relation(fields: [campaignId], references: [id], onDelete: SetNull)
  type               String         @default("percent") // 'percent' | 'fixed'
  value              Decimal        @db.Decimal(10, 2)
  valueNgnMinor      Int?           // Explicit fixed NGN kobo discount (optional; avoids FX drift)
  durationKind       String         @default("once")    // 'once' | 'repeating' | 'forever'
  durationCycles     Int?           // Used when durationKind == 'repeating' (>= 2)
  appliesTo          String         @default("all")
  billingPeriod      String         @default("both")
  stackableWithYearly Boolean       @default(true)
  newSubscribersOnly Boolean        @default(false)
  maxRedemptions     Int?
  redemptionsCount   Int            @default(0)
  perUserLimit       Int            @default(1)
  startsAt           DateTime?
  expiresAt          DateTime?
  active             Boolean        @default(true)
  version            Int            @default(1)
  createdAt          DateTime       @default(now())
  updatedAt          DateTime       @updatedAt

  @@index([code, active])
}
```

- **Zero-Downtime Rollout:** All new columns are nullable or have safe defaults (`once`, `true`, `false`, `1`). Deploy schema migration (`prisma migrate deploy`) before application rollout; backfill existing rows via SQL `UPDATE "PromoCode" SET "startsAt" = "createdAt" WHERE "startsAt" IS NULL;`.

---

## B.3 Shared Types, Services & Validation Schemas

1. **Unify `lib/plans.ts` & `lib/entitlements.ts` (`lib/pricing/catalog.ts`):**
   - Deprecate `999999` in `lib/plans.ts` and `lib/stripe.ts` by deriving `PLANS[tier]` numeric caps directly from `ENTITLEMENTS[tier]` (`null` = Unlimited; expose `isUnlimited(val): val is null` helper).
   - Create `lib/pricing/catalog.ts` as the **single generator** for both `<PricingTable>` cards and `<ComprehensiveFeatureMatrix>` rows from `ENTITLEMENTS` + `TIER_PRICING`:
     ```ts
     export type PricingPlanId = 'free' | 'pro' | 'plus' | 'ultra';

     export interface PlanCardSpec {
       id: PricingPlanId;
       name: string;
       tagline: string;
       badge?: string;
       trialNote: string; // Free: "No sign-up needed to try"
       headlineLimits: Array<{ label: string; value: string }>; // 100% derived from ENTITLEMENTS
       topFeatures: string[];      // 4–5 features visible by default on mobile
       extraFeatures: string[];    // revealed via "See all features" expander
     }

     export interface MatrixRowSpec {
       id: string;
       categoryId: MatrixCategoryId;
       name: string;
       description: string;
       entitlementKey?: EntitlementKey;
       values: Record<PricingPlanId, string | boolean>;
     }
     ```
   - Provide pure formatter helpers:
     - `formatAiBudget(cents: number): string` → `$0.25/mo`, `$1.50/mo`, `$4.50/mo`, `$9.00/mo` (always derived from `ENTITLEMENTS[tier].ai_credits_monthly_cents`).
     - `formatQuota(val: number | null, suffix?: string): string` → `val === null ? 'Unlimited' : `${val.toLocaleString()}${suffix ?? ''}``.
   - Add a **build/unit consistency assertion** ensuring every `MatrixRowSpec` with an `entitlementKey` matches `ENTITLEMENTS[tier][entitlementKey]` verbatim — impossible for UI copy to drift from enforcement.
2. **Server Quote Request/Response Schema (`lib/promos/quoteSchema.ts`):**
   ```ts
   import { z } from 'zod';

   export const PricingQuoteRequestSchema = z.object({
     interval: z.enum(['monthly', 'yearly']),
     currency: z.enum(['USD', 'NGN']).default('USD'),
     promoCode: z.string().trim().max(64).optional().nullable(),
     plans: z.array(z.enum(['free', 'pro', 'plus', 'ultra'])).default(['free', 'pro', 'plus', 'ultra']),
   });

   export type PricingQuoteRequest = z.infer<typeof PricingQuoteRequestSchema>;
   ```
3. **Promo DB → `PromoCodeSpec` Mapper (`lib/promos/toPromoSpec.ts`):**
   - Single pure mapper shared by `POST /api/billing/quote`, `POST /api/promo/validate`, `POST /api/billing/checkout`, and `GET /api/promo/config` (Workstream O6) so checkout, pricing page, and promo modal NEVER disagree on discount amounts or labels.

---

## B.4 API Routes & Server Actions

1. **`POST /api/billing/quote` (`app/api/billing/quote/route.ts`):**
   - **Auth:** Publicly callable (anonymous & authenticated). If authenticated, reads `user.id` and `user.tier` to evaluate `isExistingSubscriber` and per-account redemption count.
   - **Rate Limit:** 60 req/min per IP hash (sliding window) to prevent promo-code brute forcing.
   - **Behavior:**
     1. Parse body with `PricingQuoteRequestSchema`.
     2. Fetch live FX rate via `getDomainPricingConfig()` (same source as checkout).
     3. If `promoCode` is provided, look up `prisma.promoCode.findUnique` (case-insensitive uppercase) and convert via `toPromoSpec()`.
     4. Call `quote()` from `lib/promos/quote.ts` for each requested plan (`free`, `pro`, `plus`, `ultra`) in **both** `USD` and `NGN` (so pricing cards display authoritative USD + NGN figures with zero client math).
     5. Return HTTP `200`:
        ```json
        {
          "interval": "monthly",
          "fxRate": 1400,
          "promo": {
            "applied": true,
            "code": "FESTIVESZN30",
            "label": "$1 OFF",
            "expiresAt": "2026-12-31T22:59:59.000Z",
            "error": null
          },
          "quotes": {
            "free": { "usd": { ... }, "ngn": { ... } },
            "pro": { "usd": { ... }, "ngn": { ... } },
            "plus": { "usd": { ... }, "ngn": { ... } },
            "ultra": { "usd": { ... }, "ngn": { ... } }
          }
        }
        ```
     6. If `promoCode` is invalid/expired/ineligible for all paid plans, still return list-price quotes (`200` with `promo: { applied: false, code, errorCode, errorMessage }`) so the UI shows inline feedback without blanking prices.
2. **Refactor `POST /api/promo/validate` (`app/api/promo/validate/route.ts`):**
   - Delegate directly to `toPromoSpec()` + `quote()` so legacy callers share the exact same ruleset and error codes (`promo_expired`, `promo_not_stackable_yearly`, `promo_limit_reached`).
3. **Refactor `POST /api/billing/checkout` (`app/api/billing/checkout/route.ts`):**
   - Replace `PLANS` import from `lib/stripe.ts` with `TIER_PRICING` + `toPromoSpec()` + `quote()`, enforcing `can(actor, 'billing:manage')` for multi-seat workspaces (Workstream AG) when workspace membership exists.
4. **Clean `app/page.tsx:155-177`:**
   - Replace hardcoded `linkLimits`/`scanLimits` with `ENTITLEMENTS[normalizeActorTier(user?.tier)]`.

---

## B.5 UI Components, Responsive Mobile-First Spec & Accessibility

### 1. `app/pricing/page.tsx` De-clutter
- **Delete:**
  - Lines `151-162` ("Cancel or switch plans anytime" standalone box).
  - Lines `164-246` (duplicate "One Subscription, Six Tools" 6-card grid).
- **Replace with Single-Line Trust Strip + Info Popover (`components/pricing/TrustStripPopover.tsx`):**
  - Compact single-line bar directly under `<PricingTable>`:
    `"Instant activation · Cancel or switch anytime · Printed QR codes stay live"` + `"Payment & billing info"` icon button (`min-w-[44px] min-h-[44px]`, `aria-expanded`, `aria-controls`).
  - Clicking/tapping opens an accessible popover (desktop anchored popover; mobile `<Dialog mobileSheet size="sm">`) listing accepted payment methods (Cards, Bank Transfer, USSD, Apple Pay), zero hidden fees, and permanent-link downgrade protection.
- **Server-Side Initial Quotes:**
  - `app/pricing/page.tsx` computes initial `monthly` quotes via `quote()` during SSR (using `?promo=` query param if present) and passes `initialQuoteBundle` to `<PricingTable>` — zero flash of client-recomputed prices.
- **FAQ Unified Focus Ring (`app/pricing/page.tsx:268-307`):**
  - Style `<summary>` with `rounded-xl px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1 [&::-webkit-details-marker]:hidden`.

### 2. `components/PricingTable.tsx` Refactor
- **Compact Applied-Code Chip:**
  - When no promo is applied: compact single-row inline trigger `"Have a promo code?"` (toggles inline form) or slim 1-row input + `Apply` button (`min-h-[44px]`) aligned beside the Monthly/Yearly toggle on desktop.
  - When a promo is applied: collapses to a compact inline pill chip (`inline-flex items-center gap-2 rounded-full bg-brand/10 border border-brand/25 px-3 py-1.5 text-xs`): `<Tag /> <code className="font-mono font-bold">{code}</code> <span>{serverQuoteLabel}</span> <button aria-label="Remove promo code" className="min-w-[32px] min-h-[32px]"><X /></button>`.
- **Desktop (`md:` / `lg:grid-cols-4`):**
  - Renders all 4 cards derived from `getPlanCardSpecs()` + server `quotes`.
  - Free card subtitle explicitly displays **`"No sign-up needed to try"`** with CTA `"Try free now"` linking to `/#quick-create` (for logged-out users) or `"Current Plan"` (for logged-in Free users).
  - Paid cards render `dueNowMinor` (and strikethrough `listMinor` when discounted), explicit renewal note (`"Renews at $4.99/mo"` when `nextChargeMinor !== dueNowMinor`), and NGN equivalent from `quote.ngn.dueNowMinor`.
- **Mobile (`<md`, `320px–767px`) Segmented Control + Single Card + Sticky Bottom CTA Bar:**
  - Replace horizontal swipe carousel (`cardsRowRef`) with a full-width 4-option segmented control (`role="tablist"`, `aria-label="Choose a plan"`): `Free | Pro | Plus | Ultra` (each `role="tab"`, `aria-selected`, `min-h-[44px]`, ArrowLeft/ArrowRight/Home/End keyboard support; defaults to `Pro` or `?plan=` param).
  - Renders **only the 1 selected plan card** (`role="tabpanel"`) showing:
    - Price + billing interval + compact quota summary (derived from `ENTITLEMENTS`)
    - **4–5 core features** (`topFeatures`)
    - `"See all features"` disclosure button (`aria-expanded`, `aria-controls`, animated via `lib/motion.ts` `expand()`/`collapse()`) revealing `extraFeatures`
  - **Sticky Mobile Bottom CTA Bar (`md:hidden fixed inset-x-0 bottom-0 z-40`):**
    - Respects `pb-[calc(0.75rem+env(safe-area-inset-bottom))]`, displays selected plan name + server-quoted price on left, full-height `44px` primary CTA button (`Upgrade to Pro` / `Try free now` / `Current Plan`) on right. Adds `pb-24 md:pb-0` to `<main>` so page footer is never occluded.
  - Shares `selectedMobilePlan` state with `<ComprehensiveFeatureMatrix selectedPlan={selectedPlan} />` via lifted state in a `<PricingExperience>` client wrapper (`components/pricing/PricingExperience.tsx`).

### 3. `components/ComprehensiveFeatureMatrix.tsx` Refactor
- Generate ALL rows from `lib/pricing/catalog.ts` (derived from `ENTITLEMENTS`).
- **Desktop (`md:`):** Retain category tabs + search + 4-plan comparison table with sticky `<thead>` and server-derived monthly/yearly prices.
- **Mobile (`<md`):** Replace the horizontal-scrolling table with a **vertical category accordion showing ONLY the currently selected plan** (`selectedPlan` synced with the segmented control above):
  - Each category header is a `<button aria-expanded aria-controls>` (`min-h-[44px]`) showing category icon, label, and count of included capabilities for `selectedPlan`.
  - Expanding animates height via `grid-template-rows: 0fr -> 1fr` (`lib/motion.ts`) and renders a clean 2-column list (`Feature name + 1-line description` on left, `Check / X / Exact Entitlement Value` badge on right). Zero horizontal scrolling at `320px–440px`.

### 4. Competitor Removal (`ComparisonSection.tsx` & `DomainFeatureComparisonMatrix.tsx`)
- **`components/landing/ComparisonSection.tsx`:** Delete the competitor table (`Bitly`, `Namecheap`, `Linktree / Popl`, `Mailchimp`, `$140+/mo`) completely and replace it with an **Ecosystem Consolidation / Architecture Value Section** comparing *"Fragmented single-purpose tools (Generic Link Shortener · Static QR Generator · Separate Menu/Bio App · Standalone Email Tool · External DNS Panel)"* vs *"One Unified DynamicQR Platform"* using strictly category-generic labels and zero named competitors or unverified dollar claims.
- **`components/DomainFeatureComparisonMatrix.tsx`:** Replace line 101 (`Namecheap / GoDaddy / Legacy`) with `"Traditional Domain Registrars"` and remove any competitor brand reference.

---

## B.6 Verification & Test Plan

1. **Unit Tests (`tests/pricing-entitlements-parity.test.ts`):**
   - Assert every plan card and matrix row in `lib/pricing/catalog.ts` matches `ENTITLEMENTS[tier]` for `links_total`, `scans_monthly`, `ai_credits_monthly_cents` (`$0.25`, `$1.50`, `$4.50`, `$9.00`), `mailing_subscribers`, `custom_domains`, `pages_live`, `routing_time_slots`.
   - Assert zero occurrences of `$0.50`, `$5/mo`, `$15/mo`, `$50/mo`, or `999999` in `components/PricingTable.tsx`, `components/ComprehensiveFeatureMatrix.tsx`, `lib/plans.ts`, `lib/stripe.ts`.
   - Expand `tests/no-competitors.test.ts` `FILES_TO_CHECK` to include `components/landing/ComparisonSection.tsx`, `components/DomainFeatureComparisonMatrix.tsx`, `app/pricing/page.tsx`, `components/PricingTable.tsx`, and add `/Namecheap/i`, `/GoDaddy/i`, `/Mailchimp/i`, `/Popl/i`, `/Linktree/i` to `FORBIDDEN_UI_PATTERNS`.
2. **API Integration Tests (`tests/billing-quote-api.test.ts`):**
   - `POST /api/billing/quote` returns identical `dueNowMinor` and `label` as `quote()` for USD & NGN, monthly & yearly, fixed & percent promos.
   - Invalid/expired/non-stackable promos return `promo.applied: false` with exact error code while keeping list prices intact.
   - Rate limit returns HTTP `429` after 60 requests/min from same IP hash.
3. **Playwright E2E (`e2e/pricing-mobile.spec.ts`):**
   - At `375×667`: assert `"One Subscription, Six Tools"` is absent, only 1 trust strip line renders (and info popover opens/closes on click/ESC), segmented control switches between Free/Pro/Plus/Ultra showing 1 card at a time, Free card contains `"No sign-up needed to try"`, `"See all features"` expands hidden list, sticky bottom CTA bar stays visible and updates label per tab, category accordion shows only the selected plan column with zero horizontal scroll (`scrollWidth <= innerWidth`), applied promo collapses into compact chip with working remove `×`, and Tab-focusing FAQ `<summary>` shows a visible focus ring (`outlineStyle !== 'none' || boxShadow !== 'none'`).

---

## B.7 Commit Strategy

1. `feat(pricing): add PromoCode metadata columns and unify ENTITLEMENTS/PLANS catalog` (`prisma/schema.prisma`, `lib/plans.ts`, `lib/stripe.ts`, `lib/pricing/catalog.ts`, `lib/promos/toPromoSpec.ts`, `app/page.tsx`)
2. `feat(api): add authoritative POST /api/billing/quote endpoint backed by quote()` (`app/api/billing/quote/route.ts`, `app/api/promo/validate/route.ts`, `app/api/billing/checkout/route.ts`, `lib/promos/quoteSchema.ts`)
3. `feat(pricing-ui): declutter /pricing with segmented mobile control, sticky CTA, compact promo chip, trust popover, and single-plan accordion` (`app/pricing/page.tsx`, `components/pricing/PricingExperience.tsx`, `components/pricing/TrustStripPopover.tsx`, `components/PricingTable.tsx`, `components/ComprehensiveFeatureMatrix.tsx`)
4. `refactor(landing): remove all competitor brand names from ComparisonSection and DomainFeatureComparisonMatrix` (`components/landing/ComparisonSection.tsx`, `components/DomainFeatureComparisonMatrix.tsx`, `tests/no-competitors.test.ts`)
5. `test(pricing): add entitlements parity, quote API, and mobile Playwright tests` (`tests/pricing-entitlements-parity.test.ts`, `tests/billing-quote-api.test.ts`, `e2e/pricing-mobile.spec.ts`)

---

# Workstream I — Platform Suite Expanding-Panel Gallery

## I.1 Current State & Audited Gaps

Inspecting `components/landing/PlatformToolsSection.tsx:1-283` reveals five structural & accessibility gaps:

1. **Legacy 2-Column List + Frame Layout (`PlatformToolsSection.tsx:175-280`):**
   - Renders a 4-column stack of 6 large vertical buttons on top of an 8-column screenshot box. On mobile (`375×667`), the 6 stacked buttons occupy `~520px` before the user even sees a screenshot, pushing the preview completely below the fold.
   - On desktop, it does not use a horizontal 6-panel expanding gallery (`flex-grow` expansion with collapsed rotated 90° vertical strips + `+`).
2. **Zero ARIA Accordion/Disclosure Semantics (`PlatformToolsSection.tsx:182-214`):**
   - Buttons have no `aria-expanded`, no `aria-controls`, no associated `role="region"` + `aria-labelledby`, and no ArrowLeft/ArrowRight/ArrowUp/ArrowDown/Home/End keyboard navigation.
3. **Un-dimensioned Eager Images (`PlatformToolsSection.tsx:243-248`):**
   - `<img src={current.screenshot} />` lacks `loading="lazy"`, `decoding="async"`, and explicit `width` / `height` attributes (causing layout shift and eager loading of off-screen assets).
4. **Hardcoded URLs & Raw Hex Colors (`PlatformToolsSection.tsx:50-129, 186-277`):**
   - Tool preview URLs hardcode `https://dynamicqr.co/...` instead of using `formatShortUrl()` for short-link previews, and styling uses hardcoded `#11140F` / `#34D399` / `#F4F6F2` instead of semantic tokens.
5. **No Motion Module or Auto-Scroll on Mobile (`PlatformToolsSection.tsx:142-145`):**
   - Switching tools snaps abruptly without `lib/motion.ts` (`expand()` / `collapse()`) and does not scroll an opened mobile accordion panel into view.

---

## I.2 Database & Prisma Schema Changes

None required.

---

## I.3 Shared Types, Services & Validation Schemas

Create `lib/landing/platformTools.ts` with a Zod-validated typed registry of all 6 platform tools (including explicit intrinsic screenshot dimensions measured from `public/images/tool-*`):

```ts
import { z } from 'zod';

export const PlatformToolIdSchema = z.enum([
  'storefront',
  'vcard',
  'mailing',
  'shortener',
  'wifi',
  'pages',
]);
export type PlatformToolId = z.infer<typeof PlatformToolIdSchema>;

export const PlatformToolSpecSchema = z.object({
  id: PlatformToolIdSchema,
  indexLabel: z.string().regex(/^0[1-6]$/),
  name: z.string().min(3).max(48),
  shortLabel: z.string().min(3).max(24), // Shown vertically on collapsed desktop strip
  shortDesc: z.string().min(10).max(120),
  headline: z.string().min(10).max(120),
  badgeLabel: z.string().min(3).max(28),
  addressBar: z.string().min(3),
  demoSlug: z.string().min(2),
  demoKind: z.enum(['root', 'wifi', 'storefront', 'vcard', 'mailing', 'page']),
  screenshot: z.string().startsWith('/images/'),
  screenshotAlt: z.string().min(10),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  objectPosition: z.enum(['object-top', 'object-center']),
  objectFit: z.enum(['object-cover', 'object-contain']),
});

export type PlatformToolSpec = z.infer<typeof PlatformToolSpecSchema>;
```

- At module load / unit test time, validate `PLATFORM_TOOLS` (`z.array(PlatformToolSpecSchema).length(6).parse(PLATFORM_TOOLS)`) and verify every referenced file exists in `public/images/`.

---

## I.4 API Routes & Server Actions

None required (pure static client showcase invoking `onOpenWorkspace(tool.id)` callback to deep-link into the relevant workspace tab).

---

## I.5 UI Components, Responsive Mobile-First Spec & Accessibility

### Refactor `components/landing/PlatformToolsSection.tsx`

#### Desktop Layout (`lg:` `>=1024px` — 6-Panel Horizontal Expanding Gallery)
- **Container:** `hidden lg:flex w-full h-[540px] gap-2.5 items-stretch` (no horizontal overflow; fixed balanced height eliminates CLS during panel expansion).
- **Each Panel (`<div key={tool.id} className="...">`):**
  - **Expanded panel (`active`):** `flex-[6_1_0%] min-w-0 rounded-3xl border border-brand/40 bg-surface-1 shadow-sm overflow-hidden flex flex-col transition-[flex-grow] duration-[var(--motion-slow)] ease-[var(--ease-standard)]`.
  - **Collapsed strip (`!active`):** `flex-[0_0_68px] xl:flex-[0_0_76px] rounded-3xl border border-border bg-surface-2 hover:bg-surface-3 overflow-hidden transition-[flex-grow,background-color] duration-[var(--motion-slow)] ease-[var(--ease-standard)]`.
  - **Collapsed Trigger Button:** Full-height `<button>` filling the strip:
    - Top: `01`..`06` mono index + tool icon (`w-4 h-4`).
    - Middle: Vertical rotated label (`[writing-mode:vertical-rl] rotate-180 text-sm font-semibold tracking-tight text-foreground whitespace-nowrap`) showing `tool.shortLabel`.
    - Bottom: `+` icon (`Plus`, rotates cleanly or swaps when active) inside a `36×36` token circle.
    - Clicking OR focusing (`onFocus` only when triggered via keyboard/explicit tab—never hijacking mouse hover unexpectedly, with `onClick` + `Enter`/`Space` as primary activation and optional `onFocus` expanding so Tab-walk reveals each panel cleanly!).
  - **Expanded Region (`role="region"` `id={panelId}` `aria-labelledby={triggerId}`):**
    - Top header bar with tool icon, `tool.name`, `tool.badgeLabel`, and `formatShortUrl()` / address pill.
    - Crisp framed screenshot (`<img src={tool.screenshot} alt={tool.screenshotAlt} width={tool.width} height={tool.height} loading="lazy" decoding="async" />`) inside an `overflow-hidden` stage.
    - Bottom strip with live scannable QR (`MemoizedQRCode`), `tool.headline`, and `"Open in Workspace"` CTA (`min-h-[44px] bg-brand text-brand-foreground`).

#### Mobile & Tablet Layout (`<lg`, `320px–1023px` — Vertical Accordion)
- **Container:** `flex flex-col gap-2.5 lg:hidden`.
- **Each Item:**
  - Trigger `<button id={mobileTriggerId} aria-expanded={active} aria-controls={mobilePanelId}>`:
    - `min-h-[56px] w-full px-4 py-3 flex items-center justify-between gap-3 text-left`
    - Left: tool icon badge + `tool.name` + 1-line `tool.shortDesc` (when collapsed).
    - Right: `+` icon rotating `45deg` when expanded (`transition-transform duration-[var(--motion-fast)]`).
  - Collapsible Panel (`<div ref={setPanelRef} id={mobilePanelId} role="region" aria-labelledby={mobileTriggerId} className="grid transition-[grid-template-rows] duration-[var(--motion-base)] ease-[var(--ease-standard)]">`):
    - Controlled via `lib/motion.ts` `expand(el)` (`gridTemplateRows: '1fr'`) and `collapse(el)` (`gridTemplateRows: '0fr'`), with inner `<div className="overflow-hidden">`.
    - Inside: responsive `aspect-[16/10]` lazy-loaded image with explicit `width`/`height`, concise headline, and full-width `min-h-[44px]` `"Open in Workspace"` CTA.
  - **Auto-Scroll into View:** When a user taps a collapsed item on mobile, after the `grid-template-rows` transition starts (`requestAnimationFrame`), call `itemRef.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' })` so the expanded preview is immediately framed in the viewport (never scrolled off-screen above/below).

#### Keyboard & ARIA Matrix (Desktop + Mobile)
- Trigger attributes: `type="button"`, `id={triggerId}`, `aria-expanded={isActive}`, `aria-controls={panelId}`.
- Panel attributes: `id={panelId}`, `role="region"`, `aria-labelledby={triggerId}`, `hidden={!isActive}` on desktop collapsed strips (or `inert` / `aria-hidden="true"` so screen readers & Tab skip hidden expanded contents).
- `onKeyDown` on triggers:
  - Desktop horizontal gallery: `ArrowRight` → focus & expand next panel (wrapping); `ArrowLeft` → previous; `Home` → first; `End` → last.
  - Mobile vertical accordion: `ArrowDown` → focus next trigger; `ArrowUp` → previous; `Home` → first; `End` → last; `Enter`/`Space` → toggle expand.
- Reduced motion: `prefers-reduced-motion: reduce` disables flex/grid transitions (`0.01ms` via `app/globals.css:78-87`) and uses `behavior: 'auto'` for `scrollIntoView`.

---

## I.6 Verification & Test Plan

1. **Unit Tests (`tests/platform-tools.test.ts`):**
   - Validate `PLATFORM_TOOLS` against `PlatformToolSpecSchema` (6 items, valid dimensions, every image file exists on disk under `public/images/`).
   - Assert zero competitor names and zero unverified claims inside `lib/landing/platformTools.ts` and `components/landing/PlatformToolsSection.tsx`.
2. **Playwright E2E (`e2e/platform-tools-gallery.spec.ts`):**
   - **Desktop (`1280×800`):**
     - Assert 6 panel triggers exist; panel 1 has `aria-expanded="true"` and computed `width > 500px`, while panels 2–6 have `aria-expanded="false"` and computed `width <= 84px`.
     - Press `ArrowRight` on panel 1 trigger → panel 2 receives focus, `aria-expanded="true"`, expands to `>500px`, and panel 1 collapses to `<=84px`.
     - Press `End` → panel 6 expands; press `Home` → panel 1 expands.
     - Assert every `<img>` inside `#tools` has `loading="lazy"`, non-zero `width` and `height` HTML attributes, and `naturalWidth > 0` when active.
   - **Mobile (`375×667`):**
     - Assert vertical accordion renders (desktop horizontal gallery hidden).
     - Click panel 3 trigger → `aria-expanded="true"`, `role="region"` becomes visible, computed `grid-template-rows` resolves to `> 0px`, element scrolls into viewport, and `document.documentElement.scrollWidth <= 375`.

---

## I.7 Commit Strategy

1. `feat(landing): add Zod-validated PLATFORM_TOOLS catalog with explicit image dimensions` (`lib/landing/platformTools.ts`, `tests/platform-tools.test.ts`)
2. `feat(landing): transform PlatformToolsSection into 6-panel expanding gallery (desktop) and animated accordion (mobile)` (`components/landing/PlatformToolsSection.tsx`)
3. `test(e2e): add desktop keyboard gallery and mobile accordion Playwright specs for PlatformToolsSection` (`e2e/platform-tools-gallery.spec.ts`)

---

# Workstream K — Industry Playbooks & Live Routing Simulator

## K.1 Current State & Audited Gaps

Inspecting `components/landing/IndustryPlaybooksSection.tsx`, `lib/routing/resolveRule.ts`, `lib/routing/evaluate.ts`, and `app/links/[id]/page.tsx` reveals eight gaps:

1. **Unverified Hardcoded Marketing Metrics (`components/landing/IndustryPlaybooksSection.tsx:69-70, 123-126, 150-151`):**
   - Line 70: `kpiValue: '$1,800/yr'` ("Reprint Savings")
   - Line 124: `kpiValue: '94.2%'` ("Re-engagement")
   - Line 126: `assuranceValue: '12,000+ live scans'`
   - Line 151: `kpiValue: '+38%'` ("Install Lift")
   - All four are invented, unverified claims and must be completely removed.
2. **Bloated Mobile Height (~2.2vh at `375×667`) (`IndustryPlaybooksSection.tsx:191-365`):**
   - Renders a 2×2 card grid (`~240px`), full narrative + 3 tall vertical step cards + 4 tool cards + KPI strip + full QR pedestal card (`~1,480px` total height at `375px`). Must fit cleanly in a compact 1-screen stage (`<=1.2vh`, i.e., `<=800px` at `375×667`).
3. **Static Fake Steps & QR Encoding Raw Target (`IndustryPlaybooksSection.tsx:258-277, 338`):**
   - Does NOT call `resolveRule()` (`lib/routing/resolveRule.ts`).
   - QR code on line 338 encodes `current.mockTarget` instead of the permanent short link via `formatShortUrl()`, contradicting the core DynamicQR value proposition (the QR & short link stay static while the routed destination changes!).
4. **No Interactive Routing Simulator:**
   - Users cannot scrub time (`00:00–24:00`), switch packaging batch/market, scrub event phases (`Before / During / After`), or test OOH city/flight + device OS.
5. **`resolveRule()` Missing Phase/Batch/City Dimensions & Edge-Case Tests (`lib/routing/resolveRule.ts:5-88`, `tests/routing-rule.test.ts`):**
   - Current `RoutingRule.match` only supports `device`, `hours`, and `countries`. It lacks `minuteOfDay` precision (`0..1439` for smooth 15-min scrubbing), `phase` (`before | during | after`), `batch` / `market`, and `city` / `flight` dimensions needed by the 4 industry playbooks and `/links/[id]` simulator.
   - `tests/routing-rule.test.ts` does not test exact boundary hours (`hour === start` inclusive, `hour === end` exclusive), midnight-wrap boundaries (`23:59`, `00:00`, `03:59`, `04:00`), full-day `[x, x]`, overlapping rule priority, or minute precision.
6. **No Build-Time Validated Playbook Config:**
   - `INDUSTRIES` is an untyped inline array inside `IndustryPlaybooksSection.tsx:46-155`.
7. **Not Reused in `/links/[id]` (`app/links/[id]/page.tsx:141-167`):**
   - `app/links/[id]/page.tsx` currently renders a static read-only `<ul>` of routing rules with zero interactive simulation capability (needed by Workstream S2).
8. **No `IntersectionObserver` Optional Auto-Play with Reduced-Motion Guard:**
   - No subtle demo auto-sweep when visible on screen, nor automatic pause on user interaction / `prefers-reduced-motion: reduce`.

---

## K.2 Database & Prisma Schema Changes

None required (`RoutingRule.conditions` in `prisma/schema.prisma:71` is already `Json`, and the simulator adapts `StoredRoutingRule[]` from `QrLink.routingRules` into pure `RoutingRule[]` via an adapter function).

---

## K.3 Shared Types, Services & Validation Schemas

### 1. Extend `lib/routing/resolveRule.ts` (Backward-Compatible Pure Engine)
```ts
export type DevicePlatform = 'ios' | 'android' | 'desktop';
export type EventPhase = 'before' | 'during' | 'after';

export interface RoutingRuleMatch {
  device?: DevicePlatform | 'any';
  /** Hour range [startHour, endHour) in 0..24; supports overnight wrap e.g. [22, 4). */
  hours?: [number, number];
  /** Minute-of-day range [startMin, endMin) in 0..1440; takes precedence over hours when set. */
  minutes?: [number, number];
  /** ISO 3166-1 alpha-2 country codes, uppercase */
  countries?: string[];
  /** Optional city / metro code (e.g. 'LAGOS', 'LONDON', 'NYC') */
  cities?: string[];
  /** Optional campaign phase ('before' | 'during' | 'after') */
  phase?: EventPhase;
  /** Optional batch/market tag (e.g. 'us-lot-a', 'eu-lot-b', 'ng-retail') */
  batch?: string;
}

export interface RoutingRule {
  id: string;
  priority?: number; // Higher priority evaluated first when present; ties preserve declaration order
  label: string;
  destination: string;
  previewTitle?: string;
  previewSubtitle?: string;
  previewBadge?: string;
  match?: RoutingRuleMatch;
}

export interface ScanContext {
  device: DevicePlatform;
  /** Hour of day 0..23 (or fractional hour; 24 wraps to 0) */
  hour: number;
  /** Optional exact minute of day 0..1439 (defaults to Math.floor(hour * 60) % 1440) */
  minuteOfDay?: number;
  country?: string;
  city?: string;
  phase?: EventPhase;
  batch?: string;
}
```
- **Deterministic Window Rules:**
  - Normalize `minuteOfDay`: `const m = ((Math.floor(ctx.minuteOfDay ?? ctx.hour * 60) % 1440) + 1440) % 1440;`
  - Convert `hours: [s, e]` to minutes `[s * 60, e * 60]` (treating `e === 24` as `1440`; `s === e` matches all 24 hours).
  - If `start < end`: matches `m >= start && m < end` (`start` inclusive, `end` strictly exclusive).
  - If `start > end` (midnight wrap, e.g. `[22*60, 4*60]`): matches `m >= start || m < end`.
  - **Priority & Overlap Resolution:** Stable-sort by `(b.priority ?? 0) - (a.priority ?? 0)` so explicit higher priority wins, and equal-priority overlaps deterministically resolve to the first declared rule.
- **Prisma `StoredRoutingRule` → `RoutingRule` Adapter (`lib/routing/toSimulatorRules.ts`):**
  - Maps `QrLink.routingRules` (`conditions: RuleCondition[]` from `lib/routing/types.ts`) into `RoutingRule[]` for Workstream S2 (`/links/[id]`), converting `schedule` (`startTime` / `endTime` `"HH:mm"`), `timeRange` (`startHour` / `endHour`), `device`, and `country` conditions accurately.

### 2. Build-Time Validated Playbook Config (`lib/routing/playbooks.ts`)
- Define Zod schemas `PlaybookConfigSchema` and `PLAYBOOKS` array (`hospitality`, `packaging`, `events`, `ooh`) validated immediately with `PlaybookCatalogSchema.parse(...)`:
  - **Hospitality (`hospitality`):**
    - Permanent short code: `bistro-tbl` (rendered via `formatShortUrl({ code: 'bistro-tbl' })`)
    - Simulator control: `00:00–24:00` `<input type="range" min={0} max={1425} step={15} />` + animated playhead bar showing color-coded daypart segments:
      - `06:00–11:00` → Breakfast Menu (`https://bistro.example/breakfast`)
      - `11:00–15:00` → Lunch Specials (`https://bistro.example/lunch`)
      - `15:00–19:00` → Happy Hour (`https://bistro.example/happy-hour`)
      - `19:00–22:00` → Dinner Tasting (`https://bistro.example/dinner`)
      - `22:00–02:00` → Late-Night Bar (`https://bistro.example/late-bar`) *(overnight midnight wrap)*
      - Fallback (`02:00–06:00`) → Online Reservations (`https://bistro.example/book`)
  - **Packaging & CPG (`packaging`):**
    - Permanent short code: `lot-7412`
    - Simulator control: Batch/Market segmented selector (`US · Lot A`, `EU · Lot B`, `NG · Retail`, `JP · Import`) + Device toggle (`iOS` / `Android`), routing to regional compliance PDFs, warranty registration, or mobile quickstart.
  - **Conferences & Events (`events`):**
    - Permanent short code: `summit-26`
    - Simulator control: 3-stop phase scrubber (`Before` | `During` | `After`) switching the same lanyard QR between Ticket Check-In, Live Stage Schedule, and Speaker Slides & Feedback.
  - **Billboards & OOH (`ooh`):**
    - Permanent short code: `metro-ooh`
    - Simulator control: City/Flight selector (`Lagos · Morning`, `London · Evening`, `NYC · Weekend`) + Device OS toggle (`iOS` | `Android` | `Desktop`) demonstrating native App Store vs Google Play vs localized city landing page.
- **Zero Unverified Metrics Guard:** `PlaybookConfigSchema` intentionally omits `kpiValue`/`kpiLabel` fields; instead, each playbook exposes factual `capabilities: string[]` (e.g., `"Single printed code"`, `"HTTP 307 redirect"`, `"Editable anytime"`).

---

## K.4 API Routes & Server Actions

None required for landing playbooks (100% pure deterministic client evaluation via `resolveRule()`).  
For `/links/[id]` (`app/links/[id]/page.tsx`, Workstream S2), the server component already fetches `link.routingRules` (`lines 32-38`) and passes `rules={toSimulatorRules(link.routingRules)}`, `shortUrl`, and `fallbackUrl={link.destinationUrl}` directly as props to `<RoutingSimulator>`.

---

## K.5 UI Components, Responsive Mobile-First Spec & Accessibility

### 1. Reusable `<RoutingSimulator>` (`components/routing/RoutingSimulator.tsx`)
- **Props:**
  ```ts
  export interface RoutingSimulatorProps {
    shortUrl: string;
    fallbackUrl: string;
    rules: RoutingRule[];
    mode: 'time' | 'batch' | 'phase' | 'ooh' | 'link_custom';
    initialContext?: Partial<ScanContext>;
    autoPlayWhenVisible?: boolean; // Optional landing demo sweep; forced false if reduced motion
    compact?: boolean;
  }
  ```
- **Single Card Stage Architecture:**
  - **Left/Top Interactive Controls:**
    - `mode === 'time'` or `'link_custom'` (when time rules exist): `<input type="range" min={0} max={1425} step={15} aria-label="Simulate time of day" aria-valuetext="14:30 (2:30 PM)" />` paired with a 24-hour segmented timeline bar and moving playhead (`transform: translateX(...)`), plus play/pause toggle (`min-w-[44px] min-h-[44px]`).
    - `mode === 'batch'`: accessible radio group (`role="radiogroup"`) of Batch/Market chips.
    - `mode === 'phase'`: 3-step phase scrubber (`Before` / `During` / `After`) backed by `<input type="range" min={0} max={2} step={1} />` + clickable phase buttons (`min-h-[44px]`).
    - `mode === 'ooh'`: City/Flight chip group + Device OS toggle (`iOS`, `Android`, `Desktop`).
    - `mode === 'link_custom'` (on `/links/[id]`): dynamically renders only the controls relevant to the link's actual rules (time slider if any rule has `hours`/`minutes`, device toggle if any rule has `device`, country select if any rule has `countries`).
  - **Right/Bottom Live Phone Mock + Unchanged Short Link Anchor:**
    - Displays the **permanent short link pill** (`formatShortUrl`) + small scannable QR (`QRCodeSVG value={shortUrl}`) with an explicit lock/unchanged indicator (`"Same printed QR"` — never re-renders or mutates when controls move!).
    - Displays a sleek token-styled **Phone Screen Mock** that updates instantaneously (`aria-live="polite"`) showing:
      - Matched rule badge (`"Active rule: Lunch Specials"` or `"Fallback destination"`)
      - Live destination URL (`resolution.destination`, truncated safely)
      - Contextual destination preview card (`previewTitle`, `previewSubtitle`, action pill).
- **Auto-Play with `IntersectionObserver` + Reduced Motion:**
  - When `autoPlayWhenVisible={true}` and `!prefersReducedMotion()`, an `IntersectionObserver` (`threshold: 0.45`) starts a gentle 1.8s interval advancing the scrubber across rules while visible, pausing immediately when scrolled out of view OR on first pointer/keyboard interaction (`userInteractedRef.current = true`), with an explicit Pause/Play button for WCAG 2.2.2 compliance.

### 2. Compact `<IndustryPlaybooksSection>` (`components/landing/IndustryPlaybooksSection.tsx`)
- **Height Budget at `375×667` (`<=1.2vh` = `<=800px`):**
  - Compact section padding `py-10 lg:py-16`.
  - Compact header: eyebrow + concise H2 + 1-line subtitle (`~96px`).
  - **Horizontally Scrollable `role="tablist"` Chip Selector (`~52px`):**
    - `flex items-center gap-2 overflow-x-auto pb-1 snap-x` with 4 pill tabs (`Hospitality`, `Packaging`, `Events`, `Billboards & OOH`), each `min-h-[44px] shrink-0 whitespace-nowrap`, `role="tab"`, `aria-selected`, `aria-controls={panelId}`, ArrowLeft/ArrowRight/Home/End keyboard navigation.
  - **Single Card Stage (`role="tabpanel"`, `~520px` on mobile):**
    - 1-line playbook headline (`text-lg sm:text-2xl font-bold`) + `<RoutingSimulator compact />` (scrubber/chips + live phone mock + unchanging short URL pill).
  - **Total section height at `375×667`:** `~700px` (`~1.05vh`, strictly `<= 1.2vh`!).

### 3. `/links/[id]` Integration (`app/links/[id]/page.tsx`)
- Under `"Dynamic Routing Rules"` (`lines 141-167`), mount `<RoutingSimulator mode="link_custom" shortUrl={shortUrl} fallbackUrl={link.destinationUrl} rules={toSimulatorRules(link.routingRules)} />` whenever `link.routingRules.length > 0` (and show an interactive test preview even with 0 rules so owners can verify fallback resolution).

---

## K.6 Verification & Test Plan

1. **Unit Tests (`tests/routing-rule.test.ts` — expand existing suite):**
   - Midnight wrap `[22, 4]`: matches `22:00`, `23:59`, `00:00`, `03:59`; does NOT match `04:00` or `21:59`.
   - Exact boundaries `[11, 15]`: matches `11:00` (inclusive), `14:59`; does NOT match `10:59` or `15:00` (exclusive).
   - Full-day `[0, 0]` and `[6, 6]`: matches any hour.
   - Overlapping rules: explicit higher `priority` wins; equal priority deterministically picks first declared rule.
   - Minute-level scrubbing: `minutes: [690, 900]` (`11:30–15:00`) matches `690` (`11:30`) and rejects `689` (`11:29`) and `900` (`15:00`).
   - Packaging `batch`, Events `phase`, OOH `city` + `device` matching + fallback when unmatched.
   - `toSimulatorRules()` correctly adapts Prisma `StoredRoutingRule[]` (`schedule`, `timeRange`, `device`, `country`).
   - Playbook catalog validation test: `PlaybookCatalogSchema.parse(PLAYBOOKS)` passes; source file contains ZERO occurrences of `$1,800`, `94.2%`, `+38%`, `12,000+`.
2. **Playwright E2E (`e2e/industry-playbooks.spec.ts`):**
   - At `375×667`: assert `#industries` bounding box height `<= 667 * 1.2` (`<= 800px`), `scrollWidth <= 375`, and `role="tablist"` has 4 `role="tab"` chips.
   - Drag/set Hospitality time slider to `9:00` (`540`), `13:00` (`780`), `23:30` (`1410`) → assert phone mock destination changes (`breakfast` → `lunch` → `late-bar`) while `[data-testid="simulator-short-url"]` text remains **identical** across all changes.
   - Switch tabs via `ArrowRight` key → Packaging batch selector, Events Before/During/After scrubber, and OOH city/OS selector all update phone mock live.
   - Under `page.emulateMedia({ reducedMotion: 'reduce' })`: assert auto-play does NOT advance the slider after 2.5 seconds.
   - On `/links/[id]` (authenticated user with routing rules): assert `<RoutingSimulator>` renders and resolves real link rules.

---

## K.7 Commit Strategy

1. `feat(routing): extend resolveRule with minute precision, phase/batch/city matching, priority stability, and Prisma adapter` (`lib/routing/resolveRule.ts`, `lib/routing/toSimulatorRules.ts`, `tests/routing-rule.test.ts`)
2. `feat(routing): add build-validated PLAYBOOKS config and reusable RoutingSimulator component` (`lib/routing/playbooks.ts`, `components/routing/RoutingSimulator.tsx`)
3. `feat(landing): rebuild IndustryPlaybooksSection as compact 1-screen simulator stage without unverified metrics` (`components/landing/IndustryPlaybooksSection.tsx`)
4. `feat(links): embed RoutingSimulator into /links/[id] detail page` (`app/links/[id]/page.tsx`)
5. `test(e2e): add Playwright playbook simulator, reduced-motion, and height-budget tests` (`e2e/industry-playbooks.spec.ts`)

---

# Workstream O — Unified Site Modals & Geolocation Removal

## O.1 Current State & Audited Gaps

Inspecting `components/EntryPromoModal.tsx`, `lib/modals/shouldShow.ts`, `lib/promos/modalLink.ts`, `components/AdminPromoManager.tsx`, `components/SiteVisitorTracker.tsx`, `components/MicroSaasTelemetryBeacon.tsx`, `components/ScanAnalyticsModal.tsx`, `lib/telemetry/clientGeo.ts`, and `app/api/telemetry/*` uncovers **nine concrete gaps**:

1. **Dummy Runtime Booleans Passed into `shouldShowSiteModal()` (`components/EntryPromoModal.tsx:106-119`):**
   - `timeOnPageMs: 1200`, `scrollDepthPct: 0`, `inputFocusedOrRecentlyTyped: false`, `createdLinkThisSession: false`, `dismissedAnyModalThisSession: false`, `shownThisSessionCount: 0` are all hardcoded constants! As a result, the modal can interrupt typing, fire after the visitor already created a link, or ignore session caps.
2. **No Unified `<SiteModal>` or `try_free` Variant (`components/EntryPromoModal.tsx:46-292`):**
   - Only a single-column `promo` dialog exists; there is no `try_free` variant, no exit-intent / scroll-depth trigger controller, and no 60/40 two-pane desktop card (`min(880px, 100vw - 48px)`).
3. **No Mobile Bottom Sheet Polish (`components/ui/dialog.tsx:157-161`, `EntryPromoModal.tsx:188-194`):**
   - `Dialog` renders a static drag-handle bar with NO swipe-down pointer gesture + spring snap-back/dismiss, NO `112px` mobile hero banner hidden at `<600px` viewport height, and NO `window.visualViewport` keyboard-aware adjustment when typing into the email input on iOS/Android.
4. **No Original Token-Only Inline SVG `<HeroArt>`:**
   - Zero bespoke vector artwork for `try_free` (tilted phone + QR + 3 destination chips + glow) or `promo` (tilted ticket + server-derived discount label + monospace code).
5. **Promo Modal Lacks Server Linkage, Countdown, and 200ms In-Place Cross-Fade (`EntryPromoModal.tsx:180-185, 225-288`, `app/api/promo/config/route.ts:9-38`):**
   - `GET /api/promo/config` does not call `evaluateLinkedPromoModal()` (`lib/promos/modalLink.ts`) or `quote()` (`lib/promos/quote.ts`), so a paused/expired promo code can still pop up, and fixed-dollar vs percent labels can drift!
   - `EntryPromoModal.tsx:225-288` swaps forms abruptly with no 200ms cross-fade, has no live countdown timer when `promoEndsAt` is set, and offers dual/inconsistent CTAs.
6. **Admin Live Preview Is a Hardcoded Fake Card (`components/AdminPromoManager.tsx:603-665`):**
   - Renders a custom dark div (`bg-[#0F120E]`) that does NOT match the real storefront modal, still hardcodes `{config.modal.discountPercent}% OFF`, displays `{frequencyDays}d cap`, and cannot preview desktop vs mobile or `try_free` vs `promo`.
7. **Zero First-Party Modal Event Logging:**
   - No `SiteModalEvent` Prisma table or `POST /api/modals/events` route exists to record `impression`, `dismiss`, `cta_click`, `email_submit`, or `copy_code`.
8. **Residual Geolocation Prompts & Cookie Endpoints (`components/ScanAnalyticsModal.tsx:22-25, 180-206, 298-310`, `lib/telemetry/clientGeo.ts`, `app/api/telemetry/visit/route.ts:74-111, 179-191`, `app/api/telemetry/microsaas-hit/route.ts:29-60, 158-179`):**
   - While `SiteVisitorTracker.tsx` and `MicroSaasTelemetryBeacon.tsx` removed `navigator.geolocation`, `ScanAnalyticsModal.tsx:298-310` STILL queries `navigator.permissions.query({ name: 'geolocation' })` on open and calls `getClientCoordinates()` (`navigator.geolocation.getCurrentPosition` in `lib/telemetry/clientGeo.ts`)!
   - `app/api/telemetry/visit` and `app/api/telemetry/microsaas-hit` still accept `clientLat`/`clientLng` and emit `dqr_pgeo`.
9. **No Playwright Geolocation Permission Assertion:**
   - No E2E test verifies that browsing landing, pricing, workspace, public QR pages (`/c/`, `/m/`, `/w/`), and analytics modal triggers **zero** browser geolocation permission requests.

---

## O.2 Database & Prisma Schema Changes

Add two additive models in `prisma/schema.prisma` (zero breaking changes to existing tables):

```prisma
// Unified Site Modal Config & First-Party Event Telemetry (Workstream O)
model SiteModalConfig {
  id                 String   @id @default(cuid())
  variant            String   @unique // 'promo' | 'try_free'
  status             String   @default("paused") // 'draft' | 'active' | 'paused'
  promoCodeId        String?  // Linked PromoCode.id (for variant == 'promo')
  badgeText          String   @default("")
  headline           String   @default("")
  bodyText           String   @default("")
  ctaText            String   @default("Claim Offer")
  ctaUrl             String   @default("/pricing")
  requireEmail       Boolean  @default(false)
  emailPlaceholder   String   @default("you@company.com")
  emailButtonText    String   @default("Unlock code")
  triggerKind        String   @default("delay") // 'manual' | 'delay' | 'scroll_depth' | 'exit_intent'
  triggerValue       Int      @default(4000)    // ms for delay/exit_intent, pct for scroll_depth
  audience           String   @default("anonymous") // 'anonymous' | 'authenticated' | 'all'
  includeRoutes      String[] @default([])
  excludeRoutes      String[] @default(["/pricing", "/newsletter", "/s/", "/page/"])
  cooldownDays       Int      @default(7)
  maxPerSession      Int      @default(1)
  updatedAt          DateTime @updatedAt
  createdAt          DateTime @default(now())

  @@index([variant, status])
}

model SiteModalEvent {
  id          String   @id @default(cuid())
  modalId     String   // SiteModalConfig.id or 'promo' | 'try_free'
  variant     String   // 'promo' | 'try_free'
  event       String   // 'impression' | 'dismiss' | 'cta_click' | 'email_submit' | 'copy_code'
  pathname    String
  device      String?  // 'mobile' | 'desktop'
  sessionId   String?
  promoCode   String?
  createdAt   DateTime @default(now())

  @@index([variant, event, createdAt])
  @@index([createdAt])
}
```

- **Zero-Downtime Backfill:** On first read in `GET /api/promo/config`, if `SiteModalConfig` has no `promo` row yet, hydrate defaults cleanly from legacy `AiCache(key='platform_promo_config')` and upsert on next admin save. Seed a `paused` default `try_free` row so admins can toggle it on immediately.

---

## O.3 Shared Types, Services & Validation Schemas

1. **Modal Event & Config Zod Schemas (`lib/modals/schema.ts`):**
   ```ts
   export const SiteModalEventInputSchema = z.object({
     modalId: z.string().min(1).max(64),
     variant: z.enum(['promo', 'try_free']),
     event: z.enum(['impression', 'dismiss', 'cta_click', 'email_submit', 'copy_code']),
     pathname: z.string().startsWith('/').max(200),
     promoCode: z.string().max(64).optional(),
     sessionId: z.string().max(64).optional(),
   });

   export const SiteModalAdminUpdateSchema = z.object({
     variant: z.enum(['promo', 'try_free']),
     status: z.enum(['draft', 'active', 'paused']),
     promoCodeId: z.string().nullable().optional(),
     badgeText: z.string().max(48).default(''),
     headline: z.string().max(120).default(''),
     bodyText: z.string().max(280).default(''),
     ctaText: z.string().max(40).default('Claim Offer'),
     ctaUrl: z.string().max(200).default('/pricing'),
     requireEmail: z.boolean().default(false),
     emailPlaceholder: z.string().max(80).default('you@company.com'),
     emailButtonText: z.string().max(32).default('Unlock code'),
     triggerKind: z.enum(['manual', 'delay', 'scroll_depth', 'exit_intent']),
     triggerValue: z.number().int().min(0).max(600_000),
     audience: z.enum(['anonymous', 'authenticated', 'all']),
     cooldownDays: z.number().int().min(1).max(90),
     maxPerSession: z.number().int().min(1).max(3),
   });
   ```
2. **Real Runtime State Tracker Hook (`lib/modals/useSiteModalRuntime.ts`):**
   - Tracks real live signals for `shouldShowSiteModal()` (eliminating every dummy boolean from `EntryPromoModal.tsx:106-119`):
     - `timeOnPageMs`: real elapsed `Date.now() - routeMountedAt` (reset on `pathname` change, paused while `document.visibilityState === 'hidden'`).
     - `scrollDepthPct`: real passive `scroll` listener computing `Math.min(100, Math.round(((scrollY + innerHeight) / scrollHeight) * 100))`.
     - `inputFocusedOrRecentlyTyped`: `true` whenever `document.activeElement` is `INPUT | TEXTAREA | SELECT | [contenteditable]` OR within `10_000ms` of last `keydown` / `input` event.
     - `createdLinkThisSession`: `sessionStorage.getItem('dqr_created_link_session') === '1'`, updated reactively via `window.addEventListener('dynamicqr-link-created', ...)` (dispatched by `<QuickCreate>` and `LinkForm`).
     - `dismissedAnyModalThisSession`: `sessionStorage.getItem('dqr_modal_dismissed_session') === '1'`.
     - `shownThisSessionCount`: parsed integer from `sessionStorage.getItem('dqr_modal_shown_count')`.
     - `lastDismissedAtMs`: per-modal signature timestamp from `localStorage.getItem('dqr_modal_dismissed_' + signature)`.
     - `isFinePointer`: `window.matchMedia('(pointer: fine)').matches`.
     - `saveDataEnabled`: `Boolean(navigator.connection?.saveData)`.
     - **Exit-intent detector (desktop pointer-fine only):** listens to `document.addEventListener('mouseout', e => { if (!e.relatedTarget && e.clientY <= 4) ... })` and only triggers when `shouldShowSiteModal()` returns `true` (`isFinePointer && timeOnPageMs >= minTimeOnPageMs`).
3. **Motion Extension (`lib/motion.ts`):**
   - Add `crossFadeSwap(outEl, inEl)` (200ms opacity transition respecting `prefersReducedMotion()`) and `springSnapBack(el, toY)` (for mobile sheet swipe-down gesture release/dismiss).

---

## O.4 API Routes & Server Actions

1. **Upgrade `GET /api/promo/config` (`app/api/promo/config/route.ts`):**
   - Loads both `SiteModalConfig` rows (`promo`, `try_free`) plus the linked `PromoCode` row (`promoCodeId` or matching `code`).
   - Evaluates the `promo` modal through `toPromoSpec()` + `evaluateLinkedPromoModal()` (`lib/promos/modalLink.ts`):
     - If linked promo is paused/expired/exhausted, returns `promoModal.eligible = false` and `status = 'paused'` so a stale promo **can never appear**.
     - Computes authoritative `discountLabel` (`"$1 OFF"` / `"40% OFF"`) and `promoEndsAt` ISO string directly from `quote()` + `PromoCode.expiresAt`.
   - Returns `{ banner, modals: { promo, try_free }, user: { loggedIn, tier, isPaidUser }, isPaidUser }` (preserving backward-compatible `modal` alias for `AnnouncementBar`).
2. **Add `POST /api/modals/events` (`app/api/modals/events/route.ts`):**
   - Public first-party telemetry endpoint (rate-limited 30 req/min/IP hash, drops `isBot(ua)`).
   - Validates payload with `SiteModalEventInputSchema`, strips query strings from `pathname`, derives `device` from `parseUserAgent(ua)`, writes to `prisma.siteModalEvent.create(...)`, returns `202 Accepted`.
3. **Admin Server Actions (`app/admin/actions.ts`):**
   - Add `adminSaveSiteModalConfig(input)` (validated via `SiteModalAdminUpdateSchema`, verifies admin via `verifyAdmin()`, upserts `SiteModalConfig`, writes audit log, revalidates `/` and `/pricing`).
   - Add `adminGetSiteModalStats(days: 7 | 30)` returning grouped counts (`impressions`, `dismissals`, `ctaClicks`, `emailSubmits`, `copyCodes`, conversion rate) per variant from `SiteModalEvent`.
4. **Geolocation Endpoint Hardening (`app/api/telemetry/visit/route.ts`, `app/api/telemetry/microsaas-hit/route.ts`):**
   - Remove `type === 'geo_update'` branch, remove `clientLat`/`clientLng` handling, remove `attachPrecisionGeoCookie` (`dqr_pgeo`), and rely strictly on server-side edge headers + IP lookup (`resolveGeo`) and optional explicit manual city pin if retained.
   - Delete `lib/telemetry/clientGeo.ts` entirely and remove all GPS/geolocation code from `components/ScanAnalyticsModal.tsx:22-25, 179-239, 298-310`.

---

## O.5 UI Components, Responsive Mobile-First Spec & Accessibility

### 1. `<HeroArt>` (`components/modals/HeroArt.tsx`)
- Pure inline SVG component (`viewBox="0 0 360 440"` desktop / `viewBox="0 0 360 112"` mobile banner crop) using **exclusively CSS token references** (`fill="hsl(var(--surface-2))"`, `stroke="hsl(var(--border))"`, `fill="hsl(var(--brand))"`, `fill="hsl(var(--foreground))"`, `fill="hsl(var(--muted-foreground))"` — ZERO hardcoded hex values):
  - **`variant="try_free"`:** Soft radial `hsl(var(--brand) / 0.18)` ambient glow, a tilted (`rotate(-6)`) vector phone silhouette framing a crisp crisp 7×7 geometric QR finder motif, and 3 floating destination chips (`Menu · 12:00`, `iOS App`, `vCard`) connected by subtle dotted vector paths.
  - **`variant="promo"`:** Ambient brand glow + tilted (`rotate(-4)`) perforated ticket card with scalloped side notches, server-derived bold discount label (`discountLabel`, e.g., `$1 OFF` or `40% OFF`), and monospace promo code badge (`promoCode`).

### 2. Unified `<SiteModal>` (`components/modals/SiteModal.tsx`)
- **Props:**
  ```ts
  export interface SiteModalProps {
    open: boolean;
    onClose: () => void;
    variant: 'promo' | 'try_free';
    config: ResolvedSiteModalPayload;
    preview?: boolean;          // When true, renders inline inside Admin preview frame (no portal/scrim lock)
    previewViewport?: 'desktop' | 'mobile';
    onEvent?: (event: SiteModalEventType) => void;
  }
  ```
- **O2 Desktop Two-Pane Card (`md:` `>=768px`):**
  - Mounted via `<Dialog bare mobileSheet={true} className="md:w-[min(880px,calc(100vw-48px))] md:max-w-none md:p-0">` so portal scrim (`bg-overlay/[0.72] backdrop-blur-sm z-[100]`) covers the entire viewport including sidebar and sticky header.
  - Single unified card — **never** a card nested inside another card.
  - `md:grid md:grid-cols-[60%_40%]` (60% content pane left, 40% `<HeroArt>` media pane right).
  - `44×44` glass-backed close button (`bg-overlay/55 backdrop-blur-md text-primary-foreground border border-border/40`) anchored `top-3 right-3` over the media pane (`z-20`, high contrast in both light and dark modes).
- **O3 Mobile Bottom Sheet (`<768px`):**
  - `max-h-[90dvh] rounded-t-3xl` bottom sheet with drag handle pill at top.
  - **Swipe-down spring dismiss:** Pointer listeners (`onPointerDown` / `onPointerMove` / `onPointerUp`) on the drag handle & banner area track `deltaY > 0`; dragging `> 96px` or velocity `> 0.6px/ms` triggers `onClose()`; otherwise calls `springSnapBack(panelEl, 0)` from `lib/motion.ts`.
  - **112px Top Banner (`h-[112px]`):** Renders compact `<HeroArt variant={variant} compact />`, automatically hidden via `@media (max-height: 599px)` (`max-h-banner-hide` utility) so content + CTA never get crushed on short screens (`320×568` or landscape).
  - **Keyboard-Aware (`window.visualViewport`):** Listens to `visualViewport.addEventListener('resize', ...)` while open and dynamically adjusts `maxHeight: `${Math.floor(vv.height * 0.92)}px`` and bottom offset so focusing the email input never hides the submit CTA beneath the iOS/Android software keyboard.
  - **Sticky Footer:** Primary CTA stays pinned in `Dialog`'s sticky bottom bar (`pb-[calc(0.875rem+env(safe-area-inset-bottom))]`).
- **O5 `try_free` Variant Content:**
  - Eyebrow (`"No account required"`), headline (`"Create 5 live links & QR codes free"`), 3 crisp benefit bullets, single primary CTA `"Try it free now"` (scrolls/opens `<QuickCreate>` and focuses URL input) + subtle `"Maybe later"` dismiss link.
- **O6 `promo` Variant Content:**
  - Server-derived badge + optional live countdown pill (`"Ends in 2d 14h 22m"`, ticking every 1s/60s from `promoEndsAt`; auto-closes modal if countdown hits `0`).
  - Zero `Cooldown:` or internal metadata text leaked anywhere!
  - **Single Primary CTA:**
    - If `requireEmail === false`: single primary button (`ctaText`, e.g. `"Claim $1 OFF"`) linking to `/pricing?promo=${code}` (plus subtle copy-code button inside ticket art).
    - If `requireEmail === true`: email input + single submit button; on submit, executes `crossFadeSwap()` (`200ms` in-place cross-fade via `lib/motion.ts`) to a compact in-place success block showing `"Code unlocked"`, one-click copy button, and `"Apply at Pricing"` CTA.

### 3. `<SiteModalController>` (`components/modals/SiteModalController.tsx`)
- Replaces `<EntryPromoModal />` in `app/layout.tsx:97` (keep `components/EntryPromoModal.tsx` as a thin re-export wrapper for any legacy imports, ensuring zero `Cooldown:` strings).
- Evaluates `shouldShowSiteModal()` using live `useSiteModalRuntime()` state:
  - Priority order: active eligible `promo` modal > active eligible `try_free` modal; never shows more than 1 modal per session (`dismissedAnyModalThisSession` / `shownThisSessionCount`).
  - Logs `impression`, `dismiss`, `cta_click`, `email_submit`, `copy_code` via `navigator.sendBeacon('/api/modals/events', ...)` / `fetch(..., { keepalive: true })`.

### 4. O8 Admin Live Preview (`components/AdminPromoManager.tsx`)
- Replace the hardcoded dark preview div (`lines 603-665`) with the **real `<SiteModal preview previewViewport={previewMode} variant={editingVariant} config={livePreviewPayload} />`** component!
- Add:
  - Variant selector tabs: `Promo Offer Modal` | `Try Free Modal`
  - Viewport preview toggle: `Desktop (60/40)` | `Mobile Sheet (375px)`
  - Linked `PromoCode` dropdown (auto-deriving `discountLabel` & `promoEndsAt` from the selected DB promo code—removing the disconnected `discountPercent` manual number box!)
  - Trigger rule controls (`delay`, `scroll_depth`, `exit_intent`) + live first-party funnel metrics strip (`Impressions · Clicks · Email Captures · CTR`) loaded from `adminGetSiteModalStats(30)`.

---

## O.6 Verification & Test Plan

1. **Unit Tests (`tests/site-modal.test.ts` — extend existing file):**
   - Verify `shouldShowSiteModal()` with `try_free` exit-intent (pointer-fine only), `scroll_depth`, `inputFocusedOrRecentlyTyped`, `createdLinkThisSession`, `dismissedAnyModalThisSession`, and expired/paused linked promo suppression.
   - Static source scan across ALL of `app/`, `components/`, `lib/`: assert **ZERO** occurrences of `navigator.geolocation`, `getClientCoordinates`, `dqr_pgeo`, or `Cooldown:`.
   - Assert `HeroArt.tsx` contains zero raw hex color codes (`/#[0-9a-fA-F]{3,8}/`).
2. **API Integration Tests (`tests/modal-events-api.test.ts`):**
   - `GET /api/promo/config` suppresses promo modal when linked `PromoCode.active === false` or `expiresAt < now`, and emits server-built `"$1 OFF"` for fixed promos.
   - `POST /api/modals/events` persists valid event, rejects unknown event enum with `400`, and ignores bot UAs.
3. **Playwright E2E (`e2e/site-modals-and-geo.spec.ts`):**
   - **O9 Geolocation Permission Zero-Invocation Test:**
     - Before navigation, inject `page.addInitScript` monkey-patching `navigator.geolocation.getCurrentPosition`, `navigator.geolocation.watchPosition`, and `navigator.permissions.query` (when `name === 'geolocation'`) to set `window.__geoCalled = true`.
     - Visit `/`, `/pricing`, `/#workspace`, a public `/c/[slug]`, `/m/[slug]`, `/w/[slug]`, and open `ScanAnalyticsModal`.
     - Assert `await page.evaluate(() => window.__geoCalled)` is strictly `undefined` on every single route!
   - **Desktop (`1280×800`) Modal Test:** Verify 2-pane 60/40 split width (`<= 880px`), scrim z-index above header/sidebar, 44px close button over media pane, single CTA, email submit triggers in-place success block without page jump, ESC closes and restores focus.
   - **Mobile (`375×667` & `320×568`):** Verify bottom sheet `max-h-[90dvh]`, drag handle present, `112px` banner visible at `375×667` and hidden at `320×568` (`<600px` tall), sticky footer visible, swipe-down pointer gesture dismisses modal.
   - **Runtime Suppression Test:** Type inside QuickCreate URL input → wait past delay trigger → assert modal does NOT open while typing or after creating a link.

---

## O.7 Commit Strategy

1. `feat(db): add SiteModalConfig and SiteModalEvent Prisma models` (`prisma/schema.prisma`)
2. `feat(modals): add SiteModal schemas, real runtime state hook, and crossFade/springSnapBack motion helpers` (`lib/modals/schema.ts`, `lib/modals/useSiteModalRuntime.ts`, `lib/motion.ts`)
3. `feat(modals): build token-only HeroArt, unified SiteModal (promo + try_free), and SiteModalController` (`components/modals/HeroArt.tsx`, `components/modals/SiteModal.tsx`, `components/modals/SiteModalController.tsx`, `components/EntryPromoModal.tsx`, `app/layout.tsx`)
4. `feat(api,admin): link promo modal to quote(), log first-party modal events, and embed live SiteModal preview in AdminPromoManager` (`app/api/promo/config/route.ts`, `app/api/modals/events/route.ts`, `app/admin/actions.ts`, `components/AdminPromoManager.tsx`)
5. `fix(privacy): remove all navigator.geolocation usage, clientGeo.ts, and GPS telemetry cookies` (`components/ScanAnalyticsModal.tsx`, `app/api/telemetry/visit/route.ts`, `app/api/telemetry/microsaas-hit/route.ts`, delete `lib/telemetry/clientGeo.ts`)
6. `test(modals): add unit, API, and Playwright modal + zero-geolocation assertions` (`tests/site-modal.test.ts`, `tests/modal-events-api.test.ts`, `e2e/site-modals-and-geo.spec.ts`)

---

# Workstream Q — Anonymous Quick-Create & Claim Lifecycle

## Q.1 Current State & Audited Gaps

Inspecting `components/WorkspaceLocked.tsx`, `app/page.tsx`, `app/api/anon/*`, `lib/anon/quickCreate.ts`, `components/AuthModal.tsx`, `app/auth-actions.ts`, `prisma/schema.prisma`, and `app/id/[shortCode]/route.ts` exposes **ten critical production gaps (including one severe security bug)**:

1. **CRITICAL SECURITY BUG — Admin Login Hijacks Anonymous Visitor Links (`app/page.tsx:68-73`):**
   ```ts
   if (user && user.email.toLowerCase() === adminEmail) {
     await prisma.qrLink.updateMany({
       where: { userId: null },
       data: { userId: user.id },
     });
   }
   ```
   Because anonymous links are stored with `userId: null`, the moment the admin visits `/` while logged in, **every anonymous visitor's links in the database are permanently stolen into the admin's account**! This query MUST be scoped out (`anonymousOwnerId: null` and `deactivatedUserId: null`) or removed completely.
2. **Legacy `WorkspaceLocked.tsx` Blocks Anonymous Creation (`app/page.tsx:240`, `components/WorkspaceLocked.tsx:1-256`):**
   - Signed-out visitors see `WorkspaceLocked.tsx`, which only writes a localStorage draft, renders a watermarked `isPreviewProtected={true}` QR code, and forces account creation before generating a live short link or downloadable QR.
3. **No Dedicated `AnonymousOwner` Table or First-Class `QrLink` Fields (`prisma/schema.prisma:32-64`, `app/api/anon/links/route.ts:31, 87, 129`):**
   - Current stub abuses `QrLink.deactivatedUserId = 'anon:${sessionId}'`! This conflates deactivated accounts with anonymous sessions, prevents proper foreign-key cascading, lacks `expiresAt`, `ipHash`, `blockedAt`, `trackingJson`, `qrConfigJson`, and `idempotencyKey`.
4. **No Turnstile Bot Challenge, No URL Reputation Check, No Rate Limiting, No Idempotency (`app/api/anon/links/route.ts:61-162`):**
   - Anyone can script-spam `POST /api/anon/links` clearing cookies on each request, creating unlimited links pointing to phishing/malware URLs with zero IP rate limit, zero Turnstile verification, zero reputation screening, and zero idempotency deduplication on double-click retries.
5. **No Expiry Enforcement on Redirect (`app/id/[shortCode]/route.ts:44-56`):**
   - Redirect handler does not check `link.expiresAt` or `link.blockedAt` / `anonymousOwner.blockedAt`.
6. **No Claim Flow in `AuthModal.tsx` (`components/AuthModal.tsx:35-39`):**
   - Logging in or signing up immediately closes the modal and never detects pending anonymous links, never calls `POST /api/anon/claim`, and never handles limit overflow (`existingLinks + anonLinks > maxLinks`).
7. **Missing Q1/Q2 UI Surface (`<QuickCreate>` + `"Your links"`):**
   - No desktop folder tabs / mobile segmented toggle (`Short link` | `QR code`), no 5-dot counter pill from `ENTITLEMENTS`, no attached 56px input+CTA bar, no `Add tracking` (`TrackingDialog`) integration, no `More options` disclosure (`Custom back-half` locked for anon / unlocked for authed, `Error correction` L/M/Q/H), no 4 QR swatches with live `evaluateQrScannability()` contrast warning, no in-place unwatermarked QR result + 512px PNG download + Edit/Tracking/Share, no `"Your links"` list with inline delete confirm + expiry pill + mobile sticky save bar.
8. **No Reusable Authenticated Mode (W1):**
   - `<QuickCreate>` must support `mode="anonymous" | "authenticated"` so Workstream W1 mounts the exact same creation bar at the top of the logged-in workspace.
9. **Weak Fallback Signing Secret (`lib/anon/quickCreate.ts:9-11`):**
   - Falls back to `'dqr-anon-dev-secret-change-me'` even in production if `SESSION_SECRET` is unset (should throw in `NODE_ENV === 'production'` unless `SESSION_SECRET` or `AUTH_SECRET` is configured).
10. **No Admin Abuse Controls or Expiry Cron Job:**
    - No admin action to block an `AnonymousOwner` or individual anonymous `QrLink`, and no scheduled cleanup route to archive/purge expired unclaimed links.

---

## Q.2 Database & Prisma Schema Changes

Add `AnonymousOwner` and extend `QrLink` in `prisma/schema.prisma`:

```prisma
model AnonymousOwner {
  id              String    @id @default(cuid())
  secretHash      String    @unique // SHA-256 of signed cookie sessionId (never store raw cookie)
  ipHash          String?   // Daily/salted IP hash for abuse correlation & rate limiting
  userAgentHash   String?
  blockedAt       DateTime?
  blockReason     String?
  expiresAt       DateTime  // Default: createdAt + 30 days (configurable via UNCLAIMED_LINK_TTL_DAYS)
  claimedByUserId String?
  claimedAt       DateTime?
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  links           QrLink[]

  @@index([ipHash, createdAt])
  @@index([expiresAt])
  @@index([claimedByUserId])
}

model QrLink {
  // ... existing fields preserved ...
  anonymousOwnerId   String?
  anonymousOwner     AnonymousOwner? @relation(fields: [anonymousOwnerId], references: [id], onDelete: SetNull)
  unclaimedExpiresAt DateTime?       // Non-null only for unclaimed anonymous links; cleared to null on claim (keeps `expiresAt` reserved for Plus/Ultra scheduled expiry)
  trackingJson       Json?           // LinkRecordTracking ({ params, conflictPolicy }) from Workstream P1
  qrConfigJson       Json?           // { fgColor, bgColor, level: 'L'|'M'|'Q'|'H', kind: 'short_link'|'qr_code' }
  idempotencyKey     String?         @unique // Scoped hash: sha256(ownerKey + ':' + clientIdempotencyKey)
  blockedAt          DateTime?
  blockReason        String?

  @@index([anonymousOwnerId, isArchived])
  @@index([unclaimedExpiresAt])
}
```

### Zero-Downtime Migration & Backfill Steps
1. Run `prisma migrate dev --name add_anonymous_owner_and_quickcreate_fields` (additive nullable columns + new table only — zero table locks on Neon Postgres).
2. Backfill any existing `deactivatedUserId LIKE 'anon:%'` rows via a one-time idempotent script (`scripts/backfill-anon-owners.ts`):
   - Group existing `QrLink` rows where `userId IS NULL AND deactivatedUserId LIKE 'anon:%'`.
   - Upsert corresponding `AnonymousOwner` row (`sessionHash = sha256(sessionId)`, `expiresAt = createdAt + 14d`).
   - Update `QrLink.anonymousOwnerId = owner.id`, `QrLink.expiresAt = owner.expiresAt`, `QrLink.deactivatedUserId = null`.
3. Immediately patch `app/page.tsx:68-73` BEFORE deploying anonymous quick-create UI so admin logins only ever touch legacy rows (`where: { userId: null, anonymousOwnerId: null, deactivatedUserId: null }`) — better yet, remove the runtime auto-claim block entirely since legacy migration is complete.

### Unclaimed Expiry Policy (`App C #1` — Canonical `30-day` TTL)
- **Canonical Default (`UNCLAIMED_LINK_TTL_DAYS = 30`):**
  - Unclaimed anonymous links stay **100% live and scannable for 30 days** from creation (`QrLink.unclaimedExpiresAt = now + 30d`).
  - **Expiry Pill Display:** Shows `"Expires in 30d · Sign up free to keep"` (switches to warning tone `"Expires in Nd"` from Day 23 onward).
  - **Post-Expiry Lifecycle (Safe Non-Hijack Expiry):**
    - Day 30 (`now > unclaimedExpiresAt` & `userId IS NULL`): Redirect returns friendly `/inactive?reason=expired` page (never 500, never silently hijacked). Cron (`GET /api/cron/expire-anon-links`, daily 03:00 UTC) sets `isArchived = true, published = false` while keeping `shortCode` tombstoned indefinitely (preventing link hijacking of printed QR codes).
  - **Typed Error Codes (`Q.4`):** Return structured RFC 9457 codes `reputation_blocked` (`422`) when destination fails `lib/security/reputation.ts` and `challenge_failed` (`403`) when Turnstile verification fails.
  - **Note on Marketing Copy (`B`/`Q`):** Update any `"permanent"` copy on anonymous QuickCreate surfaces to `"Active for 30 days — sign up free to keep permanently"`.
  - **Note on `SiteModal` (`O3`/`O7`):** Suppress automatic promotional popups when the request includes `Save-Data: on` (respecting low-bandwidth mobile visitors), and set `overscroll-behavior: contain` on the mobile bottom sheet container.

---

## Q.3 Shared Types, Services & Validation Schemas

1. **Quick-Create Validation Schemas (`lib/anon/schema.ts`):**
   ```ts
   import { z } from 'zod';

   export const QrErrorCorrectionSchema = z.enum(['L', 'M', 'Q', 'H']);
   export const QuickCreateKindSchema = z.enum(['short_link', 'qr_code']);

   export const QrConfigSchema = z.object({
     fgColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#11140F'),
     bgColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#FFFFFF'),
     level: QrErrorCorrectionSchema.default('M'),
   });

   export const TrackingParamsSchema = z.object({
     source: z.string().max(100).optional(),
     medium: z.string().max(100).optional(),
     campaign: z.string().max(100).optional(),
     term: z.string().max(100).optional(),
     content: z.string().max(100).optional(),
   });

   export const LinkTrackingSchema = z.object({
     params: TrackingParamsSchema,
     conflictPolicy: z.enum(['keep_existing', 'overwrite']).default('keep_existing'),
   });

   export const AnonCreateLinkSchema = z.object({
     destinationUrl: z.string().min(1).max(2048),
     kind: QuickCreateKindSchema.default('short_link'),
     label: z.string().trim().max(80).optional(),
     customBackHalf: z.string().trim().max(40).optional(), // Rejected for anonymous with 403/code:'auth_required'
     tracking: LinkTrackingSchema.nullable().optional(),
     qrConfig: QrConfigSchema.optional(),
     turnstileToken: z.string().max(2048).optional(),
   });

   export const AnonPatchLinkSchema = z.object({
     destinationUrl: z.string().min(1).max(2048).optional(),
     label: z.string().trim().max(80).optional(),
     tracking: LinkTrackingSchema.nullable().optional(),
     qrConfig: QrConfigSchema.optional(),
   });

   export const AnonClaimSchema = z.object({
     /** Optional explicit subset of anonymous link IDs chosen by user when total exceeds plan limit */
     selectedIds: z.array(z.string().min(1)).max(50).optional(),
     mode: z.enum(['claim_all_possible', 'claim_selected']).default('claim_all_possible'),
   });
   ```
2. **Harden `lib/anon/quickCreate.ts`:**
   - `getSigningSecret()`: uses `process.env.SESSION_SECRET || process.env.AUTH_SECRET`; throws in `NODE_ENV === 'production'` if missing.
   - `hashAnonSessionId(sessionId: string): string` → `SHA-256(sessionId + ':' + secret)` stored in `AnonymousOwner.sessionHash`.
   - `computeIdempotencyKey(ownerScope: string, clientKey: string): string` → `SHA-256(ownerScope + ':' + clientKey)`.
   - Export `ANON_MAX_LIVE_LINKS = ENTITLEMENTS.anonymous.links_total ?? 5` and `ANON_UNCLAIMED_TTL_DAYS = Number(process.env.ANON_UNCLAIMED_TTL_DAYS || 14)`.
3. **Swappable URL Reputation Provider (`lib/security/reputation.ts`):**
   ```ts
   export interface ReputationVerdict {
     safe: boolean;
     provider: string;
     threatType?: 'malware' | 'phishing' | 'unwanted_software' | 'blocklist';
     reason?: string;
   }

   export interface UrlReputationProvider {
     readonly name: string;
     checkUrl(normalizedUrl: string): Promise<ReputationVerdict>;
   }
   ```
   - Implementations:
     - `StaticDenylistReputationProvider`: checks local/DB `AiCache(key='blocked_destination_hosts')` admin blocklist + known phishing heuristics.
     - `GoogleSafeBrowsingProvider`: calls Safe Browsing v4 `threatMatches:find` when `GOOGLE_SAFE_BROWSING_API_KEY` is configured (with `1200ms` timeout + 15-min `AiCache` verdict cache + fail-closed/fail-open configurable flag).
     - `NoopReputationProvider`: deterministic safe pass for local dev & unit tests (except explicit test trigger `https://malware.testing.google.test/*` so automated tests can assert reputation blocking deterministically!).
   - Factory `getUrlReputationProvider()` selects provider based on env (`URL_REPUTATION_PROVIDER=google_safe_browsing|static|noop`).
4. **Cloudflare Turnstile Verifier (`lib/security/turnstile.ts`):**
   - `verifyTurnstileToken({ token, ip }): Promise<{ ok: boolean; errorCodes: string[] }>`.
   - Invisible-first mode: widget renders with `appearance="interaction-only"` (`size="invisible"` / managed invisible) so legitimate humans see **zero CAPTCHA**, escalating to interactive checkbox only when Cloudflare signals challenge required.
   - When `TURNSTILE_SECRET_KEY` is absent in `development`/`test`, accepts test bypass token `'test-pass'` and rejects `'test-fail'` so tests exercise both pass and fail paths cleanly; in `production`, strictly enforces Cloudflare `siteverify` POST.
5. **Sliding-Window Rate Limiter (`lib/security/rateLimit.ts`):**
   - Postgres/in-memory hybrid bucket keyed by `ipHash` and `sessionHash`:
     - `POST /api/anon/links`: max `5` creates per 10 minutes per IP hash, max `15` creates per 24 hours per IP hash (prevents cookie-clearing bypass!), and strictly `<= ENTITLEMENTS.anonymous.links_total` (5) live links per `AnonymousOwner`.
     - `PATCH /api/anon/links/[id]`: max `20` edits per 10 minutes per `AnonymousOwner`.

---

## Q.4 API Routes & Server Actions

| Route | Method | Auth / RBAC / Entitlements | Idempotency & Rate Limit | Response & Error Codes |
| :--- | :--- | :--- | :--- | :--- |
| `/api/anon/links` | `GET` | Verified `dqr_anon_sid` `httpOnly` cookie | 60 req/min/IP | `200 { links[], used, remaining, limit, expiresAt }` |
| `/api/anon/links` | `POST` | Public (issues `dqr_anon_sid` if absent); `checkEntitlement({ tier: 'anonymous' }, 'links_total', liveCount + 1)`; rejects `customBackHalf` with `403 { code: 'auth_required' }` | `Idempotency-Key` header (replays original `201` on duplicate key); 5/10min & 15/24h per IP; Turnstile + Reputation check | `201 { link, shortUrl, used, remaining, limit }`; `400` invalid URL (`invalid_url`, `unsafe_scheme`, `private_host`, `redirect_loop`, `blocked_shortener`); `403` `turnstile_failed` / `owner_blocked`; `422` `unsafe_destination`; `429` `anon_quota_reached` / `rate_limited` |
| `/api/anon/links/[id]` | `PATCH` | Verified `dqr_anon_sid` cookie matching `QrLink.anonymousOwnerId` (IDOR-safe) | 20/10min per owner; Reputation check on URL change | `200 { link, shortUrl }`; `401` unauthenticated; `404` not found (never reveals cross-owner existence); `400`/`422` URL validation |
| `/api/anon/links/[id]` | `DELETE` | Verified `dqr_anon_sid` cookie matching `QrLink.anonymousOwnerId` (IDOR-safe) | 30/10min per owner | `200 { deleted: true, id, used, remaining, limit }` (soft-archives `isArchived: true, published: false`, immediately freeing 1 of 5 slots) |
| `/api/anon/links/[id]/qr.png` | `GET` | Verified `dqr_anon_sid` cookie OR link owner | 60/min/IP | `200 image/png` (`512×512`, `Content-Disposition: attachment; filename="dynamicqr-{code}.png"`, crisp unwatermarked QR using `lib/qr/serverRenderer.ts` + saved `qrConfigJson`) |
| `/api/anon/claim` | `GET` | Authenticated `getCurrentUser()` | 30/min | `200 { pendingLinks[], currentUserCount, maxLinks, availableSlots, overflowCount }` — powers the pre-claim preview/picker in `ClaimLinksDialog` |
| `/api/anon/claim` | `POST` | Authenticated `getCurrentUser()`; enforces `checkEntitlement(actor, 'links_total', ...)` | Atomic `prisma.$transaction`; fully idempotent (re-posting returns `200 { claimedCount: 0, alreadyClaimed: true, remainingUnclaimed: 0 }`) | `200 { claimedIds[], claimedCount, remainingUnclaimed, overflowLinks[] }`; clears `dqr_anon_sid` cookie only when `remainingUnclaimed === 0`; **NEVER deletes overflow links and NEVER changes any `shortCode`** |
| `/api/links` (Authenticated W1 reuse) | `POST` | Authenticated + `can(actor, 'links:write')` + `checkEntitlement(actor, 'links_total', ...)` + `checkEntitlement(actor, 'custom_back_half')` | `Idempotency-Key` header; 60/min/user; Reputation check | `201 { link, shortUrl }` — unified contract consumed by `<QuickCreate mode="authenticated" />` |
| `/api/admin/anon/[id]/block` | `POST` | `verifyAdmin()` | Admin audit log | `200 { blocked: true, linksAffected }` — sets `AnonymousOwner.blockedAt`, `blockReason`, and archives/blocks all linked `QrLink`s |
| `/api/cron/expire-anon-links` | `GET` | `Authorization: Bearer ${CRON_SECRET}` | Daily cron | `200 { archivedCount, checkedAt }` — archives unclaimed `QrLink`s where `expiresAt < now()` |

- **Redirect Handler Update (`app/id/[shortCode]/route.ts`):**
  - Check `if (link.blockedAt || link.anonymousOwner?.blockedAt)` → return `451 Unavailable For Legal Reasons` (or redirect to `/inactive?reason=blocked`).
  - Check `if (link.userId === null && link.expiresAt && link.expiresAt < new Date())` → redirect `302` to `/inactive?reason=expired`.
  - Apply `applyTracking(finalDestination, link.trackingJson)` (`lib/url/validateAndTrack.ts:167-196`) before returning the `307` redirect so UTM parameters configured via P1 `TrackingDialog` fire live on every scan!

---

## Q.5 UI Components, Responsive Mobile-First Spec & Accessibility

### 1. `<QuickCreate mode="anonymous" | "authenticated" />` (`components/quick-create/QuickCreate.tsx`)
Replaces `components/WorkspaceLocked.tsx` completely (and is reused inside HeroSection for Workstream A and top of Workspace for Workstream W1).

- **Header Row (Tabs + Counter Pill):**
  - **Desktop (`sm:`):** Folder-style attached tabs (`Short link` | `QR code`) seated flush on the card top edge (`role="tablist"`, `role="tab"`, `aria-selected`).
  - **Mobile (`<sm`):** Compact full-width segmented control (`Short link` | `QR code`, `min-h-[44px]`).
  - **Counter Pill (`mode === 'anonymous'`):** 5 visual dots generated dynamically from `Array.from({ length: limit })` where `limit = ENTITLEMENTS.anonymous.links_total` (`5`), filled in `bg-brand` for used slots + crisp text `"{used} of {limit} free"` (`aria-label="{used} of {limit} anonymous links used"`).
- **Primary Input + CTA Bar (Attached 56px Lockup):**
  - Single unified border container (`min-h-[56px] rounded-2xl border border-input bg-surface-1 focus-within:ring-2 focus-within:ring-ring`):
    - Desktop: URL `<input type="url" inputMode="url" autoComplete="url">` (`flex-1 h-[56px] px-4 text-sm sm:text-base`) attached seamlessly to primary submit `<button>` (`h-[48px] my-1 mr-1 px-5 rounded-xl bg-brand text-brand-foreground font-semibold whitespace-nowrap`).
    - Mobile (`<440px`): Input `min-h-[48px]` stacked cleanly above full-width `min-h-[48px]` primary CTA (`Create short link` or `Generate QR code`) inside the same cohesive card so URL entry never gets cramped to 12 characters wide!
  - Generates a fresh `crypto.randomUUID()` `Idempotency-Key` per user submission attempt (reused on automatic retry, reset after successful creation or input change).
- **Secondary Controls Row (Inline, Zero Bloat):**
  - **`Add tracking` button (`min-h-[44px]`):** Opens `<TrackingDialog>` (P1, `components/TrackingDialog.tsx`). When UTM params are active, displays a compact active badge (`"Tracking (3)"`) with quick clear.
  - **`More options` disclosure (`aria-expanded`, `aria-controls`, animated via `lib/motion.ts` `expand()`/`collapse()`):**
    - **`Custom back-half`:**
      - In `mode="anonymous"`: visible read-only input with lock icon + `"Free account"` pill (`ENTITLEMENTS.anonymous.custom_back_half === false`); clicking the lock opens `AuthModal` on `signup` tab while preserving the typed URL.
      - In `mode="authenticated"`: live validated slug input (`validateCustomBackHalf` + availability indicator).
    - **`Error correction`:** Segmented radio buttons `L (7%) | M (15%) | Q (25%) | H (30%)` (`min-h-[40px]`, defaults to `M`).
    - **4 QR Color Swatches (`Onyx #11140F`, `Forest #2F6B4F`, `Cobalt #1E3A8A`, `Umber #7C2D12`) + Live Contrast Warning:**
      - Selecting a swatch updates `qrConfig.fgColor` and runs `evaluateQrScannability({ fgHex, bgHex: '#FFFFFF', quietZoneModules: 4, logoCoveragePct: 0, errorCorrection })` live. If `contrastRatio < 4.5` or `issues.length > 0`, displays an inline warning banner (`role="status"`).
- **Live Preview Stage (Right Column on Desktop `lg:grid-cols-[1fr_280px]`, Compact Collapsible Card on Mobile):**
  - **Before creation (`QR code` tab):** Live unwatermarked preview SVG (`StyledQrCode isPreviewProtected={false}`) updating color/EC live with caption `"Preview · Click Generate to activate permanent link"`.
  - **Before creation (`Short link` tab):** Original token-only inline SVG link-ticket illustration showing `shortHost/xxxxx → destinationHost`.
- **Invisible-First Turnstile Challenge (`components/quick-create/TurnstileGate.tsx`):**
  - Loads Cloudflare Turnstile script lazily only when the user focuses the QuickCreate URL input (zero landing-page LCP penalty!).
  - Uses `appearance="interaction-only"` so 99% of visitors never see a challenge; if Cloudflare requires interaction, smoothly reveals the compact widget inline with clear label `"Quick verification to prevent spam"`.
- **Inline Accessible Errors (`role="alert"` `aria-live="polite"`):**
  - Displays plain-English validation messages (`Enter a valid link starting with https://`, `Nested shorteners are blocked`, etc.) directly beneath the input without `alert()`.
- **In-Place Result State (Zero Page Reload):**
  - Smoothly transitions (`enter(resultEl, 'slideUp')` via `lib/motion.ts`) to show:
    - Live permanent short link (`formatShortUrl`) + 1-click Copy button (`min-h-[44px]`, `"Copied!"` feedback)
    - Live **unwatermarked** scannable QR (`StyledQrCode value={shortUrl} isPreviewProtected={false}`)
    - **512px PNG Download** button (`href="/api/anon/links/{id}/qr.png"` with `download`, `min-h-[44px]`)
    - Action row (`min-h-[44px]` each): **Edit destination** (inline input + Save), **Add tracking** (opens `TrackingDialog` & sends `PATCH /api/anon/links/[id]`), **Share** (`navigator.share` with clipboard fallback), and **Create another** (resets form if `remaining > 0`).
  - Dispatches `window.dispatchEvent(new CustomEvent('dynamicqr-link-created'))` and sets `sessionStorage.setItem('dqr_created_link_session', '1')` so Workstream O7 suppresses modals immediately!
- **Limit Reached (`5/5`) State:**
  - Disables creation input with a calm, high-clarity banner inside the card: `"You've used all 5 free guest links. Create a free account to claim them permanently and unlock custom slugs & analytics."` + primary CTA `"Save my 5 links free"` opening `AuthModal('signup')`.

### 2. `"Your links"` List (`components/quick-create/AnonLinksList.tsx`, Q2)
- Renders directly below `<QuickCreate>` whenever `links.length > 0` (`mode="anonymous"`).
- **Each Link Row:**
  - Thumbnail mini QR + permanent `formatShortUrl` (copyable) + destination URL (truncated) + scan count badge (`0 scans`).
  - **Expiry Pill:** `"Expires in 14d"` (warning token when `<=3d`) with tooltip `"Sign up free to keep forever"`.
  - **Quick Actions (`min-h-[44px]`):** Copy, Download 512px PNG, Inline Edit destination, and **Inline Delete Confirm** (`Delete` → swaps in-place to `"Delete link? [Cancel] [Confirm]"` — zero browser `confirm()` dialogs!). Deleting calls `DELETE /api/anon/links/[id]` and updates the 5-dot counter immediately.
- **Mobile Sticky Save Bar (`md:hidden fixed inset-x-0 bottom-0 z-40` when `links.length > 0`):**
  - `"You have {count} unsaved guest link(s)"` + `"Save free"` button (`min-h-[44px] bg-brand text-brand-foreground`) launching `AuthModal('signup')` (dismissible for session; sits cleanly with `env(safe-area-inset-bottom)`).

### 3. Atomic Claim Flow (`components/AuthModal.tsx` + `components/quick-create/ClaimLinksDialog.tsx`, Q5)
- **On `AuthModal` Open (`mode === 'signup' | 'login'`):**
  - Fetches `GET /api/anon/links` (or receives `anonCount` prop); if `anonCount > 0`, displays a reassuring banner inside `AuthModal`: `"Your {anonCount} link(s) will be transferred to your account automatically."`
- **Post-Auth Claim Handshake:**
  - When `loginState.success || signupState.success`:
    1. Call `GET /api/anon/claim` to check `pendingLinks` vs `availableSlots`.
    2. **Fast Path (`overflowCount === 0`):** Immediately `POST /api/anon/claim` (`{ mode: 'claim_all_possible' }`), display a brief toast `"Claimed {claimedCount} links into your workspace"`, and refresh workspace (`router.refresh()`).
    3. **Limit Overflow Path (`overflowCount > 0`, e.g., existing Free user with 3 links logging in while holding 4 anonymous links):**
       - Open `<ClaimLinksDialog>` (`Dialog size="md" mobileSheet`):
         - Explains calmly: `"Your Free plan has {availableSlots} open slot(s), and you have {pendingLinks.length} guest link(s). Choose which {availableSlots} to move now — unselected guest links will NOT be deleted and keep working until expiry (or upgrade to Pro for 50 slots)."`
         - Checkbox list of `pendingLinks` (pre-selecting up to `availableSlots`).
         - Two clean actions: `"Claim selected ({selected.length})"` (`POST /api/anon/claim` with `selectedIds`) and `"Upgrade to Pro & claim all"` (`/pricing?plan=pro&returnTo=/#workspace`).
    4. **Idempotency:** If the user refreshes mid-claim or double-clicks, `POST /api/anon/claim` runs inside `prisma.$transaction` filtering `where: { userId: null, anonymousOwnerId: owner.id }` so duplicate calls safely return `claimedCount: 0` with zero errors and zero `shortCode` mutation.

---

## Q.6 Verification & Test Plan

1. **Unit Tests (`tests/anon-quick-create.test.ts` — expand):**
   - HMAC signing/verifying, production missing-secret throw, `hashAnonSessionId` determinism, `computeIdempotencyKey` scoping.
   - `AnonCreateLinkSchema` rejects invalid URLs, private IPs, nested shorteners, `javascript:` schemes, and invalid hex colors.
   - `NoopReputationProvider` blocks `https://malware.testing.google.test/phish` and allows `https://example.com`.
   - `evaluateQrScannability()` flags low-contrast swatch combinations and passes all 4 default QuickCreate swatches.
2. **API Integration & IDOR Security Tests (`tests/anon-api-security.test.ts`):**
   - **Full CRUD + Idempotency:** `POST /api/anon/links` with `Idempotency-Key: k1` creates link (`201`) and sets `HttpOnly; SameSite=Lax` `dqr_anon_sid` cookie; replaying exact `Idempotency-Key: k1` returns the **same link ID & shortCode** without incrementing quota.
   - **Quota Cap (`ENTITLEMENTS.anonymous.links_total === 5`):** 6th create returns `429 { code: 'anon_quota_reached', remaining: 0, limit: 5 }`. Deleting 1 link via `DELETE /api/anon/links/[id]` frees a slot (`remaining: 1`), allowing a new create.
   - **Custom Back-Half Gate:** Anonymous request with `customBackHalf: 'my-slug'` returns `403 { code: 'auth_required' }`.
   - **IDOR Isolation:** Session B (`dqr_anon_sid` B) attempting `PATCH` or `DELETE` on Session A's link ID receives `404` (never `200`, never leaks ownership). Tampered cookie signature receives `401`.
   - **Turnstile & Reputation Rejections:** `turnstileToken: 'test-fail'` returns `403 { code: 'turnstile_failed' }`; malicious URL returns `422 { code: 'unsafe_destination' }`.
   - **Admin Hijack Prevention:** Admin loading `/` does NOT modify `userId` on any `QrLink` where `anonymousOwnerId !== null`.
   - **Atomic Claim & Overflow:**
     - New Free user claims 5/5 anonymous links → `claimedCount: 5`, `remainingUnclaimed: 0`, all `shortCode`s unchanged, `expiresAt` cleared to `null`, cookie deleted.
     - Existing Free user with 3 links claiming 4 anonymous links → `availableSlots: 2`, claims selected 2, leaves other 2 untouched (`isArchived: false`, still redirecting!), cookie preserved until resolved.
     - Re-submitting `POST /api/anon/claim` is idempotent (`200 { claimedCount: 0 }`).
   - **Admin Block & Expiry Redirect:** Blocked anonymous owner or expired unclaimed link (`expiresAt < now`) returns `451` / `/inactive?reason=expired` on `GET /[code]`.
3. **Playwright E2E (`e2e/anon-quick-create.spec.ts`):**
   - Signed-out visitor at `375×667` and `1280×800`:
     - Enters `https://example.com/menu`, opens `Add tracking` (`TrackingDialog`), adds `utm_source=table`, clicks `Generate QR code` → asserts in-place result renders unwatermarked QR, permanent root short URL (`formatShortUrl`), working `512px PNG` download (`Content-Type: image/png`), and `"Your links"` row with expiry pill.
     - Visits the created short URL → asserts `307` redirect to `https://example.com/menu?utm_source=table`.
     - Edits destination inline → re-scans same short URL → asserts `307` points to new destination while `shortCode` never changed.
     - Creates 5 links → verifies 5/5 dots filled and limit banner shown → inline-deletes 1 link (Confirm button, no native dialog) → verifies 4/5 dots and creation re-enabled.
     - Clicks `"Save free"` → signs up via `AuthModal` → asserts links appear inside authenticated workspace with identical short codes and zero data loss.

---

## Q.7 Commit Strategy

1. `feat(db): add AnonymousOwner model and QrLink quick-create/expiry/tracking/idempotency columns` (`prisma/schema.prisma`, `scripts/backfill-anon-owners.ts`)
2. `fix(security): prevent admin home loader from claiming anonymous visitor links` (`app/page.tsx`)
3. `feat(security): add swappable UrlReputationProvider, Turnstile verifier, and sliding-window rate limiter` (`lib/security/reputation.ts`, `lib/security/turnstile.ts`, `lib/security/rateLimit.ts`, `lib/anon/schema.ts`, `lib/anon/quickCreate.ts`)
4. `feat(api): upgrade /api/anon/links, /api/anon/claim, 512px QR PNG export, admin block, expiry cron, and redirect guards` (`app/api/anon/links/route.ts`, `app/api/anon/links/[id]/route.ts`, `app/api/anon/links/[id]/qr.png/route.ts`, `app/api/anon/claim/route.ts`, `app/api/admin/anon/[id]/block/route.ts`, `app/api/cron/expire-anon-links/route.ts`, `app/id/[shortCode]/route.ts`)
5. `feat(quick-create): build unified QuickCreate (anonymous + authenticated), TurnstileGate, AnonLinksList, and ClaimLinksDialog` (`components/quick-create/QuickCreate.tsx`, `components/quick-create/TurnstileGate.tsx`, `components/quick-create/AnonLinksList.tsx`, `components/quick-create/ClaimLinksDialog.tsx`, `components/AuthModal.tsx`, `components/WorkspaceLocked.tsx`)
6. `test(quick-create): add unit, IDOR/security integration, claim overflow, and Playwright E2E suites` (`tests/anon-quick-create.test.ts`, `tests/anon-api-security.test.ts`, `e2e/anon-quick-create.spec.ts`)

---

## Dependency & Execution Sequence Across Workstreams A, B, I, K, O, Q

```text
Phase 1 (Foundations & Security Hotfixes):
  ├── Q (DB schema: AnonymousOwner + QrLink fields + app/page.tsx admin-hijack fix)
  ├── B (DB schema: PromoCode columns + unified ENTITLEMENTS/PLANS catalog + /api/billing/quote)
  └── O (DB schema: SiteModalConfig + SiteModalEvent + full navigator.geolocation removal)

Phase 2 (Core Interactive Surfaces):
  ├── Q (<QuickCreate mode="anonymous" | "authenticated">, AnonLinksList, ClaimLinksDialog)
  ├── A (Tailwind xxs/xs breakpoints, fluid clamp() tokens, HeaderNav compact/mark-only, HeroSection mounting QuickCreate above the fold)
  └── O (Token-only HeroArt, unified SiteModal promo/try_free, real runtime tracker, Admin live preview)

Phase 3 (Pricing & Product Showcase Polish):
  ├── B (/pricing de-clutter, mobile segmented control + sticky CTA, single-plan accordion, competitor removal)
  ├── I (PlatformToolsSection 6-panel expanding gallery + mobile accordion)
  └── K (Extended resolveRule, RoutingSimulator, compact IndustryPlaybooksSection, /links/[id] embed)

Phase 4 (Full Verification Gate):
  └── `npm test` (all unit + API/IDOR suites) + Playwright 8-viewport matrix + zero-geolocation assertion + visual snapshots
```


---

## Deep Brief Line-by-Line Spec Lock (Pass 2 — `A, B, I, K, O, Q`)

> Locked against `brief_extracted.txt` lines `103–472` & `658–968`. These exact specs supersede any looser wording or legacy snippet earlier in this file.

- **A (Hero & Landing, `L103–114`):**
  - `@media (max-height: 700px)`: `.hero-stage { gap: 0.75rem; } .hero-preview { margin-top: 0.5rem; transform: translateY(0); }`.
  - Mobile `<header>`: `h-14` (`52–56px`), `pt-[env(safe-area-inset-top)]`, `whitespace-nowrap`, mark-only below `360px`; all interactive controls `>=44px` hit target.
  - Screenshot on narrow portrait sits inside a rounded frame with `object-top` + bottom linear-gradient fade, **never cropped mid-chart**; H1 & CTAs fully above fold at `320×568` & `375×667`.
  - `A.5.4 All Landing Sections Fluid Audit`: apply `clamp()` typography/padding to `RoutingEngineSection`, `PlatformToolsSection`, `StudioAndAnalyticsSection`, `IndustryPlaybooksSection`, `ComparisonSection`, and `ClosingCtaSection`.
  - Playwright matrix includes `320×568`, `375×667`, `390×844`, `412×915`, `440×956`, `667×375` landscape, `768×1024`, `1280×800`, and **`200%` text zoom** with zero overlap over H1/CTAs.
- **B (Pricing, `L115–140`):**
  - Delete `components/PricingTable.tsx:679-687` (`"Instant Automated Activation"`) and the hardcoded `"Market comparison"` card inside `ComprehensiveFeatureMatrix.tsx`. Replace `"One subscription, six tools"` grid with `<Link href="/#tools">Explore all six tools on the home page →</Link>`.
  - Single-line trust strip copy: `"Cancel anytime · Printed QR codes keep working · Cards, transfer, USSD, Apple Pay"`. Audit promise against Workstream Z in `docs/audit-2026-12.md`.
  - FAQ accordion removes heavy browser default blue outline in favor of one token-based `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background`.
  - Mobile plan selector defaults to signed-in user's **current plan**, else `Pro` (`"Most popular"`), or `?plan=` override; `?interval=monthly|yearly` synced in URL; `aria-current="true"` on active tab/dot. Desktop cards trimmed to 4–5 `topFeatures` + `"See all features"` expander.
  - Comparison table: sticky `left-0` first column w/ edge-fade shadow on mobile, `"Highlight differences only"` toggle, consistent `Show all {N} capabilities / Show fewer` across categories, `<thead>` shows exact discounted `dueNowMinor` (or explicit `"List price"` label).
  - Canonical `PromoCode` schema lives solely in `02` (`stackableWithYearly @default(false)`); mapper lives at `lib/promos/mapper.ts` (`dbPromoToSpec`).
  - Parity test asserts `PLANS.free.links === ENTITLEMENTS.free.links_total === ENTITLEMENTS.anonymous.links_total === 5`.
- **I (Platform Suite Gallery, `L319–329`):**
  - Add `ctaLabel` (e.g., `"Explore storefronts →"`). Desktop expanded panel renders `tool.shortDesc` + `tool.ctaLabel`. Mobile collapsed strip renders cropped thumbnail + label left + `+` right. One open at a time, first open by default; pause auto-advance on hover/focus; **zero auto-advance under `prefers-reduced-motion: reduce`**.
  - `expand()`/`collapse()` animate `grid-template-rows: 0fr <-> 1fr` via `lib/motion.ts` (matching `03`).
- **K (Industry Playbooks, `L415–472`):**
  - Chips render icon + label only (zero metrics/sub-labels), auto-scroll active chip into view on mobile.
  - Stage card uses fixed `min-height` per breakpoint (`min-h-[500px] sm:min-h-[420px] lg:min-h-[380px]`) for zero CLS; left/top slot shows 2-line outcome headline, 1 short sentence, single CTA, and optional sourced `proof: { value, label, source, asOf }` (hidden when absent).
  - `"Simulated preview"` micro-badge. `aria-valuetext={`${formattedTime}, ${resolution.label}`}` + `44×44` `−15m`/`+15m` keyboard stepper buttons.
  - `validateNoOverlappingRules(rules)` in `PlaybookCatalogSchema.superRefine()` + unknown-`optionId` fallback test. Lazy-mount `<RoutingSimulator>` via `IntersectionObserver` (`rootMargin: '200px'`); explicit `width`/`height` on screen imagery.
  - Playwright captures all 4 industries at `375×667`, `440×956`, and `1280×800`.
- **O (Site Modals, `L658–780`):**
  - Canonical `SiteModalConfig` lives in `02` (extended with `includeRoutes`, `excludeRoutes` defaulting to `["/checkout", "/signup", "/login", "/domains", "/admin", "/app", "/bio/", "/c/", "/m/", "/p/", "/wrapped/"]`, `bodyParagraphs[]`, `bullets[]` max 3, `trustLine`, `primaryCtaAction`, and `mediaJson: { assetId, alt, decorative, focalPoint }`, `alt` required when `!decorative`).
  - Desktop card: `min-h-[520px] max-h-[min(680px,100dvh-48px)]`, left `p-10 max-w-[460px]`, CTA `mt-auto`, eyebrow `13px` mono uppercase `0.08em`, headline `32/38px` w700 3-line max `text-wrap: balance`, body `16/26px`, bullets `20px` circle + `15/22px`, CTA `48px px-6 min-w-[220px]` pill, trust `16px` lock + `13px` muted, media inset `12px`, close `36px` circle (plain when no media). Motion: card `200ms` (`opacity`, `translateY 12->0`, `scale 0.98->1`), scrim `150ms`, exit `150ms`, reduced-motion `100ms` opacity-only; focus enters **after** enter animation ends.
  - Mobile bottom sheet: swipe threshold **`80px` or `0.5 px/ms`**, `overscroll-behavior: contain`, `px-5 pt-4`, `26/30px` H / `15/24px` body / `14/20px` bullets (`<=2` visible at `320×568`), `12px` no-banner close inset, `16px` keyboard clearance via `visualViewport`, `pb-[calc(1rem+env(safe-area-inset-bottom))]`.
  - `HeroArt`: `try_free` phone tilted `-12°`, `2px` `--muted-foreground` stroke, **icon-only** floating chips (menu/calendar/tag — zero text), 3 pulsing 4-pt sparkles (`3s`, off under reduced motion); `promo` `56px` label, dashed divider, `16px` mono code, confetti dots; `alt="" aria-hidden="true"`.
  - `try_free` exact copy: eyebrow `"Wait a second"`, H `"Want to try DynamicQR for free?"`, body `"Make a dynamic QR code or short link in seconds. No account needed to start."`, bullets from `PLANS.free` (`"{n} dynamic links, free forever"`, `"No credit card needed"`, `"Upgrade when you're ready"`), CTA `"Create your first code →"` (navigates to `/#quick-create` if absent), trust `"No credit card required"` (no `"Maybe later"`). Default triggers: desktop `exit_intent` (`>=20s`), mobile `scroll_depth` (`>=60%` + `>=15s` dwell).
  - `promo` exact copy: `52px` attached email + `"Get code"` row (mobile stacked `12px` gap), trust `"We'll email the code. No spam."`, success `"Code sent to {email}"` + copyable mono chip (`"Code copied"` 2s) + `"Use code at checkout →"`, 3 inline error states (`13px`, `aria-live="polite"`, incl. `"Too many requests, try again in a few minutes"`), visibility-gated `1s` `aria-hidden` countdown + static accessible end date.
  - `shouldShowSiteModal()`: typing suppression **`5s`** (not `10s`), cooldown key scoped by **`accountId ?? 'anon'`**, and `Save-Data: on` suppression.
  - Admin logs `shown | dismissed | cta_clicked | converted`, provides multi-line validated route include/exclude lists, clickable token chips (`{{discount_label}}`, `{{ends_at}}`, `{{code}}`), and F image uploader.
  - Playwright: both variants at `320×568`, `375×667`, `440×956`, `768×1024`, `1280×800`; assert focus trap, ESC close, zero DOM text containing `"Cooldown"`, emulated-keyboard sticky footer visible, zero geolocation prompts.
- **Q (Anonymous Quick-Create, `L850–968`):**
  - Layout: `max-w-[1100px] p-5 lg:p-10 lg:grid-cols-[58fr_42fr]`, tabs `h-12` w/ inverse-curve corners + icons + `Arrow`/`Home`/`End`; counter `"{used} of {limit} free links"` (`text-warning` at `used === limit - 1`, `"{limit} of {limit} used"` at cap).
  - Exact copy: H2s `"Shorten a long link. No sign-up needed."` / `"Create a QR code you can edit anytime."`, subcopy `"Make up to 5 free links and keep them when you sign up."`, placeholder `"Paste your long link here"`, CTAs `"Shorten link →"` / `"Create QR code →"` (`h-14` desktop / `h-[52px]` mobile, `min-w-[168px]`), shared destination field, legal `"By creating a link you agree to the Terms and Privacy Policy."`, footer `"Already have an account? Log in"` & `"Explore product tour →"`, `"Link options"` muted label, locked back-half `"Create an account to choose your own"`, swatches `role="radiogroup"` (`32px`/`44px` hit), `300ms` debounced QR preview + skeleton `"Your QR code appears here"`, loading spinner + `"Creating…"` + `aria-busy` + `read-only` + shimmer, bot note `"Quick check to keep the free tool safe"`, bare-domain auto-`https://` notice + Retry button.
  - Result & Q3 copy: `200ms` cross-fade w/ held `min-height`, `"Your link is live"` (`tabindex="-1"`, takes focus), `56px` middle-truncated short-link row + `48px` `"Copy"`→`"Copied"` 2s, `EditLinkDestinationDialog` (re-checks reputation), disabled export rows (`300 DPI PNG`, `SVG`, `PDF` — `"Unlocks when you sign up"`), Short link tab QR shares same record, strip `"Live now. Sign up to keep, edit and track it."` + `"Sign up free →"`. Limit state (`5 of 5`) **replaces the entire form** with `48px` icon tile, `"You've used your 5 free links"`, `"Sign up and keep my links →"`, `"Log in"`, and compact Q2 list.
  - Q2 list: `"Your links ({n})"` + `"Sign up to keep them →"`, `min-h-[72px]`, scan chip hidden `<360px` / stacked `<640px`, `44px` overflow menu (`Edit destination, Add tracking, Download QR, Delete`), delete confirm `"Printed QR codes will stop working."`, expiry warning pill **`<= 7 days`**, mobile sticky bar `56px` (`"2 links saved to this browser"` / `"Save to account"`) hidden when keyboard open.
  - Canonical fields: `AnonymousOwner` (`secretHash`, `lastSeenAt`, `status: 'active'|'claimed'|'blocked'|'expired'`), `QrLink` (`ownerType`, `tracking`, `qrStyle`, `reputation: { state, checkedAt, source }`, `unclaimedExpiresAt` = `30d` default). Non-secret list cached in `localStorage`; behind-flag `"Email me a manage link"`. Typed error codes: `limit_reached | reputation_blocked | rate_limited | challenge_failed | invalid_url`.
  - Claim dialog on signup **or login**: `"Add your {n} links to your account?"` (`"Add to my account"` / `"Not now"`), concurrent two-account race test. Abuse: periodic re-scan serving neutral `"link disabled"` page w/ `"Report abuse"` link into Trust & Safety queue, per-ASN rate limit, friendly `"This link expired"` page (`/inactive?reason=expired`).
  - Playwright: `320×568`, `375×667`, `440×956`, `768×1024`, `1280×800`; empty/loading/error/result/limit screenshots for both tabs; arrow-key tabs; add tracking; non-overlap sticky bar; zero console errors; flagged-link 1-scan-cycle integration test.
