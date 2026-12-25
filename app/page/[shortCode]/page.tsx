import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { getLandingPageByShortCode } from "@/lib/ai/features/landing-page-builder";
import { RenderPage } from "@/lib/page/render";
import { RenderDoc } from "@/lib/builder/render";
import { migrateLegacySpec } from "@/lib/page/migrate";
import { PALETTES, PaletteKey } from "@/lib/page/config";
import { Metadata } from "next";
import { APP_URL } from "@/lib/config";
import { getOptimizedStorageUrl } from "@/lib/media";
import { recordQrLinkScan } from "@/lib/analytics/microSaasScan";
import { getCurrentUser, isPlatformAdminEmail } from "@/lib/auth";
import DraftPreviewBanner from "@/components/DraftPreviewBanner";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: { shortCode: string };
}): Promise<Metadata> {
  const result = await getLandingPageByShortCode(params.shortCode);
  if (!result || !result.link.published || !result.landingPage.published) {
    return {
      title: "Publish Required — DynamicQR",
      description: "This mobile page is currently an unpublished draft.",
      robots: { index: false, follow: false },
    };
  }

  const page = migrateLegacySpec(result.spec, result.link.destinationUrl);
  const pageTitle = `${page.brand.name} | DynamicQR`;
  const pageDesc =
    page.brand.tagline || page.brand.headline || "Official mobile destination powered by DynamicQR.";
  const canonicalUrl = `${APP_URL}/page/${params.shortCode}`;
  const rawImage = page.brand.logoUrl;
  const ogImageUrl = rawImage ? getOptimizedStorageUrl(rawImage) : `${APP_URL}/icon.svg`;
  const palette = PALETTES[page.brand.palette as PaletteKey] || PALETTES.ink;

  return {
    metadataBase: new URL(APP_URL),
    title: pageTitle,
    description: pageDesc,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: pageTitle,
      description: pageDesc,
      url: canonicalUrl,
      siteName: "DynamicQR",
      type: "website",
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${page.brand.name} Mobile Page`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description: pageDesc,
      images: [ogImageUrl],
    },
    other: {
      "theme-color": palette.accent,
    },
  };
}

export default async function LandingViewPage({
  params,
}: {
  params: { shortCode: string };
}) {
  const result = await getLandingPageByShortCode(params.shortCode);

  const isDraft = !result?.link.published || !result?.landingPage.published;
  let isOwnerDraftPreview = false;
  if (!result) {
    redirect('/preview-required');
  }
  if (isDraft) {
    const viewer = await getCurrentUser().catch(() => null);
    const canPreview = Boolean(
      viewer && (viewer.id === result.link.userId || isPlatformAdminEmail(viewer.email))
    );
    if (!canPreview) {
      redirect('/preview-required');
    }
    isOwnerDraftPreview = true;
  }

  // Record direct visits to /page/[shortCode] — never count owner draft previews
  if (!isOwnerDraftPreview) {
    await recordQrLinkScan(result.link, headers(), { dedupeWindowMs: 10000 }).catch(() => {});
  }

  // If published doc is V3 Normalized Tree
  const rawSpec = result.spec as any;
  if (rawSpec && rawSpec.schemaVersion === 3 && rawSpec.nodes) {
    const bg = rawSpec.tokens?.colors?.bg || '#0F172A';
    return (
      <div
        className="min-h-screen w-full"
        style={{ backgroundColor: bg }}
      >
        {isOwnerDraftPreview && (
          <DraftPreviewBanner
            label="Draft Preview"
            message="Only you can see this page until you publish it."
            editHref={`/builder/${result.link.id}`}
            editLabel="Edit in Builder"
            manageHref={`/links/${result.link.id}`}
            manageLabel="QR Details"
          />
        )}
        <RenderDoc doc={rawSpec} pageId={result.landingPage.id} mode="published" />
      </div>
    );
  }

  const page = migrateLegacySpec(result.spec, result.link.destinationUrl);
  const palette = PALETTES[page.brand.palette as PaletteKey] || PALETTES.ink;

  return (
    <>
      {isOwnerDraftPreview && (
        <DraftPreviewBanner
          label="Draft Preview"
          message="Only you can see this page until you publish it."
          editHref={`/builder/${result.link.id}`}
          editLabel="Edit in Builder"
          manageHref={`/links/${result.link.id}`}
          manageLabel="QR Details"
        />
      )}
      <div
        className="min-h-screen w-full flex flex-col items-center justify-start py-8 px-4"
        style={{ backgroundColor: palette.bg }}
      >
        <div className="w-full max-w-[480px] mx-auto" style={{ maxWidth: '480px' }}>
          <RenderPage
            page={page}
            pageId={result.landingPage.id}
          />
        </div>
      </div>
    </>
  );
}
