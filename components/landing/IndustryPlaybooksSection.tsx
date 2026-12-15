'use client';

import { useState, useTransition, memo } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Utensils,
  Package,
  Calendar,
  Building2,
  ArrowUpRight,
  Radio,
  Wrench,
} from 'lucide-react';
import { playAudioClick } from '@/lib/theme';

const MemoizedQRCode = memo(function MemoizedQRCode({
  value,
  size,
}: {
  value: string;
  size: number;
}) {
  return <QRCodeSVG value={value} size={size} level="H" fgColor="#11140F" includeMargin={false} />;
});

type IndustryTab = 'hospitality' | 'packaging' | 'events' | 'retail';

interface IndustryPlaybook {
  id: IndustryTab;
  title: string;
  shortTag: string;
  physicalMedium: string;
  icon: typeof Utensils;
  headline: string;
  description: string;
  mockTarget: string;
  shortCode: string;
  steps: { trigger: string; destination: string; note: string }[];
  toolsUsed: { name: string; role: string }[];
  kpiLabel: string;
  kpiValue: string;
  assuranceLabel: string;
  assuranceValue: string;
}

const INDUSTRIES: IndustryPlaybook[] = [
  {
    id: 'hospitality',
    title: 'Hospitality & Menus',
    shortTag: 'Table & Bar Stands',
    physicalMedium: 'Engraved Table Tent',
    icon: Utensils,
    headline: 'Swap lunch to dinner menus without touching your table stands.',
    description:
      'Print metal, acrylic, or wood tabletop QR codes once. DynamicQR automatically rotates morning breakfast specials, afternoon happy hour menus, and evening tasting menus on a single permanent code.',
    mockTarget: 'https://bistro-modern.com/dinner-menu',
    shortCode: '/id/bistro-tables',
    steps: [
      { trigger: '11:00 – 15:00', destination: 'Lunch Specials Menu', note: 'Weekday daytime shift' },
      { trigger: '15:00 – 19:00', destination: 'Cocktail & Happy Hour', note: 'Automated bar swap' },
      { trigger: '19:00 – Close', destination: 'Chef Tasting Menu', note: 'Evening reservations' },
    ],
    toolsUsed: [
      { name: 'Business Profiles', role: 'Live storefront menu & WhatsApp cart' },
      { name: 'Guest Wi-Fi QR', role: 'One-scan WPA2 table connectivity' },
      { name: 'Mailing Lists', role: 'VIP opt-in & automated broadcasts' },
      { name: 'Print Studio', role: '300 DPI table tents & white-label PDF' },
    ],
    kpiLabel: 'Reprint Savings',
    kpiValue: '$1,800/yr',
    assuranceLabel: 'Reliability',
    assuranceValue: 'Zero menu downtime',
  },
  {
    id: 'packaging',
    title: 'Packaging & CPG',
    shortTag: 'Sealed Cartons & Labels',
    physicalMedium: 'Product Box Seal',
    icon: Package,
    headline: 'Every sealed box stays connected to live documentation.',
    description:
      'Once product packaging leaves the warehouse, you cannot reprint the label. QA and product teams update warranty portals, batch lab certificates, and quickstart manuals on units already on retail shelves.',
    mockTarget: 'https://brand-labs.com/batch-7412',
    shortCode: '/id/batch-7412',
    steps: [
      { trigger: 'US / Canada', destination: 'North America Warranty', note: 'Geo-aware compliance' },
      { trigger: 'EU / UK', destination: 'GDPR Spec & Safety PDF', note: 'Regional disclosure' },
      { trigger: 'Mobile Scan', destination: 'Interactive Setup Guide', note: 'Instant onboarding' },
    ],
    toolsUsed: [
      { name: 'Bulk Import (CSV)', role: 'Generate 1,000+ SKU & lot codes at once' },
      { name: 'Dynamic QR Links', role: 'Country & device-aware compliance redirects' },
      { name: 'AI Prompt-to-Page', role: 'Generate mobile manuals without code' },
      { name: 'Session Replays', role: 'Inspect onboarding drop-offs in real time' },
    ],
    kpiLabel: 'Asset Lifespan',
    kpiValue: 'Indefinite',
    assuranceLabel: 'Compliance',
    assuranceValue: 'Instant recall updates',
  },
  {
    id: 'events',
    title: 'Conferences & Events',
    shortTag: 'Badges & Lanyards',
    physicalMedium: 'Attendee Lanyard Pass',
    icon: Calendar,
    headline: 'An attendee lanyard that adapts hour by hour.',
    description:
      'Before doors open, route badge scans to ticket check-in. During keynotes, route to live stage schedules. After closing remarks, direct attendees straight to speaker slides and feedback forms.',
    mockTarget: 'https://summit2026.live/schedule',
    shortCode: '/id/summit-pass',
    steps: [
      { trigger: '08:00 Check-In', destination: 'Fast-Track QR Entry', note: 'Pre-keynote arrival' },
      { trigger: '09:00 Keynote', destination: 'Live Stage Schedule', note: 'Real-time session room' },
      { trigger: 'Post-Event', destination: 'Slides & Feedback Form', note: 'Follow-up conversion' },
    ],
    toolsUsed: [
      { name: 'Digital vCards', role: '1-tap .vcf badges & social linktrees' },
      { name: 'Guest Wi-Fi QR', role: 'Instant venue network access on lanyards' },
      { name: 'Customer Mailing Lists', role: 'Sponsor lead capture & post-event campaigns' },
      { name: 'Campaign Analyst', role: 'Query keynote & booth traffic with AI' },
    ],
    kpiLabel: 'Re-engagement',
    kpiValue: '94.2%',
    assuranceLabel: 'Throughput',
    assuranceValue: '12,000+ live scans',
  },
  {
    id: 'retail',
    title: 'Billboards & OOH',
    shortTag: 'Street & Transit Media',
    physicalMedium: 'Street Poster Unit',
    icon: Building2,
    headline: 'Route iOS to App Store and Android to Google Play from one poster.',
    description:
      'Outdoor posters cannot ask which phone a passerby is carrying. DynamicQR detects the scanner operating system at the edge in under 10ms and delivers the right native app store link.',
    mockTarget: 'https://apps.apple.com/app/fintech-pro',
    shortCode: '/id/ooh-metro',
    steps: [
      { trigger: 'Apple iOS', destination: 'App Store Listing', note: 'Direct Safari handoff' },
      { trigger: 'Android OS', destination: 'Google Play Store', note: 'Native install intent' },
      { trigger: 'Desktop Web', destination: 'Interactive Product Demo', note: 'Widescreen fallback' },
    ],
    toolsUsed: [
      { name: 'Smart Link Shortener', role: 'Branded /s/ links with OS detection & UTMs' },
      { name: 'NameLaunch Domains', role: 'Custom go.brand.com DNS & free TLS' },
      { name: 'AI QR Art Studio', role: 'High-contrast billboard gradients & emblems' },
      { name: 'AI Smart Router', role: 'Compile time, city & OS routing from prompts' },
    ],
    kpiLabel: 'Install Lift',
    kpiValue: '+38%',
    assuranceLabel: 'Edge Speed',
    assuranceValue: 'Sub-10ms 307 routing',
  },
];

export default function IndustryPlaybooksSection() {
  const [activeId, setActiveId] = useState<IndustryTab>('hospitality');
  const [, startTransition] = useTransition();

  const current = INDUSTRIES.find((item) => item.id === activeId) || INDUSTRIES[0];

  const handleSelect = (id: IndustryTab) => {
    playAudioClick();
    startTransition(() => setActiveId(id));
  };

  return (
    <section
      id="industries"
      className="py-16 lg:py-24 px-4 sm:px-6 md:px-10 max-w-[1380px] mx-auto border-t border-[#11140F]/10 dark:border-white/10 font-sans"
    >
      {/* Clean Header */}
      <div className="max-w-3xl space-y-2.5 mb-8">
        <div className="inline-flex items-center gap-2 text-[11.5px] font-mono font-semibold uppercase tracking-wider text-[#2F6B4F] dark:text-[#34D399]">
          <Building2 className="w-3.5 h-3.5" />
          <span>Industry Playbooks</span>
        </div>
        <h2
          className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#11140F] dark:text-white leading-tight"
          style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
        >
          Built for physical operations at scale.
        </h2>
        <p className="text-[15px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
          Choose an industry workflow to see how Dynamic QR Links, Business Profiles, vCards, Guest Wi-Fi, Shorteners, Mailing Lists, and Bulk CSV operate together.
        </p>
      </div>

      {/* 4-Column Interactive Selector Row (Zero Overflow or Clipped Labels) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {INDUSTRIES.map((ind) => {
          const Icon = ind.icon;
          const active = ind.id === activeId;
          return (
            <button
              key={ind.id}
              type="button"
              onClick={() => handleSelect(ind.id)}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                active
                  ? 'bg-white dark:bg-[#161B13] border-[#2F6B4F] dark:border-[#34D399] shadow-sm'
                  : 'bg-white/60 dark:bg-[#11140F] border-[#11140F]/10 dark:border-white/10 hover:bg-white dark:hover:bg-[#151A13]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    active
                      ? 'bg-[#34D399] text-[#080907]'
                      : 'bg-[#11140F]/5 dark:bg-white/10 text-[#11140F]/70 dark:text-white/70'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span
                  className={`text-[12px] font-mono font-bold ${
                    active ? 'text-[#2F6B4F] dark:text-[#34D399]' : 'text-[#11140F]/50 dark:text-white/50'
                  }`}
                >
                  {ind.kpiValue}
                </span>
              </div>

              <div>
                <div className="text-[14px] font-bold text-[#11140F] dark:text-white leading-snug">
                  {ind.title}
                </div>
                <div className="text-[11.5px] text-[#11140F]/55 dark:text-white/50 mt-0.5">
                  {ind.shortTag}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Clean Asymmetric Case-Study Panel */}
      <div className="rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] shadow-xs overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left 7 Cols: Narrative + Connected Vertical Routing Timeline */}
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between space-y-7">
            <div className="space-y-4">
              <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#11140F] dark:text-white leading-snug">
                {current.headline}
              </h3>
              <p className="text-[15px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
                {current.description}
              </p>
            </div>

            {/* Connected Vertical Routing Flow Rail */}
            <div className="space-y-3">
              <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#11140F]/45 dark:text-white/45">
                Automated Routing Sequence
              </div>
              <div className="relative pl-5 space-y-3 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-[2px] before:bg-[#11140F]/10 dark:before:bg-white/10">
                {current.steps.map((step, idx) => (
                  <div
                    key={idx}
                    className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-2xl bg-[#F4F6F2] dark:bg-[#161B13] border border-[#11140F]/10 dark:border-white/10"
                  >
                    <span className="absolute -left-[19px] top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-[#34D399] ring-4 ring-white dark:ring-[#11140F]" />
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#0D100C] border border-[#11140F]/10 dark:border-white/10 text-[11px] font-mono font-semibold text-[#2F6B4F] dark:text-[#34D399] shrink-0">
                        {step.trigger}
                      </span>
                      <span className="text-[13.5px] font-bold text-[#11140F] dark:text-white truncate">
                        {step.destination}
                      </span>
                    </div>
                    <span className="text-[11.5px] text-[#11140F]/50 dark:text-white/50 font-mono shrink-0">
                      {step.note}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Connected Platform Tools Used */}
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-[#2F6B4F] dark:text-[#34D399]">
                <Wrench className="w-3.5 h-3.5" />
                <span>Platform Tools Used in This Workflow</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {current.toolsUsed.map((tool) => (
                  <div
                    key={tool.name}
                    className="px-3.5 py-2.5 rounded-xl bg-[#F4F6F2] dark:bg-[#161B13] border border-[#11140F]/10 dark:border-white/10"
                  >
                    <div className="text-[12.5px] font-bold text-[#11140F] dark:text-white">
                      {tool.name}
                    </div>
                    <div className="text-[11px] text-[#11140F]/60 dark:text-white/60 leading-snug">
                      {tool.role}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Clean Metric Strip */}
            <div className="pt-5 border-t border-[#11140F]/10 dark:border-white/10 flex flex-wrap items-center gap-8">
              <div>
                <div className="text-[11.5px] text-[#11140F]/50 dark:text-white/50">{current.kpiLabel}</div>
                <div className="text-2xl font-bold font-mono text-[#11140F] dark:text-white">
                  {current.kpiValue}
                </div>
              </div>
              <div className="h-9 w-px bg-[#11140F]/10 dark:bg-white/10 hidden sm:block" />
              <div>
                <div className="text-[11.5px] text-[#11140F]/50 dark:text-white/50">{current.assuranceLabel}</div>
                <div className="text-lg font-semibold text-[#2F6B4F] dark:text-[#34D399]">
                  {current.assuranceValue}
                </div>
              </div>
            </div>
          </div>

          {/* Right 5 Cols: Clean Physical Asset Display Pedestal */}
          <div className="lg:col-span-5 p-6 sm:p-8 lg:p-10 bg-[#F4F6F2] dark:bg-[#0D100C] border-t lg:border-t-0 lg:border-l border-[#11140F]/10 dark:border-white/10 flex flex-col justify-between gap-6">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-[#11140F]/55 dark:text-white/55 uppercase">{current.physicalMedium}</span>
              <span className="inline-flex items-center gap-1.5 text-[#2F6B4F] dark:text-[#34D399] font-semibold">
                <Radio className="w-3 h-3 animate-pulse" />
                LIVE ASSET
              </span>
            </div>

            {/* Framed Print Card Stand */}
            <div className="mx-auto w-full max-w-[290px] rounded-2xl bg-white text-[#11140F] border border-[#11140F]/10 shadow-[0_20px_45px_-15px_rgba(17,20,15,0.18)] p-6 text-center space-y-4">
              <div className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#2F6B4F]">
                {current.title}
              </div>

              <div className="inline-block p-3 rounded-xl border border-[#11140F]/10 bg-white">
                <MemoizedQRCode value={current.mockTarget} size={148} />
              </div>

              <div className="space-y-1">
                <div className="inline-flex items-center px-3 py-1 rounded-full bg-[#11140F] text-white text-[11px] font-mono font-semibold">
                  {current.shortCode}
                </div>
                <p className="text-[11px] text-[#11140F]/55">
                  Powered by DynamicQR
                </p>
              </div>
            </div>

            {/* Live Destination Readout Footer */}
            <div className="rounded-xl bg-white dark:bg-[#161B13] border border-[#11140F]/10 dark:border-white/10 px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[9.5px] font-mono uppercase text-[#11140F]/45 dark:text-white/45">
                  Currently Routing To
                </div>
                <div className="text-[12px] font-mono font-semibold text-[#2F6B4F] dark:text-[#34D399] truncate">
                  {current.mockTarget}
                </div>
              </div>
              <ArrowUpRight className="w-4 h-4 text-[#11140F]/45 dark:text-white/45 shrink-0" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
