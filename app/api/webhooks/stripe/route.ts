import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { TIER_CONFIGS } from "@/lib/ai/flags";
import { GRACE_DAYS, PAYMENT_FAILED_GRACE_DAYS, RETENTION_DAYS } from "@/lib/lifecycle/grace";
import Stripe from "stripe";

export async function POST(req: NextRequest) {
  const body = await req.text();
  const sig = req.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event: Stripe.Event;

  try {
    if (webhookSecret && sig) {
      event = stripe.webhooks.constructEvent(body, sig, webhookSecret);
    } else if (process.env.NODE_ENV !== "production" && process.env.ALLOW_UNSIGNED_STRIPE_TEST === "1") {
      event = JSON.parse(body) as Stripe.Event;
    } else {
      return NextResponse.json({ error: "Stripe webhook signature verification required" }, { status: 401 });
    }
  } catch (err: any) {
    console.error(`[Stripe Webhook Signature Error]:`, err.message);
    return NextResponse.json({ error: `Webhook Error: ${err.message}` }, { status: 400 });
  }

  // Idempotency via PaymentWebhookEvent: record as 'pending' first so failures can retry!
  let webhookEventId: string | null = null;
  try {
    const createdEvt = await prisma.paymentWebhookEvent.create({
      data: {
        provider: "stripe",
        eventKey: event.id,
        eventType: event.type,
        payloadHash: crypto.createHash("sha256").update(body).digest("hex"),
        status: "pending",
      },
    });
    webhookEventId = createdEvt.id;
  } catch (dupErr: any) {
    if (dupErr?.code === "P2002") {
      const existing = await prisma.paymentWebhookEvent
        .findUnique({
          where: { provider_eventKey: { provider: "stripe", eventKey: event.id } },
          select: { id: true, status: true, processedAt: true },
        })
        .catch(() => null);
      if (
        existing?.status === "processed" ||
        (existing?.status === "pending" && Date.now() - existing.processedAt.getTime() < 60_000)
      ) {
        return NextResponse.json({ received: true, duplicate: true });
      }
      webhookEventId = existing?.id ?? null;
    } else {
      throw dupErr;
    }
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.payment_status && session.payment_status !== "paid" && session.payment_status !== "no_payment_required") {
          break;
        }
        const userId = session.metadata?.userId;
        const rawTier = String(session.metadata?.tier || "").toLowerCase();
        if (!["pro", "plus", "ultra"].includes(rawTier)) {
          break;
        }
        const tier = rawTier;
        const subscriptionId = session.subscription as string;
        const isYearly = session.metadata?.interval === "year";
        const periodDays = isYearly ? 365 : 30;

        if (userId) {
          const now = new Date();
          const tierConfig = TIER_CONFIGS[tier] || TIER_CONFIGS.pro;

          await prisma.$transaction(async (tx) => {
            await tx.user.update({
              where: { id: userId },
              data: {
                tier,
                stripeSubscriptionId: subscriptionId || null,
                stripeCustomerId: (session.customer as string) || undefined,
              },
            });

            await tx.aiCredit.upsert({
              where: { userId },
              create: {
                userId,
                monthlyLimitUsd: tierConfig.monthlyLimitUsd,
                usedThisMonth: 0,
              },
              update: {
                monthlyLimitUsd: tierConfig.monthlyLimitUsd,
              },
            });

            await tx.subscription.upsert({
              where: { userId },
              create: {
                userId,
                provider: "stripe",
                planId: tier,
                interval: isYearly ? "yearly" : "monthly",
                currency: "USD",
                status: "active",
                providerCustomerCode: (session.customer as string) || null,
                providerSubscriptionCode: subscriptionId || null,
                currentPeriodStart: now,
                currentPeriodEnd: new Date(now.getTime() + periodDays * 86_400_000),
                nextChargeMinor:
                  session.metadata?.nextChargeMinorUsd && Number(session.metadata.nextChargeMinorUsd) > 0
                    ? Number(session.metadata.nextChargeMinorUsd)
                    : session.amount_total || 0,
              },
              update: {
                provider: "stripe",
                planId: tier,
                interval: isYearly ? "yearly" : "monthly",
                currency: "USD",
                status: "active",
                providerCustomerCode: (session.customer as string) || undefined,
                providerSubscriptionCode: subscriptionId || undefined,
                currentPeriodStart: now,
                currentPeriodEnd: new Date(now.getTime() + periodDays * 86_400_000),
                nextChargeMinor:
                  session.metadata?.nextChargeMinorUsd && Number(session.metadata.nextChargeMinorUsd) > 0
                    ? Number(session.metadata.nextChargeMinorUsd)
                    : session.amount_total ?? undefined,
                cancelAtPeriodEnd: false,
                scheduledDowngradePlan: null,
              },
            });

            // Cancel active GraceWindow & unfreeze on upgrade
            await tx.graceWindow.updateMany({
              where: { userId, status: "active" },
              data: { status: "cancelled_by_upgrade", restoredAt: now },
            });
            await tx.customDomain.updateMany({
              where: { userId, frozenAt: { not: null } },
              data: { frozenAt: null },
            });
            await tx.customerMailList.updateMany({
              where: { userId, frozenAt: { not: null } },
              data: { frozenAt: null },
            });
            await tx.workspaceMember.updateMany({
              where: { workspace: { ownerId: userId }, frozenAt: { not: null } },
              data: { frozenAt: null },
            });
          });
        }
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const subscriptionId =
          typeof (invoice as any).subscription === "string"
            ? (invoice as any).subscription
            : (invoice as any).subscription?.id || null;
        const customerId =
          typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id || null;
        const customerEmail = (invoice.customer_email || "").toLowerCase().trim();

        const user =
          (subscriptionId
            ? await prisma.user.findFirst({ where: { stripeSubscriptionId: subscriptionId } })
            : null) ||
          (customerId
            ? await prisma.user.findFirst({ where: { stripeCustomerId: customerId } })
            : null) ||
          (customerEmail
            ? await prisma.user.findFirst({
                where: { email: { equals: customerEmail, mode: "insensitive" } },
              })
            : null);

        if (user) {
          const now = new Date();
          const graceEndsAt = new Date(now.getTime() + PAYMENT_FAILED_GRACE_DAYS * 86_400_000);
          const retentionEndsAt = new Date(graceEndsAt.getTime() + RETENTION_DAYS * 86_400_000);

          await prisma.$transaction(async (tx) => {
            await tx.subscription.updateMany({
              where: { userId: user.id },
              data: { status: "past_due" },
            });

            // Start 10-day consistent reminder window; keep user on current plan & QR redirects live until Day 10
            if (user.tier && user.tier !== "free") {
              const existingGrace = await tx.graceWindow.findFirst({
                where: { userId: user.id, status: "active" },
              });
              if (!existingGrace) {
                await tx.graceWindow.create({
                  data: {
                    userId: user.id,
                    fromPlan: user.tier,
                    toPlan: "free",
                    reason: "payment_failed",
                    effectiveAt: now,
                    graceEndsAt,
                    retentionEndsAt,
                    status: "active",
                  },
                });
              }
            }
          });
        }
        break;
      }

      case "invoice.paid":
      case "invoice.payment_succeeded": {
        const invoice = event.data.object as Stripe.Invoice;
        const subscriptionId =
          typeof (invoice as any).subscription === "string"
            ? (invoice as any).subscription
            : (invoice as any).subscription?.id || null;
        const customerId =
          typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id || null;
        const user =
          (subscriptionId
            ? await prisma.user.findFirst({ where: { stripeSubscriptionId: subscriptionId } })
            : null) ||
          (customerId
            ? await prisma.user.findFirst({ where: { stripeCustomerId: customerId } })
            : null);
        if (user) {
          const now = new Date();
          await prisma.$transaction(async (tx) => {
            await tx.subscription.updateMany({
              where: { userId: user.id, status: { in: ["past_due", "trialing"] } },
              data: { status: "active" },
            });
            await tx.graceWindow.updateMany({
              where: { userId: user.id, status: "active", reason: "payment_failed" },
              data: { status: "cancelled_by_upgrade", restoredAt: now },
            });
            await tx.customDomain.updateMany({
              where: { userId: user.id, frozenAt: { not: null } },
              data: { frozenAt: null },
            });
            await tx.customerMailList.updateMany({
              where: { userId: user.id, frozenAt: { not: null } },
              data: { frozenAt: null },
            });
            await tx.workspaceMember.updateMany({
              where: { workspace: { ownerId: user.id }, frozenAt: { not: null } },
              data: { frozenAt: null },
            });
          });
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const user = await prisma.user.findFirst({
          where: { stripeSubscriptionId: subscription.id },
        });

        if (user) {
          const now = new Date();
          const previousTier = user.tier || "pro";
          const graceEndsAt = new Date(now.getTime() + GRACE_DAYS * 86_400_000);
          const retentionEndsAt = new Date(graceEndsAt.getTime() + RETENTION_DAYS * 86_400_000);

          await prisma.$transaction(async (tx) => {
            await tx.user.update({
              where: { id: user.id },
              data: {
                tier: "free",
                stripeSubscriptionId: null,
              },
            });

            await tx.aiCredit.updateMany({
              where: { userId: user.id },
              data: {
                monthlyLimitUsd: TIER_CONFIGS.free.monthlyLimitUsd,
              },
            });

            await tx.subscription.updateMany({
              where: { userId: user.id },
              data: {
                status: "canceled",
                cancelAtPeriodEnd: false,
              },
            });

            // Workstream Z: Open 30-day GraceWindow — printed QR codes keep redirecting
            const existingGrace = await tx.graceWindow.findFirst({
              where: { userId: user.id, status: "active" },
            });
            if (!existingGrace && previousTier !== "free") {
              await tx.graceWindow.create({
                data: {
                  userId: user.id,
                  fromPlan: previousTier,
                  toPlan: "free",
                  reason: "cancellation",
                  effectiveAt: now,
                  graceEndsAt,
                  retentionEndsAt,
                  status: "active",
                },
              });
            }
          });
        }
        break;
      }

      default:
        break;
    }

    if (webhookEventId) {
      await prisma.paymentWebhookEvent
        .update({ where: { id: webhookEventId }, data: { status: "processed" } })
        .catch(() => {});
    }

    return NextResponse.json({ received: true });
  } catch (error: any) {
    if (webhookEventId) {
      await prisma.paymentWebhookEvent
        .update({ where: { id: webhookEventId }, data: { status: "failed" } })
        .catch(() => {});
    }
    console.error("[Stripe Webhook Processing Error]:", error);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }
}
