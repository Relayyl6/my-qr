'use client';

import { useState, useEffect } from 'react';
import { ArrowRight, QrCode, Check, Link2 } from 'lucide-react';
import AuthModal from './AuthModal';
import StyledQrCode from './StyledQrCode';
import { savePendingDraft, loadPendingDraft } from '@/lib/drafts';
import { playAudioClick } from '@/lib/theme';

const QR_PALETTES = [
  { color: '#11140F', label: 'Onyx' },
  { color: '#2F6B4F', label: 'Emerald' },
  { color: '#1E3A8A', label: 'Navy' },
  { color: '#7C2D12', label: 'Umber' },
];

export default function WorkspaceLocked() {
  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('signup');
  const [destinationUrl, setDestinationUrl] = useState('https://example.com');
  const [shortCode, setShortCode] = useState('');
  const [label, setLabel] = useState('');
  const [qrColor, setQrColor] = useState('#11140F');
  const [draftStarted, setDraftStarted] = useState(false);

  useEffect(() => {
    const existing = loadPendingDraft<{
      destinationUrl?: string;
      shortCode?: string;
      label?: string;
      qrColor?: string;
    }>('qr_link');
    if (existing?.payload) {
      if (existing.payload.destinationUrl) setDestinationUrl(existing.payload.destinationUrl);
      if (existing.payload.shortCode) setShortCode(existing.payload.shortCode);
      if (existing.payload.label) setLabel(existing.payload.label);
      if (existing.payload.qrColor) setQrColor(existing.payload.qrColor);
      setDraftStarted(true);
    }
  }, []);

  const persistDraft = (overrides?: Partial<{ destinationUrl: string; shortCode: string; label: string; qrColor: string }>) => {
    savePendingDraft({
      tool: 'qr_link',
      section: 'links',
      payload: {
        destinationUrl: overrides?.destinationUrl ?? destinationUrl,
        shortCode: overrides?.shortCode ?? shortCode,
        label: overrides?.label ?? label,
        qrColor: overrides?.qrColor ?? qrColor,
      },
    });
  };

  const handleStartDraft = (e: React.FormEvent) => {
    e.preventDefault();
    playAudioClick();
    persistDraft();
    setDraftStarted(true);
  };

  const openAuth = (tab: 'login' | 'signup') => {
    playAudioClick();
    persistDraft();
    setAuthTab(tab);
    setAuthOpen(true);
  };

  return (
    <>
      <section className="w-full max-w-[980px] mx-auto rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] shadow-sm overflow-hidden">
        <div className="p-6 sm:p-10 md:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Primary Focus Column */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-2.5">
              <h2
                className="text-2xl sm:text-4xl font-bold tracking-[-0.03em] text-[#11140F] dark:text-white leading-[1.12]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Create dynamic QR codes you can edit anytime
              </h2>
              <p className="text-[14.5px] sm:text-[15.5px] text-[#11140F]/65 dark:text-white/65 max-w-[46ch] leading-relaxed">
                Start building a draft right now. Sign in only when you are ready to keep it across devices or publish.
              </p>
            </div>

            <form onSubmit={handleStartDraft} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="locked-draft-url"
                  className="block text-[12.5px] font-medium text-[#11140F]/70 dark:text-white/70"
                >
                  Destination URL
                </label>
                <div className="relative flex items-center">
                  <Link2 className="w-4 h-4 text-[#11140F]/40 dark:text-white/40 absolute left-3.5 pointer-events-none" />
                  <input
                    id="locked-draft-url"
                    type="url"
                    required
                    value={destinationUrl}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDestinationUrl(val);
                      persistDraft({ destinationUrl: val });
                    }}
                    placeholder="https://yourbrand.com"
                    className="w-full rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F9FAF8] dark:bg-white/[0.04] pl-10 pr-4 py-3 min-h-[44px] text-[14px] text-[#11140F] dark:text-white outline-none focus:border-[#2F6B4F] dark:focus:border-[#34D399]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="locked-draft-code"
                    className="block text-[12px] font-medium text-[#11140F]/65 dark:text-white/65 mb-1"
                  >
                    Custom slug (optional)
                  </label>
                  <input
                    id="locked-draft-code"
                    type="text"
                    value={shortCode}
                    onChange={(e) => {
                      const clean = e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, '');
                      setShortCode(clean);
                      persistDraft({ shortCode: clean });
                    }}
                    placeholder="spring-launch"
                    className="w-full rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F9FAF8] dark:bg-white/[0.04] px-3.5 py-2.5 min-h-[44px] text-[13.5px] font-mono text-[#11140F] dark:text-white outline-none focus:border-[#2F6B4F] dark:focus:border-[#34D399]"
                  />
                </div>

                <div>
                  <span className="block text-[12px] font-medium text-[#11140F]/65 dark:text-white/65 mb-1">
                    QR Color
                  </span>
                  <div className="flex items-center gap-2 min-h-[44px]">
                    {QR_PALETTES.map((item) => {
                      const active = qrColor === item.color;
                      return (
                        <button
                          key={item.color}
                          type="button"
                          onClick={() => {
                            playAudioClick();
                            setQrColor(item.color);
                            persistDraft({ qrColor: item.color });
                          }}
                          className={`min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                            active
                              ? 'border-[#2F6B4F] dark:border-[#34D399] ring-2 ring-[#34D399]/25 bg-white dark:bg-white/10'
                              : 'border-[#11140F]/12 dark:border-white/12 bg-white dark:bg-white/[0.04]'
                          }`}
                          aria-label={item.label}
                          title={item.label}
                        >
                          <span
                            className="w-4 h-4 rounded-full ring-1 ring-black/10"
                            style={{ backgroundColor: item.color }}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                {!draftStarted ? (
                  <button
                    type="submit"
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#080907] px-6 py-3 text-[14px] font-semibold hover:bg-[#24553E] dark:hover:bg-[#29C58D] transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                  >
                    <span>Start Draft</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openAuth('signup')}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#080907] px-6 py-3 text-[14px] font-semibold hover:bg-[#23281F] dark:hover:bg-[#29C58D] transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                  >
                    <span>Sign in to Keep &amp; Publish</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                )}

                {draftStarted && (
                  <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#2F6B4F] dark:text-[#34D399]">
                    <Check className="w-4 h-4" />
                    <span>Draft saved in browser</span>
                  </span>
                )}
              </div>
            </form>

            {/* Tucked-away secondary links */}
            <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] text-[#11140F]/55 dark:text-white/55 border-t border-[#11140F]/8 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => openAuth('login')}
                className="min-h-[44px] inline-flex items-center font-medium hover:text-[#11140F] dark:hover:text-white transition-colors cursor-pointer"
              >
                Already have an account? Sign in
              </button>
              <a
                href="#overview"
                onClick={(e) => {
                  e.preventDefault();
                  playAudioClick();
                  window.location.hash = '#overview';
                }}
                className="min-h-[44px] inline-flex items-center font-medium hover:text-[#11140F] dark:hover:text-white transition-colors cursor-pointer"
              >
                Explore product tour →
              </a>
            </div>
          </div>

          {/* Protected Draft Preview Pedestal */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#F9FAF8] dark:bg-[#0D100C] p-6 sm:p-8 space-y-4 text-center">
            <div className="p-4 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white shadow-xs inline-block">
              <StyledQrCode
                value={destinationUrl || 'https://example.com'}
                size={196}
                fgColor={qrColor}
                bgColor="#FFFFFF"
                level="M"
                includeMargin={true}
                isPreviewProtected={true}
              />
            </div>

            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-mono font-semibold text-[#2F6B4F] dark:text-[#34D399]">
                <QrCode className="w-3.5 h-3.5" />
                <span>Draft Preview</span>
              </span>
              <p className="text-[12px] text-[#11140F]/55 dark:text-white/55 max-w-[26ch] mx-auto">
                Publish after signing in to activate your live scannable destination.
              </p>
            </div>
          </div>
        </div>
      </section>

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        defaultTab={authTab}
      />
    </>
  );
}
