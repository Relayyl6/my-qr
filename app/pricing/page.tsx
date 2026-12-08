import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import Footer from '@/components/Footer';
import AnnouncementBar from '@/components/AnnouncementBar';
import { ArrowLeft, ShieldCheck, Sparkles } from 'lucide-react';
import PricingTable from '@/components/PricingTable';
import ComprehensiveFeatureMatrix from '@/components/ComprehensiveFeatureMatrix';
import MaintenanceScreen from '@/components/MaintenanceScreen';
import { Metadata } from 'next';
import { APP_URL } from '@/lib/config';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: 'Pricing & Plans — DynamicQR',
  description: 'Transparent pricing for intelligent dynamic QR routing, digital business cards, contactless menus, and real-time scan analytics.',
  alternates: {
    canonical: `${APP_URL}/pricing`,
  },
  openGraph: {
    title: 'DynamicQR Pricing — Free, Pro, Plus & Ultra Plans',
    description: 'Compare all 100+ enterprise features. Dynamic QR routing, digital vCards, AI smart router, and unlimited scans.',
    url: `${APP_URL}/pricing`,
    siteName: 'DynamicQR',
    type: 'website',
    images: [
      {
        url: `${APP_URL}/icon.svg`,
        width: 800,
        height: 800,
        alt: 'DynamicQR Pricing',
      },
    ],
  },
  twitter: {
    card: 'summary',
    title: 'DynamicQR Pricing — Free, Pro, Plus & Ultra Plans',
    description: 'Compare all 100+ enterprise features. Dynamic QR routing, digital vCards, AI smart router, and unlimited scans.',
    images: [`${APP_URL}/icon.svg`],
  },
};

function QrMark({ className = 'w-6 h-6', fill = '#11140F' }: { className?: string; fill?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none">
      <rect x="1" y="1" width="9" height="9" rx="1.5" stroke={fill} strokeWidth="2" />
      <rect x="4" y="4" width="3" height="3" fill={fill} />
      <rect x="14" y="1" width="9" height="9" rx="1.5" stroke={fill} strokeWidth="2" />
      <rect x="17" y="4" width="3" height="3" fill={fill} />
      <rect x="1" y="14" width="9" height="9" rx="1.5" stroke={fill} strokeWidth="2" />
      <rect x="4" y="17" width="3" height="3" fill={fill} />
      <rect x="15" y="15" width="3" height="3" fill={fill} />
      <rect x="20" y="15" width="3" height="3" fill={fill} />
      <rect x="15" y="20" width="3" height="3" fill={fill} />
      <rect x="20" y="20" width="3" height="3" fill={fill} />
    </svg>
  );
}

export default async function PricingPage() {
  const user = await getCurrentUser();
  const adminEmail = (process.env.ADMIN_EMAIL || 'oseghaleleonard39@gmail.com').toLowerCase();
  const isAdmin = !!(user && user.email.toLowerCase() === adminEmail);

  let isMaintenanceActive = false;
  let promoBanner: any = null;
  try {
    const [sysRecord, promoRecord] = await Promise.all([
      prisma.aiCache.findUnique({
        where: { key: 'system_sovereignty_config' },
      }).catch(() => null),
      prisma.aiCache.findUnique({
        where: { key: 'platform_promo_config' },
      }).catch(() => null),
    ]);
    if (sysRecord && (sysRecord.value as any)?.maintenanceMode) {
      isMaintenanceActive = true;
    }
    if (promoRecord && (promoRecord.value as any)?.banner) {
      promoBanner = (promoRecord.value as any).banner;
    }
  } catch (err) {}

  if (isMaintenanceActive && !isAdmin) {
    return <MaintenanceScreen />;
  }

  const currentTier = user?.tier || 'free';

  return (
    <div className="saas-dark bg-[#09090B] text-zinc-50 min-h-screen w-full flex flex-col justify-between">
      {/* Sticky Header with Announcement Bar & Navigation */}
      <div className="sticky top-0 inset-x-0 z-50">
        <AnnouncementBar initialBanner={promoBanner} />
        <nav className="bg-[#09090B]/85 backdrop-blur-xl border-b border-white/[0.08]">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 md:px-8 h-16 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2.5 font-medium text-[15px] hover:opacity-90 transition-opacity">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-white/[0.08] border border-white/[0.12]">
                <QrMark className="w-4 h-4" fill="#FFFFFF" />
              </div>
              <span className="font-semibold text-white text-[17px] tracking-tight">
                DynamicQR
              </span>
            </Link>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-[13.5px] text-zinc-400 hover:text-white font-medium transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to home
            </Link>
          </div>
        </nav>
      </div>

      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 md:px-8 pt-12 sm:pt-16 pb-24 space-y-16 flex-1 w-full">
        {/* Header Title */}
        <div className="text-center max-w-2xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.1] text-zinc-300 text-[11.5px] font-mono uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-orange-400" />
            Simple, Transparent Pricing
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-white">
            Predictable plans for growing campaigns.
          </h1>
          <p className="text-[15px] sm:text-[16.5px] text-zinc-400 leading-relaxed">
            Every plan includes sub-10ms 307 redirects, 300 DPI print-ready vector exports, and built-in AI routing credits.
          </p>
        </div>

        {/* Pricing Cards Component */}
        <PricingTable currentTier={currentTier} isLoggedIn={!!user} />

        {/* Trust & Guarantee Banner */}
        <div className="max-w-3xl mx-auto rounded-xl border border-white/[0.08] bg-[#111114] p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
          <div className="w-11 h-11 rounded-xl bg-orange-500/15 border border-orange-500/25 text-orange-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h4 className="font-semibold text-[15px] text-white">Cancel or switch plans anytime</h4>
            <p className="text-[13.5px] text-zinc-400">
              No long-term contracts. Your active printed QR codes never break if you downgrade — they seamlessly remain live on your permanent short links.
            </p>
          </div>
        </div>

        {/* Master 100+ Feature Matrix Comparison */}
        <div id="matrix" className="pt-6 space-y-6">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              Complete Capability Matrix
            </h2>
            <p className="text-[14px] text-zinc-400">
              Deep-dive into every routing rule, security control, micro-app, and print standard.
            </p>
          </div>

          <ComprehensiveFeatureMatrix />
        </div>

        {/* FAQ Section */}
        <div className="max-w-3xl mx-auto pt-8 space-y-6">
          <h2 className="text-2xl font-semibold tracking-tight text-center text-white">
            Frequently Asked Questions
          </h2>

          <div className="space-y-3">
            <div className="rounded-xl border border-white/[0.08] bg-[#111114] p-5 sm:p-6 space-y-2">
              <h3 className="font-medium text-[15px] text-white">What happens if I update a QR destination URL?</h3>
              <p className="text-[14px] text-zinc-400 leading-relaxed">
                The QR matrix never changes because people scan your permanent short URL (`/id/shortcode`). When someone scans your printed asset, our edge router immediately redirects them to your updated destination in under 10ms.
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#111114] p-5 sm:p-6 space-y-2">
              <h3 className="font-medium text-[15px] text-white">How does AI credit budgeting work?</h3>
              <p className="text-[14px] text-zinc-400 leading-relaxed">
                Every plan includes a generous monthly AI compute allowance for smart routing rules, QR art synthesis, and campaign insights.
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#111114] p-5 sm:p-6 space-y-2">
              <h3 className="font-medium text-[15px] text-white">Can I print codes on physical materials at 300 DPI?</h3>
              <p className="text-[14px] text-zinc-400 leading-relaxed">
                Yes. DynamicQR exports 1080×1350px high-contrast posters, clean vector SVGs, and 1024×1024px PNG assets with exact 10% quiet-zone buffers ready for offset printing, table tents, and billboards.
              </p>
            </div>
          </div>
        </div>
      </main>

      <Footer theme="dark" />
    </div>
  );
}
