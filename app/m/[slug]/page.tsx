import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { APP_URL } from '@/lib/config';
import { getOptimizedStorageUrl } from '@/lib/media';
import { recordMicroSaasScanStatus, type ScanRecordStatus } from '@/lib/analytics/microSaasScan';
import { CATALOG_MODE_PRESETS, type CatalogMode } from '@/lib/catalog/presets';
import MenuInteractiveView from '@/components/MenuInteractiveView';
import MicroSaasTelemetryBeacon from '@/components/MicroSaasTelemetryBeacon';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata({
  params,
}: {
  params: { slug: string } | Promise<{ slug: string }>;
}) {
  const { slug } = await Promise.resolve(params);
  const item = await prisma.microSaasItem.findUnique({
    where: { slug },
  });

  if (!item || item.type !== 'menu') {
    return { title: 'Menu Not Found | DynamicQR' };
  }

  const spec = (item.spec as any) || {};
  const catalogMode: CatalogMode =
    spec.catalogMode && spec.catalogMode in CATALOG_MODE_PRESETS ? spec.catalogMode : 'restaurant';
  const preset = CATALOG_MODE_PRESETS[catalogMode];
  const sectionCount = Array.isArray(spec.sections) ? spec.sections.length : 0;
  const dishCount = Array.isArray(spec.sections)
    ? spec.sections.reduce((acc: number, s: any) => acc + (s.items?.length || 0), 0)
    : 0;

  const pageTitle = `${item.title} — ${spec.subtitle || preset.defaultSubtitle}`;
  const pageDesc =
    spec.tagline ||
    spec.description ||
    (catalogMode === 'restaurant'
      ? `Explore ${item.title}'s live contactless restaurant menu. Browse ${dishCount > 0 ? `${dishCount} dishes across ${sectionCount} categories` : 'chef specials and dishes'} with live pricing, photos, and dietary details.`
      : `Explore ${item.title} — ${spec.subtitle || preset.defaultSubtitle}. Browse ${dishCount > 0 ? `${dishCount} curated items across ${sectionCount} collections` : 'featured pieces and collections'} with photos, specs, and instant inquiry links.`);
  const canonicalUrl = `${APP_URL}/m/${slug}`;
  const rawImage =
    spec.featuredShowcase?.imageUrl || spec.bannerUrl || spec.coverUrl || spec.logoUrl;
  const ogImageUrl = rawImage ? getOptimizedStorageUrl(rawImage) : `${APP_URL}/icon.svg`;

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
      siteName: 'DynamicQR',
      type: 'website',
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${item.title} Contactless Menu`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: pageTitle,
      description: pageDesc,
      images: [ogImageUrl],
    },
    other: {
      'theme-color': spec.accentColor || '#10B981',
      'restaurant:menu_sections': String(sectionCount),
      'restaurant:currency': spec.currency || '$',
    },
  };
}

export default async function MenuPublicPage({
  params,
}: {
  params: { slug: string } | Promise<{ slug: string }>;
}) {
  const { slug } = await Promise.resolve(params);

  const item = await prisma.microSaasItem.findUnique({
    where: { slug },
  });

  if (!item || item.type !== 'menu') {
    notFound();
  }

  const currentUser = await getCurrentUser().catch(() => null);
  const isOwner = Boolean(currentUser?.id && currentUser.id === item.userId);

  let ssrHitStatus: ScanRecordStatus = 'ignored';
  try {
    ssrHitStatus = await recordMicroSaasScanStatus(item, headers());
  } catch {}

  const spec = (item.spec as any) || {};
  const rawImage = spec.featuredShowcase?.imageUrl || spec.bannerUrl || spec.coverUrl || spec.logoUrl;
  const safeSections = Array.isArray(spec.sections) ? spec.sections : [];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': spec.catalogMode && spec.catalogMode !== 'restaurant' ? 'Store' : 'Restaurant',
    name: item.title,
    url: `${APP_URL}/m/${slug}`,
    image: rawImage ? getOptimizedStorageUrl(rawImage) : undefined,
    hasMenu: {
      '@type': 'Menu',
      name: `${item.title} Menu`,
      hasMenuSection: safeSections.map((sec: any) => ({
        '@type': 'MenuSection',
        name: sec?.name || 'Category',
        hasMenuItem: (Array.isArray(sec?.items) ? sec.items : []).map((dish: any) => ({
          '@type': 'MenuItem',
          name: dish?.name || dish?.title || 'Dish',
          description: dish?.description || undefined,
          offers: {
            '@type': 'Offer',
            price: dish?.price || 0,
            priceCurrency: spec.currency || 'USD',
          },
        })),
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <MicroSaasTelemetryBeacon itemId={item.id} ssrHitStatus={ssrHitStatus} />
      <MenuInteractiveView
        itemId={item.id}
        isOwner={isOwner}
        slug={slug}
        title={item.title}
        currency={spec.currency || '$'}
        sections={safeSections}
        bannerUrl={spec.bannerUrl || ''}
        logoUrl={spec.logoUrl || ''}
        showBranding={spec.showBranding !== false}
        displayMode={spec.displayMode || 'cards'}
        rawSpec={spec}
      />
    </>
  );
}
