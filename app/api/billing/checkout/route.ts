import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { PLANS, stripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { getDomainPricingConfig } from "@/lib/domains/fxEngine";
import { getAppUrl } from "@/lib/config";
import { quote, type PromoCodeSpec } from "@/lib/promos/quote";
import { recordAuditEvent, requireWorkspacePermission } from "@/lib/rbac/workspace";
import { TIER_CONFIGS } from "@/lib/ai/flags";

export const dynamic = "force-dynamic";

const QUOTE_TTL_MS = 30 * 60 * 1000;

const checkoutSchema = z.object({
  planId: z.string().trim().min(1).max(20).optional().default("pro"),
  interval: z.enum(["month", "year"]).optional().default("month"),
  promoCode: z.string().trim().max(48).optional().default(""),
  returnTo: z.string().max(300).optional().default(""),
});

function sanitizeReturnTo(raw: string): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) {
    return "";
  }
  return raw;
}

export async function POST(req: NextRequest) {
  let reservedQuoteId: string | null = null;
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized. Please sign in first." }, { status: 401 });
    }

    const perm = await requireWorkspacePermission(user.id, "billing:manage");
    if (!perm.ok) {
      return NextResponse.json({ error: perm.error }, { status: perm.status });
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = checkoutSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid checkout payload." },
        { status: 400 }
      );
    }

    const planId = parsed.data.planId.toLowerCase();
    const interval = parsed.data.interval;
    const promoCodeStr = parsed.data.promoCode.toUpperCase();
    const returnTo = sanitizeReturnTo(parsed.data.returnTo);

    const plan = Object.hasOwn(PLANS, planId) ? PLANS[planId] : null;
    if (!plan) {
      return NextResponse.json({ error: "Invalid plan selected" }, { status: 400 });
    }

    const billingOwnerId = perm.ctx.ownerId;
    const billingOwner =
      billingOwnerId === user.id
        ? user
        : await prisma.user.findUnique({ where: { id: billingOwnerId } });
    if (!billingOwner) {
      return NextResponse.json({ error: "Workspace owner not found." }, { status: 404 });
    }

    const TIER_RANK: Record<string, number> = { anonymous: 0, free: 1, pro: 2, plus: 3, ultra: 4 };
    if ((TIER_RANK[planId] ?? 0) < (TIER_RANK[perm.ctx.ownerTier] ?? 1)) {
      return NextResponse.json(
        { error: "Cannot downgrade via checkout. Use Billing settings to switch to a lower plan." },
        { status: 409 }
      );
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

    // 2. Atomically validate Promo Code, compute server PriceQuote, and reserve redemption
    const txResult = await prisma.$transaction(async (tx) => {
      let appliedPromoRecord: Awaited<ReturnType<typeof tx.promoCode.findUnique>> = null;
      let promoSpec: PromoCodeSpec | null = null;

      if (promoCodeStr) {
        const promo = await tx.promoCode.findUnique({
          where: { code: promoCodeStr },
        });

        if (!promo) {
          return {
            ok: false as const,
            status: 400,
            error: `Promo code "${promoCodeStr}" was not found.`,
            code: "PROMO_NOT_FOUND",
          };
        }
        if (!promo.active || promo.status !== "active") {
          return {
            ok: false as const,
            status: 400,
            error: `Promo code "${promoCodeStr}" is paused or inactive.`,
            code: "PROMO_INACTIVE",
          };
        }

        const [activeGlobalReservations, userUsedCount] = await Promise.all([
          tx.promoRedemption.count({
            where: {
              promoId: promo.id,
              OR: [
                { state: "applied" },
                { state: "reserved", reservedUntil: { gt: now } },
              ],
            },
          }),
          tx.promoRedemption.count({
            where: {
              promoId: promo.id,
              userId: billingOwnerId,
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
          status: promo.status as "active" | "paused" | "archived",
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
        isExistingSubscriber: Boolean(billingOwner.tier && billingOwner.tier !== "free" && billingOwner.tier !== "anonymous"),
      });

      if (!quoteRes.ok) {
        return {
          ok: false as const,
          status: 400,
          error: quoteRes.message || "Promo code is not eligible for this plan or billing interval.",
          code: quoteRes.code || "PROMO_INELIGIBLE",
        };
      }

      const q = quoteRes.quote;
      const finalUsd = Math.max(0, Number((q.dueNowMinor / 100).toFixed(2)));
      const finalPriceNgn = finalUsd <= 0 ? 0 : Math.ceil((finalUsd * effectiveRate) / 100) * 100;
      const amountKobo = finalPriceNgn * 100;
      const reference = `SUB_${planId.toUpperCase()}_${billingOwnerId.slice(-6)}_${Date.now()}_${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
      const expiresAt = new Date(now.getTime() + QUOTE_TTL_MS);

      const createdQuote = await tx.priceQuote.create({
        data: {
          id: q.id,
          userId: billingOwnerId,
          planId,
          interval: interval === "year" ? "yearly" : "monthly",
          currency: "USD",
          fxRateNgnPerUsd: effectiveRate,
          listMinor: q.listMinor,
          promoId: appliedPromoRecord?.id ?? null,
          promoVersion: appliedPromoRecord?.version ?? null,
          promoCodeSnapshot: appliedPromoRecord?.code ?? null,
          offMinor: Math.max(0, q.listMinor - q.dueNowMinor),
          cyclesDiscounted:
            promoSpec?.duration.kind === "repeating"
              ? promoSpec.duration.cycles
              : promoSpec?.duration.kind === "forever"
              ? null
              : 1,
          dueNowMinor: q.dueNowMinor,
          nextChargeMinor: q.nextChargeMinor,
          nextChargeAt: new Date(q.nextChargeAt),
          expiresAt,
          label: q.label || "",
          checkoutRef: reference,
          status: amountKobo === 0 ? "accepted" : "open",
        },
      });

      if (appliedPromoRecord) {
        await tx.promoRedemption.create({
          data: {
            promoId: appliedPromoRecord.id,
            promoVersion: appliedPromoRecord.version || 1,
            userId: billingOwnerId,
            quoteId: createdQuote.id,
            state: amountKobo === 0 ? "applied" : "reserved",
            reservedUntil: expiresAt,
            appliedAt: amountKobo === 0 ? now : null,
            providerRef: reference,
          },
        });
        if (amountKobo === 0) {
          await tx.promoCode.update({
            where: { id: appliedPromoRecord.id },
            data: { redemptionsCount: { increment: 1 } },
          });
        }
      }

      if (amountKobo === 0) {
        const tierConfig = TIER_CONFIGS[planId] || TIER_CONFIGS.pro;
        const periodEnd = new Date(q.nextChargeAt);
        await tx.user.update({
          where: { id: billingOwnerId },
          data: { tier: planId },
        });
        await tx.aiCredit.upsert({
          where: { userId: billingOwnerId },
          create: {
            userId: billingOwnerId,
            monthlyLimitUsd: tierConfig.monthlyLimitUsd,
            usedThisMonth: 0,
          },
          update: { monthlyLimitUsd: tierConfig.monthlyLimitUsd },
        });
        await tx.subscription.upsert({
          where: { userId: billingOwnerId },
          create: {
            userId: billingOwnerId,
            provider: "promo",
            planId,
            interval: interval === "year" ? "yearly" : "monthly",
            currency: "USD",
            status: "active",
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
            nextChargeMinor: q.nextChargeMinor,
          },
          update: {
            planId,
            interval: interval === "year" ? "yearly" : "monthly",
            status: "active",
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
            nextChargeMinor: q.nextChargeMinor,
            cancelAtPeriodEnd: false,
            scheduledDowngradePlan: null,
          },
        });
        await tx.graceWindow.updateMany({
          where: { userId: billingOwnerId, status: "active" },
          data: { status: "cancelled_by_upgrade", restoredAt: now },
        });
        await tx.customDomain.updateMany({
          where: { userId: billingOwnerId, frozenAt: { not: null } },
          data: { frozenAt: null },
        });
        await tx.customerMailList.updateMany({
          where: { userId: billingOwnerId, frozenAt: { not: null } },
          data: { frozenAt: null },
        });
        await tx.workspaceMember.updateMany({
          where: { workspace: { ownerId: billingOwnerId }, frozenAt: { not: null } },
          data: { frozenAt: null },
        });
      }

      return {
        ok: true as const,
        persistedQuote: createdQuote,
        q,
        promoSpec,
        finalUsd,
        finalPriceNgn,
        amountKobo,
        reference,
      };
    });

    if (!txResult.ok) {
      return NextResponse.json(
        { error: txResult.error, code: txResult.code },
        { status: txResult.status }
      );
    }

    const { persistedQuote, q, promoSpec, finalUsd, finalPriceNgn, amountKobo, reference } = txResult;
    reservedQuoteId = persistedQuote.id;

    // 3. Handle 100%-off promo cleanly without sending a 0-amount request to Paystack
    if (amountKobo === 0) {
      await recordAuditEvent({
        workspaceId: perm.ctx.workspaceId,
        actorType: "user",
        actorId: user.id,
        actorLabel: user.email,
        onBehalfOfUserId: user.id,
        action: "billing.zero_total_promo_activated",
        resourceType: "PriceQuote",
        resourceId: persistedQuote.id,
        after: { planId, interval, promoCode: promoSpec?.code || null },
        ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
        userAgent: req.headers.get("user-agent"),
      }).catch(() => {});

      const successUrl = `${origin}/billing/success?tier=${planId}&ref=${reference}&session_id=${reference}${
        returnTo ? `&returnTo=${encodeURIComponent(returnTo)}` : ""
      }`;
      return NextResponse.json({ url: successUrl, quoteId: persistedQuote.id, zeroTotal: true });
    }

    const paystackSecret = process.env.PAYSTACK_SECRET_KEY;

    // 4. Initialize Paystack transaction when configured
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
            userId: billingOwnerId,
            initiatedByUserId: user.id,
            workspaceId: perm.ctx.workspaceId,
            planId,
            interval,
            usdAmount: finalUsd,
            ngnAmount: finalPriceNgn,
            effectiveFxRate: effectiveRate,
            promoCode: promoSpec?.code,
            discountLabel: q.label || undefined,
            quoteId: persistedQuote.id,
            nextChargeMinorUsd: q.nextChargeMinor,
            nextChargeAt: q.nextChargeAt,
          },
        }),
      });

      const paystackData = await paystackRes.json().catch(() => ({}));
      if (!paystackRes.ok || !paystackData?.status || !paystackData?.data?.authorization_url) {
        await prisma.promoRedemption
          .updateMany({
            where: { quoteId: persistedQuote.id, state: "reserved" },
            data: { state: "released", releasedAt: new Date(), releaseReason: "gateway_init_failed" },
          })
          .catch(() => {});
        console.error("[Paystack init rejected]:", paystackRes.status, paystackData?.message);
        return NextResponse.json(
          { error: "Unable to initialize payment checkout right now. Please try again shortly." },
          { status: 502 }
        );
      }

      return NextResponse.json({ url: paystackData.data.authorization_url, quoteId: persistedQuote.id });
    }

    // 5. Fallback to Stripe Checkout if Paystack is unconfigured and Stripe IS configured
    const stripeSecret = process.env.STRIPE_SECRET_KEY;
    if (stripeSecret && !stripeSecret.includes("placeholder")) {
      const unitAmountCents = Math.max(50, Math.round(q.dueNowMinor));
      const stripeSession = await stripe.checkout.sessions.create({
        mode: "payment",
        customer_email: user.email,
        line_items: [
          {
            price_data: {
              currency: "usd",
              unit_amount: unitAmountCents,
              product_data: {
                name: `DynamicQR ${plan.name} (${interval === "year" ? "Annual" : "Monthly"})`,
              },
            },
            quantity: 1,
          },
        ],
        success_url: `${origin}/billing/success?tier=${planId}&session_id={CHECKOUT_SESSION_ID}${
          returnTo ? `&returnTo=${encodeURIComponent(returnTo)}` : ""
        }`,
        cancel_url: `${origin}/pricing?plan=${planId}&interval=${interval}${
          returnTo ? `&returnTo=${encodeURIComponent(returnTo)}` : ""
        }`,
        metadata: {
          userId: billingOwnerId,
          initiatedByUserId: user.id,
          workspaceId: perm.ctx.workspaceId,
          planId,
          tier: planId,
          interval,
          quoteId: persistedQuote.id,
          promoCode: promoSpec?.code || "",
          nextChargeMinorUsd: String(q.nextChargeMinor),
        },
      });
      if (stripeSession.url) {
        await prisma.priceQuote
          .update({
            where: { id: persistedQuote.id },
            data: { checkoutRef: stripeSession.id },
          })
          .catch(() => {});
        return NextResponse.json({ url: stripeSession.url, quoteId: persistedQuote.id, provider: "stripe" });
      }
    }

    // Release reservation if neither gateway is configured in this environment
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
  } catch (error) {
    if (reservedQuoteId) {
      await prisma.promoRedemption
        .updateMany({
          where: { quoteId: reservedQuoteId, state: "reserved" },
          data: { state: "released", releasedAt: new Date(), releaseReason: "gateway_exception" },
        })
        .catch(() => {});
    }
    console.error("[Paystack Checkout Error]:", error);
    return NextResponse.json(
      { error: "Failed to create checkout session." },
      { status: 500 }
    );
  }
}
