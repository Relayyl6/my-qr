'use client';

import { useState, useTransition, memo } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Smartphone,
  ExternalLink,
  Play,
  Globe2,
  Lock,
  Sparkles,
  FileSpreadsheet,
  Clock,
  Zap,
  Wifi,
  Battery,
  Signal,
} from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { playAudioClick } from '@/lib/theme';

const MemoizedQRCode = memo(function MemoizedQRCode({
  value,
  size,
  level = 'H',
}: {
  value: string;
  size: number;
  level?: 'L' | 'M' | 'Q' | 'H';
}) {
  return <QRCodeSVG value={value} size={size} level={level} fgColor="#11140F" includeMargin={false} />;
});

export default function RoutingEngineSection() {
  const [simulatedDevice, setSimulatedDevice] = useState<'ios' | 'android' | 'desktop'>('ios');
  const [, startTransition] = useTransition();

  const handleDeviceSwitch = (dev: 'ios' | 'android' | 'desktop') => {
    playAudioClick();
    startTransition(() => setSimulatedDevice(dev));
  };

  return (
    <section
      id="routing"
      className="py-16 lg:py-24 px-4 sm:px-6 md:px-8 max-w-[1120px] mx-auto font-sans"
    >
      {/* Editorial Two-Column Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end mb-10">
        <div className="lg:col-span-7 space-y-2.5">
          <div className="inline-flex items-center gap-2 text-[11.5px] font-mono font-semibold uppercase tracking-wider text-[#2F6B4F] dark:text-[#34D399]">
            <Zap className="w-3.5 h-3.5" />
            <span>Dynamic Routing Engine</span>
          </div>
          <h2
            className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.08] text-[#11140F] dark:text-white"
            style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
          >
            One printed QR code. Adaptive destinations in under 10ms.
          </h2>
        </div>

        <div className="lg:col-span-5">
          <p className="text-[15px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
            Every link uses a permanent shortcode (`/id/code`) backed by HTTP 307 edge routing. Update URLs anytime, compile rules in plain English with AI, or import fleets via CSV.
          </p>
        </div>
      </div>

      {/* Balanced Interactive Hardware + Rule Evaluation Stage */}
      <div className="rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] shadow-sm overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left 6 Cols: True-to-Scale Realistic Hardware Mockups */}
          <div className="lg:col-span-6 p-6 sm:p-8 bg-[#F4F6F2] dark:bg-[#0D100C] border-b lg:border-b-0 lg:border-r border-[#11140F]/10 dark:border-white/10 flex flex-col items-center justify-center min-h-[470px]">
            {/* 1. TRUE-TO-SCALE APPLE iPHONE 16 PRO (~19.5:9 Titanium Frame) */}
            {simulatedDevice === 'ios' && (
              <div className="relative select-none">
                {/* Brushed Titanium Left Side Hardware Buttons: Action + Vol Up + Vol Down */}
                <div className="absolute -left-[3px] top-[78px] w-[3px] h-5 bg-[#8E8A81] rounded-l-sm" />
                <div className="absolute -left-[3px] top-[112px] w-[3px] h-10 bg-[#8E8A81] rounded-l-sm" />
                <div className="absolute -left-[3px] top-[160px] w-[3px] h-10 bg-[#8E8A81] rounded-l-sm" />
                {/* Right Side Power Button */}
                <div className="absolute -right-[3px] top-[128px] w-[3px] h-14 bg-[#8E8A81] rounded-r-sm" />

                {/* Outer Natural Titanium Chassis */}
                <div className="w-[224px] h-[458px] rounded-[44px] bg-gradient-to-b from-[#6B675E] via-[#3E3C37] to-[#272622] p-[4px] shadow-[0_28px_60px_-15px_rgba(0,0,0,0.65),inset_0_0_0_1px_rgba(255,255,255,0.22)]">
                  {/* Inner Black Glass Bezel */}
                  <div className="w-full h-full rounded-[40px] bg-black p-[5px]">
                    {/* OLED Display */}
                    <div className="w-full h-full rounded-[35px] bg-[#0B0C0E] overflow-hidden relative flex flex-col justify-between px-3 pt-2 pb-2">
                      {/* Authentic iOS Status Bar + Dynamic Island */}
                      <div className="flex items-center justify-between text-[9px] font-semibold text-white/90 px-1.5 relative">
                        <span>9:41</span>
                        {/* Dynamic Island Pill */}
                        <div className="w-[66px] h-[18px] bg-black rounded-full border border-white/10 flex items-center justify-end pr-1.5">
                          <div className="w-2.5 h-2.5 rounded-full bg-[#0F131E] border border-[#1E2A45] flex items-center justify-center">
                            <div className="w-1 h-1 rounded-full bg-indigo-400/50" />
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Signal className="w-2.5 h-2.5" />
                          <Wifi className="w-2.5 h-2.5" />
                          <Battery className="w-3 h-3" />
                        </div>
                      </div>

                      {/* iOS Safari QR Deep-Link Banner */}
                      <div className="mt-2 rounded-2xl bg-white/[0.11] backdrop-blur-md border border-white/15 p-2 flex items-center gap-2 shadow-lg">
                        <div className="w-6 h-6 rounded-lg bg-[#0A84FF] text-white flex items-center justify-center shrink-0">
                          <ExternalLink className="w-3 h-3" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[8.5px] text-white/60 leading-tight">Safari · HTTP 307</div>
                          <div className="text-[10px] font-semibold text-white truncate">apps.apple.com</div>
                        </div>
                        <span className="text-[8.5px] font-semibold px-2 py-0.5 rounded-full bg-[#34D399] text-[#080907] shrink-0">
                          Open
                        </span>
                      </div>

                      {/* Camera Viewfinder with Yellow iOS QR Corner Brackets */}
                      <div className="relative my-auto flex flex-col items-center justify-center py-2">
                        <div className="relative p-3">
                          <div className="absolute top-0 left-0 w-4 h-4 border-t-[2.5px] border-l-[2.5px] border-[#FFD60A] rounded-tl-md" />
                          <div className="absolute top-0 right-0 w-4 h-4 border-t-[2.5px] border-r-[2.5px] border-[#FFD60A] rounded-tr-md" />
                          <div className="absolute bottom-0 left-0 w-4 h-4 border-b-[2.5px] border-l-[2.5px] border-[#FFD60A] rounded-bl-md" />
                          <div className="absolute bottom-0 right-0 w-4 h-4 border-b-[2.5px] border-r-[2.5px] border-[#FFD60A] rounded-br-md" />

                          <div className="relative p-2 rounded-xl bg-white shadow-xl">
                            <MemoizedQRCode value="https://apps.apple.com/app/festival-guide/id8921" size={114} />
                            <div className="absolute inset-x-1.5 h-0.5 bg-gradient-to-r from-transparent via-[#34D399] to-transparent shadow-[0_0_8px_#34d399] animate-pulse top-1/2 -translate-y-1/2" />
                          </div>
                        </div>

                        <div className="mt-2 px-2.5 py-0.5 rounded-full bg-[#FFD60A] text-[#080907] text-[9.5px] font-semibold shadow-md">
                          apps.apple.com ↗
                        </div>
                      </div>

                      {/* iOS Camera Shutter Controls + Home Indicator */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between px-3">
                          <div className="w-7 h-7 rounded-lg bg-white/10 border border-white/15" />
                          <div className="w-11 h-11 rounded-full border-[2.5px] border-white flex items-center justify-center">
                            <div className="w-8 h-8 rounded-full bg-white" />
                          </div>
                          <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white/75">
                            <Smartphone className="w-3.5 h-3.5" />
                          </div>
                        </div>
                        <div className="w-20 h-[3.5px] bg-white/50 rounded-full mx-auto" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 2. TRUE-TO-SCALE GOOGLE PIXEL 9 PRO (~20:9 Flat Aluminum Rails) */}
            {simulatedDevice === 'android' && (
              <div className="relative select-none">
                {/* Signature Pixel Right-Side Buttons: Power ABOVE Volume Rocker */}
                <div className="absolute -right-[3px] top-[104px] w-[3px] h-7 bg-[#7A808A] rounded-r-sm" />
                <div className="absolute -right-[3px] top-[146px] w-[3px] h-14 bg-[#7A808A] rounded-r-sm" />

                {/* Polished Aluminum Pixel 9 Pro Outer Frame */}
                <div className="w-[220px] h-[462px] rounded-[36px] bg-gradient-to-b from-[#555B64] via-[#2C3037] to-[#1A1C21] p-[4px] shadow-[0_28px_60px_-15px_rgba(0,0,0,0.65),inset_0_0_0_1px_rgba(255,255,255,0.2)]">
                  <div className="w-full h-full rounded-[32px] bg-black p-[4px]">
                    <div className="w-full h-full rounded-[28px] bg-[#111317] overflow-hidden relative flex flex-col justify-between px-3 pt-2 pb-2">
                      {/* Authentic Android / Pixel Status Bar + Tiny Centered Punch-Hole */}
                      <div className="flex items-center justify-between text-[9px] font-medium text-white/85 px-1">
                        <span>9:41</span>
                        <div className="w-3 h-3 rounded-full bg-black border border-zinc-800 flex items-center justify-center">
                          <div className="w-1 h-1 rounded-full bg-sky-400/40" />
                        </div>
                        <div className="flex items-center gap-1">
                          <Signal className="w-2.5 h-2.5" />
                          <Wifi className="w-2.5 h-2.5" />
                          <Battery className="w-3 h-3" />
                        </div>
                      </div>

                      {/* Material You Google Play / Lens Toast */}
                      <div className="mt-2 rounded-2xl bg-[#1E2420] border border-[#34D399]/25 p-2 flex items-center gap-2 shadow-lg">
                        <div className="w-6 h-6 rounded-full bg-[#34D399] text-[#080907] flex items-center justify-center shrink-0">
                          <Play className="w-3 h-3 fill-current" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[8.5px] text-white/60 leading-tight">Google Play · 7.2ms</div>
                          <div className="text-[10px] font-semibold text-white truncate">play.google.com</div>
                        </div>
                        <span className="text-[8.5px] font-semibold px-2 py-0.5 rounded-full bg-[#D3F9E4] text-[#0B2E1E] shrink-0">
                          Install
                        </span>
                      </div>

                      {/* Google Lens Rounded Corner Brackets + QR */}
                      <div className="relative my-auto flex flex-col items-center justify-center py-2">
                        <div className="relative p-3">
                          <div className="absolute top-0 left-0 w-4 h-4 border-t-[2.5px] border-l-[2.5px] border-white/85 rounded-tl-xl" />
                          <div className="absolute top-0 right-0 w-4 h-4 border-t-[2.5px] border-r-[2.5px] border-white/85 rounded-tr-xl" />
                          <div className="absolute bottom-0 left-0 w-4 h-4 border-b-[2.5px] border-l-[2.5px] border-white/85 rounded-bl-xl" />
                          <div className="absolute bottom-0 right-0 w-4 h-4 border-b-[2.5px] border-r-[2.5px] border-white/85 rounded-br-xl" />

                          <div className="relative p-2 rounded-xl bg-white shadow-xl">
                            <MemoizedQRCode value="https://play.google.com/store/apps/details?id=festival.guide" size={114} />
                            <div className="absolute inset-x-1.5 h-0.5 bg-gradient-to-r from-transparent via-[#34D399] to-transparent shadow-[0_0_8px_#34d399] animate-pulse top-1/2 -translate-y-1/2" />
                          </div>
                        </div>

                        <div className="mt-2 px-3 py-1 rounded-full bg-[#1C2127] border border-white/15 text-[#34D399] text-[9.5px] font-mono font-semibold">
                          Google Lens · Android Route
                        </div>
                      </div>

                      {/* Pixel Camera Pill Controls + Gesture Bar */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between px-3">
                          <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-[8.5px] text-white/70 font-medium">
                            Lens
                          </div>
                          <div className="w-11 h-11 rounded-full border-[2.5px] border-[#34D399] flex items-center justify-center">
                            <div className="w-8 h-8 rounded-full bg-white" />
                          </div>
                          <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white/75">
                            <Smartphone className="w-3.5 h-3.5" />
                          </div>
                        </div>
                        <div className="w-16 h-[3px] bg-white/45 rounded-full mx-auto" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 3. TRUE-TO-SCALE 16:10 WIDESCREEN MACBOOK PRO */}
            {simulatedDevice === 'desktop' && (
              <div className="w-full max-w-[440px] flex flex-col items-center select-none py-6">
                {/* Widescreen 16:10 Aluminum Display Lid */}
                <div className="w-[92%] rounded-t-[14px] bg-gradient-to-b from-[#3A3D42] via-[#1C1E22] to-[#111215] p-[6px] pb-[5px] border border-white/20 shadow-[0_24px_50px_-15px_rgba(0,0,0,0.7)] relative">
                  {/* True 16:10 Screen with Authentic MacBook Pro Top Camera Notch */}
                  <div className="w-full aspect-[16/10] rounded-[8px] bg-[#0B0D0A] border border-black overflow-hidden relative flex flex-col justify-between">
                    {/* macOS Menu Bar with Center Camera Notch */}
                    <div className="h-4 bg-[#141713] border-b border-white/10 px-2.5 flex items-center justify-between text-[7.5px] text-white/70 relative">
                      <div className="flex items-center gap-2 font-medium">
                        <span className="font-bold text-white">Safari</span>
                        <span className="opacity-60">File</span>
                        <span className="opacity-60">View</span>
                      </div>
                      {/* Authentic MacBook Pro Camera Notch */}
                      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-12 h-3 bg-black rounded-b-md flex items-center justify-center">
                        <div className="w-1 h-1 rounded-full bg-[#1C2A3A]" />
                      </div>
                      <div className="flex items-center gap-1.5 font-mono">
                        <Wifi className="w-2 h-2" />
                        <span>9:41 AM</span>
                      </div>
                    </div>

                    {/* Safari Browser Toolbar */}
                    <div className="px-2.5 py-1.5 bg-[#11140F] border-b border-white/10 flex items-center gap-2">
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="w-2 h-2 rounded-full bg-[#FF5F56]" />
                        <span className="w-2 h-2 rounded-full bg-[#FFBD2E]" />
                        <span className="w-2 h-2 rounded-full bg-[#27C93F]" />
                      </div>
                      <div className="flex-1 rounded-md bg-black/50 border border-white/10 px-2 py-0.5 flex items-center gap-1.5 text-[8.5px] font-mono">
                        <Lock className="w-2.5 h-2.5 text-[#34D399] shrink-0" />
                        <span className="text-white/80 truncate">dynamicqr.co/id/summer-festival</span>
                        <span className="ml-auto text-[7.5px] text-[#34D399] bg-[#34D399]/15 px-1 rounded font-semibold shrink-0">
                          307
                        </span>
                      </div>
                    </div>

                    {/* Widescreen Desktop Portal Viewport */}
                    <div className="flex-1 p-3 grid grid-cols-12 gap-2.5 items-center bg-gradient-to-br from-[#0F140E] to-[#080907]">
                      <div className="col-span-8 space-y-1.5">
                        <div className="inline-flex items-center gap-1 text-[7.5px] font-mono uppercase tracking-wider text-[#34D399] font-semibold">
                          <Globe2 className="w-2.5 h-2.5" />
                          <span>Desktop Ingress · 7.4ms</span>
                        </div>
                        <h4 className="text-[12px] font-bold text-white leading-tight">
                          Summer Festival Desktop Hub
                        </h4>
                        <p className="text-[9px] text-white/60 leading-relaxed">
                          Laptop and desktop browsers bypass mobile app stores to load your full widescreen destination directly.
                        </p>
                      </div>
                      <div className="col-span-4 flex flex-col items-center justify-center p-2 rounded-lg bg-white text-center shadow-md">
                        <MemoizedQRCode value="https://festival-summer.com/lineup-desktop" size={56} level="M" />
                        <span className="text-[7px] font-mono text-[#11140F]/60 mt-1">Desktop URL</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* MacBook Hinge */}
                <div className="w-[82%] h-[4px] bg-[#16181B]" />

                {/* Extended Machined Aluminum Base Deck (Wider than Lid, True Laptop Ratio) */}
                <div className="w-full h-[14px] bg-gradient-to-b from-[#9EA3AA] via-[#7A7F86] to-[#4A4E54] rounded-b-[10px] rounded-t-[2px] shadow-[0_14px_25px_-6px_rgba(0,0,0,0.75)] relative flex items-start justify-center border-t border-white/40">
                  {/* Center Thumb Recess */}
                  <div className="w-16 h-[4px] bg-[#3A3D42] rounded-b-md shadow-inner" />
                </div>
                {/* Rubber Feet Shadow */}
                <div className="w-[88%] h-2 bg-black/50 blur-md rounded-full -mt-0.5" />
              </div>
            )}
          </div>

          {/* Right 6 Cols: Interactive Controls, Live 307 Console & Real Routing Pillars */}
          <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="space-y-2.5 flex flex-col items-center text-center">
                <span className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[#2F6B4F] dark:text-[#34D399] block">
                  Simulate Incoming Scan Device
                </span>
                <Tabs
                  value={simulatedDevice}
                  onValueChange={(val) => handleDeviceSwitch(val as 'ios' | 'android' | 'desktop')}
                  className="w-full flex justify-center"
                >
                  <TabsList className="bg-[#F4F6F2] dark:bg-white/[0.05] border border-[#11140F]/10 dark:border-white/10 h-auto p-1 inline-flex w-auto mx-auto items-center justify-center gap-1 rounded-full">
                    <TabsTrigger value="ios" className="text-xs px-4 py-1.5 rounded-full">
                      iPhone 16 Pro
                    </TabsTrigger>
                    <TabsTrigger value="android" className="text-xs px-4 py-1.5 rounded-full">
                      Pixel 9 Pro
                    </TabsTrigger>
                    <TabsTrigger value="desktop" className="text-xs px-4 py-1.5 rounded-full">
                      MacBook Pro
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              {/* Clean Live HTTP Resolution Card */}
              <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#11140F] dark:bg-[#080907] p-4 sm:p-5 space-y-2.5 font-mono text-[12px] text-white">
                <div className="flex items-center justify-between text-white/50 text-[10.5px]">
                  <span>HTTP INGRESS HEADERS</span>
                  <span className="text-[#34D399] font-semibold">307 TEMPORARY REDIRECT</span>
                </div>
                <p className="text-white/80">
                  <span className="text-white/40">Request:</span> GET /id/summer-festival
                </p>
                <p className="text-[#34D399] font-semibold break-all">
                  <span className="text-white/40 font-normal">Target:</span>{' '}
                  {simulatedDevice === 'ios'
                    ? 'https://apps.apple.com/app/festival-guide/id8921'
                    : simulatedDevice === 'android'
                    ? 'https://play.google.com/store/apps/details?id=festival.guide'
                    : 'https://festival-summer.com/lineup-desktop'}
                </p>
                <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[10.5px] text-white/45">
                  <span>Routing Latency: 7.4ms</span>
                  <span>TLS 1.3 · Zero Interstitials</span>
                </div>
              </div>
            </div>

            {/* 3 Real Implemented Routing Tools */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#11140F]/10 dark:border-white/10">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#11140F] dark:text-white">
                  <Sparkles className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#34D399]" />
                  <span>AI Rule Composer</span>
                </div>
                <p className="text-[12px] text-[#11140F]/65 dark:text-white/60 leading-relaxed">
                  Type routing rules in plain English and test live before deploying.
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#11140F] dark:text-white">
                  <Clock className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#34D399]" />
                  <span>24/7 Dayparting</span>
                </div>
                <p className="text-[12px] text-[#11140F]/65 dark:text-white/60 leading-relaxed">
                  Auto-swap breakfast, lunch, happy hour, and weekend links.
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#11140F] dark:text-white">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#34D399]" />
                  <span>Bulk CSV Import</span>
                </div>
                <p className="text-[12px] text-[#11140F]/65 dark:text-white/60 leading-relaxed">
                  Provision dozens of labeled dynamic QR codes in one upload.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
