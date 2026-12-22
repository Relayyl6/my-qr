'use client';

import React from 'react';
import { LOOKS_CATALOG, type LookDefinition } from '@/lib/looks/catalog';
import { Lock, ExternalLink, QrCode, ShoppingBag, Heart } from 'lucide-react';

export interface LookRendererProps {
  lookId: string;
  title: string;
  subtitle?: string;
  slug: string;
  kind: string;
  blocks?: Array<{ id: string; type: string; props?: Record<string, unknown> }>;
  isLockedPreview?: boolean;
  requiredPlanLabel?: string;
  fallbackLookName?: string;
  onPublishFallbackClick?: () => void;
  onUpgradeClick?: () => void;
  onSaveDraftClick?: () => void;
}

export function getLookById(lookId: string): LookDefinition {
  return LOOKS_CATALOG.find((l) => l.id === lookId) || LOOKS_CATALOG[0];
}

/**
 * Workstream AD: Unified LookRenderer supporting all 18 Appendix D Looks.
 * Enforces AD4 locked-Look 2-button fallback (`Upgrade to {tier}` + `Save draft`).
 */
export function LookRenderer({
  lookId,
  title,
  subtitle,
  slug,
  kind,
  blocks = [],
  isLockedPreview = false,
  requiredPlanLabel,
  fallbackLookName = 'Signature',
  onPublishFallbackClick,
  onUpgradeClick,
  onSaveDraftClick,
}: LookRendererProps) {
  const look = getLookById(lookId);
  const isDarkSurface = look.surface === 'dark';
  const isStorefront = look.target === 'storefront';

  return (
    <div
      data-look-id={look.id}
      data-look-surface={look.surface}
      className={`min-h-[420px] rounded-3xl border overflow-hidden transition-colors ${
        isDarkSurface
          ? 'bg-[#0C0F0D] text-white border-white/10'
          : 'bg-surface-1 text-foreground border-border'
      }`}
    >
      {/* Header Variant */}
      <header
        className={`p-6 sm:p-8 border-b ${
          isDarkSurface ? 'border-white/10' : 'border-border'
        } ${
          look.variants.header === 'split'
            ? 'grid sm:grid-cols-2 gap-6 items-center'
            : look.variants.header === 'compact'
              ? 'flex items-center justify-between gap-4 py-5'
              : 'text-center space-y-3'
        }`}
      >
        <div className={look.variants.header === 'compact' ? 'min-w-0' : 'space-y-2'}>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono uppercase tracking-wider bg-brand/15 text-brand">
            {look.name} · {kind.replace(/_/g, ' ')}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight truncate">
            {title}
          </h1>
          {subtitle && (
            <p className={`text-sm ${isDarkSurface ? 'text-white/70' : 'text-muted-foreground'}`}>
              {subtitle}
            </p>
          )}
        </div>

        {isStorefront && (
          <div className="flex items-center justify-center sm:justify-end gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-brand/15 text-brand">
              <Heart className="w-3.5 h-3.5" />
              <span>Wishlist</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-brand text-brand-foreground">
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Bag</span>
            </span>
          </div>
        )}
      </header>

      {/* Body Blocks */}
      <div
        className={`p-6 sm:p-8 ${
          look.variants.defaultView === 'cards'
            ? 'grid grid-cols-1 sm:grid-cols-2 gap-4'
            : 'space-y-3 max-w-xl mx-auto'
        }`}
      >
        {blocks.length > 0 ? (
          blocks.map((block) => (
            <div
              key={block.id}
              className={`rounded-2xl border p-4 ${
                isDarkSurface
                  ? 'bg-white/[0.04] border-white/10'
                  : 'bg-surface-2 border-border'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold capitalize">
                  {String(block.props?.heading || block.props?.title || block.type.replace(/_/g, ' '))}
                </span>
                <ExternalLink className="w-3.5 h-3.5 opacity-60 shrink-0" />
              </div>
              {typeof block.props?.description === 'string' && block.props.description && (
                <p className={`text-xs mt-1 ${isDarkSurface ? 'text-white/65' : 'text-muted-foreground'}`}>
                  {block.props.description}
                </p>
              )}
            </div>
          ))
        ) : (
          <div
            className={`rounded-2xl border p-5 text-center space-y-2 ${
              isDarkSurface
                ? 'bg-white/[0.03] border-white/10 text-white/70'
                : 'bg-surface-2 border-border text-muted-foreground'
            }`}
          >
            <QrCode className="w-6 h-6 mx-auto text-brand" />
            <p className="text-sm font-medium">/{slug}</p>
            <p className="text-xs">{look.character}</p>
          </div>
        )}
      </div>

      {/* AD4: Locked-Look 2-button zero-dead-end fallback bar */}
      {isLockedPreview && (
        <div
          className={`p-4 sm:p-5 border-t flex flex-wrap items-center justify-between gap-3 ${
            isDarkSurface
              ? 'bg-white/[0.04] border-white/10'
              : 'bg-surface-2 border-border'
          }`}
        >
          <div className="flex items-center gap-2 text-xs">
            <Lock className="w-4 h-4 text-brand shrink-0" />
            <span>
              Publishing with <strong>{fallbackLookName}</strong>. {look.name} is included in{' '}
              {requiredPlanLabel || look.minTier.toUpperCase()}.{' '}
              {onUpgradeClick && (
                <button
                  type="button"
                  onClick={onUpgradeClick}
                  className="underline font-semibold text-brand cursor-pointer"
                >
                  See plans
                </button>
              )}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {(onPublishFallbackClick || onUpgradeClick) && (
              <button
                type="button"
                onClick={onPublishFallbackClick || onUpgradeClick}
                className="min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground text-xs font-semibold cursor-pointer"
              >
                Publish with {fallbackLookName}
              </button>
            )}
            {onSaveDraftClick && (
              <button
                type="button"
                onClick={onSaveDraftClick}
                className="min-h-[44px] px-4 rounded-xl bg-surface-1 border border-border text-foreground text-xs font-medium cursor-pointer"
              >
                Save draft
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default LookRenderer;
