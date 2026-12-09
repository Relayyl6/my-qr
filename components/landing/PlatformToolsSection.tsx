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
  ArrowRight,
  ShoppingBag,
  Heart,
  Sparkles,
  Plus,
  Send,
  Copy,
  Edit3,
  Globe,
  Download,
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
  workspacePath: string;
  icon: any;
  headline: string;
  description: string;
  mockUrl: string;
}

const PLATFORM_TOOLS: PlatformTool[] = [
  {
    id: 'storefront',
    name: 'Storefronts, Catalogs & Menus',
    shortDesc: 'Live front-view editor, collections, cart & wishlist drawer',
    workspacePath: 'Workspace / Business Profiles & Menus',
    icon: Store,
    headline: 'Interactive storefronts and digital menus with live editing.',
    description:
      'Manage collections, prices, currencies, and featured items from your workspace while customers browse with a slide-out cart and wishlist drawer.',
    mockUrl: 'https://dynamicqr.co/menu/adorned-by-twayo',
  },
  {
    id: 'vcard',
    name: 'Executive vCards & Mini Linktree',
    shortDesc: 'One-tap .vcf save, WhatsApp, Instagram & operability settings',
    workspacePath: 'Workspace / Digital vCards',
    icon: Contact,
    headline: 'One-tap phonebook contact cards with built-in mini link hubs.',
    description:
      'Configure executive profiles with WhatsApp and Instagram tiles, custom avatar, operability toggles, and instant .vcf downloads.',
    mockUrl: 'https://dynamicqr.co/v/oseghale-leonard',
  },
  {
    id: 'mailing',
    name: 'Customer Mailing Lists & Broadcasts',
    shortDesc: 'QR lead capture, double opt-in & native SMTP campaigns',
    workspacePath: 'Workspace / Mailing Lists & Print',
    icon: Mail,
    headline: 'Capture physical foot traffic and send broadcasts natively.',
    description:
      'Manage subscriber lists captured via QR table tents with automated double opt-in, CSV export, and built-in Nodemailer email campaigns.',
    mockUrl: 'https://dynamicqr.co/m/vip-club',
  },
  {
    id: 'shortener',
    name: 'Smart Deep Link Shortener',
    shortDesc: 'Branded /s/ short links, UTM builder & OS routing',
    workspacePath: 'Workspace / Smart Link Shortener',
    icon: Link2,
    headline: 'Branded short links with device-aware app store routing.',
    description:
      'Create custom slugs with UTM attribution and automatic iOS App Store, Android Google Play, and desktop branching in under 9ms.',
    mockUrl: 'https://dynamicqr.co/s/ester',
  },
  {
    id: 'wifi',
    name: 'Instant Guest Wi-Fi Access',
    shortDesc: 'One-scan WPA2/WPA3 camera join & tabletop tent cards',
    workspacePath: 'Workspace / Guest Wi-Fi',
    icon: Wifi,
    headline: 'Connect guests to encrypted Wi-Fi with one camera scan.',
    description:
      'Configure WPA2/WPA3 or hidden SSIDs and print crisp table cards that trigger native iOS and Android network join dialogs.',
    mockUrl: 'WIFI:S:Atelier-Guest-5G;T:WPA;P:secure-guest-2026;;',
  },
  {
    id: 'pages',
    name: 'AI Prompt-to-Page Builder',
    shortDesc: 'Prompt-generated mobile landing pages + 1-click revert',
    workspacePath: 'Workspace / Landing Page Studio',
    icon: LayoutTemplate,
    headline: 'Generate hosted mobile landing pages behind any QR code.',
    description:
      'Describe your campaign to generate structured hero, link, and social blocks—and revert back to a direct 307 redirect anytime in one click.',
    mockUrl: 'https://dynamicqr.co/page/gdgoc-uniben',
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
      className="py-16 lg:py-24 px-4 sm:px-6 md:px-10 max-w-[1380px] mx-auto border-t border-[#11140F]/10 dark:border-white/10 font-sans"
    >
      {/* Editorial Section Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end mb-10">
        <div className="lg:col-span-7 space-y-2.5">
          <div className="inline-flex items-center gap-2 text-[11.5px] font-mono font-semibold uppercase tracking-wider text-[#2F6B4F] dark:text-[#34D399]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Complete Platform Suite</span>
          </div>
          <h2
            className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.08] text-[#11140F] dark:text-white"
            style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
          >
            Every physical-to-digital workflow, built natively.
          </h2>
        </div>

        <div className="lg:col-span-5">
          <p className="text-[15px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
            Click any tool below to inspect a filled workspace snapshot—showing exactly how links, catalogs, vCards, lists, and pages operate live.
          </p>
        </div>
      </div>

      {/* Balanced 12-Col Directory + Filled Workspace Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 4 Cols: Vertical Tool Selector */}
        <div className="lg:col-span-4 flex flex-col gap-2">
          {PLATFORM_TOOLS.map((tool) => {
            const Icon = tool.icon;
            const active = tool.id === activeId;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => handleSelect(tool.id)}
                className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 ${
                  active
                    ? 'bg-white dark:bg-[#161B13] border-[#2F6B4F]/45 dark:border-[#34D399]/50 shadow-xs'
                    : 'bg-transparent border-[#11140F]/10 dark:border-white/10 hover:bg-white/70 dark:hover:bg-white/[0.03]'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                    active
                      ? 'bg-[#34D399] text-[#080907]'
                      : 'bg-[#11140F]/5 dark:bg-white/10 text-[#11140F]/70 dark:text-white/70'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div
                    className={`text-[13.5px] font-bold truncate ${
                      active ? 'text-[#11140F] dark:text-white' : 'text-[#11140F]/80 dark:text-white/80'
                    }`}
                  >
                    {tool.name}
                  </div>
                  <p className="text-[11.5px] text-[#11140F]/55 dark:text-white/55 mt-0.5 leading-snug line-clamp-2">
                    {tool.shortDesc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right 8 Cols: Filled Real Workspace Snapshot Frame */}
        <div className="lg:col-span-8 rounded-3xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#11140F] shadow-sm overflow-hidden flex flex-col justify-between">
          {/* Authentic Workspace Window Top Chrome */}
          <div className="px-5 py-3.5 border-b border-[#11140F]/10 dark:border-white/10 bg-[#F4F6F2] dark:bg-[#0D100C] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 mr-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#11140F]/20 dark:bg-white/20" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#11140F]/20 dark:bg-white/20" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#11140F]/20 dark:bg-white/20" />
              </div>
              <span className="text-[11.5px] font-mono text-[#11140F]/65 dark:text-white/65 font-medium">
                {current.workspacePath}
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#34D399]/15 text-[#1F563C] dark:text-[#34D399] text-[10.5px] font-mono font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-[#34D399]" />
              Populated Workspace View
            </span>
          </div>

          {/* Filled Tool-Specific Workspace UI Snapshot */}
          <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between space-y-5 bg-[#FAFBFA] dark:bg-[#0B0D0A]">
            {activeId === 'storefront' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[#11140F] dark:text-white">
                      Adorned by Twayo — Live Storefront
                    </h3>
                    <p className="text-[12px] text-[#11140F]/55 dark:text-white/55">
                      2 active catalogs · 14 published items · Front-view editing enabled
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#161B13] border border-[#11140F]/10 dark:border-white/10 text-[11px] font-semibold inline-flex items-center gap-1.5">
                      <Edit3 className="w-3 h-3 text-[#2F6B4F] dark:text-[#34D399]" />
                      Edit Front View
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#34D399] text-[#080907] text-[11px] font-bold inline-flex items-center gap-1">
                      <ShoppingBag className="w-3 h-3" />
                      Cart (2)
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { name: 'Handcrafted Gold Cuff', tag: 'Featured', price: '₦45,000', scans: '18 views' },
                    { name: 'Emerald Drop Earrings', tag: 'New Drop', price: '₦28,500', scans: '14 views' },
                    { name: 'Signature Pearl Choker', tag: 'Best Seller', price: '₦62,000', scans: '21 views' },
                  ].map((item) => (
                    <div
                      key={item.name}
                      className="p-3.5 rounded-2xl bg-white dark:bg-[#11140F] border border-[#11140F]/10 dark:border-white/10 space-y-2 shadow-2xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#34D399]/15 text-[#1F563C] dark:text-[#34D399] font-semibold">
                          {item.tag}
                        </span>
                        <Heart className="w-3.5 h-3.5 text-[#11140F]/35 dark:text-white/35" />
                      </div>
                      <div className="text-[13px] font-bold text-[#11140F] dark:text-white leading-snug">
                        {item.name}
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-[#11140F]/10 dark:border-white/10">
                        <span className="font-mono font-bold text-[12.5px] text-[#2F6B4F] dark:text-[#34D399]">
                          {item.price}
                        </span>
                        <span className="text-[10.5px] font-mono text-[#11140F]/45 dark:text-white/45">
                          {item.scans}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeId === 'vcard' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#2F6B4F] to-[#34D399] text-white font-bold flex items-center justify-center">
                      OL
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#11140F] dark:text-white">Oseghale Leonard</h3>
                      <p className="text-[12px] text-[#2F6B4F] dark:text-[#34D399] font-medium">
                        Founder &amp; Lead Architect · DynamicQR
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1.5 rounded-full bg-[#11140F] dark:bg-white text-white dark:text-[#080907] text-[11px] font-semibold inline-flex items-center gap-1.5">
                    <Download className="w-3 h-3" />
                    Save .vcf Contact
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11.5px] font-semibold">
                  {['WhatsApp Direct', 'Instagram Profile', 'Direct Call', 'Portfolio Web'].map((tile) => (
                    <div
                      key={tile}
                      className="p-3 rounded-xl bg-white dark:bg-[#11140F] border border-[#11140F]/10 dark:border-white/10 text-center text-[#11140F] dark:text-white"
                    >
                      {tile}
                    </div>
                  ))}
                </div>

                <div className="p-3.5 rounded-2xl bg-white dark:bg-[#11140F] border border-[#11140F]/10 dark:border-white/10 space-y-2">
                  <div className="text-[10.5px] font-mono uppercase text-[#11140F]/45 dark:text-white/45">
                    Mini Linktree Blocks (3 Active)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[12px]">
                    <div className="px-3 py-2 rounded-lg bg-[#F4F6F2] dark:bg-[#161B13] font-medium truncate">
                      Book a Discovery Call ↗
                    </div>
                    <div className="px-3 py-2 rounded-lg bg-[#F4F6F2] dark:bg-[#161B13] font-medium truncate">
                      Product Architecture Deck ↗
                    </div>
                    <div className="px-3 py-2 rounded-lg bg-[#F4F6F2] dark:bg-[#161B13] font-medium truncate">
                      GitHub &amp; Case Studies ↗
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeId === 'mailing' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[#11140F] dark:text-white">
                      Yemuel Inc VIP Customers
                    </h3>
                    <p className="text-[12px] text-[#11140F]/55 dark:text-white/55">
                      3 verified double opt-in subscribers · Native Gmail SMTP ready
                    </p>
                  </div>
                  <span className="px-3 py-1.5 rounded-full bg-[#34D399] text-[#080907] text-[11px] font-bold inline-flex items-center gap-1.5">
                    <Send className="w-3 h-3" />
                    Send Broadcast
                  </span>
                </div>

                <div className="rounded-2xl bg-white dark:bg-[#11140F] border border-[#11140F]/10 dark:border-white/10 divide-y divide-[#11140F]/10 dark:divide-white/10 text-[12px]">
                  {[
                    { name: 'Leonard Oseghale', email: 'oseghaleleonard39@gmail.com', status: 'Verified', src: 'QR Table Card' },
                    { name: 'Amara K.', email: 'amara@atelier.co', status: 'Verified', src: 'Packaging Scan' },
                    { name: 'David T.', email: 'david@northstar.io', status: 'Verified', src: 'Event Booth QR' },
                  ].map((c) => (
                    <div key={c.email} className="px-4 py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#11140F] dark:text-white truncate">{c.name}</div>
                        <div className="text-[11px] font-mono text-[#11140F]/50 dark:text-white/50 truncate">{c.email}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="hidden sm:inline text-[10.5px] font-mono text-[#11140F]/50 dark:text-white/50">{c.src}</span>
                        <span className="px-2 py-0.5 rounded-full bg-[#34D399]/15 text-[#1F563C] dark:text-[#34D399] text-[10px] font-semibold">
                          {c.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeId === 'shortener' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[#11140F] dark:text-white">
                      Active Branded Short Links
                    </h3>
                    <p className="text-[12px] text-[#11140F]/55 dark:text-white/55">
                      OS-aware deep linking + automatic UTM attribution
                    </p>
                  </div>
                  <span className="px-3 py-1.5 rounded-full bg-[#11140F] dark:bg-white text-white dark:text-[#080907] text-[11px] font-semibold inline-flex items-center gap-1">
                    <Plus className="w-3 h-3" />
                    New Short Link
                  </span>
                </div>

                <div className="space-y-2.5">
                  {[
                    { slug: '/s/ester', dest: 'iOS → App Store · Android → Play Store', clicks: '48 clicks', latency: '6.9ms' },
                    { slug: '/s/summer-drop', dest: 'utm_source=flyer&utm_medium=qr', clicks: '124 clicks', latency: '7.4ms' },
                  ].map((s) => (
                    <div
                      key={s.slug}
                      className="p-3.5 rounded-2xl bg-white dark:bg-[#11140F] border border-[#11140F]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 font-mono text-[13px] font-bold text-[#2F6B4F] dark:text-[#34D399]">
                          <span>dynamicqr.co{s.slug}</span>
                          <Copy className="w-3 h-3 opacity-60" />
                        </div>
                        <div className="text-[11.5px] font-mono text-[#11140F]/55 dark:text-white/55">{s.dest}</div>
                      </div>
                      <div className="flex items-center gap-3 font-mono text-[11.5px]">
                        <span className="font-semibold text-[#11140F] dark:text-white">{s.clicks}</span>
                        <span className="px-2 py-0.5 rounded bg-[#34D399]/15 text-[#1F563C] dark:text-[#34D399] font-semibold">
                          {s.latency}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeId === 'wifi' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[#11140F] dark:text-white">
                      Guest Wi-Fi Access Points
                    </h3>
                    <p className="text-[12px] text-[#11140F]/55 dark:text-white/55">
                      Native iOS &amp; Android camera auto-connect cards
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#34D399]/15 text-[#1F563C] dark:text-[#34D399] text-[10.5px] font-mono font-semibold">
                    WPA3-Personal
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-4 rounded-2xl bg-white dark:bg-[#11140F] border border-[#11140F]/10 dark:border-white/10 space-y-2">
                    <div className="text-[11px] font-mono text-[#11140F]/45 dark:text-white/45">NETWORK SSID</div>
                    <div className="text-[14px] font-bold text-[#11140F] dark:text-white">Atelier-Guest-5G</div>
                    <div className="text-[11.5px] font-mono text-[#2F6B4F] dark:text-[#34D399]">Hidden SSID: Off · 1-Scan Join</div>
                  </div>
                  <div className="p-4 rounded-2xl bg-white dark:bg-[#11140F] border border-[#11140F]/10 dark:border-white/10 space-y-2">
                    <div className="text-[11px] font-mono text-[#11140F]/45 dark:text-white/45">PRINT READY</div>
                    <div className="text-[14px] font-bold text-[#11140F] dark:text-white">Tabletop Tent PDF</div>
                    <div className="text-[11.5px] font-mono text-[#11140F]/60 dark:text-white/60">300 DPI · Zero password typing</div>
                  </div>
                </div>
              </div>
            )}

            {activeId === 'pages' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[#11140F] dark:text-white">
                      /id/gdgoc-uniben — Hosted Micro-Page
                    </h3>
                    <p className="text-[12px] text-[#11140F]/55 dark:text-white/55">
                      Generated from prompt · 33 scans recorded · 1-click revert ready
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white dark:bg-[#161B13] border border-[#11140F]/10 dark:border-white/10 text-[11px] font-mono inline-flex items-center gap-1.5">
                    <Globe className="w-3 h-3 text-[#2F6B4F] dark:text-[#34D399]" />
                    Published Live
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[12px]">
                  <div className="p-3.5 rounded-2xl bg-white dark:bg-[#11140F] border border-[#11140F]/10 dark:border-white/10 space-y-1">
                    <span className="text-[10px] font-mono text-[#2F6B4F] dark:text-[#34D399] font-semibold">BLOCK 01 · HERO</span>
                    <div className="font-bold text-[#11140F] dark:text-white">GDGoC UNIBEN Summit</div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white dark:bg-[#11140F] border border-[#11140F]/10 dark:border-white/10 space-y-1">
                    <span className="text-[10px] font-mono text-[#2F6B4F] dark:text-[#34D399] font-semibold">BLOCK 02 · LINKS</span>
                    <div className="font-bold text-[#11140F] dark:text-white">RSVP, Slides &amp; Discord</div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white dark:bg-[#11140F] border border-[#11140F]/10 dark:border-white/10 space-y-1">
                    <span className="text-[10px] font-mono text-[#2F6B4F] dark:text-[#34D399] font-semibold">BLOCK 03 · CTA</span>
                    <div className="font-bold text-[#11140F] dark:text-white">Primary Event Portal</div>
                  </div>
                </div>
              </div>
            )}

            {/* Unified Bottom Bar with Live Scannable QR + Workspace CTA */}
            <div className="pt-4 border-t border-[#11140F]/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="p-1.5 rounded-xl bg-white border border-[#11140F]/10 shrink-0 shadow-2xs">
                  <MemoizedQRCode value={current.mockUrl} size={52} />
                </div>
                <div className="min-w-0">
                  <div className="text-[12px] font-bold text-[#11140F] dark:text-white truncate">
                    {current.headline}
                  </div>
                  <div className="text-[11px] font-mono text-[#11140F]/55 dark:text-white/55 truncate">
                    {current.mockUrl}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  playAudioClick();
                  onOpenWorkspace();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#34D399] hover:bg-[#29C58D] text-[#080907] px-5 py-2.5 text-[13px] font-semibold transition-colors cursor-pointer shrink-0"
              >
                <span>Open in Workspace</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
