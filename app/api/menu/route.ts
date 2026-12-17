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

    const adminEmail = (process.env.ADMIN_EMAIL || "oseghaleleonard39@gmail.com").toLowerCase();
    const isAdmin = user.email.toLowerCase() === adminEmail;
    const entitlements = getPlanEntitlements(user.tier);

    const body = await req.json();
    const shouldPublish = body.saveMode === "publish" || (body.saveMode !== "draft" && body.active === true);
    const wantsWhiteLabel = body.showBranding === false;

    if (shouldPublish) {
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
      displayMode: body.displayMode ? displayMode : preset.defaultDisplayMode,
      bannerUrl: body.bannerUrl || null,
      logoUrl: body.logoUrl || null,
      featuredShowcase: body.featuredShowcase || buildSampleFeaturedShowcase(catalogMode, title),
      sections: sections.length > 0 ? sections : buildSampleSectionsForMode(catalogMode),
      showBranding: body.showBranding === false ? false : entitlements.branded_footer,
    };

    const created = await prisma.microSaasItem.create({
      data: {
        userId: user.id,
        type: "menu",
        slug: finalSlug,
        title,
        active: shouldPublish,
        spec: specPayload,
      },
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
