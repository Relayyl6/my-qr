export type ChangelogCategory = 'Feature' | 'Design' | 'Conversion' | 'Fix';

export interface ChangelogEntry {
  id: string;
  date: string;
  timeAgo: string;
  version: string;
  category: ChangelogCategory;
  title: string;
  summary: string;
  details: string[];
  href?: string;
  ctaLabel?: string;
  badge?: string;
}

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    id: 'home-launchpad-default-with-restore',
    date: 'Dec 26, 2026',
    timeAgo: 'Just now',
    version: 'v3.10',
    category: 'Fix',
    title: 'Home Launchpad Login Default & Last-Section Restore',
    summary:
      'Fresh sign-ins and sign-ups now always open the Home launchpad first, while reloading or returning signed-in picks up where you stopped.',
    details: [
      'AuthModal now sets a one-shot dqr_fresh_login flag and routes directly to /#workspace?section=overview after login or signup.',
      'WorkspaceShell consumes that flag first (React StrictMode-safe) so new sessions start on "What do you want to create?" instead of stale saved tabs.',
      'Existing localStorage last-section persistence stays intact when you reload or return to /#workspace while already signed in.',
    ],
    href: '/#workspace?section=overview',
    ctaLabel: 'Open Home',
    badge: 'New',
  },
  {
    id: 'prod-ready-tour-thesis-and-pricing',
    date: 'Dec 26, 2026',
    timeAgo: '20m ago',
    version: 'v3.9',
    category: 'Design',
    title: 'Flagship Tour Rhythm, Thesis Band & Cleaner Pricing',
    summary:
      'Upgraded the Product Tour with alternating surface bands, numbered two-tone chapters, a Free-Tier value band, slower scroll pacing, and a tighter /pricing layout.',
    details: [
      'Added the monochrome "Built for" workload proof strip, Thesis Manifesto band with emerald highlights and 3 hairline pillars, and a soft-emerald Start Free value band grounded in real entitlements.',
      'Added alternating full-bleed light/dark surface bands and numbered two-tone editorial headers (01–04) across Routing, Platform Suite, Telemetry, and Playbooks.',
      'Slowed the 66-frame tree scroll runway (340vh/460vh), mobile tool gallery, and testimonials marquee; improved Chapter 02 Light-Mode scrim contrast and tightened reveal timing.',
      'Fixed POST /api/modals/events 400 schema mismatch (impression/dismiss/cta_click) and sharpened theme-toggle pill transitions.',
      'Removed the top pricing badge and moved baseline inclusions plus the promo code drawer beneath the 4 pricing cards on /pricing.',
    ],
    href: '/product-tour',
    ctaLabel: 'Explore tour',
  },
  {
    id: 'per-element-reveals-and-mobile-rail',
    date: 'Dec 26, 2026',
    timeAgo: '1h ago',
    version: 'v3.8',
    category: 'Design',
    title: 'Per-Element Card Reveals, Mobile Carousel & Header Auto-Hide',
    summary:
      'Replaced whole-section pop-ins with staggered per-element animations, added a horizontal snap-scroll Five Studios rail on mobile, and auto-hid the floating header on scroll.',
    details: [
      'Removed full-section reveal wrappers so every card, header, gauge, heatmap, dial, and control animates individually into view.',
      'Converted Five Studios on mobile/tablet into a staggered horizontal snap-scroll carousel with clickable position dots and a live counter.',
      'Fixed HeaderNav to slide smoothly out of view when scrolling down or reaching the footer, returning with a frosted backdrop on scroll up.',
      'Tightened vertical gaps between tour sections and fixed the stretched device-switcher pill padding in Routing Engine.',
    ],
    href: '/product-tour#studio',
    ctaLabel: 'See animations',
  },
  {
    id: 'minimal-white-splash-and-utf8-fix',
    date: 'Dec 26, 2026',
    timeAgo: '2h ago',
    version: 'v3.7',
    category: 'Fix',
    title: 'Minimal White Boot Splash & Passcode Page UTF-8 Fix',
    summary:
      'Refined the Product Tour boot splash into a clean pure-white DYNAMIC QR typewriter with reliable 1-hour gating, and eliminated garbled characters on passcode pages.',
    details: [
      'Extracted shared pre-hydration splash gate logic (lib/splashGate.ts), removed the stuck session nav flag, mounted on signed-out /, and added ?splash=1 for instant previews.',
      'Skipped the splash cleanly on internal Workspace arrivals (?from=workspace) without resetting the 1-hour cooldown timer.',
      'Simplified BrandBootSplash to a flat pure-white canvas displaying only the upright DYNAMIC QR typewriter wordmark and quiet Skip intro link.',
      'Added explicit UTF-8 charset headers and crisp inline SVG icons to /s/[slug] passcode and redirect HTML responses.',
    ],
    href: '/product-tour?splash=1',
    ctaLabel: 'Preview splash',
  },
  {
    id: 'boot-splash-and-dark-polish',
    date: 'Dec 26, 2026',
    timeAgo: '3h ago',
    version: 'v3.6',
    category: 'Design',
    title: 'Typewriter Boot Splash, Public Tour Link & Dark-Mode Fix',
    summary:
      'Added a session-gated DYNAMICQR typewriter intro, fixed dark-mode opacity tokens, and routed changelog links to the public tour.',
    details: [
      'New BrandBootSplash types out DYNAMIC + italic emerald QR with the finder-eye monogram, c</>de tagline, and hairline loading bar once per session.',
      'Updated the Growth Ecosystem link to /product-tour#growth-ecosystem so both signed-in and signed-out users always land on the tree theater.',
      'Replaced invalid Tailwind v3 opacity classes (/48, /58, /62, /68) causing black text on dark mode, and nudged the left tree editorial block right for cleaner balance.',
    ],
    href: '/product-tour#growth-ecosystem',
    ctaLabel: 'Watch it grow',
  },
  {
    id: 'draft-publish-and-link-detail-redesign',
    date: 'Dec 26, 2026',
    timeAgo: '3h ago',
    version: 'v3.5',
    category: 'Feature',
    title: '1-Click Short Link Publish & Redesigned QR Details Page',
    summary:
      'Added instant Publish buttons, stark amber-dashed Draft vs. Live styling across all tools, and a cleaner left-QR /links/[id] layout.',
    details: [
      'Added a 1-click Publish button and Preview Draft eye action directly in the desktop Short Links table.',
      'Applied unmistakable amber-dashed Draft · Not public vs. solid emerald Live badges across Short Links, vCards, Business Profiles, Wi-Fi, Links, and Pages.',
      'Redesigned /links/[id] with a sticky left QR Studio card, centered 3-column inline telemetry bar, split Studio Tools vs. Pages & Diagnostics, and side-by-side Routing Rules & Aliases.',
    ],
    href: '/analytics',
    ctaLabel: 'Explore workspace',
  },
  {
    id: 'og-fallback-iphone-light-modal',
    date: 'Dec 26, 2026',
    timeAgo: '6h ago',
    version: 'v3.4',
    category: 'Fix',
    title: 'Verified OG Image Previews, Live iPhone Card & Light-Mode Editor',
    summary:
      'Fixed blank social preview images from stale Vercel metadataBase hosts, rendered live routing inside the iPhone frame, and themed the Catalog Editor.',
    details: [
      'Upgraded /api/short-links/scrape-meta to verify image/* responses and fall back cleanly to the live target origin when og:image returns HTML or 404.',
      'Replaced the unquoted CSS background preview in Short Links with a real <img>, error notice, and direct <ImageUploadField> upload support.',
      'Fitted live Smart Routing rules cleanly inside the transparent /images/mock-iphone.png bezel and converted CatalogFrontEditorModal to full light/dark theme support.',
    ],
    href: '/product-tour',
    ctaLabel: 'View product tour',
  },
  {
    id: 'ghost-trail-and-slot-roll',
    date: 'Dec 26, 2026',
    timeAgo: '9h ago',
    version: 'v3.3',
    category: 'Design',
    title: 'Ghost-Trail Reveals, Smooth Hero Word Roll & Tighter Tour',
    summary:
      'Replaced heavy streak effects with 6 clean scroll reveals (including translucent echo-card wakes), a silky hero word roll, and tighter margins.',
    details: [
      'Built synchronous CSS reveal presets (ghostTrail with 3 dissolving echo wakes, blurRise, curtainReveal, glideLeft, glideRight, springBloom) tuned to trigger when genuinely in view.',
      'Upgraded HeroHeadline rotating words to a vertical slot-roll + blur cross-morph with zero layout shift and hover-to-pause.',
      'Removed section divider borders across the Product Tour, stripped cluttered card footers, fixed dead /guides links, and tightened spacing around the 3-card changelog stack.',
    ],
    href: '/changelog',
    ctaLabel: 'Full changelog',
  },
  {
    id: 'transparent-66-frame-tree',
    date: 'Dec 25, 2026',
    timeAgo: '1d ago',
    version: 'v3.2',
    category: 'Design',
    title: 'Transparent 66-Frame Scroll-Driven Tree & Focus Ruler',
    summary:
      'A pure transparent botanical growth sequence plays automatically across 66 frames as you scroll — zero box, zero backdrop.',
    details: [
      'Extracted 6 studio Hasselblad photographs (cracking seed → sprout → seedling → sapling → blooming crown → mature fruit) into crisp RGBA transparent WebP plates (472 KB total, 73% smaller than the old opaque JPEGs).',
      'Built a sticky scroll-driven 66-frame playback theater with spring-damped rAF lerp, bottom-to-top emergence masking, widening ground horizon line, subtle canopy breeze sway, and sunlight motes.',
      'Redesigned the left column into a single-focus morphing Act I–VI narrative paired with an interactive 66-tick botanical aperture ruler you can click or arrow-key to scrub.',
    ],
    href: '/product-tour#growth-ecosystem',
    ctaLabel: 'Watch it grow',
  },
  {
    id: 'analytics-recharts-suite',
    date: 'Dec 25, 2026',
    timeAgo: '8m ago',
    version: 'v3.1',
    category: 'Feature',
    title: 'Dense Interactive Recharts Suite on /analytics',
    summary:
      'Replaced sparse static bars with a full multi-chart Recharts hub featuring continuous series, cumulative curves, and weekday radar.',
    details: [
      'Added EngagementsOverTimeChart (ComposedChart with Peak Day highlight, dashed daily average line, secondary cumulative curve, and toggleable smooth AreaChart mode).',
      'Continuous date filling covers every day up to 90d and automatically aggregates weekly buckets across 12-month windows so older scans are never clipped.',
      'Added DevicesDonutChart, TopCitiesBarChart, 24h UTC HourlyActivityChart, and Day-of-Week WeekdayRadarChart with matched hairline card borders and highlighted peak pills.',
    ],
    href: '/analytics',
    ctaLabel: 'Open Analytics',
  },
  {
    id: 'guides-fullscreen-theater',
    date: 'Dec 25, 2026',
    timeAgo: '20m ago',
    version: 'v3.0',
    category: 'Design',
    title: 'Edge-to-Edge Walkthrough Theater & Collapsed-Sidebar Polish',
    summary:
      'The Product Walkthrough video now plays edge-to-edge on desktop under a floating glass header, plus Dashboard range pills never clip.',
    details: [
      'Expanded /guides Product Walkthrough to fill 100dvh edge-to-edge on desktop and landscape viewports with a translucent glass header floating cleanly over the player.',
      'Updated walkthrough Chapter 06 to showcase the latest dark Dashboard preview screenshot.',
      'Fixed Range pill clipping inside Dashboard Scan Velocity when the sidebar is collapsed by adding min-w-0 flex rules and compact icon-only Area/Bar toggles below xl.',
    ],
    href: '/guides',
    ctaLabel: 'Watch walkthrough',
  },
  {
    id: 'changelog-stack-and-hero-polish',
    date: 'Dec 25, 2026',
    timeAgo: '28m ago',
    version: 'v2.9.1',
    category: 'Fix',
    title: 'Animated Lockscreen Changelog Stack & Clean Hero Preview',
    summary:
      'Repositioned What’s New with smooth fan-out animations, click-outside dismissal, and theme-reactive Dashboard hero previews.',
    details: [
      'Moved the Lockscreen Changelog Stack between Comparison and the Closing CTA and added staggered grid-template-rows expand/collapse plus click-outside and Escape close.',
      'Swapped the hero preview to crisp theme-reactive light and dark Dashboard screenshots and removed the muddy outer drop-shadow halo.',
      'Updated the Product Tour stack to display the 4 latest drops at once while keeping the full history at /changelog.',
    ],
    href: '/changelog',
    ctaLabel: 'View full changelog',
  },
  {
    id: 'conversion-blur-suite',
    date: 'Dec 25, 2026',
    timeAgo: '35m ago',
    version: 'v2.9',
    category: 'Conversion',
    title: 'Real-Data Blurred Tier Previews & Smart Upgrade Nudges',
    summary:
      'Preview higher-tier analytics, street-level maps, referrer funnels, and white-label controls before upgrading.',
    details: [
      'Added frosted real-data TierBlurPreview with annual savings callouts (Save 20%) across Dashboard, /links/[id] Street Map, and /analytics.',
      'Free users can now design full-array club logo & freehand QR artwork live and preview before unlocking 1080px PNG / Vector SVG downloads.',
      'Added data-backed routing nudges when a link receives both iOS & Android scans, plus 7-day history cliff reminders.',
    ],
    href: '/pricing',
    ctaLabel: 'Compare plans',
  },
  {
    id: 'qr-canvas-club-logo',
    date: 'Dec 25, 2026',
    timeAgo: '32m ago',
    version: 'v2.8',
    category: 'Feature',
    title: 'Freehand QR Background Drawer & Full-Array Club Logo Painter',
    summary:
      'Sketch custom backgrounds or paint your club crest across every dot and square of your QR code.',
    details: [
      'Interactive 320×320 HTML5 canvas pad with color swatches, brush sizes, eraser, undo stack, and finder-eye positioning guides.',
      'Upload any logo or crest and choose Background, Full Array (blend), or Paint Dots mode with zoom, pan X/Y, opacity, and contrast boost.',
      'Live vector SVG pattern masking works across all 22 body shapes, 15 eye frames, and 18 eye balls with crisp 1080px PNG and SVG export.',
    ],
    href: '/#workspace?section=links',
    ctaLabel: 'Open QR Art Studio',
    badge: 'Creator',
  },
  {
    id: 'map-zoom-pinned',
    date: 'Dec 25, 2026',
    timeAgo: '40m ago',
    version: 'v2.7.1',
    category: 'Fix',
    title: 'Pinned Map Zoom Bar & Crisp Dashboard Card Separation',
    summary:
      'Eliminated toolbar shifting when zooming the scan map and restored generous breathing room across Dashboard cards.',
    details: [
      'Kept the Reset button permanently pinned in the map zoom pill with a fixed-width readout so +, -, and 1.0× never shift beneath your cursor.',
      'Removed flex row compression on Dashboard bento grids, widened row/column spacing, sharpened dark/light hairline borders, and added a 4-tile KPI snapshot strip.',
    ],
    href: '/analytics',
    ctaLabel: 'View Analytics',
  },
  {
    id: 'neon-emerald-recharts',
    date: 'Dec 25, 2026',
    timeAgo: '1h ago',
    version: 'v2.7',
    category: 'Design',
    title: 'Neon / Upstash Emerald Palette, Recharts Dashboard & Growing Tree',
    summary:
      'A brighter emerald identity, interactive Recharts graphs, a scroll-growing tree showcase, and distinct per-element scroll animations.',
    details: [
      'Upgraded design tokens to #00E9A3 (dark) / #34D59A (Neon mint) and WCAG AA #007A52 (light), plus Neon-style dual CTAs.',
      'Replaced static CSS dashboard charts with interactive Recharts Area/Bar velocity charts, Pie donut, Top Routes, and Device Breakdown.',
      'Added the scroll-driven GrowthTreeShowcase section with staggered 5-column auto-playing product demo reels.',
      'Expanded lib/motion.ts and FluidReveal with 12 distinct scroll-reveal presets applied individually across every section and card.',
    ],
    href: '/product-tour#growth-ecosystem',
    ctaLabel: 'See the tree',
  },
  {
    id: 'draft-preview-all-tools',
    date: 'Dec 25, 2026',
    timeAgo: '2h ago',
    version: 'v2.6',
    category: 'Feature',
    title: 'Owner Draft Previews Across All 7 Tools (Zero Scan Pollution)',
    summary:
      'Inspect unpublished QR links, pages, shorteners, vCards, business profiles, and Wi-Fi cards privately before going live.',
    details: [
      'Enabled signed-in owner/admin preview across /p/[slug], /id/[shortCode], /s/[slug], /c/[slug], /m/[slug], and /w/[slug].',
      'Displays a persistent Draft Preview Banner while recording zero view or scan telemetry.',
      'Available to every tier including Free.',
    ],
    href: '/#workspace',
    ctaLabel: 'Open Workspace',
  },
  {
    id: 'home-launchpad-routing',
    date: 'Dec 25, 2026',
    timeAgo: '3h ago',
    version: 'v2.5',
    category: 'Feature',
    title: '5-Second Home Launchpad Auto-Routing',
    summary:
      'Creating a link, QR code, page, vCard, or Wi-Fi card from Home now routes straight to its management studio.',
    details: [
      'Added a sleek 5-second countdown confirmation bar with Open Live, Manage Now →, and Stay Here actions.',
      'Fixed hero headline typography lock to two crisp lines with c</>de and stroke-matched QR mark.',
    ],
    href: '/#workspace',
    ctaLabel: 'Try Launchpad',
  },
];
