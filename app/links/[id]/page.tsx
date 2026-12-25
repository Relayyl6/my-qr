import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { formatShortUrl } from '@/lib/short-url';
import { safeDecodeGeoLabel } from '@/lib/geo/countryCoords';
import { evaluateQrScannability } from '@/lib/qr/scannability';
import { APP_URL } from '@/lib/config';
import { WorkspaceSubpageLayout } from '@/components/WorkspaceSubpageLayout';
import LinkDetailClient from '@/components/links/LinkDetailClient';
import LinkQrCardActions from '@/components/links/LinkQrCardActions';
import LinkToolsGrid from '@/components/links/LinkToolsGrid';
import LinkInlineAnalytics from '@/components/links/LinkInlineAnalytics';
import { HowItWorksButton } from '@/components/ToolWalkthroughOverlay';
import {
  ArrowLeft,
  ExternalLink,
  BarChart3,
  ShieldCheck,
  ShieldAlert,
  GitBranch,
  Clock,
  QrCode,
  Globe,
  Link2,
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
  const [link, activeLinksCount, rawSidebarLinks] = await Promise.all([
    prisma.qrLink.findFirst({
      where: { id, userId: user.id },
      include: {
        routingRules: { orderBy: { priority: 'asc' } },
        customDomain: true,
        aliases: { orderBy: { createdAt: 'desc' }, take: 10 },
        landingPage: true,
        artworks: { orderBy: { createdAt: 'desc' }, take: 1, select: { styleSpec: true } },
      },
    }),
    prisma.qrLink.count({
      where: { userId: user.id, isArchived: false, published: true, environment: 'live' },
    }),
    prisma.qrLink.findMany({
      where: { userId: user.id, isArchived: false, published: true, environment: 'live' },
      select: {
        id: true,
        shortCode: true,
        label: true,
        published: true,
        isArchived: true,
        scanCount: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 12,
    }),
  ]);

  if (!link) {
    notFound();
  }

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 29 * 86_400_000);
  thirtyDaysAgo.setUTCHours(0, 0, 0, 0);

  const [scans30d, recentScans, olderScansCount] = await Promise.all([
    prisma.scan.findMany({
      where: { qrLinkId: link.id, scannedAt: { gte: thirtyDaysAgo } },
      select: { scannedAt: true, country: true, city: true, device: true, referrer: true },
      orderBy: { scannedAt: 'desc' },
      take: 2500,
    }),
    prisma.scan.findMany({
      where: { qrLinkId: link.id },
      select: { id: true, scannedAt: true, country: true, city: true, device: true, referrer: true },
      orderBy: { scannedAt: 'desc' },
      take: 20,
    }),
    prisma.scan.count({
      where: {
        qrLinkId: link.id,
        scannedAt: { lt: new Date(now.getTime() - 7 * 86_400_000) },
      },
    }),
  ]);

  // Build dense 30-day series
  const dailyMap = new Map<string, number>();
  for (let i = 0; i < 30; i += 1) {
    const d = new Date(thirtyDaysAgo.getTime() + i * 86_400_000);
    dailyMap.set(d.toISOString().slice(0, 10), 0);
  }
  const deviceMap = new Map<string, number>();
  const countryMap = new Map<string, { count: number; cities: Set<string> }>();
  const cityMap = new Map<string, { city: string; country: string; count: number }>();
  const referrerMap = new Map<string, number>();

  for (const s of scans30d) {
    const dayKey = s.scannedAt.toISOString().slice(0, 10);
    if (dailyMap.has(dayKey)) {
      dailyMap.set(dayKey, (dailyMap.get(dayKey) || 0) + 1);
    }

    const dev = (s.device || 'direct').toLowerCase();
    deviceMap.set(dev, (deviceMap.get(dev) || 0) + 1);

    const country = safeDecodeGeoLabel(s.country);
    const decodedCity = safeDecodeGeoLabel(s.city);
    if (country) {
      const existing = countryMap.get(country) || { count: 0, cities: new Set<string>() };
      existing.count += 1;
      if (decodedCity) existing.cities.add(decodedCity);
      countryMap.set(country, existing);
    }
    if (decodedCity) {
      const ck = `${decodedCity.toLowerCase()}|${country.toUpperCase()}`;
      const prevCity = cityMap.get(ck) || { city: decodedCity, country: country || '—', count: 0 };
      prevCity.count += 1;
      cityMap.set(ck, prevCity);
    }

    const refRaw = (s.referrer || '').trim();
    let refLabel = 'Camera / Direct';
    if (refRaw) {
      try {
        refLabel = new URL(refRaw).hostname;
      } catch {
        refLabel = refRaw.slice(0, 40);
      }
    }
    referrerMap.set(refLabel, (referrerMap.get(refLabel) || 0) + 1);
  }

  const dailySeries = Array.from(dailyMap.entries()).map(([date, count]) => ({ date, count }));
  const devices = Array.from(deviceMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);
  const countries = Array.from(countryMap.entries())
    .map(([country, info]) => ({
      country,
      count: info.count,
      cities: Array.from(info.cities).slice(0, 5),
    }))
    .sort((a, b) => b.count - a.count);
  const cities = Array.from(cityMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);
  const referrers = Array.from(referrerMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);

  const shortUrl = formatShortUrl(
    { code: link.shortCode, customDomain: link.customDomain?.domain || null },
    { domain: link.customDomain?.domain || APP_URL }
  );

  const rawQrStyle =
    (link.qrStyle && typeof link.qrStyle === 'object' ? (link.qrStyle as Record<string, any>) : null) ||
    (link.artworks[0]?.styleSpec && typeof link.artworks[0].styleSpec === 'object'
      ? (link.artworks[0].styleSpec as Record<string, any>)
      : null);

  const scanCheck = evaluateQrScannability({
    fgHex: typeof rawQrStyle?.fgColor === 'string' ? rawQrStyle.fgColor : '#11140F',
    bgHex: typeof rawQrStyle?.bgColor === 'string' ? rawQrStyle.bgColor : '#FFFFFF',
    quietZoneModules: 4,
    logoCoveragePct: rawQrStyle?.centerLogoSrc ? 14 : 0,
    errorCorrection: (rawQrStyle?.errorCorrectionLevel as 'L' | 'M' | 'Q' | 'H') || 'M',
  });

  const isAdmin =
    user.email.toLowerCase() === (process.env.ADMIN_EMAIL || '__NO_ADMIN_CONFIGURED__').toLowerCase();
  const canExportCsv =
    ['pro', 'plus', 'ultra', 'enterprise'].includes((user.tier || '').toLowerCase()) || isAdmin;

  const sidebarLinks =
    rawSidebarLinks.some((l) => l.id === link.id) || link.isArchived || !link.published
      ? rawSidebarLinks
      : [
          {
            id: link.id,
            shortCode: link.shortCode,
            label: link.label,
            published: link.published,
            isArchived: link.isArchived,
            scanCount: link.scanCount,
          },
          ...rawSidebarLinks.slice(0, 11),
        ];

  return (
    <WorkspaceSubpageLayout
      user={{
        id: user.id,
        email: user.email,
        name: user.name,
        tier: user.tier,
        avatarUrl: (user as { avatarUrl?: string | null }).avatarUrl || null,
      }}
      isAdmin={isAdmin}
      activeLinksCount={activeLinksCount}
      sidebarLinks={sidebarLinks}
    >
      <div className="px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8 space-y-4 pb-12">
        <header className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-border">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/#workspace?section=links"
              className="w-8 h-8 rounded-lg bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3 transition-colors shrink-0"
              aria-label="Back to links"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
            <div className="min-w-0">
              <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground leading-none mb-0.5">
                Links &amp; QR / Details
              </p>
              <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
                {link.label || `/${link.shortCode}`}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <HowItWorksButton toolId="link-detail" />
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                link.published
                  ? 'bg-brand/15 text-brand border-brand/25'
                  : 'bg-warning/15 text-warning border-warning/25'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${link.published ? 'bg-brand' : 'bg-warning'}`} />
              {link.published ? 'Live' : 'Paused'}
            </span>
            <a
              href="#inline-analytics"
              className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-[11.5px] font-medium inline-flex items-center gap-1.5"
            >
              <BarChart3 className="w-3.5 h-3.5 text-brand" />
              <span>Analytics &amp; Map</span>
            </a>
          </div>
        </header>

        {/* Compact KPI strip matching workspace density */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-xl bg-surface-1 border border-border p-3">
            <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
              Total Scans
            </span>
            <strong className="text-lg sm:text-xl font-bold tabular-nums mt-0.5 block">
              {link.scanCount.toLocaleString()}
            </strong>
          </div>
          <div className="rounded-xl bg-surface-1 border border-border p-3">
            <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
              Routing Rules
            </span>
            <strong className="text-lg sm:text-xl font-bold tabular-nums mt-0.5 block">
              {link.routingRules.length}
            </strong>
          </div>
          <div className="rounded-xl bg-surface-1 border border-border p-3">
            <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
              Last Scanned
            </span>
            <strong className="text-xs font-semibold inline-flex items-center gap-1.5 mt-1.5">
              <Clock className="w-3 h-3 text-muted-foreground" />
              {link.lastScannedAt ? new Date(link.lastScannedAt).toLocaleDateString() : 'Never'}
            </strong>
          </div>
          <div className="rounded-xl bg-surface-1 border border-border p-3">
            <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
              Created
            </span>
            <strong className="text-xs font-semibold mt-1.5 block">
              {new Date(link.createdAt).toLocaleDateString()}
            </strong>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left 8 columns: Short URL, All 8 Tools, Routing Rules, Aliases */}
          <div className="lg:col-span-8 space-y-3.5 min-w-0">
            <section
              data-tour="ld-edit"
              className="rounded-xl bg-surface-1 border border-border p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Short Link &amp; Destination
                </h2>
                {link.customDomain?.domain && (
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-mono text-muted-foreground">
                    <Globe className="w-3 h-3" />
                    {link.customDomain.domain}
                  </span>
                )}
              </div>

              <div
                data-tour="ld-shorturl"
                className="px-3 py-2 rounded-lg bg-surface-2 border border-border flex items-center justify-between gap-2.5"
              >
                <span className="font-mono text-xs font-semibold text-brand truncate">
                  {shortUrl}
                </span>
                <a
                  href={link.published ? shortUrl : `/id/${encodeURIComponent(link.shortCode)}?preview=true`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-7 px-2.5 rounded-md bg-surface-1 border border-border hover:bg-surface-3 text-[11px] font-medium inline-flex items-center gap-1 shrink-0"
                >
                  <span>{link.published ? 'Open' : 'View draft'}</span>
                  <ExternalLink className="w-3 h-3" />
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
            </section>

            {/* All 8 tools for this QR consolidated cleanly */}
            <section
              data-tour="ld-tools"
              className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5"
            >
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                All Tools for This QR
              </h2>
              <LinkToolsGrid
                linkId={link.id}
                shortCode={link.shortCode}
                label={link.label || link.shortCode}
                destinationUrl={link.destinationUrl}
                published={link.published}
                linkType={link.type}
                landingPageSpec={link.landingPage?.spec}
                landingPagePublished={Boolean(link.landingPage?.published)}
                userTier={user.tier || 'free'}
                isAdmin={isAdmin}
                canExportCsv={canExportCsv}
              />
            </section>

            {/* Conditional Routing Rules Detail */}
            <section
              data-tour="ld-rules"
              className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold flex items-center gap-1.5">
                  <GitBranch className="w-3.5 h-3.5 text-brand" />
                  <span>Dynamic Routing Rules ({link.routingRules.length})</span>
                </h2>
                <span className="text-[10.5px] font-mono text-muted-foreground">
                  Use Smart Router or Schedule Matrix above
                </span>
              </div>
              {link.routingRules.length === 0 ? (
                <p className="text-[11.5px] text-muted-foreground leading-relaxed">
                  No conditional rules configured yet. All scans route directly to the default
                  destination above.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {link.routingRules.map((rule) => (
                    <li
                      key={rule.id}
                      className="p-2.5 rounded-lg bg-surface-2 border border-border text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold flex items-center gap-1.5">
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface-1 border border-border text-muted-foreground">
                            P{rule.priority}
                          </span>
                          <span>{rule.label || 'Routing Rule'}</span>
                        </span>
                        <span className="font-mono text-[10.5px] text-muted-foreground truncate max-w-[200px]">
                          → {rule.destination}
                        </span>
                      </div>
                      {Array.isArray(rule.conditions) && (rule.conditions as any[]).length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {(rule.conditions as any[]).map((c: any, idx: number) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded-full bg-surface-1 border border-border font-mono text-[10px] text-muted-foreground"
                            >
                              {c.type}: {c.value || c.operator || 'configured'}
                            </span>
                          ))}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Link Aliases / History */}
            <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-2">
              <h2 className="text-xs font-semibold flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-brand" />
                <span>Preserved Aliases ({link.aliases.length})</span>
              </h2>
              {link.aliases.length === 0 ? (
                <p className="text-[11.5px] text-muted-foreground">
                  No secondary back-half aliases attached. If you ever rename this code, older
                  aliases stay redirected safely.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {link.aliases.map((a) => (
                    <span
                      key={a.id}
                      className="px-2 py-0.5 rounded-md bg-surface-2 border border-border font-mono text-[11px]"
                    >
                      /{a.code}
                    </span>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right 4 columns: Compact Live QR Code Card */}
          <aside
            data-tour="ld-qr"
            className="lg:col-span-4 lg:sticky lg:top-6 rounded-xl bg-surface-1 border border-border p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold flex items-center gap-1.5">
                <QrCode className="w-3.5 h-3.5 text-brand" />
                <span>Live QR Code</span>
              </h2>
              {scanCheck.grade === 'risky' ? (
                <span
                  title={scanCheck.issues.join(' ')}
                  className="inline-flex items-center gap-1 text-[10.5px] font-medium text-amber-600 dark:text-amber-400"
                >
                  <ShieldAlert className="w-3 h-3" />
                  <span>Risky ({scanCheck.contrastRatio}:1)</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-brand">
                  <ShieldCheck className="w-3 h-3" />
                  <span>OK ({scanCheck.contrastRatio}:1)</span>
                </span>
              )}
            </div>

            <LinkQrCardActions shortUrl={shortUrl} shortCode={link.shortCode} qrStyle={rawQrStyle} />

            <div className="text-[11px] text-muted-foreground space-y-1">
              <p>
                Encodes <span className="font-mono text-foreground break-all">{shortUrl}</span>.
                Changing the destination never alters this printed QR code.
              </p>
              <p className="text-[10.5px] opacity-80">
                Type: <span className="font-mono uppercase">{link.type}</span> · Version:{' '}
                <span className="font-mono">v{link.version}</span>
              </p>
            </div>
          </aside>
        </div>

        {/* Full Inline Analytics & Interactive World Map */}
        <LinkInlineAnalytics
          linkId={link.id}
          totalScans={link.scanCount}
          dailySeries={dailySeries}
          devices={devices}
          countries={countries}
          cities={cities}
          referrers={referrers}
          userTier={user.tier || 'free'}
          isAdmin={isAdmin}
          olderScansCount={olderScansCount}
          recentScans={recentScans.map((r) => ({
            id: r.id,
            scannedAt: r.scannedAt.toISOString(),
            country: safeDecodeGeoLabel(r.country) || null,
            city: safeDecodeGeoLabel(r.city) || null,
            device: r.device,
            referrer: r.referrer,
          }))}
        />
      </div>
    </WorkspaceSubpageLayout>
  );
}
