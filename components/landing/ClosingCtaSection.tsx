'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { playAudioClick } from '@/lib/theme';

interface ClosingCtaSectionProps {
  onOpenWorkspace: () => void;
}

export default function ClosingCtaSection({ onOpenWorkspace }: ClosingCtaSectionProps) {
  const [cursor, setCursor] = useState({ x: 50, y: 50, active: false, hue: 152 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    // Dynamically shift hue continuously across emerald -> teal -> cyan -> lime-mint as cursor moves
    const hue = Math.round(128 + (xPct / 100) * 76 + (yPct / 100) * 24);
    setCursor({ x: xPct, y: yPct, active: true, hue });
  };

  return (
    <section className="py-16 lg:py-24 px-4 sm:px-6 md:px-10 max-w-[1380px] mx-auto border-t border-[#11140F]/10 dark:border-white/10 font-sans">
      <div
        onMouseMove={handleMouseMove}
        onMouseEnter={() => setCursor((prev) => ({ ...prev, active: true }))}
        onMouseLeave={() => setCursor((prev) => ({ ...prev, active: false }))}
        className="relative rounded-3xl border border-[#11140F]/15 dark:border-white/15 bg-gradient-to-br from-[#E7F3EC] via-white to-[#EEF0EA] dark:from-[#101812] dark:via-[#11140F] dark:to-[#0A0D09] p-10 sm:p-14 lg:p-20 text-center overflow-hidden shadow-sm transition-shadow duration-300"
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
          <h2
            className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-[-0.03em] text-[#11140F] dark:text-white leading-[1.08]"
            style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
          >
            Print once. Keep every link alive forever.
          </h2>
          <p className="text-[15.5px] sm:text-[17px] text-[#11140F]/70 dark:text-white/70 max-w-[46ch] mx-auto leading-relaxed">
            Create up to 5 dynamic QR codes on our Free plan right now—complete with live analytics, hosted pages, and 300 DPI vector exports.
          </p>

          <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                playAudioClick();
                onOpenWorkspace();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#34D399] hover:bg-[#29C58D] text-[#080907] font-semibold text-[14.5px] px-7 py-3.5 shadow-md transition-all cursor-pointer"
            >
              <span>Launch Your Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <Link
              href="/pricing"
              onClick={() => playAudioClick()}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#11140F] dark:bg-white text-white dark:text-[#080907] hover:bg-[#23281F] dark:hover:bg-[#EEF0EA] font-semibold text-[14.5px] px-7 py-3.5 transition-all"
            >
              <span>View Pricing Plans</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
