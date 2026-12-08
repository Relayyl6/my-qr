'use client';

import { useState, useTransition, memo } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Store,
  Contact,
  Mail,
  Link2,
  Wifi,
  LayoutTemplate,
  CheckCircle2,
  ArrowRight,
  Download,
  ShoppingBag,
  Heart,
  Sparkles,
} from 'lucide-react';
import { playAudioClick } from '@/lib/theme';

const MemoizedQRCode = memo(function MemoizedQRCode({
  value,
  size,
}: {
  value: string;
  size: number;
}) {
  return <QRCodeSVG value={value} size={size} level="M" fgColor="#11140F" includeMargin={false} />;
});

export type PlatformToolId = 'storefront' | 'vcard' | 'mailing' | 'shortener' | 'wifi' | 'pages';

interface PlatformTool {
  id: PlatformToolId;
  name: string;
  shortDesc: string;
  badge: string;
  icon: any;
  headline: string;
  description: string;
  capabilities: string[];
  metricLabel: string;
  metricValue: string;
  mockUrl: string;
}

const PLATFORM_TOOLS: PlatformTool[] = [
  {
    id: 'storefront',
    name: 'Storefronts, Catalogs & Menus',
    shortDesc: 'Live front-view editing, collections, cart & wishlist drawer',
    badge: 'COMMERCE & DINING',
    icon: Store,
    headline: 'Interactive mobile catalogs, lookbooks, and menus with live editing.',
    description:
      'Publish branded storefronts and digital menus backed by our live front-view catalog editor. Customers browse collections, filter dietary or featured tags, and add items to a slide-out cart and wishlist drawer—without downloading an app.',
    capabilities: [
      'Live front-view editor for titles, hero media, prices, and currencies',
      'Built-in slide-out customer Cart & Wishlist drawer with quantity controls',
      'Dietary & collection tags (Vegan, Gluten-Free, Featured, Chef Picks)',
      'Instant updates across every printed table tent or retail display',
    ],
    metricLabel: 'Annual Print Savings',
    metricValue: '$1,200+/yr',
    mockUrl: 'https://dynamicqr.co/menu/atelier-bistro',
  },
  {
    id: 'vcard',
    name: 'Executive vCards & Mini Linktree',
    shortDesc: 'One-tap .vcf contact save, WhatsApp & Instagram action tiles',
    badge: 'MOBILE IDENTITY',
    icon: Contact,
    headline: 'One tap saves your executive profile straight to their phonebook.',
    description:
      'Replace disposable paper business cards with a living mobile identity. Every vCard includes native .vcf address book download, WhatsApp and Instagram quick tiles, operability controls, and a mini link hub.',
    capabilities: [
      'Native .vcf phonebook download across iOS and Android',
      'Direct WhatsApp, Instagram, Call, Email, and Website action tiles',
      'Built-in mini Linktree section for portfolios, booking links, and decks',
      'Edit title, avatar, or phone number anytime without reprinting cards',
    ],
    metricLabel: 'Contact Save Rate',
    metricValue: '92.1%',
    mockUrl: 'https://dynamicqr.co/v/alex-chen',
  },
  {
    id: 'mailing',
    name: 'Customer Mailing Lists & Broadcasts',
    shortDesc: 'QR lead capture, double opt-in & native SMTP email blasts',
    badge: 'AUDIENCE & EMAIL',
    icon: Mail,
    headline: 'Convert foot traffic and packaging scans into owned email lists.',
    description:
      'Attach a branded opt-in form to any physical touchpoint. Visitors scan to subscribe with automated double opt-in verification, and you dispatch email broadcasts straight from your workspace via native Nodemailer delivery.',
    capabilities: [
      'Self-hosted double opt-in verification to keep lists clean',
      'Native Gmail / SMTP broadcast composer with zero third-party fees',
      'One-click CSV subscriber export and list segmentation',
      'Direct scan-to-subscriber conversion attribution in your dashboard',
    ],
    metricLabel: 'Avg. Scan Opt-In',
    metricValue: '38.4%',
    mockUrl: 'https://dynamicqr.co/m/vip-club',
  },
  {
    id: 'shortener',
    name: 'Smart Deep Link Shortener',
    shortDesc: 'Branded /s/ short links, UTM builder & OS deep-linking',
    badge: 'ATTRIBUTION & LINKS',
    icon: Link2,
    headline: 'Short links engineered for campaign attribution and native apps.',
    description:
      'Generate crisp branded short links with structured UTM parameters and automatic OS branching. Send iOS traffic to the App Store, Android traffic to Google Play, and desktop visitors to your web app.',
    capabilities: [
      'Automated iOS App Store, Google Play, and desktop branching',
      'Built-in UTM builder (source, medium, campaign)',
      'Sub-10ms 307 redirect engine with zero interstitial splash screens',
      'Live click analytics broken down by device, country, and referrer',
    ],
    metricLabel: 'Median Redirect',
    metricValue: '< 9ms',
    mockUrl: 'https://dynamicqr.co/s/summer-drop',
  },
  {
    id: 'wifi',
    name: 'Instant Guest Wi-Fi Access',
    shortDesc: 'One-scan WPA2/WPA3 camera join & printable tabletop tents',
    badge: 'HOSPITALITY & OFFICES',
    icon: Wifi,
    headline: 'Join encrypted guest Wi-Fi with a single camera scan.',
    description:
      'Eliminate typed password mistakes and front-desk interruptions. Scanning a DynamicQR Wi-Fi card launches the native iOS and Android prompt to join your network immediately—even with hidden SSIDs.',
    capabilities: [
      'Native camera join dialog on Apple iOS and Google Android',
      'Supports WPA2/WPA3 Personal, WEP, and Open networks',
      'Hidden SSID support for private studios and VIP lounges',
      'Exportable print-ready tabletop tent cards',
    ],
    metricLabel: 'Guest Onboarding',
    metricValue: '1 Scan',
    mockUrl: 'WIFI:S:Atelier-Guest-5G;T:WPA;P:secure-guest-2026;;',
  },
  {
    id: 'pages',
    name: 'AI Prompt-to-Page Builder',
    shortDesc: 'Generate hosted mobile landing pages from a prompt + 1-click revert',
    badge: 'HOSTED MICRO-PAGES',
    icon: LayoutTemplate,
    headline: 'Describe a mobile landing page and publish it behind any QR code.',
    description:
      'Need more than a raw URL redirect? Describe your campaign in plain language to generate a structured mobile page with hero, links, social icons, and CTA blocks—or revert back to a direct 307 redirect in one click.',
    capabilities: [
      'Prompt-to-page AI synthesis with structured hero, link, and social blocks',
      'Safe URL normalization preventing broken or unsafe redirects',
      'Live visual page editor for instant copy and CTA updates',
      'One-click revert back to a direct destination URL anytime',
    ],
    metricLabel: 'Time to Publish',
    metricValue: '~15 sec',
    mockUrl: 'https://dynamicqr.co/page/launch-event',
  },
];

interface PlatformToolsSectionProps {
  onOpenWorkspace: () => void;
}

export default function PlatformToolsSection({ onOpenWorkspace }: PlatformToolsSectionProps) {
  const [activeId, setActiveId] = useState<PlatformToolId>('storefront');
  const [, startTransition] = useTransition();

  const current = PLATFORM_TOOLS.find((t) => t.id === activeId) || PLATFORM_TOOLS[0];

  const handleSelect = (id: PlatformToolId) => {
    playAudioClick();
    startTransition(() => setActiveId(id));
  };

  return (
    <section
      id="tools"
      className="py-20 lg:py-28 px-4 sm:px-6 md:px-8 max-w-[1280px] mx-auto border-t border-[#11140F]/10 dark:border-white/10"
    >
      {/* Editorial Section Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-end mb-12">
        <div className="lg:col-span-7 space-y-3">
          <div className="inline-flex items-center gap-2 text-[12px] font-mono font-semibold uppercase tracking-wider text-[#2F6B4F] dark:text-[#34D399]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Complete Platform Suite</span>
          </div>
          <h2
            className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-[-0.03em] leading-[1.08] text-[#11140F] dark:text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Every physical-to-digital workflow, built natively.
          </h2>
        </div>

        <div className="lg:col-span-5">
          <p className="text-[15.5px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
            Inspect every real tool inside your workspace—from interactive storefronts with cart drawers to executive vCards, email broadcasts, short links, guest Wi-Fi, and AI landing pages.
          </p>
        </div>
      </div>

      {/* Full-Width 12-Column Directory + Interactive Preview Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 5 Cols: Clean Vertical Tool Directory */}
        <div className="lg:col-span-5 flex flex-col gap-2">
          {PLATFORM_TOOLS.map((tool) => {
            const Icon = tool.icon;
            const active = tool.id === activeId;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => handleSelect(tool.id)}
                className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-start gap-3.5 ${
                  active
                    ? 'bg-white dark:bg-[#161B13] border-[#2F6B4F]/45 dark:border-[#34D399]/50 shadow-sm'
                    : 'bg-transparent border-[#11140F]/8 dark:border-white/8 hover:bg-white/70 dark:hover:bg-white/[0.03]'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                    active
                      ? 'bg-[#34D399] text-[#080907]'
                      : 'bg-[#11140F]/6 dark:bg-white/8 text-[#11140F]/70 dark:text-white/70'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[14px] font-bold truncate ${
                        active
                          ? 'text-[#11140F] dark:text-white'
                          : 'text-[#11140F]/80 dark:text-white/80'
                      }`}
                    >
                      {tool.name}
                    </span>
                    {active && (
                      <span className="w-2 h-2 rounded-full bg-[#2F6B4F] dark:bg-[#34D399] shrink-0" />
                    )}
                  </div>
                  <p className="text-[12.5px] text-[#11140F]/55 dark:text-white/55 mt-0.5 leading-snug">
                    {tool.shortDesc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right 7 Cols: Generous Full-Width Live Tool Detail & Interactive Preview */}
        <div className="lg:col-span-7 rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-6 sm:p-8 lg:p-10 flex flex-col justify-between shadow-sm space-y-6">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#34D399]/15 border border-[#2F6B4F]/20 dark:border-[#34D399]/30 text-[#1F563C] dark:text-[#34D399] text-[11px] font-mono font-semibold uppercase tracking-wider">
                {current.badge}
              </span>
              <span className="text-[12px] font-mono text-[#11140F]/50 dark:text-white/50">
                {current.metricLabel}:{' '}
                <strong className="text-[#11140F] dark:text-white">{current.metricValue}</strong>
              </span>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-2xl sm:text-[1.75rem] font-bold tracking-tight text-[#11140F] dark:text-white leading-snug">
                {current.headline}
              </h3>
              <p className="text-[14.5px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
                {current.description}
              </p>
            </div>

            {/* Live Tool Preview Panel + Scannable QR Side-by-Side */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 pt-1">
              <div className="sm:col-span-8 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F4F6F2] dark:bg-[#0B0D0A] p-4 flex flex-col justify-between">
                {activeId === 'storefront' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-[13.5px] font-bold text-[#11140F] dark:text-white">L&apos;Atelier Storefront</div>
                        <div className="text-[11px] text-[#11140F]/55 dark:text-white/55">Front-View Editor · Live Sync</div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="p-1.5 rounded-lg bg-white dark:bg-white/10 border border-[#11140F]/10 dark:border-white/10 text-[#11140F] dark:text-white">
                          <Heart className="w-3.5 h-3.5" />
                        </span>
                        <span className="px-2 py-1 rounded-lg bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#080907] text-[11px] font-semibold inline-flex items-center gap-1">
                          <ShoppingBag className="w-3 h-3" />
                          <span>2</span>
                        </span>
                      </div>
                    </div>
                    <div className="space-y-2 text-[12px]">
                      <div className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-[#161B13] border border-[#11140F]/8 dark:border-white/10">
                        <span className="font-semibold text-[#11140F] dark:text-white">Prime Truffle Ribeye</span>
                        <span className="font-mono font-bold text-[#2F6B4F] dark:text-[#34D399]">$48</span>
                      </div>
                      <div className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-[#161B13] border border-[#11140F]/8 dark:border-white/10">
                        <span className="font-semibold text-[#11140F] dark:text-white">Wild Mushroom Risotto (GF)</span>
                        <span className="font-mono font-bold text-[#2F6B4F] dark:text-[#34D399]">$32</span>
                      </div>
                    </div>
                  </div>
                )}

                {activeId === 'vcard' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#34D399] text-[#080907] font-bold text-sm flex items-center justify-center">
                        AC
                      </div>
                      <div>
                        <div className="text-[13.5px] font-bold text-[#11140F] dark:text-white">Alex Chen</div>
                        <div className="text-[11px] text-[#2F6B4F] dark:text-[#34D399] font-medium">VP of Architecture · Vanguard</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5 font-mono text-[10.5px]">
                      {['Call', 'WhatsApp', 'Instagram', 'Web'].map((t) => (
                        <div key={t} className="py-1.5 rounded-lg bg-white dark:bg-[#161B13] border border-[#11140F]/8 dark:border-white/10 text-center text-[#11140F] dark:text-white">
                          {t}
                        </div>
                      ))}
                    </div>
                    <div className="w-full py-2 rounded-xl bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] text-[12px] font-semibold flex items-center justify-center gap-1.5">
                      <Download className="w-3.5 h-3.5" />
                      <span>Save Contact (.vcf)</span>
                    </div>
                  </div>
                )}

                {activeId === 'mailing' && (
                  <div className="space-y-3">
                    <div>
                      <div className="text-[13.5px] font-bold text-[#11140F] dark:text-white">The Artisan VIP Club</div>
                      <div className="text-[11px] text-[#11140F]/55 dark:text-white/55">Double Opt-In · Native Broadcasts</div>
                    </div>
                    <div className="px-3 py-2 rounded-xl bg-white dark:bg-[#161B13] border border-[#11140F]/10 dark:border-white/10 text-[12px] font-mono text-[#11140F]/55 dark:text-white/55">
                      customer@company.com
                    </div>
                    <div className="w-full py-2 rounded-xl bg-[#34D399] text-[#080907] text-[12px] font-semibold text-center">
                      Join Mailing List
                    </div>
                  </div>
                )}

                {activeId === 'shortener' && (
                  <div className="space-y-2.5 font-mono text-[11.5px]">
                    <div className="px-3 py-2 rounded-xl bg-white dark:bg-[#161B13] border border-[#11140F]/10 dark:border-white/10 flex items-center justify-between">
                      <span className="font-bold text-[#11140F] dark:text-white">dynamicqr.co/s/app</span>
                      <span className="text-[#2F6B4F] dark:text-[#34D399] text-[10px]">UTM READY</span>
                    </div>
                    <div className="space-y-1.5 pl-2.5 border-l-2 border-[#34D399]">
                      <div className="flex justify-between text-[#11140F]/80 dark:text-white/80">
                        <span>iOS</span>
                        <span className="text-[#2F6B4F] dark:text-[#34D399]">→ App Store</span>
                      </div>
                      <div className="flex justify-between text-[#11140F]/80 dark:text-white/80">
                        <span>Android</span>
                        <span className="text-[#2F6B4F] dark:text-[#34D399]">→ Google Play</span>
                      </div>
                      <div className="flex justify-between text-[#11140F]/80 dark:text-white/80">
                        <span>Desktop</span>
                        <span>→ Web Landing</span>
                      </div>
                    </div>
                  </div>
                )}

                {activeId === 'wifi' && (
                  <div className="space-y-3 text-center">
                    <div className="text-[13px] font-bold text-[#11140F] dark:text-white">Atelier-Guest-5G</div>
                    <div className="p-3 rounded-xl bg-white dark:bg-[#161B13] border border-[#11140F]/10 dark:border-white/10 space-y-2">
                      <p className="text-[11.5px] font-medium text-[#11140F] dark:text-white">
                        Join &ldquo;Atelier-Guest-5G&rdquo; Network?
                      </p>
                      <div className="grid grid-cols-2 gap-2 text-[11px] font-semibold">
                        <div className="py-1.5 rounded-lg bg-[#EEF0EA] dark:bg-white/10 text-[#11140F]/70 dark:text-white/70">
                          Cancel
                        </div>
                        <div className="py-1.5 rounded-lg bg-[#34D399] text-[#080907]">Join</div>
                      </div>
                    </div>
                  </div>
                )}

                {activeId === 'pages' && (
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-mono text-[#2F6B4F] dark:text-[#34D399] font-semibold">
                      PROMPT-TO-PAGE GENERATED
                    </div>
                    <div className="p-3 rounded-xl bg-white dark:bg-[#161B13] border border-[#11140F]/10 dark:border-white/10 space-y-2">
                      <div className="text-[13px] font-bold text-[#11140F] dark:text-white">Spring Launch Micro-Site</div>
                      <div className="flex gap-1.5 text-[10.5px] font-mono">
                        <span className="px-2 py-0.5 rounded bg-[#34D399]/20 text-[#1F563C] dark:text-[#34D399]">Hero</span>
                        <span className="px-2 py-0.5 rounded bg-[#EEF0EA] dark:bg-white/10 text-[#11140F]/70 dark:text-white/70">Links</span>
                        <span className="px-2 py-0.5 rounded bg-[#EEF0EA] dark:bg-white/10 text-[#11140F]/70 dark:text-white/70">CTA</span>
                      </div>
                      <div className="text-[11px] text-[#11140F]/55 dark:text-white/55">
                        1-click revert back to direct 307 redirect anytime.
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Scannable QR Preview Box */}
              <div className="sm:col-span-4 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#FAFBFA] dark:bg-[#161B13] p-4 flex flex-col items-center justify-center text-center space-y-2.5">
                <div className="p-2 rounded-xl bg-white border border-[#11140F]/10 shadow-2xs">
                  <MemoizedQRCode value={current.mockUrl} size={86} />
                </div>
                <span className="text-[10.5px] font-mono text-[#11140F]/60 dark:text-white/60">
                  Scan live demo
                </span>
              </div>
            </div>

            {/* Real Capabilities List */}
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {current.capabilities.map((cap, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-[13px] text-[#11140F]/80 dark:text-white/80 leading-snug"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0 mt-0.5" />
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-4 border-t border-[#11140F]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-4">
            <span className="text-[12px] font-mono text-[#11140F]/50 dark:text-white/50 truncate max-w-[260px]">
              {current.mockUrl}
            </span>
            <button
              type="button"
              onClick={() => {
                playAudioClick();
                onOpenWorkspace();
              }}
              className="inline-flex items-center gap-2 rounded-full bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#080907] hover:bg-[#23281F] dark:hover:bg-[#29C58D] px-5 py-2.5 text-[13px] font-semibold transition-colors cursor-pointer"
            >
              <span>Open in Workspace</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
