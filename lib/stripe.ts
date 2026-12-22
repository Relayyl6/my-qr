import Stripe from "stripe";
import { TIER_PRICING, PLANS as PLAN_ENTITLEMENTS } from "@/lib/plans";

// Initialize Stripe client. Falls back cleanly if key is not yet set in .env
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "sk_test_placeholder_key", {
  apiVersion: "2026-09-30.endive" as any,
  typescript: true,
});

export interface PlanDetails {
  id: "pro" | "plus" | "ultra";
  name: string;
  monthlyPrice: number;
  yearlyPrice: number;
  monthlyAiBudget: number;
  maxLinks: number | null;
  priceIdMonthly?: string;
  priceIdYearly?: string;
}

export const PLANS: Record<string, PlanDetails> = {
  pro: {
    id: "pro",
    name: "Pro",
    monthlyPrice: TIER_PRICING.pro.monthlyUsd,
    yearlyPrice: TIER_PRICING.pro.yearlyUsd,
    monthlyAiBudget: PLAN_ENTITLEMENTS.pro.ai_budget_usd,
    maxLinks: 50,
    priceIdMonthly: process.env.STRIPE_PRICE_PRO_MONTHLY,
    priceIdYearly: process.env.STRIPE_PRICE_PRO_YEARLY,
  },
  plus: {
    id: "plus",
    name: "Plus",
    monthlyPrice: TIER_PRICING.plus.monthlyUsd,
    yearlyPrice: TIER_PRICING.plus.yearlyUsd,
    monthlyAiBudget: PLAN_ENTITLEMENTS.plus.ai_budget_usd,
    maxLinks: 500,
    priceIdMonthly: process.env.STRIPE_PRICE_PLUS_MONTHLY,
    priceIdYearly: process.env.STRIPE_PRICE_PLUS_YEARLY,
  },
  ultra: {
    id: "ultra",
    name: "Ultra",
    monthlyPrice: TIER_PRICING.ultra.monthlyUsd,
    yearlyPrice: TIER_PRICING.ultra.yearlyUsd,
    monthlyAiBudget: PLAN_ENTITLEMENTS.ultra.ai_budget_usd,
    maxLinks: null,
    priceIdMonthly: process.env.STRIPE_PRICE_ULTRA_MONTHLY,
    priceIdYearly: process.env.STRIPE_PRICE_ULTRA_YEARLY,
  },
};

/**
 * Calculates Paystack Naira price using the active scaled FX engine rate
 */
export function calculatePlanNgnPrice(
  planId: string,
  interval: "month" | "year",
  effectiveFxRate: number = 1400
): { usdPrice: number; ngnPrice: number } {
  const plan = PLANS[planId] || PLANS.pro;
  const usdPrice = interval === "year" ? plan.yearlyPrice : plan.monthlyPrice;
  const ngnPrice = Math.ceil((usdPrice * effectiveFxRate) / 100) * 100;
  return { usdPrice, ngnPrice };
}
