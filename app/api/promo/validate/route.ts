/**
 * Validates promo codes through the single pure quote() engine (Workstream C).
 * Includes IP brute-force rate limiting (10 req/min) and Lagos EOD window semantics.
 */
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { quote, lagosEndOfDayToUtcIso, type BillingInterval, type Currency, type PromoCodeSpec } from '@/lib/promos/quote';
import type { PlanTier } from '@/lib/plans';

const RATE_WINDOW_MS = 60_000;
const RATE_MAX_PER_IP = 10;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkIpRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || entry.resetAt <= now) {
    ipHits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= RATE_MAX_PER_IP) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function dbPromoToSpec(
  promo: {
    id: string;
    code: string;
    type: string;
    value: unknown;
    appliesTo: string;
    billingPeriod: string;
    expiresAt: Date | null;
    startsAt?: Date | null;
    endsAt?: Date | null;
    offUsdCents?: number | null;
    offNgnKobo?: number | null;
    durationKind?: string | null;
    durationCycles?: number | null;
    eligiblePlans?: string[];
    eligibleIntervals?: string[];
    newSubscribersOnly?: boolean;
    maxRedemptions: number | null;
    redemptionsCount: number;
    perUserLimit: number | null;
    stackableWithYearly: boolean;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
  },
  accountRedemptionsUsed = 0,
  fxRateNgnPerUsd?: number
): PromoCodeSpec {
  const numericVal = Number(promo.value || 0);
  const expiresUtc = (promo.endsAt ?? promo.expiresAt)
    ? (promo.endsAt ?? promo.expiresAt)!.toISOString()
    : lagosEndOfDayToUtcIso('2099-12-31');

  const eligiblePlans: PlanTier[] =
    Array.isArray(promo.eligiblePlans) && promo.eligiblePlans.length > 0
      ? (promo.eligiblePlans.map((p) => p.toLowerCase()) as PlanTier[])
      : promo.appliesTo === 'all'
      ? ['pro', 'plus', 'ultra']
      : [promo.appliesTo.toLowerCase() as PlanTier];

  const eligibleIntervals: BillingInterval[] =
    Array.isArray(promo.eligibleIntervals) && promo.eligibleIntervals.length > 0
      ? (promo.eligibleIntervals as BillingInterval[])
      : promo.billingPeriod === 'monthly'
      ? ['monthly']
      : promo.billingPeriod === 'annual' || promo.billingPeriod === 'yearly'
      ? ['yearly']
      : ['monthly', 'yearly'];

  const usdOffMinor = promo.offUsdCents ?? Math.round(numericVal * 100);
  const ngnOffMinor =
    promo.offNgnKobo ??
    (fxRateNgnPerUsd ? Math.ceil((numericVal * fxRateNgnPerUsd) / 100) * 100 * 100 : undefined);

  return {
    id: promo.id,
    code: promo.code.toUpperCase(),
    value:
      promo.type === 'percent'
        ? { kind: 'percent', percent: numericVal }
        : {
            kind: 'fixed',
            offMinor: {
              USD: usdOffMinor,
              ...(ngnOffMinor !== undefined ? { NGN: ngnOffMinor } : {}),
            },
          },
    duration:
      promo.durationKind === 'repeating' && promo.durationCycles
        ? { kind: 'repeating', cycles: promo.durationCycles }
        : promo.durationKind === 'forever'
        ? { kind: 'forever' }
        : { kind: 'once' },
    window: {
      startsAt: (promo.startsAt ?? promo.createdAt).toISOString(),
      endsAt: expiresUtc,
    },
    eligiblePlans,
    eligibleIntervals,
    maxRedemptions: promo.maxRedemptions,
    redemptionsUsed: promo.redemptionsCount,
    perAccountLimit: promo.perUserLimit ?? 1,
    accountRedemptionsUsed,
    newSubscribersOnly: Boolean(promo.newSubscribersOnly),
    stackableWithYearly: promo.stackableWithYearly,
    status: promo.active ? 'active' : 'paused',
    version: Math.max(1, Math.floor(promo.updatedAt.getTime() / 1000)),
  };
}

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';
    const rl = checkIpRateLimit(ip);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many promo checks. Please wait a moment and try again.', code: 'rate_limited', retry_after_sec: rl.retryAfterSec },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
    }
    const code = String(body.code || '').trim().toUpperCase();
    const rawPlan = String(body.plan || 'pro').toLowerCase();
    const planId: PlanTier =
      rawPlan === 'plus' || rawPlan === 'ultra' ? rawPlan : 'pro';
    const rawInterval = String(body.interval || 'monthly').toLowerCase();
    const interval: BillingInterval =
      rawInterval === 'year' || rawInterval === 'yearly' || rawInterval === 'annual'
        ? 'yearly'
        : 'monthly';
    const currency: Currency =
      String(body.currency || 'USD').toUpperCase() === 'NGN' ? 'NGN' : 'USD';
    const fxRateNgnPerUsd =
      typeof body.fxRateNgnPerUsd === 'number' && Number.isFinite(body.fxRateNgnPerUsd) && body.fxRateNgnPerUsd > 0
        ? body.fxRateNgnPerUsd
        : undefined;

    if (!code) {
      return NextResponse.json({ error: 'Please enter a promo code' }, { status: 400 });
    }

    const promo = await prisma.promoCode.findUnique({
      where: { code },
      include: { campaign: true },
    });

    if (!promo || !promo.active) {
      return NextResponse.json({ error: 'Invalid or inactive promo code', code: 'promo_inactive' }, { status: 404 });
    }

    const user = await getCurrentUser().catch(() => null);
    const isExistingSubscriber = Boolean(user && user.tier && user.tier.toLowerCase() !== 'free');
    const userUsedCount = user
      ? await prisma.promoRedemption
          .count({
            where: {
              promoId: promo.id,
              userId: user.id,
              OR: [
                { state: 'applied' },
                { state: 'reserved', reservedUntil: { gt: new Date() } },
              ],
            },
          })
          .catch(() => 0)
      : 0;
    const spec = dbPromoToSpec(promo, userUsedCount, fxRateNgnPerUsd);
    const quoteId = `qt_${crypto.randomBytes(6).toString('hex')}`;

    const result = quote({
      quoteId,
      planId,
      interval,
      currency,
      fxRateNgnPerUsd,
      promo: spec,
      now: new Date(),
      isExistingSubscriber,
    });

    if (!result.ok) {
      const status =
        result.code === 'promo_expired' || result.code === 'promo_limit_reached' ? 410 : 400;
      return NextResponse.json({ error: result.message, code: result.code }, { status });
    }

    const q = result.quote;
    return NextResponse.json({
      valid: true,
      code: promo.code,
      type: promo.type,
      value: Number(promo.value),
      appliesTo: promo.appliesTo,
      billingPeriod: promo.billingPeriod,
      stackableWithYearly: promo.stackableWithYearly,
      label: q.label,
      description: `${q.label} with code ${promo.code}`,
      quote: q,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Validation failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
