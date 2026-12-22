// lib/promos/modalLink.ts — Promo modal linkage & expiry guard (Workstream D)

import { quote, type PromoCodeSpec } from '@/lib/promos/quote';

export interface LinkedPromoModal {
  promoId: string | null;
  enabled: boolean;
  headline: string;
  ctaText: string;
}

export interface PromoModalStatus {
  canShow: boolean;
  reason?: string;
  discountBadge?: string;
}

/**
 * Ensures a promo modal linked to a PromoCodeSpec can never display a stale/paused/expired
 * promotion or mismatched discount badge.
 */
export function evaluateLinkedPromoModal(
  modal: LinkedPromoModal,
  promo: PromoCodeSpec | null,
  now: Date = new Date()
): PromoModalStatus {
  if (!modal.enabled) {
    return { canShow: false, reason: 'Modal is disabled.' };
  }
  if (!modal.headline.trim()) {
    return { canShow: false, reason: 'Modal headline is empty.' };
  }
  if (!modal.promoId || !promo) {
    return { canShow: true };
  }

  const probe = quote({
    quoteId: `probe_${promo.id}`,
    planId: promo.eligiblePlans[0] || 'pro',
    interval: promo.eligibleIntervals[0] || 'monthly',
    currency: 'USD',
    promo,
    now,
    isExistingSubscriber: false,
  });

  if (!probe.ok) {
    return {
      canShow: false,
      reason: probe.message,
    };
  }

  return {
    canShow: true,
    discountBadge: probe.quote.label || undefined,
  };
}
