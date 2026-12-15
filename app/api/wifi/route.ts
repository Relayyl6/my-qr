import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  evaluatePublishRequirements,
  getPlanEntitlements,
  type GatedFeatureKey,
} from "@/lib/plans";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const entitlements = getPlanEntitlements(user.tier);

    const wifis = await prisma.microSaasItem.findMany({
      where: { userId: user.id, type: "wifi" },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(
      {
        wifis,
        used: wifis.filter((w) => w.active).length,
        totalCount: wifis.length,
        max: entitlements.microsaas.wifi,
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

    const adminEmail = (process.env.ADMIN_EMAIL || "oseghaleleonard39@gmail.com").toLowerCase();
    const isAdmin = user.email.toLowerCase() === adminEmail;
    const entitlements = getPlanEntitlements(user.tier);

    const body = await req.json();
    const shouldPublish = body.saveMode === "publish" || (body.saveMode !== "draft" && body.active === true);
    const wantsWhiteLabel = body.showBranding === false;

    if (shouldPublish) {
      const existingActiveCount = await prisma.microSaasItem.count({
        where: { userId: user.id, type: "wifi", active: true },
      });

      const featuresUsed: GatedFeatureKey[] = [];
      if (wantsWhiteLabel) featuresUsed.push("white_label");

      const evalResult = evaluatePublishRequirements({
        userTier: user.tier,
        isAdmin,
        features: featuresUsed,
        quotas: [
          {
            key: "wifi_slots",
            neededTotal: existingActiveCount + 1,
            selector: (e) => e.microsaas.wifi,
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

    const ssid = (body.ssid || "").toString().trim();
    const password = (body.password || "").toString().trim();
    const authType = (body.authType || "WPA").toString().trim().toUpperCase(); // 'WPA' | 'WEP' | 'nopass'
    const isHidden = Boolean(body.isHidden);
    const location = (body.location || "").toString().trim();
    const welcomeMessage = (body.welcomeMessage || "").toString().trim();

    if (!ssid) {
      return NextResponse.json({ error: "Wi-Fi SSID network name is required" }, { status: 400 });
    }

    const customSlug = (body.slug || `wifi-${ssid.toLowerCase().replace(/[^a-z0-9-]/g, "-")}-${Date.now().toString(36).slice(-4)}`);
    const finalSlug = customSlug.toLowerCase().replace(/^-|-$/g, "");

    const existing = await prisma.microSaasItem.findUnique({ where: { slug: finalSlug } });
    if (existing) {
      return NextResponse.json({ error: `Slug '${finalSlug}' already exists` }, { status: 409 });
    }

    // Standard Wi-Fi connection string: WIFI:T:WPA;S:MySSID;P:MyPassword;H:false;;
    const wifiQrString = `WIFI:T:${authType};S:${ssid};P:${password};H:${isHidden ? "true" : "false"};;`;

    const specPayload = {
      ssid,
      password,
      authType,
      isHidden,
      location: location || null,
      welcomeMessage: welcomeMessage || "Welcome! Scan or copy password below to connect to guest Wi-Fi.",
      bannerUrl: body.bannerUrl || null,
      logoUrl: body.logoUrl || null,
      wifiQrString,
      showBranding: body.showBranding === false ? false : entitlements.branded_footer,
    };

    const created = await prisma.microSaasItem.create({
      data: {
        userId: user.id,
        type: "wifi",
        slug: finalSlug,
        title: ssid,
        active: shouldPublish,
        spec: specPayload,
      },
    });

    return NextResponse.json({ success: true, wifi: created });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
