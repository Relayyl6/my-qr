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
    const rawAuth = (body.authType || "WPA").toString().trim();
    const authType = rawAuth.toLowerCase() === "nopass" ? "nopass" : rawAuth.toUpperCase() === "WEP" ? "WEP" : "WPA";
    const isHidden = Boolean(body.isHidden);
    const location = (body.location || "").toString().trim();
    const welcomeMessage = (body.welcomeMessage || "").toString().trim();
    const sovereignMode = Boolean(body.sovereignMode);
    const revoked = Boolean(body.revoked);
    const accessCode = typeof body.accessCode === "string" ? body.accessCode.trim().slice(0, 64) : "";
    const rawExpires = typeof body.expiresAt === "string" && body.expiresAt.trim() ? body.expiresAt.trim() : "";
    const expiresAt = rawExpires && Number.isFinite(Date.parse(rawExpires)) ? new Date(rawExpires).toISOString() : null;
    const rawMaxConn = Number(body.maxConnections);
    const maxConnections = Number.isFinite(rawMaxConn) && rawMaxConn > 0 ? Math.floor(rawMaxConn) : null;

    if (!ssid) {
      return NextResponse.json({ error: "Wi-Fi SSID network name is required" }, { status: 400 });
    }

    const slugResult = await resolveUniqueMicroSaasSlug({
      type: "wifi",
      customSlugRaw: body.slug,
      defaultPrefixRaw: `wifi-${ssid}`,
    });

    if (!slugResult.ok) {
      return NextResponse.json(
        { error: slugResult.error, suggestion: slugResult.suggestion },
        { status: slugResult.status }
      );
    }

    const finalSlug = slugResult.slug;

    // Standard Wi-Fi connection string with RFC escaping: WIFI:T:WPA;S:MySSID;P:MyPassword;H:false;;
    const escWifi = (v: string) => v.replace(/[\r\n\0]/g, '').replace(/([\\;,:"])/g, '\\$1');
    const wifiQrString =
      authType === "nopass"
        ? `WIFI:T:nopass;S:${escWifi(ssid)};P:;H:${isHidden ? "true" : "false"};;`
        : `WIFI:T:${authType};S:${escWifi(ssid)};P:${escWifi(password)};H:${isHidden ? "true" : "false"};;`;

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
      sovereignMode,
      revoked,
      accessCode: accessCode || null,
      expiresAt,
      maxConnections,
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
    if (isPrismaUniqueViolation(err)) {
      return NextResponse.json(
        { error: "That custom slug is already taken. Please choose another." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
