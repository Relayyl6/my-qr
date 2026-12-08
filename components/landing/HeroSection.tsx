'use client';

import { useState } from 'react';
import {
  ArrowRight,
  QrCode,
  GitBranch,
  Store,
  Contact,
  Mail,
  Link2,
  Wifi,
  Globe,
  BarChart3,
  Search,
  Sparkles,
  CheckCircle2,
  Clock,
  SlidersHorizontal,
} from 'lucide-react';
import { playAudioClick } from '@/lib/theme';

interface HeroSectionProps {
  onOpenWorkspace: () => void;
}

type PreviewFilter = 'links' | 'routing' | 'storefronts';

const SIDEBAR_ITEMS = [
  { id: 'links', label: 'Dynamic Links', icon: QrCode, count: '24' },
  { id: 'routing', label: 'AI Smart Router', icon: GitBranch, count: '8' },
  { id: 'storefronts', label: 'Storefronts & Menus', icon: Store, count: '5' },
  { id: 'vcard', label: 'Executive vCards', icon: Contact, count: '12' },
  { id: 'mailing', label: 'Mailing Lists', icon: Mail, count: '3' },
  { id: 'shortener', label: 'Link Shortener', icon: Link2, count: '19' },
  { id: 'wifi', label: 'Guest Wi-Fi', icon: Wifi, count: '4' },
  { id: 'domains', label: 'NameLaunch DNS', icon: Globe, count: '2' },
] as const;

export default function HeroSection({ onOpenWorkspace }: HeroSectionProps) {
  const [activeView, setActiveView] = useState<PreviewFilter>('links');

  const handleSelectView = (view: PreviewFilter) => {
    playAudioClick();
    setActiveView(view);
  };

  return (
    <section className="relative w-full overflow-hidden pt-12 sm:pt-16 lg:pt-20 bg-gradient-to-b from-[#DCECF4] via-[#E9F1EC] to-[#EEF0EA] dark:from-[#0C1511] dark:via-[#0A0F0C] dark:to-[#080907] transition-colors duration-300">
      {/* Subtle Daylight / Twilight Atmospheric Glow */}
      <div
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[960px] h-[420px] rounded-full blur-[110px] opacity-40 dark:opacity-25"
        style={{
          background:
            'radial-gradient(circle, rgba(52,211,153,0.35) 0%, rgba(47,107,79,0.12) 55%, transparent 78%)',
        }}
      />

      {/* Centered Editorial Headline + Dual Pill CTA Lockup */}
      <div className="relative z-20 max-w-[1280px] mx-auto px-4 sm:px-6 md:px-8 text-center">
        <div className="max-w-3xl mx-auto space-y-5 sm:space-y-6">
          <h1
            className="text-[2.35rem] sm:text-[3.4rem] lg:text-[4.25rem] font-bold tracking-[-0.035em] leading-[1.06] text-[#11140F] dark:text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            The fastest platform to route every printed QR code
          </h1>

          <p className="text-[15.5px] sm:text-[17.5px] text-[#11140F]/70 dark:text-white/70 max-w-[56ch] mx-auto leading-relaxed">
            DynamicQR turns physical prints, menus, packaging, and badges into live programmable destinations—with AI routing, hosted micro-sites, vCards, and zero-cookie analytics.
          </p>

          {/* Dual Pill CTAs matching UI Guide */}
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                playAudioClick();
                onOpenWorkspace();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#34D399] hover:bg-[#29C58D] text-[#080907] font-semibold text-[14.5px] px-6 py-3 shadow-md shadow-emerald-600/15 transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
            >
              <span>Start for free</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <a
              href="#tools"
              onClick={() => playAudioClick()}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#11140F] dark:bg-white text-white dark:text-[#080907] hover:bg-[#23281F] dark:hover:bg-[#EEF0EA] font-semibold text-[14.5px] px-6 py-3 shadow-md transition-all cursor-pointer"
            >
              <span>Explore all tools</span>
            </a>
          </div>
        </div>
      </div>

      {/* Product-as-Hero Showcase Stage Resting Above Botanical Rolling Hills */}
      <div className="relative mt-12 sm:mt-16 pt-2">
        {/* Floating Crisp Workspace UI Window (Light & Dark Adaptive) */}
        <div className="relative z-20 max-w-[1140px] mx-auto px-4 sm:px-6 md:px-8">
          <div className="rounded-2xl sm:rounded-3xl border border-[#11140F]/12 dark:border-white/12 bg-white dark:bg-[#11140F] shadow-[0_32px_90px_-20px_rgba(17,20,15,0.28)] dark:shadow-[0_32px_90px_-20px_rgba(0,0,0,0.9)] overflow-hidden transition-colors">
            <div className="grid grid-cols-1 md:grid-cols-[230px_1fr] min-h-[380px] sm:min-h-[420px]">
              {/* Left Workspace Sidebar */}
              <aside className="hidden md:flex flex-col justify-between border-r border-[#11140F]/8 dark:border-white/10 bg-[#FAFBFA] dark:bg-[#0D100C] p-4">
                <div className="space-y-4">
                  <div className="flex items-center justify-between px-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-[#34D399] text-[#080907] flex items-center justify-center font-bold text-[11px]">
                        QR
                      </span>
                      <span className="text-[13px] font-bold text-[#11140F] dark:text-white tracking-tight">
                        Workspace
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-[#2F6B4F] dark:text-[#34D399] bg-[#34D399]/15 px-1.5 py-0.5 rounded font-semibold">
                      LIVE
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    <div className="px-2 pb-1 text-[10px] font-mono uppercase tracking-wider text-[#11140F]/45 dark:text-white/40">
                      Platform Modules
                    </div>
                    {SIDEBAR_ITEMS.map((item) => {
                      const Icon = item.icon;
                      const isInteractive =
                        item.id === 'links' || item.id === 'routing' || item.id === 'storefronts';
                      const isActive = activeView === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            if (isInteractive) handleSelectView(item.id as PreviewFilter);
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[12px] font-medium transition-colors ${
                            isActive
                              ? 'bg-[#11140F]/6 dark:bg-white/10 text-[#11140F] dark:text-white font-semibold'
                              : 'text-[#11140F]/65 dark:text-white/60 hover:bg-[#11140F]/4 dark:hover:bg-white/5'
                          } ${isInteractive ? 'cursor-pointer' : 'cursor-default opacity-80'}`}
                        >
                          <span className="flex items-center gap-2 truncate">
                            <Icon
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isActive ? 'text-[#2F6B4F] dark:text-[#34D399]' : 'opacity-65'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          <span className="text-[10px] font-mono opacity-55">{item.count}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#11140F]/8 dark:border-white/10 flex items-center justify-between px-2 text-[11px] text-[#11140F]/55 dark:text-white/50">
                  <span className="flex items-center gap-1.5">
                    <BarChart3 className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#34D399]" />
                    <span>307 Edge Active</span>
                  </span>
                  <span className="font-mono text-[#2F6B4F] dark:text-[#34D399]">7.2ms</span>
                </div>
              </aside>

              {/* Right Workspace Content Canvas */}
              <div className="p-5 sm:p-7 flex flex-col justify-between bg-white dark:bg-[#11140F]">
                <div className="space-y-5">
                  {/* Top Bar: Breadcrumb + Search */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-mono text-[#11140F]/45 dark:text-white/45">
                        Workspace / {activeView === 'links' ? 'Dynamic Links' : activeView === 'routing' ? 'AI Smart Router' : 'Storefronts & Menus'}
                      </div>
                      <div className="flex items-center gap-2.5 mt-1">
                        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#11140F] dark:text-white">
                          {activeView === 'links'
                            ? 'Active QR Routes'
                            : activeView === 'routing'
                            ? 'Autonomous Schedule Matrix'
                            : 'Live Storefronts & Menus'}
                        </h2>
                        <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#11140F] dark:bg-white text-white dark:text-[#11140F]">
                          307 Edge
                        </span>
                        <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#EEF0EA] dark:bg-white/10 text-[#11140F]/75 dark:text-white/75">
                          300 DPI Vector
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.05] border border-[#11140F]/10 dark:border-white/10 text-[12px] text-[#11140F]/50 dark:text-white/45 min-w-[180px] sm:min-w-[220px]">
                      <Search className="w-3.5 h-3.5" />
                      <span>Search links, domains, leads...</span>
                    </div>
                  </div>

                  {/* Interactive Filter Pills Row (Matching UI Guide Filter Bar) */}
                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        { id: 'links', label: 'Dynamic Links' },
                        { id: 'routing', label: 'AI Smart Router' },
                        { id: 'storefronts', label: 'Storefronts & Menus' },
                      ] as const
                    ).map((tab) => {
                      const active = activeView === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => handleSelectView(tab.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium border transition-all cursor-pointer ${
                            active
                              ? 'border-[#2F6B4F] dark:border-[#34D399] bg-[#34D399]/15 text-[#11140F] dark:text-[#34D399] font-semibold'
                              : 'border-[#11140F]/10 dark:border-white/10 bg-[#FAFBFA] dark:bg-white/[0.03] text-[#11140F]/65 dark:text-white/65 hover:text-[#11140F] dark:hover:text-white'
                          }`}
                        >
                          <SlidersHorizontal className="w-3 h-3" />
                          <span>{tab.label}</span>
                        </button>
                      );
                    })}
                    <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11.5px] font-mono bg-[#F4F6F2] dark:bg-white/[0.04] text-[#11140F]/60 dark:text-white/60">
                      Domain: qr.yourbrand.com
                    </span>
                    <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11.5px] font-mono bg-[#F4F6F2] dark:bg-white/[0.04] text-[#11140F]/60 dark:text-white/60">
                      Zero-Cookie GDPR
                    </span>
                  </div>

                  {/* Product Cards Grid inside Preview (Clean 2-Col Editorial Cards) */}
                  {activeView === 'links' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#FAFBFA] dark:bg-[#161B13] p-4 space-y-3 text-left">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-[#11140F] dark:bg-white/10 text-white flex items-center justify-center shrink-0">
                              <QrCode className="w-4 h-4 text-[#34D399]" />
                            </div>
                            <div>
                              <div className="text-[13.5px] font-bold text-[#11140F] dark:text-white">
                                Summer Campaign Packaging
                              </div>
                              <div className="text-[11px] font-mono text-[#11140F]/55 dark:text-white/55">
                                qr.brand.com/id/summer-drop
                              </div>
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-[#34D399]/20 text-[#1F563C] dark:text-[#34D399] text-[10.5px] font-semibold">
                            Active
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-[#34D399]/20 text-[#1B4D35] dark:text-[#34D399] text-[10.5px] font-medium">
                            iOS → App Store
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#11140F]/6 dark:bg-white/10 text-[#11140F]/75 dark:text-white/75 text-[10.5px] font-medium">
                            Android → Play Store
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#11140F]/6 dark:bg-white/10 text-[#11140F]/75 dark:text-white/75 text-[10.5px] font-mono">
                            18,420 scans
                          </span>
                        </div>
                        <p className="text-[12px] text-[#11140F]/65 dark:text-white/60 leading-relaxed">
                          Printed on 50,000 retail cartons. Destination updated 4 times with zero reprint cost.
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#FAFBFA] dark:bg-[#161B13] p-4 space-y-3 text-left">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-[#2F6B4F]/15 dark:bg-[#34D399]/15 text-[#2F6B4F] dark:text-[#34D399] flex items-center justify-center shrink-0">
                              <Contact className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="text-[13.5px] font-bold text-[#11140F] dark:text-white">
                                Executive vCard &amp; Mini Hub
                              </div>
                              <div className="text-[11px] font-mono text-[#11140F]/55 dark:text-white/55">
                                dynamicqr.co/v/alex-chen
                              </div>
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-[#34D399]/20 text-[#1F563C] dark:text-[#34D399] text-[10.5px] font-semibold">
                            92% Save
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-[#34D399]/20 text-[#1B4D35] dark:text-[#34D399] text-[10.5px] font-medium">
                            .vcf Contact
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#11140F]/6 dark:bg-white/10 text-[#11140F]/75 dark:text-white/75 text-[10.5px] font-medium">
                            WhatsApp + IG
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#11140F]/6 dark:bg-white/10 text-[#11140F]/75 dark:text-white/75 text-[10.5px] font-mono">
                            4,192 taps
                          </span>
                        </div>
                        <p className="text-[12px] text-[#11140F]/65 dark:text-white/60 leading-relaxed">
                          Instant phonebook save, social action tiles, and editable link list on one permanent card.
                        </p>
                      </div>
                    </div>
                  )}

                  {activeView === 'routing' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#FAFBFA] dark:bg-[#161B13] p-4 space-y-2.5 text-left">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#2F6B4F] dark:text-[#34D399]">
                            <Sparkles className="w-3.5 h-3.5" />
                            AI Natural-Language Prompt
                          </span>
                          <span className="text-[10.5px] font-mono text-[#11140F]/50 dark:text-white/50">Compiled</span>
                        </div>
                        <p className="text-[12.5px] text-[#11140F] dark:text-white font-medium leading-relaxed bg-white dark:bg-black/30 p-3 rounded-xl border border-[#11140F]/8 dark:border-white/10">
                          &ldquo;Weekdays 11am–3pm open Lunch Specials, 5pm–9pm open Dinner Menu, and weekends route straight to WhatsApp reservations.&rdquo;
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#FAFBFA] dark:bg-[#161B13] p-4 space-y-2 text-left font-mono text-[11.5px]">
                        <div className="flex items-center justify-between text-[#11140F]/55 dark:text-white/55 text-[10.5px]">
                          <span className="flex items-center gap-1.5">
                            <Clock className="w-3 h-3 text-[#2F6B4F] dark:text-[#34D399]" />
                            ACTIVE SCHEDULE SLOTS
                          </span>
                          <span>UTC / LOCAL</span>
                        </div>
                        {[
                          { time: '11:00–15:00', target: 'Lunch Specials' },
                          { time: '17:00–21:00', target: 'Dinner Tasting' },
                          { time: 'Sat–Sun', target: 'WhatsApp VIP' },
                        ].map((slot) => (
                          <div
                            key={slot.time}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white dark:bg-black/30 border border-[#11140F]/8 dark:border-white/10"
                          >
                            <span className="text-[#2F6B4F] dark:text-[#34D399] font-semibold">{slot.time}</span>
                            <span className="text-[#11140F] dark:text-white">{slot.target}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeView === 'storefronts' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#FAFBFA] dark:bg-[#161B13] p-4 space-y-2.5 text-left">
                        <div className="flex items-center justify-between">
                          <span className="text-[13.5px] font-bold text-[#11140F] dark:text-white">
                            Atelier Bistro &amp; Catalog
                          </span>
                          <span className="text-[10.5px] font-mono text-[#2F6B4F] dark:text-[#34D399] font-semibold">
                            Live Front Editor
                          </span>
                        </div>
                        <div className="space-y-1.5 text-[12px]">
                          <div className="flex justify-between p-2 rounded-lg bg-white dark:bg-black/30 border border-[#11140F]/8 dark:border-white/10">
                            <span className="font-medium text-[#11140F] dark:text-white">Prime Truffle Ribeye</span>
                            <span className="font-mono font-bold text-[#2F6B4F] dark:text-[#34D399]">$48</span>
                          </div>
                          <div className="flex justify-between p-2 rounded-lg bg-white dark:bg-black/30 border border-[#11140F]/8 dark:border-white/10">
                            <span className="font-medium text-[#11140F] dark:text-white">Wild Mushroom Risotto</span>
                            <span className="font-mono font-bold text-[#2F6B4F] dark:text-[#34D399]">$32</span>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#FAFBFA] dark:bg-[#161B13] p-4 flex flex-col justify-between space-y-2 text-left">
                        <div className="space-y-1">
                          <span className="text-[12px] font-semibold text-[#2F6B4F] dark:text-[#34D399]">
                            Interactive Cart &amp; Wishlist Built In
                          </span>
                          <p className="text-[12px] text-[#11140F]/65 dark:text-white/60 leading-relaxed">
                            Customers browse collections, shortlist favorites, and edit quantities directly on mobile—no native app required.
                          </p>
                        </div>
                        <div className="flex items-center gap-2 text-[11.5px] font-mono text-[#11140F]/60 dark:text-white/60">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#34D399]" />
                          <span>Multi-currency · Instant price sync</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Bottom Status Bar */}
                <div className="mt-5 pt-3 border-t border-[#11140F]/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#11140F]/50 dark:text-white/50">
                  <span>All 11 workspace engines connected · Neon Postgres Edge</span>
                  <span className="text-[#2F6B4F] dark:text-[#34D399] font-semibold">
                    0 reprints required
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Layered Botanical Rolling Hills Backdrop (Matching UI Guide Aesthetic in Light & Dark Mode) */}
        <div className="relative -mt-28 sm:-mt-40 pt-36 sm:pt-48 pb-10 sm:pb-12 overflow-hidden">
          <svg
            viewBox="0 0 1440 340"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none select-none"
          >
            <defs>
              <linearGradient id="hillBackLight" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#94C997" />
                <stop offset="100%" stopColor="#4F8A5B" />
              </linearGradient>
              <linearGradient id="hillMidLight" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4E8E3E" />
                <stop offset="100%" stopColor="#26542B" />
              </linearGradient>
              <linearGradient id="hillFrontLight" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2B5B2C" />
                <stop offset="100%" stopColor="#142916" />
              </linearGradient>
            </defs>
            {/* Distant Misty Ridge */}
            <path
              d="M0,120 C240,45 480,150 740,105 C1010,58 1220,30 1440,85 L1440,340 L0,340 Z"
              fill="url(#hillBackLight)"
              className="opacity-70 dark:opacity-35"
            />
            {/* Mid Rolling Botanical Hill */}
            <path
              d="M0,165 C290,90 540,210 860,145 C1120,92 1310,108 1440,140 L1440,340 L0,340 Z"
              fill="url(#hillMidLight)"
              className="opacity-90 dark:opacity-55"
            />
            {/* Deep Foreground Canopy Base */}
            <path
              d="M0,225 C340,160 660,265 1040,195 C1240,158 1360,180 1440,205 L1440,340 L0,340 Z"
              fill="url(#hillFrontLight)"
              className="opacity-95 dark:opacity-85"
            />
          </svg>

          {/* Clean Social Proof Strip Seated Over Foreground Green Canopy */}
          <div className="relative z-10 max-w-[1200px] mx-auto px-4 sm:px-6 text-center space-y-4 pt-6 sm:pt-8">
            <p className="text-[12px] font-medium text-white/75 tracking-wide">
              Used by operations &amp; marketing teams from
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-8 sm:gap-x-12 gap-y-3 text-[15px] sm:text-[17px] font-semibold text-white/90 tracking-tight">
              {['Vercel', 'Stripe', 'Shopify', 'Paystack', 'Airbnb', 'Revolut', 'Google'].map(
                (brand) => (
                  <span key={brand} className="hover:text-white transition-colors cursor-default">
                    {brand}
                  </span>
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
