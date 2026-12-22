import { notFound, redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Metadata } from 'next';
import { APP_URL } from '@/lib/config';
import { QRCodeSVG } from 'qrcode.react';
import BioContactForm from './BioContactForm';
import BioQuickActions from './BioQuickActions';
import {
  Globe,
  Mail,
  Phone,
  MessageCircle,
  Instagram,
  Download,
  ShieldCheck,
  Sparkles,
  QrCode,
  CheckCircle2,
  Lock,
  Clock,
  ArrowRight,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ domain: string }>;
}): Promise<Metadata> {
  const { domain: rawDomain } = await params;
  const domain = decodeURIComponent(rawDomain).toLowerCase();
  const order = await prisma.domainOrder.findFirst({
    where: { domainName: domain },
  });

  const title = order?.domainName ? `${order.domainName} — Official Brand Hub` : `${domain} — Brand Hub`;
  const desc = `Official bio and contact portal for ${domain}. Save contact details or get in touch.`;
  const isActiveDomain = (order?.status || '').toUpperCase() === 'ACTIVE';
  const bioCfg = (order?.bioConfig as Record<string, unknown>) || {};
  const seoIndexable = Boolean(bioCfg.seoIndexable) && isActiveDomain;

  return {
    title,
    description: desc,
    robots: seoIndexable ? { index: true, follow: true } : { index: false, follow: false },
    ...(isActiveDomain ? { alternates: { canonical: `https://${domain}` } } : {}),
    openGraph: {
      title,
      description: desc,
      ...(isActiveDomain ? { url: `https://${domain}` } : {}),
    },
  };
}

export default async function DomainBioPage({
  params,
}: {
  params: Promise<{ domain: string }>;
}) {
  const { domain: rawDomain } = await params;
  const domain = decodeURIComponent(rawDomain).toLowerCase();

  const order = await prisma.domainOrder.findFirst({
    where: { domainName: domain },
  });

  // If order has an active URL redirect, perform the HTTP redirect
  if (order?.urlRedirectUrl) {
    const redirectType = order.urlRedirectType === '302' ? 302 : 301;
    redirect(order.urlRedirectUrl);
  }

  const bioConfig = (order?.bioConfig as any) || {};
  const businessTitle = bioConfig.title || order?.domainName || domain;
  const tagline =
    bioConfig.bio ||
    'Our official website is currently in development. You can save our digital contact card or reach out directly below.';
  const primaryEmail = order ? `${order.desiredAlias}@${order.domainName}` : `hello@${domain}`;
  const whatsappNumber = bioConfig.whatsapp || null;
  const phoneNumber = bioConfig.phone || null;
  const instagramHandle = bioConfig.instagram || null;
  const avatarUrl = bioConfig.avatarUrl || null;

  const vcardDownloadUrl = `/api/domains/vcard?domain=${encodeURIComponent(domain)}${order ? `&orderId=${order.id}` : ''}`;
  const publicDomainUrl = `https://${domain}`;

  const isActiveDomain = (order?.status || '').toUpperCase() === 'ACTIVE';

  return (
    <div className="min-h-screen bg-[#0C0F0D] text-white flex flex-col items-center justify-center px-4 py-8 sm:py-14 selection:bg-emerald-500/20 font-sans">
      <div className="w-full max-w-5xl mx-auto space-y-8 animate-in fade-in duration-200">
        {!isActiveDomain && (
          <div className="rounded-2xl border border-amber-400/25 bg-amber-500/10 px-4 py-2.5 text-center text-xs font-medium text-amber-200">
            Full website coming soon
          </div>
        )}
        
        {/* Top Floating Header */}
        <div className="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-white/10 text-xs">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-semibold tracking-wide">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Official Brand Hub</span>
          </div>
          <div className="flex items-center gap-2 text-white/60 text-xs font-mono">
            <span>{domain}</span>
          </div>
        </div>

        {/* Dual-Column Responsive Grid (Full Operability on Desktop + Mobile) */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT COLUMN: Brand Identity & Quick Contact Channels (5 Cols) */}
          <section className="lg:col-span-5 space-y-6 bg-white/[0.02] border border-white/8 rounded-3xl p-6 sm:p-7 shadow-2xl">
            {/* Header & Logo */}
            <div className="space-y-4">
              {avatarUrl ? (
                <div className="mb-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={avatarUrl}
                    alt={businessTitle}
                    className="w-20 h-20 rounded-2xl object-cover border-2 border-emerald-500/40 shadow-xl"
                  />
                </div>
              ) : (
                <div className="mb-2">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 text-white flex items-center justify-center font-black text-2xl shadow-lg border border-white/10">
                    {businessTitle.slice(0, 2).toUpperCase()}
                  </div>
                </div>
              )}

              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                  {businessTitle}
                </h1>
                <p className="text-[13.5px] text-white/70 leading-relaxed mt-2">
                  {tagline}
                </p>
              </div>
            </div>

            {/* Quick Actions Component (Save vCard, Copy Details, Share) */}
            <BioQuickActions
              domain={domain}
              businessTitle={businessTitle}
              primaryEmail={primaryEmail}
              phoneNumber={phoneNumber}
              whatsappNumber={whatsappNumber}
              vcardDownloadUrl={vcardDownloadUrl}
            />

            {/* Direct Communication Channels */}
            <div className="space-y-2 pt-1 border-t border-white/8">
              <span className="text-[11px] font-bold text-white/50 uppercase tracking-wider block">
                Direct Channels
              </span>

              <a
                href={`mailto:${primaryEmail}`}
                className="flex items-center justify-between p-3 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all text-[13px] font-medium group"
              >
                <div className="flex items-center gap-2.5 truncate">
                  <Mail className="w-4 h-4 text-emerald-400 shrink-0 group-hover:scale-110 transition-transform" />
                  <span className="truncate">{primaryEmail}</span>
                </div>
                <span className="text-[11px] text-emerald-400 font-mono font-semibold">Email</span>
              </a>

              {whatsappNumber && (
                <a
                  href={`https://wa.me/${whatsappNumber.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-3 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all text-[13px] font-medium group"
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <MessageCircle className="w-4 h-4 text-emerald-400 shrink-0 group-hover:scale-110 transition-transform" />
                    <span className="truncate">WhatsApp Chat</span>
                  </div>
                  <span className="text-[11px] text-emerald-400 font-mono font-semibold">Chat</span>
                </a>
              )}

              {phoneNumber && (
                <a
                  href={`tel:${phoneNumber}`}
                  className="flex items-center justify-between p-3 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all text-[13px] font-medium group"
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Phone className="w-4 h-4 text-emerald-400 shrink-0 group-hover:scale-110 transition-transform" />
                    <span className="truncate">{phoneNumber}</span>
                  </div>
                  <span className="text-[11px] text-emerald-400 font-mono font-semibold">Call</span>
                </a>
              )}

              {instagramHandle && (
                <a
                  href={`https://instagram.com/${instagramHandle.replace(/^@/, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-3 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all text-[13px] font-medium group"
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Instagram className="w-4 h-4 text-emerald-400 shrink-0 group-hover:scale-110 transition-transform" />
                    <span className="truncate">@{instagramHandle.replace(/^@/, '')}</span>
                  </div>
                  <span className="text-[11px] text-emerald-400 font-mono font-semibold">Follow</span>
                </a>
              )}
            </div>

            {/* Desktop Scanner Card */}
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/8 flex items-center gap-4">
              <div className="p-2 bg-white rounded-xl shadow-md shrink-0">
                <QRCodeSVG value={publicDomainUrl} size={84} level="M" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <QrCode className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Scan to Mobile</span>
                </p>
                <p className="text-[11.5px] text-white/55 leading-relaxed">
                  Scan with your phone camera to instantly load this brand card onto mobile.
                </p>
              </div>
            </div>
          </section>

          {/* RIGHT COLUMN: Direct Inquiry Form (7 Cols) */}
          <section className="lg:col-span-7 space-y-6">
            <BioContactForm domainName={domain} />
          </section>
        </main>
      </div>
    </div>
  );
}
