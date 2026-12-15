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
  Sparkles,
  Lock,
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
  addressBar: string;
  badgeLabel: string;
  icon: any;
  headline: string;
  mockUrl: string;
  screenshot: string;
  screenshotAlt: string;
  imageClass: string;
  stageBgClass: string;
}

const PLATFORM_TOOLS: PlatformTool[] = [
  {
    id: 'storefront',
    name: 'Storefronts, Catalogs & Menus',
    shortDesc: 'Live front-view editor, collections, cart & wishlist drawer',
    addressBar: 'dynamicqr.co/m/adorned-by-twayo',
    badgeLabel: 'Live Storefront',
    icon: Store,
    headline: 'Interactive storefronts and digital menus with live editing.',
    mockUrl: 'https://dynamicqr.co/m/adorned-by-twayo',
    screenshot: '/images/tool-storefront.jpg',
    screenshotAlt: 'Adorned by Twayo live digital storefront powered by DynamicQR',
    imageClass: 'object-cover object-top',
    stageBgClass: 'bg-[#F8F7F4]',
  },
  {
    id: 'vcard',
    name: 'Executive vCards & Mini Linktree',
    shortDesc: 'One-tap .vcf save, WhatsApp, Instagram & operability settings',
    addressBar: 'dynamicqr.co/c/oseghale-leonard',
    badgeLabel: 'Live vCard',
    icon: Contact,
    headline: 'One-tap phonebook contact cards with built-in mini link hubs.',
    mockUrl: 'https://dynamicqr.co/c/oseghale-leonard',
    screenshot: '/images/tool-vcard.jpg',
    screenshotAlt: 'Oseghale Leonard executive digital vCard powered by DynamicQR',
    imageClass: 'object-cover object-top',
    stageBgClass: 'bg-[#080A08]',
  },
  {
    id: 'mailing',
    name: 'Customer Mailing Lists & Broadcasts',
    shortDesc: 'QR lead capture, double opt-in & native SMTP campaigns',
    addressBar: 'dynamicqr.co/join/atelier-vip',
    badgeLabel: 'Live Opt-In Page',
    icon: Mail,
    headline: 'Capture physical foot traffic and send broadcasts natively.',
    mockUrl: 'https://dynamicqr.co/join/atelier-vip',
    screenshot: '/images/tool-mailing.png',
    screenshotAlt: 'Atelier VIP Club QR subscriber signup page powered by DynamicQR',
    imageClass: 'object-cover object-center',
    stageBgClass: 'bg-[#080907]',
  },
  {
    id: 'shortener',
    name: 'Smart Deep Link Shortener',
    shortDesc: 'Branded /s/ short links, UTM builder & OS routing',
    addressBar: 'Workspace / Smart Link Shortener',
    badgeLabel: 'Workspace View',
    icon: Link2,
    headline: 'Branded short links with device-aware app store routing.',
    mockUrl: 'https://dynamicqr.co/s/ester',
    screenshot: '/images/tool-shortener.png',
    screenshotAlt: 'DynamicQR Smart Link Shortener workspace table with UTM and OS routing',
    imageClass: 'object-cover object-center',
    stageBgClass: 'bg-[#0B0D0A]',
  },
  {
    id: 'wifi',
    name: 'Instant Guest Wi-Fi Access',
    shortDesc: 'One-scan WPA2/WPA3 camera join & tabletop tent cards',
    addressBar: 'dynamicqr.co/w/apex-espresso-5g',
    badgeLabel: 'Live Wi-Fi Card',
    icon: Wifi,
    headline: 'Connect guests to encrypted Wi-Fi with one camera scan.',
    mockUrl: 'WIFI:S:ApexEspresso_5G;T:WPA;P:WelcomeGuest2026;;',
    screenshot: '/images/tool-wifi.png',
    screenshotAlt: 'ApexEspresso_5G instant guest Wi-Fi QR access card powered by DynamicQR',
    imageClass: 'object-contain object-center',
    stageBgClass: 'bg-[#EFF1EC]',
  },
  {
    id: 'pages',
    name: 'AI Prompt-to-Page Builder',
    shortDesc: 'Visual canvas editor, layers & prompt-driven layout edits',
    addressBar: 'dynamicqr.co/builder/yemuel-studio',
    badgeLabel: 'Visual AI Builder',
    icon: LayoutTemplate,
    headline: 'Prompt and visually refine hosted landing pages behind any QR code.',
    mockUrl: 'https://dynamicqr.co/page/yemuel-studio',
    screenshot: '/images/tool-visual-builder.jpg',
    screenshotAlt: 'DynamicQR Visual Builder with layers sidebar, live desktop canvas, section inspector, and AI prompt bar',
    imageClass: 'object-cover object-top',
    stageBgClass: 'bg-[#090B0E]',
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
            Switch between tools below to inspect real live captures of storefronts, executive vCards, VIP mailing lists, smart short links, guest Wi-Fi cards, and AI pages.
          </p>
        </div>
      </div>

      {/* Balanced 12-Col Directory + Real Live Screenshot Frame */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 4 Cols: Vertical Tool Selector (sticky within PlatformToolsSection only) */}
        <div className="lg:col-span-4 lg:sticky lg:top-24 lg:self-start flex flex-col gap-2">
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

        {/* Right 8 Cols: Framed Real Live Product Screenshot */}
        <div className="lg:col-span-8 rounded-3xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#11140F] shadow-sm overflow-hidden flex flex-col justify-between">
          {/* Authentic Browser / Workspace Window Chrome */}
          <div className="px-4 sm:px-5 py-3 border-b border-[#11140F]/10 dark:border-white/10 bg-[#F4F6F2] dark:bg-[#0D100C] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="w-2.5 h-2.5 rounded-full bg-[#11140F]/20 dark:bg-white/20" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#11140F]/20 dark:bg-white/20" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#11140F]/20 dark:bg-white/20" />
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white dark:bg-white/[0.05] border border-[#11140F]/10 dark:border-white/10 text-[11px] font-mono text-[#11140F]/70 dark:text-white/75 truncate">
                <Lock className="w-2.5 h-2.5 text-[#2F6B4F] dark:text-[#34D399] shrink-0" />
                <span className="truncate">{current.addressBar}</span>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#34D399]/15 text-[#1F563C] dark:text-[#34D399] text-[10.5px] font-mono font-semibold shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#34D399]" />
              {current.badgeLabel}
            </span>
          </div>

          {/* Crisp Real Screenshot Stage */}
          <div
            className={`relative w-full aspect-[16/10] overflow-hidden ${current.stageBgClass} flex-1`}
          >
            <img
              key={current.id}
              src={current.screenshot}
              alt={current.screenshotAlt}
              className={`w-full h-full block ${current.imageClass}`}
            />
          </div>

          {/* Unified Bottom Bar with Live Scannable QR + Workspace CTA */}
          <div className="px-5 py-4 border-t border-[#11140F]/10 dark:border-white/10 bg-[#FAFBFA] dark:bg-[#0D100C] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="p-1.5 rounded-xl bg-white border border-[#11140F]/10 shrink-0 shadow-2xs">
                <MemoizedQRCode value={current.mockUrl} size={48} />
              </div>
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold text-[#11140F] dark:text-white truncate">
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
    </section>
  );
}
