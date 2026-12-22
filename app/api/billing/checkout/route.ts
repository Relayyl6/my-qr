import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUser } from "@/lib/auth";
import { PLANS } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { TIER_CONFIGS } from "@/lib/ai/flags";
import { getDomainPricingConfig } from "@/lib/domains/fxEngine";
import { getAppUrl } from "@/lib/config";
import { quote, type PromoCodeSpec } from "@/lib/promos/quote";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized. Please sign in first." }, { status: 401 });
    }

    const body = await req.json();
    const planId = (body.planId || "pro").toLowerCase();
    const interval = body.interval === "year" ? "year" : "month";
    const promoCodeStr = (body.promoCode || "").toString().trim().toUpperCase();
    const returnTo =
      typeof body.returnTo === "string" && body.returnTo.startsWith("/") && !body.returnTo.startsWith("//")
        ? body.returnTo
        : "";

    const plan = PLANS[planId];
    if (!plan) {
      return NextResponse.json({ error: "Invalid plan selected" }, { status: 400 });
    }

    const origin = getAppUrl(req);

    // 1. Fetch active buffered/manual FX Rate from Sovereignty Engine
    const pricingConfig = await getDomainPricingConfig().catch(() => null);
    const effectiveRate = pricingConfig
      ? pricingConfig.mode === "manual_override"
        ? pricingConfig.manualOverrideRate
        : pricingConfig.bufferedRate
      : 1400;

    // 2. Validate Promo Code & compute authoritative server PriceQuote (percent & fixed)
    let appliedPromoRecord: any = null;
    let promoSpec: PromoCodeSpec | null = null;

    if (promoCodeStr) {
      const promo = await prisma.promoCode.findUnique({
        where: { code: promoCodeStr },
      });

      if (!promo) {
        return NextResponse.json(
          { error: `Promo code "${promoCodeStr}" was not found.`, code: "PROMO_NOT_FOUND" },
          { status: 400 }
        );
      }
      if (!promo.active) {
        return NextResponse.json(
          { error: `Promo code "${promoCodeStr}" is paused or inactive.`, code: "PROMO_INACTIVE" },
          { status: 400 }
        );
      }

      appliedPromoRecord = promo;
      const val = Number(promo.value);
      promoSpec = {
        id: promo.id,
        code: promo.code,
        value:
          promo.type === "percent"
            ? { kind: "percent", percent: val }
            : {
                kind: "fixed",
                offMinor: {
                  USD: Math.round(val * 100),
                  NGN: Math.ceil((val * effectiveRate) / 100) * 100 * 100,
                },
              },
        duration: { kind: "once" },
        window: {
          startsAt: promo.createdAt.toISOString(),
          endsAt: promo.expiresAt
            ? promo.expiresAt.toISOString()
            : new Date(Date.now() + 365 * 86_400_000).toISOString(),
        },
        eligiblePlans:
          promo.appliesTo === "all"
            ? ["pro", "plus", "ultra"]
            : [promo.appliesTo as "pro" | "plus" | "ultra"],
        eligibleIntervals:
          promo.billingPeriod === "both"
            ? ["monthly", "yearly"]
            : [promo.billingPeriod === "annual" ? "yearly" : "monthly"],
        maxRedemptions: promo.maxRedemptions ?? null,
        redemptionsUsed: promo.redemptionsCount,
        perAccountLimit: promo.perUserLimit ?? 1,
        accountRedemptionsUsed: 0,
        newSubscribersOnly: false,
        stackableWithYearly: false,
        status: promo.active ? "active" : "paused",
        version: 1,
      };
    }

    const quoteRes = quote({
      quoteId: `qt_${crypto.randomBytes(8).toString("hex")}`,
      planId: planId as "pro" | "plus" | "ultra",
      interval: interval === "year" ? "yearly" : "monthly",
      currency: "USD",
      fxRateNgnPerUsd: effectiveRate,
      promo: promoSpec,
      now: new Date(),
    });

    if (!quoteRes.ok) {
      return NextResponse.json(
        {
          error: quoteRes.message || "Promo code is not eligible for this plan or billing interval.",
          code: quoteRes.code || "PROMO_INELIGIBLE",
        },
        { status: 400 }
      );
    }

    const usdDueMinor = quoteRes.quote.dueNowMinor;
    const finalUsd = Math.max(0, Number((usdDueMinor / 100).toFixed(2)));
    const discountLabel = quoteRes.quote.label;

    // 3. Calculate Final Naira Price (rounded up to nearest ₦100, clamped >= 0)
    const finalPriceNgn = finalUsd <= 0 ? 0 : Math.ceil((finalUsd * effectiveRate) / 100) * 100;
    const amountKobo = finalPriceNgn * 100;

    const reference = `SUB_${planId.toUpperCase()}_${user.id.slice(-6)}_${Date.now()}`;
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY;

    // 5. If Paystack Live/Test key is available, initialize Paystack transaction
    if (paystackSecret && !paystackSecret.includes("placeholder")) {
      const paystackRes = await fetch("https://api.paystack.co/transaction/initialize", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${paystackSecret}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: user.email,
          amount: amountKobo,
          currency: "NGN",
          reference,
          callback_url: `${origin}/billing/success?tier=${planId}&ref=${reference}&session_id=${reference}${
            returnTo ? `&returnTo=${encodeURIComponent(returnTo)}` : ""
          }`,
          metadata: {
            userId: user.id,
            planId,
            interval,
            usdAmount: finalUsd,
            ngnAmount: finalPriceNgn,
            effectiveFxRate: effectiveRate,
            promoCode: quoteRes.ok && promoSpec ? promoSpec.code : undefined,
            discountLabel: discountLabel || undefined,
            quoteId: quoteRes.ok ? quoteRes.quote.id : undefined,
            nextChargeMinorUsd: quoteRes.ok ? quoteRes.quote.nextChargeMinor : undefined,
            nextChargeAt: quoteRes.ok ? quoteRes.quote.nextChargeAt : undefined,
            custom_fields: [
              {
                display_name: "Plan Tier",
                variable_name: "plan_tier",
                value: planId.toUpperCase(),
              },
              {
                display_name: "Billing Interval",
                variable_name: "billing_interval",
                value: interval === "year" ? "Annual" : "Monthly",
              },
              {
                display_name: "USD Amount",
                variable_name: "usd_amount",
                value: `$${finalUsd}`,
              },
              {
                display_name: "FX Rate (USD to NGN)",
                variable_name: "fx_rate",
                value: `₦${effectiveRate}/$1`,
              },
            ],
          },
        }),
      });

      const paystackData = await paystackRes.json();
      if (!paystackData.status) {
        throw new Error(paystackData.message || "Paystack checkout initialization failed");
      }

      // Workstream C: Promo redemptions are consumed ONLY on confirmed payment webhook,
      // never at checkout initialization (prevents double-counting and abandoned-checkout burn).
      return NextResponse.json({ url: paystackData.data.authorization_url });
    }

    // 6. Reject checkout when payment gateway key is not configured
    return NextResponse.json(
      {
        error:
          "Subscription checkout is temporarily unavailable because the payment gateway is not configured in this environment.",
      },
      { status: 503 }
    );
  } catch (error: any) {
    console.error("[Paystack Checkout Error]:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create checkout session" },
      { status: 500 }
    );
  }
}
