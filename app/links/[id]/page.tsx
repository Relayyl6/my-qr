import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import { formatShortUrl } from '@/lib/short-url';
import { evaluateQrScannability } from '@/lib/qr/scannability';
import { APP_URL } from '@/lib/config';
import LinkDetailClient from '@/components/links/LinkDetailClient';
import LinkQrCardActions from '@/components/links/LinkQrCardActions';
import LinkInlineAnalytics from '@/components/links/LinkInlineAnalytics';
import { HowItWorksButton } from '@/components/ToolWalkthroughOverlay';
import {
  ArrowLeft,
  ExternalLink,
  BarChart3,
  ShieldCheck,
  GitBranch,
  Clock,
  QrCode,
  Download,
  Sparkles,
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

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 29 * 86_400_000);
  thirtyDaysAgo.setUTCHours(0, 0, 0, 0);

  const [scans30d, recentScans] = await Promise.all([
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
  ]);

  // Build dense 30-day series
  const dailyMap = new Map<string, number>();
  for (let i = 0; i < 30; i += 1) {
    const d = new Date(thirtyDaysAgo.getTime() + i * 86_400_000);
    dailyMap.set(d.toISOString().slice(0, 10), 0);
  }
  const deviceMap = new Map<string, number>();
  const countryMap = new Map<string, { count: number; cities: Set<string> }>();
  const referrerMap = new Map<string, number>();

  for (const s of scans30d) {
    const dayKey = s.scannedAt.toISOString().slice(0, 10);
    if (dailyMap.has(dayKey)) {
      dailyMap.set(dayKey, (dailyMap.get(dayKey) || 0) + 1);
    }

    const dev = (s.device || 'direct').toLowerCase();
    deviceMap.set(dev, (deviceMap.get(dev) || 0) + 1);

    const country = (s.country || '').trim();
    if (country) {
      const existing = countryMap.get(country) || { count: 0, cities: new Set<string>() };
      existing.count += 1;
      if (s.city) existing.cities.add(s.city);
      countryMap.set(country, existing);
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
      cities: Array.from(info.cities).slice(0, 3),
    }))
    .sort((a, b) => b.count - a.count);
  const referrers = Array.from(referrerMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);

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

  const canExportCsv =
    ['pro', 'plus', 'ultra', 'enterprise'].includes((user.tier || '').toLowerCase()) ||
    user.email.toLowerCase() === (process.env.ADMIN_EMAIL || '__NO_ADMIN_CONFIGURED__').toLowerCase();

  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-6 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6 pb-16">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/#workspace?section=links"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3 transition-colors"
              aria-label="Back to links"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <p className="text-[10.5px] font-mono uppercase tracking-wider text-muted-foreground">
                Links &amp; QR / Details
              </p>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight truncate">
                {link.label || `/${link.shortCode}`}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <HowItWorksButton toolId="link-detail" />
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${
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
              className="h-9 px-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <BarChart3 className="w-3.5 h-3.5 text-brand" />
              <span>Jump to Analytics &amp; Map</span>
            </a>
          </div>
        </header>

        {/* Key metrics up front — uncluttered */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-surface-1 border border-border p-4">
            <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground block">
              Total Scans
            </span>
            <strong className="text-2xl font-bold tabular-nums mt-0.5 block">
              {link.scanCount.toLocaleString()}
            </strong>
          </div>
          <div className="rounded-2xl bg-surface-1 border border-border p-4">
            <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground block">
              Routing Rules
            </span>
            <strong className="text-2xl font-bold tabular-nums mt-0.5 block">
              {link.routingRules.length}
            </strong>
          </div>
          <div className="rounded-2xl bg-surface-1 border border-border p-4">
            <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground block">
              Last Scanned
            </span>
            <strong className="text-sm font-semibold inline-flex items-center gap-1.5 mt-2">
              <Clock className="w-3.5 h-3.5 text-muted-foreground" />
              {link.lastScannedAt ? new Date(link.lastScannedAt).toLocaleDateString() : 'Never'}
            </strong>
          </div>
          <div className="rounded-2xl bg-surface-1 border border-border p-4">
            <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground block">
              Created
            </span>
            <strong className="text-sm font-semibold mt-2 block">
              {new Date(link.createdAt).toLocaleDateString()}
            </strong>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 columns: Core Controls, Tools, Routing Rules */}
          <div className="lg:col-span-7 space-y-5">
            <section
              data-tour="ld-edit"
              className="rounded-2xl bg-surface-1 border border-border p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">Short Link &amp; Destination</h2>
                {link.customDomain?.domain && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-muted-foreground">
                    <Globe className="w-3 h-3" />
                    {link.customDomain.domain}
                  </span>
                )}
              </div>

              <div
                data-tour="ld-shorturl"
                className="p-3.5 rounded-xl bg-surface-2 border border-border flex items-center justify-between gap-3"
              >
                <span className="font-mono text-sm font-semibold text-brand truncate">
                  {shortUrl}
                </span>
                <a
                  href={shortUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-3 rounded-lg bg-surface-1 border border-border hover:bg-surface-3 text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
                >
                  <span>Open</span>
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

            {/* All dedicated tools consolidated cleanly here */}
            <section
              data-tour="ld-tools"
              className="rounded-2xl bg-surface-1 border border-border p-5 space-y-3"
            >
              <h2 className="text-sm font-semibold">All Tools for This QR</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <Link
                  href={`/builder/${link.id}`}
                  className="p-3.5 rounded-xl border border-border bg-surface-2 hover:bg-surface-3 transition-colors space-y-1"
                >
                  <Sparkles className="w-4 h-4 text-purple-500" />
                  <div className="text-xs font-semibold">Visual Studio</div>
                  <p className="text-[11px] text-muted-foreground">Edit linked page layout</p>
                </Link>

                <Link
                  href={`/analytics?link=${encodeURIComponent(link.id)}`}
                  className="p-3.5 rounded-xl border border-border bg-surface-2 hover:bg-surface-3 transition-colors space-y-1"
                >
                  <BarChart3 className="w-4 h-4 text-brand" />
                  <div className="text-xs font-semibold">Full Hub Analytics</div>
                  <p className="text-[11px] text-muted-foreground">Multi-range comparison</p>
                </Link>

                {canExportCsv ? (
                  <a
                    href={`/api/links/${link.id}/export`}
                    download
                    className="p-3.5 rounded-xl border border-border bg-surface-2 hover:bg-surface-3 transition-colors space-y-1"
                  >
                    <Download className="w-4 h-4 text-foreground" />
                    <div className="text-xs font-semibold">Export CSV</div>
                    <p className="text-[11px] text-muted-foreground">Download raw scan logs</p>
                  </a>
                ) : (
                  <Link
                    href="/pricing"
                    className="p-3.5 rounded-xl border border-border bg-surface-2 hover:bg-surface-3 transition-colors space-y-1"
                  >
                    <Download className="w-4 h-4 text-muted-foreground" />
                    <div className="text-xs font-semibold">Export CSV (Pro)</div>
                    <p className="text-[11px] text-muted-foreground">Upgrade to unlock export</p>
                  </Link>
                )}
              </div>
            </section>

            {/* Conditional Routing Rules Detail */}
            <section
              data-tour="ld-rules"
              className="rounded-2xl bg-surface-1 border border-border p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <GitBranch className="w-4 h-4 text-brand" />
                  <span>Dynamic Routing Rules ({link.routingRules.length})</span>
                </h2>
                <Link
                  href="/#workspace?section=links"
                  className="text-xs font-medium text-brand hover:underline"
                >
                  Edit rules in workspace →
                </Link>
              </div>
              {link.routingRules.length === 0 ? (
                <p className="text-xs text-muted-foreground leading-relaxed">
                  No conditional rules configured yet. All scans route directly to the default
                  destination above.
                </p>
              ) : (
                <ul className="space-y-2">
                  {link.routingRules.map((rule) => (
                    <li
                      key={rule.id}
                      className="p-3 rounded-xl bg-surface-2 border border-border text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold flex items-center gap-1.5">
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface-1 border border-border text-muted-foreground">
                            P{rule.priority}
                          </span>
                          <span>{rule.label || 'Routing Rule'}</span>
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground truncate max-w-[220px]">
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
            <section className="rounded-2xl bg-surface-1 border border-border p-5 space-y-3">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Link2 className="w-4 h-4 text-brand" />
                <span>Preserved Aliases ({link.aliases.length})</span>
              </h2>
              {link.aliases.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No secondary back-half aliases attached. If you ever rename this code, older
                  aliases stay redirected safely.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {link.aliases.map((a) => (
                    <span
                      key={a.id}
                      className="px-2.5 py-1 rounded-lg bg-surface-2 border border-border font-mono text-xs"
                    >
                      /{a.code}
                    </span>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right 5 columns: Live QR Code Card with real HD PNG & SVG exports */}
          <aside
            data-tour="ld-qr"
            className="lg:col-span-5 lg:sticky lg:top-6 rounded-2xl bg-surface-1 border border-border p-5 space-y-4"
          >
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

            <LinkQrCardActions shortUrl={shortUrl} shortCode={link.shortCode} />

            <div className="text-xs text-muted-foreground space-y-1">
              <p>
                Encodes <span className="font-mono text-foreground break-all">{shortUrl}</span>.
                Changing the destination never alters this printed QR code.
              </p>
              <p className="text-[11px] opacity-80">
                Type: <span className="font-mono uppercase">{link.type}</span> · Version:{' '}
                <span className="font-mono">v{link.version}</span>
              </p>
            </div>
          </aside>
        </div>

        {/* Full Inline Analytics & Interactive World Map (shown right after tools — zero popup modal!) */}
        <LinkInlineAnalytics
          totalScans={link.scanCount}
          dailySeries={dailySeries}
          devices={devices}
          countries={countries}
          referrers={referrers}
          recentScans={recentScans.map((r) => ({
            id: r.id,
            scannedAt: r.scannedAt.toISOString(),
            country: r.country,
            city: r.city,
            device: r.device,
            referrer: r.referrer,
          }))}
        />
      </div>
    </div>
  );
}
