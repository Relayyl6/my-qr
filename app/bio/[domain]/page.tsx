import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { Metadata } from 'next';
import { QRCodeSVG } from 'qrcode.react';
import BioContactForm from './BioContactForm';
import BioQuickActions from './BioQuickActions';
import {
  Mail,
  Phone,
  MessageCircle,
  Instagram,
  QrCode,
  ChevronDown,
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

/**
 * Workstream L: Clean single-column (`max-w-[480px]`) mobile-first Bio Hub.
 * - Zero infrastructure leaks, collapsed contact form drawer, desktop-only QR handoff.
 */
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

  if (order?.urlRedirectUrl) {
    redirect(order.urlRedirectUrl);
  }

  const bioConfig = (order?.bioConfig as Record<string, string | undefined>) || {};
  const businessTitle = bioConfig.title || order?.domainName || domain;
  const tagline =
    bioConfig.bio ||
    'Save our digital contact card or reach out directly below.';
  const primaryEmail = order ? `${order.desiredAlias}@${order.domainName}` : `hello@${domain}`;
  const whatsappNumber = bioConfig.whatsapp || null;
  const phoneNumber = bioConfig.phone || null;
  const instagramHandle = bioConfig.instagram || null;
  const avatarUrl = bioConfig.avatarUrl || null;

  const vcardDownloadUrl = `/api/domains/vcard?domain=${encodeURIComponent(domain)}${order ? `&orderId=${order.id}` : ''}`;
  const publicDomainUrl = `https://${domain}`;
  const isActiveDomain = (order?.status || '').toUpperCase() === 'ACTIVE';

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center px-4 py-8 sm:py-14 font-sans">
      <main className="w-full max-w-[480px] mx-auto space-y-5">
        {!isActiveDomain && (
          <div className="rounded-2xl border border-warning/30 bg-warning/10 px-4 py-2.5 text-center text-xs font-medium text-foreground">
            Full website coming soon
          </div>
        )}

        <section className="rounded-3xl bg-surface-1 border border-border p-6 sm:p-7 space-y-5 shadow-sm">
          <div className="flex flex-col items-center text-center space-y-3">
            {avatarUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={avatarUrl}
                alt={businessTitle}
                width={80}
                height={80}
                className="w-20 h-20 rounded-2xl object-cover border border-border shadow-sm"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-brand text-brand-foreground flex items-center justify-center font-extrabold text-2xl">
                {businessTitle.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">{businessTitle}</h1>
              <p className="text-xs font-mono text-muted-foreground">{domain}</p>
              <p className="text-sm text-muted-foreground leading-relaxed pt-1">{tagline}</p>
            </div>
          </div>

          <BioQuickActions
            domain={domain}
            businessTitle={businessTitle}
            primaryEmail={primaryEmail}
            phoneNumber={phoneNumber}
            whatsappNumber={whatsappNumber}
            vcardDownloadUrl={vcardDownloadUrl}
          />

          {/* Direct Channels */}
          <div className="space-y-2 pt-2 border-t border-border">
            <a
              href={`mailto:${primaryEmail}`}
              className="min-h-[48px] flex items-center justify-between px-4 py-2.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border transition-colors text-sm font-medium"
            >
              <span className="flex items-center gap-2.5 truncate">
                <Mail className="w-4 h-4 text-brand shrink-0" />
                <span className="truncate">{primaryEmail}</span>
              </span>
              <span className="text-xs font-mono text-brand shrink-0">Email</span>
            </a>

            {whatsappNumber && (
              <a
                href={`https://wa.me/${whatsappNumber.replace(/\D/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] flex items-center justify-between px-4 py-2.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border transition-colors text-sm font-medium"
              >
                <span className="flex items-center gap-2.5 truncate">
                  <MessageCircle className="w-4 h-4 text-brand shrink-0" />
                  <span className="truncate">WhatsApp</span>
                </span>
                <span className="text-xs font-mono text-brand shrink-0">Chat</span>
              </a>
            )}

            {phoneNumber && (
              <a
                href={`tel:${phoneNumber}`}
                className="min-h-[48px] flex items-center justify-between px-4 py-2.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border transition-colors text-sm font-medium"
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Phone className="w-4 h-4 text-brand shrink-0" />
                  <span className="truncate">{phoneNumber}</span>
                </span>
                <span className="text-xs font-mono text-brand shrink-0">Call</span>
              </a>
            )}

            {instagramHandle && (
              <a
                href={`https://instagram.com/${instagramHandle.replace(/^@/, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] flex items-center justify-between px-4 py-2.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border transition-colors text-sm font-medium"
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Instagram className="w-4 h-4 text-brand shrink-0" />
                  <span className="truncate">@{instagramHandle.replace(/^@/, '')}</span>
                </span>
                <span className="text-xs font-mono text-brand shrink-0">Follow</span>
              </a>
            )}
          </div>

          {/* Collapsed Contact Drawer (keeps single-col clean) */}
          <details className="group rounded-2xl border border-border bg-surface-2 overflow-hidden">
            <summary className="min-h-[48px] px-4 py-3 flex items-center justify-between text-sm font-semibold text-foreground cursor-pointer list-none">
              <span>Send a direct message</span>
              <ChevronDown className="w-4 h-4 text-muted-foreground group-open:rotate-180 transition-transform" />
            </summary>
            <div className="p-3 pt-0">
              <BioContactForm domainName={domain} />
            </div>
          </details>

          {/* Desktop-only QR Handoff Card (Workstream L: hidden on mobile) */}
          <div className="hidden lg:flex p-4 rounded-2xl bg-surface-2 border border-border items-center gap-4">
            <div className="p-2 bg-white rounded-xl border border-border shrink-0">
              <QRCodeSVG value={publicDomainUrl} size={76} level="M" />
            </div>
            <div className="space-y-0.5 text-left">
              <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <QrCode className="w-3.5 h-3.5 text-brand" />
                <span>Open on your phone</span>
              </p>
              <p className="text-xs text-muted-foreground">
                Scan with your camera to save this contact card directly.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
