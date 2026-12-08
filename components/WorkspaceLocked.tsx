'use client';

import { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Lock,
  QrCode,
  Compass,
  Link2,
} from 'lucide-react';
import AuthModal from './AuthModal';
import { APP_URL } from '@/lib/config';
import { playAudioClick } from '@/lib/theme';

const QR_PALETTES = [
  { color: '#11140F', label: 'Classic Onyx' },
  { color: '#2F6B4F', label: 'Forest Emerald' },
  { color: '#1E3A8A', label: 'Navy Blue' },
  { color: '#7C2D12', label: 'Deep Umber' },
];

export default function WorkspaceLocked() {
  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('signup');
  const [demoUrl, setDemoUrl] = useState('https://dynamicqr.dev/demo');
  const [qrColor, setQrColor] = useState('#11140F');

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.origin) {
      setDemoUrl(`${window.location.origin}/demo`);
    }
  }, []);

  const openAuth = (tab: 'login' | 'signup') => {
    playAudioClick();
    setAuthTab(tab);
    setAuthOpen(true);
  };

  return (
    <>
      <div className="w-full rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] shadow-sm overflow-hidden transition-colors duration-200">
        {/* Top Discovery Strip */}
        <div className="bg-[#F4F6F2] dark:bg-[#0D100C] border-b border-[#11140F]/10 dark:border-white/10 px-6 sm:px-8 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12.5px]">
          <div className="flex items-center gap-2 text-[#11140F]/70 dark:text-white/70">
            <Compass className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0" />
            <span>First time exploring DynamicQR? See all routing, studio, and storefront tools.</span>
          </div>
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              playAudioClick();
              window.location.hash = '#overview';
            }}
            className="font-semibold text-[#2F6B4F] dark:text-[#34D399] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>Explore Product Overview →</span>
          </a>
        </div>

        {/* Clean Editorial Header Band */}
        <div className="px-6 sm:px-10 py-7 sm:py-8 border-b border-[#11140F]/10 dark:border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-white dark:bg-[#11140F]">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-[11.5px] font-mono font-semibold uppercase tracking-wider text-[#2F6B4F] dark:text-[#34D399]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Interactive Demo Sandbox</span>
            </div>
            <h2
              className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#11140F] dark:text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Test generating a dynamic QR code live
            </h2>
            <p className="text-[14.5px] text-[#11140F]/65 dark:text-white/65 max-w-[58ch] leading-relaxed">
              Enter any destination URL to preview a high-contrast 300 DPI QR code immediately. Claim a free workspace to edit destinations anytime after printing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openAuth('signup')}
              className="rounded-full bg-[#34D399] hover:bg-[#29C58D] px-5 py-2.5 text-[13.5px] font-semibold text-[#080907] transition-colors inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <span>Sign Up Free (5 Links)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="rounded-full border border-[#11140F]/15 dark:border-white/15 bg-[#F4F6F2] dark:bg-white/[0.06] px-5 py-2.5 text-[13.5px] font-semibold text-[#11140F] dark:text-white hover:bg-[#EEF0EA] dark:hover:bg-white/12 transition-colors cursor-pointer"
            >
              Log In
            </button>
          </div>
        </div>

        {/* Wide Split Sandbox Body */}
        <div className="p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center bg-[#FAFBFA] dark:bg-[#0B0D0A]">
          {/* Left 7 Cols: Input, Color Selector, Callout & CTAs */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-2">
              <label
                htmlFor="sandbox-destination-url"
                className="block text-[13px] font-semibold text-[#11140F] dark:text-white"
              >
                Destination URL to Preview
              </label>
              <div className="relative flex items-center">
                <Link2 className="w-4 h-4 text-[#11140F]/40 dark:text-white/40 absolute left-3.5 pointer-events-none" />
                <input
                  id="sandbox-destination-url"
                  type="url"
                  value={demoUrl}
                  onChange={(e) => setDemoUrl(e.target.value)}
                  placeholder="https://yourbrand.com/spring-sale"
                  className="w-full rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#11140F] pl-10 pr-4 py-3 text-[14px] outline-none focus:border-[#2F6B4F] dark:focus:border-[#34D399] focus:ring-2 focus:ring-[#34D399]/20 transition-all font-mono text-[#11140F] dark:text-white placeholder:text-[#11140F]/40 dark:placeholder:text-white/40"
                />
              </div>
              <p className="text-[12.5px] text-[#11140F]/55 dark:text-white/55">
                Try pasting your website, Instagram, storefront menu, or PDF link to watch the QR matrix update live.
              </p>
            </div>

            {/* Contrast Color Scheme */}
            <div className="space-y-2.5">
              <span className="block text-[12.5px] font-semibold text-[#11140F]/75 dark:text-white/75">
                Contrast Color Scheme
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {QR_PALETTES.map((item) => {
                  const active = qrColor === item.color;
                  return (
                    <button
                      key={item.color}
                      type="button"
                      onClick={() => {
                        playAudioClick();
                        setQrColor(item.color);
                      }}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-[12.5px] transition-all cursor-pointer ${
                        active
                          ? 'border-[#2F6B4F] dark:border-[#34D399] bg-white dark:bg-[#161B13] font-semibold text-[#11140F] dark:text-white shadow-2xs'
                          : 'border-[#11140F]/10 dark:border-white/10 bg-white/60 dark:bg-white/[0.04] text-[#11140F]/65 dark:text-white/65 hover:bg-white dark:hover:bg-white/[0.08]'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0 ring-1 ring-black/10"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Clean Architectural Callout */}
            <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-[13px] font-bold text-[#11140F] dark:text-white">
                <Lock className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0" />
                <span>Why dynamic routing matters before you print</span>
              </div>
              <p className="text-[13px] leading-relaxed text-[#11140F]/65 dark:text-white/65">
                Static QR codes permanently hardcode the raw URL into the pattern. If a campaign ends or a menu moves, every printed flyer breaks.
              </p>
              <div className="pt-1 flex items-center gap-1.5 text-[12.5px] font-semibold text-[#2F6B4F] dark:text-[#34D399]">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>With DynamicQR: Print once, update destinations in 1 second.</span>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={() => openAuth('signup')}
                className="rounded-full bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#080907] px-6 py-3 text-[14px] font-semibold hover:bg-[#23281F] dark:hover:bg-[#29C58D] transition-colors inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#34D399] dark:text-[#080907]" />
                <span>Claim 5 Free Dynamic Links</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => openAuth('login')}
                className="rounded-full border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.05] px-5 py-3 text-[14px] font-medium text-[#11140F] dark:text-white hover:bg-[#EEF0EA] dark:hover:bg-white/10 transition-colors text-center cursor-pointer"
              >
                Sign In to Existing Account
              </button>
            </div>
            <p className="text-[12px] text-[#11140F]/50 dark:text-white/50 text-center sm:text-left">
              No credit card required · Free forever plan available.
            </p>
          </div>

          {/* Right 5 Cols: Clean Scannable QR Preview Pedestal */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-8 sm:p-10 space-y-5 shadow-xs text-center">
            <div className="p-4 rounded-2xl border border-[#11140F]/10 bg-white shadow-sm inline-block">
              <QRCodeSVG
                value={demoUrl || APP_URL}
                size={210}
                fgColor={qrColor}
                bgColor="#FFFFFF"
                level="H"
                includeMargin={true}
              />
            </div>

            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-mono font-semibold text-[#2F6B4F] dark:text-[#34D399]">
                <QrCode className="w-3.5 h-3.5" />
                <span>Live Scannable Demo</span>
              </span>
              <p className="text-[12.5px] text-[#11140F]/60 dark:text-white/60 max-w-[28ch] mx-auto">
                Point your phone camera at this screen to test scan right now.
              </p>
            </div>
          </div>
        </div>
      </div>

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        defaultTab={authTab}
      />
    </>
  );
}
