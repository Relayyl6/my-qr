/**
 * Pure UI pricing display helper matching `lib/promos/quote.ts` semantics.
 * Fixes the bug where fixed-amount promos (e.g. $1 off) were subtracted from the
 * monthly-equivalent yearly price instead of from the total annual bill divided by 12.
 */

export interface PromoDisplayInput {
  code: string;
  type: 'percent' | 'fixed' | string;
  value: number;
  stackableWithYearly?: boolean;
  billingPeriod?: string;
}

export interface TierDisplayPrice {
  baseTotal: number;
  discountedTotal: number;
  baseMonthlyEq: number;
  discountedMonthlyEq: number;
  isDiscounted: boolean;
  promoBlockedOnYearly: boolean;
}

function round2(n: number): number {
  return Number(n.toFixed(2));
}

export function computeTierDisplayPrice(params: {
  monthlyUsd: number;
  yearlyUsd: number;
  yearlyMonthlyUsd: number;
  interval: 'month' | 'year';
  promo: PromoDisplayInput | null;
}): TierDisplayPrice {
  const { monthlyUsd, yearlyUsd, yearlyMonthlyUsd, interval, promo } = params;

  if (interval === 'month') {
    if (!promo || promo.billingPeriod === 'annual' || promo.billingPeriod === 'yearly') {
      return {
        baseTotal: monthlyUsd,
        discountedTotal: monthlyUsd,
        baseMonthlyEq: monthlyUsd,
        discountedMonthlyEq: monthlyUsd,
        isDiscounted: false,
        promoBlockedOnYearly: false,
      };
    }

    const discounted =
      promo.type === 'percent'
        ? round2(monthlyUsd * (1 - Math.max(0, Math.min(100, promo.value)) / 100))
        : Math.max(0, round2(monthlyUsd - Math.max(0, promo.value)));

    return {
      baseTotal: monthlyUsd,
      discountedTotal: discounted,
      baseMonthlyEq: monthlyUsd,
      discountedMonthlyEq: discounted,
      isDiscounted: discounted < monthlyUsd,
      promoBlockedOnYearly: false,
    };
  }

  // Yearly interval: server quote() rejects non-stackable or monthly-only promos.
  const eligibleOnYearly =
    Boolean(promo) &&
    promo!.billingPeriod !== 'monthly' &&
    Boolean(promo!.stackableWithYearly);

  if (!promo) {
    return {
      baseTotal: yearlyUsd,
      discountedTotal: yearlyUsd,
      baseMonthlyEq: yearlyMonthlyUsd,
      discountedMonthlyEq: yearlyMonthlyUsd,
      isDiscounted: false,
      promoBlockedOnYearly: false,
    };
  }

  if (!eligibleOnYearly) {
    return {
      baseTotal: yearlyUsd,
      discountedTotal: yearlyUsd,
      baseMonthlyEq: yearlyMonthlyUsd,
      discountedMonthlyEq: yearlyMonthlyUsd,
      isDiscounted: false,
      promoBlockedOnYearly: true,
    };
  }

  const discountedTotal =
    promo.type === 'percent'
      ? round2(yearlyUsd * (1 - Math.max(0, Math.min(100, promo.value)) / 100))
      : Math.max(0, round2(yearlyUsd - Math.max(0, promo.value)));

  // Monthly equivalent MUST be computed from the discounted annual total / 12
  const discountedMonthlyEq = round2(discountedTotal / 12);

  return {
    baseTotal: yearlyUsd,
    discountedTotal,
    baseMonthlyEq: yearlyMonthlyUsd,
    discountedMonthlyEq,
    isDiscounted: discountedTotal < yearlyUsd,
    promoBlockedOnYearly: false,
  };
}
