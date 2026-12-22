import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { formatShortUrl } from '@/lib/short-url';
import { evaluateQrScannability } from '@/lib/qr/scannability';
import { APP_URL } from '@/lib/config';
import { QRCodeSVG } from 'qrcode.react';
import LinkDetailClient from '@/components/links/LinkDetailClient';
import {
  ArrowLeft,
  ExternalLink,
  BarChart3,
  ShieldCheck,
  GitBranch,
  Clock,
  QrCode,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function LinkDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/#workspace');
  }

  const { id } = await params;
  const link = await prisma.qrLink.findFirst({
    where: { id, userId: user.id },
    include: {
      routingRules: { orderBy: { priority: 'asc' } },
      customDomain: true,
      aliases: { orderBy: { createdAt: 'desc' }, take: 10 },
    },
  });

  if (!link) {
    notFound();
  }

  const shortUrl = formatShortUrl(
    { code: link.shortCode, customDomain: link.customDomain?.domain || null },
    { domain: link.customDomain?.domain || APP_URL }
  );

  const scanCheck = evaluateQrScannability({
    fgHex: '#11140F',
    bgHex: '#FFFFFF',
    quietZoneModules: 4,
    logoCoveragePct: 0,
    errorCorrection: 'M',
  });

  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-6 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/#workspace"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3 transition-colors"
              aria-label="Back to links"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <p className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                Link Details
              </p>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight truncate">
                {link.label || link.shortCode}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-brand/15 text-brand border border-brand/25">
              {link.published ? 'Active' : 'Paused'}
            </span>
            <Link
              href={`/analytics?link=${encodeURIComponent(link.id)}`}
              className="min-h-[44px] px-4 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-sm font-medium inline-flex items-center gap-2"
            >
              <BarChart3 className="w-4 h-4 text-brand" />
              <span>View analytics</span>
            </Link>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 columns: Details & Routing */}
          <div className="lg:col-span-7 space-y-6">
            <section className="rounded-2xl bg-surface-1 border border-border p-5 space-y-4">
              <h2 className="text-sm font-semibold">Short Link &amp; Destination</h2>
              <div className="p-3.5 rounded-xl bg-surface-2 border border-border flex items-center justify-between gap-3">
                <span className="font-mono text-sm font-semibold text-brand truncate">
                  {shortUrl}
                </span>
                <a
                  href={shortUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-[44px] min-h-[44px] rounded-lg hover:bg-surface-3 inline-flex items-center justify-center shrink-0"
                  aria-label="Open short link"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>

              <LinkDetailClient
                id={link.id}
                initialLabel={link.label || link.shortCode}
                initialDestination={link.destinationUrl}
                initialPublished={link.published}
                initialVersion={link.version}
                aliases={link.aliases.map((a) => ({ id: a.id, code: a.code }))}
              />

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-border text-xs">
                <div>
                  <span className="text-muted-foreground block">Total Scans</span>
                  <strong className="text-base font-bold">{link.scanCount.toLocaleString()}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block">Created</span>
                  <strong className="font-medium">
                    {new Date(link.createdAt).toLocaleDateString()}
                  </strong>
                </div>
                <div>
                  <span className="text-muted-foreground block">Last Scanned</span>
                  <strong className="font-medium inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                    {link.lastScannedAt
                      ? new Date(link.lastScannedAt).toLocaleDateString()
                      : 'Never'}
                  </strong>
                </div>
              </div>
            </section>

            <section className="rounded-2xl bg-surface-1 border border-border p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <GitBranch className="w-4 h-4 text-brand" />
                  <span>Dynamic Routing Rules ({link.routingRules.length})</span>
                </h2>
              </div>
              {link.routingRules.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No conditional rules configured. All scans route to the default destination above.
                </p>
              ) : (
                <ul className="space-y-2">
                  {link.routingRules.map((rule) => (
                    <li
                      key={rule.id}
                      className="p-3 rounded-xl bg-surface-2 border border-border text-xs flex items-center justify-between gap-3"
                    >
                      <span className="font-medium">{rule.label || 'Routing Rule'}</span>
                      <span className="font-mono text-muted-foreground truncate max-w-[260px]">
                        {rule.destination}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Right 5 columns: QR Card */}
          <aside className="lg:col-span-5 rounded-2xl bg-surface-1 border border-border p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <QrCode className="w-4 h-4 text-brand" />
                <span>Live QR Code</span>
              </h2>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-brand">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Scans OK ({scanCheck.contrastRatio}:1)</span>
              </span>
            </div>

            <div className="p-6 rounded-2xl bg-white flex items-center justify-center border border-border">
              <QRCodeSVG value={shortUrl} size={200} level="M" includeMargin />
            </div>

            <p className="text-xs text-muted-foreground">
              Encodes <span className="font-mono text-foreground">{shortUrl}</span>. Changing the
              destination never alters this printed QR code.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
