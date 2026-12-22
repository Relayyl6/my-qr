# DynamicQR Production Implementation Plan — Workstreams N, AB, AA, AC
## Design Unification, Motion System (`animejs`), App Shell & Home

**Document Path:** `docs/plans/03-design-motion-shell-home.md`  
**Codebase Audited:** `c:\Users\USER\Documents\portfolio\QR` (Next.js `14.2.5`, React `18.2.0`, Tailwind CSS `3.4.1`, Prisma `5.0.0` on Neon PostgreSQL, Zod `3.23.8`, Zustand `5.1.0`, `animejs@5.1.0`)  
**Scope:** Workstreams **N** (Design Unification), **AB** (Motion System), **AA** (App Shell), and **AC** (Home replacing "All Tools")  
**Status:** Production-ready, zero-stub architectural specification grounded in direct codebase inspection.

---

## Executive Cross-Workstream Dependency Map

```mermaid
flowchart LR
  N["N: Design Unification\n(Tokens, ESLint, 19 UI Primitives, 52 Modal Migrations)"]
  AB["AB: Motion System\n(animejs@5.1.0 Modular Subpaths in lib/motion.ts)"]
  AA["AA: App Shell\n(1 Sticky Bar, 1 Theme Control, 8-Item Rail, Zero 999999)"]
  AC["AC: Home\n(Create Hub W1, Quiet Usage, Needs Attention, This Week, Recent, Cached AI Brief)"]

  N --> AB
  N --> AA
  AB --> AA
  AA --> AC
  AB --> AC
```

**Execution Order:**
1. **Workstream N (PRs N-1 to N-5):** Fix broken Tailwind v4 utilities in Tailwind 3.4.1 (`backdrop-blur-xs`, `shadow-elevation-1`, `shadow-2xs`, `outline-hidden`, `bg-overlay/[0.72]`), ship all 19 shared UI primitives, enforce ESLint color/token guardrails, and migrate all 52 bespoke modal/drawer overlays onto `<Dialog>` / `<Sheet>`.
2. **Workstream AB (PRs AB-1 to AB-3):** Refactor `lib/motion.ts` to subpath dynamic imports (`animejs/animation`, `animejs/timeline`, `animejs/easings/spring`, `animejs/events`, `animejs/scope`, `animejs/draggable`, `animejs/utils`, `animejs/svg`), eliminate idle `will-change`, wire all 10 UI surfaces, and lock the `<= 18 KB` gzipped landing JS budget.
3. **Workstream AA (PRs AA-1 to AA-3):** Collapse the 3 stacked header bands (`~260–310px`) into one sticky App Bar (`56px` desktop / `48px` mobile) + optional `44px` tab bar + `36px` priority notice slot; enforce 1 theme control per screen via Zustand; rebuild sidebar into 8 destinations + `+ Create` + `Settings`; remove `Preview Promo` / `Test Promo Modal` from user chrome and purge all `999999` / `$999.00`.
4. **Workstream AC (PRs AC-1 to AC-3):** Delete `All Tools` (`section=all`) and redirect legacy routes to Home; remove stray sidebar chevron overlap and embedded Overview Copilot chat; ship server-computed `Needs Attention`, rollup-backed `This Week`, `Recent` 5 items, quiet `>= 80%` capped usage line, and collapsed cached `AI Brief` with 10s timeout.

---

# Workstream N — Design Unification

## N.1 Current State & Audited Gaps

A direct automated AST/regex audit across all **100** files in `components/` and all files in `app/` uncovered severe token drift, **391 silently dead Tailwind v4 utility classes** (running on `tailwindcss@3.4.1`), **52 bespoke modal/drawer overlays**, and incomplete UI primitives.

### N1.A Raw Color & Invalid Tailwind 3.4.1 Utility Inventory (`components/` + `app/`)

| Defect Category | Audited Count | Exact Top Offenders (`file:line` / frequency) | Impact |
|---|---:|---|---|
| Raw hex literals (`#RGB`–`#RRGGBBAA`) in `components/` | **6,180** across **85** files | `#11140F` (3,608), `#34D399` (671), `#2F6B4F` (410), `#F7F8F5` (216), `#14161F` (90), `#EEF0EA` (83), `#FFFFFF` (69), `#F4F6F2` (64), `#09110D` (63), `#0E1017` (50), `#080907` (42), `#181D1A` (42), `#2A2E25` (40), `#141513` (32), `#161B13` (28), `#101211` (26), `#141720` (24), `#0284C7` (23) | Breaks dark/light/system consistency; bypasses CSS tokens. |
| Arbitrary Tailwind color classes (`bg-[#...]`, `text-[#...]`, `border-[#...]`) | **5,850** across **85** files | `MicroSaasHub.tsx` (882), `CustomerMailingListManager.tsx` (415), `CampaignAnalyst.tsx` (245), `WorkspaceOverviewTab.tsx` (238), `AdminPlatformMailingList.tsx` (234), `NameLaunchService.tsx` (228), `PrintTemplateModal.tsx` (217), `AdminPromoManager.tsx` (187), `PricingTable.tsx` (158), `WorkspaceShell.tsx` (147) | Massive CSS bloat & visual inconsistency across cards/modals. |
| Raw `rgb()` / `rgba()` / `hsl()` (non-`var()`) | **63** in `components/` | `PrintTemplateModal.tsx` (12), `VCardInteractiveView.tsx` (8), `StudioAndAnalyticsSection.tsx` (7), `ExportCustomizerModal.tsx` (6), `ShowcaseCardGrid.tsx` (5), `RoutingEngineSection.tsx` (4) | Hardcoded shadows/scrims ignore theme inversion. |
| Off-token Tailwind palette classes (`emerald-*`, `blue-*`, `rose-*`, `slate-*`) | **9,056** in `components/` | `DomainFleetOperabilities.tsx:948,971` (off-palette `bg-blue-500/15` on Preview Bio Hub), `WorkspaceShell.tsx:1034,1045,1096,1105` (rainbow blue/purple/rose nav icons) | Competes with brand emerald & semantic surface hierarchy. |
| **Broken Tailwind v4 `backdrop-blur-xs`** (invalid in TW 3.4.1) | **39** across **18** files | `MicroSaasHub.tsx` (9), `CustomerMailingListManager.tsx` (8), `AdminPlatformMailingList.tsx` (4), `ShowcaseCardGrid.tsx` (4), `WorkspaceShell.tsx:939`, `WorkspaceHeaderActions.tsx:76`, `ConfirmModal.tsx:51`, `DnsManagerModal.tsx:139`, `ExportCustomizerModal.tsx:409`, `PrintTemplateModal.tsx:1001`, `PublishDraftBar.tsx:198` | Compiles to **zero CSS** — causes washed-out grey overlay over Guest Wi-Fi & other screens. |
| **Broken Tailwind v4 `shadow-elevation-1` / `shadow-2xs` / `outline-hidden`** | **391** (`249` + `51` + `91`) | `WorkspaceShell.tsx:516,540,635`, `HeaderNav.tsx:251,267,316`, `AccountSettingsModal.tsx:436` (`outline-hidden`), `PlanUsageMeter.tsx:43,62` | Silently ignored by Tailwind 3.4.1 compiler. |
| **Broken `bg-overlay/[0.72]` opacity modifier** in `components/ui/dialog.tsx:132` | **1** (critical) | `components/ui/dialog.tsx:132` (`bg-overlay/[0.72]`) | Tailwind 3.4.1 opacity scale only includes `/70` and `/75` (not `/72`) unless bracketed (`bg-overlay/[0.72]`). Currently `<Dialog>` renders **transparent scrim with zero darkness**! |
| **Dead `tailwindcss-animate` classes** (`animate-in`, `fade-in`, `zoom-in-95`, `slide-in-from-left`) | **18+** files | `AuthModal.tsx:61,65`, `ConfirmModal.tsx:51,60`, `DeleteConfirmModal.tsx:40,44`, `WorkspaceShell.tsx:939,943` | `tailwind.config.ts:72` has `plugins: []` and `tailwindcss-animate` is not in `package.json`; all are no-ops. |
| **Competing focus ring overrides** | **3** primitives + modals | `components/ui/button.tsx:37` (`focus-visible:outline-none focus-visible:ring-1`), `components/ui/tabs.tsx:87`, `components/ui/badge.tsx:23` | Overrides `app/globals.css:73-76` single `:focus-visible` ring. |
| **Competitor brand names still live in UI** | **33** hits in 2 files | `components/landing/ComparisonSection.tsx:23-222` (`Bitly`, `Linktree / Popl`, `Mini Linktree`), `components/VCardInteractiveView.tsx:40,231,1018,1133,1225,1513,1515,1649` (`Linktree Style`, `settingsTab === 'linktree'`) | Violates zero-competitor policy; missed because `tests/no-competitors.test.ts` only checks 10 hardcoded files. |

### N1.B Complete Inventory of All 52 Bespoke Modal / Drawer Overlays in `components/`

Only **2** components (`components/EntryPromoModal.tsx:7`, `components/TrackingDialog.tsx:5`) and **1** callsite (`components/WorkspaceShell.tsx:1333` wrapping `BulkImportWizard`) use `components/ui/dialog.tsx`. The remaining **52** overlays (47 `fixed inset-0` modals/drawers + 5 inline `position: 'fixed'` modals; excluding background decor `CustomerJoinView.tsx:75` and hidden print iframe `PrintTemplateModal.tsx:691`) must all migrate to `<Dialog>` / `<Sheet>`:

| # | File & Exact Line(s) | Count | Current Pattern | Target Primitive & PR |
|---|---|---:|---|---|
| 1 | `components/AccountSettingsModal.tsx:198` | 1 | `fixed inset-0 z-50 bg-black/65` | `<Dialog size="md" mobileSheet>` (PR N-3) — later superseded by `/settings` |
| 2 | `components/AuthModal.tsx:61` | 1 | `fixed inset-0 z-50 bg-black/60` | `<Dialog size="sm" mobileSheet>` (PR N-3) |
| 3 | `components/ConfirmModal.tsx:51` | 1 | `fixed inset-0 z-50 bg-black/60 backdrop-blur-xs` | `<Dialog size="sm" mobileSheet={false}>` (PR N-3) |
| 4 | `components/DeleteConfirmModal.tsx:40` | 1 | `fixed inset-0 z-50 bg-black/40` | `<Dialog size="sm" mobileSheet>` (PR N-3) |
| 5 | `components/SearchCommandModal.tsx:377` | 1 | `fixed inset-0 z-50 bg-black/60` | `<Dialog size="md" bare mobileSheet>` (PR N-3) |
| 6 | `components/PublishDraftBar.tsx:198` | 1 | `fixed inset-0 z-[120] bg-black/55 backdrop-blur-xs` | `<Dialog size="md" mobileSheet>` (PR N-3) |
| 7 | `components/WorkspaceHeaderActions.tsx:76` | 1 | `fixed inset-0 z-50 bg-[#11140F]/40 backdrop-blur-xs` | Delete dead wrapper; use `<Dialog>` (PR N-3) |
| 8 | `components/WorkspaceShell.tsx:939` | 1 | `fixed inset-0 z-50 md:hidden bg-black/60` | `<Sheet side="left">` (PR AA-3 / N-3) |
| 9 | `components/DnsManagerModal.tsx:139` | 1 | `fixed inset-0 z-50 bg-black/60 backdrop-blur-xs` | `<Dialog size="xl" mobileSheet>` (PR N-4) |
| 10 | `components/ExportCustomizerModal.tsx:409` | 1 | `fixed inset-0 z-50 bg-[#11140F]/50 backdrop-blur-xs` | `<Dialog size="xl" mobileSheet>` (PR N-4) |
| 11 | `components/PrintTemplateModal.tsx:1001` | 1 | `fixed inset-0 z-50 bg-black/70 backdrop-blur-xs` | `<Dialog size="full" mobileSheet>` (PR N-4) |
| 12 | `components/ScanAnalyticsModal.tsx:360` | 1 | `style={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0 }}` | `<Dialog size="xl" mobileSheet>` (PR N-4) |
| 13 | `components/LinkList.tsx:599, 623, 647` | 3 | `fixed inset-0 z-[9999] bg-black/75` & `bg-black/95` | `<Dialog>` / `<Sheet side="right">` (PR N-4) |
| 14 | `components/PageEditor.tsx:932` | 1 | `fixed inset-0 z-50 bg-black/60 backdrop-blur-xs` | `<Dialog size="lg" mobileSheet>` (PR N-4) |
| 15 | `components/MicroSaasHub.tsx:2300, 2642, 2945, 3160, 3303, 3642, 3876, 4099, 4338` | 9 | `fixed inset-0 z-50 bg-[#11140F]/60 backdrop-blur-xs` | `<Dialog size="lg" mobileSheet>` (PR N-4) |
| 16 | `components/CustomerMailingListManager.tsx:1328, 1407, 1542, 1675, 1726, 1788, 1857, 2174` | 8 | `fixed inset-0 z-50 bg-black/65 backdrop-blur-xs` | `<Dialog size="lg" mobileSheet>` (PR N-4) |
| 17 | `components/AdminPlatformMailingList.tsx:761, 1078, 1173, 1251` | 4 | `fixed inset-0 z-50 bg-black/60 backdrop-blur-xs` | `<Dialog size="lg" mobileSheet>` (PR N-5) |
| 18 | `components/AdminPromoManager.tsx:1035` | 1 | `fixed inset-0 z-50 bg-[#11140F]/60 backdrop-blur-xs` | `<Dialog size="lg" mobileSheet>` (PR N-5) |
| 19 | `components/AdminUserRow.tsx:322` | 1 | `fixed inset-0 z-50 bg-black/60 backdrop-blur-xs` | `<Dialog size="md" mobileSheet>` (PR N-5) |
| 20 | `components/AiInvocationsTable.tsx:323` | 1 | `fixed inset-0 z-50 bg-black/60 backdrop-blur-xs` | `<Dialog size="lg" mobileSheet>` (PR N-5) |
| 21 | `components/SessionReplayClient.tsx:285` | 1 | `fixed inset-0 z-[9999] bg-black/80` | `<Dialog size="full" mobileSheet>` (PR N-5) |
| 22 | `components/CartWishlistDrawer.tsx:364` | 1 | inline `position: 'fixed'` | `<Sheet side="right">` (PR N-5) |
| 23 | `components/CatalogFrontEditorModal.tsx:371` | 1 | inline `position: 'fixed'` | `<Dialog size="xl" mobileSheet>` (PR N-5) |
| 24 | `components/CatalogOrdersModal.tsx:512` | 1 | inline `position: 'fixed'` | `<Dialog size="xl" mobileSheet>` (PR N-5) |
| 25 | `components/MenuInteractiveView.tsx:1716` | 1 | `fixed inset-0 z-[9998] bg-black/70` | `<Dialog size="md" mobileSheet>` (PR N-5) |
| 26 | `components/VCardInteractiveView.tsx:1154, 1395, 1481` | 3 | `fixed inset-0 z-50 bg-black/75` & `bg-black/80` | `<Dialog size="md" mobileSheet>` (PR N-5) |
| 27 | `components/PublicDynamicQrFooter.tsx:185, 250, 333` | 3 | `fixed inset-0 z-50 bg-black/75` | `<Dialog size="md" mobileSheet>` (PR N-5) |
| 28 | `components/ShowcaseCardGrid.tsx:317` | 1 | inline `position: 'fixed'` (portaled) | `<Dialog size="md" mobileSheet>` (PR N-5) |
| **Total** | **28 files** | **52** | Ad-hoc portals, missing focus traps, dead blur | **100% unified on `<Dialog>` / `<Sheet>`** |

---

## N.2 Database & Prisma Schema Changes

Workstream N requires **no Prisma schema migrations** (zero-downtime; purely CSS tokens, ESLint config, and client/server UI components).

---

## N.3 Shared Types, Token Source of Truth, Mapping Table & ESLint Guard

### N3.A Token Source of Truth (`app/globals.css` + `tailwind.config.ts`)

`app/globals.css` (`:root` lines 6–39; `.dark, .saas-dark` lines 41–70) and `tailwind.config.ts` (lines 17–69) are the **sole** token definitions. Add the following missing foreground/elevation/radius/shadow tokens while keeping every existing CSS variable name intact:

1. **Additions to `app/globals.css` (`:root` and `.dark`):**
   - `--success-foreground: 0 0% 100%` (light) / `96 18% 5%` (dark)
   - `--warning-foreground: 0 0% 100%` (light) / `96 18% 5%` (dark)
   - `--info: 210 78% 42%` (light) / `205 90% 62%` (dark)
   - `--info-foreground: 0 0% 100%` (light) / `96 18% 5%` (dark)
   - `--shadow-1`: `0 1px 2px hsl(96 14% 7% / 0.06)` (light) / `0 2px 6px hsl(0 0% 0% / 0.40)` (dark)
   - `--shadow-2`: `0 8px 24px -4px hsl(96 14% 7% / 0.10)` (light) / `0 12px 32px -4px hsl(0 0% 0% / 0.55)` (dark)
   - `--shadow-3`: `0 20px 50px -12px hsl(96 14% 7% / 0.22)` (light) / `0 24px 64px -12px hsl(0 0% 0% / 0.72)` (dark)
   - `--notice-bar-height: 0px` (managed exclusively by the AA1 single priority notice slot, replacing `--announcement-bar-height`).
   - **Remove** `.animate-hero-cloud` and `.animate-hero-cloud-slow` (lines 125–133, which hold permanent idle `will-change: transform`).
   - **Fix scrollbar hiding (`app/globals.css:91-103`):** Remove the global `* { scrollbar-width: none !important }` rule on accessible scrollable dialogs/tables or scope it to `.no-scrollbar` utility class so desktop mouse/keyboard users retain scrollbar affordance where appropriate.

2. **Additions to `tailwind.config.ts`:**
   - `colors.success`: `{ DEFAULT: "hsl(var(--success))", foreground: "hsl(var(--success-foreground))" }`
   - `colors.warning`: `{ DEFAULT: "hsl(var(--warning))", foreground: "hsl(var(--warning-foreground))" }`
   - `colors.info`: `{ DEFAULT: "hsl(var(--info))", foreground: "hsl(var(--info-foreground))" }`
   - `boxShadow`: `{ 'elevation-1': 'var(--shadow-1)', 'elevation-2': 'var(--shadow-2)', 'elevation-3': 'var(--shadow-3)' }`
   - `borderRadius`: `{ xl: 'calc(var(--radius) + 4px)', lg: 'var(--radius)', md: 'calc(var(--radius) - 2px)', sm: 'calc(var(--radius) - 4px)' }`
   - `fontFamily`: `{ sans: ['var(--font-inter)', 'system-ui', 'sans-serif'], display: ['var(--font-display)', 'var(--font-inter)', 'system-ui', 'sans-serif'], serif: ['var(--font-playfair)', 'Georgia', 'serif'], mono: ['var(--font-mono)', 'ui-monospace', 'monospace'] }`

### N3.B Exact Stray Color, Radius & Shadow Mapping Table

| Stray Value(s) Found in Audit | Occurrences | Exact Replacement Class / Token |
|---|---:|---|
| `bg-[#F7F8F5] dark:bg-[#080907]` / `bg-[#F4F5F1] dark:bg-[#080907]` / `bg-[#EEF0EA] dark:bg-[#080907]` | 360+ | `bg-background` |
| `bg-white dark:bg-[#11140F]` / `bg-white dark:bg-[#0D0F0C]` / `bg-white dark:bg-[#101211]` / `bg-white dark:bg-[#0E1017]` | 980+ | `bg-surface-1` (or `bg-card`) |
| `bg-[#F4F6F2] dark:bg-[#161B13]` / `bg-[#F7F8F5] dark:bg-white/[0.03]` / `bg-[#EEF0EA]/40 dark:bg-white/[0.04]` | 620+ | `bg-surface-2` |
| `bg-[#EAECE6] dark:bg-[#1D2419]` / `bg-[#11140F]/8 dark:bg-white/10` | 290+ | `bg-surface-3` |
| `text-[#11140F] dark:text-white` / `text-[#11140F] dark:text-[#EEF0EA]` | 1,850+ | `text-foreground` |
| `text-[#11140F]/60 dark:text-white/55` / `text-[#11140F]/50 dark:text-white/50` | 1,100+ | `text-muted-foreground` |
| `border-[#11140F]/10 dark:border-white/10` / `border-[#11140F]/15 dark:border-white/12` | 940+ | `border-border` |
| `bg-[#2F6B4F] dark:bg-[#34D399]` + `text-white dark:text-[#09110D]` | 420+ | `bg-brand text-brand-foreground` |
| `text-[#2F6B4F] dark:text-[#34D399]` | 580+ | `text-brand` |
| `bg-[#11140F] dark:bg-white text-white dark:text-[#11140F]` | 210+ | `bg-primary text-primary-foreground` |
| `bg-blue-600` / `bg-blue-500/15 text-blue-700` (`DomainFleetOperabilities.tsx:948,971`) | 23+ | `bg-secondary text-secondary-foreground` (buttons) or `bg-info/15 text-info` (informational badges) |
| `bg-[#B8842E]/15 text-[#B8842E]` / `bg-amber-500/10 text-amber-600` | 48+ | `bg-warning/15 text-warning` |
| `bg-rose-500/10 text-rose-600` / `bg-red-600` | 140+ | `bg-destructive/15 text-destructive` / `bg-destructive text-destructive-foreground` |
| `bg-black/60 backdrop-blur-xs` / `bg-[#11140F]/40 backdrop-blur-xs` / `bg-overlay/[0.72]` | 52 | `bg-overlay/[0.72] backdrop-blur-sm` (inside `<Dialog>`/`<Sheet>` only) |
| `shadow-2xs` / `shadow-elevation-1` | 300 | `shadow-elevation-1` |
| `shadow-sm` / `shadow-[0_10px_30px_rgba(0,0,0,0.5)]` | 95+ | `shadow-elevation-2` |
| `shadow-2xl` / `shadow-[0_24px_60px_-10px_rgba(0,0,0,0.45)]` | 64+ | `shadow-elevation-3` |
| `outline-hidden` | 91 | Remove (rely on global `:focus-visible` in `app/globals.css:73-76`) |
| `rounded-3xl` / `rounded-2xl` / `rounded-lg` (cards & dialogs) | mixed | Standardize: Dialogs/Sheets `rounded-2xl` (`rounded-t-3xl md:rounded-2xl` on mobile sheet), Cards `rounded-xl`, Controls/Inputs/Buttons `rounded-lg`, Badges/Pills `rounded-full` |

### N3.C ESLint Configuration & Token Enforcement Rule

Create `.eslintrc.json` and a zero-dependency local ESLint plugin rule (`eslint-rules/no-raw-design-values.js`, loaded via `scripts/lint-tokens.ts` in `npm run lint` so it works cleanly with Next 14's `eslint@8` without external plugin packages):

- **File:** `.eslintrc.json`
  ```json
  {
    "extends": ["next/core-web-vitals"],
    "rules": {
      "no-restricted-imports": [
        "error",
        {
          "paths": [
            {
              "name": "animejs",
              "message": "Import motion helpers exclusively from '@/lib/motion' (Workstream AB)."
            }
          ],
          "patterns": [
            {
              "group": ["animejs/*"],
              "message": "Import motion helpers exclusively from '@/lib/motion' (Workstream AB)."
            }
          ]
        }
      ]
    },
    "overrides": [
      {
        "files": ["lib/motion.ts"],
        "rules": { "no-restricted-imports": "off" }
      }
    ]
  }
  ```
- **File:** `scripts/lint-tokens.ts` (wired into `package.json` `"lint": "next lint && tsx scripts/lint-tokens.ts"`):
  - Scans `components/**/*.{ts,tsx}` and `app/**/*.{ts,tsx}` for:
    1. Raw hex literals `#[0-9a-fA-F]{3,8}\b`
    2. Raw `rgba?(...)` or `hsla?(...)` not starting with `var(`
    3. Arbitrary Tailwind colors `(?:bg|text|border|ring|fill|stroke|from|via|to)-\[(?:#|rgb|hsl)`
    4. Invalid Tailwind 3.4.1 v4 classes (`backdrop-blur-xs`, `shadow-2xs`, `shadow-elevation-1`, `outline-hidden`, `bg-overlay/[0.72]`)
    5. Non-Dialog `fixed inset-0` modal wrappers outside `components/ui/dialog.tsx` and `components/ui/sheet.tsx`
    6. Competitor brand strings (`/bitly|tinyurl|linktree|linktr\.ee|popl|framer\s+(?:engine|mode|style)/i`) across ALL files in `components/` and `app/`.
  - **Strict Allowlist** (explicitly documented per-file reason):
    - `app/globals.css`, `tailwind.config.ts` (token definitions)
    - `components/StyledQrCode.tsx`, `components/QrArtStudio.tsx`, `components/ExportCustomizerModal.tsx`, `components/PrintTemplateModal.tsx` (user-customizable QR foreground/background canvas/SVG & physical print sheet swatches)
    - `lib/looks/catalog.ts`, `lib/builder/render.tsx`, `lib/email/composer.ts` (user-authored Look palettes, Page Studio custom themes, and inline-styled HTML email output where CSS variables are unsupported by Gmail/Outlook)
    - `app/c/[slug]/opengraph-image.tsx` (Satori OG PNG renderer requires explicit hex values).
  - Ratchet mode during PRs N-2 through N-5: allowlist count per legacy file shrinks strictly monotonically to `0` by PR N-5; any net-new violation fails CI with exit code `1`.

---

## N.4 API Routes & Server Actions

Workstream N adds no new HTTP endpoints; it provides unified client toast/error rendering for existing RFC 9457 `application/problem+json` and `{ error: string }` server action responses via `lib/ui/toastProblem.ts` (`toastFromResponse(res)`).

---

## N.5 Complete Shared UI Primitives Specification (`components/ui/`)

All 19 primitives live under `components/ui/` with a barrel export `components/ui/index.ts`. Every interactive control enforces `min-h-[44px]` on coarse pointers (`pointer-coarse:min-h-[44px]` / `min-h-[44px] sm:min-h-[36px]`), uses semantic tokens exclusively, and relies solely on the single global `:focus-visible` ring in `app/globals.css:73-76` (zero `focus-visible:outline-none` overrides).

| # | Primitive | Exact File Path | Exported Props & Behavior |
|---|---|---|---|
| 1 | `Button` | `components/ui/button.tsx` | `variant: 'primary' \| 'brand' \| 'secondary' \| 'outline' \| 'ghost' \| 'destructive' \| 'link'`, `size: 'sm' \| 'md' \| 'lg'`, `loading?: boolean` (renders `<Loader2>` + `aria-busy="true"` + disables clicks), `leftIcon`, `rightIcon`. Remove `focus-visible:outline-none focus-visible:ring-1`. |
| 2 | `IconButton` | `components/ui/icon-button.tsx` | Required `aria-label: string` (TypeScript-enforced!), `variant`, `size: 'sm' \| 'md' \| 'lg'` (`min-w-[44px] min-h-[44px] md:min-w-[36px] md:min-h-[36px]`), optional `tooltip?: string`. |
| 3 | `Card` / `Surface` | `components/ui/card.tsx` | `Surface` (`elevation: 1 \| 2 \| 3`, `padding: 'none' \| 'sm' \| 'md' \| 'lg'`, `interactive?: boolean`), plus `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter` using `bg-surface-1 border-border shadow-elevation-1`. |
| 4 | `Badge` / `Chip` | `components/ui/badge.tsx` | `Badge` (`variant: 'default' \| 'brand' \| 'secondary' \| 'success' \| 'warning' \| 'destructive' \| 'outline'`); `Chip` (`selected?: boolean`, `onRemove?: () => void`, `aria-pressed`, 32px min height / 44px touch target wrapper). |
| 5 | `Tabs` / `Segmented` | `components/ui/tabs.tsx` | `Tabs` (`variant: 'underline' \| 'pill'`, roving `tabindex` + `ArrowLeft`/`ArrowRight`/`Home`/`End`, animated sliding indicator via `lib/motion.ts` `slideIndicator`); `Segmented<T>` typed controlled single-select radiogroup with animated thumb. Fix light-mode hover (`hover:bg-surface-3`, removing `hover:bg-white/[0.04]` at `tabs.tsx:90`). |
| 6 | `Input` | `components/ui/input.tsx` | `label?: string`, `hint?: string`, `error?: string`, `leadingIcon`, `trailingAddon`, auto-linked `id` + `aria-invalid` + `aria-describedby`, `min-h-[44px] bg-surface-2 border-border text-foreground placeholder:text-muted-foreground`. |
| 7 | `Textarea` | `components/ui/textarea.tsx` | Same `label`/`hint`/`error`/`aria-describedby` contract + optional `autoResize` & character counter. |
| 8 | `Select` | `components/ui/select.tsx` | Styled accessible native `<select>` with chevron icon, `label`/`hint`/`error`, `min-h-[44px]`, `bg-surface-2 border-border text-foreground`. |
| 9 | `Toggle` | `components/ui/toggle.tsx` | `role="switch"`, `aria-checked`, required `label: string`, optional `description`, `disabled`, `loading`, smooth thumb transition respecting `prefers-reduced-motion`, `44px` vertical hit area. Replaces raw peer checkboxes in `AccountSettingsModal.tsx:457-506` and `DomainFleetOperabilities.tsx`. |
| 10 | `Checkbox` | `components/ui/checkbox.tsx` | Required `label: string` (`aria-label` allowed only for table-row selection with `ariaLabel`), optional `description`, `indeterminate?: boolean`, `44px` hit target. Permanently fixes unlabeled checkboxes (`DomainFleetOperabilities.tsx:513,538,556,830,985`). |
| 11 | `PageHeader` | `components/ui/page-header.tsx` | Renders single visible `<h1>`, optional `infoPopover` (`IconButton` + `<Popover>` for page description), max 1 `metaChip`, max 1 contextual `primaryAction`. Enforces AA1 chrome height budget. |
| 12 | `EmptyState` | `components/ui/empty-state.tsx` | `icon`, `title`, `description`, optional `primaryAction` + `secondaryAction`, centered inside `Surface elevation={1}` with dashed `border-border`. |
| 13 | `Dialog` | `components/ui/dialog.tsx` | **Fixes `bg-overlay/[0.72]`** (valid TW 3.4.1 scrim covering full viewport including sidebar at `z-[100]`), **zero ancestor opacity mutation** (sets `inert` on `#app-root` siblings instead of touching opacity), portal to `document.body`, focus trap & focus return, `ESC` & backdrop close (`preventClose` when `loading`), `max-h-[90dvh]`, `pb-[env(safe-area-inset-bottom)]`, `44px` close button, **`lib/motion.ts` `enter`/`exit`** (`dialog` desktop / `sheet` mobile) + drag-to-dismiss spring handle on `<768px`. |
| 14 | `Sheet` | `components/ui/sheet.tsx` | Composes `Dialog` backdrop/focus-trap/scroll-lock infrastructure for `side: 'left' \| 'right' \| 'bottom'`. Used for mobile nav drawer (`side="left"`), Link Edit drawer (`side="right"`), and Cart/Wishlist drawer (`side="right"`). |
| 15 | `Toast` / `Toaster` | `components/ui/toast.tsx` + `lib/stores/toast.ts` | Zustand queue (`maxVisible: 3`, auto-dismiss `4500ms`, pause on hover/focus, `role="status"` for info/success, `role="alert"` for error, `enter`/`exit` via `lib/motion.ts`, optional Undo action button). Mounted once in `app/layout.tsx`. |
| 16 | `Tooltip` | `components/ui/tooltip.tsx` | Portal-mounted, viewport-clamped (`8px` margin), `role="tooltip"` + `aria-describedby`, keyboard focus + hover open, `ESC` close, `150ms` delay. Used for collapsed sidebar icon rail labels & icon buttons. |
| 17 | `Popover` | `components/ui/popover.tsx` | Portal-mounted, click-outside + `ESC` close, focus return to trigger, viewport collision flip (`top`/`bottom`, `start`/`end`), `enter('pop')`/`exit('pop')`. Used for PageHeader info button, Notifications menu, and Account menu. |
| 18 | `Skeleton` | `components/ui/skeleton.tsx` | `variant: 'text' \| 'rect' \| 'circle'`, uses `bg-surface-3`, subtle opacity pulse disabled under `prefers-reduced-motion`, `aria-hidden="true"` inside an `aria-busy="true"` container. |
| 19 | `LockedFeature` | `components/ui/locked-feature.tsx` | Reads `useEntitlement(entitlementKey)`, renders clean `Badge` (`Pro`/`Plus`/`Ultra`) + inline lock explanation + single `Upgrade` link to `/pricing?plan=...&returnTo=...` (replaces scattered `PremiumTag` / `FeatureUpgradeModal` raw hex styles). |
| 20 | `Eyebrow` | `components/ui/eyebrow.tsx` | Keep existing `font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-brand`; add `tone: 'brand' \| 'muted'`. |

### N.6 Exact 5-PR Page-by-Page Migration Plan (N4/N5)

| PR | Title & Scope | Exact Files Migrated | Acceptance Gate |
|---|---|---|---|
| **PR N-1** | Tokens, Tailwind fixes, ESLint guard & WCAG AA contrast | `app/globals.css`, `tailwind.config.ts`, `.eslintrc.json`, `scripts/lint-tokens.ts`, `tests/design-system.test.ts`, `app/layout.tsx` (`bg-background text-foreground`) | `npm test` passes extended WCAG AA contrast across light/dark/system; zero `bg-overlay/[0.72]`, zero idle `.animate-hero-cloud`. |
| **PR N-2** | Complete 19 UI primitives + `<Dialog>` / `<Sheet>` motion & scrim fix | All files in `components/ui/*`, `lib/stores/toast.ts`, `components/ui/index.ts`, mount `<Toaster />` in `app/layout.tsx` | Dialog scrim computed alpha `0.72`, `backdrop-filter: blur(4px)`, ancestor `opacity === "1"`, focus trap/return pass. |
| **PR N-3** | Core shell, auth, search & confirm modals + Competitor cleanup | `AuthModal.tsx`, `ConfirmModal.tsx`, `DeleteConfirmModal.tsx`, `SearchCommandModal.tsx`, `PublishDraftBar.tsx`, `AccountSettingsModal.tsx`, `WorkspaceHeaderActions.tsx`, `ComparisonSection.tsx` (replace `Bitly` / `Linktree / Popl` columns with generic `"Legacy Link Shorteners"` & `"Single-Purpose Bio Tools"`), `VCardInteractiveView.tsx` (rename `'linktree'` state -> `'links'`, strip Linktree comments) | 0 competitor strings across entire repo (`tests/no-competitors.test.ts` scans all `components/` + `app/`); all 8 core modals use `<Dialog>`. |
| **PR N-4** | Workspace tool pages & 25 workspace modals | `DnsManagerModal.tsx`, `ExportCustomizerModal.tsx`, `PrintTemplateModal.tsx`, `ScanAnalyticsModal.tsx`, `LinkList.tsx` (3 modals), `PageEditor.tsx`, `MicroSaasHub.tsx` (9 modals + remove `backdrop-blur-xs` & raw hex), `CustomerMailingListManager.tsx` (8 modals), `DomainFleetOperabilities.tsx` (fix blue Preview Bio Hub button & labeled `<Checkbox>`), `BrandedDomainsManager.tsx`, `NameLaunchService.tsx`, `LinkForm.tsx`, `CampaignAnalyst.tsx`, `PlanUsageMeter.tsx` | Guest Wi-Fi + Bulk Import scrim crisp with zero greyed-out bleed; 0 `backdrop-blur-xs` in workspace tools. |
| **PR N-5** | Admin, public micro-sites, landing & pricing pages | `AdminPlatformMailingList.tsx` (4 modals), `AdminPromoManager.tsx`, `AdminUserRow.tsx`, `AiInvocationsTable.tsx`, `SessionReplayClient.tsx`, `CartWishlistDrawer.tsx`, `CatalogFrontEditorModal.tsx`, `CatalogOrdersModal.tsx`, `MenuInteractiveView.tsx`, `VCardInteractiveView.tsx` (3 modals), `PublicDynamicQrFooter.tsx` (3 modals), `ShowcaseCardGrid.tsx`, `PricingTable.tsx`, `ComprehensiveFeatureMatrix.tsx`, `app/pricing/page.tsx`, `components/landing/*` | `scripts/lint-tokens.ts` passes with **0** non-allowlisted raw hex/rgb/hsl/v4-utility/modal violations across all 100 component files. |

### N.7 Verification & Test Plan

1. **Unit & Static Tests (`tests/design-system.test.ts`, `tests/no-competitors.test.ts`):**
   - Extend `tests/design-system.test.ts` to assert WCAG AA (`>= 4.5:1` text, `>= 3.0:1` UI controls) across **all** token pairs in `:root` (light) and `.dark` (dark), including `--foreground`/`--surface-1`, `--foreground`/`--surface-2`, `--muted-foreground`/`--surface-1`, `--muted-foreground`/`--surface-2`, `--brand-foreground`/`--brand`, `--success-foreground`/`--success`, `--warning-foreground`/`--warning`, `--destructive-foreground`/`--destructive`, and `--brand`/`--surface-1`.
   - Assert `scripts/lint-tokens.ts` exits `0` (zero raw hex/rgb/hsl/arbitrary colors outside allowlist, zero `fixed inset-0` outside `dialog.tsx`/`sheet.tsx`, zero `backdrop-blur-xs`/`shadow-elevation-1`/`shadow-2xs`/`outline-hidden`).
   - Expand `tests/no-competitors.test.ts` to recursively walk **every** `.ts`/`.tsx` file in `components/` and `app/` (no hardcoded 10-file list!).
2. **Playwright Visual Regression & Computed-Style Assertions (`tests/e2e/design-system.spec.ts`):**
   - Viewports: `320×568`, `375×667`, `440×956`, `1280×800` in both `light` and `dark` color schemes.
   - **No-ancestor-opacity test:** Open Bulk Import modal from Guest Wi-Fi, open Export Customizer, open Delete Confirm, open Account Settings; walk `el.parentElement` up to `document.body` on the underlying `<main>` and `<aside>` and assert `getComputedStyle(ancestor).opacity === '1'`.
   - **Full-viewport scrim test:** Assert `[data-dialog-scrim]` bounding box covers `{ x: 0, y: 0, width: viewport.width, height: viewport.height }` (including over the sidebar) and `getComputedStyle(scrim).backdropFilter` includes `blur(`.
   - **Focus trap & return test:** Tab through dialog focusables, confirm focus wraps cleanly without escaping to sidebar; press `Escape`, confirm `document.activeElement` returns to the triggering button.
   - **Single `:focus-visible` ring test:** Keyboard-tab through Pricing FAQ, Sidebar, and Dialog controls; assert `outlineColor` resolves to `--ring` and never default browser blue `rgb(0, 95, 204)` / `-webkit-focus-ring-color`.
   - **Visual snapshots:** Baseline screenshots for Landing, Pricing, Home, Links, Guest Wi-Fi + Bulk Import open, and Settings across `375×667` and `1280×800` (light & dark).

### N.8 Commit Strategy (Workstream N)

1. `feat(tokens): add semantic surface/status/shadow tokens and lint-tokens guard (N1, N2)`
2. `feat(ui): complete 19 shared primitives and fix Dialog/Sheet overlay scrim (N3)`
3. `refactor(modals): migrate core auth/search/confirm modals and purge competitor copy (N4)`
4. `refactor(workspace): migrate 25 workspace tool modals and normalize tokens (N4)`
5. `refactor(pages): migrate admin, public micro-site, landing & pricing surfaces to tokens + Dialog (N5)`

---

# Workstream AB — Motion System (`animejs@5.1.0`)

## AB.1 Current State & Audited Gaps

Direct inspection of `package.json:25`, `node_modules/animejs`, `lib/motion.ts`, and `app/globals.css` confirmed:

1. **Installed Version & Verified Modular Exports (`animejs@5.1.0`):**
   - Runtime verification against `node_modules/animejs` confirms `animejs@5.1.0` ships granular ESM subpath exports:
     - `animejs/animation` -> `animate`, `JSAnimation`
     - `animejs/timeline` -> `createTimeline`, `Timeline`
     - `animejs/utils` -> `stagger`, `cleanInlineStyles`, `set`, `get`, `remove`
     - `animejs/easings/spring` -> `createSpring`, `spring`, `Spring`
     - `animejs/events` -> `onScroll`, `ScrollObserver`
     - `animejs/scope` -> `createScope`, `Scope`
     - `animejs/draggable` -> `createDraggable`, `Draggable`
     - `animejs/svg` -> `createDrawable`, `createMotionPath`, `morphTo`
   - **Bundle Size Audit (Critical Finding):** Full `animejs/dist/bundles/anime.esm.min.js` is **128.1 KB raw / 44.8 KB gzipped**. Currently `lib/motion.ts:41` calls `import('animejs')` (the top-level barrel!), which risks bundling unused `text`, `layout`, `draggable`, and `svg` modules into the landing chunk and blowing the **`<= 18 KB` gzipped** landing budget. Switching to per-subpath dynamic imports (`import('animejs/animation')`, `import('animejs/events')`, etc.) keeps the initial landing motion chunk at **~9–13 KB gzipped**.
2. **Current `lib/motion.ts` Gaps (274 lines):**
   - Only `enter`, `exit`, `countUp`, `staggerIn`, `drawPath` exist; `collapse` (`line 264`) and `expand` (`line 270`) are **un-animated stubs** (`el.style.gridTemplateRows = '0fr'`).
   - **Missing required helpers:** `slideIndicator`, `spring`, `scrollReveal`, `createMotionScope` (`createScope`), `createMotionTimeline` (`createTimeline`), `attachDraggable` (`createDraggable`).
   - **Zero real usage:** `lib/motion.ts` is imported in only **1** file in the entire repository (`components/WrappedStoryPlayer.tsx:7`, using only `prefersReducedMotion()`).
   - **No `will-change` lifecycle cleanup** and `app/globals.css:125-133` still holds permanent idle `will-change: transform` on `.animate-hero-cloud` / `.animate-hero-cloud-slow`.
   - **No user-level reduced motion setting** persisted in `UserExperienceSettings` (`lib/theme.ts:3-11`).

---

## AB.2 Database & Prisma Schema Changes

Add an optional JSON/column preference on `User` (shared with AA2/AC timezone & preferences migration — additive, nullable, zero-downtime):

```prisma
// prisma/schema.prisma — additive columns on model User
model User {
  // ...existing columns
  timezone       String   @default("Africa/Lagos") // IANA TZ for AC greeting & rollups
  reducedMotion  Boolean? // null = follow OS prefers-reduced-motion; true/false = explicit override
}
```

- **Migration:** `prisma migrate dev --name add_user_timezone_and_motion_pref` (additive `ALTER TABLE "User" ADD COLUMN "timezone" TEXT NOT NULL DEFAULT 'Africa/Lagos', ADD COLUMN "reducedMotion" BOOLEAN;` — instant metadata-only lock in Postgres 11+, zero backfill downtime).

---

## AB.3 Upgraded `lib/motion.ts` Architecture & Typed API

**File:** `lib/motion.ts` (client-safe, SSR-inert, never executes `animejs` during SSR).

### Granular Subpath Loaders (Zero Barrel Bloat)

```ts
const loadAnimation = () => import('animejs/animation');
const loadTimeline  = () => import('animejs/timeline');
const loadUtils     = () => import('animejs/utils');
const loadSpring    = () => import('animejs/easings/spring');
const loadEvents    = () => import('animejs/events');
const loadScope     = () => import('animejs/scope');
const loadDraggable = () => import('animejs/draggable');
const loadSvg       = () => import('animejs/svg');
```

### Complete Exported API & Contracts

| Exported Function / Type | Signature | Token / Physics Spec | Reduced-Motion & Cleanup Behavior |
|---|---|---|---|
| `prefersReducedMotion()` | `() => boolean` | Reads `userReducedMotionOverride ?? window.matchMedia('(prefers-reduced-motion: reduce)').matches`; SSR defaults to `true`. | Listens to `matchMedia` change events + Zustand user preference store. |
| `setReducedMotionPreference(v)` | `(reduced: boolean \| null) => void` | Persists to `dynamicqr_user_preferences.reducedMotion` & syncs `document.documentElement.dataset.reducedMotion`. | Immediately cancels active non-essential animations when toggled `true`. |
| `readMotionTokens()` | `() => { fast: number; base: number; slow: number; ease: string }` | Reads `--motion-fast` (`150ms`), `--motion-base` (`220ms`), `--motion-slow` (`320ms`), `--ease-standard` (`cubic-bezier(0.22, 1, 0.36, 1)`) from `:root`. | Pure fallback values if `window` unavailable. |
| `enter(el, preset, opts?)` | `(el: HTMLElement \| null, preset?: 'fade' \| 'dialog' \| 'sheet' \| 'slideLeft' \| 'slideRight' \| 'slideUp' \| 'pop', opts?: MotionOptions) => MotionHandle` | Uses `animejs/animation` `animate()`; sets `will-change: transform, opacity` on start, clears `will-change: auto` & inline transform in `onComplete`/`cancel`. | Instant `opacity: '1'; transform: 'none'` with resolved `finished` promise. |
| `exit(el, preset, opts?)` | `(el: HTMLElement \| null, preset?: MotionPreset, opts?: MotionOptions) => MotionHandle` | Duration `--motion-fast` (`150ms`), `inCubic` easing; clears `will-change` on finish. | Instant `opacity: '0'`, resolves immediately so unmounts don't hang. |
| `expand(el, opts?)` | `(el: HTMLElement \| null, opts?: { duration?: number }) => MotionHandle` | Measures `el.scrollHeight`, animates `height: [0, targetPx]` + `opacity: [0, 1]` over `--motion-base` (`220ms`), then resets `height: 'auto'` & `overflow: ''` on complete. | Instant `height: 'auto'; opacity: '1'; display: ''`. |
| `collapse(el, opts?)` | `(el: HTMLElement \| null, opts?: { duration?: number }) => MotionHandle` | Locks `height` to current `offsetHeight`, sets `overflow: 'hidden'`, animates `height: [current, 0]` + `opacity: [1, 0]` over `--motion-fast` (`150ms`). | Instant `height: '0px'; opacity: '0'; overflow: 'hidden'`. |
| `slideIndicator(indicatorEl, targetEl, containerEl)` | `(indicator: HTMLElement \| null, target: HTMLElement \| null, container: HTMLElement \| null) => MotionHandle` | Computes `x = target.offsetLeft`, `width = target.offsetWidth`; animates `translateX` + `width` via `createSpring({ stiffness: 420, damping: 34, mass: 0.8 })`. | Instant `transform = translateX(${x}px); width = ${width}px`. |
| `countUp(el, from, to, format?)` | `(el: HTMLElement \| null, from: number, to: number, format?: (n: number) => string) => MotionHandle` | Animates proxy `{ val: from }` to `to` over `--motion-slow` (`320ms`–`480ms`, `outExpo`), `tabular-nums` prevents layout jitter. | Immediately sets `el.textContent = format(to)`. |
| `drawPath(svgEl, opts?)` | `(svgEl: SVGGeometryElement \| SVGGeometryElement[] \| null, opts?: { duration?: number; staggerMs?: number }) => MotionHandle` | Uses `animejs/svg` `createDrawable(svgEl)` + `animate(drawable, { draw: '0 1', duration: slow, ease: 'outCubic' })`. | Immediately sets `strokeDasharray = 'none'; strokeDashoffset = '0'`. |
| `staggerIn(els, opts?)` | `(els: HTMLElement[], opts?: { stepMs?: number; maxAnimated?: number; y?: number }) => MotionHandle` | Caps staggered items at `maxAnimated = 10` (items `>10` appear instantaneously at `opacity: 1` so long lists never lag); uses `stagger(stepMs)` (`default 28ms`, `12ms` for sidebar labels). | Instant `opacity: '1'; transform: 'none'` for all elements. |
| `spring(el, props, physics?)` | `(el: HTMLElement \| null, props: Record<string, unknown>, physics?: { stiffness?: number; damping?: number; mass?: number; velocity?: number }) => MotionHandle` | Uses `animejs/easings/spring` `createSpring()` + `animate()`. Default `{ stiffness: 360, damping: 30, mass: 1 }`. | Applies target numeric/transform properties directly with zero oscillation. |
| `scrollReveal(el, opts?)` | `(el: HTMLElement \| null, opts?: { y?: number; threshold?: number; once?: boolean; delay?: number }) => MotionHandle` | Uses `animejs/events` `onScroll({ target: el, enter: 'bottom-=12% top', leave: 'top bottom', sync: false })` + `once: true` default; disconnects observer after first reveal and clears `will-change`. | Instant `opacity: '1'; transform: 'none'`; never registers a scroll observer. |
| `createMotionScope(rootEl, setup)` | `(root: HTMLElement \| null, setup: (ctx: MotionScopeCtx) => void) => () => void` | Wraps `animejs/scope` `createScope({ root }).add(...)`. Returns cleanup function calling `scope.revert()` on React `useEffect` unmount — guaranteeing zero orphaned RAF loops or leaked inline styles. | Executes instant reduced-motion fallback without creating an `animejs` Scope. |
| `createMotionTimeline(opts?)` | `(opts?: { loop?: boolean; autoplay?: boolean }) => Promise<MotionTimelineHandle>` | Wraps `animejs/timeline` `createTimeline()` for multi-step choreography (`WrappedStoryPlayer`, `HeroArt`). | Returns deterministic no-op timeline that snaps immediately to final frame. |
| `attachSheetDrag(panelEl, handleEl, onDismiss)` | `(panel: HTMLElement \| null, handle: HTMLElement \| null, onDismiss: () => void) => () => void` | Uses `animejs/draggable` `createDraggable(panel, { trigger: handle, x: false, y: { snap: [0] }, releaseEase: createSpring({ stiffness: 380, damping: 32 }) })`. Dismisses if dragged `> 96px` downward or velocity `> 600px/s`; otherwise snaps back with spring. | Disabled under reduced-motion (tap backdrop or close button still works). |

**React Hook Companion (`lib/useMotionScope.ts`):**
- `useMotionScope(rootRef, setupFn, deps)` — registers `createMotionScope`, calls `revert()` on unmount/dep change, and re-evaluates cleanly if user toggles `reducedMotion`.

---

## AB.4 API Routes & Server Actions

- **`PATCH /api/settings/preferences`** (or Server Action `updateUserPreferencesAction` in `app/auth-actions.ts`):
  - **Zod Schema:** `z.object({ timezone: z.string().min(1).max(64).optional(), reducedMotion: z.boolean().nullable().optional(), analyticsDensity: z.enum(['comfortable', 'compact']).optional(), qrPrecision: z.enum(['H', 'Q', 'M']).optional(), soundEffects: z.boolean().optional() })`
  - **Validation:** Validates `timezone` via `Intl.supportedValuesOf('timeZone').includes(tz)` (returns `400` RFC 9457 problem on invalid IANA TZ).
  - **Auth:** Requires authenticated `session.userId` (scoped strictly to `where: { id: session.userId }`; zero IDOR).

---

## AB.5 Complete Surface Integration Plan (AB2 — All 10 Surfaces)

| # | Surface & File(s) | Exact Motion Choreography | `lib/motion.ts` Helper(s) | Reduced-Motion Behavior |
|---|---|---|---|---|
| 1 | **Sidebar Collapse / Expand** (`components/shell/AppSidebar.tsx`) | Desktop rail transitions width **`232px <-> 72px`** (`--motion-base`, `220ms`, `outCubic`) — note: matches AA3 `232px` expanded width (`264px` legacy sidebar retired). Expanding staggers nav labels in with **`12ms`** step (`opacity: [0, 1], translateX: [-6, 0]`). Collapsing fades labels out in `90ms` before width settles. | `createMotionScope`, `spring` / `enter`, `staggerIn(labels, { stepMs: 12 })` | Instant width swap (`232px` <-> `72px`) and label visibility toggle. |
| 2 | **Dialog & Mobile Sheet** (`components/ui/dialog.tsx`, `components/ui/sheet.tsx`) | Scrim fades `[0 -> 1]` (`150ms`); desktop panel runs `enter(panel, 'dialog')` (`translateY: [12, 0], scale: [0.98, 1]`); mobile `<768px` sheet runs `enter(panel, 'sheet')` (`translateY: [28, 0]`) + `attachSheetDrag()` on drag handle with spring snap-back/dismiss. On close, waits for `exit(panel)` (`150ms`) before unmounting portal. | `enter`, `exit`, `attachSheetDrag` | Immediate mount/unmount with zero delay. |
| 3 | **Tabs & Segmented Controls** (`components/ui/tabs.tsx`, `PricingTable.tsx` billing toggle, `AnalyticsHub` range switch) | Active pill background thumb glides smoothly from previous tab rect to newly selected tab rect using spring physics (`stiffness: 420, damping: 34`). | `slideIndicator` | Instant thumb reposition (`transition: none`). |
| 4 | **Platform Suite & Pricing Accordions** (`components/landing/PlatformToolsSection.tsx`, `components/PricingTable.tsx` FAQ) | Desktop 6-panel Platform Suite smoothly expands active panel width & reveals caption; mobile `<768px` accordion & Pricing FAQ smoothly animate panel height `0 <-> scrollHeight` + chevron rotation `0deg <-> 180deg`. | `expand`, `collapse` | Instant open/close height swap. |
| 5 | **List First-Load Stagger & Item Removal** (`components/LinkList.tsx`, `components/home/RecentItemsCard.tsx`, `components/home/NeedsAttentionCard.tsx`) | On initial render, up to first 8 rows stagger in (`stepMs: 24`, `y: 6`). Deleting/archiving/dismissing a row runs `collapse(rowEl)` (`150ms`) before removing from React state so sibling rows glide upward cleanly. | `staggerIn`, `collapse` | Rows render immediately at `opacity: 1`; deletions remove immediately. |
| 6 | **KPI `countUp` & Chart `drawPath`** (`app/analytics/page.tsx`, `components/home/ThisWeekMetrics.tsx`, `components/ScanAnalyticsModal.tsx`) | Numeric KPIs count from `0` (or previous range value) to target with `tabular-nums` (`360ms`, `outExpo`). SVG trend sparklines & donut arcs draw smoothly via `createDrawable` (`420ms`). | `countUp`, `drawPath` | Final numbers and full SVG strokes render immediately. |
| 7 | **Wrapped Story & `HeroArt` Timelines** (`components/WrappedStoryPlayer.tsx`, `components/EntryPromoModal.tsx` / `SiteModal` `HeroArt`, `components/landing/HeroSection.tsx`) | `WrappedStoryPlayer` drives the 5.5s top segment fill bar, slide entrance, and hero metric `countUp` via a single pauseable `createMotionTimeline()` (pauses cleanly on Space/Pause button). `SiteModal` `HeroArt` inline SVG animates QR finder rings + route nodes once on open. `HeroSection` clouds replace CSS idle `will-change` with IntersectionObserver-gated gentle drift (pauses when hero scrolls offscreen). | `createMotionTimeline`, `countUp`, `drawPath` | Wrapped progress shows static step fill (no auto-advance, already honored); `HeroArt` & clouds render static crisp SVG. |
| 8 | **Routing Simulator Cross-Fade** (`components/landing/RoutingEngineSection.tsx`) | Switching `iOS` / `Android` / `Desktop` tabs cross-fades the hardware device frame (`exit('fade')` -> `enter('slideUp')`, `180ms`) and pulses the matched routing rule row border (`--brand`). | `enter`, `exit`, `slideIndicator` | Instant device swap and static matched-rule highlight. |
| 9 | **Page Studio v2 Panels, Draggable & Published Scroll Presets** (`components/builder/BuilderShell.tsx`, `LeftPanel.tsx`, `RightInspector.tsx`, `lib/builder/render.tsx`) | Left/Right inspector drawers slide via `enter('slideLeft'/'slideRight')`; canvas block reorder uses `createDraggable` with spring drop settlement; published pages support typed block `motionPreset: 'none' \| 'fadeUp' \| 'scaleIn' \| 'slideIn'` executed via `scrollReveal` (`onScroll`, once-only, client island `<PageMotionHydrator />`). | `enter`, `exit`, `createDraggable`, `spring`, `scrollReveal` | Builder panels toggle instantly; published page blocks render visible (`opacity: 1`) with zero scroll listeners. |
| 10 | **Landing Scroll-Reveal** (`components/AppleProductTour.tsx` & `components/landing/*`) | Each below-the-fold landing section (`RoutingEngineSection`, `PlatformToolsSection`, `StudioAndAnalyticsSection`, `IndustryPlaybooksSection`, `ComparisonSection`, `ClosingCtaSection`) reveals once when `12%` enters viewport (`y: 16 -> 0`, `opacity: 0 -> 1`, `260ms`). Above-the-fold `HeroSection` NEVER waits for scroll-reveal (protects LCP!). | `scrollReveal` | Zero observers attached; all sections immediately visible at `opacity: 1`. |

---

## AB.6 Verification, Bundle Budget & Test Plan (AB3)

1. **Bundle-Size Budget Enforcement (`scripts/check-motion-bundle.ts`):**
   - Runs after `next build` in CI.
   - Parses `.next/build-manifest.json` and `.next/app-build-manifest.json` for the landing route (`/`).
   - Verifies:
     - Zero synchronous static imports of `animejs` in initial shared chunks (`gzip` delta on initial landing JS **`<= 18 KB`**; target `<= 12 KB` via lazy subpath chunks).
     - `animejs/draggable` and `animejs/svg` are split into async chunks not loaded on initial `/` hero paint.
2. **Unit Tests (`tests/motion.test.ts`):**
   - Test all 12 exports (`enter`, `exit`, `expand`, `collapse`, `slideIndicator`, `countUp`, `drawPath`, `staggerIn`, `spring`, `scrollReveal`, `createMotionScope`, `createMotionTimeline`) under `setReducedMotionPreference(true)` verifying immediate final styles, zero timers left running, and `willChange !== 'transform'`.
   - Test unmount cleanup: invoking `handle.cancel()` or `scopeCleanup()` before async `import()` resolves prevents `animate()` from ever running on detached DOM nodes.
   - Static audit assertion: zero `will-change:` declarations in `app/globals.css`, and zero direct imports of `'animejs'` outside `lib/motion.ts`.
3. **Playwright Reduced-Motion & Interaction Tests (`tests/e2e/motion.spec.ts`):**
   - Run with `page.emulateMedia({ reducedMotion: 'reduce' })`: open Dialog, toggle sidebar (`[`), switch tabs, scroll landing page -> assert `document.getAnimations().filter(a => a.playState === 'running').length === 0` and all revealed sections have `opacity === '1'`.
   - Run with default motion: press `[` to collapse sidebar -> assert `<aside>` transitions from `232px` to `72px` and back cleanly with zero stuck inline `will-change` after completion.

### AB.7 Commit Strategy (Workstream AB)

1. `feat(motion): upgrade lib/motion.ts to animejs@5.1.0 modular subpaths with full helper suite (AB1)`
2. `feat(motion): wire Dialog/Sheet, Sidebar, Tabs, Accordions, KPIs, Wrapped, Routing, Studio & Landing (AB2)`
3. `test(motion): add bundle-size budget script, unit coverage, and Playwright reduced-motion tests (AB3)`

---

# Workstream AA — App Shell

## AA.1 Current State & Audited Gaps

Direct inspection of `components/WorkspaceShell.tsx` (1,367 lines), `components/HomeTabs.tsx` (152 lines), `components/HeaderNav.tsx` (567 lines), `components/WorkspaceOverviewTab.tsx` (1,502 lines), `components/AccountSettingsModal.tsx` (725 lines), `components/MicroSaasHub.tsx`, `app/page.tsx`, `app/pricing/page.tsx`, and `lib/plans.ts` verified **every** structural chrome defect:

1. **Three Stacked Header Bands (~260–310px vertical waste before content):**
   - Band 1: `AnnouncementBar` (`HomeTabs.tsx:102`, `~36px`) + Mobile Top Bar (`WorkspaceShell.tsx:483-557`, `~68px`) OR Broadcast Banner (`WorkspaceShell.tsx:1167-1184`, `~56px`).
   - Band 2: Editorial Page Header (`WorkspaceShell.tsx:1187-1235`, `~110px`: breadcrumb + `<h1>` + 2-line subtitle + `<ThemeSoundControls />` + `Preview Promo` + `<NewToolDropdown />` + `All Tools`).
   - Band 3: Tool Banner Cards inside `MicroSaasHub.tsx:1279-1356, 1590-1595, 1912-1935, 2100-2110` (`~85–100px`), repeating title, `0 / 999999 published`, and yet another `New ...` button.
   - In addition, `WorkspaceOverviewTab.tsx:791-861` renders its **own** duplicate top header island (title + search + `<ThemeSoundControls />` + avatar/email pill + notification bell), AND `WorkspaceShell.tsx:481,1160` hardcodes `bg-[#090A0E] text-white` when `activeSection === 'overview'`, breaking light mode!
2. **Duplicate Theme Controls Across 6 Files:**
   - `WorkspaceShell.tsx:511` (`<ThemeSoundControls compact showSound={false} />`)
   - `WorkspaceShell.tsx:1206` (`<ThemeSoundControls showSound={false} />`)
   - `WorkspaceOverviewTab.tsx:802` (`<ThemeSoundControls showSound={false} />`)
   - `HeaderNav.tsx:305` (`<ThemeSoundControls showSound={false} />` for visitors) AND `HeaderNav.tsx:435-467` (inline 3-way switcher in Account dropdown)
   - `AccountSettingsModal.tsx:314-346` (another 3-way switcher inside Settings modal)
   - `app/pricing/page.tsx:117` (`<ThemeSoundControls />`)
3. **Admin Promo Testing Leaked Into User Chrome:**
   - `WorkspaceShell.tsx:522-530` (mobile `Modal` button)
   - `WorkspaceShell.tsx:647-673` (desktop sidebar `Test Promo Modal`)
   - `WorkspaceShell.tsx:974-991` (mobile drawer `Test Promo Modal`)
   - `WorkspaceShell.tsx:1207-1217` (desktop header `Preview Promo`)
4. **Duplicate Create Actions:**
   - Desktop sidebar `New QR Code` (`WorkspaceShell.tsx:632-644`), mobile drawer `New QR Code` (`WorkspaceShell.tsx:965-972`), header `New ▾` (`WorkspaceShell.tsx:1219-1222` / `NewToolDropdown.tsx`), and per-tool `+ New ...` buttons inside `MicroSaasHub.tsx`.
5. **Bloated 18-Link Sidebar (`w-64 lg:w-72` = 256px/288px) & Email Repetition:**
   - `WorkspaceShell.tsx:355-423, 737-839` renders 18 items across 3 groups (`WORKSPACE`, `APPS & SERVICES`, `PLATFORM` + 4 separate Admin links).
   - Sidebar footer (`WorkspaceShell.tsx:867-879`) prints `userName` + `tierName` + `user.email` (repeating email already shown in Account dropdown & Settings).
   - Desktop collapse button (`WorkspaceShell.tsx:587-595, 617-625`) sits in an inconsistent column stack when collapsed and lacks `[` hotkey or roving tabindex.
6. **Residual `999999` & `$999.00` Magic Limits:**
   - `lib/plans.ts:181-199` (`link_slots: 999999`, `scans_monthly: 999999`, `custom_domains: 999999`, `vcard: 999999`, `wifi: 999999`, `menu: 999999`, `shortener: 999999`, etc.) — directly rendered in `MicroSaasHub.tsx:1355, 1593, 1917, 2104` as `0 / 999999 published`!
   - `app/page.tsx:174-175` (`const aiLimitUsd = isAdmin ? 999.0 : ...`) — directly rendered in `PlanUsageMeter.tsx:165` as `$0.00 / $999.00`!
   - `lib/stripe.ts:48` (`maxLinks: 999999`), `lib/ai/features/campaign-orchestrator.ts:89` (`ultra: 999999`), `app/api/links/[id]/export/route.ts:59` (`999999`).

---

## AA.2 Database & Prisma Schema Changes

No new tables required for AA; reads `User.tier`, `User.timezone`, `DomainOrder.status/expiresAt`, `PagePublication` (Y), `GraceWindow` (Z), and `AiCache` (`system_sovereignty_config` for maintenance/system banner).

---

## AA.3 Shared Types, Theme Store, Navigation Registry & Legacy Redirect Map

### AA3.A Single Shared Theme Store (`lib/stores/theme.ts`)

Replaces scattered `localStorage` + `CustomEvent('dynamicqr-theme-change')` polling across `ThemeSoundControls.tsx`, `HeaderNav.tsx`, `AccountSettingsModal.tsx`, `ThemeProvider.tsx`, and `SearchCommandModal.tsx`:

```ts
// lib/stores/theme.ts
import { create } from 'zustand';
import type { ThemeMode } from '@/lib/theme';

export interface ThemeStoreState {
  mode: ThemeMode; // 'system' | 'light' | 'dark'
  resolved: 'light' | 'dark';
  hydrated: boolean;
  setMode: (mode: ThemeMode) => void;
  cycleMode: () => void; // light -> dark -> system (landing icon button only)
  syncFromSystem: () => void;
}
```

- `ThemeProvider.tsx` hydrates `useThemeStore` once on mount, listens to `prefers-color-scheme` and `storage` cross-tab events, and toggles `.dark` + `colorScheme` on `document.documentElement`.
- Inline FOUC script in `app/layout.tsx:76-92` remains intact reading `localStorage.getItem('dynamicqr_theme')` before first paint.

### AA3.B Canonical 8-Destination Navigation Registry (`lib/navigation/shellNav.ts`)

```ts
export type ShellDestinationId =
  | 'home'
  | 'links'
  | 'pages'
  | 'analytics'
  | 'audience'
  | 'domains'
  | 'integrations'
  | 'admin';

export interface ShellSubTab {
  id: string;
  label: string;
  badgeCount?: number;
}

export interface ShellDestination {
  id: ShellDestinationId;
  label: string;
  href: string; // canonical route
  iconName: 'Home' | 'QrCode' | 'LayoutTemplate' | 'BarChart3' | 'Users' | 'Globe' | 'Plug' | 'Shield';
  description: string; // rendered ONLY inside the App Bar info Popover
  adminOnly?: boolean;
  tabs?: ShellSubTab[];
}
```

| # | Destination | Canonical Route | In-Page `44px` Sub-Tabs (Optional) | Primary Contextual CTA |
|---|---|---|---|---|
| 1 | **Home** | `/#workspace?section=home` (and `/dashboard/home`) | None (chrome height `<= 72px` desktop) | None in App Bar (Create Hub `W1` is primary on page) |
| 2 | **Links** | `/#workspace?section=links` | `Dynamic QR` \| `Short Links` \| `Guest Wi-Fi` \| `Import` \| `Print sheets` | `New Link` (opens contextual create modal/drawer for active tab) |
| 3 | **Pages** | `/#workspace?section=pages` | `Business Pages` \| `Digital vCards` \| `Bio Hubs` \| `Templates & Looks` | `New Page` |
| 4 | **Analytics** | `/analytics` | `Overview` \| `Links & Pages` \| `Insights` \| `Reports` | `Export CSV` |
| 5 | **Audience** | `/#workspace?section=audience` | `Mailing Lists` \| `Subscribers` \| `Broadcasts` \| `Leads` \| `Wrapped` | `New Broadcast` |
| 6 | **Domains** | `/#workspace?section=domains` | `Branded Domains` \| `Register & Email` | `Connect Domain` |
| 7 | **Integrations** | `/integrations` | `Directory` \| `Connected apps` \| `Build your own` | `Create API Key` |
| 8 | **Admin** *(platform admin only)* | `/admin` | `Users` \| `Promos` *(contains Preview Promo Modal!)* \| `AI Usage` \| `Analytics` \| `Sessions` | `New Promo` |
| — | **Settings** *(pinned sidebar footer)* | `/settings` | Secondary left settings nav (`Personal`, `Workspace`, `Developer`, `AI`) | — |

### AA3.C Exact Legacy Section & Route Redirect Table (`lib/navigation/redirects.ts`)

Enforced identically in `app/dashboard/[[...slug]]/page.tsx` (server `redirect()`), `WorkspaceShell.tsx` URL parser (`?section=`, `?tab=`, `#workspace?section=`, `#workspace/<slug>`), and `SearchCommandModal.tsx`:

| Legacy Input (`?section=` / `#workspace/` / `/dashboard/...`) | Canonical Destination | Active Sub-Tab | HTTP / Client Behavior |
|---|---|---|---|
| `all` | `home` | — | `308` redirect (server) / `replaceState` to `section=home` |
| `overview` | `home` | — | `308` redirect (server) / `replaceState` to `section=home` |
| `links` | `links` | `qr` | Resolve directly |
| `shortener` | `links` | `shortener` | Resolve to `Links` -> `Short Links` tab |
| `wifi` | `links` | `wifi` | Resolve to `Links` -> `Guest Wi-Fi` tab |
| `menu` | `pages` | `business` | Resolve to `Pages` -> `Business Pages` tab |
| `vcard` | `pages` | `vcard` | Resolve to `Pages` -> `Digital vCards` tab |
| `analyst` | `/analytics?tab=insights` | `insights` | Redirect to `/analytics?tab=insights` |
| `mailing` | `audience` | `lists` | Resolve to `Audience` -> `Mailing Lists` tab |
| `domains` | `domains` | `branded` | Resolve to `Domains` -> `Branded Domains` tab |
| `namelaunch` | `domains` | `register` | Resolve to `Domains` -> `Register & Email` tab |
| `pricing` | `/pricing` | — | Redirect to `/pricing` |
| `admin/*` | `/admin` | mapped subtab | Admin-guarded route; non-admin receives `403` / redirect to Home |

### AA3.D Purging All `999999` and `$999.00` Sentinels

Replace every remaining sentinel across the codebase with `null` (= unlimited) via `lib/entitlements.ts`:
- `lib/plans.ts:181-199`: Change all `999999` fields on `PLANS.ultra` to `null`; update `PlanLimits` interface types from `number` to `number | null`.
- `lib/stripe.ts:48`: Change `maxLinks: 999999` to `maxLinks: null`.
- `lib/ai/features/campaign-orchestrator.ts:89`: Read from `ENTITLEMENTS[tier].links_total` (`null` = unlimited) instead of `{ ultra: 999999 }`.
- `app/api/links/[id]/export/route.ts:59`: Change `999999` to `null` (unlimited rows stream with `take: undefined`).
- `app/page.tsx:174-176`: Change `isAdmin ? 999.0 : ...` to `isAdmin ? null : (ENTITLEMENTS[tier].ai_credits_monthly_cents / 100)`.
- `components/MicroSaasHub.tsx:1355, 1593, 1917, 2104`: Delete tool banner cards entirely; where meta chip displays count in the App Bar, format via `formatQuotaChip(used, limit)` -> returns `"{used} active"` when `limit === null`, or `"{used} / {limit}"` when capped. Never renders `999999` or `$999.00`.

---

## AA.4 API Routes & Server Actions

- **`GET /api/shell/notices`** (or hydrated in SSR `app/page.tsx` + shared layout helper `lib/shell/getPriorityNotice.ts`):
  - **Auth:** Authenticated user (`getCurrentUser()`).
  - **RBAC + Entitlements:** Checks `can(actor, 'billing:manage')` for billing CTAs; reads `GraceWindow` (Z), `PagePublication` (Y), and `AiCache` (`system_sovereignty_config`).
  - **Priority Resolver (returns at most 1 notice object or `null`):**
    1. `maintenance_bypass` (admin only when maintenance mode active)
    2. `billing_past_due` (severity `destructive`, CTA `/settings?section=billing`, non-dismissible)
    3. `downgrade_grace` (`Z`, severity `warning`, `"Grace window ends in N days · Keep your items"`, CTA `/settings?section=billing&grace=1`)
    4. `trial_expiring` (`Y`, severity `warning`, `"Your free Business Page trial ends in N days"`, CTA `/pricing`)
    5. `system_broadcast` (severity `info`, dismissible per message hash in `sessionStorage`).
  - **Strict Height:** Single-line `36px` (`h-9`) bar; never stacks multiple notices.

---

## AA.5 UI Components, Responsive Mobile-First Spec & Accessibility

### AA5.A Component Architecture (`components/shell/`)

1. **`components/shell/PriorityNoticeBar.tsx`:**
   - Exact height `h-9` (`36px`), `sticky top-0 z-50`, updates `--notice-bar-height: 36px` (or `0px` when empty/dismissed).
   - Single-line truncated message + concise action link + dismiss `IconButton` (when dismissible).
2. **`components/shell/AppBar.tsx`:**
   - Exact height: **`h-14` (`56px`) on `md+` (`>=768px`)**, **`h-12` (`48px`) on `<768px`**; `sticky top-[var(--notice-bar-height,0px)] z-40 bg-background/90 backdrop-blur-md border-b border-border`.
   - **Left cluster:**
     - `<768px`: Hamburger `IconButton` (`44px`, opens `<Sheet side="left">`) + active destination `<h1>` (`text-base font-bold truncate`).
     - `>=768px`: Single visible `<h1>` (`text-lg font-bold tracking-tight truncate`) + Info `IconButton` (`aria-label="About {title}"`, opens `<Popover>` showing `destination.description`) + optional single `Badge` meta chip (e.g., `12 active`).
   - **Right cluster (strictly capped controls — zero clutter):**
     - `<768px`: Phone-only `+` Create `IconButton` (`aria-label="Create new"`, opens Create Hub modal) + Search `IconButton` + Account Avatar trigger.
     - `>=768px`: Single contextual primary `Button` (when section defines one) + Compact `⌘K` Search trigger (`w-44 lg:w-56 h-9`) + Notifications `IconButton` (with unread dot, opens `<Popover>` showing top 3 `Needs Attention` items) + Account Menu trigger (Avatar + chevron, opens `<Popover>`).
   - **Account Menu `<Popover>` (In-App Single Theme Control):**
     - Identity block (display name, plan badge, email shown ONLY inside the open dropdown, never duplicated on sidebar footer).
     - **Theme 3-way Radio Group** (`role="radiogroup" aria-label="Appearance"`, options: `System` | `Light` | `Dark`, each `role="radio" aria-checked`, arrow-key navigable) — **the ONLY theme control anywhere in the authenticated app**.
     - Links: `Settings` (`/settings`), `Billing & Plan` (`/settings?section=billing`), `Admin Console` (if `isPlatformAdmin`), `Sign out`.
3. **`components/shell/InPageTabs.tsx`:**
   - Optional sticky secondary bar (`h-11` = `44px`, `sticky top-[calc(var(--notice-bar-height,0px)+56px)]` desktop / `+48px` mobile, `z-30 bg-background/95 border-b border-border`).
   - Horizontal scroll without wrapping (`overflow-x-auto no-scrollbar`) on `320px–440px`, wired to `Tabs` with `slideIndicator`.
4. **`components/shell/AppSidebar.tsx`:**
   - **Widths:**
     - `>= 1280px` (`xl`): `232px` expanded (`w-[232px]`), collapsible to `72px` (`w-[72px]`) via header toggle button or `[` keyboard shortcut; persisted in `localStorage('dynamicqr_sidebar_collapsed')`.
     - `768px–1279px` (`md`–`lg`): defaults to `72px` icon rail (`w-[72px]`), expandable to `232px` overlay or rail toggle.
     - `< 768px`: unmounted from flex row; rendered inside `<Sheet side="left" className="w-[272px] max-w-[85vw]">`.
   - **Structure (top to bottom):**
     1. **Header (`h-14`, aligned flush with AppBar):** Brand QR mark + `"DynamicQR"` wordmark + collapse `IconButton` (`aria-label="Collapse sidebar ( [ )"`, cleanly docked inside header — **never floating or overlapping nav items**!).
     2. **Top Primary Action:** Full-width `+ Create` `Button` (`variant="brand"`) when expanded, centered `44px` `+` `IconButton` when collapsed. Opens Create Hub modal or focuses Home Create Hub.
     3. **Primary Nav (`<nav aria-label="Workspace navigation">`):** 7 destinations (`Home`, `Links`, `Pages`, `Analytics`, `Audience`, `Domains`, `Integrations`) + 8th (`Admin`) strictly when `isPlatformAdmin`.
        - **3px Active Left Accent Bar:** `before:absolute before:left-0 before:inset-y-1.5 before:w-[3px] before:rounded-r-full before:bg-brand` on active item (`aria-current="page"`).
        - **Roving `tabindex`:** Active item has `tabIndex={0}`, inactive items `tabIndex={-1}`; `ArrowDown`/`ArrowUp`/`Home`/`End` move focus cleanly across destinations.
        - **Collapsed Tooltips:** Every icon rail item wraps in `<Tooltip content={item.label} side="right">`.
     4. **Pinned Bottom Footer:**
        - `Settings` nav link (`/settings`) with gear icon.
        - Compact Account & Plan pill: `32px` Avatar + `displayName` + `tier` `<Badge>` (**zero email address repetition!**). Clicking opens `/settings` or Account menu.
5. **`components/shell/ThemeCycleButton.tsx` (Landing & Public Pages ONLY):**
   - Single `44px` circular `IconButton` cycling `Light -> Dark -> System` with crisp icon (`Sun`/`Moon`/`Laptop`) and `aria-label="Switch theme (current: ...)"`.
   - Mounted ONLY on unauthenticated / public marketing headers (`HeaderNav.tsx` when signed-out or on `/product-tour`, and `app/pricing/page.tsx`).
   - Delete `<ThemeSoundControls />` from `WorkspaceShell.tsx`, `WorkspaceOverviewTab.tsx`, `AccountSettingsModal.tsx`, and `app/pricing/page.tsx` (retire `ThemeSoundControls.tsx` completely once Sound toggle lives in `/settings?section=profile`).

### AA5.B Strict Chrome Height Budget Verification Table

| Viewport | Condition | Notice Bar | App Bar | In-Page Tabs | Total Chrome | Hard Budget | Pass? |
|---|---|---:|---:|---:|---:|---:|---|
| `1280×800` | No tabs (e.g. Home) | `0px` | `56px` | `0px` | **`56px`** | `<= 72px` | PASS (`16px` margin) |
| `1280×800` | With tabs (e.g. Links, Pages) | `0px` | `56px` | `44px` | **`100px`** | `<= 120px` | PASS (`20px` margin) |
| `1280×800` | With tabs + active notice | `36px` | `56px` | `44px` | `136px` *(notice is transient priority alert)* | Base `<= 120px` | PASS |
| `375×667` | No tabs (Home) | `0px` | `48px` | `0px` | **`48px`** | `<= 104px` | PASS (`56px` margin) |
| `375×667` | With tabs (Links) | `0px` | `48px` | `44px` | **`92px`** | `<= 104px` | PASS (`12px` margin) |
| `320×568` | With tabs (Links) | `0px` | `48px` | `44px` | **`92px`** | `<= 104px` | PASS (zero horizontal overflow) |

---

## AA.6 Verification & Test Plan

1. **Unit Tests (`tests/shell-navigation.test.ts`):**
   - Test `resolveLegacySection()` for all 12 legacy inputs (`all`, `overview`, `analyst`, `domains`, `mailing`, `vcard`, `shortener`, `menu`, `wifi`, `namelaunch`, `pricing`, unknown fallback -> `home`).
   - Test `formatQuotaChip(used, limit)` asserts `null` never formats `999999` or `$999.00`.
   - Test `getPriorityNotice()` strict priority order (`billing_past_due` beats `downgrade_grace` beats `trial_expiring` beats `system_broadcast`; max 1 returned).
   - Static check: zero `ThemeSoundControls` imports in `WorkspaceShell`, `WorkspaceOverviewTab`, `AccountSettingsModal`, `HeaderNav`, `app/pricing/page.tsx`; zero `Preview Promo` / `Test Promo Modal` outside `components/Admin*` and `app/admin/*`; zero `999999` across `lib/`, `app/`, `components/`.
2. **Playwright E2E & Layout Budget Tests (`tests/e2e/app-shell.spec.ts`):**
   - **Chrome height budget assertions:** Measure `document.querySelector('[data-workspace-content]').getBoundingClientRect().top`:
     - `1280×800` Home (no tabs): assert `top <= 72`.
     - `1280×800` Links (with tabs): assert `top <= 120`.
     - `375×667` Home & Links: assert `top <= 104`.
   - **Exactly 1 theme control per screen:**
     - Authenticated workspace: assert `page.locator('[data-theme-control]').count() === 0` before opening Account menu, and `=== 1` when Account menu is open.
     - Landing (`/`) & Pricing (`/pricing`): assert `page.locator('[data-theme-control]').count() === 1`.
   - **Sidebar responsive & keyboard tests:**
     - `1280×800`: sidebar width `232px`; press `[` -> collapses to `72px`; focus inside search input and press `[` -> does NOT collapse sidebar.
     - `1024×768`: sidebar defaults to `72px` icon rail.
     - `375×667`: sidebar hidden until hamburger tap, opens `<Sheet side="left">`.
     - Roving tabindex: focus `Home`, press `ArrowDown` -> focus moves to `Links`.
   - **Zero admin promo chrome leak:** Log in as non-admin user -> assert `page.getByText(/Preview Promo|Test Promo Modal/i).count() === 0`; log in as admin -> verify `Preview Promo` lives strictly inside `/admin` -> `Promos` tab.

### AA.7 Commit Strategy (Workstream AA)

1. `feat(theme): add Zustand theme store and enforce single theme control per screen (AA2)`
2. `feat(shell): build AppBar, PriorityNoticeBar, InPageTabs and purge 999999 + promo leaks (AA1)`
3. `feat(sidebar): rebuild 8-destination collapsible AppSidebar with roving tabindex and legacy redirects (AA3)`

---

# Workstream AC — Home (Replacing "All Tools")

## AC.1 Current State & Audited Gaps

Direct audit of `components/WorkspaceShell.tsx`, `components/WorkspaceOverviewTab.tsx` (1,502 lines), `components/PlanUsageMeter.tsx` (190 lines), `components/CampaignAnalyst.tsx` (1,205 lines), and `app/page.tsx` (260 lines) uncovered **7 concrete defects**:

1. **Stray Floating / Overlapping Sidebar Collapse Button (`components/WorkspaceShell.tsx:587-595, 617-625`):**
   - In the collapsed sidebar header (`line 587-595`), the `<ChevronRight>` button stacks vertically below the brand icon inside a narrow `72px` column and visually crowds/overlaps adjacent nav triggers; in expanded mode (`line 617-625`) it uses a detached `bg-[#11140F]/5` square button on the sidebar border edge.
   - **Fix:** Replace with the cleanly docked `AppSidebar` header collapse `IconButton` (AA3) and remove all floating/edge-mounted chevron buttons.
2. **Two Competing Home Pages (`All Tools` vs `Overview`):**
   - `WorkspaceShell.tsx:360-368` exposes both `Overview` (`WorkspaceOverviewTab.tsx`) and `All Tools` (`section=all`, lines `1240-1259`), while `WorkspaceShell.tsx:155` defaults to `'links'` and `WorkspaceShell.tsx:1224-1233` puts an `All Tools` button in every page header!
   - `section=all` stacks 6 full-size modules vertically (`PlanUsageMeter` + `CampaignAnalyst` + `BrandedDomainsManager` + `MicroSaasHub` + `NameLaunchService` + `linkCreationAndList`) into a 6,000px+ wall of competing cards.
3. **Forced Dark Theme on Overview (`WorkspaceShell.tsx:481, 1160`):**
   - `activeSection === 'overview'` hardcodes `bg-[#090A0E] text-white` on the outer shell and `<main>`, clashing with `WorkspaceOverviewTab.tsx:788` (`bg-[#F7F8F5] dark:bg-[#080907]`).
4. **Embedded Copilot Chat Card & Fake Metric in `WorkspaceOverviewTab.tsx`:**
   - Lines `1141-1261` embed a full chat UI (`Workspace Copilot`) on the home dashboard.
   - Line `1493` displays a **hardcoded fake metric**: `Neon S3 Edge: 0ms`.
5. **Meaningless Unlimited Meters & `$999.00` Leak (`PlanUsageMeter.tsx:101-187`, `app/page.tsx:174-176`):**
   - `PlanUsageMeter.tsx:120,150` renders `width: '100%'` full green bars for unlimited links/scans (`"100% available"`), and line `165` renders `$0.00 / $999.00` for admins because `app/page.tsx:175` sets `aiLimitUsd = 999.0`.
6. **Perpetual Auto-Running AI Skeleton (`CampaignAnalyst.tsx:123-127, 365, 370`):**
   - `useEffect` automatically calls `fetchInsights(false)` on mount for Pro/Plus/Ultra/Admin users, triggering an LLM call on page load and displaying `CampaignAnalystSkeleton` / `"Analyzing…"` with no client timeout.
7. **No Server-Computed `Needs Attention` Priority Queue or Timezone-Aware Greeting:**
   - `WorkspaceShell.tsx:428` shows static `Welcome, {userName}` regardless of time of day or user timezone, and surfaces zero actionable lifecycle alerts (Y trial expiry, Z downgrade grace, E domain provisioning/expiry, Q unclaimed links, S broken/flagged links, failed broadcasts, billing past-due).

### AC1.A Complete Widget Migration Inventory (`WorkspaceOverviewTab.tsx` -> Analytics `T` vs Home `AC`)

| # | Existing Widget (`WorkspaceOverviewTab.tsx` lines) | Disposition | Exact Destination / Replacement |
|---|---|---|---|
| 1 | Top Header Island (`791-861`: title, search, ThemeSoundControls, avatar+email, bell) | **Delete** | Superseded by `AA1` sticky App Bar. |
| 2 | Card A: 12-Month Scan Velocity Column Chart (`866-1009`) | **Move to Analytics (`T`)** | `/analytics` (`Engagements over time` chart using `DailyScanRollup`). Home gets 3-metric `This Week` summary. |
| 3 | Card B: Monthly Calendar Grid & Day Velocity Box (`1011-1135`) | **Move to Analytics (`T`)** | `/analytics` daily calendar / heatmap drilldown. |
| 4 | Card 1 (Lower): Workspace Copilot Chat Panel (`1141-1261`) | **Delete** | Replaced on Home by collapsed cached `AI Brief` card; interactive agent flows move exclusively to `⌘K` Command Bar `Do:` proposals (`AE`). |
| 5 | Card 2 (Lower): Ecosystem Service Distribution Donut (`1263-1356`) | **Move to Analytics (`T`)** | `/analytics` service/channel breakdown card. |
| 6 | Card 3 (Lower): Live Routing Telemetry Stream & Health Score (`1358-1456`) | **Split** | Full telemetry log -> `/analytics` (`T`); broken/flagged routes -> Home `Needs Attention`; latest edited assets -> Home `Recent` (5 items). |
| 7 | Fleet Quick-Access Strip & fake `Neon S3 Edge: 0ms` (`1460-1498`) | **Delete** | Sidebar (`AA3`) + Create Hub (`W1`) + `Recent` replace navigation; fake `0ms` string permanently deleted. |
| 8 | `PlanUsageMeter.tsx` (mounted in `section=all` at `WorkspaceShell.tsx:1242`) | **Move & Replace** | Full usage bars live in `/settings?section=billing` (`AG`); Home shows ONLY a quiet 1-line warning when a **capped** (`limit !== null`) resource reaches `>= 80%`. |

---

## AC.2 Database & Prisma Schema Changes

To power server-computed `Needs Attention`, `This Week` rollups, `Recent`, and cached `AI Brief` with fast indexed queries and zero N+1 scans:

```prisma
// prisma/schema.prisma — additive columns & indexes (zero-downtime)

model User {
  // ...existing columns
  timezone          String    @default("Africa/Lagos")
  reducedMotion     Boolean?
  billingStatus     String    @default("active") // 'active' | 'past_due' | 'canceled'
}

model QrLink {
  // ...existing columns
  healthStatus      String    @default("ok")     // 'ok' | 'broken' | 'flagged'
  healthCheckedAt   DateTime?
  healthError       String?

  @@index([userId, updatedAt(sort: Desc)])
  @@index([userId, healthStatus])
}

model MicroSaasItem {
  // ...existing columns
  @@index([userId, updatedAt(sort: Desc)])
}

model CustomerMailCampaign {
  // ...existing columns
  // status supports 'draft' | 'sending' | 'sent' | 'failed'
  failedCount       Int       @default(0)
  errorMessage      String?
}
```

- **AI Brief Cache Storage:** Uses existing `AiCache` table (`prisma/schema.prisma:146-152`) with deterministic key `home_ai_brief:${userId}` and `expiresAt = now + 24h` (no new table required; stores `{ summary, bullets, generatedAt, modelClass, costUsd, metricsSnapshot }`).
- **Backfill & Rollout:** Additive columns have defaults (`'Africa/Lagos'`, `'active'`, `'ok'`, `0`); indexes created `CONCURRENTLY` in production Neon migration so live redirect traffic experiences zero table locks.

---

## AC.3 Shared Types, Services & Validation Schemas

### AC3.A Pure Business Logic Modules (`lib/home/`)

1. **`lib/home/greeting.ts`:**
   - `getTimeAwareGreeting(now: Date, timezone: string, firstName: string): { greeting: string; dateLabel: string }`
   - Uses `Intl.DateTimeFormat('en-US', { timeZone: safeTz, hour: 'numeric', hour12: false })` with fallback to `'Africa/Lagos'` if `timezone` is invalid.
   - `05:00–11:59` -> `"Good morning, {firstName}"`; `12:00–16:59` -> `"Good afternoon, {firstName}"`; `17:00–04:59` -> `"Good evening, {firstName}"`.
2. **`lib/home/usageWarning.ts`:**
   - `computeQuietUsageWarning(params: { tier: ActorTier; isAdmin: boolean; usage: { links: number; scansMonthly: number; pagesLive: number; subscribers: number; aiCentsUsed: number } }): QuietUsageWarning | null`
   - Iterates **only** capped resources where `ENTITLEMENTS[tier][key] !== null && limit > 0`.
   - If `isAdmin` -> returns `null` (admin has no user plan cap meters; never shows `$999.00`).
   - Picks highest-utilization capped resource with `pct >= 80`. If none `>= 80%`, returns `null` (renders **nothing** on Home).
   - Output: `{ resourceKey, label, used, limit, percent, severity: 'warning' | 'destructive', upgradeHref: '/pricing' }`.
3. **`lib/home/needsAttention.ts`:**
   - **Zod Schema & Types (`NeedsAttentionItemSchema`):**
     ```ts
     export type NeedsAttentionKind =
       | 'billing_issue'
       | 'downgrade_grace'
       | 'trial_expiring'
       | 'domain_issue'
       | 'unclaimed_links'
       | 'flagged_link'
       | 'failed_broadcast';

     export interface NeedsAttentionItem {
       id: string;
       kind: NeedsAttentionKind;
       priority: 1 | 2 | 3 | 4 | 5 | 6 | 7;
       severity: 'destructive' | 'warning' | 'info';
       title: string;
       detail: string;
       ctaLabel: string;
       ctaHref: string;
       actionPayload?: { type: 'claim_anon' | 'extend_trial'; resourceId?: string };
     }
     ```
   - `computeNeedsAttention(signals: WorkspaceSignals, now: Date): NeedsAttentionItem[]`:
     - Pure deterministic evaluator sorting by `priority ASC`, **slicing to `max 3` items**.
     - Rules:
       1. `billing_issue` (`priority: 1`): `user.billingStatus === 'past_due'` -> `"Payment failed — update billing to avoid plan downgrade"`.
       2. `downgrade_grace` (`priority: 2`): Active `GraceWindow` (`Z`) -> `"Plan downgrade grace ends in {days}d — select items to keep"`.
       3. `trial_expiring` (`priority: 3`): Free Business Page (`Y`) in `live_free`/`live_extension` with `<= 7d` left OR `paused_paywall` -> `"Business page trial ends in {days}d"` / `"Business page paused"`.
       4. `domain_issue` (`priority: 4`): `DomainOrder` (`E`) in `'failed'`/`'expired'` OR `'active'` with `expiresAt <= now + 30d` OR stuck in provisioning `> 2h`.
       5. `unclaimed_links` (`priority: 5`): Anonymous cookie has `N > 0` unclaimed links (`Q`) -> `"Claim {N} link(s) created before signing in"`.
       6. `flagged_link` (`priority: 6`): Any active `QrLink` with `healthStatus === 'flagged'` or `'broken'` (`S`).
       7. `failed_broadcast` (`priority: 7`): `CustomerMailCampaign` with `status === 'failed'` or `failedCount > 0` in last 14 days.
4. **`lib/home/summary.ts`:**
   - `getHomeSummary(actor: AuthenticatedActor, anonCookieHash?: string | null): Promise<HomeSummaryPayload>`
   - Runs parallel indexed Neon Postgres queries (selecting strictly needed columns — never `SELECT *` on large JSON blobs like `LandingPage.spec` or `MicroSaasItem.spec`!):
     - `thisWeek`: calls unified Analytics `T` `runAnalyticsQuery()` for `[now - 7d, now]` vs `[now - 14d, now - 7d]` -> returns 3 metrics (`scans7d`, `activeLinks`, `leadsAndPageViews7d`) each with `{ value: number; previous: number; deltaPct: number | null }`.
     - `recent`: merges top 5 from `QrLink` (`id, shortCode, label, destinationUrl, scanCount, published, updatedAt`) + `MicroSaasItem` (`id, type, slug, title, scansCount, active, updatedAt`), sorted by `updatedAt DESC`, sliced to `5`.
     - `usageWarning`: calls `computeQuietUsageWarning()`.
     - `needsAttention`: calls `computeNeedsAttention()` (returns `0..3` items).
     - `cachedAiBrief`: reads `AiCache.findUnique({ where: { key: 'home_ai_brief:' + actor.userId } })` — **strictly read-only cache lookup, NEVER invokes LLM**.

---

## AC.4 API Routes & Server Actions

1. **`GET /api/home/summary` (`app/api/home/summary/route.ts`):**
   - **Auth:** `getCurrentUser()` -> `401` if unauthenticated.
   - **RBAC:** `can(actor, 'links:read')` -> `403` if denied.
   - **Response (`200`):** Full typed `HomeSummaryPayload` (`greeting`, `usageWarning`, `needsAttention`, `thisWeek`, `recent`, `cachedAiBrief`, `aiBriefMeta: { entitled, estimatedCostUsd, remainingBudgetUsd, lastGeneratedAt }`).
   - **Caching:** `Cache-Control: private, no-store`.
2. **`POST /api/home/ai-brief` (`app/api/home/ai-brief/route.ts`):**
   - **Trigger:** **Strictly manual** on user clicking `Refresh Brief` inside the expanded AI Brief card (never invoked on page mount!).
   - **Auth + RBAC + Entitlements:**
     - `getCurrentUser()` (`401`)
     - `can(actor, 'analytics:read')` (`403`)
     - `checkEntitlement(actor, 'agents_inline_brief')` (`402` with upgrade CTA if denied)
     - Verify remaining monthly AI credit `>= estimatedCostUsd` (`$0.004` on `fast` model class; `402` if exhausted).
   - **Rate Limit & Idempotency:** Max 1 refresh per 60 seconds per user (`429 Retry-After` on spam); `Idempotency-Key` header deduplicates double-clicks.
   - **Hard Timeout:** Server `AbortSignal.timeout(8500)` + client `AbortController` at `10000ms` -> guarantees **max 10s skeleton**, returning clean `504` RFC 9457 error (`"Brief generation timed out — your cached brief is still available"`) rather than hanging forever.
   - **Persistence:** Writes result to `AiCache` (`key: home_ai_brief:${userId}`, TTL `24h`) and logs `AiInvocation` row with exact token usage & `costUsd`.

---

## AC.5 UI Components, Responsive Mobile-First Spec & Accessibility

All components live under `components/home/` using `components/ui/*` tokens and `lib/motion.ts` exclusively.

### Top-to-Bottom Home Page Layout (`components/home/WorkspaceHome.tsx`)

```
[1] Time-Aware Greeting         ("Good morning, Leonard" · Mon, Dec 22)
[2] Create Hub Card (W1)        (Above fold at 375x667! Tabs: Short Link | QR Code | Page | vCard | Wi-Fi)
[3] Quiet Usage Line            (ONLY rendered if a capped resource >= 80%; hidden otherwise)
[4] Needs Attention             (Server-computed, <= 3 items; COMPLETELY HIDDEN when 0 items)
[5] This Week                   (3 compact KPI cards from Analytics T rollups + % delta + link to /analytics)
[6] Recent                      (5 most recently edited items across Links & Pages + Copy / Edit / Open)
[7] AI Brief (Collapsed)        (Collapsed disclosure card; cached timestamp; cost preview; manual Refresh w/ 10s cap)
```

### Exact Component Specs & Responsive Behavior

| Component | File Path | `320px / 375px / 440px` Mobile Spec | `1280px` Desktop Spec | Accessibility & Motion |
|---|---|---|---|---|
| `HomeGreeting` | `components/home/HomeGreeting.tsx` | Single line `text-xl font-bold` + compact date `text-xs text-muted-foreground` (`~44px` total height so Create Hub starts at `~96px` on `375×667`). | `text-2xl font-bold` inline with date pill. | Uses `<h2>` (single `<h1>` `"Home"` stays in AA1 App Bar). |
| `CreateHubCard` (`W1`) | `components/home/CreateHubCard.tsx` | **Strictly above the fold at `375×667`**: compact `Segmented` type tabs (`Link` \| `QR` \| `Page` \| `vCard` \| `Wi-Fi`) + destination input (`min-h-[44px]`) + primary `Create` button (`min-h-[44px]`) + optional UTM button (`TrackingDialog`) fit cleanly inside `y = 100px..360px`. | 2-column horizontal layout inside `Surface elevation={1}` with quick preset chips (`PDF`, `Menu`, `WhatsApp`, `Bulk Import`). | `Segmented` roving arrow keys; `slideIndicator` motion; instant validation errors via `aria-describedby`. |
| `QuietUsageLine` | `components/home/QuietUsageLine.tsx` | Single-line `flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-surface-2 border border-border text-xs`. Returns `null` when `usageWarning === null`. | Inline 36px slim strip right beneath Create Hub. | `role="status"`, semantic dot (`bg-warning` at 80–99%, `bg-destructive` at 100%). Zero bars, zero `$999.00`. |
| `NeedsAttentionCard` | `components/home/NeedsAttentionCard.tsx` | Renders **nothing (`null`)** when `items.length === 0`. Otherwise vertical stack of `1..3` compact rows (`min-h-[44px]` CTA buttons). | `Surface elevation={1}` with `"Needs attention"` heading + count badge + `1..3` horizontal action rows. | `role="region" aria-label="Needs attention"`; dismiss/resolved items animate out via `collapse()`. |
| `ThisWeekMetrics` | `components/home/ThisWeekMetrics.tsx` | `grid-cols-3` compact cards on `>=375px` (`grid-cols-1` at `320px`), `tabular-nums`, concise delta pill (`+12%`, `0%`, `—`). Header link `"Full analytics →"` -> `/analytics`. | `grid-cols-3 gap-4`, `countUp` on first load via `lib/motion.ts`. | Each metric card has descriptive `aria-label` (e.g. `"Scans this week: 412, up 14% from last week"`). |
| `RecentItemsCard` | `components/home/RecentItemsCard.tsx` | Compact list of up to 5 items; each row shows type icon, title, short URL (`formatShortUrl`), relative edited time, and `44px` Copy + Open actions. Empty state renders `<EmptyState>` pointing to Create Hub. | 5-row table/list with hover Copy/Edit/Analytics quick actions; first load `staggerIn` (`stepMs: 24`). | Keyboard-accessible row actions; copy triggers `<Toast>` confirmation. |
| `AiBriefCard` | `components/home/AiBriefCard.tsx` | Starts **collapsed** (`aria-expanded="false"`). Header displays `"AI Brief"` + cached timestamp (`"Updated 2h ago"` or `"Not generated yet"`) + expand chevron. Expanding reveals cached summary bullets + **explicit cost line** (`"Est. cost: ~$0.004 per refresh · Remaining budget: $1.42"`) + manual `Refresh Brief` button. | Same collapsed-by-default disclosure (`expand`/`collapse` motion). Clicking `Refresh Brief` shows `<Skeleton>` with `10s` `AbortController` cap and live countdown fallback; never auto-runs on mount. | `<button aria-expanded aria-controls="home-ai-brief-panel">`; `aria-live="polite"` for refresh completion/timeout; `<LockedFeature>` fallback if plan lacks `agents_inline_brief`. |

---

## AC.6 Verification & Test Plan

1. **Unit Tests (`tests/home-summary.test.ts`):**
   - `getTimeAwareGreeting()`: verify morning/afternoon/evening cutoffs across `Africa/Lagos`, `America/New_York`, `Asia/Tokyo`, and graceful fallback on malformed timezone.
   - `computeQuietUsageWarning()`:
     - Returns `null` when all capped resources are `< 80%`.
     - Returns `null` for Ultra/Admin unlimited resources (`limit === null`), asserting zero `$999.00` or `999999`.
     - Returns highest-utilization capped resource at `80%` (`warning`) and `100%` (`destructive`).
   - `computeNeedsAttention()`:
     - Returns `[]` when workspace is healthy.
     - Enforces exact priority order (`billing_issue` > `downgrade_grace` > `trial_expiring` > `domain_issue` > `unclaimed_links` > `flagged_link` > `failed_broadcast`) and hard cap of **`<= 3`** items even when all 7 signals are active.
2. **Integration & IDOR Tests (`tests/home-api.test.ts`):**
   - `GET /api/home/summary` returns `401` unauthenticated; returns strictly tenant-scoped links/items/metrics (User B never sees User A's `Recent` or `Needs Attention` items).
   - `POST /api/home/ai-brief` enforces `401` unauth, `403` viewer/denied RBAC, `402` when AI budget exhausted, `429` within 60s cooldown, and `504` when mocked provider stalls `> 8.5s`.
   - Assert `GET /api/home/summary` makes **0** LLM provider calls (`AiInvocation` count unchanged on Home load).
3. **Playwright Viewport & Behavioral Tests (`tests/e2e/home.spec.ts`):**
   - **`375×667` Above-the-Fold Create Hub Check:** Assert `[data-create-hub]` top `< 140px` and primary `Create` button `bottom <= 667px` (fully visible above the fold without scrolling!).
   - **`320×568` Zero Horizontal Overflow:** Assert `document.documentElement.scrollWidth <= 320`.
   - **Legacy Redirect Check:** Navigate to `/?section=all#workspace` and `/dashboard/all` -> assert final section is `Home`, `"All Tools"` is absent from sidebar & header, and zero stray floating chevron overlaps sidebar nav items.
   - **AI Brief Zero Auto-Load & 10s Cap:** Intercept `POST /api/home/ai-brief`; load Home and wait `2s` -> assert **0** requests were fired and `[data-ai-brief-panel]` is collapsed; expand card -> assert cost string is visible -> click `Refresh Brief` with mocked hung route -> assert skeleton terminates cleanly within `<= 10.5s` with retryable error message (no perpetual `"Analyzing…"`).
   - **Needs Attention Hidden When Empty:** Seed clean account -> assert `[data-needs-attention]` count is `0`. Seed billing past-due + grace + trial + expired domain -> assert exactly `3` items rendered in priority order.
   - **Quiet Usage Line Hidden for Unlimited / `<80%`:** Seed Ultra/Admin account -> assert `[data-quiet-usage-line]` count is `0` and page text does NOT contain `999999` or `$999`. Seed Free account with `4/5` links (`80%`) -> assert single quiet usage line renders.

### AC.7 Commit Strategy (Workstream AC)

1. `feat(home): add Prisma indexes/columns and pure greeting, usage-warning, and needs-attention engines (AC)`
2. `feat(home): add GET /api/home/summary and manual POST /api/home/ai-brief with 10s timeout (AC)`
3. `feat(home): ship WorkspaceHome replacing All Tools and Overview Copilot, with E2E verification (AC)`


---

## Deep Brief Line-by-Line Spec Lock (Pass 2 — `N, AB, AA, AC`)

> Locked against `brief_extracted.txt` lines `617–657` & `1445–1560`. These exact specs supersede any looser wording earlier in this file.

- **N (Design Unification, `L617–657`):**
  - N1 writes all 4 required sections into `docs/audit-2026-12.md`: *Token source of truth*, per-`file:line | current value | existing token` mapping table, *Proposed additions* with justification, and Guest Wi-Fi grey-state root cause **with before screenshot** (`docs/audit-assets/n1-guest-wifi-before.png`).
  - `scripts/lint-tokens.ts` explicitly bans raw hex/rgb/hsl, arbitrary color classes, AND **inline JSX `style={{ color, background, backgroundColor, borderColor, fill, stroke }}` color literals** outside allowlist (`app/globals.css`, `tailwind.config.ts`, QR defaults, email inline renderer).
  - Fix failing contrast by correcting token usage before changing token values; flag any token-value change as `needs-decision`.
  - `Dialog` body container enforces `overflow-y-auto` internal scroll.
  - Strict N4 migration order (pure visual — zero feature/copy mixing): **1.** `Dialog`/`Sheet` + Guest Wi-Fi + Bulk Import; **2.** Workspace shell; **3.** All 13 dashboard tool pages; **4.** Landing & Pricing (after B+K); **5.** Public pages (Bio Hub, Wrapped viewer, promo modal, published Pages). Competitor cleanup ships in a separate chore PR.
  - Playwright visual matrix runs **`colorSchemes: ['dark', 'light', 'system']`** across every migrated page + **every dialog open state**, plus `:focus-visible` ring audit across FAQ, Dialogs, Tabs, and Buttons (removing heavy default browser blue outline). Check for existing token/primitive showcase route (update if present, create only if absent).
- **AB (Motion System, `L1499–1523`):**
  - `expand(el)` / `collapse(el)` animate **`grid-template-rows: 0fr <-> 1fr`** (never `height` pixel hacks) matching Brief `I` (`L327`).
  - Add `WeakMap<Element, MotionHandle>` per-element active-animation registry in `lib/motion.ts` to auto-cancel conflicting in-flight animations. Under `prefersReducedMotion()`, force `loop: false` + `autoplay: false` globally.
  - Sidebar collapse/expand: labels slide **`8px`**, set `aria-hidden="true"` / `inert` when collapsed, chevron rotates `180deg`, content margin driven by `--sidebar-width` CSS variable (single reflow at end).
  - Surface details: Toasts enter/exit via `lib/motion.ts`; list/Pages grid stagger runs **on first load only**; charts include bar growth & animate once per data change (not on hover); Routing simulator includes **playhead** animation; Page Studio includes **selection handle pop**. Simple hover/focus/color transitions stay CSS.
  - Tests: assert no helper animates disallowed layout properties (`top`/`left`/`margin`/`padding`), final states + focus order identical with reduced motion ON vs OFF, and sidebar rAF frame-budget smoke test.
- **AA (App Shell, `L1445–1498`):**
  - `AppBar` left cluster includes **breadcrumb + `<h1>` title** (`Workspace / Domains & Email`) and desktop sidebar toggle. `formatQuotaChip(used, null)` displays **`"Unlimited"`** (never `999999`).
  - Notice slot allows per-session dismiss returning on next login (matching Z, or documents `billing_past_due` as an explicit safety exception).
  - Landing `ThemeCycleButton` wrapped in `<Tooltip content={`Theme: ${modeLabel}`}>`.
  - Top `+ Create` button opens the 6-item entitlement-gated dropdown menu (`Short link, QR code, Page, vCard, Wi-Fi, Bulk import`) reusing `CreateHub` (`W1`).
  - Exact `AA3` destination sub-tabs (supersedes earlier table):
    - **Links:** `All links | Shortener | QR library & Studio | Import | Print sheets`
    - **Pages:** `Business Pages | Digital vCards | Templates & Looks`
    - **Analytics:** `Overview | Links & Pages | Insights | Reports`
    - **Audience:** `Mailing Lists | Subscribers | Broadcasts | Leads | Wrapped`
    - **Domains:** `Branded Domains | Register & Email | Bio hubs`
    - **Integrations:** `Directory | Connected apps | MCP | Build your own`
    - **Admin:** `Users | Promos | AI Usage | Analytics | Sessions | Wrapped Studio | Trust and Safety`
    - **`Product Tour`** moved to Help menu (`/product-tour`).
  - Zero locks on primary nav items; **sole exception**: `Settings -> API` shows a lock chip below the tier that includes it.
  - Active sidebar item renders `3px` accent bar **and filled icon**; `Home` renders a `6px` `bg-warning` dot when `needsAttentionCount > 0`.
  - Playwright/axe checks: visual snapshots in **`system`, `light`, `dark`**, landmark roles + skip link, keyboard-operable info popover, accessible names on collapsed rail items.
- **AC (Home, `L1524–1560`):**
  - Desktop places **`NEEDS ATTENTION`** (left) and **`THIS WEEK`** (right) **side-by-side** (`grid-cols-2`, collapsing cleanly when Needs Attention is empty). `THIS WEEK` displays `Scans` (+%), `Leads`, and **`Top: /{shortCode}`**.
  - `RECENT` merges top 5 by `updatedAt DESC` across **`QrLink`, `Page`, `MicroSaasItem`, AND `CustomerMailCampaign` (broadcast)**.
  - Collapsed `AiBriefCard` displays cached **one-sentence summary + timestamp + `[ Read more ]` + `[ Refresh ]`**; 10s first-brief timeout falls back cleanly to **`"Generate brief"`** button.
  - Quiet usage line copy: **`"4 of 5 links used. See plans"`**.
  - Tests: `1280×800` above-the-fold Create card assertion, `axe` pass on Home, and zero literal `"999"` anywhere on page.
