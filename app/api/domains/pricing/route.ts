import { NextResponse } from 'next/server';
import { calculateNgnPricing, WHOLESALE_USD_PRICING, SUPPORTED_TLDS } from '@/lib/domains/namelaunch';
import {
  getDomainPricingConfig,
  getActivePricingConfigSync,
  DEFAULT_EXTRA_EMAIL_PRICE_NGN,
} from '@/lib/domains/fxEngine';

export const dynamic = 'force-dynamic';

const STOREFRONT_TLD_METADATA: Record<string, string> = {
  xyz: 'Modern & startups',
  site: 'Portfolios & creators',
  online: 'Everyday identity',
  store: 'E-commerce & retail',
  com: 'Global standard',
  net: 'Networks & infrastructure',
  org: 'Communities & NGOs',
  co: 'Startups & modern brands',
  io: 'Tech & SaaS',
  tech: 'Technology & innovation',
  app: 'Web & mobile apps',
  dev: 'Developers & engineers',
  me: 'Personal brand & portfolio',
  space: 'Creative spaces & ideas',
  design: 'Designers & creatives',
  art: 'Artists & galleries',
  live: 'Livestreams & events',
  link: 'Bio links & routing',
  shop: 'Online storefronts',
  cloud: 'Cloud services & SaaS',
  biz: 'Business ventures',
  club: 'Memberships & groups',
  pro: 'Professionals & experts',
  agency: 'Agencies & studios',
  digital: 'Digital products',
  vip: 'Exclusive access',
  one: 'All-in-one platforms',
  fit: 'Fitness & wellness',
  global: 'Worldwide reach',
  work: 'Portfolios & career',
};

export async function GET() {
  try {
    const config = await getDomainPricingConfig();
    const effectiveRate =
      config.mode === 'manual_override'
        ? config.manualOverrideRate
        : config.bufferedRate;

    const priceMap: Record<string, number> = {};
    const tlds = SUPPORTED_TLDS.map((tld) => {
      const baseUsd =
        ((config as any).tldWholesaleOverrides?.[tld]) ||
        WHOLESALE_USD_PRICING[tld] ||
        10.5;
      const pricing = calculateNgnPricing(baseUsd, tld, config);
      priceMap[tld] = pricing.totalNgn;
      return {
        tld,
        tagline: STOREFRONT_TLD_METADATA[tld] || 'Custom domain',
        priceNgn: pricing.totalNgn,
      };
    });

    return NextResponse.json(
      {
        tlds,
        priceMap,
        extraEmailPriceNgn: config?.extraEmailPriceNgn ?? DEFAULT_EXTRA_EMAIL_PRICE_NGN,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
          'Pragma': 'no-cache',
          'Expires': '0',
        },
      }
    );
  } catch (err: any) {
    const fallback = getActivePricingConfigSync();
    return NextResponse.json({
      tlds: [],
      priceMap: {},
      extraEmailPriceNgn: fallback.extraEmailPriceNgn ?? DEFAULT_EXTRA_EMAIL_PRICE_NGN,
    });
  }
}
