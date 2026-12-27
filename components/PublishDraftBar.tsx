'use client';

import React, { useEffect, useState } from 'react';
import { Lock, Save, Send, ArrowUpRight, X, Loader2, Sparkles, Check } from 'lucide-react';
import { PLANS, type PlanTier, type PublishRequirementEvaluation } from '@/lib/plans';
import { buildPricingUpgradeUrl } from '@/lib/drafts';

export function PremiumTag({
  tier,
  label,
  inverted = false,
  className = '',
}: {
  tier: PlanTier;
  label?: string;
  inverted?: boolean;
  className?: string;
}) {
  const tierName = PLANS[tier]?.name || tier.toUpperCase();
  const styleClass = inverted
    ? 'border-white/25 dark:border-[#11140F]/20 bg-white/15 dark:bg-[#11140F]/10 text-white dark:text-[#11140F]'
    : 'border-[#11140F]/12 dark:border-white/15 bg-[#11140F]/[0.04] dark:bg-white/[0.06] text-[#11140F]/65 dark:text-white/65';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-wide shrink-0 whitespace-nowrap ${styleClass} ${className}`}
      title={`${label || tierName} (${tierName} plan)`}
    >
      <Lock className="w-2.5 h-2.5 shrink-0" />
      <span>{tierName}</span>
    </span>
  );
}

interface PublishDraftBarProps {
  evaluation: PublishRequirementEvaluation;
  onSaveDraft: () => void | Promise<void>;
  onPublish: () => void | Promise<void>;
  onExtend?: () => void | Promise<void>;
  canExtend?: boolean;
  isExtending?: boolean;
  onBeforeUpgrade?: () => void;
  isSavingDraft?: boolean;
  isPublishing?: boolean;
  draftLabel?: string;
  publishLabel?: string;
  returnTo?: string;
  disabled?: boolean;
  className?: string;
  fullWidthOnMobile?: boolean;
}

export function PublishDraftBar({
  evaluation,
  onSaveDraft,
  onPublish,
  onExtend,
  canExtend = false,
  isExtending = false,
  onBeforeUpgrade,
  isSavingDraft = false,
  isPublishing = false,
  draftLabel = 'Save to Draft',
  publishLabel = 'Publish',
  returnTo = '/#workspace',
  disabled = false,
  className = '',
  fullWidthOnMobile = false,
}: PublishDraftBarProps) {
  const [upgradeRevealed, setUpgradeRevealed] = useState(false);

  // Reset upgrade prompt whenever design changes to something allowed
  useEffect(() => {
    if (evaluation.allowed && upgradeRevealed) {
      setUpgradeRevealed(false);
    }
  }, [evaluation.allowed, upgradeRevealed]);

  // Also reset if blocker keys change significantly
  const blockerSignature = evaluation.blockers.map((b) => b.key).join(',');
  useEffect(() => {
    if (evaluation.allowed) setUpgradeRevealed(false);
  }, [blockerSignature, evaluation.allowed]);

  const handlePublishClick = () => {
    if (disabled || isPublishing || isSavingDraft) return;
    if (!evaluation.allowed) {
      if (!upgradeRevealed) {
        onBeforeUpgrade?.();
        setUpgradeRevealed(true);
        return;
      }
      onBeforeUpgrade?.();
      window.location.href = buildPricingUpgradeUrl({
        plan: evaluation.lowestCoveringPlan,
        returnTo,
      });
      return;
    }
    onPublish();
  };

  const showingUpgrade = upgradeRevealed && !evaluation.allowed;

  return (
    <div className={`space-y-2.5 ${className}`}>
      <div
        className={`flex flex-wrap items-center gap-2.5 ${
          fullWidthOnMobile ? 'flex-col sm:flex-row sm:items-center' : ''
        }`}
      >
        <button
          type="button"
          onClick={handlePublishClick}
          disabled={disabled || isPublishing}
          className={`${
            fullWidthOnMobile ? 'w-full sm:w-auto' : 'w-auto'
          } inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 min-h-[44px] text-[13px] font-semibold transition-all whitespace-nowrap cursor-pointer disabled:opacity-50 ${
            showingUpgrade
              ? 'bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#09110D] hover:bg-[#2A2E25] dark:hover:bg-[#2EC28A] shadow-sm'
              : 'bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#09110D] hover:bg-[#24553E] dark:hover:bg-[#2EC28A] shadow-xs'
          }`}
        >
          {isPublishing ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          ) : showingUpgrade ? (
            <ArrowUpRight className="w-4 h-4 shrink-0" />
          ) : (
            <Send className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{showingUpgrade ? evaluation.upgradeButtonLabel : publishLabel}</span>
        </button>

        <button
          type="button"
          onClick={canExtend && onExtend ? onExtend : onSaveDraft}
          disabled={disabled || isSavingDraft || isExtending}
          className={`${
            fullWidthOnMobile ? 'w-full sm:w-auto' : 'w-auto'
          } inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 min-h-[44px] text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
            /saved/i.test(draftLabel)
              ? 'border-[#007A52]/35 dark:border-[#00E9A3]/40 bg-[#007A52]/10 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] font-semibold'
              : 'border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.06] text-[#11140F] dark:text-white hover:bg-[#11140F]/[0.04] dark:hover:bg-white/[0.1]'
          }`}
        >
          {isSavingDraft || isExtending ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          ) : /saved/i.test(draftLabel) ? (
            <Check className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Save className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{canExtend && onExtend ? 'Extend by 5 days' : draftLabel}</span>
        </button>
      </div>

      {showingUpgrade && evaluation.blockers.length > 0 && (
        <div
          role="status"
          className="rounded-xl border border-[#11140F]/12 dark:border-white/12 bg-[#11140F]/[0.03] dark:bg-white/[0.04] px-3.5 py-2.5 text-[12px] text-[#11140F]/80 dark:text-white/80 space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#11140F] dark:text-white flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#34D399] shrink-0" />
              Requires {PLANS[evaluation.lowestCoveringPlan]?.name} to publish:
            </span>
            <button
              type="button"
              onClick={() => setUpgradeRevealed(false)}
              className="text-[11px] text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
              aria-label="Dismiss feature summary"
            >
              Dismiss
            </button>
          </div>
          <ul className="space-y-1 pl-5 list-disc text-[11.5px] text-[#11140F]/70 dark:text-white/70">
            {evaluation.blockers.map((b) => (
              <li key={b.key}>
                <span className="font-medium text-[#11140F] dark:text-white">{b.label}</span>
                {b.summary ? ` — ${b.summary}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

interface FeatureUpgradeModalProps {
  open: boolean;
  onClose: () => void;
  evaluation: PublishRequirementEvaluation;
  title?: string;
  description?: string;
  returnTo?: string;
  onBeforeUpgrade?: () => void;
  onSaveDraft?: () => void | Promise<void>;
}

export function FeatureUpgradeModal({
  open,
  onClose,
  evaluation,
  title,
  description,
  returnTo = '/#workspace',
  onBeforeUpgrade,
  onSaveDraft,
}: FeatureUpgradeModalProps) {
  if (!open) return null;
  const planName = PLANS[evaluation.lowestCoveringPlan]?.name || 'Pro';

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#11140F]/12 dark:border-white/15 bg-white dark:bg-[#121512] p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#2F6B4F]/10 dark:bg-[#34D399]/15 px-2.5 py-0.5 text-[11px] font-mono font-semibold text-[#2F6B4F] dark:text-[#34D399]">
              <Sparkles className="w-3 h-3" />
              {planName} Feature
            </span>
            <h3 className="text-base sm:text-lg font-semibold text-[#11140F] dark:text-white">
              {title || `Upgrade to ${planName} to publish`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-[#11140F]/55 dark:text-white/55 hover:bg-[#11140F]/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[13px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
          {description ||
            `Your work stays saved as a draft. Upgrade to ${planName} to unlock:`}
        </p>

        {evaluation.blockers.length > 0 && (
          <ul className="space-y-2 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#11140F]/[0.025] dark:bg-white/[0.03] p-3.5">
            {evaluation.blockers.map((b) => (
              <li key={b.key} className="flex items-start gap-2 text-[12.5px]">
                <Lock className="w-3.5 h-3.5 mt-0.5 text-[#2F6B4F] dark:text-[#34D399] shrink-0" />
                <div>
                  <div className="font-medium text-[#11140F] dark:text-white">{b.label}</div>
                  {b.summary && (
                    <div className="text-[11.5px] text-[#11140F]/60 dark:text-white/60">
                      {b.summary}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#11140F]/15 dark:border-white/15 text-[13px] font-medium text-[#11140F] dark:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/10 whitespace-nowrap cursor-pointer"
          >
            Close
          </button>
          {onSaveDraft && (
            <button
              type="button"
              onClick={async () => {
                await onSaveDraft();
                onClose();
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.06] text-[13px] font-medium text-[#11140F] dark:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/10 whitespace-nowrap cursor-pointer"
            >
              Save to Draft
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onBeforeUpgrade?.();
              window.location.href = buildPricingUpgradeUrl({
                plan: evaluation.lowestCoveringPlan,
                returnTo,
              });
            }}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#11140F] dark:bg-[#34D399] text-[13px] font-semibold text-white dark:text-[#09110D] hover:bg-[#2A2E25] dark:hover:bg-[#2EC28A] whitespace-nowrap cursor-pointer"
          >
            <span>{evaluation.upgradeButtonLabel}</span>
            <ArrowUpRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
}
