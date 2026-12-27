'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Lock } from 'lucide-react';
import { TIER_PRICING, type PlanTier } from '@/lib/plans';

const TIER_RANK: Record<string, number> = {
  anonymous: -1,
  free: 0,
  pro: 1,
  plus: 2,
  ultra: 3,
};

export function hasRequiredTier(currentTier: string | undefined, requiredTier: PlanTier, isAdmin?: boolean): boolean {
  if (isAdmin) return true;
  const currentRank = TIER_RANK[(currentTier || 'free').toLowerCase()] ?? 0;
  const neededRank = TIER_RANK[requiredTier] ?? 1;
  return currentRank >= neededRank;
}

interface TierBlurPreviewProps {
  /** User's current tier ('free' | 'pro' | 'plus' | 'ultra') */
  userTier?: string;
  isAdmin?: boolean;
  /** Minimum tier required to view this real content unblurred */
  requiredTier: 'pro' | 'plus' | 'ultra';
  /** Short enticing title shown on the frosted unlock card */
  title: string;
  /** One concise sentence explaining what they unlock */
  description: string;
  /** Optional click handler to open upgrade modal instead of linking to /pricing */
  onUpgrade?: () => void;
  /** Extra blur strength utility */
  blurClassName?: string;
  /** Optional container classes */
  className?: string;
  /** Compact variant for smaller overlays (like chart bodies) */
  compact?: boolean;
  children: React.ReactNode;
}

/**
 * Displays real underlying UI softly blurred when the viewer's tier is below `requiredTier`,
 * enticing upgrades with an honest preview of the actual experience.
 * When unlocked (or admin), renders `children` untouched with zero wrapper overhead.
 */
export default function TierBlurPreview({
  userTier,
  isAdmin = false,
  requiredTier,
  title,
  description,
  onUpgrade,
  blurClassName = 'blur-[5px]',
  className = '',
  compact = false,
  children,
}: TierBlurPreviewProps) {
  if (hasRequiredTier(userTier, requiredTier, isAdmin)) {
    return <>{children}</>;
  }

  const tierInfo = TIER_PRICING[requiredTier];

  return (
    <div
      className={`relative overflow-hidden ${
        compact ? 'min-h-[118px]' : 'min-h-[196px]'
      } ${className}`}
    >
      {/* Real underlying content, blurred & non-interactive */}
      <div
        aria-hidden="true"
        className={`w-full h-full select-none pointer-events-none opacity-75 ${blurClassName}`}
      >
        {children}
      </div>

      {/* Subtle frosted scrim + crisp price-free unlock CTA (never clips vertically) */}
      <div className="absolute inset-0 z-10 flex items-center justify-center p-2.5 sm:p-4 bg-white/40 dark:bg-[#060A08]/50 backdrop-blur-[2px]">
        {compact ? (
          <div className="w-full max-w-[460px] rounded-2xl border border-[#007A52]/25 dark:border-[#00E9A3]/30 bg-white/95 dark:bg-[#09110D]/95 shadow-[0_10px_28px_rgba(0,0,0,0.12)] dark:shadow-[0_14px_36px_rgba(0,0,0,0.6)] px-3.5 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
            <div className="min-w-0 flex-1 text-left">
              <div className="flex items-center gap-1.5">
                <Lock className="w-3 h-3 text-[#007A52] dark:text-[#00E9A3] shrink-0" />
                <h4 className="text-[12.5px] font-bold text-[#11140F] dark:text-white leading-tight truncate">
                  {title}
                </h4>
              </div>
              <p className="text-[11px] leading-snug text-[#11140F]/65 dark:text-white/60 mt-0.5 line-clamp-2">
                {description}
              </p>
            </div>
            {onUpgrade ? (
              <button
                type="button"
                onClick={onUpgrade}
                className="group shrink-0 h-8 px-3.5 rounded-lg bg-[#00E9A3] hover:bg-[#34D59A] text-[#05120C] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 shadow-[0_1px_0_rgba(255,255,255,0.45)_inset,0_6px_16px_-6px_rgba(0,233,163,0.6)] transition-all cursor-pointer whitespace-nowrap"
              >
                <span>Unlock {tierInfo.name}</span>
                <ArrowRight className="w-3 h-3 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            ) : (
              <Link
                href={`/pricing?highlight=${requiredTier}`}
                className="group shrink-0 h-8 px-3.5 rounded-lg bg-[#00E9A3] hover:bg-[#34D59A] text-[#05120C] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 shadow-[0_1px_0_rgba(255,255,255,0.45)_inset,0_6px_16px_-6px_rgba(0,233,163,0.6)] transition-all whitespace-nowrap"
              >
                <span>Unlock {tierInfo.name}</span>
                <ArrowRight className="w-3 h-3 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            )}
          </div>
        ) : (
          <div className="w-full max-w-[300px] rounded-2xl border border-[#007A52]/25 dark:border-[#00E9A3]/30 bg-white/95 dark:bg-[#09110D]/95 shadow-[0_14px_40px_rgba(0,0,0,0.14)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.65)] text-center px-4 py-4 space-y-2.5">
            <div className="flex items-center justify-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#007A52]/10 dark:bg-[#00E9A3]/15 border border-[#007A52]/25 dark:border-[#00E9A3]/30 text-[10px] font-mono font-bold uppercase tracking-wider text-[#007A52] dark:text-[#00E9A3]">
                <Lock className="w-2.5 h-2.5" />
                {tierInfo.name} feature
              </span>
            </div>

            <div className="space-y-0.5">
              <h4 className="text-[12.5px] sm:text-[13px] font-bold text-[#11140F] dark:text-white leading-snug">
                {title}
              </h4>
              <p className="text-[11px] leading-relaxed text-[#11140F]/65 dark:text-white/60">
                {description}
              </p>
            </div>

            {onUpgrade ? (
              <button
                type="button"
                onClick={onUpgrade}
                className="group w-full h-8 px-3 rounded-lg bg-[#00E9A3] hover:bg-[#34D59A] text-[#05120C] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 shadow-[0_1px_0_rgba(255,255,255,0.45)_inset,0_8px_20px_-8px_rgba(0,233,163,0.65)] transition-all cursor-pointer"
              >
                <span>Unlock {tierInfo.name}</span>
                <ArrowRight className="w-3 h-3 transition-transform duration-200 group-hover:translate-x-0.5" />
              </button>
            ) : (
              <Link
                href={`/pricing?highlight=${requiredTier}`}
                className="group w-full h-8 px-3 rounded-lg bg-[#00E9A3] hover:bg-[#34D59A] text-[#05120C] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 shadow-[0_1px_0_rgba(255,255,255,0.45)_inset,0_8px_20px_-8px_rgba(0,233,163,0.65)] transition-all"
              >
                <span>Unlock {tierInfo.name}</span>
                <ArrowRight className="w-3 h-3 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
