import { notFound } from 'next/navigation';
import { headers, cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { APP_URL } from '@/lib/config';
import { getOptimizedStorageUrl } from '@/lib/media';
import MenuInteractiveView from '@/components/MenuInteractiveView';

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
  const sectionCount = Array.isArray(spec.sections) ? spec.sections.length : 0;
  const dishCount = Array.isArray(spec.sections)
    ? spec.sections.reduce((acc: number, s: any) => acc + (s.items?.length || 0), 0)
    : 0;

  const pageTitle = `${item.title} — Digital Contactless Menu | DynamicQR`;
  const pageDesc = spec.description ||
    `Explore ${item.title}'s live contactless restaurant menu. Browse ${dishCount > 0 ? `${dishCount} dishes across ${sectionCount} categories` : 'chef specials and dishes'} with live pricing, photos, and dietary details.`;
  const canonicalUrl = `${APP_URL}/m/${slug}`;
  const rawImage = spec.bannerUrl || spec.coverUrl || spec.logoUrl;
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

  // Prevent inflated scan counts from owner testing, camera prefetches, crawlers, or rapid reloads
  try {
    const headerList = headers();
    const purpose = headerList.get('purpose')?.toLowerCase().trim();
    const secPurpose = headerList.get('sec-purpose')?.toLowerCase().trim();
    const xPurpose = headerList.get('x-purpose')?.toLowerCase().trim();
    const userAgent = headerList.get('user-agent')?.toLowerCase() || '';

    const isPrefetch =
      purpose === 'prefetch' ||
      secPurpose === 'prefetch' ||
      xPurpose === 'preview';

    const isBot = /bot|crawler|spider|crawling|facebookexternalhit|whatsapp|slackbot|twitterbot|telegrambot/i.test(userAgent);

    const cookieStore = cookies();
    const sessionScanKey = `menu_scanned_${item.id}`;
    const alreadyScanned = cookieStore.get(sessionScanKey);

    if (!isOwner && !isPrefetch && !isBot && !alreadyScanned) {
      cookieStore.set(sessionScanKey, '1', {
        maxAge: 1800, // 30 minutes session deduplication
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
      });
      prisma.microSaasItem
        .update({
          where: { id: item.id },
          data: { scansCount: { increment: 1 } },
        })
        .catch(() => {});
    }
  } catch (e) {
    // Fallback safe bypass
  }

  const spec = (item.spec as any) || {};
  const rawImage = spec.bannerUrl || spec.coverUrl || spec.logoUrl;
  const safeSections = Array.isArray(spec.sections) ? spec.sections : [];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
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
      <MenuInteractiveView
        title={item.title}
        currency={spec.currency || '$'}
        sections={safeSections}
        bannerUrl={spec.bannerUrl || ''}
        logoUrl={spec.logoUrl || ''}
        showBranding={spec.showBranding !== false}
        displayMode={spec.displayMode || 'cards'}
      />
    </>
  );
}
