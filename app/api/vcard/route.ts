import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  evaluatePublishRequirements,
  getPlanEntitlements,
  type GatedFeatureKey,
} from "@/lib/plans";
import {
  isPrismaUniqueViolation,
  resolveUniqueMicroSaasSlug,
} from "@/lib/microsaas/slug";
import { startMicroSaasLifecycle } from "@/lib/lifecycle/publication";

export const dynamic = "force-dynamic";

// GET user's digital vCards
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const entitlements = getPlanEntitlements(user.tier);

    const vcards = await prisma.microSaasItem.findMany({
      where: { userId: user.id, type: "vcard" },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(
      {
        vcards,
        used: vcards.filter((v) => v.active).length,
        totalCount: vcards.length,
        max: entitlements.microsaas.vcard,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// POST create digital vCard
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

    if (shouldPublish) {
      const existingActiveCount = await prisma.microSaasItem.count({
        where: { userId: user.id, type: "vcard", active: true },
      });

      const featuresUsed: GatedFeatureKey[] = [];
      if (wantsWhiteLabel) featuresUsed.push("white_label");

      const evalResult = evaluatePublishRequirements({
        userTier: user.tier,
        isAdmin,
        features: featuresUsed,
        quotas: [
          {
            key: "vcard_slots",
            neededTotal: existingActiveCount + 1,
            selector: (e) => e.microsaas.vcard,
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

    const {
      firstName,
      lastName,
      title,
      company,
      phone,
      email,
      website,
      bio,
      slug,
      linkedin,
      twitter,
      instagram,
      whatsapp,
      telegram,
      address,
      github,
      youtube,
      customLinks,
      showcaseEnabled,
      showcaseTitle,
      showcaseItems,
      theme,
    } = body;

    if (!firstName || !email) {
      return NextResponse.json({ error: "First name and email are required" }, { status: 400 });
    }

    const slugResult = await resolveUniqueMicroSaasSlug({
      type: "vcard",
      customSlugRaw: slug,
      defaultPrefixRaw: `${firstName}-${lastName || ""}`,
    });

    if (!slugResult.ok) {
      return NextResponse.json(
        { error: slugResult.error, suggestion: slugResult.suggestion },
        { status: slugResult.status }
      );
    }

    const finalSlug = slugResult.slug;

    const specPayload = {
      firstName,
      lastName: lastName || "",
      title: title || "",
      company: company || "",
      phone: phone || "",
      email,
      website: website || "",
      bio: bio || "",
      address: address || "",
      whatsapp: whatsapp || "",
      telegram: telegram || "",
      linkedin: linkedin || "",
      twitter: twitter || "",
      instagram: instagram || "",
      github: github || "",
      youtube: youtube || "",
      customLinks: Array.isArray(customLinks) ? customLinks : [],
      showcaseEnabled: Boolean(showcaseEnabled),
      showcaseTitle: typeof showcaseTitle === "string" ? showcaseTitle.trim() : "Featured Showcase",
      showcaseItems: Array.isArray(showcaseItems) ? showcaseItems : [],
      theme: typeof theme === "string" && theme.trim() ? theme.trim() : "minimal_dark",
      avatarUrl: body.avatarUrl || null,
      logoUrl: body.logoUrl || null,
      bannerUrl: body.bannerUrl || null,
      showBranding: body.showBranding === false ? false : entitlements.branded_footer,
      ...((user.tier || "free").toLowerCase() === "free" && !isAdmin && shouldPublish
        ? { lifecycle: startMicroSaasLifecycle(new Date()) }
        : {}),
    };

    const created = await prisma.microSaasItem.create({
      data: {
        userId: user.id,
        type: "vcard",
        slug: finalSlug,
        title: `${firstName} ${lastName || ""}`.trim(),
        active: shouldPublish,
        spec: specPayload as any,
      },
    });

    return NextResponse.json({ success: true, vcard: created });
  } catch (err: any) {
    if (isPrismaUniqueViolation(err)) {
      return NextResponse.json(
        { error: "That custom slug was just claimed by another card. Please choose another." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: err.message || "Failed to create vCard" }, { status: 500 });
  }
}
