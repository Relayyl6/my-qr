# DynamicQR — Front-Facing SaaS Design System (`DESIGN.md`)

> Single source of truth for the DynamicQR public landing platform, demo sandbox, pricing surfaces, and global Light / Dark / System theme architecture.

---

## 1. Design Philosophy & Proven SaaS Benchmarks

This design system translates the **Editorial Natural SaaS** reference guide into DynamicQR's authentic brand identity, backed by production-tested patterns from category-leading SaaS platforms (**Dub.co**, **Attio**, **Linear**, and **Cal.com**):

1. **Product-as-Hero, Never Cluttered Slop**
   - Above the fold: clean editorial typography, one concise sentence of value, a 2-button pill CTA lockup, and a crisp, realistic full-width Workspace UI preview emerging over an organic botanical hill horizon.
   - No cramped narrow columns, no nested boxes inside boxes, no decorative neon rings, and no redundant marketing pill stacks on every card.
2. **Authentic Platform Color Identity (Light-First + First-Class Dark Mode)**
   - **Never introduce off-brand colors (e.g. orange).** Preserve DynamicQR's signature botanical/emerald palette across both themes.
   - Light mode leads with serene daylight clarity (sky-alabaster / crisp white surfaces, deep obsidian ink `#11140F`, bright emerald pill accents `#34D399` / `#2F6B4F`).
   - Dark mode translates every section cleanly using the workspace's native obsidian palette (`#080907`, `#0D0F0C`, `#11140F`, `#161B13`) and `#34D399` mint-emerald accents.
3. **Architectural Full-Width Proportions**
   - Content containers use `max-w-[1280px]` (wide, breathing SaaS proportions) with structured hairline borders (`border-[#11140F]/10 dark:border-white/10`) and generous vertical rhythm (`py-20 lg:py-28`).
4. **Honest, Codebase-Backed Feature Representation**
   - Every section showcases **real, implemented tools** in the repository—never lumping the platform into a generic "5 micro-apps" summary and never inventing unbuilt features.

---

## 2. Color Tokens (Light & Dark Parity)

| Role | Light Mode | Dark Mode | Usage |
| :--- | :--- | :--- | :--- |
| **Page Canvas** | `#F7F8F5` / `#EEF0EA` | `#080907` | Root page background |
| **Elevated Surface** | `#FFFFFF` | `#11140F` | Cards, feature panels, UI mockups |
| **Subtle Surface** | `#F2F4EF` | `#161B13` | Secondary panels, tabs rail, table headers |
| **Primary Ink** | `#11140F` | `#FFFFFF` | Headlines, primary labels |
| **Secondary Ink** | `#11140F/65` | `#FFFFFF/65` | Body copy, descriptions |
| **Muted Ink** | `#11140F/45` | `#FFFFFF/45` | Metadata, mono captions |
| **Hairline Border** | `#11140F/10` | `#FFFFFF/10` | Section dividers, card strokes |
| **Primary Accent (CTA Pill)** | `#34D399` (text `#11140F`) | `#34D399` (text `#080907`) | Primary pill buttons (`Start for free`) |
| **Deep Forest Accent** | `#2F6B4F` | `#34D399` | Text links, icons, active borders, checkmarks |
| **Secondary Solid CTA** | `#11140F` (text `#FFFFFF`) | `#FFFFFF` (text `#11140F`) | High-contrast secondary pill button |

---

## 3. Typography & Rhythm

- **Display / Headlines**: `Space Grotesk` (`var(--font-display)`) / `Inter`, bold (`700`), tight tracking (`tracking-[-0.035em]`), clean line height (`1.06`–`1.15`).
- **Body**: `IBM Plex Sans` / `Inter` (`15px`–`17px`), relaxed leading (`1.6`), constrained measure (`52ch`–`62ch`).
- **Technical / Telemetry**: `IBM Plex Mono` (`11px`–`13px`) used strictly for real paths (`/id/summer-drop`), HTTP status (`307`), latencies (`7.2ms`), and DNS records.

---

## 4. Global Theme & Tactile Sound Controls

- Powered by `lib/theme.ts` (`ThemeMode = 'light' | 'dark' | 'system'`, `saveStoredPreferences`, `playAudioClick`) and `components/ThemeProvider.tsx`.
- **Navigation Bar (`components/ThemeSoundControls.tsx` inside `HeaderNav.tsx` & `/pricing`)**:
  - Compact segmented/cycle **Theme Toggle**: **Light (`Sun`)**, **Dark (`Moon`)**, and **Auto (`Laptop` / System)**.
  - Dedicated **Sound Effects Toggle** (`Volume2` / `VolumeX`): persists `soundEffects` in `dynamicqr_user_preferences`, plays a crystalline confirmation chime on enable (`playAudioClick(true)`), and triggers subtle tactile clicks (`playAudioClick()`) across interactive theme switches, tabs, and CTAs when enabled.
  - Synchronizes live across tabs and with `AccountSettingsModal` via `dynamicqr-theme-change` and `dynamicqr-preferences-change` events.

---

## 5. Complete Codebase-Backed Tool Architecture

Every implemented DynamicQR capability is given proper architectural visibility across modular landing sections:

1. **Hero & Live Workspace Showcase (`components/landing/HeroSection.tsx`)**
   - Daylight sky-to-alabaster canvas (dark twilight in dark mode), bold centered headline, emerald primary pill CTA + obsidian secondary pill CTA, crisp multi-column Workspace UI preview (Sidebar + Active Routes + Filter chips + Live Route Cards) rising above layered botanical green hills, and clean monochrome company strip.
2. **Core Dynamic Routing & Edge Simulator (`components/landing/RoutingEngineSection.tsx`)**
   - Showcases **Dynamic QR Links** (`LinkForm`/`LinkList`), **AI Smart Router & Temporal Dayparting** (`AiRoutingComposer`/`RoutingRuleBuilder`), and **Bulk CSV Import** (`BulkImportWizard`), paired with the live interactive iOS / Android / Desktop scannable hardware simulator.
3. **Complete Platform Tools Suite (`components/landing/PlatformToolsSection.tsx`)**
   - Full-width architectural showcase covering ALL standalone tools (no lazy lumping):
     - **Storefronts, Catalogs & Touchless Menus** (`MenuInteractiveView`, `CatalogFrontEditorModal`, `CartWishlistDrawer` with live cart & wishlist)
     - **Digital Executive vCards & Mini Linktree** (`VCardInteractiveView` with `.vcf` save, WhatsApp & Instagram tiles)
     - **Customer Mailing Lists & Broadcasts** (`CustomerMailingListManager`, `CustomerJoinView` with double opt-in & Gmail SMTP)
     - **Smart Deep Link Shortener** (`/s/[slug]` with UTM builder & OS routing)
     - **Instant Guest Wi-Fi Cards** (`WifiInteractiveView`, `/w/[slug]` with WPA3/Hidden SSID)
     - **AI Prompt-to-Page Builder** (`LandingPageEditor` / `PageEditor` with 1-click revert)
4. **Design, Print & Intelligence Studio (`components/landing/StudioAndAnalyticsSection.tsx`)**
   - Dedicated editorial feature rows showcasing:
     - **AI QR Art Studio** (`QrArtStudio` — generative gradients, ISO 18004 scannability scoring, Level H center emblems)
     - **Physical Print Studio** (`PrintTemplateModal` / `ExportCustomizerModal` — 300 DPI SVG/PNG, 10% quiet-zone math, 1-sheet PDF posters & table tents)
     - **AI Campaign Analyst, Real-Time Telemetry & Session Replays** (`CampaignAnalyst`, `ScanAnalyticsModal`, `SessionReplayClient` — zero-cookie GDPR metrics)
5. **Industry Playbooks (`components/landing/IndustryPlaybooksSection.tsx`)**
   - Clean 4-column/tabbed operational playbooks (Hospitality, Packaging, Events, Outdoor Media) with real scannable QR assets.
6. **Branded Domains & Comparison (`components/landing/ComparisonSection.tsx` + `DomainFeatureComparisonMatrix.tsx`)**
   - Highlights **NameLaunch & Branded Custom Domains** (`BrandedDomainsManager`, `NameLaunchService`, `DnsManagerModal`, `HostingConnectionHub`) alongside clean Static vs. Dynamic and Registrar comparison tables using shadcn `Table`.
7. **Closing Conversion Anchor (`components/landing/ClosingCtaSection.tsx`)**
   - Clean full-width botanical-accented SaaS CTA card leading into the preserved Michelangelo Creation Hands `Footer.tsx`.
8. **Interactive Demo Sandbox (`components/WorkspaceLocked.tsx`)**
   - Refactored to match `DESIGN.md` with full Light/Dark parity, crisp shadcn controls, live QR generator, contrast color picker, and tactile audio feedback.

---

## 6. Modular File Structure

```text
components/
├── ThemeSoundControls.tsx               # Nav Light/Dark/Auto + Sound toggle
├── HeaderNav.tsx                        # Adaptive Light/Dark SaaS top navigation
├── WorkspaceLocked.tsx                  # Redesigned Interactive Demo Sandbox
├── AppleProductTour.tsx                 # Clean assembler importing landing/*
├── DomainFeatureComparisonMatrix.tsx    # Light/Dark shadcn comparison table
├── Footer.tsx                           # Restored original Michelangelo Hands footer
└── landing/
    ├── HeroSection.tsx                  # Editorial sky + Workspace UI + botanical hills
    ├── RoutingEngineSection.tsx         # Dynamic links, AI router, schedules & live device sim
    ├── PlatformToolsSection.tsx         # All 6 real hosted tools with interactive previews
    ├── StudioAndAnalyticsSection.tsx    # AI QR Art, 300 DPI Print Studio, Analytics & Replays
    ├── IndustryPlaybooksSection.tsx     # Real-world operational playbooks + scannable QR
    ├── ComparisonSection.tsx            # Static vs. Dynamic shadcn comparison table
    └── ClosingCtaSection.tsx            # Final editorial SaaS conversion anchor
```
