import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import Footer from '@/components/Footer';
import AnnouncementBar from '@/components/AnnouncementBar';
import ThemeSoundControls from '@/components/ThemeSoundControls';
import { ArrowLeft, ShieldCheck, Sparkles, GitBranch, Store, Contact, Mail, Wand2, Globe } from 'lucide-react';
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

export default async function PricingPage({
  searchParams,
}: {
  searchParams?: Promise<{ returnTo?: string }> | { returnTo?: string };
}) {
  const resolvedParams = searchParams ? await Promise.resolve(searchParams) : {};
  const rawReturnTo = typeof resolvedParams.returnTo === 'string' ? resolvedParams.returnTo : '';
  const backHref = rawReturnTo.startsWith('/') && !rawReturnTo.startsWith('//') ? rawReturnTo : '/';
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
    <div className="bg-[#F7F8F5] dark:bg-[#080907] text-[#11140F] dark:text-[#EEF0EA] min-h-screen w-full flex flex-col justify-between transition-colors duration-200">
      {/* Sticky Header with Announcement Bar & Navigation */}
      <div className="sticky top-0 inset-x-0 z-50">
        <AnnouncementBar initialBanner={promoBanner} />
        <nav className="bg-white/85 dark:bg-[#0A0C09]/85 backdrop-blur-xl border-b border-[#11140F]/10 dark:border-white/10">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 md:px-8 h-16 flex items-center justify-between gap-4">
            <Link href="/" className="flex items-center gap-2.5 font-medium text-[15px] hover:opacity-90 transition-opacity">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center bg-[#11140F] dark:bg-white/10 shadow-2xs">
                <QrMark className="w-4 h-4" fill="#FFFFFF" />
              </div>
              <span className="font-bold text-[#11140F] dark:text-white text-[17px] tracking-tight">
                DynamicQR
              </span>
            </Link>

            <div className="flex items-center gap-3">
              <ThemeSoundControls />
              <Link
                href={backHref}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-2 text-[13.5px] text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white font-medium transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">{backHref === '/' ? 'Back to home' : 'Back to draft'}</span>
              </Link>
            </div>
          </div>
        </nav>
      </div>

      <main className="max-w-[1280px] mx-auto px-4 sm:px-6 md:px-8 pt-6 sm:pt-10 pb-12 sm:pb-16 space-y-8 sm:space-y-12 flex-1 w-full">
        {/* Header Title */}
        <div className="text-center max-w-2xl mx-auto space-y-2.5 sm:space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#34D399]/15 border border-[#2F6B4F]/20 dark:border-[#34D399]/30 text-[#1F563C] dark:text-[#34D399] text-[11px] font-mono uppercase tracking-wider font-semibold">
            <Sparkles className="w-3 h-3" />
            Simple, Transparent Pricing
          </div>
          <h1
            className="text-2xl sm:text-4xl font-bold tracking-[-0.03em] text-[#11140F] dark:text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Predictable plans for growing campaigns.
          </h1>
          <p className="text-[13.5px] sm:text-[15.5px] text-[#11140F]/65 dark:text-white/70 leading-relaxed">
            Every plan includes sub-10ms 307 redirects, 300 DPI print exports, and built-in AI routing credits.
          </p>
        </div>

        {/* Pricing Cards Component */}
        <PricingTable currentTier={currentTier} isLoggedIn={!!user} />

        {/* Trust & Guarantee Banner */}
        <div className="max-w-3xl mx-auto rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-3.5 text-center sm:text-left shadow-xs">
          <div className="w-10 h-10 rounded-xl bg-[#34D399]/15 border border-[#2F6B4F]/20 dark:border-[#34D399]/30 text-[#2F6B4F] dark:text-[#34D399] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="space-y-0.5">
            <h4 className="font-semibold text-[14px] text-[#11140F] dark:text-white">Cancel or switch plans anytime</h4>
            <p className="text-[13px] text-[#11140F]/65 dark:text-white/70">
              No long-term contracts. Your active printed QR codes keep working seamlessly on their permanent short links even if you switch tiers.
            </p>
          </div>
        </div>

        {/* Full Platform Suite Overview */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-[#2F6B4F] dark:text-[#34D399]">
                One Subscription, Six Tools
              </span>
              <h2
                className="text-xl sm:text-2xl font-bold tracking-tight text-[#11140F] dark:text-white mt-0.5"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                The full DynamicQR suite at a glance
              </h2>
            </div>
            <p className="text-[12.5px] text-[#11140F]/60 dark:text-white/60 max-w-md">
              Build and preview any tool as a draft first — upgrade only when publishing beyond your current plan.
            </p>
          </div>

          <div className="flex sm:grid overflow-x-auto sm:overflow-visible snap-x snap-mandatory gap-3 sm:gap-4 -mx-4 px-4 sm:mx-0 sm:px-0 pb-1 sm:grid-cols-2 lg:grid-cols-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[
              {
                icon: GitBranch,
                title: 'Dynamic QR & Smart Router',
                tier: 'Free+',
                desc: 'Permanent /id/ short links with sub-10ms 307 redirects, time windows, iOS/Android split, and country rules.',
              },
              {
                icon: Store,
                title: 'Business Profiles & Menus',
                tier: 'Pro+',
                desc: 'Publish digital catalogs, spotlight items, cart & wishlist checkout, WhatsApp handoff, and order tracking links.',
              },
              {
                icon: Contact,
                title: 'Executive vCards & Leads',
                tier: 'Free+',
                desc: 'Share contact cards with 1-tap .vcf download, two-way lead capture forms, email alerts, and lead export.',
              },
              {
                icon: Mail,
                title: 'Customer Mailing Lists',
                tier: 'Free+',
                desc: 'Turn QR scans into double opt-in subscribers, send branded broadcasts, and include RFC 8058 1-click unsubscribe.',
              },
              {
                icon: Wand2,
                title: 'AI Analyst, Art & Print Studio',
                tier: 'Pro+',
                desc: 'Generate contrast-safe QR art, export 300 DPI print sheets & SVGs, and run AI-powered account optimizations.',
              },
              {
                icon: Globe,
                title: 'NameLaunch Branded Domains',
                tier: 'Plus+',
                desc: 'Register or connect custom vanity domains with automated SSL, catch-all email aliases, and DMARC protection.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="shrink-0 w-[76vw] max-w-[290px] sm:w-auto sm:max-w-none snap-center rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-4 space-y-2 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-8 h-8 rounded-xl bg-[#2F6B4F]/10 dark:bg-[#34D399]/15 text-[#2F6B4F] dark:text-[#34D399] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-full bg-[#F7F8F5] dark:bg-white/[0.08] text-[#11140F]/65 dark:text-white/75 border border-[#11140F]/8 dark:border-white/10">
                      {item.tier}
                    </span>
                  </div>
                  <div className="text-[14px] font-bold text-[#11140F] dark:text-white">
                    {item.title}
                  </div>
                  <p className="text-[12px] text-[#11140F]/65 dark:text-white/65 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Interactive Capability Matrix (Tab-scoped, dark-mode native) */}
        <section id="matrix" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-[#2F6B4F] dark:text-[#34D399]">
                Full Capability Breakdown
              </span>
              <h2
                className="text-xl sm:text-2xl font-bold tracking-tight text-[#11140F] dark:text-white mt-0.5"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Compare every capability across plans
              </h2>
            </div>
          </div>

          <ComprehensiveFeatureMatrix />
        </section>

        {/* Compact Collapsible FAQ Section */}
        <div className="max-w-3xl mx-auto pt-2 space-y-3">
          <h2
            className="text-xl sm:text-2xl font-bold tracking-tight text-center text-[#11140F] dark:text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Frequently Asked Questions
          </h2>

          <div className="space-y-2">
            <details className="group rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] px-5 py-3.5 shadow-xs">
              <summary className="font-semibold text-[14px] text-[#11140F] dark:text-white cursor-pointer list-none flex items-center justify-between gap-2">
                <span>What happens if I update a QR destination URL?</span>
                <span className="text-[#11140F]/45 dark:text-white/45 group-open:rotate-45 transition-transform text-lg leading-none">+</span>
              </summary>
              <p className="text-[13px] text-[#11140F]/65 dark:text-white/70 leading-relaxed pt-2">
                The QR matrix never changes because people scan your permanent short URL (`/id/shortcode`). Our edge router redirects scanners to your updated destination in under 10ms.
              </p>
            </details>

            <details className="group rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] px-5 py-3.5 shadow-xs">
              <summary className="font-semibold text-[14px] text-[#11140F] dark:text-white cursor-pointer list-none flex items-center justify-between gap-2">
                <span>How does AI credit budgeting work?</span>
                <span className="text-[#11140F]/45 dark:text-white/45 group-open:rotate-45 transition-transform text-lg leading-none">+</span>
              </summary>
              <p className="text-[13px] text-[#11140F]/65 dark:text-white/70 leading-relaxed pt-2">
                Every plan includes a monthly AI compute allowance for smart routing rules, QR art synthesis, and campaign insights.
              </p>
            </details>

            <details className="group rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] px-5 py-3.5 shadow-xs">
              <summary className="font-semibold text-[14px] text-[#11140F] dark:text-white cursor-pointer list-none flex items-center justify-between gap-2">
                <span>Can I print codes on physical materials at 300 DPI?</span>
                <span className="text-[#11140F]/45 dark:text-white/45 group-open:rotate-45 transition-transform text-lg leading-none">+</span>
              </summary>
              <p className="text-[13px] text-[#11140F]/65 dark:text-white/70 leading-relaxed pt-2">
                Yes. DynamicQR exports 1080×1350px high-contrast posters, clean vector SVGs, and 1024×1024px PNG assets with 10% quiet-zone buffers ready for physical printing.
              </p>
            </details>
          </div>
        </div>
      </main>

      <Footer theme="dark" />
    </div>
  );
}
