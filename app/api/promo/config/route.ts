import { NextResponse } from "next/server";
import { adminGetPromoConfig } from "@/app/admin/actions";
import { DEFAULT_PROMO_CONFIG } from "@/lib/promo";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { evaluateLinkedPromoModal } from "@/lib/promos/modalLink";
import { lagosEndOfDayToUtcIso, type PromoCodeSpec } from "@/lib/promos/quote";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const [legacyConfig, user, dbModals, dbBanner] = await Promise.all([
      adminGetPromoConfig().catch(() => DEFAULT_PROMO_CONFIG),
      getCurrentUser().catch(() => null),
      prisma.siteModalConfig.findMany({ include: { promo: true } }).catch(() => []),
      prisma.promoBannerConfig
        .findUnique({ where: { slug: "top_announcement" }, include: { promo: true } })
        .catch(() => null),
    ]);

    const userTier = (user?.tier || "free").toLowerCase();
    const isPaidUser = Boolean(user && userTier !== "free");

    // Prefer DB-backed SiteModalConfig linked to PromoCode when present
    const entryModalRow = dbModals.find((m) => m.slug === "entry_promo");
    const tryFreeModalRow = dbModals.find((m) => m.slug === "try_free");

    let resolvedModal = legacyConfig.modal;
    if (entryModalRow) {
      let linkedPromoSpec: PromoCodeSpec | null = null;
      if (entryModalRow.promo) {
        const p = entryModalRow.promo;
        const val = Number(p.value || 0);
        linkedPromoSpec = {
          id: p.id,
          code: p.code,
          value:
            p.type === "percent"
              ? { kind: "percent", percent: val }
              : { kind: "fixed", offMinor: { USD: p.offUsdCents ?? Math.round(val * 100) } },
          duration: { kind: "once" },
          window: {
            startsAt: (p.startsAt ?? p.createdAt).toISOString(),
            endsAt: (p.endsAt ?? p.expiresAt)?.toISOString() ?? lagosEndOfDayToUtcIso("2099-12-31"),
          },
          eligiblePlans: ["pro", "plus", "ultra"],
          eligibleIntervals: ["monthly", "yearly"],
          maxRedemptions: p.maxRedemptions,
          redemptionsUsed: p.redemptionsCount,
          perAccountLimit: p.perUserLimit || 1,
          accountRedemptionsUsed: 0,
          newSubscribersOnly: p.newSubscribersOnly,
          stackableWithYearly: p.stackableWithYearly,
          status: p.active ? "active" : "paused",
          version: p.version || 1,
        };
      }

      const evaluation = evaluateLinkedPromoModal(
        {
          enabled: entryModalRow.enabled,
          promoId: entryModalRow.promoId ?? null,
          headline: entryModalRow.headlineTemplate,
          ctaText: entryModalRow.ctaLabelTemplate,
        },
        linkedPromoSpec,
        new Date()
      );

      resolvedModal = {
        ...legacyConfig.modal,
        enabled: !isPaidUser && evaluation.canShow,
        badgeText: evaluation.discountBadge || entryModalRow.badgeTemplate,
        headline: entryModalRow.headlineTemplate,
        bodyText: entryModalRow.bodyTemplate,
        ctaText: entryModalRow.ctaLabelTemplate,
        promoCode: entryModalRow.promo?.code || "",
        discountPercent: entryModalRow.promo?.type === "percent" ? Number(entryModalRow.promo.value) : 0,
        frequencyDays: entryModalRow.cooldownDays,
        requireEmail: entryModalRow.requireEmail,
        emailPlaceholder: entryModalRow.emailPlaceholder,
        emailButtonText: entryModalRow.emailButtonText,
        updatedAt: entryModalRow.updatedAt.getTime(),
      };
    }

    const resolvedBanner =
      dbBanner && dbBanner.enabled
        ? {
            ...legacyConfig.banner,
            enabled: !isPaidUser,
            badge: dbBanner.badgeTemplate,
            message: dbBanner.messageTemplate,
            ctaText: dbBanner.ctaLabelTemplate,
            ctaUrl: dbBanner.ctaUrlOverride || "/pricing",
          }
        : legacyConfig.banner;

    const tryFreeModal = tryFreeModalRow
      ? {
          id: tryFreeModalRow.id,
          enabled: !user && tryFreeModalRow.enabled,
          badgeText: tryFreeModalRow.badgeTemplate || "No sign-up needed",
          headline: tryFreeModalRow.headlineTemplate || "Shorten a link & generate a QR in 10 seconds",
          bodyText:
            tryFreeModalRow.bodyTemplate ||
            "Make up to 5 real, scannable short links right now. Keep them permanently whenever you create a free account.",
          ctaText: tryFreeModalRow.ctaLabelTemplate || "Try it free",
          cooldownDays: tryFreeModalRow.cooldownDays,
          updatedAt: tryFreeModalRow.updatedAt.getTime(),
        }
      : {
          id: "try_free_default",
          enabled: false,
          badgeText: "No sign-up needed",
          headline: "Shorten a link & generate a QR in 10 seconds",
          bodyText:
            "Make up to 5 real, scannable short links right now. Keep them permanently whenever you create a free account.",
          ctaText: "Try it free",
          cooldownDays: 7,
          updatedAt: 0,
        };

    return NextResponse.json({
      ...legacyConfig,
      modal: resolvedModal,
      banner: resolvedBanner,
      tryFreeModal,
      userId: user?.id || null,
      isAuthenticated: Boolean(user),
      user: {
        loggedIn: Boolean(user),
        tier: userTier,
        isPaidUser,
      },
      isPaidUser,
    });
  } catch {
    return NextResponse.json(
      {
        ...DEFAULT_PROMO_CONFIG,
        userId: null,
        isAuthenticated: false,
        user: { loggedIn: false, tier: "free", isPaidUser: false },
        isPaidUser: false,
      },
      { status: 200 }
    );
  }
}
