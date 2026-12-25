import { notFound, redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { APP_URL } from '@/lib/config';
import { recordMicroSaasScanStatus, type ScanRecordStatus } from '@/lib/analytics/microSaasScan';
import WifiInteractiveView from '@/components/WifiInteractiveView';
import MicroSaasTelemetryBeacon from '@/components/MicroSaasTelemetryBeacon';
import DraftPreviewBanner from '@/components/DraftPreviewBanner';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata({
  params,
}: {
  params: { slug: string } | Promise<{ slug: string }>;
}) {
  const { slug } = await Promise.resolve(params);
  const item = await prisma.microSaasItem.findUnique({
    where: { type_slug: { type: 'wifi', slug } },
  });

  if (!item || !item.active) {
    return {
      title: 'Publish Required | DynamicQR',
      description: 'This Wi-Fi QR code is currently an unpublished draft.',
      robots: { index: false, follow: false },
    };
  }

  const spec = (item.spec as any) || {};
  const ssid = spec.ssid || item.title;
  const security =
    spec.authType === 'nopass'
      ? 'Open'
      : spec.authType || spec.encryption || 'WPA2/WPA3';
  const pageTitle = `Connect to ${item.title} — Instant Contactless Wi-Fi | DynamicQR`;
  const pageDesc =
    spec.welcomeMessage ||
    spec.notes ||
    `One-tap Wi-Fi connection for ${item.title}. SSID: "${ssid}" (${security} Secured). Scan QR code or tap to connect without typing long passwords.`;
  const canonicalUrl = `${APP_URL}/w/${slug}`;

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
          url: `${APP_URL}/icon.svg`,
          width: 800,
          height: 800,
          alt: `${item.title} Wi-Fi Access Card`,
        },
      ],
    },
    twitter: {
      card: 'summary',
      title: pageTitle,
      description: pageDesc,
      images: [`${APP_URL}/icon.svg`],
    },
    other: {
      'theme-color': '#10B981',
      'wifi:ssid': ssid,
      'wifi:encryption': security,
    },
  };
}

export default async function WifiPublicPage({
  params,
}: {
  params: { slug: string } | Promise<{ slug: string }>;
}) {
  const { slug } = await Promise.resolve(params);

  const item = await prisma.microSaasItem.findUnique({
    where: { type_slug: { type: 'wifi', slug } },
  });

  if (!item) {
    notFound();
  }

  const currentUser = await getCurrentUser().catch(() => null);
  const isOwner = Boolean(currentUser?.id && currentUser.id === item.userId);

  if (!item.active && !isOwner) {
    redirect('/preview-required');
  }

  let ssrHitStatus: ScanRecordStatus = 'ignored';
  if (item.active) {
    try {
      ssrHitStatus = await recordMicroSaasScanStatus(item, headers());
    } catch {}
  }

  const spec = (item.spec as any) || {};

  return (
    <>
      {!item.active && isOwner && (
        <DraftPreviewBanner
          label="Draft Preview"
          message={`Only you can see /w/${slug} until you publish it.`}
          manageHref="/#workspace?section=wifi"
          manageLabel="Manage Wi-Fi"
        />
      )}
      <MicroSaasTelemetryBeacon itemId={item.id} ssrHitStatus={ssrHitStatus} />
      <WifiInteractiveView
        ssid={spec.ssid || item.title}
        password={spec.password || ''}
        authType={spec.authType || 'WPA'}
        welcomeMessage={spec.welcomeMessage}
        location={spec.location}
        bannerUrl={spec.bannerUrl || ''}
        logoUrl={spec.logoUrl || ''}
        wifiQrString={
          spec.wifiQrString ||
          `WIFI:T:${spec.authType || 'WPA'};S:${String(spec.ssid || item.title).replace(/([\\;,:"])/g, '\\$1')};P:${String(spec.password || '').replace(/([\\;,:"])/g, '\\$1')};;`
        }
        showBranding={spec.showBranding !== false}
      />
    </>
  );
}
