/**
 * Single authoritative Entitlements Matrix (Workstream X — Pass-2 Verified).
 * - `null` always means Unlimited (never `999999` or `$999.00`).
 * - Supports `anonymous | free | pro | plus | ultra` tiers.
 * - Supports `create` (current plan only) and `use` (current plan + active downgrade grace from Z).
 * - Canonical E14 status mapping: `403 entitlement_required` (feature gate), `402 limit_reached` (quota cap).
 */

import { TIER_PRICING, type PlanTier } from './plans';

export type ActorTier = 'anonymous' | PlanTier;

export const ACTOR_TIER_ORDER: readonly ActorTier[] = [
  'anonymous',
  'free',
  'pro',
  'plus',
  'ultra',
] as const;

export type RoutingDayScheduleLevel =
  | 'none'
  | 'weekdays_weekends'
  | 'custom_recurring'
  | 'multi_calendar_holidays';

export type RoutingTimezoneLevel = 'none' | 'all' | 'per_branch_sync';
export type SandboxAccessLevel = 'none' | 'read_only_quota' | 'full';

export interface EntitlementConfig {
  /** null = unlimited */
  links_total: number | null;
  scans_monthly: number | null;
  custom_back_half: boolean;
  aliases_per_link: number;
  redirect_301: boolean;
  utm_tracking: boolean;
  qr_custom_color: boolean;
  qr_logo_shapes_frames: boolean;
  qr_ai_art: boolean;
  qr_brand_kits: boolean;
  qr_export_png_300dpi: boolean;
  qr_export_print_sheets: boolean;
  qr_export_svg_pdf: boolean;
  qr_export_bulk_styled: boolean;
  routing_time_slots: number | null;
  routing_day_schedule: RoutingDayScheduleLevel;
  routing_timezones: RoutingTimezoneLevel;
  routing_device_os: boolean;
  routing_geo_country: boolean;
  routing_webhooks: boolean;
  link_activation_expiry: boolean;
  analytics_range_days: number;
  analytics_location_heatmap: boolean;
  /** null = unlimited rows; 100 on Free within 7-day range (Brief T3) */
  analytics_csv_export_rows: number | null;
  analytics_map_compare_utm: boolean;
  analytics_pdf_scheduled_ai: boolean;
  analytics_custom_layout: boolean;
  pages_live: number | null;
  pages_free_trial_business_page: boolean;
  page_templates_count: number;
  studio_commerce_forms_motion: boolean;
  studio_collections: boolean;
  studio_custom_css: boolean;
  studio_version_history: number;
  custom_domains: number | null;
  /** Controls removal of "Made with DynamicQR" badge */
  white_label: boolean;
  mailing_subscribers: number | null;
  email_blocks_media: boolean;
  email_blocks_promo_spotlight: boolean;
  email_blocks_per_recipient_wrapped: boolean;
  /** Stored in minor USD cents to keep integer math exact (Confirmed tightened margins: $0.25 / $1.50 / $4.50 / $9.00) */
  ai_credits_monthly_cents: number;
  bulk_import_rows_per_job: number;
  wrapped_story: boolean;
  wrapped_share_images: boolean;
  wrapped_public_and_email: boolean;
  wrapped_platform_studio: boolean;
  mcp_writes_per_day: number;
  rest_api_live_keys: boolean;
  sandbox_keys_oauth: boolean;
  sandbox_access: SandboxAccessLevel;
  agents_inline_brief: boolean;
  agents_link_campaign: boolean;
  agents_daily_background: boolean;
  agents_command_bar_plans: boolean;
  agents_auto_apply: boolean;
  agents_workspace_instructions: boolean;
  workspace_seats: number;
  activity_log_days: number;
  activity_log_csv_export: boolean;
  looks_vcard_count: number;
  looks_business_count: number;
  looks_fonts_corners: boolean;
  looks_layout_variants: boolean;
  looks_token_editor_detach: boolean;
}

export type EntitlementKey = keyof EntitlementConfig;

export const ENTITLEMENTS: Record<ActorTier, EntitlementConfig> = {
  anonymous: {
    links_total: 5,
    scans_monthly: 0, // Display-only basic counts (no monthly breakdown)
    custom_back_half: false,
    aliases_per_link: 0,
    redirect_301: false,
    utm_tracking: true,
    qr_custom_color: false,
    qr_logo_shapes_frames: false,
    qr_ai_art: false,
    qr_brand_kits: false,
    qr_export_png_300dpi: false,
    qr_export_print_sheets: false,
    qr_export_svg_pdf: false,
    qr_export_bulk_styled: false,
    routing_time_slots: 0,
    routing_day_schedule: 'none',
    routing_timezones: 'none',
    routing_device_os: false,
    routing_geo_country: false,
    routing_webhooks: false,
    link_activation_expiry: false,
    analytics_range_days: 0,
    analytics_location_heatmap: false,
    analytics_csv_export_rows: 0,
    analytics_map_compare_utm: false,
    analytics_pdf_scheduled_ai: false,
    analytics_custom_layout: false,
    pages_live: 0,
    pages_free_trial_business_page: false,
    page_templates_count: 0,
    studio_commerce_forms_motion: false,
    studio_collections: false,
    studio_custom_css: false,
    studio_version_history: 0,
    custom_domains: 0,
    white_label: false,
    mailing_subscribers: 0,
    email_blocks_media: false,
    email_blocks_promo_spotlight: false,
    email_blocks_per_recipient_wrapped: false,
    ai_credits_monthly_cents: 0,
    bulk_import_rows_per_job: 0,
    wrapped_story: false,
    wrapped_share_images: false,
    wrapped_public_and_email: false,
    wrapped_platform_studio: false,
    mcp_writes_per_day: 0,
    rest_api_live_keys: false,
    sandbox_keys_oauth: false,
    sandbox_access: 'none',
    agents_inline_brief: false,
    agents_link_campaign: false,
    agents_daily_background: false,
    agents_command_bar_plans: false,
    agents_auto_apply: false,
    agents_workspace_instructions: false,
    workspace_seats: 1,
    activity_log_days: 0,
    activity_log_csv_export: false,
    looks_vcard_count: 0,
    looks_business_count: 0,
    looks_fonts_corners: false,
    looks_layout_variants: false,
    looks_token_editor_detach: false,
  },
  free: {
    links_total: 5,
    scans_monthly: 1000,
    custom_back_half: true,
    aliases_per_link: 1,
    redirect_301: false,
    utm_tracking: true,
    qr_custom_color: true,
    qr_logo_shapes_frames: false,
    qr_ai_art: false,
    qr_brand_kits: false,
    qr_export_png_300dpi: true,
    qr_export_print_sheets: false,
    qr_export_svg_pdf: false,
    qr_export_bulk_styled: false,
    routing_time_slots: 0,
    routing_day_schedule: 'none',
    routing_timezones: 'none',
    routing_device_os: false,
    routing_geo_country: false,
    routing_webhooks: false,
    link_activation_expiry: false,
    analytics_range_days: 7,
    analytics_location_heatmap: false,
    analytics_csv_export_rows: 100,
    analytics_map_compare_utm: false,
    analytics_pdf_scheduled_ai: false,
    analytics_custom_layout: false,
    pages_live: 1,
    pages_free_trial_business_page: true,
    page_templates_count: 14,
    studio_commerce_forms_motion: false,
    studio_collections: false,
    studio_custom_css: false,
    studio_version_history: 3,
    custom_domains: 0,
    white_label: false,
    mailing_subscribers: 10,
    email_blocks_media: false,
    email_blocks_promo_spotlight: false,
    email_blocks_per_recipient_wrapped: false,
    ai_credits_monthly_cents: 25,
    bulk_import_rows_per_job: 25,
    wrapped_story: true,
    wrapped_share_images: false,
    wrapped_public_and_email: false,
    wrapped_platform_studio: false,
    mcp_writes_per_day: 20,
    rest_api_live_keys: false,
    sandbox_keys_oauth: false,
    sandbox_access: 'none',
    agents_inline_brief: true,
    agents_link_campaign: false,
    agents_daily_background: false,
    agents_command_bar_plans: false,
    agents_auto_apply: false,
    agents_workspace_instructions: false,
    workspace_seats: 1,
    activity_log_days: 30,
    activity_log_csv_export: false,
    looks_vcard_count: 3,
    looks_business_count: 2,
    looks_fonts_corners: false,
    looks_layout_variants: false,
    looks_token_editor_detach: false,
  },
  pro: {
    links_total: 50,
    scans_monthly: 25000,
    custom_back_half: true,
    aliases_per_link: 3,
    redirect_301: false,
    utm_tracking: true,
    qr_custom_color: true,
    qr_logo_shapes_frames: true,
    qr_ai_art: false,
    qr_brand_kits: false,
    qr_export_png_300dpi: true,
    qr_export_print_sheets: true,
    qr_export_svg_pdf: false,
    qr_export_bulk_styled: false,
    routing_time_slots: 2,
    routing_day_schedule: 'weekdays_weekends',
    routing_timezones: 'none',
    routing_device_os: true,
    routing_geo_country: false,
    routing_webhooks: false,
    link_activation_expiry: false,
    analytics_range_days: 30,
    analytics_location_heatmap: true,
    analytics_csv_export_rows: 100,
    analytics_map_compare_utm: false,
    analytics_pdf_scheduled_ai: false,
    analytics_custom_layout: false,
    pages_live: 3,
    pages_free_trial_business_page: false,
    page_templates_count: 32,
    studio_commerce_forms_motion: true,
    studio_collections: false,
    studio_custom_css: false,
    studio_version_history: 10,
    custom_domains: 0,
    white_label: false,
    mailing_subscribers: 50,
    email_blocks_media: true,
    email_blocks_promo_spotlight: false,
    email_blocks_per_recipient_wrapped: false,
    ai_credits_monthly_cents: 150,
    bulk_import_rows_per_job: 100,
    wrapped_story: true,
    wrapped_share_images: true,
    wrapped_public_and_email: false,
    wrapped_platform_studio: false,
    mcp_writes_per_day: 100,
    rest_api_live_keys: false,
    sandbox_keys_oauth: false,
    sandbox_access: 'none',
    agents_inline_brief: true,
    agents_link_campaign: true,
    agents_daily_background: false,
    agents_command_bar_plans: false,
    agents_auto_apply: false,
    agents_workspace_instructions: false,
    workspace_seats: 1,
    activity_log_days: 90,
    activity_log_csv_export: false,
    looks_vcard_count: 6,
    looks_business_count: 6,
    looks_fonts_corners: true,
    looks_layout_variants: false,
    looks_token_editor_detach: false,
  },
  plus: {
    links_total: 500,
    scans_monthly: 250000,
    custom_back_half: true,
    aliases_per_link: 10,
    redirect_301: false,
    utm_tracking: true,
    qr_custom_color: true,
    qr_logo_shapes_frames: true,
    qr_ai_art: true,
    qr_brand_kits: false,
    qr_export_png_300dpi: true,
    qr_export_print_sheets: true,
    qr_export_svg_pdf: true,
    qr_export_bulk_styled: false,
    routing_time_slots: 5,
    routing_day_schedule: 'custom_recurring',
    routing_timezones: 'all',
    routing_device_os: true,
    routing_geo_country: true,
    routing_webhooks: true,
    link_activation_expiry: true,
    analytics_range_days: 90,
    analytics_location_heatmap: true,
    analytics_csv_export_rows: 1000,
    analytics_map_compare_utm: true,
    analytics_pdf_scheduled_ai: false,
    analytics_custom_layout: false,
    pages_live: 10,
    pages_free_trial_business_page: false,
    page_templates_count: 44,
    studio_commerce_forms_motion: true,
    studio_collections: true,
    studio_custom_css: false,
    studio_version_history: 30,
    custom_domains: 1,
    white_label: true,
    mailing_subscribers: 100,
    email_blocks_media: true,
    email_blocks_promo_spotlight: true,
    email_blocks_per_recipient_wrapped: false,
    ai_credits_monthly_cents: 450,
    bulk_import_rows_per_job: 1000,
    wrapped_story: true,
    wrapped_share_images: true,
    wrapped_public_and_email: true,
    wrapped_platform_studio: false,
    mcp_writes_per_day: 500,
    rest_api_live_keys: false,
    sandbox_keys_oauth: true,
    sandbox_access: 'read_only_quota',
    agents_inline_brief: true,
    agents_link_campaign: true,
    agents_daily_background: true,
    agents_command_bar_plans: false,
    agents_auto_apply: false,
    agents_workspace_instructions: false,
    workspace_seats: 3,
    activity_log_days: 365,
    activity_log_csv_export: true,
    looks_vcard_count: 7,
    looks_business_count: 9,
    looks_fonts_corners: true,
    looks_layout_variants: true,
    looks_token_editor_detach: false,
  },
  ultra: {
    links_total: null,
    scans_monthly: null,
    custom_back_half: true,
    aliases_per_link: 50,
    redirect_301: true,
    utm_tracking: true,
    qr_custom_color: true,
    qr_logo_shapes_frames: true,
    qr_ai_art: true,
    qr_brand_kits: true,
    qr_export_png_300dpi: true,
    qr_export_print_sheets: true,
    qr_export_svg_pdf: true,
    qr_export_bulk_styled: true,
    routing_time_slots: null,
    routing_day_schedule: 'multi_calendar_holidays',
    routing_timezones: 'per_branch_sync',
    routing_device_os: true,
    routing_geo_country: true,
    routing_webhooks: true,
    link_activation_expiry: true,
    analytics_range_days: 365,
    analytics_location_heatmap: true,
    analytics_csv_export_rows: null,
    analytics_map_compare_utm: true,
    analytics_pdf_scheduled_ai: true,
    analytics_custom_layout: true,
    pages_live: null,
    pages_free_trial_business_page: false,
    page_templates_count: 50,
    studio_commerce_forms_motion: true,
    studio_collections: true,
    studio_custom_css: true,
    studio_version_history: 100,
    custom_domains: null,
    white_label: true,
    mailing_subscribers: 500,
    email_blocks_media: true,
    email_blocks_promo_spotlight: true,
    email_blocks_per_recipient_wrapped: true,
    ai_credits_monthly_cents: 900,
    bulk_import_rows_per_job: 5000,
    wrapped_story: true,
    wrapped_share_images: true,
    wrapped_public_and_email: true,
    wrapped_platform_studio: true,
    mcp_writes_per_day: 2000,
    rest_api_live_keys: true,
    sandbox_keys_oauth: true,
    sandbox_access: 'full',
    agents_inline_brief: true,
    agents_link_campaign: true,
    agents_daily_background: true,
    agents_command_bar_plans: true,
    agents_auto_apply: true,
    agents_workspace_instructions: true,
    workspace_seats: 10,
    activity_log_days: 730,
    activity_log_csv_export: true,
    looks_vcard_count: 8,
    looks_business_count: 10,
    looks_fonts_corners: true,
    looks_layout_variants: true,
    looks_token_editor_detach: true,
  },
};

export interface EntitlementActor {
  tier: ActorTier;
  isAdmin?: boolean;
  /** Active downgrade grace window from Workstream Z (used only when mode === 'use'). */
  graceFromTier?: PlanTier | null;
  graceEndsAt?: string | null;
}

export interface EntitlementCheckResult {
  allowed: boolean;
  key: EntitlementKey;
  effectiveTier: ActorTier;
  limit: number | boolean | string | null;
  used: number;
  /** true when blocked by a numeric quota cap (HTTP 402 limit_reached); false for feature gate (HTTP 403 entitlement_required) */
  isQuotaCap: boolean;
  httpStatus: 200 | 402 | 403;
  errorCode: null | 'limit_reached' | 'entitlement_required';
  reason: string | null;
  upgradeTo: PlanTier | null;
  upgradePriceMonthlyUsd: number | null;
}

export function normalizeActorTier(tier?: string | null): ActorTier {
  const clean = String(tier || 'free').toLowerCase();
  if (clean === 'premium') return 'plus';
  if (clean === 'anonymous' || clean === 'free' || clean === 'pro' || clean === 'plus' || clean === 'ultra') {
    return clean;
  }
  return 'free';
}

export function resolveEffectiveTier(
  actor: EntitlementActor,
  mode: 'create' | 'use' = 'create',
  now: Date = new Date()
): ActorTier {
  if (actor.isAdmin) return 'ultra';
  const current = normalizeActorTier(actor.tier);
  if (
    mode === 'use' &&
    actor.graceFromTier &&
    actor.graceEndsAt &&
    new Date(actor.graceEndsAt).getTime() > now.getTime()
  ) {
    const currentIdx = ACTOR_TIER_ORDER.indexOf(current);
    const graceIdx = ACTOR_TIER_ORDER.indexOf(actor.graceFromTier);
    if (graceIdx > currentIdx) return actor.graceFromTier;
  }
  return current;
}

export function findLowestUnlockingTier(
  key: EntitlementKey,
  neededUsage: number = 1
): PlanTier | null {
  for (const tier of ['free', 'pro', 'plus', 'ultra'] as PlanTier[]) {
    const val = ENTITLEMENTS[tier][key];
    if (typeof val === 'boolean') {
      if (val) return tier;
    } else if (typeof val === 'string') {
      if (val !== 'none') return tier;
    } else if (val === null || val >= neededUsage) {
      return tier;
    }
  }
  return 'ultra';
}

/**
 * Single authoritative entitlement check function (Workstream X).
 * - Boolean / enum gates return `403 entitlement_required` (`isQuotaCap: false`).
 * - Numeric caps (`limit !== null && usage > limit`) return `402 limit_reached` (`isQuotaCap: true`).
 */
export function checkEntitlement(
  actor: EntitlementActor,
  key: EntitlementKey,
  usage: number = 1,
  options?: { mode?: 'create' | 'use'; now?: Date }
): EntitlementCheckResult {
  const effectiveTier = resolveEffectiveTier(actor, options?.mode ?? 'create', options?.now);
  const config = ENTITLEMENTS[effectiveTier];
  const limit = config[key];

  if (typeof limit === 'boolean') {
    if (limit) {
      return {
        allowed: true,
        key,
        effectiveTier,
        limit,
        used: usage,
        isQuotaCap: false,
        httpStatus: 200,
        errorCode: null,
        reason: null,
        upgradeTo: null,
        upgradePriceMonthlyUsd: null,
      };
    }
    const upgradeTo = findLowestUnlockingTier(key, 1);
    return {
      allowed: false,
      key,
      effectiveTier,
      limit,
      used: usage,
      isQuotaCap: false,
      httpStatus: 403,
      errorCode: 'entitlement_required',
      reason:
        effectiveTier === 'anonymous'
          ? 'Create an account to unlock this feature.'
          : `Requires ${upgradeTo ? upgradeTo.toUpperCase() : 'a higher'} plan.`,
      upgradeTo,
      upgradePriceMonthlyUsd:
        upgradeTo && upgradeTo !== 'free' ? TIER_PRICING[upgradeTo].monthlyUsd : null,
    };
  }

  if (typeof limit === 'string') {
    if (limit !== 'none') {
      return {
        allowed: true,
        key,
        effectiveTier,
        limit,
        used: usage,
        isQuotaCap: false,
        httpStatus: 200,
        errorCode: null,
        reason: null,
        upgradeTo: null,
        upgradePriceMonthlyUsd: null,
      };
    }
    const upgradeTo = findLowestUnlockingTier(key, 1);
    return {
      allowed: false,
      key,
      effectiveTier,
      limit,
      used: usage,
      isQuotaCap: false,
      httpStatus: 403,
      errorCode: 'entitlement_required',
      reason:
        effectiveTier === 'anonymous'
          ? 'Create an account to unlock this feature.'
          : `Requires ${upgradeTo ? upgradeTo.toUpperCase() : 'a higher'} plan.`,
      upgradeTo,
      upgradePriceMonthlyUsd:
        upgradeTo && upgradeTo !== 'free' ? TIER_PRICING[upgradeTo].monthlyUsd : null,
    };
  }

  // Unlimited (`null`)
  if (limit === null || usage <= limit) {
    return {
      allowed: true,
      key,
      effectiveTier,
      limit,
      used: usage,
      isQuotaCap: false,
      httpStatus: 200,
      errorCode: null,
      reason: null,
      upgradeTo: null,
      upgradePriceMonthlyUsd: null,
    };
  }

  const upgradeTo = findLowestUnlockingTier(key, usage);
  return {
    allowed: false,
    key,
    effectiveTier,
    limit,
    used: usage,
    isQuotaCap: true,
    httpStatus: 402,
    errorCode: 'limit_reached',
    reason:
      effectiveTier === 'anonymous'
        ? `Anonymous limit reached (${limit}). Create a free account to continue.`
        : `Plan limit reached (${limit}). Upgrade to ${upgradeTo?.toUpperCase() || 'a higher plan'}.`,
    upgradeTo,
    upgradePriceMonthlyUsd:
      upgradeTo && upgradeTo !== 'free' ? TIER_PRICING[upgradeTo].monthlyUsd : null,
  };
}

export function formatEntitlementLimit(limit: number | null): string {
  return limit === null ? 'Unlimited' : limit.toLocaleString();
}
