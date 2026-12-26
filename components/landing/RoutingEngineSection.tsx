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
import { FluidReveal } from '@/components/motion/FluidReveal';
import { playAudioClick } from '@/lib/theme';

const MemoizedQRCode = memo(function MemoizedQRCode({
  value,
  size,
  level = 'H',
  className,
}: {
  value: string;
  size: number;
  level?: 'L' | 'M' | 'Q' | 'H';
  className?: string;
}) {
  return (
    <QRCodeSVG
      value={value}
      size={size}
      level={level}
      fgColor="#11140F"
      includeMargin={false}
      className={className}
    />
  );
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
      className="py-10 lg:py-14 px-4 sm:px-6 md:px-8 max-w-[1120px] mx-auto font-sans"
    >
      {/* Editorial Two-Tone Chapter Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-10 items-end mb-9">
        <FluidReveal preset="blurRise" threshold={0.15} className="lg:col-span-8 space-y-2.5">
          <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-[0.14em] text-[#007A52] dark:text-[#00E9A3]">
            <span className="text-[#11140F]/35 dark:text-white/35">01</span>
            <span aria-hidden="true" className="text-[#11140F]/25 dark:text-white/25">/</span>
            <Zap className="w-3.5 h-3.5" />
            <span>Dynamic Routing Engine</span>
          </div>
          <h2
            className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.08] text-[#11140F] dark:text-white"
            style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
          >
            One printed QR code.{' '}
            <span className="text-[#11140F]/45 dark:text-white/45 font-semibold">
              Adaptive destinations in under 10ms.
            </span>
          </h2>
        </FluidReveal>

        <FluidReveal preset="glideLeft" delayMs={90} threshold={0.15} className="lg:col-span-4">
          <p className="text-[14px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
            Every link uses a permanent shortcode (<code className="font-mono text-[12.5px] text-[#007A52] dark:text-[#00E9A3]">/id/code</code>) backed by HTTP 307 edge routing—edit targets anytime or compile rules with AI.
          </p>
        </FluidReveal>
      </div>

      {/* Borderless Hardware + Rule Evaluation Stage (Left anchored at top, Right spans full natural height) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left 6 Cols: Transparent Real Hardware Cutouts Floating Directly on Surface from Top */}
        <FluidReveal
          preset="springBloom"
          delayMs={100}
          threshold={0.12}
          className="lg:col-span-6"
          innerClassName="p-0 flex items-start justify-center relative"
        >
          {/* 1. REAL APPLE iPHONE 16 PRO CUTOUT + LIVE iOS 18 SCREEN */}
          {simulatedDevice === 'ios' && (
            <div
              className="relative w-[245px] sm:w-[272px] lg:w-[288px] select-none drop-shadow-[0_26px_46px_rgba(0,0,0,0.48)]"
              style={{ aspectRatio: '425 / 860' }}
            >
                <img
                  src="/images/mock-iphone.png"
                  alt="Apple iPhone 16 Pro Natural Titanium"
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                />

                {/* Pixel-locked OLED viewport inside real iPhone glass bezel */}
                <div
                  className="absolute overflow-hidden flex flex-col justify-between text-white"
                  style={{
                    left: '6.8%',
                    top: '3.1%',
                    width: '86.4%',
                    height: '91.6%',
                    borderRadius: '11.5% / 5.5%',
                    background:
                      'radial-gradient(circle at 25% 20%, rgba(16, 185, 129, 0.34), transparent 55%), radial-gradient(circle at 80% 75%, rgba(245, 158, 11, 0.25), transparent 55%), linear-gradient(180deg, #0D1311 0%, #070908 100%)',
                  }}
                >
                  <div className="pointer-events-none absolute inset-0 opacity-30 bg-[radial-gradient(#34D399_1px,transparent_1px)] [background-size:12px_12px]" />

                  {/* iOS Status Bar + Dynamic Island */}
                  <div className="relative z-10 flex items-center justify-between px-3.5 pt-2.5 text-[9px] font-semibold tracking-tight">
                    <span>9:41</span>
                    <div className="w-[34%] h-[15px] rounded-full bg-black border border-white/10 flex items-center justify-end pr-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#1B2542]" />
                    </div>
                    <div className="flex items-center gap-0.5">
                      <Signal className="w-2.5 h-2.5" />
                      <Wifi className="w-2.5 h-2.5" />
                      <Battery className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {/* Frosted iOS Safari / App Store Toast */}
                  <div className="relative z-10 mx-2.5 mt-2 rounded-2xl bg-white/[0.14] backdrop-blur-md border border-white/20 p-2 flex items-center gap-2 shadow-lg">
                    <div className="w-6 h-6 rounded-lg bg-[#0A84FF] flex items-center justify-center shrink-0">
                      <ExternalLink className="w-3 h-3 text-white" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[7.5px] text-white/75 leading-none">App Store · 7.4ms</div>
                      <div className="text-[9.5px] font-bold text-white truncate mt-0.5">Festival Guide</div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[#0A84FF] text-[7.5px] font-bold">
                      OPEN
                    </span>
                  </div>

                  {/* Live Camera Viewfinder Reticle */}
                  <div className="relative z-10 my-auto flex flex-col items-center justify-center px-3">
                    <div className="relative p-3">
                      <div className="absolute top-0 left-0 w-3.5 h-3.5 border-t-2 border-l-2 border-[#FFD60A] rounded-tl" />
                      <div className="absolute top-0 right-0 w-3.5 h-3.5 border-t-2 border-r-2 border-[#FFD60A] rounded-tr" />
                      <div className="absolute bottom-0 left-0 w-3.5 h-3.5 border-b-2 border-l-2 border-[#FFD60A] rounded-bl" />
                      <div className="absolute bottom-0 right-0 w-3.5 h-3.5 border-b-2 border-r-2 border-[#FFD60A] rounded-br" />

                      <div className="relative p-2 rounded-xl bg-white shadow-xl">
                        <MemoizedQRCode value="https://apps.apple.com/app/festival-guide/id8921" size={94} />
                        <div className="absolute inset-x-1.5 h-[1.5px] bg-gradient-to-r from-transparent via-[#34D399] to-transparent shadow-[0_0_6px_#34d399] animate-pulse top-1/2 -translate-y-1/2" />
                      </div>
                    </div>
                    <div className="mt-1.5 px-2.5 py-0.5 rounded-full bg-[#FFD60A] text-[#080907] text-[8.5px] font-bold shadow-md">
                      apps.apple.com ↗
                    </div>
                  </div>

                  {/* iOS Camera Zoom + Shutter Footer */}
                  <div className="relative z-10 px-2.5 pb-2 space-y-2">
                    <div className="flex items-center justify-center gap-2.5 text-[7px] font-mono text-white/75">
                      <span>0.5</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-white/15 text-[#FFD60A] font-bold">1×</span>
                      <span>2</span>
                    </div>
                    <div className="flex items-center justify-between px-3">
                      <div className="w-6 h-6 rounded-md bg-white/15 border border-white/20" />
                      <div className="w-9 h-9 rounded-full border-2 border-white flex items-center justify-center">
                        <div className="w-7 h-7 rounded-full bg-white" />
                      </div>
                      <div className="w-6 h-6 rounded-full bg-white/15 flex items-center justify-center">
                        <Smartphone className="w-3 h-3 text-white/80" />
                      </div>
                    </div>
                    <div className="w-16 h-[3px] bg-white/60 rounded-full mx-auto" />
                  </div>
                </div>
              </div>
            )}

            {/* 2. REAL GOOGLE PIXEL 9 PRO CUTOUT + LIVE ANDROID 15 / LENS SCREEN */}
            {simulatedDevice === 'android' && (
              <div
                className="relative w-[242px] sm:w-[268px] lg:w-[284px] select-none drop-shadow-[0_26px_46px_rgba(0,0,0,0.48)]"
                style={{ aspectRatio: '416 / 858' }}
              >
                <img
                  src="/images/mock-pixel.png"
                  alt="Google Pixel 9 Pro Aluminum"
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                />

                {/* Pixel-locked LTPO OLED display inside real Pixel bezel */}
                <div
                  className="absolute overflow-hidden flex flex-col justify-between text-white"
                  style={{
                    left: '6.8%',
                    top: '3.3%',
                    width: '86.0%',
                    height: '91.2%',
                    borderRadius: '8.5% / 4.2%',
                    background:
                      'radial-gradient(circle at 75% 22%, rgba(52, 211, 153, 0.28), transparent 55%), radial-gradient(circle at 20% 80%, rgba(56, 189, 248, 0.22), transparent 55%), linear-gradient(180deg, #101417 0%, #090C0E 100%)',
                  }}
                >
                  {/* Pixel Status Bar + Centered Hole-Punch Dot */}
                  <div className="relative z-10 flex items-center justify-between px-3 pt-2.5 text-[9px] font-medium">
                    <span>9:41</span>
                    <div className="w-3 h-3 rounded-full bg-black border border-white/15 flex items-center justify-center">
                      <span className="w-1 h-1 rounded-full bg-sky-400/50" />
                    </div>
                    <div className="flex items-center gap-0.5">
                      <Signal className="w-2.5 h-2.5" />
                      <Wifi className="w-2.5 h-2.5" />
                      <Battery className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {/* Material You Google Play Toast */}
                  <div className="relative z-10 mx-2.5 mt-2 rounded-2xl bg-[#1D2822]/90 backdrop-blur-md border border-[#34D399]/30 p-2 flex items-center gap-2 shadow-lg">
                    <div className="w-6 h-6 rounded-full bg-[#34D399] text-[#08150E] flex items-center justify-center shrink-0">
                      <Play className="w-3 h-3 fill-current" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[7.5px] text-[#A8DAB5] leading-none">Google Play · 7.2ms</div>
                      <div className="text-[9.5px] font-bold text-white truncate mt-0.5">play.google.com</div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[#C4EED0] text-[#072711] text-[7.5px] font-bold shrink-0">
                      Install
                    </span>
                  </div>

                  {/* Google Lens Rounded Reticle */}
                  <div className="relative z-10 my-auto flex flex-col items-center justify-center px-3">
                    <div className="relative p-3">
                      <div className="absolute top-0 left-0 w-3.5 h-3.5 border-t-2 border-l-2 border-white/90 rounded-tl-md" />
                      <div className="absolute top-0 right-0 w-3.5 h-3.5 border-t-2 border-r-2 border-white/90 rounded-tr-md" />
                      <div className="absolute bottom-0 left-0 w-3.5 h-3.5 border-b-2 border-l-2 border-white/90 rounded-bl-md" />
                      <div className="absolute bottom-0 right-0 w-3.5 h-3.5 border-b-2 border-r-2 border-white/90 rounded-br-md" />

                      <div className="relative p-2 rounded-xl bg-white shadow-xl">
                        <MemoizedQRCode value="https://play.google.com/store/apps/details?id=festival.guide" size={94} />
                        <div className="absolute inset-x-1.5 h-[1.5px] bg-gradient-to-r from-transparent via-[#34D399] to-transparent shadow-[0_0_6px_#34d399] animate-pulse top-1/2 -translate-y-1/2" />
                      </div>
                    </div>

                    <div className="mt-1.5 px-2.5 py-0.5 rounded-full bg-[#1C2127] border border-white/20 text-[#34D399] text-[8.5px] font-mono font-semibold">
                      Google Lens · Android 307
                    </div>
                  </div>

                  {/* Pixel Camera Bottom Mode Pills */}
                  <div className="relative z-10 px-2.5 pb-2 space-y-2">
                    <div className="flex items-center justify-center gap-2.5 text-[7px] text-white/75 font-medium">
                      <span>Night</span>
                      <span className="px-2 py-0.5 rounded-full bg-white/15 text-white font-semibold">Lens</span>
                      <span>Video</span>
                    </div>
                    <div className="flex items-center justify-between px-3">
                      <div className="w-6 h-6 rounded-full bg-white/15" />
                      <div className="w-9 h-9 rounded-full border-2 border-[#34D399] flex items-center justify-center">
                        <div className="w-7 h-7 rounded-full bg-white" />
                      </div>
                      <div className="w-6 h-6 rounded-full bg-white/15 flex items-center justify-center">
                        <Smartphone className="w-3 h-3 text-white/80" />
                      </div>
                    </div>
                    <div className="w-12 h-[2.5px] bg-white/55 rounded-full mx-auto" />
                  </div>
                </div>
              </div>
            )}

            {/* 3. REAL APPLE MACBOOK PRO CUTOUT + LIVE macOS SAFARI WEB HUB */}
            {simulatedDevice === 'desktop' && (
              <div
                className="relative w-full max-w-[540px] select-none drop-shadow-[0_26px_46px_rgba(0,0,0,0.48)]"
                style={{ aspectRatio: '801 / 558' }}
              >
                <img
                  src="/images/mock-macbook.png"
                  alt="Apple MacBook Pro Space Black"
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                />

                {/* Pixel-locked 16:10 Liquid Retina screen inside MacBook bezel */}
                <div
                  className="absolute overflow-hidden flex flex-col justify-between text-white bg-[#0B0D0A]"
                  style={{
                    left: '13.7%',
                    top: '3.8%',
                    width: '73.0%',
                    height: '64.8%',
                    borderRadius: '6px',
                  }}
                >
                  {/* macOS Menu Bar + Hardware Notch */}
                  <div className="h-3 sm:h-4 bg-[#121511] border-b border-white/10 px-2 sm:px-2.5 flex items-center justify-between text-[5.5px] sm:text-[7px] text-white/80 relative shrink-0">
                    <div className="flex items-center gap-1.5 sm:gap-2 font-semibold">
                      <span></span>
                      <span className="text-white">Safari</span>
                      <span className="opacity-60">File</span>
                      <span className="opacity-60">View</span>
                    </div>
                    <div className="w-6 sm:w-8 h-2 sm:h-2.5 bg-black rounded-b-sm" />
                    <div className="flex items-center gap-1 font-mono">
                      <Wifi className="w-1.5 h-1.5 sm:w-2 sm:h-2" />
                      <span>9:41 AM</span>
                    </div>
                  </div>

                  {/* Safari Address Toolbar */}
                  <div className="px-2 sm:px-2.5 py-0.5 sm:py-1 bg-[#181B16] border-b border-white/10 flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                      <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#FF5F56]" />
                      <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#FFBD2E]" />
                      <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#27C93F]" />
                    </div>
                    <div className="flex-1 rounded bg-black/55 border border-white/10 px-1.5 sm:px-2 py-0.5 flex items-center gap-1 text-[6px] sm:text-[7.5px] font-mono min-w-0">
                      <Lock className="w-2 h-2 sm:w-2.5 sm:h-2.5 text-[#34D399] shrink-0" />
                      <span className="text-white/85 truncate">festival-summer.com/lineup-desktop</span>
                      <span className="ml-auto text-[5.5px] sm:text-[6.5px] text-[#34D399] bg-[#34D399]/15 px-1 rounded font-bold shrink-0">
                        307
                      </span>
                    </div>
                  </div>

                  {/* Real Live Desktop Web Portal Content */}
                  <div className="flex-1 p-2 sm:p-4 grid grid-cols-12 gap-2 items-center bg-gradient-to-br from-[#101913] via-[#0B0E0C] to-[#080907] min-h-0">
                    <div className="col-span-8 space-y-1 sm:space-y-1.5 min-w-0">
                      <div className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-[#34D399]/15 text-[#34D399] text-[5.5px] sm:text-[6.5px] font-mono font-bold uppercase">
                        <Globe2 className="w-2 h-2 sm:w-2.5 sm:h-2.5 shrink-0" />
                        <span className="truncate">Desktop Portal · 7.4ms</span>
                      </div>
                      <h4 className="text-[9.5px] sm:text-[13.5px] font-extrabold text-white leading-tight truncate">
                        Summer Festival 2026
                      </h4>
                      <p className="text-[6.5px] sm:text-[8.5px] text-white/65 leading-snug line-clamp-2">
                        Full lineup schedule, VIP wristbands &amp; venue map routed straight to desktop browsers.
                      </p>
                      <div className="flex items-center gap-1 sm:gap-1.5 pt-0.5 flex-wrap">
                        <span className="px-1.5 sm:px-2 py-0.5 rounded bg-[#34D399] text-[#080907] text-[6px] sm:text-[7.5px] font-bold">
                          Main Stage 8PM
                        </span>
                        <span className="px-1.5 sm:px-2 py-0.5 rounded bg-white/10 text-white/80 text-[6px] sm:text-[7.5px] font-medium">
                          VIP Tickets →
                        </span>
                      </div>
                    </div>

                    <div className="col-span-4 flex flex-col items-center justify-center p-1.5 sm:p-2 rounded-md sm:rounded-lg bg-white text-center shadow-md">
                      <div className="w-9 sm:w-14 aspect-square">
                        <MemoizedQRCode
                          value="https://festival-summer.com/lineup-desktop"
                          size={58}
                          level="M"
                          className="w-full h-full"
                        />
                      </div>
                      <span className="text-[5px] sm:text-[6.5px] font-mono text-[#11140F]/70 mt-0.5 sm:mt-1 font-semibold truncate max-w-full">
                        Sync to Phone
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
        </FluidReveal>

        {/* Right 6 Cols: Sticky within #routing on desktop — Compact Controls, Live 307 Console & Concise Routing Capabilities */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 lg:self-start p-0 flex flex-col gap-5">
          <FluidReveal preset="glideLeft" delayMs={120} threshold={0.12}>
          <div className="space-y-2.5 flex flex-col items-center lg:items-start text-center lg:text-left">
            <span className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[#007A52] dark:text-[#00E9A3] block">
              Simulate Incoming Scan Device
            </span>
            <Tabs
              value={simulatedDevice}
              onValueChange={(val) => handleDeviceSwitch(val as 'ios' | 'android' | 'desktop')}
              className="w-full items-center lg:items-start"
            >
              <TabsList className="w-fit max-w-full bg-[#EFECE6] dark:bg-[#161914] border-0 h-auto p-1 inline-flex flex-wrap sm:flex-nowrap items-center justify-center gap-0.5 sm:gap-1 rounded-full">
                <TabsTrigger value="ios" className="text-[11.5px] sm:text-xs px-3 sm:px-3.5 py-1.5 rounded-full whitespace-nowrap">
                  iPhone 16 Pro
                </TabsTrigger>
                <TabsTrigger value="android" className="text-[11.5px] sm:text-xs px-3 sm:px-3.5 py-1.5 rounded-full whitespace-nowrap">
                  Pixel 9 Pro
                </TabsTrigger>
                <TabsTrigger value="desktop" className="text-[11.5px] sm:text-xs px-3 sm:px-3.5 py-1.5 rounded-full whitespace-nowrap">
                  MacBook Pro
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          </FluidReveal>

          {/* Clean Borderless Live HTTP Resolution Card */}
          <FluidReveal preset="curtainReveal" delayMs={200} threshold={0.12}>
          <div className="rounded-2xl bg-[#11140F] dark:bg-[#141713] p-4 sm:p-5 space-y-2.5 font-mono text-[12px] text-white">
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
          </FluidReveal>

          {/* 3 Compact Routing Capabilities (No borders, concise copy) */}
          <FluidReveal preset="blurRise" delayMs={260} threshold={0.12}>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 pt-1">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[12px] sm:text-[12.5px] font-bold text-[#11140F] dark:text-white">
                <Sparkles className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3] shrink-0" />
                <span>AI Rule Composer</span>
              </div>
              <p className="text-[11.5px] text-[#11140F]/60 dark:text-white/55 leading-snug">
                Plain-English routing rules.
              </p>
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-[12px] sm:text-[12.5px] font-bold text-[#11140F] dark:text-white">
                <Clock className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3] shrink-0" />
                <span>24/7 Dayparting</span>
              </div>
              <p className="text-[11.5px] text-[#11140F]/60 dark:text-white/55 leading-snug">
                Time-window link swaps.
              </p>
            </div>

            <div className="col-span-2 sm:col-span-1 space-y-1">
              <div className="flex items-center gap-1.5 text-[12px] sm:text-[12.5px] font-bold text-[#11140F] dark:text-white">
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3] shrink-0" />
                <span>Bulk CSV Import</span>
              </div>
              <p className="text-[11.5px] text-[#11140F]/60 dark:text-white/55 leading-snug">
                Batch provision QR fleets.
              </p>
            </div>
          </div>
          </FluidReveal>
        </div>
      </div>
    </section>
  );
}
