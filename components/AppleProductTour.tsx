'use client';

import { useState, useTransition, memo } from 'react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import DomainFeatureComparisonMatrix from './DomainFeatureComparisonMatrix';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Smartphone,
  Sparkles,
  Zap,
  ShieldCheck,
  Globe2,
  Clock,
  Layers,
  ArrowRight,
  Printer,
  CheckCircle2,
  XCircle,
  Cpu,
  Utensils,
  Package,
  Calendar,
  Building2,
  ExternalLink,
  Play,
  Lock,
  Check,
  Mail,
  Wifi,
  Contact,
  Link2,
  Download,
  Activity,
  BarChart3,
  GitBranch,
  ArrowUpRight,
} from 'lucide-react';

const MemoizedQRCode = memo(function MemoizedQRCode({
  value,
  size,
  level = 'M',
  fgColor = '#09090B',
}: {
  value: string;
  size: number;
  level?: 'L' | 'M' | 'Q' | 'H';
  fgColor?: string;
}) {
  return (
    <QRCodeSVG
      value={value}
      size={size}
      level={level}
      fgColor={fgColor}
      includeMargin={false}
    />
  );
});

interface Props {
  onOpenWorkspace?: () => void;
}

type IndustryTab = 'hospitality' | 'packaging' | 'events' | 'retail';
export type MicroSaasTab = 'mailing' | 'vcard' | 'shortener' | 'menu' | 'wifi';
type PreviewTab = 'global' | 'routing' | 'insights';

const INDUSTRIES: Record<
  IndustryTab,
  {
    title: string;
    badge: string;
    icon: any;
    headline: string;
    description: string;
    mockTarget: string;
    routeRules: string[];
    benefitLabel: string;
    benefitValue: string;
    secondaryBenefit: string;
  }
> = {
  hospitality: {
    title: 'Hospitality & Menus',
    badge: 'Table & Bar Media',
    icon: Utensils,
    headline: 'Swap lunch to dinner menus without touching your table stands.',
    description:
      'Print metal, acrylic, or wood tabletop QR codes once. Automatically schedule morning breakfast menus, afternoon happy hour specials, and late-night reservations on a single permanent code.',
    mockTarget: 'https://bistro-modern.com/dinner-menu',
    routeRules: [
      '11:00 - 15:00 → Lunch Specials',
      '15:00 - 19:00 → Cocktail Hour',
      '19:00 - Close → Chef Tasting Menu',
    ],
    benefitLabel: 'Reprint Costs Saved',
    benefitValue: '$1,800/yr',
    secondaryBenefit: 'Zero menu downtime',
  },
  packaging: {
    title: 'Packaging & Labels',
    badge: 'Consumer Packaged Goods',
    icon: Package,
    headline: 'Every sealed box stays connected to live documentation.',
    description:
      'Once product packaging leaves the factory, you cannot reprint the label. DynamicQR lets QA and product teams update warranty portals, batch certificates, and manuals on units already on shelves.',
    mockTarget: 'https://brand-labs.com/batch-verification-7412',
    routeRules: [
      'US / Canada → North America Portal',
      'EU / UK → GDPR Compliant Spec Sheet',
      'Mobile Scanners → Interactive Quickstart',
    ],
    benefitLabel: 'Packaging Lifespan',
    benefitValue: 'Indefinite',
    secondaryBenefit: 'Instant compliance updates',
  },
  events: {
    title: 'Conferences & Events',
    badge: 'Badges & Lanyards',
    icon: Calendar,
    headline: 'An attendee badge that adapts hour by hour.',
    description:
      'Before doors open, route scans to ticket check-in. During the conference, route to live stage schedules. After closing remarks, direct attendees to slide decks and post-event surveys.',
    mockTarget: 'https://summit2026.live/schedule-now',
    routeRules: [
      'Day 1 09:00 → Live Stage Schedule',
      'Day 1 18:00 → Evening Networking Mixer',
      'Post-Event → Speaker Slides & Feedback',
    ],
    benefitLabel: 'Badge Re-engagement',
    benefitValue: '94.2%',
    secondaryBenefit: '12,000+ concurrent scans',
  },
  retail: {
    title: 'Billboards & OOH',
    badge: 'Outdoor Advertising',
    icon: Building2,
    headline: 'Route iOS to App Store and Android to Google Play from one poster.',
    description:
      'Physical street media cannot ask which phone a passerby carries. DynamicQR detects the device OS at the edge and immediately delivers the right native app store link.',
    mockTarget: 'https://apps.apple.com/app/fintech-pro/id9921',
    routeRules: [
      'Apple iOS → App Store Handoff',
      'Android → Google Play Store',
      'Desktop Browsers → Interactive Web Demo',
    ],
    benefitLabel: 'App Install Lift',
    benefitValue: '+38%',
    secondaryBenefit: 'Sub-10ms edge routing',
  },
};

interface MicroSaasInfo {
  title: string;
  badge: string;
  replaces: string;
  icon: any;
  headline: string;
  description: string;
  features: string[];
  metrics: { label: string; value: string };
  mockUrl: string;
}

const MICRO_SAAS_APPS: Record<MicroSaasTab, MicroSaasInfo> = {
  mailing: {
    title: 'Mailing Lists',
    badge: 'Lead Capture & Broadcasts',
    replaces: 'Replaces $29/mo email capture tools',
    icon: Mail,
    headline: 'Turn physical foot traffic into verified email subscribers.',
    description:
      'Place QR codes on counters, packaging, or event booths. Visitors scan to join your branded mobile opt-in form with automated verification, then send campaigns directly from your workspace.',
    features: [
      'Self-hosted double opt-in verification with clean subscriber hygiene',
      'Built-in broadcast composer with native Gmail SMTP delivery',
      'One-click CSV subscriber export and campaign tagging',
      'Real-time scan-to-subscriber conversion attribution',
    ],
    metrics: { label: 'Avg. Scan Conversion', value: '38.4%' },
    mockUrl: 'https://dynamicqr.co/m/vip-club',
  },
  vcard: {
    title: 'Digital vCards',
    badge: 'Tap-to-Save Identity',
    replaces: 'Replaces $19/mo digital card subscriptions',
    icon: Contact,
    headline: 'One tap saves your full profile straight to their phone contacts.',
    description:
      'Stop reprinting paper business cards when roles or numbers change. Scanning opens a fast mobile card and downloads an instant .vcf file with your phone, email, WhatsApp, and links.',
    features: [
      'Native .vcf contact download for Apple iOS and Android',
      'Update job titles, phone numbers, or links anytime online',
      'Direct one-tap WhatsApp, Instagram, email, and call actions',
      'Custom avatar, brand theme, and mini link hub built in',
    ],
    metrics: { label: 'Contact Save Rate', value: '92.1%' },
    mockUrl: 'https://dynamicqr.co/v/alex-chen',
  },
  shortener: {
    title: 'Smart Shortener',
    badge: 'Attribution & OS Routing',
    replaces: 'Replaces $49/mo link shorteners',
    icon: Link2,
    headline: 'Branded short links with device-aware deep routing and UTMs.',
    description:
      'Launch clean branded short links with automatic UTM parameters and mobile OS branching. Route iPhones to the App Store, Android devices to Google Play, and desktops to your web experience.',
    features: [
      'Automatic OS branching across iOS, Android, and desktop',
      'Built-in UTM builder for campaign source and medium tracking',
      'Sub-10ms HTTP 307 redirects with zero interstitial splash delay',
      'Country, referrer, and diurnal click telemetry included',
    ],
    metrics: { label: 'Median Latency', value: '< 9ms' },
    mockUrl: 'https://dynamicqr.co/s/summer-drop',
  },
  menu: {
    title: 'Business Profiles',
    badge: 'Storefronts, Catalogs & Menus',
    replaces: 'Replaces $39/mo digital menu apps',
    icon: Utensils,
    headline: 'Publish mobile storefronts, lookbooks, and menus with live edits.',
    description:
      'Create fast, app-free catalogs, product lookbooks, and dining menus. Update collections, item availability, pricing, and currencies live without touching printed signage.',
    features: [
      'Zero paper reprints when seasonal items or prices change',
      'Structured tags for Vegan, Gluten-Free, Featured, and Chef Picks',
      'Instant mobile-first browsing with zero app installation',
      'Supports global currencies ($, €, £, ₦, ¥, and custom symbols)',
    ],
    metrics: { label: 'Annual Print Savings', value: '$1,200/yr' },
    mockUrl: 'https://dynamicqr.co/menu/atelier-bistro',
  },
  wifi: {
    title: 'Guest Wi-Fi',
    badge: 'One-Scan Network Access',
    replaces: 'Eliminates printed Wi-Fi password slips',
    icon: Wifi,
    headline: 'Connect guests to secure Wi-Fi in one camera scan.',
    description:
      'Eliminate manual password entry and front-desk interruptions. Scanning a tabletop Wi-Fi card triggers the native iOS and Android prompt to join your network immediately.',
    features: [
      'Native camera join dialog on both iOS and Android devices',
      'Supports WPA2/WPA3 Personal, WEP, and Open guest networks',
      'Hidden SSID support for private offices and VIP lounges',
      'Print-ready tabletop tent card export in PDF and PNG',
    ],
    metrics: { label: 'Onboarding Time', value: '1 Scan' },
    mockUrl: 'WIFI:S:Guest-Lounge;T:WPA;P:ultra-secure-key-2026;;',
  },
};

const COMPARISON = [
  {
    feature: 'Built-in Micro-SaaS Suite',
    staticQr: 'None — opens a single static URL only',
    dynamicQr: '5 turnkey apps: Mailing Lists, vCards, Shortener, Menus & Wi-Fi',
  },
  {
    feature: 'Destination Updates',
    staticQr: 'Impossible without reprinting every asset',
    dynamicQr: 'Instant updates from your dashboard in seconds',
  },
  {
    feature: 'Device-Aware OS Routing',
    staticQr: 'Single hardcoded link for all scanners',
    dynamicQr: 'Automatic iOS, Android, and desktop branching',
  },
  {
    feature: 'Scheduled Time-of-Day Routing',
    staticQr: 'Requires printing separate codes per shift',
    dynamicQr: 'One printed code adapts continuously by schedule',
  },
  {
    feature: 'Print-Grade Vector Output',
    staticQr: 'Low-resolution raster images prone to blur',
    dynamicQr: '300 DPI SVG vector geometry with 10% quiet-zone margin',
  },
  {
    feature: 'Real-Time Scan Analytics',
    staticQr: 'Zero visibility into physical engagement',
    dynamicQr: 'Live scan counts, device mix, and peak hour telemetry',
  },
  {
    feature: 'Branded Custom Domains',
    staticQr: 'Exposes long, unbranded destination URLs',
    dynamicQr: 'Masked under qr.yourbrand.com with automatic TLS 1.3',
  },
];

// Deterministic dot-matrix intensities inspired by the Apogee dashboard showcase
const DOT_MATRIX = [
  [0.12, 0.25, 0.4, 0.65, 0.35, 0.2, 0.15, 0.3, 0.5, 0.22],
  [0.2, 0.55, 0.85, 0.95, 0.72, 0.45, 0.28, 0.6, 0.78, 0.35],
  [0.18, 0.42, 0.75, 1.0, 0.9, 0.68, 0.5, 0.82, 0.65, 0.28],
  [0.3, 0.6, 0.88, 0.76, 0.95, 0.85, 0.62, 0.44, 0.38, 0.2],
  [0.14, 0.32, 0.52, 0.68, 0.55, 0.4, 0.3, 0.25, 0.18, 0.12],
];

const CHANNEL_BARS = [
  { label: 'QR', height: 62, active: false },
  { label: 'vCard', height: 48, active: false },
  { label: 'Menu', height: 84, active: true },
  { label: 'Short', height: 70, active: false },
  { label: 'Wi-Fi', height: 38, active: false },
  { label: 'Mail', height: 56, active: false },
];

export default function AppleProductTour({ onOpenWorkspace }: Props) {
  const [activeTab, setActiveTab] = useState<IndustryTab>('hospitality');
  const [activeMicroSaas, setActiveMicroSaas] = useState<MicroSaasTab>('mailing');
  const [simulatedDevice, setSimulatedDevice] = useState<'ios' | 'android' | 'desktop'>('ios');
  const [previewTab, setPreviewTab] = useState<PreviewTab>('global');
  const [, startTransition] = useTransition();

  const handleOpenWorkspace = () => {
    if (onOpenWorkspace) {
      onOpenWorkspace();
    } else if (typeof window !== 'undefined') {
      window.location.hash = '#workspace';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }
  };

  const currentIndustry = INDUSTRIES[activeTab];
  const currentMicroSaas = MICRO_SAAS_APPS[activeMicroSaas];

  return (
    <div className="saas-dark w-full bg-[#09090B] text-zinc-50 overflow-hidden selection:bg-orange-500/30 selection:text-orange-100">
      {/* ===================================================================== */}
      {/* 1. HERO: Warm Atmospheric Horizon + Interactive SaaS Control Plane    */}
      {/* ===================================================================== */}
      <section className="relative pt-14 sm:pt-20 md:pt-24 pb-16 sm:pb-24 px-4 sm:px-6 md:px-8 overflow-hidden">
        {/* Subtle Architectural Grid & Vignette */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:64px_64px] pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,transparent_20%,#09090B_78%)] pointer-events-none" />

        {/* Subtle Top Ember Halo */}
        <div
          className="absolute -top-32 left-1/2 -translate-x-1/2 w-[720px] sm:w-[960px] h-[420px] rounded-full pointer-events-none blur-[110px] opacity-30"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(234,88,12,0.55) 0%, rgba(194,65,12,0.22) 48%, transparent 78%)',
          }}
        />

        <div className="max-w-[1200px] mx-auto relative z-10">
          {/* Centered SaaS Hero Copy */}
          <div className="text-center max-w-3xl mx-auto space-y-6">
            <div className="flex justify-center">
              <Badge
                variant="outline"
                className="px-3.5 py-1.5 bg-white/[0.04] border-white/[0.1] text-zinc-300 font-normal text-[12px] backdrop-blur-md"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
                <span>Live Edge Network · Sub-10ms 307 Routing</span>
              </Badge>
            </div>

            <h1 className="text-[2.25rem] sm:text-[3.35rem] md:text-[4.1rem] font-semibold tracking-[-0.035em] leading-[1.06] text-white">
              Propel every physical touchpoint{' '}
              <span className="bg-gradient-to-b from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent">
                to a live destination.
              </span>
            </h1>

            <p className="text-[15px] sm:text-[17.5px] text-zinc-400 max-w-[56ch] mx-auto leading-relaxed">
              Manage dynamic QR codes, route traffic by device or schedule, and run five built-in micro-apps from one unified SaaS platform — without ever reprinting.
            </p>

            {/* Primary & Secondary SaaS CTAs */}
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <Button
                size="lg"
                onClick={handleOpenWorkspace}
                className="h-11 px-6 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 font-semibold shadow-lg shadow-white/5"
              >
                <span>Start for free</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
              <a
                href="#features"
                className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-lg border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08] text-sm font-medium text-zinc-200 hover:text-white transition-colors"
              >
                <span>Explore platform</span>
              </a>
            </div>

            {/* Subtle Key Guarantees Row */}
            <div className="pt-2 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[12.5px] text-zinc-500">
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-orange-400" />
                <span>Sub-10ms 307 redirects</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-orange-400" />
                <span>300 DPI vector print math</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-orange-400" />
                <span>5 turnkey micro-apps</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-orange-400" />
                <span>No credit card required</span>
              </span>
            </div>
          </div>

          {/* ================================================================= */}
          {/* Apogee-Inspired Horizon Orb + Interactive Floating SaaS Dashboard */}
          {/* ================================================================= */}
          <div className="relative mt-14 sm:mt-20">
            {/* Warm Glowing Planetary Horizon Orb Rising Behind Dashboard */}
            <div
              className="pointer-events-none absolute -top-20 sm:-top-28 left-1/2 -translate-x-1/2 w-[540px] sm:w-[760px] md:w-[920px] h-[540px] sm:h-[760px] md:h-[920px] rounded-full opacity-90"
              style={{
                background:
                  'radial-gradient(circle at 50% 24%, rgba(251,146,60,0.42) 0%, rgba(234,88,12,0.28) 28%, rgba(154,52,18,0.12) 52%, rgba(9,9,11,0) 72%)',
              }}
            />
            {/* Crisp Subtle Horizon Arc Rim */}
            <div className="pointer-events-none absolute -top-12 sm:-top-16 left-1/2 -translate-x-1/2 w-[480px] sm:w-[700px] md:w-[860px] h-[480px] sm:h-[700px] md:h-[860px] rounded-full border border-orange-400/20 shadow-[0_0_80px_rgba(234,88,12,0.25)]" />

            {/* Floating macOS Glassmorphic Browser Frame */}
            <div className="relative z-10 max-w-[1040px] mx-auto rounded-2xl border border-white/[0.12] bg-[#111114]/90 backdrop-blur-2xl shadow-[0_32px_100px_-20px_rgba(0,0,0,0.95)] overflow-hidden">
              {/* Subtle Warm Top Edge Highlight */}
              <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-orange-400/60 to-transparent" />

              {/* Browser Window Chrome */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08] bg-white/[0.02]">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
                  <span className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
                  <span className="w-2.5 h-2.5 rounded-full bg-zinc-700" />
                </div>

                <div className="flex items-center gap-2 px-3 py-1 rounded-md bg-black/40 border border-white/[0.07] text-[11px] font-mono text-zinc-400">
                  <Lock className="w-3 h-3 text-orange-400" />
                  <span>dynamicqr.co/workspace</span>
                </div>

                <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono text-zinc-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse" />
                  <span>Edge Live</span>
                </div>
              </div>

              {/* Dashboard Sub-Navigation Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-white/[0.06] bg-white/[0.015]">
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'global', label: 'Global', icon: Activity },
                      { id: 'routing', label: 'Routing', icon: GitBranch },
                      { id: 'insights', label: 'Insights', icon: BarChart3 },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = previewTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setPreviewTab(item.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-white/[0.1] text-white'
                            : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.04]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 text-[11px] text-zinc-400 font-mono">
                  <span className="px-2 py-0.5 rounded bg-orange-500/15 border border-orange-500/25 text-orange-300">
                    HTTP 307 Direct
                  </span>
                  <span className="hidden sm:inline text-zinc-500">US-East · EU-West · AP-South</span>
                </div>
              </div>

              {/* Dashboard Main Viewport */}
              <div className="p-4 sm:p-6 md:p-7 space-y-5 bg-gradient-to-b from-[#111114] via-[#0E0E11] to-[#0A0A0D]">
                {/* Editorial View Switch Header (Echoing Apogee "Global Cluster Insights") */}
                <div className="flex items-baseline justify-between gap-4">
                  <div className="flex items-baseline gap-4 sm:gap-6 text-lg sm:text-2xl font-semibold tracking-tight">
                    <button
                      type="button"
                      onClick={() => setPreviewTab('global')}
                      className={`transition-colors cursor-pointer ${
                        previewTab === 'global' ? 'text-white' : 'text-zinc-600 hover:text-zinc-400'
                      }`}
                    >
                      Global
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab('routing')}
                      className={`transition-colors cursor-pointer ${
                        previewTab === 'routing' ? 'text-white' : 'text-zinc-600 hover:text-zinc-400'
                      }`}
                    >
                      Routing
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab('insights')}
                      className={`transition-colors cursor-pointer ${
                        previewTab === 'insights' ? 'text-white' : 'text-zinc-600 hover:text-zinc-400'
                      }`}
                    >
                      Insights
                    </button>
                  </div>
                  <span className="text-[11px] font-mono text-zinc-500 hidden sm:inline">
                    Last 30 days · Real-time sync
                  </span>
                </div>

                {previewTab === 'global' && (
                  <>
                    {/* 3-Column Metrics Bento inside Dashboard */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* KPI 1: Scan Volume */}
                      <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 flex flex-col justify-between space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-[12px] text-zinc-400 font-medium">Total Scan Volume</span>
                          <span className="text-[11px] font-mono text-orange-400 bg-orange-500/10 border border-orange-500/20 px-1.5 py-0.5 rounded">
                            +18.4%
                          </span>
                        </div>
                        <div>
                          <div className="text-2xl sm:text-3xl font-semibold tracking-tight text-white tabular-nums">
                            142,890
                          </div>
                          <p className="text-[11px] text-zinc-500 mt-1">
                            Across 48 active codes &amp; 5 micro-apps
                          </p>
                        </div>
                        {/* Clean Warm SVG Sparkline */}
                        <svg viewBox="0 0 220 46" className="w-full h-11 overflow-visible">
                          <defs>
                            <linearGradient id="sparkWarm" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#F97316" stopOpacity="0.35" />
                              <stop offset="100%" stopColor="#F97316" stopOpacity="0" />
                            </linearGradient>
                          </defs>
                          <path
                            d="M0 38 C28 36, 40 24, 65 26 C90 28, 108 14, 136 17 C162 20, 182 8, 220 4 L220 46 L0 46 Z"
                            fill="url(#sparkWarm)"
                          />
                          <path
                            d="M0 38 C28 36, 40 24, 65 26 C90 28, 108 14, 136 17 C162 20, 182 8, 220 4"
                            fill="none"
                            stroke="#FB923C"
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                        </svg>
                      </div>

                      {/* KPI 2: Dot-Matrix Edge Activity (Apogee-inspired visual) */}
                      <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 flex flex-col justify-between space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-[12px] text-zinc-400 font-medium">Edge Route Density</span>
                          <span className="text-[11px] font-mono text-zinc-400">7.2ms avg</span>
                        </div>
                        <div className="space-y-2 py-1">
                          {DOT_MATRIX.map((row, rIdx) => (
                            <div key={rIdx} className="grid grid-cols-10 gap-2 place-items-center">
                              {row.map((val, cIdx) => (
                                <span
                                  key={cIdx}
                                  className="w-2.5 h-2.5 rounded-full transition-opacity"
                                  style={{
                                    backgroundColor:
                                      val > 0.75
                                        ? '#FB923C'
                                        : val > 0.45
                                        ? 'rgba(255,255,255,0.65)'
                                        : 'rgba(255,255,255,0.16)',
                                    boxShadow:
                                      val > 0.85 ? '0 0 10px rgba(251,146,60,0.65)' : 'none',
                                  }}
                                />
                              ))}
                            </div>
                          ))}
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                          <span>38 Global PoPs</span>
                          <span className="text-zinc-300">99.98% Uptime</span>
                        </div>
                      </div>

                      {/* KPI 3: Channel Breakdown Bar Chart */}
                      <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4 flex flex-col justify-between space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-[12px] text-zinc-400 font-medium">Channel Velocity</span>
                          <span className="text-[11px] font-mono text-zinc-400">30d trend</span>
                        </div>
                        <div className="flex items-end justify-between gap-2 h-24 pt-2">
                          {CHANNEL_BARS.map((bar) => (
                            <div key={bar.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                              <div
                                className={`w-full rounded-t-md transition-all ${
                                  bar.active
                                    ? 'bg-gradient-to-t from-orange-600 to-orange-300 shadow-[0_0_16px_rgba(249,115,22,0.35)]'
                                    : 'bg-white/[0.12] hover:bg-white/[0.2]'
                                }`}
                                style={{ height: `${bar.height}%` }}
                              />
                              <span className="text-[10px] font-mono text-zinc-500">{bar.label}</span>
                            </div>
                          ))}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-zinc-500">
                          <span>Peak: Digital Menus</span>
                          <span className="font-mono text-zinc-300">41.2% share</span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Telemetry Row */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      <div className="md:col-span-7 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 space-y-2.5">
                        <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                          <span>REAL-TIME 307 INGRESS LOG</span>
                          <span className="text-orange-400">STREAMING</span>
                        </div>
                        <div className="space-y-1.5 font-mono text-[11.5px]">
                          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.05]">
                            <span className="text-zinc-300 truncate">
                              GET <span className="text-white">/id/summer-drop</span> → apps.apple.com
                            </span>
                            <span className="text-orange-400 shrink-0">6.8ms</span>
                          </div>
                          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.05]">
                            <span className="text-zinc-300 truncate">
                              GET <span className="text-white">/m/vip-club</span> → Subscriber Verified
                            </span>
                            <span className="text-zinc-400 shrink-0">8.1ms</span>
                          </div>
                        </div>
                      </div>

                      <div className="md:col-span-5 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 flex flex-col justify-between">
                        <div className="text-[11px] font-mono text-zinc-500 uppercase">
                          Operational Efficiency
                        </div>
                        <div className="grid grid-cols-3 gap-3 pt-2">
                          <div>
                            <div className="text-[11px] text-zinc-500">Cache Hit</div>
                            <div className="text-base sm:text-lg font-semibold font-mono text-white">99.94%</div>
                          </div>
                          <div>
                            <div className="text-[11px] text-zinc-500">Reprints</div>
                            <div className="text-base sm:text-lg font-semibold font-mono text-orange-400">0</div>
                          </div>
                          <div>
                            <div className="text-[11px] text-zinc-500">Avg TLS</div>
                            <div className="text-base sm:text-lg font-semibold font-mono text-white">1.3</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {previewTab === 'routing' && (
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] divide-y divide-white/[0.06] font-mono text-[12px]">
                    {[
                      {
                        rule: 'iOS Device Handoff',
                        trigger: 'User-Agent: iPhone / iPad',
                        dest: 'apps.apple.com/app/brand',
                        status: 'Active',
                      },
                      {
                        rule: 'Android Play Dispatch',
                        trigger: 'User-Agent: Android',
                        dest: 'play.google.com/store/apps',
                        status: 'Active',
                      },
                      {
                        rule: 'Weekday Lunch Daypart',
                        trigger: 'Mon–Fri · 11:00–15:00',
                        dest: 'bistro.co/lunch-specials',
                        status: 'Scheduled',
                      },
                      {
                        rule: 'Branded Custom Domain',
                        trigger: 'Host: qr.yourbrand.com',
                        dest: 'TLS 1.3 Verified Edge',
                        status: 'Verified',
                      },
                    ].map((r, idx) => (
                      <div key={idx} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="text-white font-sans font-medium text-[13px]">{r.rule}</div>
                          <div className="text-zinc-500 text-[11px]">{r.trigger}</div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-zinc-300 text-[11.5px] truncate">{r.dest}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] bg-orange-500/15 border border-orange-500/25 text-orange-300 shrink-0">
                            {r.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {previewTab === 'insights' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 space-y-3">
                      <div className="text-[12px] font-medium text-zinc-300">Scanner Device Breakdown</div>
                      {[
                        { label: 'Apple iOS (Safari / Camera)', pct: 61 },
                        { label: 'Android (Chrome / Lens)', pct: 32 },
                        { label: 'Desktop Browsers', pct: 7 },
                      ].map((row) => (
                        <div key={row.label} className="space-y-1.5">
                          <div className="flex justify-between text-[11.5px]">
                            <span className="text-zinc-400">{row.label}</span>
                            <span className="font-mono text-white">{row.pct}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-300"
                              style={{ width: `${row.pct}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 flex flex-col justify-between space-y-3">
                      <div className="text-[12px] font-medium text-zinc-300">Privacy-First Telemetry</div>
                      <p className="text-[12.5px] text-zinc-400 leading-relaxed">
                        Every scan is measured at the edge using daily rotating cryptographic salts — zero tracking cookies, zero consent banners, and full GDPR &amp; CCPA compliance.
                      </p>
                      <div className="flex items-center gap-2 text-[11px] font-mono text-orange-300">
                        <ShieldCheck className="w-4 h-4" />
                        <span>0 cookies stored · ISO-compliant vector telemetry</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Clean Monochrome Social Proof Strip */}
          <div className="mt-14 sm:mt-16 text-center space-y-5">
            <p className="text-[12px] font-mono uppercase tracking-[0.14em] text-zinc-500">
              Trusted by modern operations teams worldwide
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-8 sm:gap-x-12 gap-y-3 text-[14px] sm:text-[15px] font-semibold text-zinc-500 tracking-tight">
              {['Vercel', 'Shopify', 'Paystack', 'Airbnb', 'Linear', 'Stripe', 'Figma', 'Notion'].map(
                (brand) => (
                  <span key={brand} className="hover:text-zinc-200 transition-colors cursor-default">
                    {brand}
                  </span>
                )
              )}
            </div>
          </div>
        </div>
      </section>

      <Separator className="bg-white/[0.07]" />

      {/* ===================================================================== */}
      {/* 2. CORE PLATFORM CAPABILITIES — Clean shadcn Bento Grid               */}
      {/* ===================================================================== */}
      <section id="features" className="py-20 md:py-28 px-4 sm:px-6 md:px-8 max-w-[1200px] mx-auto">
        <div className="max-w-2xl space-y-3 mb-12">
          <Badge variant="outline" className="bg-white/[0.03] border-white/[0.1] text-zinc-300 font-mono text-[11px]">
            <Cpu className="w-3.5 h-3.5 text-orange-400" />
            <span>Core Infrastructure</span>
          </Badge>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            Engineered for zero-failure physical deployments.
          </h2>
          <p className="text-[15px] sm:text-[16px] text-zinc-400 leading-relaxed">
            Every layer from edge redirect dispatch to 300 DPI print geometry is built so a single printed QR code never goes stale.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1 (2 cols): Sub-10ms 307 Ingress */}
          <Card className="sm:col-span-2 bg-[#111114] border-white/[0.08] hover:border-white/[0.16] transition-colors flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between mb-2">
                <div className="w-9 h-9 rounded-lg bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400">
                  <Zap className="w-4 h-4" />
                </div>
                <span className="text-lg font-mono font-semibold text-white">&lt;10ms</span>
              </div>
              <CardTitle className="text-base text-white">Sub-10ms 307 Edge Ingress</CardTitle>
              <CardDescription className="text-zinc-400">
                Direct HTTP 307 temporary redirects with zero intermediary splash screens or browser caching lock-in.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-white/[0.07] bg-black/40 px-3.5 py-2.5 font-mono text-[11px] space-y-2">
                <div className="flex items-center justify-between text-zinc-300">
                  <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse" />
                    Camera Scan → Edge Router
                  </span>
                  <span className="text-orange-400">7.2ms · Cache HIT</span>
                </div>
                <div className="w-full bg-white/[0.06] h-1.5 rounded-full overflow-hidden">
                  <div className="bg-gradient-to-r from-orange-500 to-amber-300 h-full w-[94%] rounded-full" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 2 (1 col): Native OS Branching */}
          <Card className="bg-[#111114] border-white/[0.08] hover:border-white/[0.16] transition-colors flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between mb-2">
                <div className="w-9 h-9 rounded-lg bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-zinc-200">
                  <Smartphone className="w-4 h-4" />
                </div>
                <span className="text-xs font-mono text-zinc-400">OS Rules</span>
              </div>
              <CardTitle className="text-base text-white">Native OS Branching</CardTitle>
              <CardDescription className="text-zinc-400">
                Inspects iOS, Android, and desktop user agents at the edge.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-1.5 font-mono text-[11px]">
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-black/40 border border-white/[0.06] text-zinc-300">
                <span>Apple iOS</span>
                <span className="text-orange-400">App Store</span>
              </div>
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-black/40 border border-white/[0.06] text-zinc-300">
                <span>Android</span>
                <span className="text-zinc-200">Google Play</span>
              </div>
            </CardContent>
          </Card>

          {/* Card 3 (1 col): 300 DPI Vector Print */}
          <Card className="bg-[#111114] border-white/[0.08] hover:border-white/[0.16] transition-colors flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between mb-2">
                <div className="w-9 h-9 rounded-lg bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-zinc-200">
                  <Printer className="w-4 h-4" />
                </div>
                <span className="text-xs font-mono text-zinc-400">300 DPI</span>
              </div>
              <CardTitle className="text-base text-white">Vector Print Engine</CardTitle>
              <CardDescription className="text-zinc-400">
                Clean SVG path geometry with mandatory 10% quiet-zone padding.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-md bg-black/40 border border-white/[0.06] p-2.5 font-mono text-[11px] space-y-1">
                <div className="flex justify-between text-zinc-300">
                  <span>Vector XML</span>
                  <span className="text-white">Clean &lt;path&gt;</span>
                </div>
                <div className="flex justify-between text-zinc-500 text-[10px]">
                  <span>Poster Export</span>
                  <span>1080×1350 PNG</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 4 (1 col): Custom Domains */}
          <Card className="bg-[#111114] border-white/[0.08] hover:border-white/[0.16] transition-colors flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between mb-2">
                <div className="w-9 h-9 rounded-lg bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-zinc-200">
                  <Globe2 className="w-4 h-4" />
                </div>
                <span className="text-xs font-mono text-zinc-400">Whitelabel</span>
              </div>
              <CardTitle className="text-base text-white">Custom Domains</CardTitle>
              <CardDescription className="text-zinc-400">
                Serve every dynamic code under your own verified SSL domain.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-md bg-black/40 border border-white/[0.06] px-2.5 py-2 flex items-center gap-2 font-mono text-[11px]">
                <Lock className="w-3 h-3 text-orange-400 shrink-0" />
                <span className="text-zinc-200 truncate">qr.brand.com</span>
                <span className="ml-auto text-[10px] text-zinc-400">TLS 1.3</span>
              </div>
            </CardContent>
          </Card>

          {/* Card 5 (1 col): Zero-Cookie Privacy */}
          <Card className="bg-[#111114] border-white/[0.08] hover:border-white/[0.16] transition-colors flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between mb-2">
                <div className="w-9 h-9 rounded-lg bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-zinc-200">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <span className="text-xs font-mono text-zinc-400">GDPR</span>
              </div>
              <CardTitle className="text-base text-white">Zero-Cookie Privacy</CardTitle>
              <CardDescription className="text-zinc-400">
                Anonymized diurnal analytics using rotating daily salts.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-md bg-black/40 border border-white/[0.06] p-2.5 font-mono text-[11px] space-y-1">
                <div className="flex justify-between text-zinc-200">
                  <span>GDPR / CCPA</span>
                  <span className="text-orange-400">Compliant</span>
                </div>
                <div className="text-[10px] text-zinc-500">0 tracking cookies stored</div>
              </div>
            </CardContent>
          </Card>

          {/* Card 6 (2 cols): Temporal Dayparting */}
          <Card className="sm:col-span-2 bg-[#111114] border-white/[0.08] hover:border-white/[0.16] transition-colors flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between mb-2">
                <div className="w-9 h-9 rounded-lg bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400">
                  <Clock className="w-4 h-4" />
                </div>
                <span className="text-lg font-mono font-semibold text-white">24/7</span>
              </div>
              <CardTitle className="text-base text-white">Autonomous Temporal Dayparting</CardTitle>
              <CardDescription className="text-zinc-400">
                Automatically rotate destinations by hour and day of week — breakfast menus at dawn, happy hour in the evening, and weekend promos without lifting a finger.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-white/[0.07] bg-black/40 px-3.5 py-2.5 font-mono text-[10.5px] space-y-2">
                <div className="flex items-center justify-between text-zinc-500">
                  <span>08:00 BREAKFAST</span>
                  <span>12:00 LUNCH</span>
                  <span className="text-orange-400 font-semibold">17:00 HAPPY HOUR</span>
                  <span>20:00 DINNER</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 h-1.5">
                  <div className="bg-white/15 rounded-full" />
                  <div className="bg-white/15 rounded-full" />
                  <div className="bg-orange-400 rounded-full shadow-[0_0_8px_rgba(251,146,60,0.6)]" />
                  <div className="bg-white/15 rounded-full" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <Separator className="bg-white/[0.07]" />

      {/* ===================================================================== */}
      {/* 3. INTERACTIVE ADAPTIVE INGRESS SIMULATOR                             */}
      {/* ===================================================================== */}
      <section className="py-20 md:py-28 px-4 sm:px-6 md:px-8 max-w-[1200px] mx-auto">
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-12">
          <Badge variant="outline" className="bg-white/[0.03] border-white/[0.1] text-zinc-300 font-mono text-[11px]">
            <Smartphone className="w-3.5 h-3.5 text-orange-400" />
            <span>Interactive Edge Simulator</span>
          </Badge>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            One printed code. Adaptive device routing.
          </h2>
          <p className="text-[15px] text-zinc-400">
            Switch incoming scanner devices below — or point your phone camera at the live QR code to verify sub-10ms edge routing.
          </p>
        </div>

        <Card className="max-w-4xl mx-auto bg-[#111114] border-white/[0.08] p-6 sm:p-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            {/* Left: Realistic Hardware Mockup with Real Scannable QR */}
            <div className="md:col-span-5 flex flex-col items-center justify-center min-h-[450px]">
              {simulatedDevice === 'ios' && (
                <div className="w-[245px] sm:w-[258px] h-[450px] rounded-[46px] bg-gradient-to-b from-zinc-700 via-zinc-900 to-black p-[8px] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.95)] relative border border-white/15 flex flex-col justify-between">
                  <div className="w-full h-full rounded-[38px] bg-[#09090B] overflow-hidden relative flex flex-col justify-between p-3 select-none">
                    <div className="w-24 h-[22px] bg-black rounded-full mx-auto border border-white/10 flex items-center justify-between px-2.5 z-30">
                      <div className="w-2.5 h-2.5 rounded-full bg-zinc-900 border border-zinc-800" />
                      <div className="w-2 h-2 rounded-full bg-zinc-900" />
                    </div>

                    <div className="mt-1 px-1 z-20">
                      <div className="rounded-xl bg-white/[0.07] backdrop-blur-md border border-white/10 p-2 flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-white text-zinc-950 flex items-center justify-center shrink-0">
                          <ExternalLink className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[9.5px] font-medium text-zinc-400 leading-tight">Safari · HTTP 307</div>
                          <div className="text-[11px] font-semibold text-white truncate">apps.apple.com</div>
                        </div>
                        <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full bg-orange-500 text-white shrink-0">
                          Open
                        </span>
                      </div>
                    </div>

                    <div className="relative my-auto flex flex-col items-center justify-center p-2">
                      <div className="relative p-2.5 rounded-2xl bg-white shadow-2xl">
                        <MemoizedQRCode
                          value="https://apps.apple.com/app/festival-guide/id8921"
                          size={116}
                          level="H"
                          fgColor="#09090B"
                        />
                        <div className="absolute inset-x-2 h-0.5 bg-gradient-to-r from-transparent via-orange-500 to-transparent shadow-[0_0_8px_#f97316] animate-pulse top-1/2 -translate-y-1/2" />
                      </div>
                      <div className="mt-3 text-[10.5px] font-mono text-orange-300 font-medium flex items-center gap-1.5 bg-white/[0.06] px-2.5 py-0.5 rounded-full border border-white/10">
                        <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-ping" />
                        <span>Target: App Store (iOS)</span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-around px-4">
                        <div className="w-7 h-7 rounded-lg bg-white/10 border border-white/15" />
                        <div className="w-11 h-11 rounded-full border-[3px] border-white flex items-center justify-center">
                          <div className="w-8 h-8 rounded-full bg-white" />
                        </div>
                        <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-zinc-400">
                          <Smartphone className="w-3.5 h-3.5" />
                        </div>
                      </div>
                      <div className="w-24 h-1 bg-white/30 rounded-full mx-auto" />
                    </div>
                  </div>
                </div>
              )}

              {simulatedDevice === 'android' && (
                <div className="w-[245px] sm:w-[258px] h-[450px] rounded-[40px] bg-gradient-to-b from-zinc-700 via-zinc-900 to-black p-[8px] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.95)] relative border border-white/15 flex flex-col justify-between">
                  <div className="w-full h-full rounded-[32px] bg-[#0B0B0E] overflow-hidden relative flex flex-col justify-between p-3 select-none">
                    <div className="w-3.5 h-3.5 bg-black rounded-full mx-auto border border-zinc-800" />

                    <div className="mt-1 px-1 z-20">
                      <div className="rounded-xl bg-white/[0.07] backdrop-blur-md border border-white/10 p-2 flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-orange-500 flex items-center justify-center text-white shrink-0">
                          <Play className="w-3.5 h-3.5 fill-current" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[9.5px] font-medium text-zinc-400 leading-tight">Google Play · 7.2ms</div>
                          <div className="text-[11px] font-semibold text-white truncate">play.google.com</div>
                        </div>
                        <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full bg-white text-zinc-950 shrink-0">
                          Install
                        </span>
                      </div>
                    </div>

                    <div className="relative my-auto flex flex-col items-center justify-center p-2">
                      <div className="relative p-2.5 rounded-2xl bg-white shadow-2xl">
                        <MemoizedQRCode
                          value="https://play.google.com/store/apps/details?id=festival.guide"
                          size={116}
                          level="H"
                          fgColor="#09090B"
                        />
                        <div className="absolute inset-x-2 h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_8px_#fbbf24] animate-pulse top-1/2 -translate-y-1/2" />
                      </div>
                      <div className="mt-3 text-[10.5px] font-mono text-amber-300 font-medium flex items-center gap-1.5 bg-white/[0.06] px-2.5 py-0.5 rounded-full border border-white/10">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                        <span>Target: Google Play (Android)</span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-around px-4">
                        <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-[10px] text-zinc-400">
                          Lens
                        </div>
                        <div className="w-11 h-11 rounded-full border-[3px] border-orange-400 flex items-center justify-center">
                          <div className="w-8 h-8 rounded-full bg-white" />
                        </div>
                        <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-zinc-400">
                          <Smartphone className="w-3.5 h-3.5" />
                        </div>
                      </div>
                      <div className="w-20 h-1 bg-white/30 rounded-full mx-auto" />
                    </div>
                  </div>
                </div>
              )}

              {simulatedDevice === 'desktop' && (
                <div className="w-full flex flex-col items-center select-none">
                  <div className="w-full max-w-[330px] rounded-t-2xl bg-gradient-to-b from-zinc-700 via-zinc-900 to-black p-2.5 pb-1.5 border-t border-x border-white/15 shadow-2xl">
                    <div className="w-2 h-2 rounded-full bg-black border border-white/15 mx-auto mb-1.5" />
                    <div className="w-full h-[290px] rounded-lg bg-[#09090B] border border-white/10 p-3 flex flex-col justify-between overflow-hidden">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between pb-1.5 border-b border-white/10">
                          <div className="flex items-center gap-1.5">
                            <div className="w-2 h-2 rounded-full bg-zinc-600" />
                            <div className="w-2 h-2 rounded-full bg-zinc-600" />
                            <div className="w-2 h-2 rounded-full bg-zinc-600" />
                          </div>
                          <div className="text-[10px] font-mono text-zinc-400 flex items-center gap-1">
                            <Globe2 className="w-2.5 h-2.5 text-orange-400" />
                            <span>festival-summer.com</span>
                          </div>
                          <div className="w-6" />
                        </div>
                        <div className="rounded-md bg-white/[0.04] border border-white/[0.08] px-2 py-1 flex items-center gap-1.5 text-[9.5px] font-mono">
                          <Lock className="w-2.5 h-2.5 text-orange-400 shrink-0" />
                          <span className="text-zinc-300 truncate">dynamicqr.co/id/summer-festival</span>
                          <span className="ml-auto text-[8.5px] text-orange-300 bg-orange-500/15 px-1 rounded shrink-0">
                            307
                          </span>
                        </div>
                      </div>

                      <div className="my-auto rounded-lg bg-white/[0.03] border border-white/[0.08] p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="space-y-0.5">
                            <span className="text-[8.5px] font-mono uppercase tracking-wider text-orange-400 font-semibold block">
                              Desktop Ingress Detected
                            </span>
                            <h4 className="text-[12px] font-semibold text-white truncate">
                              Summer Festival Desktop Hub
                            </h4>
                          </div>
                          <span className="text-[9px] font-mono text-zinc-400 bg-white/5 px-1.5 py-0.5 rounded border border-white/10">
                            7.4ms
                          </span>
                        </div>
                        <p className="text-[10.5px] text-zinc-400 leading-relaxed line-clamp-2">
                          Desktop visitors bypass mobile app stores and open your interactive web portal immediately.
                        </p>
                        <div className="pt-1.5 border-t border-white/10 flex items-center justify-between">
                          <span className="text-[9.5px] font-mono text-zinc-300">Widescreen Portal</span>
                          <div className="p-1 rounded-sm bg-white">
                            <MemoizedQRCode
                              value="https://festival-summer.com/lineup-desktop"
                              size={34}
                              level="M"
                              fgColor="#09090B"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="pt-1 border-t border-white/10 flex items-center justify-between text-[9px] font-mono text-zinc-500">
                        <span>Edge: US-East (IAD)</span>
                        <span>HTTP/2 307 Direct</span>
                      </div>
                    </div>
                  </div>
                  <div className="w-full max-w-[356px] h-3 bg-gradient-to-b from-zinc-700 to-zinc-900 rounded-b-xl border-b border-x border-white/15 flex items-start justify-center">
                    <div className="w-14 h-1 bg-black/70 rounded-b" />
                  </div>
                </div>
              )}
            </div>

            {/* Right: Controls & Live HTTP 307 Resolution Readout */}
            <div className="md:col-span-7 space-y-5">
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-orange-400 font-semibold">
                  Edge Route Evaluation
                </div>
                <h3 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
                  Instant OS &amp; schedule detection at the wire level.
                </h3>
                <p className="text-[14px] text-zinc-400 leading-relaxed">
                  When a customer scans your printed code, our edge router inspects device headers and schedule windows in under 10ms without showing an interstitial page.
                </p>
              </div>

              <div className="space-y-2">
                <span className="text-[12px] font-medium text-zinc-400">Simulate incoming scan device:</span>
                <Tabs
                  value={simulatedDevice}
                  onValueChange={(val) =>
                    startTransition(() => setSimulatedDevice(val as 'ios' | 'android' | 'desktop'))
                  }
                >
                  <TabsList className="bg-black/40 border-white/[0.08] h-auto flex-wrap justify-start p-1">
                    <TabsTrigger value="ios" className="text-xs">
                      Apple iPhone (iOS)
                    </TabsTrigger>
                    <TabsTrigger value="android" className="text-xs">
                      Google Pixel (Android)
                    </TabsTrigger>
                    <TabsTrigger value="desktop" className="text-xs">
                      Mac / PC Browser
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-black/50 p-4 space-y-2.5 font-mono text-[12px]">
                <div className="flex items-center justify-between text-zinc-500 text-[11px]">
                  <span>HTTP INGRESS HEADERS</span>
                  <span className="text-orange-400 font-semibold">307 TEMPORARY REDIRECT</span>
                </div>
                <p className="text-zinc-300">
                  <span className="text-zinc-500">Request:</span> GET /id/summer-festival
                </p>
                <p className="text-white font-medium break-all">
                  <span className="text-zinc-500">Target:</span>{' '}
                  {simulatedDevice === 'ios'
                    ? 'https://apps.apple.com/app/festival-guide/id8921'
                    : simulatedDevice === 'android'
                    ? 'https://play.google.com/store/apps/details?id=festival.guide'
                    : 'https://festival-summer.com/lineup-desktop'}
                </p>
                <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between text-[11px] text-zinc-500">
                  <span>Latency: 7.4ms</span>
                  <span>TLS 1.3 Encrypted</span>
                </div>
              </div>
            </div>
          </div>
        </Card>
      </section>

      <Separator className="bg-white/[0.07]" />

      {/* ===================================================================== */}
      {/* 4. CONSOLIDATED MICRO-SAAS SUITE (5 Built-In Apps)                    */}
      {/* ===================================================================== */}
      <section id="microsaas" className="py-20 md:py-28 px-4 sm:px-6 md:px-8 max-w-[1200px] mx-auto">
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-10">
          <Badge variant="outline" className="bg-white/[0.03] border-white/[0.1] text-zinc-300 font-mono text-[11px]">
            <Layers className="w-3.5 h-3.5 text-orange-400" />
            <span>Consolidated Micro-Apps</span>
          </Badge>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            One platform. Five turnkey micro-apps.
          </h2>
          <p className="text-[15px] text-zinc-400">
            Replace five separate SaaS subscriptions. Every dynamic QR code can launch hosted mailing lists, executive vCards, smart short links, storefronts, or guest Wi-Fi.
          </p>
        </div>

        {/* shadcn Tabs Selector */}
        <div className="w-full overflow-x-auto pb-3 mb-6">
          <Tabs
            value={activeMicroSaas}
            onValueChange={(val) => startTransition(() => setActiveMicroSaas(val as MicroSaasTab))}
            className="items-center"
          >
            <TabsList className="bg-[#111114] border-white/[0.08] h-auto p-1 flex-nowrap w-max mx-auto">
              {(Object.keys(MICRO_SAAS_APPS) as MicroSaasTab[]).map((tabKey) => {
                const app = MICRO_SAAS_APPS[tabKey];
                const Icon = app.icon;
                return (
                  <TabsTrigger key={tabKey} value={tabKey} className="text-[13px] px-3.5 py-2">
                    <Icon className="w-3.5 h-3.5" />
                    <span>{app.title}</span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>
        </div>

        <Card className="bg-[#111114] border-white/[0.08] p-6 sm:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Narrative */}
            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="bg-orange-500/10 border-orange-500/25 text-orange-300 font-mono text-[11px]">
                  {currentMicroSaas.badge}
                </Badge>
                <Badge variant="secondary" className="bg-white/[0.05] text-zinc-300 font-mono text-[11px] font-normal">
                  {currentMicroSaas.replaces}
                </Badge>
              </div>

              <h3 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white leading-snug">
                {currentMicroSaas.headline}
              </h3>

              <p className="text-[14.5px] text-zinc-400 leading-relaxed">
                {currentMicroSaas.description}
              </p>

              <ul className="space-y-2 pt-1">
                {currentMicroSaas.features.map((feature, idx) => (
                  <li
                    key={idx}
                    className="flex items-center gap-2.5 text-[13px] text-zinc-300 bg-white/[0.025] px-3 py-2.5 rounded-lg border border-white/[0.06]"
                  >
                    <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-4 border-t border-white/[0.08] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <span className="text-[11px] text-zinc-500 block font-mono uppercase tracking-wider">
                    {currentMicroSaas.metrics.label}
                  </span>
                  <span className="text-2xl font-semibold text-white font-mono">
                    {currentMicroSaas.metrics.value}
                  </span>
                </div>

                <Button
                  size="lg"
                  onClick={handleOpenWorkspace}
                  className="bg-white text-zinc-950 hover:bg-zinc-200 font-semibold"
                >
                  <span>Build in Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Right Interactive Preview Card */}
            <div className="lg:col-span-5">
              <div className="rounded-xl border border-white/[0.08] bg-[#09090B] p-5 space-y-4">
                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                  <span className="flex items-center gap-1.5 text-orange-400 font-semibold uppercase">
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse" />
                    Live Preview
                  </span>
                  <span>{currentMicroSaas.title}</span>
                </div>

                {activeMicroSaas === 'mailing' && (
                  <div className="p-4 rounded-xl bg-[#111114] border border-white/[0.08] space-y-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-orange-500/15 border border-orange-500/25 flex items-center justify-center text-orange-400">
                        <Mail className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-[13.5px] font-semibold text-white">The Artisan Club</h4>
                        <p className="text-[11px] text-zinc-400">Scan to claim 15% member offer</p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[12px] text-zinc-400 font-mono">
                        customer@example.com
                      </div>
                      <div className="w-full py-2 rounded-lg bg-white text-zinc-950 font-semibold text-[12px] text-center">
                        Join VIP Mailing List
                      </div>
                    </div>
                    <div className="pt-2 border-t border-white/[0.06] flex justify-between text-[10.5px] font-mono text-zinc-500">
                      <span>Double Opt-In</span>
                      <span className="text-orange-400">Zero third-party fees</span>
                    </div>
                  </div>
                )}

                {activeMicroSaas === 'vcard' && (
                  <div className="p-4 rounded-xl bg-[#111114] border border-white/[0.08] space-y-3.5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-white font-semibold text-sm flex items-center justify-center">
                        AC
                      </div>
                      <div>
                        <h4 className="text-[13.5px] font-semibold text-white">Alex Chen</h4>
                        <p className="text-[11.5px] text-orange-400">VP of Product Engineering</p>
                        <p className="text-[10.5px] text-zinc-500">Vanguard Global Inc.</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5 font-mono text-[10.5px]">
                      {['Call', 'WhatsApp', 'Email', 'Web'].map((act) => (
                        <div
                          key={act}
                          className="py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-center text-zinc-300"
                        >
                          {act}
                        </div>
                      ))}
                    </div>
                    <div className="w-full py-2 rounded-lg bg-white text-zinc-950 font-semibold text-[12px] flex items-center justify-center gap-1.5">
                      <Download className="w-3.5 h-3.5" />
                      <span>Save Contact (.vcf)</span>
                    </div>
                  </div>
                )}

                {activeMicroSaas === 'shortener' && (
                  <div className="p-4 rounded-xl bg-[#111114] border border-white/[0.08] space-y-3 font-mono text-[11px]">
                    <div className="px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-between">
                      <span className="text-white font-semibold">dynamicqr.co/s/app</span>
                      <span className="text-orange-400 text-[10px]">ACTIVE</span>
                    </div>
                    <div className="space-y-1.5 pl-2.5 border-l border-orange-500/40">
                      <div className="flex justify-between p-1.5 rounded bg-white/[0.03] text-zinc-300">
                        <span>iOS Device</span>
                        <span className="text-white">→ App Store</span>
                      </div>
                      <div className="flex justify-between p-1.5 rounded bg-white/[0.03] text-zinc-300">
                        <span>Android Device</span>
                        <span className="text-orange-400">→ Google Play</span>
                      </div>
                      <div className="flex justify-between p-1.5 rounded bg-white/[0.03] text-zinc-300">
                        <span>Desktop Browser</span>
                        <span className="text-zinc-400">→ Web App</span>
                      </div>
                    </div>
                  </div>
                )}

                {activeMicroSaas === 'menu' && (
                  <div className="p-4 rounded-xl bg-[#111114] border border-white/[0.08] space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-[13.5px] font-semibold text-white">L&apos;Atelier Bistro</h4>
                        <p className="text-[10.5px] text-zinc-400">Dinner &amp; Tasting Menu</p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-orange-500/15 border border-orange-500/25 text-orange-300 text-[10px] font-mono">
                        Table 14
                      </span>
                    </div>
                    <div className="space-y-2 text-[11.5px]">
                      <div className="flex items-center justify-between p-2 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                        <div>
                          <span className="font-medium text-white">Prime Truffle Ribeye</span>
                          <span className="ml-2 text-[9.5px] px-1.5 py-0.5 rounded bg-orange-500/15 text-orange-300 font-mono">
                            Featured
                          </span>
                        </div>
                        <span className="font-mono font-semibold text-white">$48</span>
                      </div>
                      <div className="flex items-center justify-between p-2 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                        <div>
                          <span className="font-medium text-white">Wild Mushroom Risotto</span>
                          <span className="ml-2 text-[9.5px] px-1.5 py-0.5 rounded bg-white/10 text-zinc-300 font-mono">
                            Vegan · GF
                          </span>
                        </div>
                        <span className="font-mono font-semibold text-white">$32</span>
                      </div>
                    </div>
                  </div>
                )}

                {activeMicroSaas === 'wifi' && (
                  <div className="p-4 rounded-xl bg-[#111114] border border-white/[0.08] space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-orange-500/15 border border-orange-500/25 flex items-center justify-center text-orange-400">
                        <Wifi className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-[13.5px] font-semibold text-white">Atelier-Guest-5G</h4>
                        <p className="text-[11px] text-zinc-400 font-mono">WPA3-Personal Secured</p>
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-white/[0.05] border border-white/[0.08] space-y-2 text-center">
                      <p className="text-[11.5px] text-white font-medium">
                        Join &quot;Atelier-Guest-5G&quot; Network?
                      </p>
                      <div className="grid grid-cols-2 gap-2 text-[11px] font-semibold">
                        <div className="py-1.5 rounded-md bg-white/[0.08] text-zinc-300">Cancel</div>
                        <div className="py-1.5 rounded-md bg-white text-zinc-950">Join</div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Scannable Live QR Card */}
                <div className="p-3.5 rounded-xl bg-white text-zinc-950 flex items-center gap-3.5">
                  <div className="p-1.5 bg-white rounded-lg border border-zinc-200 shrink-0">
                    <MemoizedQRCode value={currentMicroSaas.mockUrl} size={60} level="M" fgColor="#09090B" />
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <span className="text-[11.5px] font-semibold text-zinc-950 uppercase tracking-wide block">
                      Scan with Phone Camera
                    </span>
                    <p className="text-[10.5px] text-zinc-600 font-mono truncate">
                      {currentMicroSaas.mockUrl}
                    </p>
                    <span className="text-[10px] text-zinc-500 block">Powered by DynamicQR</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Card>
      </section>

      <Separator className="bg-white/[0.07]" />

      {/* ===================================================================== */}
      {/* 5. REAL-WORLD INDUSTRY SOLUTIONS                                      */}
      {/* ===================================================================== */}
      <section id="industries" className="py-20 md:py-28 px-4 sm:px-6 md:px-8 max-w-[1200px] mx-auto">
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-10">
          <Badge variant="outline" className="bg-white/[0.03] border-white/[0.1] text-zinc-300 font-mono text-[11px]">
            <Building2 className="w-3.5 h-3.5 text-orange-400" />
            <span>Industry Playbooks</span>
          </Badge>
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            Built for real-world physical operations.
          </h2>
          <p className="text-[15px] text-zinc-400">
            See how hospitality, CPG packaging, live events, and outdoor advertising keep printed assets permanently up to date.
          </p>
        </div>

        <div className="w-full overflow-x-auto pb-3 mb-6">
          <Tabs
            value={activeTab}
            onValueChange={(val) => startTransition(() => setActiveTab(val as IndustryTab))}
            className="items-center"
          >
            <TabsList className="bg-[#111114] border-white/[0.08] h-auto p-1 flex-nowrap w-max mx-auto">
              {(Object.keys(INDUSTRIES) as IndustryTab[]).map((tabKey) => {
                const ind = INDUSTRIES[tabKey];
                const Icon = ind.icon;
                return (
                  <TabsTrigger key={tabKey} value={tabKey} className="text-[13px] px-3.5 py-2">
                    <Icon className="w-3.5 h-3.5" />
                    <span>{ind.title}</span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>
        </div>

        <Card className="bg-[#111114] border-white/[0.08] p-6 sm:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <Badge variant="outline" className="bg-orange-500/10 border-orange-500/25 text-orange-300 font-mono text-[11px]">
                {currentIndustry.badge}
              </Badge>

              <h3 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white leading-snug">
                {currentIndustry.headline}
              </h3>

              <p className="text-[14.5px] text-zinc-400 leading-relaxed">
                {currentIndustry.description}
              </p>

              <div className="space-y-2 pt-1">
                <span className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider block font-mono">
                  Active Routing Matrix
                </span>
                <ul className="space-y-2">
                  {currentIndustry.routeRules.map((rule, idx) => (
                    <li
                      key={idx}
                      className="flex items-center gap-2.5 text-[13px] font-mono text-zinc-200 bg-white/[0.025] p-2.5 rounded-lg border border-white/[0.06]"
                    >
                      <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0" />
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-4 border-t border-white/[0.08] grid grid-cols-2 gap-4">
                <div>
                  <span className="text-[12px] text-zinc-500 block">{currentIndustry.benefitLabel}</span>
                  <span className="text-2xl sm:text-3xl font-semibold text-white font-mono">
                    {currentIndustry.benefitValue}
                  </span>
                </div>
                <div>
                  <span className="text-[12px] text-zinc-500 block">Operational Impact</span>
                  <span className="text-base sm:text-lg font-medium text-orange-400">
                    {currentIndustry.secondaryBenefit}
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl border border-white/[0.08] bg-[#09090B] p-6 space-y-4">
              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                <span>PRINTED ASSET</span>
                <span className="text-orange-400">LIVE IN CIRCULATION</span>
              </div>

              <div className="p-6 rounded-xl bg-white text-zinc-950 text-center space-y-3.5 flex flex-col items-center">
                <div className="p-3 bg-white rounded-xl border border-zinc-200">
                  <MemoizedQRCode
                    value={currentIndustry.mockTarget}
                    size={124}
                    level="H"
                    fgColor="#09090B"
                  />
                </div>
                <div className="space-y-0.5">
                  <span className="text-[12px] font-semibold text-zinc-950 uppercase tracking-wide block">
                    Scan with any phone camera
                  </span>
                  <p className="text-[11px] text-zinc-500 font-mono">
                    /id/{activeTab}-fleet
                  </p>
                </div>
              </div>

              <div className="text-[11.5px] font-mono space-y-1">
                <div className="text-zinc-500 text-[10px]">CURRENT DESTINATION</div>
                <div className="text-zinc-200 truncate">{currentIndustry.mockTarget}</div>
              </div>
            </div>
          </div>
        </Card>
      </section>

      <Separator className="bg-white/[0.07]" />

      {/* ===================================================================== */}
      {/* 6. STATIC VS DYNAMIC COMPARISON TABLE (shadcn Table)                  */}
      {/* ===================================================================== */}
      <section className="py-20 md:py-28 px-4 sm:px-6 md:px-8 max-w-[1120px] mx-auto">
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-12">
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
            Static QR codes vs. DynamicQR
          </h2>
          <p className="text-[15px] text-zinc-400">
            A static code printed on 10,000 flyers is an unchangeable liability. Upgrade every physical asset into a programmable endpoint.
          </p>
        </div>

        <Card className="bg-[#111114] border-white/[0.08] overflow-hidden">
          <Table>
            <TableHeader className="bg-white/[0.03]">
              <TableRow className="border-white/[0.08] hover:bg-transparent">
                <TableHead className="text-zinc-400 font-mono text-[11px] uppercase tracking-wider w-[34%]">
                  Capability
                </TableHead>
                <TableHead className="text-zinc-400 font-mono text-[11px] uppercase tracking-wider w-[30%]">
                  Static QR Code
                </TableHead>
                <TableHead className="text-orange-400 font-mono text-[11px] uppercase tracking-wider w-[36%]">
                  DynamicQR Platform
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {COMPARISON.map((row, idx) => (
                <TableRow key={idx} className="border-white/[0.06] hover:bg-white/[0.02]">
                  <TableCell className="font-medium text-white text-[13.5px]">
                    {row.feature}
                  </TableCell>
                  <TableCell className="text-zinc-500 text-[13px]">
                    <span className="inline-flex items-center gap-2">
                      <XCircle className="w-3.5 h-3.5 text-zinc-600 shrink-0 hidden sm:inline" />
                      <span>{row.staticQr}</span>
                    </span>
                  </TableCell>
                  <TableCell className="text-zinc-200 text-[13px] font-medium">
                    <span className="inline-flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-orange-400 shrink-0 hidden sm:inline" />
                      <span>{row.dynamicQr}</span>
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </section>

      {/* Domain Feature Comparison Matrix */}
      <DomainFeatureComparisonMatrix />

      <Separator className="bg-white/[0.07]" />

      {/* ===================================================================== */}
      {/* 7. CLOSING SAAS CTA WITH WARM HORIZON GLOW                            */}
      {/* ===================================================================== */}
      <section className="relative py-24 md:py-32 px-4 sm:px-6 md:px-8 overflow-hidden">
        <div
          className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 w-[680px] h-[360px] rounded-full blur-[100px] opacity-35"
          style={{
            background:
              'radial-gradient(circle, rgba(234,88,12,0.7) 0%, rgba(194,65,12,0.2) 55%, transparent 75%)',
          }}
        />
        <div className="relative z-10 max-w-2xl mx-auto text-center space-y-6">
          <Badge variant="outline" className="bg-white/[0.04] border-white/[0.1] text-zinc-300 font-mono text-[11px]">
            <Sparkles className="w-3.5 h-3.5 text-orange-400" />
            <span>Free Plan Available</span>
          </Badge>
          <h2 className="text-3xl sm:text-5xl font-semibold tracking-tight text-white leading-[1.08]">
            Print once. Update destinations forever.
          </h2>
          <p className="text-[15.5px] sm:text-[17px] text-zinc-400 max-w-[46ch] mx-auto leading-relaxed">
            Create up to 5 dynamic QR codes on our Free plan right now. No credit card required.
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Button
              size="lg"
              onClick={handleOpenWorkspace}
              className="h-11 px-6 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 font-semibold"
            >
              <span>Launch Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
            <Link
              href="/pricing"
              className="inline-flex items-center justify-center gap-1.5 h-11 px-6 rounded-lg border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08] text-sm font-medium text-zinc-200 hover:text-white transition-colors"
            >
              <span>View pricing</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
