'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { FluidReveal } from '@/components/motion/FluidReveal';
import { playAudioClick } from '@/lib/theme';

interface ClosingCtaSectionProps {
  onOpenWorkspace: () => void;
}

export default function ClosingCtaSection({ onOpenWorkspace }: ClosingCtaSectionProps) {
  const [cursor, setCursor] = useState({ x: 50, y: 50, active: false, hue: 162 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    // Dynamically shift hue continuously across emerald -> teal -> cyan -> lime-mint as cursor moves
    const hue = Math.round(128 + (xPct / 100) * 76 + (yPct / 100) * 24);
    setCursor({ x: xPct, y: yPct, active: true, hue });
  };

  return (
    <section className="pt-4 lg:pt-6 pb-12 lg:pb-16 px-4 sm:px-6 md:px-10 max-w-[1380px] mx-auto font-sans">
      <div
        onMouseMove={handleMouseMove}
        onMouseEnter={() => setCursor((prev) => ({ ...prev, active: true }))}
        onMouseLeave={() => setCursor((prev) => ({ ...prev, active: false }))}
        className="relative rounded-3xl border border-[#007A52]/20 dark:border-[#00E9A3]/20 bg-gradient-to-br from-[#E4F7F0] via-white to-[#EEF5F2] dark:from-[#071510] dark:via-[#0A0E0C] dark:to-[#060908] p-10 sm:p-14 lg:p-20 text-center overflow-hidden shadow-sm transition-shadow duration-300"
      >
        {/* Dynamic Mouse-Following Hue-Shifting Spotlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: cursor.active ? 1 : 0,
            background: `radial-gradient(520px circle at ${cursor.x}% ${cursor.y}%, hsla(${cursor.hue}, 82%, 52%, 0.28), hsla(${(cursor.hue + 32) % 360}, 78%, 48%, 0.12) 42%, transparent 72%)`,
          }}
        />

        {/* Dynamic Mouse-Following Crisp Ring / Border Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-3xl transition-opacity duration-300"
          style={{
            opacity: cursor.active ? 1 : 0,
            boxShadow: `inset 0 0 0 1.5px hsla(${cursor.hue}, 80%, 54%, 0.45)`,
          }}
        />

        <div className="relative z-10 max-w-2xl mx-auto space-y-5">
          <FluidReveal preset="blurRise" threshold={0.2}>
            <h2
              className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-[-0.03em] text-[#11140F] dark:text-white leading-[1.08]"
              style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
            >
              Print once. Keep every link alive forever.
            </h2>
          </FluidReveal>
          <FluidReveal preset="fade" delayMs={100} threshold={0.2}>
            <p className="text-[15.5px] sm:text-[17px] text-[#11140F]/70 dark:text-white/70 max-w-[46ch] mx-auto leading-relaxed">
              Create up to 5 dynamic QR codes on our Free plan right now—complete with live analytics, hosted pages, and 300 DPI vector exports.
            </p>
          </FluidReveal>

          <FluidReveal preset="springBloom" delayMs={180} threshold={0.2}>
          <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                playAudioClick();
                onOpenWorkspace();
              }}
              className="group inline-flex items-center justify-center gap-2 rounded-lg bg-[#00E9A3] hover:bg-[#34D59A] text-[#05120C] font-semibold text-[14.5px] tracking-[-0.01em] px-7 py-3.5 border border-[#00C489]/60 shadow-[0_1px_0_rgba(255,255,255,0.45)_inset,0_10px_28px_-8px_rgba(0,233,163,0.55)] hover:shadow-[0_1px_0_rgba(255,255,255,0.6)_inset,0_14px_34px_-6px_rgba(0,233,163,0.7)] transition-all duration-200 cursor-pointer"
            >
              <span>Launch Your Workspace</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>

            <Link
              href="/pricing"
              onClick={() => playAudioClick()}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0A0F0D] dark:bg-white/[0.06] text-[#E4F1EB] hover:bg-[#141E1A] dark:hover:bg-white/[0.12] border border-[#0A0F0D]/20 dark:border-white/15 font-semibold text-[14.5px] tracking-[-0.01em] px-7 py-3.5 transition-all duration-200"
            >
              <span>View Pricing Plans</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
          </FluidReveal>
        </div>
      </div>
    </section>
  );
}
