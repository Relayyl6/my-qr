import { notFound, redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { APP_URL } from '@/lib/config';
import { getOptimizedStorageUrl } from '@/lib/media';
import { recordMicroSaasScanStatus, type ScanRecordStatus } from '@/lib/analytics/microSaasScan';
import { CATALOG_MODE_PRESETS, type CatalogMode } from '@/lib/catalog/presets';
import { normalizeStoreOrders, type StoreOrderRecord } from '@/lib/catalog/orders';
import { isPlatformAdminEmail } from '@/lib/auth';
import { isMicroSaasExpiredForVisitor, type MicroSaasLifecycle } from '@/lib/lifecycle/publication';

export async function buildMenuPageMetadata(slug: string, orderRef?: string) {
  const item = await prisma.microSaasItem.findUnique({
    where: { type_slug: { type: 'menu', slug } },
  });

  if (!item || !item.active) {
    return {
      title: 'Publish Required | DynamicQR',
      description: 'This business profile is currently an unpublished draft.',
      robots: { index: false, follow: false },
    };
  }

  const spec = (item.spec as any) || {};
  const catalogMode: CatalogMode =
    spec.catalogMode && spec.catalogMode in CATALOG_MODE_PRESETS ? spec.catalogMode : 'restaurant';
  const preset = CATALOG_MODE_PRESETS[catalogMode];
  const sectionCount = Array.isArray(spec.sections) ? spec.sections.length : 0;
  const dishCount = Array.isArray(spec.sections)
    ? spec.sections.reduce((acc: number, s: any) => acc + (s.items?.length || 0), 0)
    : 0;

  const baseTitle = `${item.title} — ${spec.subtitle || preset.defaultSubtitle}`;
  const pageTitle = orderRef ? `Order ${orderRef} | ${item.title}` : baseTitle;
  const pageDesc = orderRef
    ? `Owner order management & itinerary view for ${orderRef} on ${item.title}.`
    : spec.tagline ||
      spec.description ||
      (catalogMode === 'restaurant'
        ? `Explore ${item.title}'s live contactless restaurant menu. Browse ${dishCount > 0 ? `${dishCount} dishes across ${sectionCount} categories` : 'chef specials and dishes'} with live pricing, photos, and dietary details.`
        : `Explore ${item.title} — ${spec.subtitle || preset.defaultSubtitle}. Browse ${dishCount > 0 ? `${dishCount} curated items across ${sectionCount} collections` : 'featured pieces and collections'} with photos, specs, and instant inquiry links.`);
  const canonicalUrl = orderRef ? `${APP_URL}/m/${slug}/${orderRef}` : `${APP_URL}/m/${slug}`;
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
    ...(orderRef ? { robots: { index: false, follow: false } } : {}),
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
          alt: `${item.title} Storefront`,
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

export async function loadMenuPageData(slug: string, options?: { skipScan?: boolean }) {
  const item = await prisma.microSaasItem.findUnique({
    where: { type_slug: { type: 'menu', slug } },
  });

  if (!item) {
    notFound();
  }

  const currentUser = await getCurrentUser().catch(() => null);
  const isOwner = Boolean(currentUser?.id && currentUser.id === item.userId);
  const spec = (item.spec as any) || {};
  const lc = (spec.lifecycle as Partial<MicroSaasLifecycle>) || null;

  if (!isOwner) {
    if (!item.active) {
      if (lc?.state === 'paused_paywall' || lc?.state === 'archived') {
        redirect('/expired?kind=profile');
      }
      redirect('/preview-required');
    }
    const owner = item.userId
      ? await prisma.user.findUnique({ where: { id: item.userId }, select: { tier: true, email: true } }).catch(() => null)
      : null;
    if (
      isMicroSaasExpiredForVisitor({
        lifecycle: lc,
        ownerTier: owner?.tier,
        isOwnerAdmin: Boolean(owner?.email && isPlatformAdminEmail(owner.email)),
      })
    ) {
      redirect('/expired?kind=profile');
    }
  }

  let ssrHitStatus: ScanRecordStatus = 'ignored';
  if (!options?.skipScan && item.active) {
    try {
      ssrHitStatus = await recordMicroSaasScanStatus(item, headers());
    } catch {}
  }

  const rawImage = spec.featuredShowcase?.imageUrl || spec.bannerUrl || spec.coverUrl || spec.logoUrl;
  const safeSections = Array.isArray(spec.sections) ? spec.sections : [];

  // Privacy guard: only expose stored customer orders to the verified store creator
  const ownerOrders: StoreOrderRecord[] = isOwner
    ? normalizeStoreOrders(spec.orders, spec, spec.currency || '$')
    : [];

  const { orders: _strippedOrders, leads: _strippedLeads, scanEvents: _strippedScans, ...publicSpec } = spec;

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

  return {
    item,
    isOwner,
    isSignedIn: Boolean(currentUser?.id),
    ssrHitStatus,
    safeSections,
    spec: publicSpec,
    ownerOrders,
    jsonLd,
  };
}
