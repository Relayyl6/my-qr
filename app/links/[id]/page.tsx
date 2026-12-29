import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { formatShortUrl } from '@/lib/short-url';
import { safeDecodeGeoLabel } from '@/lib/geo/countryCoords';
import { sanitizeDisplayLocation } from '@/lib/geo/verifyGeo';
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

    const sanitizedLoc = sanitizeDisplayLocation(s.city, null, s.country);
    const country = sanitizedLoc.country || '';
    const decodedCity = sanitizedLoc.city || '';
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
      <div className="px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8 space-y-6 pb-14">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-3 min-w-0">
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

          <div className="flex items-center gap-2 flex-wrap">
            <HowItWorksButton toolId="link-detail" />
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-mono uppercase tracking-wider font-bold border ${
                link.published
                  ? 'bg-[#007A52]/12 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] border-[#007A52]/25 dark:border-[#00E9A3]/30'
                  : 'bg-amber-500/18 text-amber-800 dark:text-amber-300 border-amber-500/40'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  link.published ? 'bg-[#007A52] dark:bg-[#00E9A3]' : 'border border-amber-600 dark:border-amber-300'
                }`}
              />
              {link.published ? 'Live' : 'Draft · Not public'}
            </span>
            <a
              href="#inline-analytics"
              className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-[11.5px] font-medium inline-flex items-center gap-1.5"
            >
              <BarChart3 className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3]" />
              <span>Analytics &amp; Map</span>
            </a>
          </div>
        </header>

        {/* Uncluttered 2-Column Stage: QR Studio Preview LEFT (sticky) | Telemetry, Destination, Tools & Rules RIGHT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT 4 columns: Live QR Code Studio Preview */}
          <aside
            data-tour="ld-qr"
            className={`lg:col-span-4 lg:sticky lg:top-6 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs ${
              link.published
                ? 'bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12]'
                : 'border-2 border-dashed border-amber-400/75 dark:border-amber-400/45 bg-amber-50/35 dark:bg-amber-950/15'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <QrCode className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3]" />
                <span>{link.published ? 'Live QR Code' : 'Draft QR Preview'}</span>
              </h2>
              {scanCheck.grade === 'risky' ? (
                <span
                  title={scanCheck.issues.join(' ')}
                  className="inline-flex items-center gap-1 text-[10.5px] font-mono font-semibold text-amber-600 dark:text-amber-400"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Risky ({scanCheck.contrastRatio}:1)</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10.5px] font-mono font-semibold text-[#007A52] dark:text-[#00E9A3]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>OK ({scanCheck.contrastRatio}:1)</span>
                </span>
              )}
            </div>

            <LinkQrCardActions
              linkId={link.id}
              shortUrl={shortUrl}
              shortCode={link.shortCode}
              qrStyle={rawQrStyle}
              published={link.published}
              userTier={user.tier}
              isAdmin={isAdmin}
            />

            <div className="pt-3 border-t border-[#11140F]/8 dark:border-white/[0.08] text-[11px] text-muted-foreground space-y-1.5">
              <p className="leading-relaxed">
                Encodes <span className="font-mono text-foreground break-all">{shortUrl}</span>.
                Destination updates never alter your printed QR.
              </p>
              <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono opacity-80 pt-0.5">
                <span>{link.type.toUpperCase()} · v{link.version}</span>
                <span>Created {new Date(link.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
          </aside>

          {/* RIGHT 8 columns: Highlighted Telemetry + Destination, Cleanly Allocated Tools, Rules & Aliases */}
          <div className="lg:col-span-8 space-y-6 min-w-0">
            {/* Unified Hero Card: Highlighted Key Numbers + Short Link & Destination */}
            <section
              data-tour="ld-edit"
              className={`rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs ${
                link.published
                  ? 'bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12]'
                  : 'border-2 border-dashed border-amber-400/75 dark:border-amber-400/45 bg-amber-50/35 dark:bg-amber-950/15'
              }`}
            >
              {/* Inline Highlighted Metrics Bar — evenly distributed & centered across the card */}
              <div className="pb-5 border-b border-[#11140F]/8 dark:border-white/[0.08] space-y-3">
                <div className="grid grid-cols-1 min-[420px]:grid-cols-3 min-[420px]:divide-x divide-y min-[420px]:divide-y-0 divide-[#11140F]/10 dark:divide-white/[0.1] items-center text-center gap-3 min-[420px]:gap-0">
                  <div className="px-2 sm:px-4">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
                      Total Scans
                    </span>
                    <div className="flex items-baseline justify-center gap-2 mt-1 flex-wrap">
                      <strong className="text-2xl sm:text-4xl font-bold tracking-tight tabular-nums text-[#007A52] dark:text-[#00E9A3]">
                        {link.scanCount.toLocaleString()}
                      </strong>
                      {scans30d.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-[#007A52]/10 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] text-[10px] sm:text-[10.5px] font-mono font-semibold">
                          {scans30d.length.toLocaleString()} in 30d
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="px-2 sm:px-4 pt-3 min-[420px]:pt-0">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
                      Routing Rules
                    </span>
                    <strong className="text-2xl sm:text-3xl font-bold tabular-nums mt-1 block">
                      {link.routingRules.length}
                    </strong>
                  </div>

                  <div className="px-2 sm:px-4 pt-3 min-[420px]:pt-0">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
                      Last Scanned
                    </span>
                    <span className="text-xs sm:text-sm font-mono font-semibold inline-flex items-center justify-center gap-1.5 mt-2 text-foreground">
                      <Clock className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                      <span>{link.lastScannedAt ? new Date(link.lastScannedAt).toLocaleDateString() : 'Never'}</span>
                    </span>
                  </div>
                </div>

                {link.customDomain?.domain && (
                  <div className="flex justify-center">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-2 border border-border text-[10.5px] font-mono text-muted-foreground">
                      <Globe className="w-3 h-3 text-[#007A52] dark:text-[#00E9A3]" />
                      {link.customDomain.domain}
                    </span>
                  </div>
                )}
              </div>

              {/* Short Link Bar */}
              <div className="space-y-3">
                <div
                  data-tour="ld-shorturl"
                  className="px-3.5 py-2.5 rounded-xl bg-[#F7F8F5] dark:bg-white/[0.04] border border-[#11140F]/10 dark:border-white/[0.1] flex items-center justify-between gap-2.5"
                >
                  <span className="font-mono text-xs sm:text-[13px] font-semibold text-[#007A52] dark:text-[#00E9A3] truncate">
                    {shortUrl}
                  </span>
                  <a
                    href={link.published ? shortUrl : `/id/${encodeURIComponent(link.shortCode)}?preview=true`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-7 px-2.5 rounded-lg bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12] hover:border-[#007A52]/40 dark:hover:border-[#00E9A3]/40 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors"
                  >
                    <span>{link.published ? 'Open' : 'Preview draft'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <LinkDetailClient
                  id={link.id}
                  initialShortCode={link.shortCode}
                  shortHost={link.customDomain?.domain || APP_URL}
                  initialLabel={link.label || ''}
                  initialDestination={link.destinationUrl}
                  initialPublished={link.published}
                  initialVersion={link.version}
                  initialTracking={
                    link.tracking && typeof link.tracking === 'object' && !Array.isArray(link.tracking)
                      ? (() => {
                          const rawT = link.tracking as {
                            params?: Record<string, string>;
                            conflictPolicy?: unknown;
                            og?: { title?: string; description?: string; image?: string };
                          };
                          const hasParams = Boolean(rawT.params && typeof rawT.params === 'object');
                          const hasOg = Boolean(rawT.og && typeof rawT.og === 'object');
                          if (!hasParams && !hasOg) return null;
                          return {
                            params: hasParams ? rawT.params! : {},
                            conflictPolicy:
                              rawT.conflictPolicy === 'overwrite' ? 'overwrite' : 'keep_existing',
                            ...(hasOg ? { og: rawT.og } : {}),
                          };
                        })()
                      : null
                  }
                  initialNotes={link.notes || ''}
                  initialTags={Array.isArray(link.tags) ? link.tags : []}
                  aliases={link.aliases.map((a) => ({ id: a.id, code: a.code }))}
                />
              </div>
            </section>

            {/* Cleanly Allocated Studio Tools & Utilities */}
            <section
              data-tour="ld-tools"
              className="rounded-2xl bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12] p-5 sm:p-6 space-y-4 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  QR Studio &amp; Routing Tools
                </h2>
                <span className="text-[10.5px] font-mono text-muted-foreground">
                  Changes sync live without reprinting
                </span>
              </div>
              <LinkToolsGrid
                linkId={link.id}
                shortCode={link.shortCode}
                label={link.label || link.shortCode}
                destinationUrl={link.destinationUrl}
                published={link.published}
                linkType={link.type}
                landingPageSpec={link.landingPage?.spec}
                landingPagePublished={Boolean(link.landingPage?.published)}
                initialQrStyle={rawQrStyle}
                userTier={user.tier || 'free'}
                isAdmin={isAdmin}
                canExportCsv={canExportCsv}
              />
            </section>

            {/* Equal-Spacing Side-by-Side Routing Rules & Preserved Aliases */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
              <section
                data-tour="ld-rules"
                className="rounded-2xl bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12] p-5 sm:p-6 space-y-3 shadow-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <GitBranch className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3]" />
                    <span>Routing Rules</span>
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-surface-2 border border-border text-[10.5px] font-mono font-semibold">
                    {link.routingRules.length}
                  </span>
                </div>
                {link.routingRules.length === 0 ? (
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    No conditional rules yet. All scans route to the default destination above — open Smart Router or Schedule Matrix to add rules.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {link.routingRules.map((rule) => (
                      <li
                        key={rule.id}
                        className="p-2.5 rounded-xl bg-[#F7F8F5] dark:bg-white/[0.03] border border-[#11140F]/8 dark:border-white/[0.08] text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold flex items-center gap-1.5 min-w-0">
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface-1 border border-border text-muted-foreground shrink-0">
                              P{rule.priority}
                            </span>
                            <span className="truncate">{rule.label || 'Routing Rule'}</span>
                          </span>
                          <span className="font-mono text-[10.5px] text-muted-foreground truncate max-w-[140px]">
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

              <section className="rounded-2xl bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12] p-5 sm:p-6 space-y-3 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3]" />
                    <span>Preserved Aliases</span>
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-surface-2 border border-border text-[10.5px] font-mono font-semibold">
                    {link.aliases.length}
                  </span>
                </div>
                {link.aliases.length === 0 ? (
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    No secondary back-half aliases attached. If you ever rename this shortcode, older printed aliases stay redirected safely.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {link.aliases.map((a) => (
                      <span
                        key={a.id}
                        className="px-2.5 py-1 rounded-lg bg-[#F7F8F5] dark:bg-white/[0.04] border border-[#11140F]/10 dark:border-white/[0.1] font-mono text-[11px]"
                      >
                        /{a.code}
                      </span>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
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
          recentScans={recentScans.map((r) => {
            const loc = sanitizeDisplayLocation(r.city, null, r.country);
            return {
              id: r.id,
              scannedAt: r.scannedAt.toISOString(),
              country: loc.country,
              city: loc.city,
              device: r.device,
              referrer: r.referrer,
            };
          })}
        />
      </div>
    </WorkspaceSubpageLayout>
  );
}
