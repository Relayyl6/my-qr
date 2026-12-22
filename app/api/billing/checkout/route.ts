import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUser } from "@/lib/auth";
import { PLANS } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { getDomainPricingConfig } from "@/lib/domains/fxEngine";
import { getAppUrl } from "@/lib/config";
import { quote, type PromoCodeSpec } from "@/lib/promos/quote";

export const dynamic = "force-dynamic";

const QUOTE_TTL_MS = 30 * 60 * 1000;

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
    const now = new Date();

    // 1. Fetch active buffered/manual FX Rate from Sovereignty Engine
    const pricingConfig = await getDomainPricingConfig().catch(() => null);
    const effectiveRate = pricingConfig
      ? pricingConfig.mode === "manual_override"
        ? pricingConfig.manualOverrideRate
        : pricingConfig.bufferedRate
      : 1400;

    // 2. Validate Promo Code & compute authoritative server PriceQuote (percent & fixed)
    let appliedPromoRecord: Awaited<ReturnType<typeof prisma.promoCode.findUnique>> = null;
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
      if (!promo.active || promo.status === "paused" || promo.status === "archived") {
        return NextResponse.json(
          { error: `Promo code "${promoCodeStr}" is paused or inactive.`, code: "PROMO_INACTIVE" },
          { status: 400 }
        );
      }

      // Count active unexpired reservations + applied redemptions
      const [activeGlobalReservations, userUsedCount] = await Promise.all([
        prisma.promoRedemption.count({
          where: {
            promoId: promo.id,
            OR: [
              { state: "applied" },
              { state: "reserved", reservedUntil: { gt: now } },
            ],
          },
        }),
        prisma.promoRedemption.count({
          where: {
            promoId: promo.id,
            userId: user.id,
            OR: [
              { state: "applied" },
              { state: "reserved", reservedUntil: { gt: now } },
            ],
          },
        }),
      ]);

      appliedPromoRecord = promo;
      const val = Number(promo.value);
      const usdOffMinor = promo.offUsdCents ?? Math.round(val * 100);
      const ngnOffMinor = promo.offNgnKobo ?? Math.ceil((val * effectiveRate) / 100) * 100 * 100;

      promoSpec = {
        id: promo.id,
        code: promo.code,
        value:
          promo.type === "percent"
            ? { kind: "percent", percent: val }
            : {
                kind: "fixed",
                offMinor: { USD: usdOffMinor, NGN: ngnOffMinor },
              },
        duration:
          promo.durationKind === "repeating" && promo.durationCycles
            ? { kind: "repeating", cycles: promo.durationCycles }
            : promo.durationKind === "forever"
            ? { kind: "forever" }
            : { kind: "once" },
        window: {
          startsAt: (promo.startsAt ?? promo.createdAt).toISOString(),
          endsAt: (promo.endsAt ?? promo.expiresAt)
            ? (promo.endsAt ?? promo.expiresAt)!.toISOString()
            : new Date(Date.now() + 365 * 86_400_000).toISOString(),
        },
        eligiblePlans:
          promo.eligiblePlans.length > 0
            ? (promo.eligiblePlans as ("pro" | "plus" | "ultra")[])
            : promo.appliesTo === "all"
            ? ["pro", "plus", "ultra"]
            : [promo.appliesTo as "pro" | "plus" | "ultra"],
        eligibleIntervals:
          promo.eligibleIntervals.length > 0
            ? (promo.eligibleIntervals as ("monthly" | "yearly")[])
            : promo.billingPeriod === "both"
            ? ["monthly", "yearly"]
            : [promo.billingPeriod === "annual" ? "yearly" : "monthly"],
        maxRedemptions: promo.maxRedemptions ?? null,
        redemptionsUsed: Math.max(promo.redemptionsCount, activeGlobalReservations),
        perAccountLimit: promo.perUserLimit ?? 1,
        accountRedemptionsUsed: userUsedCount,
        newSubscribersOnly: promo.newSubscribersOnly,
        stackableWithYearly: promo.stackableWithYearly,
        status: promo.active ? "active" : "paused",
        version: promo.version || 1,
      };
    }

    const quoteId = `qt_${crypto.randomBytes(8).toString("hex")}`;
    const quoteRes = quote({
      quoteId,
      planId: planId as "pro" | "plus" | "ultra",
      interval: interval === "year" ? "yearly" : "monthly",
      currency: "USD",
      fxRateNgnPerUsd: effectiveRate,
      promo: promoSpec,
      now,
      isExistingSubscriber: Boolean(user.tier && user.tier !== "free"),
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

    const q = quoteRes.quote;
    const usdDueMinor = q.dueNowMinor;
    const finalUsd = Math.max(0, Number((usdDueMinor / 100).toFixed(2)));
    const discountLabel = q.label;

    // 3. Calculate Final Naira Price (rounded up to nearest ₦100, clamped >= 0)
    const finalPriceNgn = finalUsd <= 0 ? 0 : Math.ceil((finalUsd * effectiveRate) / 100) * 100;
    const amountKobo = finalPriceNgn * 100;

    const reference = `SUB_${planId.toUpperCase()}_${user.id.slice(-6)}_${Date.now()}`;
    const expiresAt = new Date(now.getTime() + QUOTE_TTL_MS);

    // 4. Persist PriceQuote + atomic PromoRedemption reservation (state: 'reserved')
    const persistedQuote = await prisma.$transaction(async (tx) => {
      const createdQuote = await tx.priceQuote.create({
        data: {
          id: q.id,
          userId: user.id,
          planId,
          interval: interval === "year" ? "yearly" : "monthly",
          currency: "USD",
          fxRateNgnPerUsd: effectiveRate,
          listMinor: q.listMinor,
          promoId: appliedPromoRecord?.id ?? null,
          promoVersion: appliedPromoRecord?.version ?? null,
          promoCodeSnapshot: appliedPromoRecord?.code ?? null,
          offMinor: Math.max(0, q.listMinor - q.dueNowMinor),
          cyclesDiscounted: promoSpec?.duration.kind === "repeating" ? promoSpec.duration.cycles : 1,
          dueNowMinor: q.dueNowMinor,
          nextChargeMinor: q.nextChargeMinor,
          nextChargeAt: new Date(q.nextChargeAt),
          expiresAt,
          label: q.label || "",
          checkoutRef: reference,
          status: "open",
        },
      });

      if (appliedPromoRecord) {
        await tx.promoRedemption.create({
          data: {
            promoId: appliedPromoRecord.id,
            promoVersion: appliedPromoRecord.version || 1,
            userId: user.id,
            quoteId: createdQuote.id,
            state: "reserved",
            reservedUntil: expiresAt,
            providerRef: reference,
          },
        });
      }

      return createdQuote;
    });

    const paystackSecret = process.env.PAYSTACK_SECRET_KEY;

    // 5. Initialize Paystack transaction when configured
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
            promoCode: promoSpec?.code,
            discountLabel: discountLabel || undefined,
            quoteId: persistedQuote.id,
            nextChargeMinorUsd: q.nextChargeMinor,
            nextChargeAt: q.nextChargeAt,
          },
        }),
      });

      const paystackData = await paystackRes.json();
      if (!paystackData.status) {
        // Release reservation if Paystack failed to initialize
        await prisma.promoRedemption
          .updateMany({
            where: { quoteId: persistedQuote.id, state: "reserved" },
            data: { state: "released", releasedAt: new Date(), releaseReason: "gateway_init_failed" },
          })
          .catch(() => {});
        throw new Error(paystackData.message || "Paystack checkout initialization failed");
      }

      return NextResponse.json({ url: paystackData.data.authorization_url, quoteId: persistedQuote.id });
    }

    // Release reservation if gateway is unconfigured in this environment
    await prisma.promoRedemption
      .updateMany({
        where: { quoteId: persistedQuote.id, state: "reserved" },
        data: { state: "released", releasedAt: new Date(), releaseReason: "gateway_unconfigured" },
      })
      .catch(() => {});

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
