'use client';

import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { playAudioClick } from '@/lib/theme';

interface ClosingCtaSectionProps {
  onOpenWorkspace: () => void;
}

export default function ClosingCtaSection({ onOpenWorkspace }: ClosingCtaSectionProps) {
  return (
    <section className="py-20 lg:py-28 px-4 sm:px-6 md:px-8 max-w-[1280px] mx-auto border-t border-[#11140F]/10 dark:border-white/10">
      <div className="relative rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-gradient-to-br from-[#E6F2EC] via-white to-[#EEF0EA] dark:from-[#121D16] dark:via-[#11140F] dark:to-[#0C100B] p-10 sm:p-14 lg:p-20 text-center overflow-hidden shadow-sm">
        <div className="relative z-10 max-w-2xl mx-auto space-y-5">
          <h2
            className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-[-0.03em] text-[#11140F] dark:text-white leading-[1.08]"
            style={{ fontFamily: 'var(--font-display)' }}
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
