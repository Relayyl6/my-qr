'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Check, ArrowRight, Loader2, Tag, X } from 'lucide-react';
import { TIER_PRICING } from '@/lib/plans';
import { computeTierDisplayPrice } from '@/lib/promos/display';

interface PricingTableProps {
  currentTier: string;
  isLoggedIn: boolean;
}

interface AppliedPromo {
  code: string;
  type: string;
  value: number;
  description: string;
  stackableWithYearly?: boolean;
  billingPeriod?: string;
}

function PricingTableContent({ currentTier, isLoggedIn }: PricingTableProps) {
  const searchParams = useSearchParams();
  const rawReturnTo = searchParams.get('returnTo') || '';
  const returnTo =
    rawReturnTo.startsWith('/') && !rawReturnTo.startsWith('//') && !rawReturnTo.includes('\\')
      ? rawReturnTo
      : '';
  const highlightedPlan = (searchParams.get('plan') || '').toLowerCase();
  const [interval, setInterval] = useState<'month' | 'year'>('month');
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [fxRate, setFxRate] = useState<number>(1400);
  const [activeCardIdx, setActiveCardIdx] = useState<number>(1);
  const cardsRowRef = useRef<HTMLDivElement>(null);

  const scrollToTierCard = (idx: number) => {
    setActiveCardIdx(idx);
    const row = cardsRowRef.current;
    if (!row) return;
    const card = row.children[idx] as HTMLElement | undefined;
    if (card) {
      row.scrollTo({
        left: card.offsetLeft - 16,
        behavior: 'smooth',
      });
    }
  };

  const handleCardsScroll = () => {
    const row = cardsRowRef.current;
    if (!row) return;
    const center = row.scrollLeft + row.clientWidth / 2;
    let closest = 0;
    let bestDist = Infinity;
    Array.from(row.children).forEach((child, idx) => {
      const el = child as HTMLElement;
      const elCenter = el.offsetLeft + el.offsetWidth / 2;
      const dist = Math.abs(elCenter - center);
      if (dist < bestDist) {
        bestDist = dist;
        closest = idx;
      }
    });
    setActiveCardIdx(closest);
  };

  // Fetch live buffered FX rate for Paystack NGN pricing
  useEffect(() => {
    fetch('/api/billing/rates')
      .then((res) => res.json())
      .then((data) => {
        if (data?.effectiveFxRate) setFxRate(data.effectiveFxRate);
      })
      .catch(() => {});
  }, []);

  // Promo code states
  const [promoInput, setPromoInput] = useState('');
  const [promoDrawerOpen, setPromoDrawerOpen] = useState(false);
  const [appliedPromo, setAppliedPromo] = useState<AppliedPromo | null>(null);
  const [validatingPromo, setValidatingPromo] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [expandedPlanFeatures, setExpandedPlanFeatures] = useState<Record<string, boolean>>({});

  // Check URL query param ?promo=... and ?interval=year
  useEffect(() => {
    const queryInterval = (searchParams.get('interval') || '').toLowerCase();
    let resolvedInterval: 'month' | 'year' | undefined;
    if (queryInterval === 'year' || queryInterval === 'yearly' || queryInterval === 'annual') {
      resolvedInterval = 'year';
      setInterval('year');
    } else if (queryInterval === 'month' || queryInterval === 'monthly') {
      resolvedInterval = 'month';
      setInterval('month');
    }
    const queryPromo = searchParams.get('promo');
    if (queryPromo) {
      setPromoInput(queryPromo.toUpperCase());
      validateAndApplyPromo(queryPromo.toUpperCase(), resolvedInterval);
    }
  }, [searchParams]);

  const validateAndApplyPromo = async (codeToTest: string, intervalOverride?: 'month' | 'year') => {
    if (!codeToTest.trim()) return;
    setValidatingPromo(true);
    setPromoError(null);
    try {
      const targetInterval = intervalOverride ?? interval;
      const res = await fetch('/api/promo/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: codeToTest.trim(),
          plan: 'pro',
          interval: targetInterval === 'year' ? 'yearly' : 'monthly',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPromoError(data.error || 'Invalid promo code');
        setAppliedPromo(null);
      } else {
        setAppliedPromo({
          code: data.code,
          type: data.type,
          value: Number(data.value),
          description: data.description || `${data.value}% discount applied`,
          stackableWithYearly: Boolean(data.stackableWithYearly),
          billingPeriod: data.billingPeriod || 'both',
        });
        setPromoError(null);
      }
    } catch (err: any) {
      setPromoError('Validation network error');
    } finally {
      setValidatingPromo(false);
    }
  };

  const handleApplyPromoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    validateAndApplyPromo(promoInput);
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoInput('');
    setPromoError(null);
  };

  const handleCheckout = async (planId: string) => {
    if (planId === 'free') {
      window.location.href = returnTo || '/';
      return;
    }

    if (!isLoggedIn) {
      const nextUrl = `/pricing?plan=${encodeURIComponent(planId)}&interval=${encodeURIComponent(interval)}${
        returnTo ? `&returnTo=${encodeURIComponent(returnTo)}` : ''
      }`;
      window.location.href = `/?auth=signin&next=${encodeURIComponent(nextUrl)}`;
      return;
    }

    setLoadingPlan(planId);
    setCheckoutError(null);
    try {
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId,
          interval,
          promoCode: appliedPromo?.code || undefined,
          returnTo: returnTo || undefined,
        }),
      });

      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        setCheckoutError(data.error || 'Failed to start checkout. Please try again.');
      }
    } catch (err: any) {
      setCheckoutError('Checkout error: ' + (err?.message || 'Unable to reach billing service.'));
    } finally {
      setLoadingPlan(null);
    }
  };

  const current = currentTier.toLowerCase();

  const formatUsd = (amount: number) => (Number.isInteger(amount) ? String(amount) : amount.toFixed(2));

  // Prices sourced from TIER_PRICING and matched to server quote() semantics
  const proPrice = computeTierDisplayPrice({
    monthlyUsd: TIER_PRICING.pro.monthlyUsd,
    yearlyUsd: TIER_PRICING.pro.yearlyUsd,
    yearlyMonthlyUsd: TIER_PRICING.pro.yearlyMonthlyUsd,
    interval,
    promo: appliedPromo,
  });
  const plusPrice = computeTierDisplayPrice({
    monthlyUsd: TIER_PRICING.plus.monthlyUsd,
    yearlyUsd: TIER_PRICING.plus.yearlyUsd,
    yearlyMonthlyUsd: TIER_PRICING.plus.yearlyMonthlyUsd,
    interval,
    promo: appliedPromo,
  });
  const ultraPrice = computeTierDisplayPrice({
    monthlyUsd: TIER_PRICING.ultra.monthlyUsd,
    yearlyUsd: TIER_PRICING.ultra.yearlyUsd,
    yearlyMonthlyUsd: TIER_PRICING.ultra.yearlyMonthlyUsd,
    interval,
    promo: appliedPromo,
  });
  const promoBlockedOnYearly =
    interval === 'year' && Boolean(appliedPromo) && proPrice.promoBlockedOnYearly;

  const proMonthly = { discounted: proPrice.discountedMonthlyEq, isDiscounted: proPrice.isDiscounted };
  const proAnnualMonthly = { discounted: proPrice.discountedMonthlyEq, isDiscounted: proPrice.isDiscounted };
  const proAnnualTotal = { discounted: proPrice.discountedTotal, isDiscounted: proPrice.isDiscounted };

  const plusMonthly = { discounted: plusPrice.discountedMonthlyEq, isDiscounted: plusPrice.isDiscounted };
  const plusAnnualMonthly = { discounted: plusPrice.discountedMonthlyEq, isDiscounted: plusPrice.isDiscounted };
  const plusAnnualTotal = { discounted: plusPrice.discountedTotal, isDiscounted: plusPrice.isDiscounted };

  const ultraMonthly = { discounted: ultraPrice.discountedMonthlyEq, isDiscounted: ultraPrice.isDiscounted };
  const ultraAnnualMonthly = { discounted: ultraPrice.discountedMonthlyEq, isDiscounted: ultraPrice.isDiscounted };
  const ultraAnnualTotal = { discounted: ultraPrice.discountedTotal, isDiscounted: ultraPrice.isDiscounted };

  // Naira conversions rounded to 100 NGN
  const calcNgn = (usdAmount: number) => Math.ceil((usdAmount * fxRate) / 100) * 100;

  return (
    <div className="space-y-5 sm:space-y-7 pb-20 md:pb-0">
      {highlightedPlan && ['pro', 'plus', 'ultra'].includes(highlightedPlan) && (
        <div className="max-w-xl mx-auto rounded-2xl border border-[#2F6B4F]/25 dark:border-[#34D399]/30 bg-[#2F6B4F]/8 dark:bg-[#34D399]/10 px-4 py-3 text-center text-xs sm:text-[13px] font-medium text-[#11140F] dark:text-white">
          <span className="font-bold uppercase text-[#2F6B4F] dark:text-[#34D399]">
            {highlightedPlan} Plan Recommended
          </span>{' '}
          to publish your saved draft. Your draft stays safe and will reopen after checkout.
        </div>
      )}
      {checkoutError && (
        <div
          role="alert"
          className="max-w-xl mx-auto rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs sm:text-[13px] font-medium text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3"
        >
          <span>{checkoutError}</span>
          <button
            type="button"
            onClick={() => setCheckoutError(null)}
            aria-label="Dismiss checkout error"
            className="p-1 rounded-lg hover:bg-rose-500/15 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {/* Interval Toggle */}
      <div className="flex items-center justify-center gap-3">
        <span
          className={`text-[14px] font-medium transition-colors ${
            interval === 'month' ? 'text-[#11140F] dark:text-white font-semibold' : 'text-[#11140F]/50 dark:text-white/40'
          }`}
        >
          Monthly Billing
        </span>
        <button
          onClick={() => setInterval(interval === 'month' ? 'year' : 'month')}
          className="relative inline-flex h-7 w-12 items-center rounded-full bg-[#11140F] dark:bg-white/20 p-1 transition-colors cursor-pointer"
          aria-label="Toggle annual billing"
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
              interval === 'year' ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
        <div className="flex items-center gap-2">
          <span
            className={`text-[14px] font-medium transition-colors ${
              interval === 'year' ? 'text-[#11140F] dark:text-white font-semibold' : 'text-[#11140F]/50 dark:text-white/40'
            }`}
          >
            Yearly Billing
          </span>
          <span className="rounded-full bg-[#2F6B4F]/10 dark:bg-[#34D399]/20 text-[#2F6B4F] dark:text-[#34D399] text-[11px] font-bold px-2.5 py-0.5 tracking-wide uppercase font-mono">
            Save 20%
          </span>
        </div>
      </div>

      {interval === 'year' && (
        <p className="text-center text-[11.5px] text-muted-foreground">
          Billed once upfront in a single payment — ${formatUsd(proAnnualTotal.discounted)}/yr Pro, ${formatUsd(plusAnnualTotal.discounted)}/yr Plus, or ${formatUsd(ultraAnnualTotal.discounted)}/yr Ultra for 12 full months.
        </p>
      )}

      {/* Mobile Single-Plan Segmented Control (Workstream B) */}
      <div className="md:hidden space-y-2 pt-1">
        <div
          role="tablist"
          aria-label="Choose a plan"
          className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-surface-2 border border-border"
        >
          {(['Free', 'Pro', 'Plus', 'Ultra'] as const).map((tierLabel, idx) => (
            <button
              key={tierLabel}
              type="button"
              role="tab"
              aria-selected={activeCardIdx === idx}
              onClick={() => scrollToTierCard(idx)}
              className={`min-h-[44px] px-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                activeCardIdx === idx
                  ? 'bg-brand text-brand-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {tierLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Single Active Plan on Mobile, Responsive Grid on Tablet/Desktop */}
      <div
        ref={cardsRowRef}
        onScroll={handleCardsScroll}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5 pt-3 md:pt-2 items-stretch"
      >
        {/* FREE PLAN */}
        <div className={`${activeCardIdx === 0 ? 'flex' : 'hidden md:flex'} rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-6 flex-col justify-between shadow-xs transition-shadow hover:shadow-md`}>
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xl font-bold text-[#11140F] dark:text-white">Free</h3>
                {current === 'free' && (
                  <span className="text-[10.5px] font-mono font-semibold bg-[#11140F]/6 dark:bg-white/10 text-[#11140F]/70 dark:text-white/75 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                    Current
                  </span>
                )}
              </div>
              <p className="mt-1 text-[13px] text-[#11140F]/60 dark:text-white/60 leading-snug">
                Start with permanent dynamic links and starter tools.
              </p>
            </div>

            <div>
              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-extrabold tracking-tight text-[#11140F] dark:text-white">$0</span>
                <span className="text-[13px] text-[#11140F]/50 dark:text-white/50">/mo</span>
              </div>
              <p className="mt-1 text-[11.5px] font-mono text-[#11140F]/45 dark:text-white/45">
                No sign-up needed to try &middot; no card needed
              </p>
            </div>

            <div className="border-t border-b border-[#11140F]/8 dark:border-white/10 divide-y divide-[#11140F]/6 dark:divide-white/8 text-[12px]">
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-[#11140F]/60 dark:text-white/60">Links &amp; Scans</span>
                <strong className="font-mono text-[#11140F] dark:text-white">5 &middot; 1,000/mo</strong>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-[#11140F]/60 dark:text-white/60">Mailing &amp; AI</span>
                <strong className="font-mono text-foreground">10 subs &middot; $0.25</strong>
              </div>
            </div>

            <ul className="space-y-2 text-[12.5px] text-[#11140F]/75 dark:text-white/80">
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0 mt-0.5" />
                <span>Sub-10ms 307 redirects</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0 mt-0.5" />
                <span>1 Shortener, 1 vCard &amp; 1 Wi-Fi QR</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0 mt-0.5" />
                <span>Micro-Landing Page Builder (v2)</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0 mt-0.5" />
                <span>Pure QR PNG + colors &amp; shapes</span>
              </li>
            </ul>
            {expandedPlanFeatures.free && (
              <ul className="space-y-1.5 pt-2 border-t border-border text-[12px] text-muted-foreground">
                <li>&bull; 7-day analytics &amp; 100-row CSV export</li>
                <li>&bull; 6 page templates, logo upload &amp; list/grid layout</li>
                <li>&bull; 14-day live Business Profile trial (+7d ext)</li>
                <li>&bull; 3 vCard Looks &amp; 2 Business Looks</li>
              </ul>
            )}
            <button
              type="button"
              onClick={() => setExpandedPlanFeatures((p) => ({ ...p, free: !p.free }))}
              className="text-xs font-semibold text-brand hover:underline cursor-pointer"
            >
              {expandedPlanFeatures.free ? 'Show fewer features' : 'See all features'}
            </button>
          </div>

          <div className="pt-6">
            <button
              onClick={() => handleCheckout('free')}
              disabled={current === 'free'}
              className="w-full rounded-xl border border-[#11140F]/15 dark:border-white/15 py-2.5 text-[13.5px] font-semibold text-[#11140F] dark:text-white hover:bg-[#EEF0EA] dark:hover:bg-white/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {current === 'free' ? 'Current Plan' : 'Select Free'}
            </button>
          </div>
        </div>

        {/* PRO PLAN (Featured / Most Popular) */}
        <div className={`${activeCardIdx === 1 ? 'flex' : 'hidden md:flex'} rounded-3xl border-2 border-[#11140F] dark:border-[#34D399] bg-white dark:bg-[#121811] p-6 flex-col justify-between shadow-lg relative ring-4 ring-[#11140F]/5 dark:ring-[#34D399]/15`}>
          {/* Most Popular Badge */}
          <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap z-10 px-3.5 py-0.5 rounded-full bg-[#11140F] dark:bg-[#34D399] text-[#96A689] dark:text-[#11140F] text-[10.5px] font-mono font-bold uppercase tracking-wider shadow-sm border border-white/20">
            Most Popular
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xl font-bold text-[#11140F] dark:text-white">Pro</h3>
                {current === 'pro' && (
                  <span className="text-[10.5px] font-mono font-semibold bg-[#2F6B4F]/10 dark:bg-[#34D399]/20 text-[#2F6B4F] dark:text-[#34D399] px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                    Current
                  </span>
                )}
              </div>
              <p className="mt-1 text-[13px] text-[#11140F]/60 dark:text-white/60 leading-snug">
                Smart routing, storefronts, and AI campaign tools.
              </p>
            </div>

            <div>
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-4xl font-extrabold tracking-tight text-[#11140F] dark:text-white">
                  ${formatUsd(interval === 'year' ? proAnnualMonthly.discounted : proMonthly.discounted)}
                </span>
                {(interval === 'year' ? proAnnualMonthly.isDiscounted : proMonthly.isDiscounted) && (
                  <span className="text-base line-through text-[#11140F]/40 dark:text-white/40 font-medium">
                    ${formatUsd(interval === 'year' ? TIER_PRICING.pro.yearlyMonthlyUsd : TIER_PRICING.pro.monthlyUsd)}
                  </span>
                )}
                <span className="text-[13px] text-[#11140F]/50 dark:text-white/50">/mo</span>
              </div>
              <p className="mt-1 text-[11.5px] font-mono text-[#2F6B4F] dark:text-[#34D399]">
                ₦{calcNgn(interval === 'year' ? proAnnualTotal.discounted : proMonthly.discounted).toLocaleString()} {interval === 'year' ? '/yr upfront' : '/mo'}
                {interval === 'year' && ` · $${formatUsd(proAnnualTotal.discounted)} billed once`}
              </p>
            </div>

            <div className="border-t border-b border-[#2F6B4F]/15 dark:border-[#34D399]/20 divide-y divide-[#11140F]/6 dark:divide-white/8 text-[12px]">
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-[#11140F]/65 dark:text-white/65">Links &amp; Scans</span>
                <strong className="font-mono text-[#2F6B4F] dark:text-[#34D399]">50 &middot; 25K/mo</strong>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-[#11140F]/65 dark:text-white/65">Mailing &amp; AI</span>
                <strong className="font-mono text-brand">50 subs &middot; $1.50/mo</strong>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[#2F6B4F] dark:text-[#34D399]">
                Everything in Free, plus:
              </div>
              <ul className="space-y-2 text-[12.5px] text-[#11140F]/85 dark:text-white/90">
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0 mt-0.5" />
                  <span>Time-slot &amp; iOS/Android routing</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0 mt-0.5" />
                  <span>Business Profiles, Menus &amp; Cart</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0 mt-0.5" />
                  <span>Print Studio &amp; AI Campaign Analyst</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0 mt-0.5" />
                  <span>2 lists &amp; 3 Mobile Landing Pages</span>
                </li>
              </ul>
              {expandedPlanFeatures.pro && (
                <ul className="space-y-1.5 pt-2 border-t border-border text-[12px] text-muted-foreground">
                  <li>&bull; 30-day analytics &amp; location heatmaps</li>
                  <li>&bull; 100-row bulk import &amp; 1-click undo</li>
                  <li>&bull; Wrapped shareable story images</li>
                </ul>
              )}
              <button
                type="button"
                onClick={() => setExpandedPlanFeatures((p) => ({ ...p, pro: !p.pro }))}
                className="text-xs font-semibold text-brand hover:underline cursor-pointer"
              >
                {expandedPlanFeatures.pro ? 'Show fewer features' : 'See all features'}
              </button>
            </div>
          </div>

          <div className="pt-6">
            <button
              onClick={() => handleCheckout('pro')}
              disabled={current === 'pro' || loadingPlan === 'pro'}
              className="w-full rounded-xl bg-[#11140F] dark:bg-[#34D399] py-2.5 text-[13.5px] font-semibold text-white dark:text-[#11140F] hover:bg-[#2A2E25] dark:hover:bg-[#34D399]/90 transition-colors flex items-center justify-center gap-2 shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {loadingPlan === 'pro' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : current === 'pro' ? (
                'Current Plan'
              ) : (
                <>
                  Upgrade to Pro
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* PLUS PLAN */}
        <div className={`${activeCardIdx === 2 ? 'flex' : 'hidden md:flex'} rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-6 flex-col justify-between shadow-xs transition-shadow hover:shadow-md`}>
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xl font-bold text-[#11140F] dark:text-white">Plus</h3>
                {current === 'plus' && (
                  <span className="text-[10.5px] font-mono font-semibold bg-blue-500/10 text-blue-700 dark:text-blue-300 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                    Current
                  </span>
                )}
              </div>
              <p className="mt-1 text-[13px] text-[#11140F]/60 dark:text-white/60 leading-snug">
                Custom domains, geo-routing, SVG art &amp; webhooks.
              </p>
            </div>

            <div>
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-4xl font-extrabold tracking-tight text-[#11140F] dark:text-white">
                  ${formatUsd(interval === 'year' ? plusAnnualMonthly.discounted : plusMonthly.discounted)}
                </span>
                {(interval === 'year' ? plusAnnualMonthly.isDiscounted : plusMonthly.isDiscounted) && (
                  <span className="text-base line-through text-[#11140F]/40 dark:text-white/40 font-medium">
                    ${formatUsd(interval === 'year' ? TIER_PRICING.plus.yearlyMonthlyUsd : TIER_PRICING.plus.monthlyUsd)}
                  </span>
                )}
                <span className="text-[13px] text-[#11140F]/50 dark:text-white/50">/mo</span>
              </div>
              <p className="mt-1 text-[11.5px] font-mono text-blue-700 dark:text-blue-300">
                ₦{calcNgn(interval === 'year' ? plusAnnualTotal.discounted : plusMonthly.discounted).toLocaleString()} {interval === 'year' ? '/yr upfront' : '/mo'}
                {interval === 'year' && ` · $${formatUsd(plusAnnualTotal.discounted)} billed once`}
              </p>
            </div>

            <div className="border-t border-b border-[#11140F]/8 dark:border-white/10 divide-y divide-[#11140F]/6 dark:divide-white/8 text-[12px]">
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-[#11140F]/60 dark:text-white/60">Links &amp; Scans</span>
                <strong className="font-mono text-blue-800 dark:text-blue-300">500 &middot; 250K/mo</strong>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-[#11140F]/60 dark:text-white/60">Mailing &amp; AI</span>
                <strong className="font-mono text-foreground">100 subs &middot; $4.50/mo</strong>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider font-semibold text-blue-700 dark:text-blue-300">
                Everything in Pro, plus:
              </div>
              <ul className="space-y-2 text-[12.5px] text-[#11140F]/85 dark:text-white/90">
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0 mt-0.5" />
                  <span>1 Custom Branded Domain</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0 mt-0.5" />
                  <span>Geo-country routing &amp; webhooks</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0 mt-0.5" />
                  <span>Visual Studio (v3) responsive canvas</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0 mt-0.5" />
                  <span>Full-array QR art, SVG &amp; PDF exports</span>
                </li>
              </ul>
              {expandedPlanFeatures.plus && (
                <ul className="space-y-1.5 pt-2 border-t border-border text-[12px] text-muted-foreground">
                  <li>&bull; 3 workspace seats &amp; RBAC roles</li>
                  <li>&bull; 500-row bulk import &amp; sandbox API keys</li>
                  <li>&bull; White-label pages &amp; scheduled digests</li>
                </ul>
              )}
              <button
                type="button"
                onClick={() => setExpandedPlanFeatures((p) => ({ ...p, plus: !p.plus }))}
                className="text-xs font-semibold text-brand hover:underline cursor-pointer"
              >
                {expandedPlanFeatures.plus ? 'Show fewer features' : 'See all features'}
              </button>
            </div>
          </div>

          <div className="pt-6">
            <button
              onClick={() => handleCheckout('plus')}
              disabled={current === 'plus' || loadingPlan === 'plus'}
              className="w-full rounded-xl border border-[#11140F]/20 dark:border-white/20 bg-white dark:bg-white/5 py-2.5 text-[13.5px] font-semibold text-[#11140F] dark:text-white hover:bg-[#EEF0EA] dark:hover:bg-white/10 transition-colors flex items-center justify-center gap-2 shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {loadingPlan === 'plus' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : current === 'plus' ? (
                'Current Plan'
              ) : (
                <>
                  Upgrade to Plus
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* ULTRA PLAN */}
        <div className={`${activeCardIdx === 3 ? 'flex' : 'hidden md:flex'} rounded-3xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-6 flex-col justify-between shadow-xs transition-shadow hover:shadow-md`}>
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xl font-bold text-[#11140F] dark:text-white">Ultra</h3>
                {current === 'ultra' && (
                  <span className="text-[10.5px] font-mono font-semibold bg-purple-500/15 text-purple-800 dark:text-purple-300 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                    Current
                  </span>
                )}
              </div>
              <p className="mt-1 text-[13px] text-[#11140F]/60 dark:text-white/60 leading-snug">
                Unlimited scale, API access &amp; enterprise email routing.
              </p>
            </div>

            <div>
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-4xl font-extrabold tracking-tight text-[#11140F] dark:text-white">
                  ${formatUsd(interval === 'year' ? ultraAnnualMonthly.discounted : ultraMonthly.discounted)}
                </span>
                {(interval === 'year' ? ultraAnnualMonthly.isDiscounted : ultraMonthly.isDiscounted) && (
                  <span className="text-base line-through text-[#11140F]/40 dark:text-white/40 font-medium">
                    ${formatUsd(interval === 'year' ? TIER_PRICING.ultra.yearlyMonthlyUsd : TIER_PRICING.ultra.monthlyUsd)}
                  </span>
                )}
                <span className="text-[13px] text-[#11140F]/50 dark:text-white/50">/mo</span>
              </div>
              <p className="mt-1 text-[11.5px] font-mono text-purple-700 dark:text-purple-300">
                ₦{calcNgn(interval === 'year' ? ultraAnnualTotal.discounted : ultraMonthly.discounted).toLocaleString()} {interval === 'year' ? '/yr upfront' : '/mo'}
                {interval === 'year' && ` · $${formatUsd(ultraAnnualTotal.discounted)} billed once`}
              </p>
            </div>

            <div className="border-t border-b border-[#11140F]/8 dark:border-white/10 divide-y divide-[#11140F]/6 dark:divide-white/8 text-[12px]">
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-[#11140F]/60 dark:text-white/60">Links &amp; Scans</span>
                <strong className="font-mono text-purple-800 dark:text-purple-300">Unlimited</strong>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <span className="text-[#11140F]/60 dark:text-white/60">Mailing &amp; AI</span>
                <strong className="font-mono text-foreground">500 subs &middot; $9.00/mo</strong>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider font-semibold text-purple-700 dark:text-purple-300">
                Everything in Plus, plus:
              </div>
              <ul className="space-y-2 text-[12.5px] text-[#11140F]/85 dark:text-white/90">
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0 mt-0.5" />
                  <span>Unlimited domains, storefronts &amp; bios</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0 mt-0.5" />
                  <span>Unlimited routing matrix &amp; REST API</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0 mt-0.5" />
                  <span>Wildcard *@domain &amp; DMARC shield</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] shrink-0 mt-0.5" />
                  <span>10 mailing lists &amp; 99.99% SLA</span>
                </li>
              </ul>
              {expandedPlanFeatures.ultra && (
                <ul className="space-y-1.5 pt-2 border-t border-border text-[12px] text-muted-foreground">
                  <li>&bull; 10 workspace seats &amp; audit CSV export</li>
                  <li>&bull; Live REST API keys, OAuth &amp; MCP writes</li>
                  <li>&bull; Full Look token editor &amp; custom CSS</li>
                </ul>
              )}
              <button
                type="button"
                onClick={() => setExpandedPlanFeatures((p) => ({ ...p, ultra: !p.ultra }))}
                className="text-xs font-semibold text-brand hover:underline cursor-pointer"
              >
                {expandedPlanFeatures.ultra ? 'Show fewer features' : 'See all features'}
              </button>
            </div>
          </div>

          <div className="pt-6">
            <button
              onClick={() => handleCheckout('ultra')}
              disabled={current === 'ultra' || loadingPlan === 'ultra'}
              className="w-full rounded-xl border border-[#11140F]/20 dark:border-white/20 bg-white dark:bg-white/5 py-2.5 text-[13.5px] font-semibold text-[#11140F] dark:text-white hover:bg-[#EEF0EA] dark:hover:bg-white/10 transition-colors flex items-center justify-center gap-2 shadow-xs disabled:opacity-50 cursor-pointer"
            >
              {loadingPlan === 'ultra' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : current === 'ultra' ? (
                'Current Plan'
              ) : (
                <>
                  Upgrade to Ultra
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Compact Promo Code Chip / Collapsible Input (Positioned below pricing cards) */}
      <div className="max-w-xl mx-auto space-y-2.5 pt-2">
        {appliedPromo ? (
          <div className="inline-flex flex-wrap items-center justify-center gap-2.5 w-full rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs">
            <Tag className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300 shrink-0" />
            <span className="font-mono font-bold text-emerald-900 dark:text-emerald-200">
              {appliedPromo.code}
            </span>
            <span className="rounded-full bg-emerald-600/15 text-emerald-800 dark:text-emerald-200 px-2 py-0.5 font-mono text-[11px] font-bold">
              {appliedPromo.type === 'percent' ? `${appliedPromo.value}% OFF` : `$${appliedPromo.value} OFF`}
            </span>
            <button
              type="button"
              onClick={handleRemovePromo}
              aria-label="Remove promo code"
              className="ml-auto min-h-[32px] px-2 rounded-lg text-xs font-semibold text-destructive hover:bg-destructive/10 inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Remove</span>
            </button>
          </div>
        ) : !promoDrawerOpen ? (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setPromoDrawerOpen(true)}
              className="min-h-[40px] px-4 rounded-full border border-border bg-surface-1 hover:bg-surface-2 text-xs font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Tag className="w-3.5 h-3.5 text-brand" />
              <span>Have a promo code?</span>
            </button>
          </div>
        ) : (
          <div className="p-3 sm:p-3.5 rounded-2xl border border-border bg-surface-1 shadow-xs">
            <form onSubmit={handleApplyPromoSubmit} className="flex flex-col sm:flex-row items-center gap-2">
              <div className="relative flex-1 w-full">
                <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  placeholder="Enter promo code (e.g. FESTIVE1)"
                  className="w-full min-h-[44px] pl-9 pr-3 text-xs font-mono font-medium rounded-xl border border-border bg-surface-2 text-foreground focus:outline-hidden focus:border-brand"
                />
              </div>
              <div className="flex items-center gap-1.5 w-full sm:w-auto">
                <button
                  type="submit"
                  disabled={validatingPromo || !promoInput.trim()}
                  className="flex-1 sm:flex-none min-h-[44px] px-4 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {validatingPromo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Apply'}
                </button>
                <button
                  type="button"
                  onClick={() => setPromoDrawerOpen(false)}
                  aria-label="Close promo code input"
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-border bg-surface-2 text-muted-foreground hover:text-foreground inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </form>
            {promoError && (
              <p className="text-[11.5px] text-destructive mt-2 font-medium">
                {promoError}
              </p>
            )}
          </div>
        )}
        {promoBlockedOnYearly && appliedPromo && (
          <p className="text-center text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-2">
            Code <span className="font-mono font-bold">{appliedPromo.code}</span> applies to Monthly billing only and does not stack with the 20% yearly discount. Switch back to Monthly to apply it.
          </p>
        )}
      </div>

      {/* Mobile Sticky Bottom CTA Bar (Workstream B) */}
      {(() => {
        const tiers = [
          { id: 'free', name: 'Free', price: '$0/mo', cta: current === 'free' ? 'Current Plan' : 'Start Free' },
          {
            id: 'pro',
            name: 'Pro',
            price: `$${formatUsd(interval === 'year' ? proAnnualMonthly.discounted : proMonthly.discounted)}/mo`,
            cta: current === 'pro' ? 'Current Plan' : 'Upgrade to Pro',
          },
          {
            id: 'plus',
            name: 'Plus',
            price: `$${formatUsd(interval === 'year' ? plusAnnualMonthly.discounted : plusMonthly.discounted)}/mo`,
            cta: current === 'plus' ? 'Current Plan' : 'Upgrade to Plus',
          },
          {
            id: 'ultra',
            name: 'Ultra',
            price: `$${formatUsd(interval === 'year' ? ultraAnnualMonthly.discounted : ultraMonthly.discounted)}/mo`,
            cta: current === 'ultra' ? 'Current Plan' : 'Upgrade to Ultra',
          },
        ] as const;
        const selected = tiers[activeCardIdx] || tiers[1];
        return (
          <div className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-surface-1/95 backdrop-blur-md px-4 py-3 flex items-center justify-between gap-3 shadow-lg">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground font-medium">{selected.name} Plan</p>
              <p className="text-base font-bold font-mono text-foreground leading-tight">{selected.price}</p>
            </div>
            <button
              type="button"
              onClick={() => handleCheckout(selected.id)}
              disabled={current === selected.id || loadingPlan === selected.id}
              className="min-h-[44px] px-5 rounded-full bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
            >
              {loadingPlan === selected.id ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>{selected.cta}</span>
                  {current !== selected.id && <ArrowRight className="w-4 h-4" />}
                </>
              )}
            </button>
          </div>
        );
      })()}
    </div>
  );
}

export default function PricingTable(props: PricingTableProps) {
  return (
    <Suspense fallback={<div className="py-12 text-center text-xs text-[#11140F]/50">Loading pricing plans...</div>}>
      <PricingTableContent {...props} />
    </Suspense>
  );
}
