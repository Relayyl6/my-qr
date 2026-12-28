import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  evaluatePublishRequirements,
  getPlanEntitlements,
} from "@/lib/plans";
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

    const shorteners = await prisma.microSaasItem.findMany({
      where: { userId: user.id, type: "shortener" },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(
      {
        shorteners,
        used: shorteners.filter((s) => s.active).length,
        totalCount: shorteners.length,
        max: entitlements.microsaas.shortener,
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

    const adminEmail = (process.env.ADMIN_EMAIL || '__NO_ADMIN_CONFIGURED__').toLowerCase();
    const isAdmin = user.email.toLowerCase() === adminEmail;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const shouldPublish = body.saveMode === "publish" || (body.saveMode !== "draft" && body.active === true);

    if (shouldPublish) {
      const existingActiveCount = await prisma.microSaasItem.count({
        where: { userId: user.id, type: "shortener", active: true },
      });

      const evalResult = evaluatePublishRequirements({
        userTier: user.tier,
        isAdmin,
        quotas: [
          {
            key: "shortener_slots",
            neededTotal: existingActiveCount + 1,
            selector: (e) => e.microsaas.shortener,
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

    const destinationUrl = (body.destinationUrl || "").toString().trim();
    const title = (body.title || (typeof body.slug === "string" && body.slug.trim()) || "Short Link").toString().trim();
    const utmSource = (body.utmSource || "").toString().trim();
    const utmMedium = (body.utmMedium || "").toString().trim();
    const utmCampaign = (body.utmCampaign || "").toString().trim();
    const utmTerm = (body.utmTerm || "").toString().trim();
    const utmContent = (body.utmContent || "").toString().trim();
    const iosUrl = (body.iosUrl || "").toString().trim();
    const androidUrl = (body.androidUrl || "").toString().trim();
    const ogTitle = (body.ogTitle || "").toString().trim();
    const ogDescription = (body.ogDescription || "").toString().trim();
    const ogImage = (body.ogImage || "").toString().trim();
    const maxClicks = body.maxClicks ? parseInt(body.maxClicks, 10) : undefined;
    const expiresAt = body.expiresAt ? new Date(body.expiresAt) : undefined;
    const password = (body.password || "").toString().trim();

    const isValidHttpUrl = (raw: string) => {
      try {
        const parsed = new URL(raw);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    };
    if (!destinationUrl || !isValidHttpUrl(destinationUrl)) {
      return NextResponse.json({ error: "Please enter a valid HTTP/HTTPS destination URL" }, { status: 400 });
    }
    if (iosUrl && !isValidHttpUrl(iosUrl)) {
      return NextResponse.json({ error: "iOS deep link URL must be a valid HTTP/HTTPS URL" }, { status: 400 });
    }
    if (androidUrl && !isValidHttpUrl(androidUrl)) {
      return NextResponse.json({ error: "Android deep link URL must be a valid HTTP/HTTPS URL" }, { status: 400 });
    }
    if (ogImage && !isValidHttpUrl(ogImage)) {
      return NextResponse.json({ error: "OG image URL must be a valid HTTP/HTTPS URL" }, { status: 400 });
    }

    const slugResult = await resolveUniqueMicroSaasSlug({
      type: "shortener",
      customSlugRaw: body.slug,
      defaultPrefixRaw: title && title !== "Short Link" ? title : "s",
    });

    if (!slugResult.ok) {
      return NextResponse.json(
        { error: slugResult.error, suggestion: slugResult.suggestion },
        { status: slugResult.status }
      );
    }

    const finalSlug = slugResult.slug;

    const specPayload = {
      destinationUrl,
      utmSource: utmSource || undefined,
      utmMedium: utmMedium || undefined,
      utmCampaign: utmCampaign || undefined,
      utmTerm: utmTerm || undefined,
      utmContent: utmContent || undefined,
      iosUrl: iosUrl || undefined,
      androidUrl: androidUrl || undefined,
      ogTitle: ogTitle || undefined,
      ogDescription: ogDescription || undefined,
      ogImage: ogImage || undefined,
      maxClicks: !isNaN(maxClicks as number) && (maxClicks as number) > 0 ? maxClicks : undefined,
      expiresAt: expiresAt && !isNaN(expiresAt.getTime()) ? expiresAt.toISOString() : undefined,
      password: password || undefined,
    };

    const created = await prisma.microSaasItem.create({
      data: {
        userId: user.id,
        type: "shortener",
        slug: finalSlug,
        title,
        active: shouldPublish,
        spec: specPayload,
      },
    });

    return NextResponse.json({ success: true, shortener: created });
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

export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const id = body.id;
    if (!id) return NextResponse.json({ error: "Missing link ID" }, { status: 400 });

    const existing = await prisma.microSaasItem.findFirst({
      where: { id, userId: user.id, type: "shortener" },
    });
    if (!existing) return NextResponse.json({ error: "Short link not found" }, { status: 404 });

    const destinationUrl = (body.destinationUrl || "").toString().trim();
    const title = (body.title || existing.title).toString().trim();
    const utmSource = (body.utmSource || "").toString().trim();
    const utmMedium = (body.utmMedium || "").toString().trim();
    const utmCampaign = (body.utmCampaign || "").toString().trim();
    const utmTerm = (body.utmTerm || "").toString().trim();
    const utmContent = (body.utmContent || "").toString().trim();
    const iosUrl = (body.iosUrl || "").toString().trim();
    const androidUrl = (body.androidUrl || "").toString().trim();
    const ogTitle = (body.ogTitle || "").toString().trim();
    const ogDescription = (body.ogDescription || "").toString().trim();
    const ogImage = (body.ogImage || "").toString().trim();
    const maxClicks = body.maxClicks ? parseInt(body.maxClicks, 10) : undefined;
    const expiresAt = body.expiresAt ? new Date(body.expiresAt) : undefined;
    const password = (body.password || "").toString().trim();

    const isValidHttpUrlPatch = (raw: string) => {
      try {
        const parsed = new URL(raw);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    };
    if (destinationUrl && !isValidHttpUrlPatch(destinationUrl)) {
      return NextResponse.json({ error: "Please enter a valid HTTP/HTTPS destination URL" }, { status: 400 });
    }
    if (iosUrl && !isValidHttpUrlPatch(iosUrl)) {
      return NextResponse.json({ error: "iOS deep link URL must be a valid HTTP/HTTPS URL" }, { status: 400 });
    }
    if (androidUrl && !isValidHttpUrlPatch(androidUrl)) {
      return NextResponse.json({ error: "Android deep link URL must be a valid HTTP/HTTPS URL" }, { status: 400 });
    }
    if (ogImage && !isValidHttpUrlPatch(ogImage)) {
      return NextResponse.json({ error: "OG image URL must be a valid HTTP/HTTPS URL" }, { status: 400 });
    }

    const prevSpec = (existing.spec as any) || {};
    const updatedSpec = {
      ...prevSpec,
      destinationUrl: destinationUrl || prevSpec.destinationUrl,
      utmSource: utmSource || undefined,
      utmMedium: utmMedium || undefined,
      utmCampaign: utmCampaign || undefined,
      utmTerm: utmTerm || undefined,
      utmContent: utmContent || undefined,
      iosUrl: iosUrl || undefined,
      androidUrl: androidUrl || undefined,
      ogTitle: ogTitle || undefined,
      ogDescription: ogDescription || undefined,
      ogImage: ogImage || undefined,
      maxClicks: !isNaN(maxClicks as number) && (maxClicks as number) > 0 ? maxClicks : undefined,
      expiresAt: expiresAt && !isNaN(expiresAt.getTime()) ? expiresAt.toISOString() : undefined,
      password: password || undefined,
    };

    const adminEmail = (process.env.ADMIN_EMAIL || '__NO_ADMIN_CONFIGURED__').toLowerCase();
    const isAdmin = user.email.toLowerCase() === adminEmail;
    const nextActive =
      body.saveMode === "publish"
        ? true
        : body.saveMode === "draft"
        ? false
        : existing.active;

    if (nextActive) {
      const otherActiveCount = await prisma.microSaasItem.count({
        where: { userId: user.id, type: "shortener", active: true, id: { not: existing.id } },
      });
      const evalResult = evaluatePublishRequirements({
        userTier: user.tier,
        isAdmin,
        quotas: [
          {
            key: "shortener_slots",
            neededTotal: otherActiveCount + 1,
            selector: (e) => e.microsaas.shortener,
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

    const updated = await prisma.microSaasItem.update({
      where: { id: existing.id },
      data: {
        title,
        active: nextActive,
        spec: updatedSpec,
      },
    });

    // If this shortener is linked to a claimed root QrLink, sync destination & label
    if (typeof prevSpec.linkedQrLinkId === "string" && prevSpec.linkedQrLinkId) {
      await prisma.qrLink
        .updateMany({
          where: { id: prevSpec.linkedQrLinkId, userId: user.id },
          data: {
            destinationUrl: updatedSpec.destinationUrl,
            label: title,
          },
        })
        .catch(() => {});
    }

    return NextResponse.json({ success: true, shortener: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
