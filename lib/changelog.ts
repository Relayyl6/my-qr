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
    id: 'transparent-66-frame-tree',
    date: 'Dec 25, 2026',
    timeAgo: 'Just now',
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
    badge: 'New',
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
