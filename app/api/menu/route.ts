import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PLANS, PlanTier } from "@/lib/plans";
import {
  CATALOG_MODE_PRESETS,
  CATALOG_THEMES,
  buildSampleFeaturedShowcase,
  buildSampleSectionsForMode,
  type CatalogMode,
} from "@/lib/catalog/presets";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const userTier = (user.tier || "free").toLowerCase() as PlanTier;
    const entitlements = PLANS[userTier] || PLANS.free;

    const menus = await prisma.microSaasItem.findMany({
      where: { userId: user.id, type: "menu" },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(
      {
        menus,
        used: menus.length,
        max: entitlements.microsaas.menu,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const userTier = (user.tier || "free").toLowerCase() as PlanTier;
    const entitlements = PLANS[userTier] || PLANS.free;

    const existingCount = await prisma.microSaasItem.count({
      where: { userId: user.id, type: "menu" },
    });

    if (existingCount >= entitlements.microsaas.menu) {
      return NextResponse.json(
        {
          error: `Menu limit reached (${existingCount}/${entitlements.microsaas.menu} on ${entitlements.name} plan). Upgrade to create more menus.`,
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const title = (body.title || "").toString().trim();
    const currency = (body.currency || "$").toString().trim();
    const customSlug = (body.slug || "").toString().trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");
    const sections = Array.isArray(body.sections) ? body.sections : [];

    if (!title) {
      return NextResponse.json({ error: "Menu title is required" }, { status: 400 });
    }

    const finalSlug = customSlug || `menu-${Date.now().toString(36)}`;

    const existing = await prisma.microSaasItem.findUnique({ where: { slug: finalSlug } });
    if (existing) {
      return NextResponse.json({ error: `Slug '${finalSlug}' already exists` }, { status: 409 });
    }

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
      showBranding: entitlements.branded_footer,
    };

    const created = await prisma.microSaasItem.create({
      data: {
        userId: user.id,
        type: "menu",
        slug: finalSlug,
        title,
        spec: specPayload,
      },
    });

    return NextResponse.json({ success: true, menu: created });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
