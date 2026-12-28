import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  evaluatePublishRequirements,
  type GatedFeatureKey,
} from "@/lib/plans";
import { startMicroSaasLifecycle, type MicroSaasLifecycle } from "@/lib/lifecycle/publication";

export const dynamic = "force-dynamic";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const adminEmail = (process.env.ADMIN_EMAIL || '__NO_ADMIN_CONFIGURED__').toLowerCase();
    const isAdmin = user.email.toLowerCase() === adminEmail;

    const { id } = await params;
    const item = await prisma.microSaasItem.findUnique({
      where: { id },
    });

    if (!item) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    if (item.userId !== user.id && !isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.microSaasItem.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: "Item deleted successfully" });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const adminEmail = (process.env.ADMIN_EMAIL || '__NO_ADMIN_CONFIGURED__').toLowerCase();
    const isAdmin = user.email.toLowerCase() === adminEmail;

    const { id } = await params;
    const item = await prisma.microSaasItem.findUnique({
      where: { id },
    });

    if (!item) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    if (item.userId !== user.id && !isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const existingSpec =
      item.spec && typeof item.spec === "object" ? (item.spec as Record<string, any>) : {};

    let nextSpec: any = undefined;
    if (body.spec !== undefined) {
      const incoming = body.spec && typeof body.spec === "object" ? { ...body.spec } : {};
      nextSpec = {
        ...existingSpec,
        ...incoming,
        // Always keep live telemetry scanEvents & leads intact when updating settings
        scanEvents: Array.isArray(existingSpec.scanEvents)
          ? existingSpec.scanEvents
          : Array.isArray(incoming.scanEvents)
          ? incoming.scanEvents
          : [],
        leads: Array.isArray(existingSpec.leads)
          ? existingSpec.leads
          : Array.isArray(incoming.leads)
          ? incoming.leads
          : [],
        orders: Array.isArray(existingSpec.orders)
          ? existingSpec.orders
          : Array.isArray(incoming.orders)
          ? incoming.orders
          : [],
        ...(existingSpec.lifecycle && !incoming.lifecycle
          ? { lifecycle: existingSpec.lifecycle }
          : {}),
      };
    } else if (body.scansCount === 0) {
      nextSpec = { ...existingSpec, scanEvents: [] };
    }

    const nextActive =
      body.saveMode === "publish"
        ? true
        : body.saveMode === "draft"
        ? false
        : body.active !== undefined
        ? Boolean(body.active)
        : item.active;

    // Enforce plan entitlements when publishing or updating an active published item
    let updatedSpecForLifecycle = nextSpec;
    if (nextActive && item.userId) {
      const owner = await prisma.user.findUnique({
        where: { id: item.userId },
        select: { tier: true, email: true },
      });
      const effectiveTier = (owner?.tier || user.tier || "free").toLowerCase();
      const ownerIsAdmin = owner?.email
        ? owner.email.toLowerCase() === adminEmail
        : isAdmin;

      // Start or enforce 30-day lifecycle window for Free Business Profiles & vCards
      if (effectiveTier === "free" && !ownerIsAdmin && (item.type === "menu" || item.type === "vcard")) {
        const merged = updatedSpecForLifecycle ?? existingSpec;
        const lc = (merged?.lifecycle as Partial<MicroSaasLifecycle>) || null;
        const now = new Date();
        if (lc && lc.freeEndsAt) {
          const effEndMs = lc.extensionUsed && lc.extensionEndsAt
            ? Date.parse(lc.extensionEndsAt)
            : Date.parse(lc.freeEndsAt);
          if (Number.isFinite(effEndMs) && effEndMs <= now.getTime()) {
            return NextResponse.json(
              {
                error: lc.extensionUsed
                  ? "Your active window and 5-day extension have ended. Upgrade to Pro to bring this back online."
                  : "Your active window has ended. Extend by 5 days or upgrade to Pro.",
                code: "trial_expired",
                canExtend: !lc.extensionUsed,
                requiredPlan: "pro",
              },
              { status: 402 }
            );
          }
        } else if (body.saveMode === "publish" && !item.active) {
          updatedSpecForLifecycle = { ...merged, lifecycle: startMicroSaasLifecycle(now) };
        }
      }
      const otherActiveCount = await prisma.microSaasItem.count({
        where: {
          userId: item.userId,
          type: item.type,
          active: true,
          id: { not: item.id },
        },
      });

      const mergedSpec = nextSpec ?? existingSpec;
      const featuresUsed: GatedFeatureKey[] = [];
      if (mergedSpec?.showBranding === false) {
        featuresUsed.push("white_label");
      }

      const quotas: Parameters<typeof evaluatePublishRequirements>[0]["quotas"] = [];
      if (item.type === "menu") {
        quotas.push({
          key: "business_profile_menu",
          neededTotal: otherActiveCount + 1,
          selector: (e) => e.microsaas.menu,
        });
      } else if (item.type === "vcard") {
        quotas.push({
          key: "vcard_slots",
          neededTotal: otherActiveCount + 1,
          selector: (e) => e.microsaas.vcard,
        });
      } else if (item.type === "wifi") {
        quotas.push({
          key: "wifi_slots",
          neededTotal: otherActiveCount + 1,
          selector: (e) => e.microsaas.wifi,
        });
      } else if (item.type === "shortener") {
        quotas.push({
          key: "shortener_slots",
          neededTotal: otherActiveCount + 1,
          selector: (e) => e.microsaas.shortener,
        });
      }

      const evalResult = evaluatePublishRequirements({
        userTier: effectiveTier,
        isAdmin: ownerIsAdmin,
        features: featuresUsed,
        quotas,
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
      where: { id },
      data: {
        active:
          body.saveMode === "publish"
            ? true
            : body.saveMode === "draft"
            ? false
            : body.active !== undefined
            ? Boolean(body.active)
            : undefined,
        title: body.title ? String(body.title).trim() : undefined,
        spec: updatedSpecForLifecycle,
        scansCount: typeof body.scansCount === 'number' ? Math.max(0, Math.floor(body.scansCount)) : undefined,
      },
    });

    if (item.type === "vcard") {
      revalidatePath(`/c/${item.slug}`);
      revalidatePath(`/c/${item.slug}/opengraph-image`);
    } else if (item.type === "menu") revalidatePath(`/m/${item.slug}`);
    else if (item.type === "wifi") revalidatePath(`/w/${item.slug}`);
    revalidatePath("/");
    revalidatePath("/dashboard");

    return NextResponse.json(
      { success: true, item: updated },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
