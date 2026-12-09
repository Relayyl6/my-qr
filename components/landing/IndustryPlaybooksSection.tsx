'use client';

import { useState, useTransition, memo } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Utensils, Package, Calendar, Building2, CheckCircle2 } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
      'Print metal, acrylic, or wood tabletop QR codes once. Schedule morning breakfast specials, afternoon happy hour menus, and late-night bookings automatically on a single permanent code.',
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
    headline: 'Every sealed box stays connected to live product documentation.',
    description:
      'Once a carton or cosmetic bottle leaves the factory, you cannot reprint the code. DynamicQR lets QA and brand teams update warranty links, recalls, and batch certificates on units already on shelves.',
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
    title: 'Conferences & Festivals',
    badge: 'Badges & Lanyards',
    icon: Calendar,
    headline: 'An attendee badge that adapts hour by hour.',
    description:
      'Before doors open, route scans to ticket check-in. During the keynote, route to live stage schedules. After closing remarks, direct attendees to slide decks and feedback forms.',
    mockTarget: 'https://summit2026.live/schedule-now',
    routeRules: [
      'Day 1 09:00 → Live Stage Schedule',
      'Day 1 18:00 → Evening Networking Mixer',
      'Post-Event → Speaker Slides & Survey',
    ],
    benefitLabel: 'Badge Re-engagement',
    benefitValue: '94.2%',
    secondaryBenefit: '12,000+ simultaneous scans',
  },
  retail: {
    title: 'Billboards & OOH',
    badge: 'Outdoor Advertising',
    icon: Building2,
    headline: 'Route iOS to App Store and Android to Google Play from one poster.',
    description:
      'Street media cannot ask which phone a passerby carries. DynamicQR detects the device OS at the edge and delivers the native app download immediately.',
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

export default function IndustryPlaybooksSection() {
  const [activeTab, setActiveTab] = useState<IndustryTab>('hospitality');
  const [, startTransition] = useTransition();

  const current = INDUSTRIES[activeTab];

  const handleTab = (val: IndustryTab) => {
    playAudioClick();
    startTransition(() => setActiveTab(val));
  };

  return (
    <section
      id="industries"
      className="py-16 lg:py-24 px-4 sm:px-6 md:px-8 max-w-[1120px] mx-auto border-t border-[#11140F]/10 dark:border-white/10 font-sans"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
        <div className="space-y-3 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-[12px] font-mono font-semibold uppercase tracking-wider text-[#2F6B4F] dark:text-[#34D399]">
            <Building2 className="w-3.5 h-3.5" />
            <span>Industry Playbooks</span>
          </div>
          <h2
            className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#11140F] dark:text-white"
            style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
          >
            Built for physical operations at scale.
          </h2>
        </div>

        <div className="overflow-x-auto pb-1">
          <Tabs value={activeTab} onValueChange={(v) => handleTab(v as IndustryTab)}>
            <TabsList className="bg-white dark:bg-[#11140F] border-[#11140F]/10 dark:border-white/10 h-auto p-1 flex-nowrap w-max">
              {(Object.keys(INDUSTRIES) as IndustryTab[]).map((tabKey) => {
                const ind = INDUSTRIES[tabKey];
                const Icon = ind.icon;
                return (
                  <TabsTrigger key={tabKey} value={tabKey} className="text-[12.5px] px-3.5 py-2">
                    <Icon className="w-3.5 h-3.5" />
                    <span>{ind.title}</span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>
        </div>
      </div>

      <div className="rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-6 sm:p-10 shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#34D399]/15 border border-[#2F6B4F]/20 dark:border-[#34D399]/30 text-[#1F563C] dark:text-[#34D399] text-[11px] font-mono font-semibold uppercase tracking-wider">
              {current.badge}
            </span>

            <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#11140F] dark:text-white leading-snug">
              {current.headline}
            </h3>

            <p className="text-[15px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
              {current.description}
            </p>

            <div className="space-y-2 pt-1">
              <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#11140F]/50 dark:text-white/50 block">
                Active Routing Rules
              </span>
              <ul className="space-y-2">
                {current.routeRules.map((rule, idx) => (
                  <li
                    key={idx}
                    className="flex items-center gap-2.5 text-[13px] font-mono text-[#11140F] dark:text-white/90 bg-[#F4F6F2] dark:bg-[#161B13] px-3.5 py-2.5 rounded-xl border border-[#11140F]/8 dark:border-white/8"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0" />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-4 border-t border-[#11140F]/10 dark:border-white/10 grid grid-cols-2 gap-6">
              <div>
                <span className="text-[12px] text-[#11140F]/55 dark:text-white/55 block">
                  {current.benefitLabel}
                </span>
                <span className="text-2xl sm:text-3xl font-bold text-[#11140F] dark:text-white font-mono">
                  {current.benefitValue}
                </span>
              </div>
              <div>
                <span className="text-[12px] text-[#11140F]/55 dark:text-white/55 block">
                  Operational Impact
                </span>
                <span className="text-base sm:text-lg font-semibold text-[#2F6B4F] dark:text-[#34D399]">
                  {current.secondaryBenefit}
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F4F6F2] dark:bg-[#0D100C] p-6 space-y-4">
            <div className="flex items-center justify-between text-[11px] font-mono text-[#11140F]/50 dark:text-white/50">
              <span>PRINTED ASSET</span>
              <span className="text-[#2F6B4F] dark:text-[#34D399] font-semibold">LIVE IN CIRCULATION</span>
            </div>

            <div className="p-6 rounded-2xl bg-white text-[#11140F] text-center space-y-3.5 flex flex-col items-center border border-[#11140F]/10 shadow-xs">
              <div className="p-3 bg-white rounded-xl border border-[#11140F]/10">
                <MemoizedQRCode value={current.mockTarget} size={132} />
              </div>
              <div className="space-y-0.5">
                <span className="text-[12px] font-bold uppercase tracking-wide block">
                  Scan with any phone camera
                </span>
                <p className="text-[11px] text-[#11140F]/55 font-mono">
                  /id/{activeTab}-fleet
                </p>
              </div>
            </div>

            <div className="text-[11.5px] font-mono space-y-1">
              <div className="text-[#11140F]/45 dark:text-white/45 text-[10px]">ACTIVE DESTINATION</div>
              <div className="text-[#2F6B4F] dark:text-[#34D399] truncate font-semibold">
                {current.mockTarget}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
