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
      className="py-20 lg:py-28 px-4 sm:px-6 md:px-8 max-w-[1280px] mx-auto"
    >
      {/* Editorial Two-Column Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-end mb-12">
        <div className="lg:col-span-7 space-y-3">
          <div className="inline-flex items-center gap-2 text-[12px] font-mono font-semibold uppercase tracking-wider text-[#2F6B4F] dark:text-[#34D399]">
            <Zap className="w-3.5 h-3.5" />
            <span>Dynamic Routing Engine</span>
          </div>
          <h2
            className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-[-0.03em] leading-[1.08] text-[#11140F] dark:text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            One printed QR code. Adaptive destinations in under 10ms.
          </h2>
        </div>

        <div className="lg:col-span-5">
          <p className="text-[15.5px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
            Every link uses a permanent shortcode (`/id/code`) backed by direct HTTP 307 edge routing. Update URLs anytime, compile conditional rules in plain English with AI, or bulk-import fleets via CSV.
          </p>
        </div>
      </div>

      {/* Main Full-Width Interactive Hardware + Rule Evaluation Stage */}
      <div className="rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] shadow-sm overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left 5 Cols: Live Hardware Simulator with Scannable QR */}
          <div className="lg:col-span-5 p-6 sm:p-10 bg-[#F4F6F2] dark:bg-[#0D100C] border-b lg:border-b-0 lg:border-r border-[#11140F]/10 dark:border-white/10 flex flex-col items-center justify-center min-h-[460px]">
            {simulatedDevice === 'ios' && (
              <div className="w-[244px] sm:w-[258px] h-[440px] rounded-[46px] bg-gradient-to-b from-[#333630] via-[#1C1E1A] to-[#0D0E0C] p-[8px] shadow-2xl border border-white/15 flex flex-col justify-between">
                <div className="w-full h-full rounded-[38px] bg-[#0B0D0A] overflow-hidden relative flex flex-col justify-between p-3 select-none">
                  <div className="w-24 h-[20px] bg-black rounded-full mx-auto border border-white/15 flex items-center justify-between px-2.5">
                    <div className="w-2 h-2 rounded-full bg-zinc-900" />
                    <div className="w-1.5 h-1.5 rounded-full bg-zinc-900" />
                  </div>

                  <div className="mt-1 px-1">
                    <div className="rounded-xl bg-white/10 backdrop-blur-md border border-white/15 p-2 flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-[#34D399] text-[#080907] flex items-center justify-center shrink-0">
                        <ExternalLink className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[9px] text-white/55">Safari · HTTP 307</div>
                        <div className="text-[11px] font-semibold text-white truncate">apps.apple.com</div>
                      </div>
                      <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full bg-[#34D399] text-[#080907] shrink-0">
                        Open
                      </span>
                    </div>
                  </div>

                  <div className="relative my-auto flex flex-col items-center justify-center p-2">
                    <div className="relative p-2.5 rounded-2xl bg-white shadow-xl">
                      <MemoizedQRCode value="https://apps.apple.com/app/festival-guide/id8921" size={118} />
                      <div className="absolute inset-x-2 h-0.5 bg-gradient-to-r from-transparent via-[#34D399] to-transparent shadow-[0_0_8px_#34d399] animate-pulse top-1/2 -translate-y-1/2" />
                    </div>
                    <div className="mt-3 text-[10.5px] font-mono text-[#34D399] font-semibold flex items-center gap-1.5 bg-white/[0.06] px-2.5 py-0.5 rounded-full border border-white/10">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#34D399] animate-ping" />
                      <span>Target: App Store (iOS)</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-around px-4">
                      <div className="w-7 h-7 rounded-lg bg-white/10" />
                      <div className="w-10 h-10 rounded-full border-[3px] border-white flex items-center justify-center">
                        <div className="w-7 h-7 rounded-full bg-white" />
                      </div>
                      <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white/60">
                        <Smartphone className="w-3.5 h-3.5" />
                      </div>
                    </div>
                    <div className="w-24 h-1 bg-white/30 rounded-full mx-auto" />
                  </div>
                </div>
              </div>
            )}

            {simulatedDevice === 'android' && (
              <div className="w-[244px] sm:w-[258px] h-[440px] rounded-[40px] bg-gradient-to-b from-[#2D3138] via-[#1B1E23] to-[#0E1013] p-[8px] shadow-2xl border border-white/15 flex flex-col justify-between">
                <div className="w-full h-full rounded-[32px] bg-[#0B0D0F] overflow-hidden relative flex flex-col justify-between p-3 select-none">
                  <div className="w-3 h-3 bg-black rounded-full mx-auto border border-zinc-800" />

                  <div className="mt-1 px-1">
                    <div className="rounded-xl bg-white/10 backdrop-blur-md border border-white/15 p-2 flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-[#2F6B4F] text-white flex items-center justify-center shrink-0">
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[9px] text-white/55">Google Play · 7.2ms</div>
                        <div className="text-[11px] font-semibold text-white truncate">play.google.com</div>
                      </div>
                      <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full bg-[#34D399] text-[#080907] shrink-0">
                        Install
                      </span>
                    </div>
                  </div>

                  <div className="relative my-auto flex flex-col items-center justify-center p-2">
                    <div className="relative p-2.5 rounded-2xl bg-white shadow-xl">
                      <MemoizedQRCode value="https://play.google.com/store/apps/details?id=festival.guide" size={118} />
                      <div className="absolute inset-x-2 h-0.5 bg-gradient-to-r from-transparent via-[#34D399] to-transparent shadow-[0_0_8px_#34d399] animate-pulse top-1/2 -translate-y-1/2" />
                    </div>
                    <div className="mt-3 text-[10.5px] font-mono text-[#34D399] font-semibold flex items-center gap-1.5 bg-white/[0.06] px-2.5 py-0.5 rounded-full border border-white/10">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#34D399] animate-ping" />
                      <span>Target: Google Play (Android)</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-around px-4">
                      <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-[10px] text-white/55">
                        Lens
                      </div>
                      <div className="w-10 h-10 rounded-full border-[3px] border-[#34D399] flex items-center justify-center">
                        <div className="w-7 h-7 rounded-full bg-white" />
                      </div>
                      <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white/60">
                        <Smartphone className="w-3.5 h-3.5" />
                      </div>
                    </div>
                    <div className="w-20 h-1 bg-white/30 rounded-full mx-auto" />
                  </div>
                </div>
              </div>
            )}

            {simulatedDevice === 'desktop' && (
              <div className="w-full max-w-[330px] flex flex-col items-center select-none">
                <div className="w-full rounded-t-2xl bg-gradient-to-b from-[#2C302B] via-[#1B1E1A] to-[#0F110E] p-2.5 pb-1.5 border-t border-x border-white/15 shadow-2xl">
                  <div className="w-2 h-2 rounded-full bg-black border border-white/15 mx-auto mb-1.5" />
                  <div className="w-full h-[285px] rounded-lg bg-[#0A0C09] border border-white/10 p-3 flex flex-col justify-between overflow-hidden">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between pb-1.5 border-b border-white/10">
                        <div className="flex items-center gap-1.5">
                          <div className="w-2 h-2 rounded-full bg-white/25" />
                          <div className="w-2 h-2 rounded-full bg-white/25" />
                          <div className="w-2 h-2 rounded-full bg-white/25" />
                        </div>
                        <div className="text-[10px] font-mono text-white/55 flex items-center gap-1">
                          <Globe2 className="w-2.5 h-2.5 text-[#34D399]" />
                          <span>festival-summer.com</span>
                        </div>
                        <div className="w-6" />
                      </div>
                      <div className="rounded-md bg-white/[0.05] border border-white/10 px-2 py-1 flex items-center gap-1.5 text-[9.5px] font-mono">
                        <Lock className="w-2.5 h-2.5 text-[#34D399] shrink-0" />
                        <span className="text-white/75 truncate">dynamicqr.co/id/summer-festival</span>
                        <span className="ml-auto text-[8.5px] text-[#34D399] bg-[#34D399]/15 px-1 rounded shrink-0">
                          307
                        </span>
                      </div>
                    </div>

                    <div className="my-auto rounded-lg bg-white/[0.04] border border-white/10 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-[8.5px] font-mono uppercase tracking-wider text-[#34D399] font-semibold block">
                            Desktop Ingress Detected
                          </span>
                          <h4 className="text-[12px] font-bold text-white">Summer Festival Desktop Hub</h4>
                        </div>
                        <span className="text-[9px] font-mono text-white/55">7.4ms</span>
                      </div>
                      <p className="text-[10.5px] text-white/65 leading-relaxed">
                        Laptop scanners bypass mobile app stores and open your interactive desktop site immediately.
                      </p>
                      <div className="pt-1.5 border-t border-white/10 flex items-center justify-between">
                        <span className="text-[9.5px] font-mono text-[#34D399]">Widescreen Portal</span>
                        <div className="p-1 rounded-sm bg-white">
                          <MemoizedQRCode value="https://festival-summer.com/lineup-desktop" size={34} level="M" />
                        </div>
                      </div>
                    </div>

                    <div className="pt-1 border-t border-white/10 flex items-center justify-between text-[9px] font-mono text-white/45">
                      <span>Edge: Global Anycast</span>
                      <span>HTTP/2 307 Direct</span>
                    </div>
                  </div>
                </div>
                <div className="w-full max-w-[356px] h-3 bg-gradient-to-b from-[#2A2D28] to-[#151714] rounded-b-xl border-b border-x border-white/15 flex items-start justify-center">
                  <div className="w-14 h-1 bg-black/70 rounded-b" />
                </div>
              </div>
            )}
          </div>

          {/* Right 7 Cols: Interactive Controls, Live 307 Console & Real Routing Pillars */}
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between space-y-7">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <span className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[#2F6B4F] dark:text-[#34D399]">
                  Simulate Incoming Scan Device
                </span>
                <Tabs
                  value={simulatedDevice}
                  onValueChange={(val) => handleDeviceSwitch(val as 'ios' | 'android' | 'desktop')}
                >
                  <TabsList className="bg-[#F4F6F2] dark:bg-white/[0.05] border-[#11140F]/10 dark:border-white/10 h-auto p-1 flex-wrap justify-start">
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

              {/* Clean Live HTTP Resolution Card */}
              <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#11140F] dark:bg-[#080907] p-5 space-y-2.5 font-mono text-[12px] text-white">
                <div className="flex items-center justify-between text-white/50 text-[11px]">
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
                <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-white/45">
                  <span>Routing Latency: 7.4ms</span>
                  <span>TLS 1.3 · Zero Interstitials</span>
                </div>
              </div>
            </div>

            {/* 3 Real Implemented Routing Tools (Zero Hallucination) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#11140F]/10 dark:border-white/10">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-[13px] font-bold text-[#11140F] dark:text-white">
                  <Sparkles className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399]" />
                  <span>AI Rule Composer</span>
                </div>
                <p className="text-[12.5px] text-[#11140F]/65 dark:text-white/60 leading-relaxed">
                  Type routing logic in plain English and test it live in the built-in simulator before deploying.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-[13px] font-bold text-[#11140F] dark:text-white">
                  <Clock className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399]" />
                  <span>24/7 Dayparting</span>
                </div>
                <p className="text-[12.5px] text-[#11140F]/65 dark:text-white/60 leading-relaxed">
                  Automatically swap breakfast, lunch, happy hour, and weekend destinations by timezone.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-[13px] font-bold text-[#11140F] dark:text-white">
                  <FileSpreadsheet className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399]" />
                  <span>Bulk CSV Import</span>
                </div>
                <p className="text-[12.5px] text-[#11140F]/65 dark:text-white/60 leading-relaxed">
                  Upload spreadsheet lists to provision dozens of dynamic QR codes with labels in one pass.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
