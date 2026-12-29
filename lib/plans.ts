export type PlanTier = 'free' | 'pro' | 'plus' | 'ultra';

export const TIER_ORDER: PlanTier[] = ['free', 'pro', 'plus', 'ultra'];

export interface TierPricing {
  id: 'pro' | 'plus' | 'ultra';
  name: string;
  monthlyUsd: number;
  yearlyMonthlyUsd: number;
  yearlyUsd: number;
}

/**
 * Single source of truth for subscription tier pricing (USD).
 */
export const TIER_PRICING: Record<'pro' | 'plus' | 'ultra', TierPricing> = {
  pro: {
    id: 'pro',
    name: 'Pro',
    monthlyUsd: 4.99,
    yearlyMonthlyUsd: 3.99,
    yearlyUsd: 47.88,
  },
  plus: {
    id: 'plus',
    name: 'Plus',
    monthlyUsd: 8.99,
    yearlyMonthlyUsd: 7.19,
    yearlyUsd: 86.28,
  },
  ultra: {
    id: 'ultra',
    name: 'Ultra',
    monthlyUsd: 11.99,
    yearlyMonthlyUsd: 9.59,
    yearlyUsd: 115.08,
  },
};

export interface PlanEntitlements {
  name: string;
  level: number;
  link_slots: number | null;
  scans_monthly: number | null;
  ai_budget_usd: number;
  mailing_lists: number;
  subscribers_max: number;
  campaigns_per_month: number;
  custom_domains: number | null;
  branded_footer: boolean;
  microsaas: {
    shortener: number | null;
    vcard: number | null;
    wifi: number | null;
    menu: number | null;
    form: number | null;
    review: number | null;
    ticket: number | null;
    coupon: number | null;
    signup_widget: number | null;
    landing_page: number | null;
  };
  routing: {
    time_scheduled: boolean;
    device_os: boolean;
    geo_country: boolean;
  };
  export: {
    png_300dpi: boolean;
    svg: boolean;
  };
}

/**
 * Entitlements calibrated strictly to existing codebase limits & Gmail capacity.
 * Kept as the single source of truth for both client UIs and server enforcement.
 */
export const PLANS: Record<PlanTier, PlanEntitlements> = {
  free: {
    name: 'Free',
    level: 0,
    link_slots: 5,
    scans_monthly: 1000,
    ai_budget_usd: 0.25,
    mailing_lists: 1,
    subscribers_max: 10,
    campaigns_per_month: 2,
    custom_domains: 0,
    branded_footer: true,
    microsaas: {
      shortener: 1,
      vcard: 1,
      wifi: 1,
      menu: 1,
      form: 0,
      review: 0,
      ticket: 0,
      coupon: 0,
      signup_widget: 0,
      landing_page: 1,
    },
    routing: {
      time_scheduled: false,
      device_os: false,
      geo_country: false,
    },
    export: {
      png_300dpi: true,
      svg: false,
    },
  },
  pro: {
    name: 'Pro',
    level: 1,
    link_slots: 50,
    scans_monthly: 25000,
    ai_budget_usd: 1.50,
    mailing_lists: 2,
    subscribers_max: 50,
    campaigns_per_month: 5,
    custom_domains: 0,
    branded_footer: true,
    microsaas: {
      shortener: 10,
      vcard: 5,
      wifi: 5,
      menu: 2,
      form: 1,
      review: 1,
      ticket: 0,
      coupon: 3,
      signup_widget: 0,
      landing_page: 3,
    },
    routing: {
      time_scheduled: true,
      device_os: true,
      geo_country: false,
    },
    export: {
      png_300dpi: true,
      svg: false,
    },
  },
  plus: {
    name: 'Plus',
    level: 2,
    link_slots: 500,
    scans_monthly: 250000,
    ai_budget_usd: 4.50,
    mailing_lists: 5,
    subscribers_max: 100,
    campaigns_per_month: 15,
    custom_domains: 1,
    branded_footer: false,
    microsaas: {
      shortener: 100,
      vcard: 25,
      wifi: 25,
      menu: 10,
      form: 10,
      review: 5,
      ticket: 10,
      coupon: 15,
      signup_widget: 5,
      landing_page: 10,
    },
    routing: {
      time_scheduled: true,
      device_os: true,
      geo_country: true,
    },
    export: {
      png_300dpi: true,
      svg: true,
    },
  },
  ultra: {
    name: 'Ultra',
    level: 3,
    link_slots: null,
    scans_monthly: null,
    ai_budget_usd: 9.00,
    mailing_lists: 10,
    subscribers_max: 500,
    campaigns_per_month: 30,
    custom_domains: null,
    branded_footer: false,
    microsaas: {
      shortener: null,
      vcard: null,
      wifi: null,
      menu: null,
      form: null,
      review: null,
      ticket: null,
      coupon: null,
      signup_widget: null,
      landing_page: null,
    },
    routing: {
      time_scheduled: true,
      device_os: true,
      geo_country: true,
    },
    export: {
      png_300dpi: true,
      svg: true,
    },
  },
};

export type GatedFeatureKey =
  | 'conditional_routing'
  | 'plus_routing_rules'
  | 'ultra_routing_rules'
  | 'geo_referrer_routing'
  | 'custom_domain'
  | 'business_profile_menu'
  | 'ai_qr_art'
  | 'svg_export'
  | 'pdf_print_export'
  | 'white_label'
  | 'landing_page'
  | 'visual_studio'
  | 'bulk_import'
  | 'campaign_analyst'
  | 'csv_export'
  | 'link_slots'
  | 'vcard_slots'
  | 'shortener_slots'
  | 'wifi_slots'
  | 'mailing_lists';

export interface FeatureRequirementSpec {
  key: GatedFeatureKey;
  label: string;
  requiredTier: PlanTier;
  summary: string;
}

/**
 * Single authoritative plan-to-feature registry pulled directly from existing codebase checks.
 */
export const FEATURE_REQUIREMENTS: Record<GatedFeatureKey, FeatureRequirementSpec> = {
  conditional_routing: {
    key: 'conditional_routing',
    label: 'Conditional & Schedule Routing',
    requiredTier: 'pro',
    summary: 'Time-slot & device OS redirect rules (up to 3 rules / 2 time slots on Pro)',
  },
  plus_routing_rules: {
    key: 'plus_routing_rules',
    label: 'Extended Routing Rules (4–10 rules / 3–5 time slots)',
    requiredTier: 'plus',
    summary: 'Plus supports up to 10 waterfall rules and 5 time slots',
  },
  ultra_routing_rules: {
    key: 'ultra_routing_rules',
    label: 'Unlimited Routing Rules (>10 rules / >5 time slots)',
    requiredTier: 'ultra',
    summary: 'Ultra unlocks unlimited waterfall rules and schedule slots',
  },
  geo_referrer_routing: {
    key: 'geo_referrer_routing',
    label: 'Country, Language & Referrer Routing',
    requiredTier: 'plus',
    summary: 'Geographic country, language, and traffic-source redirect rules',
  },
  custom_domain: {
    key: 'custom_domain',
    label: 'Custom Branded Domain',
    requiredTier: 'plus',
    summary: 'Serve links and QR codes on your own custom hostname',
  },
  business_profile_menu: {
    key: 'business_profile_menu',
    label: 'Customizable Business Profile / Catalog',
    requiredTier: 'pro',
    summary: 'Published storefronts, lookbooks, and digital menus',
  },
  ai_qr_art: {
    key: 'ai_qr_art',
    label: 'QR Art Studio Pro Export',
    requiredTier: 'plus',
    summary: 'Full-array backdrop art, club logo painter, Poster PDF & vector SVG exports (colors, shapes, gradients & Pure QR PNG are free)',
  },
  svg_export: {
    key: 'svg_export',
    label: 'Vector SVG Export',
    requiredTier: 'plus',
    summary: 'Infinite-scale lossless SVG graphics for print shops',
  },
  pdf_print_export: {
    key: 'pdf_print_export',
    label: 'Commercial PDF Print Export',
    requiredTier: 'plus',
    summary: 'Zero-margin offset print PDF templates',
  },
  white_label: {
    key: 'white_label',
    label: 'Remove DynamicQR Watermark',
    requiredTier: 'plus',
    summary: 'Hide DynamicQR branding on exports and hosted pages',
  },
  landing_page: {
    key: 'landing_page',
    label: 'Micro-Landing Page Builder (v2)',
    requiredTier: 'free',
    summary: 'Templates, list/grid services, logo upload & hosted mobile pages included free',
  },
  visual_studio: {
    key: 'visual_studio',
    label: 'Visual Studio Engine (v3)',
    requiredTier: 'plus',
    summary: 'Drag-and-drop canvas, 3 breakpoints, deep layer inspection & custom layout controls',
  },
  bulk_import: {
    key: 'bulk_import',
    label: 'Bulk Link Ingestion',
    requiredTier: 'pro',
    summary: 'Batch CSV/text link orchestration',
  },
  campaign_analyst: {
    key: 'campaign_analyst',
    label: 'AI Campaign Analyst',
    requiredTier: 'pro',
    summary: 'Automated scan diagnostics and strategy actions',
  },
  csv_export: {
    key: 'csv_export',
    label: 'CSV Scan History Export',
    requiredTier: 'pro',
    summary: 'Download detailed scan logs as CSV',
  },
  link_slots: {
    key: 'link_slots',
    label: 'Active QR Link Limit Reached',
    requiredTier: 'pro',
    summary: 'Additional published QR link slots beyond your current plan',
  },
  vcard_slots: {
    key: 'vcard_slots',
    label: 'Digital vCard Limit Reached',
    requiredTier: 'pro',
    summary: 'Additional published vCard profiles beyond your current plan',
  },
  shortener_slots: {
    key: 'shortener_slots',
    label: 'Short Link Limit Reached',
    requiredTier: 'pro',
    summary: 'Additional published smart short links beyond your current plan',
  },
  wifi_slots: {
    key: 'wifi_slots',
    label: 'Wi-Fi Portal Limit Reached',
    requiredTier: 'pro',
    summary: 'Additional published Wi-Fi QR cards beyond your current plan',
  },
  mailing_lists: {
    key: 'mailing_lists',
    label: 'Mailing List Limit Reached',
    requiredTier: 'pro',
    summary: 'Additional mailing lists beyond your current plan',
  },
};

export function normalizePlanTier(tierString?: string | null): PlanTier {
  const normalized = (tierString || 'free').toLowerCase();
  if (normalized === 'premium') return 'plus';
  if (normalized === 'pro' || normalized === 'plus' || normalized === 'ultra') {
    return normalized;
  }
  return 'free';
}

export function getPlanEntitlements(tierString?: string | null): PlanEntitlements {
  return PLANS[normalizePlanTier(tierString)];
}

export function canAccessFeature(
  userTier: string | null | undefined,
  requiredTier: PlanTier,
  isAdmin: boolean = false
): boolean {
  if (isAdmin) return true;
  const current = getPlanEntitlements(userTier);
  const required = PLANS[requiredTier];
  return current.level >= required.level;
}

export interface PublishRequirementEvaluation {
  allowed: boolean;
  currentTier: PlanTier;
  lowestCoveringPlan: PlanTier;
  upgradeButtonLabel: string;
  blockers: {
    key: GatedFeatureKey;
    label: string;
    requiredTier: PlanTier;
    summary: string;
  }[];
}

export function getLowestTierForQuota(
  quotaSelector: (e: PlanEntitlements) => number | null,
  neededTotal: number
): PlanTier {
  for (const tier of TIER_ORDER) {
    const cap = quotaSelector(PLANS[tier]);
    if (cap === null || cap >= neededTotal) {
      return tier;
    }
  }
  return 'ultra';
}

export function getRoutingFeatureKeys(
  rules: Array<{ conditions?: any }> | null | undefined
): GatedFeatureKey[] {
  if (!rules || rules.length === 0) return [];
  const keys: GatedFeatureKey[] = ['conditional_routing'];
  if (rules.length > 10) {
    keys.push('ultra_routing_rules');
  } else if (rules.length > 3) {
    keys.push('plus_routing_rules');
  }

  const scheduleCount = rules.filter(
    (r) =>
      Array.isArray(r.conditions) &&
      r.conditions.some((c: any) => c?.type === 'schedule' || c?.type === 'timeRange')
  ).length;
  if (scheduleCount > 5) {
    keys.push('ultra_routing_rules');
  } else if (scheduleCount > 2) {
    keys.push('plus_routing_rules');
  }

  const hasGeoOrReferrer = rules.some(
    (r) =>
      Array.isArray(r.conditions) &&
      r.conditions.some(
        (c: any) => c?.type === 'country' || c?.type === 'referrer' || c?.type === 'language'
      )
  );
  if (hasGeoOrReferrer) {
    keys.push('geo_referrer_routing');
  }

  return Array.from(new Set(keys));
}

/**
 * Evaluate all features and optional quota counts required to publish a design.
 * Always returns the lowest covering plan (Pro, Plus, or Ultra) across every requirement.
 */
export function evaluatePublishRequirements(params: {
  userTier?: string | null;
  isAdmin?: boolean;
  features?: GatedFeatureKey[];
  quotas?: {
    key: 'link_slots' | 'vcard_slots' | 'shortener_slots' | 'wifi_slots' | 'business_profile_menu' | 'mailing_lists';
    neededTotal: number;
    selector: (e: PlanEntitlements) => number | null;
    label?: string;
  }[];
}): PublishRequirementEvaluation {
  const currentTier = normalizePlanTier(params.userTier);
  if (params.isAdmin) {
    return {
      allowed: true,
      currentTier: 'ultra',
      lowestCoveringPlan: 'ultra',
      upgradeButtonLabel: 'Publish',
      blockers: [],
    };
  }

  const blockers: PublishRequirementEvaluation['blockers'] = [];
  const seen = new Set<string>();

  for (const fKey of params.features || []) {
    const spec = FEATURE_REQUIREMENTS[fKey];
    if (!spec) continue;
    if (!canAccessFeature(currentTier, spec.requiredTier, false) && !seen.has(fKey)) {
      seen.add(fKey);
      blockers.push({
        key: fKey,
        label: spec.label,
        requiredTier: spec.requiredTier,
        summary: spec.summary,
      });
    }
  }

  for (const q of params.quotas || []) {
    const allowedCap = q.selector(PLANS[currentTier]);
    if (allowedCap !== null && q.neededTotal > allowedCap) {
      const neededTier = getLowestTierForQuota(q.selector, q.neededTotal);
      const spec = FEATURE_REQUIREMENTS[q.key];
      if (!seen.has(q.key)) {
        seen.add(q.key);
        blockers.push({
          key: q.key,
          label: q.label || spec.label,
          requiredTier: neededTier,
          summary: `Uses ${q.neededTotal} (your ${PLANS[currentTier].name} plan includes ${allowedCap})`,
        });
      }
    }
  }

  if (blockers.length === 0) {
    return {
      allowed: true,
      currentTier,
      lowestCoveringPlan: currentTier,
      upgradeButtonLabel: 'Publish',
      blockers: [],
    };
  }

  let maxLevel = PLANS[currentTier].level;
  let lowestCoveringPlan: PlanTier = currentTier;
  for (const b of blockers) {
    const lvl = PLANS[b.requiredTier].level;
    if (lvl > maxLevel) {
      maxLevel = lvl;
      lowestCoveringPlan = b.requiredTier;
    }
  }

  return {
    allowed: false,
    currentTier,
    lowestCoveringPlan,
    upgradeButtonLabel: `Upgrade to ${PLANS[lowestCoveringPlan].name}`,
    blockers,
  };
}
