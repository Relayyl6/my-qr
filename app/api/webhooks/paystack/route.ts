import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { provisionDomainAndEmail } from '@/lib/domains/provisioning';
import { TIER_CONFIGS } from '@/lib/ai/flags';
import { GRACE_DAYS, PAYMENT_FAILED_GRACE_DAYS, RETENTION_DAYS } from '@/lib/lifecycle/grace';

export const dynamic = 'force-dynamic';

function verifyPaystackSignature(rawBody: string, signature: string, secret: string): boolean {
  const expected = crypto.createHmac('sha512', secret).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature.trim(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('x-paystack-signature');
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY;

    if (!paystackSecret || !signature) {
      return NextResponse.json({ error: 'Webhook signature verification unavailable' }, { status: 401 });
    }

    if (!verifyPaystackSignature(rawBody, signature, paystackSecret)) {
      return NextResponse.json({ error: 'Invalid Paystack signature' }, { status: 401 });
    }

    const event = JSON.parse(rawBody || '{}');
    const eventType = String(event.event || 'unknown');
    const reference = String(event.data?.reference || event.data?.subscription_code || event.data?.id || '');
    const eventKey = `${eventType}:${String(event.data?.id || reference || crypto.createHash('sha256').update(rawBody).digest('hex').slice(0, 16))}`;
    const payloadHash = crypto.createHash('sha256').update(rawBody).digest('hex');

    // Idempotency guard via PaymentWebhookEvent: mark 'pending' first so failures retry cleanly
    let webhookEventId: string | null = null;
    try {
      const createdEvt = await prisma.paymentWebhookEvent.create({
        data: {
          provider: 'paystack',
          eventKey,
          eventType,
          payloadHash,
          status: 'pending',
        },
      });
      webhookEventId = createdEvt.id;
    } catch (dupErr: any) {
      if (dupErr?.code === 'P2002') {
        const existingEvt = await prisma.paymentWebhookEvent
          .findUnique({
            where: { provider_eventKey: { provider: 'paystack', eventKey } },
            select: { id: true, status: true, processedAt: true },
          })
          .catch(() => null);
        if (
          existingEvt?.status === 'processed' ||
          (existingEvt?.status === 'pending' && Date.now() - existingEvt.processedAt.getTime() < 60_000)
        ) {
          return NextResponse.json({ received: true, duplicate: true });
        }
        webhookEventId = existingEvt?.id ?? null;
      } else {
        throw dupErr;
      }
    }

    if (eventType === 'charge.success') {
      if (!reference) {
        return NextResponse.json({ error: 'Reference missing' }, { status: 400 });
      }

      // 1. Handle Domain Orders
      const order = await prisma.domainOrder.findUnique({
        where: { paystackRef: reference },
      });

      if (order && (order.status === 'PENDING_PAYMENT' || order.status === 'PAID_AWAITING_FUNDS')) {
        try {
          await prisma.domainOrder.update({
            where: { id: order.id },
            data: { status: 'PROVISIONING' },
          });

          const { zoneId, nameservers } = await provisionDomainAndEmail(order);
          const regYears = order.registrationYears || 1;
          const expiresAt = order.expiresAt || new Date(Date.now() + regYears * 365 * 24 * 60 * 60 * 1000);

          await prisma.domainOrder.update({
            where: { id: order.id },
            data: {
              status: 'ACTIVE',
              cloudflareZoneId: zoneId,
              nameservers,
              expiresAt,
              errorMessage: null,
            },
          });
        } catch (err: any) {
          console.error('Domain provisioning caught error:', err);
          await prisma.domainOrder.update({
            where: { id: order.id },
            data: {
              status: 'PAID_AWAITING_FUNDS',
              errorMessage: err.message || 'Provisioning error',
            },
          });
        }
      }

      // 1.5. Handle Domain Renewals
      const meta = event.data?.metadata || {};
      if (meta.isRenewal && meta.orderId) {
        try {
          const existingOrder = await prisma.domainOrder.findUnique({
            where: { id: meta.orderId },
          });
          if (existingOrder) {
            const renewYears = Number(meta.years || 1);
            const currentExpiry = existingOrder.expiresAt ? new Date(existingOrder.expiresAt) : new Date();
            const baseDate = currentExpiry > new Date() ? currentExpiry : new Date();
            const newExpiresAt = new Date(baseDate.getTime() + renewYears * 365 * 24 * 60 * 60 * 1000);
            await prisma.domainOrder.update({
              where: { id: existingOrder.id },
              data: {
                status: 'ACTIVE',
                expiresAt: newExpiresAt,
                errorMessage: null,
              },
            });
          }
        } catch (renewErr: any) {
          console.error('[Paystack Webhook] Domain renewal error:', renewErr);
        }
      }

      // 2. Handle Subscription Upgrades (with PriceQuote, PromoRedemption, Subscription & GraceWindow cancel)
      const planId = (meta.planId || meta.tier || '').toLowerCase();
      const userId = meta.userId;

      if (userId && ['pro', 'plus', 'ultra'].includes(planId)) {
        try {
          // Verify paid amount & currency against server PriceQuote (converting USD cents -> NGN kobo!)
          const paidAmountMinor = Number(event.data?.amount ?? 0);
          const paidCurrency = String(event.data?.currency || 'NGN').toUpperCase();
          if (meta.quoteId) {
            const quote = await prisma.priceQuote
              .findUnique({
                where: { id: String(meta.quoteId) },
                select: { dueNowMinor: true, currency: true, fxRateNgnPerUsd: true, status: true, userId: true, planId: true },
              })
              .catch(() => null);
            if (!quote) {
              return NextResponse.json({ error: 'Referenced PriceQuote not found.' }, { status: 400 });
            }
            if (quote.status === 'paid') {
              if (webhookEventId) {
                await prisma.paymentWebhookEvent
                  .update({ where: { id: webhookEventId }, data: { status: 'processed' } })
                  .catch(() => {});
              }
              return NextResponse.json({ received: true, duplicate: true });
            }
            if (quote.userId !== userId || quote.planId.toLowerCase() !== planId) {
              return NextResponse.json({ error: 'Quote does not match subscription metadata.' }, { status: 400 });
            }
            const expectedKobo =
              quote.currency.toUpperCase() === 'NGN'
                ? quote.dueNowMinor
                : quote.dueNowMinor <= 0
                ? 0
                : Math.ceil(((quote.dueNowMinor / 100) * Number(quote.fxRateNgnPerUsd || 1400)) / 100) * 100 * 100;
            if (paidCurrency !== 'NGN' || paidAmountMinor < expectedKobo) {
              console.error('[Paystack Webhook] Amount mismatch against PriceQuote', {
                quoteId: meta.quoteId,
                expectedKobo,
                paidCurrency,
                paidAmountMinor,
              });
              if (webhookEventId) {
                await prisma.paymentWebhookEvent
                  .update({ where: { id: webhookEventId }, data: { status: 'failed' } })
                  .catch(() => {});
              }
              return NextResponse.json({ error: 'Payment amount below quoted total.' }, { status: 400 });
            }
          }

          const now = new Date();
          const interval = meta.interval === 'year' ? 'yearly' : 'monthly';
          const periodEnd = meta.nextChargeAt
            ? new Date(meta.nextChargeAt)
            : new Date(now.getTime() + (interval === 'yearly' ? 365 : 30) * 86_400_000);
          const tierConfig = TIER_CONFIGS[planId] || TIER_CONFIGS.pro;

          await prisma.$transaction(async (tx) => {
            await tx.user.update({
              where: { id: userId },
              data: { tier: planId },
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

            // Persist Subscription row with reusable Paystack auth & renewal amount (from PriceQuote, never discounted first charge)
            const renewalNgnKobo =
              typeof meta.nextChargeMinorUsd === 'number' && meta.nextChargeMinorUsd > 0
                ? Math.ceil(((meta.nextChargeMinorUsd / 100) * Number(meta.effectiveFxRate || 1400)) / 100) * 100 * 100
                : Number(event.data?.amount ?? 0);
            const subCode = typeof event.data?.subscription_code === 'string' && event.data.subscription_code ? event.data.subscription_code : undefined;
            const emailToken = typeof event.data?.email_token === 'string' && event.data.email_token ? event.data.email_token : undefined;
            await tx.subscription.upsert({
              where: { userId },
              create: {
                userId,
                provider: 'paystack',
                planId,
                interval,
                currency: 'NGN',
                status: 'active',
                providerCustomerCode: event.data?.customer?.customer_code ?? null,
                providerAuthorizationCode: event.data?.authorization?.authorization_code ?? null,
                providerSubscriptionCode: subCode ?? null,
                providerEmailToken: emailToken ?? null,
                currentPeriodStart: now,
                currentPeriodEnd: periodEnd,
                nextChargeMinor: renewalNgnKobo,
              },
              update: {
                provider: 'paystack',
                planId,
                interval,
                currency: 'NGN',
                status: 'active',
                providerCustomerCode: event.data?.customer?.customer_code ?? undefined,
                providerAuthorizationCode: event.data?.authorization?.authorization_code ?? undefined,
                providerSubscriptionCode: subCode,
                providerEmailToken: emailToken,
                currentPeriodStart: now,
                currentPeriodEnd: periodEnd,
                nextChargeMinor: renewalNgnKobo,
                cancelAtPeriodEnd: false,
                scheduledDowngradePlan: null,
              },
            });

            // Transition PriceQuote & PromoRedemption atomically
            if (meta.quoteId) {
              await tx.priceQuote.updateMany({
                where: { id: String(meta.quoteId), status: 'open' },
                data: { status: 'paid' },
              });
              const updatedRedemption = await tx.promoRedemption.updateMany({
                where: { quoteId: String(meta.quoteId), state: 'reserved' },
                data: { state: 'applied', appliedAt: now },
              });
              if (updatedRedemption.count > 0 && meta.promoCode) {
                await tx.promoCode.updateMany({
                  where: { code: String(meta.promoCode) },
                  data: { redemptionsCount: { increment: 1 } },
                });
              }
            } else if (meta.promoCode) {
              await tx.promoCode.updateMany({
                where: { code: String(meta.promoCode) },
                data: { redemptionsCount: { increment: 1 } },
              });
            }

            // Workstream Z: Cancel any active GraceWindow & unfreeze resources on upgrade
            await tx.graceWindow.updateMany({
              where: { userId, status: 'active' },
              data: { status: 'cancelled_by_upgrade', restoredAt: now },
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
        } catch (subErr: any) {
          console.error('[Paystack Webhook] Subscription upgrade error:', subErr);
          if (webhookEventId) {
            await prisma.paymentWebhookEvent
              .update({ where: { id: webhookEventId }, data: { status: 'failed' } })
              .catch(() => {});
          }
          return NextResponse.json({ error: 'Subscription upgrade failed, retry requested.' }, { status: 500 });
        }
      }
    } else if (eventType === 'subscription.create') {
      const subCode = typeof event.data?.subscription_code === 'string' ? event.data.subscription_code : '';
      const emailToken = typeof event.data?.email_token === 'string' ? event.data.email_token : '';
      const customerCode = typeof event.data?.customer?.customer_code === 'string' ? event.data.customer.customer_code : '';
      const customerEmail = String(event.data?.customer?.email || '').toLowerCase();
      if (subCode) {
        const sub =
          (customerCode
            ? await prisma.subscription.findFirst({ where: { provider: 'paystack', providerCustomerCode: customerCode } }).catch(() => null)
            : null) ||
          (customerEmail
            ? await prisma.user
                .findFirst({ where: { email: { equals: customerEmail, mode: 'insensitive' } }, select: { id: true } })
                .then((u) => (u ? prisma.subscription.findUnique({ where: { userId: u.id } }) : null))
                .catch(() => null)
            : null);
        if (sub) {
          await prisma.subscription
            .update({
              where: { id: sub.id },
              data: {
                providerSubscriptionCode: subCode,
                ...(emailToken ? { providerEmailToken: emailToken } : {}),
              },
            })
            .catch(() => {});
        }
      }
    } else if (eventType === 'subscription.disable' || eventType === 'invoice.payment_failed') {
      const subCode = String(event.data?.subscription_code || '');
      const customerEmail = String(event.data?.customer?.email || '').toLowerCase();
      const sub = subCode
        ? await prisma.subscription.findUnique({ where: { providerSubscriptionCode: subCode } }).catch(() => null)
        : null;
      const user = sub
        ? await prisma.user.findUnique({ where: { id: sub.userId } })
        : customerEmail
        ? await prisma.user.findFirst({ where: { email: { equals: customerEmail, mode: 'insensitive' } } })
        : null;

      if (sub) {
        await prisma.subscription
          .update({
            where: { id: sub.id },
            data: { status: eventType === 'invoice.payment_failed' ? 'past_due' : 'canceled', cancelAtPeriodEnd: false },
          })
          .catch(() => {});
      }

      if (user && user.tier && user.tier !== 'free') {
        const now = new Date();
        const graceDays =
          eventType === 'invoice.payment_failed' ? PAYMENT_FAILED_GRACE_DAYS : GRACE_DAYS;
        const graceEndsAt = new Date(now.getTime() + graceDays * 86_400_000);
        const retentionEndsAt = new Date(graceEndsAt.getTime() + RETENTION_DAYS * 86_400_000);
        const existingGrace = await prisma.graceWindow.findFirst({
          where: { userId: user.id, status: 'active' },
        });
        if (!existingGrace) {
          await prisma.graceWindow.create({
            data: {
              userId: user.id,
              fromPlan: user.tier,
              toPlan: 'free',
              reason: eventType === 'invoice.payment_failed' ? 'payment_failed' : 'cancellation',
              effectiveAt: now,
              graceEndsAt,
              retentionEndsAt,
              status: 'active',
            },
          });
        }
      }
    }

    if (webhookEventId) {
      await prisma.paymentWebhookEvent
        .update({ where: { id: webhookEventId }, data: { status: 'processed' } })
        .catch(() => {});
    }

    return NextResponse.json({ received: true });
  } catch (err: any) {
    console.error('Paystack webhook error:', err);
    return NextResponse.json({ error: 'Webhook error' }, { status: 500 });
  }
}
