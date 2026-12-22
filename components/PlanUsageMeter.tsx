'use client';

import Link from 'next/link';
import { Sparkles, AlertTriangle, ArrowRight, RefreshCw } from 'lucide-react';

interface Props {
  userTier: string;
  isAdmin: boolean;
  activeLinksCount: number;
  maxLinks: number | null;
  monthlyScansCount: number;
  maxScans: number | null;
  aiUsedUsd: number;
  aiLimitUsd: number | null;
  daysUntilReset: number;
}

/**
 * Semantic-token usage meter (Workstreams N, X, AC).
 * - Zero raw hex literals.
 * - Renders progress bars ONLY for capped resources (`limit !== null`).
 * - Shows clean plain-text "Unlimited" label for uncapped resources (never magic sentinels).
 */
export default function PlanUsageMeter({
  userTier,
  isAdmin,
  activeLinksCount,
  maxLinks,
  monthlyScansCount,
  maxScans,
  aiUsedUsd,
  aiLimitUsd,
  daysUntilReset,
}: Props) {
  const isUnlimitedLinks = isAdmin || maxLinks === null;
  const isUnlimitedScans = isAdmin || maxScans === null;
  const isUnlimitedAi = isAdmin || aiLimitUsd === null;

  const linksPercent = isUnlimitedLinks || maxLinks <= 0 ? 0 : Math.min(100, Math.round((activeLinksCount / maxLinks) * 100));
  const scansPercent = isUnlimitedScans || maxScans <= 0 ? 0 : Math.min(100, Math.round((monthlyScansCount / maxScans) * 100));
  const aiPercent = isUnlimitedAi || aiLimitUsd <= 0 ? 0 : Math.min(100, Math.round((aiUsedUsd / aiLimitUsd) * 100));

  const isNearLinksLimit = !isUnlimitedLinks && linksPercent >= 80;
  const isLinksCapped = !isUnlimitedLinks && activeLinksCount >= maxLinks;
  const isNearAiLimit = !isUnlimitedAi && aiPercent >= 80;
  const isAiCapped = !isUnlimitedAi && aiUsedUsd >= aiLimitUsd;

  const barClass = (pct: number) =>
    pct >= 100 ? 'bg-destructive' : pct >= 80 ? 'bg-warning' : 'bg-brand';

  return (
    <div className="rounded-2xl border border-border bg-surface-1 p-5 sm:p-7 space-y-6 text-foreground transition-colors">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-base text-foreground">Plan Capacity &amp; Monthly Usage</h3>
            <span className="rounded-full bg-brand/15 text-brand px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider font-mono">
              {userTier} Plan
            </span>
          </div>
          <p className="text-[13px] text-muted-foreground flex items-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5 text-brand shrink-0" />
            <span>
              Monthly scan limits &amp; AI budgets reset in{' '}
              <strong className="text-foreground">{daysUntilReset} days</strong> (1st of next month).
            </span>
          </p>
        </div>

        {!isAdmin && userTier.toLowerCase() !== 'ultra' && (
          <Link
            href="/pricing"
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-xl bg-primary text-primary-foreground text-[13px] font-medium hover:opacity-90 transition-opacity shrink-0 self-start sm:self-auto"
          >
            <Sparkles className="w-3.5 h-3.5 text-brand" />
            <span>Upgrade Plan</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>

      {/* Warning Alert only when capped resource is >= 80% */}
      {(isNearLinksLimit || isLinksCapped || isNearAiLimit || isAiCapped) && !isAdmin && (
        <div
          role="status"
          className={`rounded-xl p-4 flex items-start gap-3 border text-[13px] ${
            isLinksCapped || isAiCapped
              ? 'bg-destructive/10 border-destructive/30 text-foreground'
              : 'bg-warning/10 border-warning/30 text-foreground'
          }`}
        >
          <AlertTriangle
            className={`w-4 h-4 shrink-0 mt-0.5 ${
              isLinksCapped || isAiCapped ? 'text-destructive' : 'text-warning'
            }`}
          />
          <div className="space-y-1">
            <p className="font-semibold">
              {isLinksCapped
                ? `You have reached your limit of ${maxLinks} active links.`
                : isNearLinksLimit
                ? `You have used ${activeLinksCount} of ${maxLinks} links (${linksPercent}%).`
                : 'Your monthly AI computation budget is almost exhausted.'}
            </p>
            <p className="text-muted-foreground">
              {isLinksCapped
                ? 'Archive or delete inactive links to free up slots immediately, or upgrade for higher limits.'
                : 'Upgrade before your limit is reached to keep creating without interruption.'}
            </p>
          </div>
        </div>
      )}

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Metric 1: Active QR Links */}
        <div className="rounded-xl border border-border bg-surface-2 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 text-[13px]">
            <span className="font-medium text-foreground">Active QR Links</span>
            <span className="font-mono text-xs font-semibold text-foreground">
              {isUnlimitedLinks ? `${activeLinksCount.toLocaleString()} · Unlimited` : `${activeLinksCount} of ${maxLinks}`}
            </span>
          </div>
          {isUnlimitedLinks ? (
            <p className="text-xs text-muted-foreground">No cap on active links for your plan.</p>
          ) : (
            <>
              <div className="w-full h-2 rounded-full bg-surface-3 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${barClass(linksPercent)}`}
                  style={{ width: `${linksPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{Math.max(0, maxLinks - activeLinksCount)} remaining</span>
                <span>{linksPercent}% used</span>
              </div>
            </>
          )}
        </div>

        {/* Metric 2: Monthly Scans */}
        <div className="rounded-xl border border-border bg-surface-2 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 text-[13px]">
            <span className="font-medium text-foreground">Monthly Scans</span>
            <span className="font-mono text-xs font-semibold text-foreground">
              {isUnlimitedScans
                ? `${monthlyScansCount.toLocaleString()} · Unlimited`
                : `${monthlyScansCount.toLocaleString()} of ${maxScans.toLocaleString()}`}
            </span>
          </div>
          {isUnlimitedScans ? (
            <p className="text-xs text-muted-foreground">Unlimited monthly scans included.</p>
          ) : (
            <>
              <div className="w-full h-2 rounded-full bg-surface-3 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${barClass(scansPercent)}`}
                  style={{ width: `${scansPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Resets on 1st</span>
                <span>{scansPercent}% used</span>
              </div>
            </>
          )}
        </div>

        {/* Metric 3: Monthly AI Credits */}
        <div className="rounded-xl border border-border bg-surface-2 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 text-[13px]">
            <span className="font-medium text-foreground">Monthly AI Budget</span>
            <span className="font-mono text-xs font-semibold text-foreground">
              {isUnlimitedAi
                ? `$${aiUsedUsd.toFixed(2)} · Unlimited`
                : `$${aiUsedUsd.toFixed(2)} of $${aiLimitUsd.toFixed(2)}`}
            </span>
          </div>
          {isUnlimitedAi ? (
            <p className="text-xs text-muted-foreground">Unmetered workspace AI allowance.</p>
          ) : (
            <>
              <div className="w-full h-2 rounded-full bg-surface-3 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${barClass(aiPercent)}`}
                  style={{ width: `${aiPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>AI routing &amp; briefs</span>
                <span>{aiPercent}% used</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
