// app/r/[pageId]/[linkIndex]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { migrateLegacySpec } from "@/lib/page/migrate";
import { shouldIgnoreHit } from "@/lib/analytics/microSaasScan";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: { pageId: string; linkIndex: string } }
) {
  const { pageId, linkIndex } = params;

  try {
    // 1. Fetch LandingPage record by id or qrLinkId
    const landingPage = await prisma.landingPage.findFirst({
      where: {
        OR: [{ id: pageId }, { qrLinkId: pageId }],
      },
      include: {
        qrLink: true,
      },
    });

    if (!landingPage) {
      return NextResponse.redirect(new URL("/", request.url), 302);
    }

    const fallbackUrl = landingPage.qrLink?.destinationUrl || "https://example.com";
    let destination = fallbackUrl;

    const rawSpec = landingPage.spec as any;
    if (rawSpec && rawSpec.schemaVersion === 3 && rawSpec.nodes) {
      // V3 Normalized Tree Doc
      if (linkIndex === 'cta' || linkIndex === 'btn_cta') {
        destination = rawSpec.destination?.url || fallbackUrl;
      } else if (rawSpec.nodes[linkIndex]) {
        const targetNode = rawSpec.nodes[linkIndex];
        if (targetNode.type === 'button') {
          destination = rawSpec.destination?.url || fallbackUrl;
        } else if (targetNode.type === 'linkRow' && targetNode.props?.href) {
          destination = targetNode.props.href;
        }
      }
    } else {
      // V2 Legacy Page Spec
      const page = migrateLegacySpec(landingPage.spec, fallbackUrl);
      destination = page.cta.url || fallbackUrl;

      if (linkIndex !== "cta") {
        const idx = parseInt(linkIndex, 10);
        if (!isNaN(idx) && page.links && page.links[idx]?.url) {
          destination = page.links[idx].url;
        }
      }
    }

    // 3. Awaited click tracking record via Scan table (ignoring bots & prefetches so Vercel serverless never drops events)
    if (landingPage.qrLinkId && !shouldIgnoreHit(request.headers)) {
      const userAgent = request.headers.get("user-agent") || undefined;
      const country =
        request.headers.get("x-vercel-ip-country") ||
        request.headers.get("cf-ipcountry") ||
        undefined;

      await prisma.scan
        .create({
          data: {
            qrLinkId: landingPage.qrLinkId,
            country,
            userAgent: userAgent?.slice(0, 500),
            referrer: request.headers.get("referer")?.slice(0, 500) || undefined,
            ruleFiredId: `click:${linkIndex}`,
          },
        })
        .catch((err) => {
          console.warn("[ClickTracker] Non-fatal log failure:", err.message);
        });
    }

    // 4. Return fast temporary redirect (307 preserve cache semantics)
    return NextResponse.redirect(destination, 307);
  } catch (error) {
    console.error("[ClickTracker] Error resolving redirect:", error);
    return NextResponse.redirect(new URL("/", request.url), 302);
  }
}
