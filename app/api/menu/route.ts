import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  PLANS,
  PlanTier,
  evaluatePublishRequirements,
  getPlanEntitlements,
  type GatedFeatureKey,
} from "@/lib/plans";
import {
  CATALOG_MODE_PRESETS,
  CATALOG_THEMES,
  buildSampleFeaturedShowcase,
  buildSampleSectionsForMode,
  type CatalogMode,
} from "@/lib/catalog/presets";
import {
  isPrismaUniqueViolation,
  resolveUniqueMicroSaasSlug,
} from "@/lib/microsaas/slug";
import { startMicroSaasLifecycle } from "@/lib/lifecycle/publication";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const entitlements = getPlanEntitlements(user.tier);

    const menus = await prisma.microSaasItem.findMany({
      where: { userId: user.id, type: "menu" },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(
      {
        menus,
        used: menus.filter((m) => m.active).length,
        totalCount: menus.length,
        max: entitlements.microsaas.menu,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err: any) {
    if (isPrismaUniqueViolation(err)) {
      return NextResponse.json(
        { error: "That custom slug is already taken. Please choose another." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const adminEmail = (process.env.ADMIN_EMAIL || '__NO_ADMIN_CONFIGURED__').toLowerCase();
    const isAdmin = user.email.toLowerCase() === adminEmail;
    const entitlements = getPlanEntitlements(user.tier);

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const shouldPublish = body.saveMode === "publish" || (body.saveMode !== "draft" && body.active === true);
    const wantsWhiteLabel = body.showBranding === false;

    const isFreeTier = (user.tier || "free").toLowerCase() === "free" && !isAdmin;
    const now = new Date();
    let existingLedger = isFreeTier
      ? await prisma.freePublishLedger.findUnique({ where: { userId: user.id } })
      : null;

    if (shouldPublish) {
      if (isFreeTier && existingLedger && existingLedger.trialItemId) {
        const effEndMs = existingLedger.extensionEndsAt
          ? existingLedger.extensionEndsAt.getTime()
          : existingLedger.freeEndsAt.getTime();
        if (effEndMs <= now.getTime()) {
          return NextResponse.json(
            {
              error: existingLedger.extensionUsed
                ? "Your active window has ended. Upgrade to Pro to publish."
                : "Your active window has ended. Extend by 5 days or upgrade to Pro.",
              code: "trial_expired",
              canExtend: !existingLedger.extensionUsed,
              requiredPlan: "pro",
            },
            { status: 402 }
          );
        }
      }

      const existingActiveCount = await prisma.microSaasItem.count({
        where: { userId: user.id, type: "menu", active: true },
      });

      const featuresUsed: GatedFeatureKey[] = [];
      if (wantsWhiteLabel) featuresUsed.push("white_label");

      const evalResult = evaluatePublishRequirements({
        userTier: user.tier,
        isAdmin,
        features: featuresUsed,
        quotas: [
          {
            key: "business_profile_menu",
            neededTotal: existingActiveCount + 1,
            selector: (e) => e.microsaas.menu,
          },
        ],
      });

      if (!evalResult.allowed) {
        const reasons = evalResult.blockers.map((b) => b.label).join(", ");
        return NextResponse.json(
          {
            error: `${evalResult.upgradeButtonLabel} to publish (${reasons}). You can still Save to Draft.`,
            requiredPlan: evalResult.lowestCoveringPlan,
            blockers: evalResult.blockers,
          },
          { status: 403 }
        );
      }
    }

    const title = (body.title || "").toString().trim();
    const currency = (body.currency || "$").toString().trim();
    const sections = Array.isArray(body.sections) ? body.sections : [];

    if (!title) {
      return NextResponse.json({ error: "Menu title is required" }, { status: 400 });
    }

    const slugResult = await resolveUniqueMicroSaasSlug({
      type: "menu",
      customSlugRaw: body.slug,
      defaultPrefixRaw: title || "menu",
    });

    if (!slugResult.ok) {
      return NextResponse.json(
        { error: slugResult.error, suggestion: slugResult.suggestion },
        { status: slugResult.status }
      );
    }

    const finalSlug = slugResult.slug;

    const displayMode = body.displayMode === 'list' ? 'list' : 'cards';
    const rawMode = typeof body.catalogMode === "string" ? body.catalogMode : "restaurant";
    const catalogMode: CatalogMode =
      rawMode in CATALOG_MODE_PRESETS ? (rawMode as CatalogMode) : "restaurant";
    const preset = CATALOG_MODE_PRESETS[catalogMode];
    const themePreset =
      typeof body.themePreset === "string" && body.themePreset in CATALOG_THEMES
        ? body.themePreset
        : preset.defaultTheme;
    const themePalette = CATALOG_THEMES[themePreset as keyof typeof CATALOG_THEMES];

    const specPayload = {
      currency,
      catalogMode,
      themePreset,
      accentColor: body.accentColor || themePalette.accent,
      subtitle:
        typeof body.subtitle === "string" && body.subtitle.trim()
          ? body.subtitle.trim()
          : preset.defaultSubtitle,
      tagline: typeof body.tagline === "string" ? body.tagline.trim() : "",
      searchPlaceholder: preset.defaultSearchPlaceholder,
      filterMode: preset.defaultFilterMode,
      customFilterTags: preset.defaultTags,
      footerLabel: preset.defaultFooterLabel,
      displayMode: body.displayMode === 'list' ? 'list' : body.displayMode === 'cards' ? 'cards' : preset.defaultDisplayMode,
      bannerUrl: body.bannerUrl || null,
      logoUrl: body.logoUrl || null,
      whatsappNumber: typeof body.whatsappNumber === 'string' ? body.whatsappNumber.trim() : '',
      featuredShowcase: body.featuredShowcase || buildSampleFeaturedShowcase(catalogMode, title),
      sections: sections.length > 0 ? sections : buildSampleSectionsForMode(catalogMode),
      showBranding: body.showBranding === false ? false : entitlements.branded_footer,
      ...(isFreeTier && shouldPublish ? { lifecycle: startMicroSaasLifecycle(now) } : {}),
    };

    const created = await prisma.$transaction(async (tx) => {
      const item = await tx.microSaasItem.create({
        data: {
          userId: user.id,
          type: "menu",
          slug: finalSlug,
          title,
          active: shouldPublish,
          spec: specPayload as any,
        },
      });
      if (isFreeTier && shouldPublish && !existingLedger) {
        existingLedger = await tx.freePublishLedger.create({
          data: {
            userId: user.id,
            trialItemId: item.id,
            trialItemKind: "menu",
            firstPublishedAt: now,
            freeEndsAt: new Date(now.getTime() + 30 * 86_400_000),
          },
        });
      }
      return item;
    });

    return NextResponse.json({ success: true, menu: created });
  } catch (err: any) {
    if (isPrismaUniqueViolation(err)) {
      return NextResponse.json(
        { error: "That custom slug is already taken. Please choose another." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
