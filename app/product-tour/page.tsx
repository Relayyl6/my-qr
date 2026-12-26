import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import Footer from '@/components/Footer';
import AnnouncementBar from '@/components/AnnouncementBar';
import HeaderNav from '@/components/HeaderNav';
import AppleProductTour from '@/components/AppleProductTour';
import MaintenanceScreen from '@/components/MaintenanceScreen';
import BrandBootSplash from '@/components/BrandBootSplash';
import { ChevronRight } from 'lucide-react';
import { Metadata } from 'next';
import { APP_URL } from '@/lib/config';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: 'Interactive Product Tour — DynamicQR',
  description: 'Explore DynamicQR features: Intelligent routing, digital business cards, interactive contactless menus, and real-time scan analytics.',
  alternates: {
    canonical: `${APP_URL}/product-tour`,
  },
  openGraph: {
    title: 'DynamicQR Interactive Product Tour',
    description: 'Experience intelligent QR routing, digital vCards, and real-time scan diagnostics.',
    url: `${APP_URL}/product-tour`,
    siteName: 'DynamicQR',
    type: 'website',
    images: [
      {
        url: `${APP_URL}/icon.svg`,
        width: 800,
        height: 800,
        alt: 'DynamicQR Product Tour',
      },
    ],
  },
  twitter: {
    card: 'summary',
    title: 'DynamicQR Interactive Product Tour',
    description: 'Experience intelligent QR routing, digital vCards, and real-time scan diagnostics.',
    images: [`${APP_URL}/icon.svg`],
  },
};

export default async function ProductTourPage() {
  const user = await getCurrentUser();

  const adminEmail = (process.env.ADMIN_EMAIL || '__NO_ADMIN_CONFIGURED__').toLowerCase();
  const isAdmin = !!(user && user.email.toLowerCase() === adminEmail);

  let isMaintenanceActive = false;
  let promoBanner: any = null;
  let announcementBanner: string | null = null;

  try {
    const [sysRecord, promoRecord] = await Promise.all([
      prisma.aiCache.findUnique({
        where: { key: 'system_sovereignty_config' },
      }).catch(() => null),
      prisma.aiCache.findUnique({
        where: { key: 'platform_promo_config' },
      }).catch(() => null),
    ]);
    if (sysRecord && sysRecord.value) {
      const val = sysRecord.value as any;
      if (val.announcementBanner) announcementBanner = val.announcementBanner;
      if (val.maintenanceMode) isMaintenanceActive = true;
    }
    if (promoRecord && (promoRecord.value as any)?.banner) {
      promoBanner = (promoRecord.value as any).banner;
    }
  } catch (err) {}

  if (isMaintenanceActive && !isAdmin) {
    return <MaintenanceScreen />;
  }

  return (
    <div className="w-full min-h-screen bg-[#F7F8F5] dark:bg-[#080907] text-[#11140F] dark:text-[#EEF0EA] flex flex-col transition-colors duration-200">
      {/* Zero-flash synchronous gate: runs BEFORE React hydrates or paints the Product Tour */}
      <script
        dangerouslySetInnerHTML={{
          __html: `
            (function(){
              try {
                var key = 'dqr_tour_splash_at';
                var ref = document.referrer || '';
                var sameOriginNonTour =
                  ref.indexOf(window.location.origin) === 0 &&
                  ref.indexOf('/product-tour') === -1;
                var params = new URLSearchParams(window.location.search);
                var fromInternal =
                  sameOriginNonTour ||
                  params.get('from') === 'workspace' ||
                  sessionStorage.getItem('dqr_internal_nav') === '1';
                var reduced =
                  window.matchMedia &&
                  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                var last = Number(localStorage.getItem(key) || '0');
                var withinHour = last > 0 && Date.now() - last < 3600000;
                if (reduced || fromInternal || withinHour) {
                  document.documentElement.setAttribute('data-dqr-tour-splash', 'skip');
                } else {
                  document.documentElement.setAttribute('data-dqr-tour-splash', 'show');
                  localStorage.setItem(key, String(Date.now()));
                }
              } catch (e) {
                document.documentElement.setAttribute('data-dqr-tour-splash', 'skip');
              }
            })();
          `,
        }}
      />
      <BrandBootSplash />
      {/* Transparent Floating Top Header */}
      <div className="fixed top-0 inset-x-0 z-50 w-full bg-transparent">
        <AnnouncementBar initialBanner={promoBanner} />
        <HeaderNav
          user={user}
          isAdmin={isAdmin}
          activeTab="overview"
          announcementBanner={announcementBanner}
        />
      </div>

      {/* Main Tour Content */}
      <main className="flex-1 w-full bg-[#F7F8F5] dark:bg-[#080907]">
        <AppleProductTour />
      </main>

      <Footer theme="dark" />
    </div>
  );
}
