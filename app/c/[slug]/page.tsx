import { notFound, redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { getCurrentUser, isPlatformAdminEmail } from '@/lib/auth';
import { APP_URL } from '@/lib/config';
import { getOptimizedStorageUrl } from '@/lib/media';
import { recordMicroSaasScanStatus, type ScanRecordStatus } from '@/lib/analytics/microSaasScan';
import { isMicroSaasExpiredForVisitor, type MicroSaasLifecycle } from '@/lib/lifecycle/publication';
import VCardInteractiveView from '@/components/VCardInteractiveView';
import MicroSaasTelemetryBeacon from '@/components/MicroSaasTelemetryBeacon';
import DraftPreviewBanner from '@/components/DraftPreviewBanner';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function appendVersionParam(rawUrl: string, version: string): string {
  try {
    const u = new URL(rawUrl);
    u.searchParams.set('v', version);
    return u.toString();
  } catch {
    return `${rawUrl}${rawUrl.includes('?') ? '&' : '?'}v=${version}`;
  }
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }> | { [key: string]: string | string[] | undefined };
}) {
  const { slug } = await params;
  const resolvedSearch = searchParams ? await Promise.resolve(searchParams) : {};
  const rawRequestedVersion = resolvedSearch?.v ?? resolvedSearch?.t;
  const requestedVersion = Array.isArray(rawRequestedVersion)
    ? rawRequestedVersion[0]
    : rawRequestedVersion;

  const item = await prisma.microSaasItem.findUnique({
    where: { type_slug: { type: 'vcard', slug } },
  });

  if (!item || !item.active) {
    return {
      title: 'Publish Required | DynamicQR',
      description: 'This QR code is currently an unpublished draft.',
      robots: { index: false, follow: false },
    };
  }

  const spec = (item.spec as any) || {};
  const displayName = (item.title || '').trim() || 'Digital Contact Card';
  const cleanTitle = String(spec.title || '').trim();
  const cleanCompany = String(spec.company || '').trim();
  const cleanBio = String(spec.bio || spec.description || '').trim();

  const pageTitle = `${displayName} — Digital Contact Card`;
  const roleLabel = cleanTitle ? `${cleanTitle}${cleanCompany ? ` at ${cleanCompany}` : ''}` : cleanCompany;
  const pageDesc = cleanBio
    ? cleanBio.length < 95 && roleLabel
      ? `${cleanBio} — ${roleLabel}`
      : cleanBio
    : `${roleLabel ? `${roleLabel}. ` : ''}Connect with ${displayName}. Save contact directly to phone, view social links, and exchange info.`;

  const canonicalUrl = `${APP_URL}/c/${slug}`;
  const ogUrl = requestedVersion
    ? appendVersionParam(canonicalUrl, String(requestedVersion))
    : canonicalUrl;
  const versionTag = item.updatedAt ? String(item.updatedAt.getTime()) : '1';
  const rawImage = spec.avatarUrl || spec.logoUrl || spec.bannerUrl;
  const baseOgImageUrl = rawImage ? getOptimizedStorageUrl(rawImage) : `${canonicalUrl}/opengraph-image`;
  const ogImageUrl = appendVersionParam(baseOgImageUrl, versionTag);
  const isGeneratedOgImage = !rawImage;

  return {
    metadataBase: new URL(APP_URL),
    title: pageTitle,
    description: pageDesc,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: `${displayName} | Digital Business Card`,
      description: pageDesc,
      url: ogUrl,
      siteName: 'DynamicQR',
      type: 'profile',
      images: [
        isGeneratedOgImage
          ? {
              url: ogImageUrl,
              width: 1200,
              height: 630,
              alt: `${displayName} Digital Business Card`,
            }
          : {
              url: ogImageUrl,
              alt: `${displayName} Digital Business Card`,
            },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${displayName} | Digital Business Card`,
      description: pageDesc,
      images: [ogImageUrl],
    },
    other: {
      'theme-color': spec.accentColor || '#10B981',
      'profile:first_name': displayName.split(' ')[0] || displayName,
      'profile:last_name': displayName.split(' ').slice(1).join(' ') || '',
      'profile:username': slug,
    },
  };
}

export default async function VCardPublicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const item = await prisma.microSaasItem.findUnique({
    where: { type_slug: { type: 'vcard', slug } },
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
        redirect('/expired?kind=vcard');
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
      redirect('/expired?kind=vcard');
    }
  }

  // Record scan telemetry (device, geo, referrer, timestamp)
  let ssrHitStatus: ScanRecordStatus = 'ignored';
  if (item.active) {
    try {
      ssrHitStatus = await recordMicroSaasScanStatus(item, headers());
    } catch {}
  }

  const rawImage = spec.avatarUrl || spec.logoUrl || spec.bannerUrl;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    name: `${item.title} — Digital Contact Card`,
    url: `${APP_URL}/c/${slug}`,
    mainEntity: {
      '@type': 'Person',
      name: item.title,
      jobTitle: spec.title || undefined,
      worksFor: spec.company ? { '@type': 'Organization', name: spec.company } : undefined,
      description: spec.bio || undefined,
      image: rawImage ? getOptimizedStorageUrl(rawImage) : undefined,
      email: spec.email ? `mailto:${spec.email}` : undefined,
      telephone: spec.phone || undefined,
      url: spec.website || `${APP_URL}/c/${slug}`,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      {!item.active && isOwner && (
        <DraftPreviewBanner
          label="Draft Preview"
          message={`Only you can see /c/${slug} until you publish it.`}
          manageHref="/#workspace?section=vcard"
          manageLabel="Manage vCard"
        />
      )}
      <MicroSaasTelemetryBeacon itemId={item.id} ssrHitStatus={ssrHitStatus} />
      <VCardInteractiveView
      itemId={item.id}
      isOwner={isOwner}
      updatedAt={item.updatedAt?.getTime()}
      slug={slug}
      fullName={item.title}
      title={spec.title || ''}
      company={spec.company || ''}
      phone={spec.phone || ''}
      email={spec.email || ''}
      website={spec.website || ''}
      bio={spec.bio || ''}
      address={spec.address || ''}
      whatsapp={spec.whatsapp || ''}
      telegram={spec.telegram || ''}
      theme={spec.theme || 'minimal_dark'}
      accentColor={spec.accentColor}
      showBranding={spec.showBranding !== false}
      avatarUrl={spec.avatarUrl || ''}
      logoUrl={spec.logoUrl || ''}
      bannerUrl={spec.bannerUrl || ''}
      socials={{
        linkedin: spec.linkedin || '',
        twitter: spec.twitter || '',
        instagram: spec.instagram || '',
        github: spec.github || '',
        youtube: spec.youtube || '',
        tiktok: spec.tiktok || '',
        spotify: spec.spotify || '',
        facebook: spec.facebook || '',
        appleMusic: spec.appleMusic || '',
      }}
      customLinks={Array.isArray(spec.customLinks) ? spec.customLinks : []}
      showcaseEnabled={Boolean(spec.showcaseEnabled)}
      showcaseTitle={spec.showcaseTitle || 'Featured Showcase'}
      showcaseItems={Array.isArray(spec.showcaseItems) ? spec.showcaseItems : []}
      rawSpec={spec}
    />
    </>
  );
}
