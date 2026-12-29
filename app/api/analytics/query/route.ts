import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, getSessionUserId } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ENTITLEMENTS, normalizeActorTier } from '@/lib/entitlements';
import { ensureActiveWorkspace } from '@/lib/rbac/workspace';
import { runAnalyticsQuery } from '@/lib/analytics/query';
import { safeDecodeGeoLabel } from '@/lib/geo/countryCoords';
import { sanitizeDisplayLocation } from '@/lib/geo/verifyGeo';

export const dynamic = 'force-dynamic';

function normalizeReferrerHost(raw: string | null | undefined): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return 'Camera / Direct';
  try {
    return new URL(trimmed).hostname.replace(/^www\./, '');
  } catch {
    return trimmed.slice(0, 42);
  }
}

/**
 * POST /api/analytics/query
 * Returns pre-aggregated DailyScanRollup merged with newer raw Scan rows, plus deep
 * per-workspace telemetry: world-map locations + cities, referrers, 24h/weekday patterns,
 * rule hits, top QR links, recent live scan stream, Micro-SaaS breakdown, ecosystem doings,
 * and recent AuditLog timeline.
 */
export async function POST(req: NextRequest) {
  try {
    const sessionUserId = await getSessionUserId();
    if (!sessionUserId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Temporarily unable to load your workspace session. Please retry.' },
        { status: 503 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      rangeDays?: number;
      linkId?: string;
    };

    const tier = normalizeActorTier(user.tier);
    const maxDays = ENTITLEMENTS[tier]?.analytics_range_days ?? 30;
    const entCsvRows = ENTITLEMENTS[tier]?.analytics_csv_export_rows;
    const csvMaxRows = entCsvRows === undefined ? 100 : entCsvRows;
    const requestedDays = Math.max(1, Math.min(3650, Math.floor(Number(body.rangeDays) || 30)));
    const clampedDays =
      maxDays === null ? requestedDays : Math.max(1, Math.min(requestedDays, maxDays));
    const since = new Date(Date.now() - clampedDays * 86_400_000);
    const sinceDateKey = since.toISOString().slice(0, 10);
    const linkId = typeof body.linkId === 'string' && body.linkId.trim() ? body.linkId.trim() : undefined;

    const workspaceId =
      user.activeWorkspaceId ||
      (await ensureActiveWorkspace(user.id).catch(() => null))?.workspaceId ||
      null;

    // Fetch workspace assets & activity counts in parallel
    const [
      links,
      msItems,
      pagesStats,
      mailListsCount,
      mailSubsCount,
      mailCampaigns,
      domainsTotal,
      domainsVerified,
      leadsTotal,
      apiKeysActive,
      webhooksActive,
      auditLogs,
    ] = await Promise.all([
      prisma.qrLink.findMany({
        where: { userId: user.id, environment: 'live', ...(linkId ? { id: linkId } : {}) },
        select: {
          id: true,
          shortCode: true,
          label: true,
          published: true,
          isArchived: true,
          scanCount: true,
          lastScannedAt: true,
          _count: { select: { routingRules: true, aliases: true } },
        },
        orderBy: { scanCount: 'desc' },
      }),
      linkId
        ? Promise.resolve([])
        : prisma.microSaasItem
            .findMany({
              where: { userId: user.id, isArchived: false },
              select: { type: true, scansCount: true },
            })
            .catch(() => []),
      workspaceId
        ? prisma.page
            .findMany({
              where: { workspaceId },
              select: { publicationState: true },
            })
            .catch(() => [])
        : Promise.resolve([]),
      prisma.customerMailList.count({ where: { userId: user.id } }).catch(() => 0),
      prisma.customerMailContact
        .count({ where: { userId: user.id, status: 'active' } })
        .catch(() => 0),
      prisma.customerMailCampaign
        .findMany({
          where: { userId: user.id, status: 'sent' },
          select: { sentCount: true },
        })
        .catch(() => []),
      prisma.customDomain.count({ where: { userId: user.id } }).catch(() => 0),
      prisma.customDomain
        .count({ where: { userId: user.id, status: 'verified' } })
        .catch(() => 0),
      workspaceId
        ? prisma.lead.count({ where: { workspaceId } }).catch(() => 0)
        : Promise.resolve(0),
      workspaceId
        ? prisma.apiKey
            .count({ where: { workspaceId, revokedAt: null } })
            .catch(() => 0)
        : Promise.resolve(0),
      workspaceId
        ? prisma.webhookEndpoint
            .count({ where: { workspaceId, enabled: true } })
            .catch(() => 0)
        : Promise.resolve(0),
      workspaceId
        ? prisma.auditLog
            .findMany({
              where: { workspaceId },
              select: {
                id: true,
                action: true,
                resourceType: true,
                actorType: true,
                actorLabel: true,
                createdAt: true,
              },
              orderBy: { createdAt: 'desc' },
              take: 20,
            })
            .catch(() => [])
        : Promise.resolve([]),
    ]);

    const linkMap = new Map(links.map((l) => [l.id, l]));
    const linkIds = links.map((l) => l.id);
    const lifetimeLinkScans = links.reduce((sum, l) => sum + (l.scanCount || 0), 0);
    const microSaasScans = msItems.reduce((sum, m) => sum + (m.scansCount || 0), 0);
    const totalLifetimeEngagements = lifetimeLinkScans + microSaasScans;

    const latestFromLinks = links
      .map((l) => l.lastScannedAt?.getTime() || 0)
      .reduce((max, t) => (t > max ? t : max), 0);

    // Micro-SaaS breakdown by type
    const msAgg = new Map<string, { count: number; scans: number }>();
    for (const item of msItems) {
      const t = (item.type || 'other').toLowerCase();
      const prev = msAgg.get(t) || { count: 0, scans: 0 };
      prev.count += 1;
      prev.scans += item.scansCount || 0;
      msAgg.set(t, prev);
    }
    const microSaasBreakdown = Array.from(msAgg.entries())
      .map(([type, stats]) => ({ type, ...stats }))
      .sort((a, b) => b.scans - a.scans || b.count - a.count);

    // Top QR links
    const topLinks = links.slice(0, 10).map((l) => ({
      id: l.id,
      shortCode: l.shortCode,
      label: l.label || `/${l.shortCode}`,
      scanCount: l.scanCount || 0,
      published: l.published,
      isArchived: l.isArchived,
      rulesCount: l._count.routingRules,
      aliasesCount: l._count.aliases,
      lastScannedAt: l.lastScannedAt ? l.lastScannedAt.toISOString() : null,
    }));

    const pagesLive = pagesStats.filter((p) =>
      ['live_free', 'live_extension', 'live_paid'].includes(String(p.publicationState))
    ).length;
    const workspaceDoings = {
      linksTotal: links.length,
      linksLive: links.filter((l) => l.published && !l.isArchived).length,
      linksPaused: links.filter((l) => !l.published && !l.isArchived).length,
      routingRules: links.reduce((s, l) => s + l._count.routingRules, 0),
      aliases: links.reduce((s, l) => s + l._count.aliases, 0),
      pagesTotal: pagesStats.length,
      pagesLive,
      pagesDraft: Math.max(0, pagesStats.length - pagesLive),
      mailLists: mailListsCount,
      mailSubscribers: mailSubsCount,
      campaignsSent: mailCampaigns.length,
      emailsSent: mailCampaigns.reduce((s, c) => s + (c.sentCount || 0), 0),
      domainsTotal,
      domainsVerified,
      leadsTotal,
      apiKeysActive,
      webhooksActive,
    };

    const activityFeed = auditLogs.map((a) => ({
      id: a.id,
      action: a.action,
      resourceType: a.resourceType,
      actorType: a.actorType,
      actorLabel: a.actorLabel,
      createdAt: a.createdAt.toISOString(),
    }));

    // Fetch raw scans in the selected window for granular telemetry (map cities, referrers, hours, live stream)
    const rawWindowScans =
      linkIds.length > 0
        ? await prisma.scan
            .findMany({
              where: {
                qrLinkId: { in: linkIds },
                scannedAt: { gte: since },
                OR: [{ ruleFiredId: null }, { NOT: { ruleFiredId: { startsWith: 'click:' } } }],
              },
              select: {
                id: true,
                qrLinkId: true,
                scannedAt: true,
                country: true,
                city: true,
                device: true,
                referrer: true,
                ruleFiredId: true,
              },
              orderBy: { scannedAt: 'desc' },
              take: 5000,
            })
            .catch(() => [])
        : [];

    const cityAgg = new Map<string, { city: string; country: string; count: number }>();
    const countryCities = new Map<string, { count: number; cities: Set<string> }>();
    const referrerAgg = new Map<string, number>();
    const byHour = Array.from({ length: 24 }, () => 0);
    const byWeekday = Array.from({ length: 7 }, () => 0);
    const ruleHits = { direct: 0, routed: 0 };

    for (const s of rawWindowScans) {
      const hour = s.scannedAt.getUTCHours();
      const dow = s.scannedAt.getUTCDay();
      byHour[hour] += 1;
      byWeekday[dow] += 1;

      if (s.ruleFiredId) ruleHits.routed += 1;
      else ruleHits.direct += 1;

      const refHost = normalizeReferrerHost(s.referrer);
      referrerAgg.set(refHost, (referrerAgg.get(refHost) || 0) + 1);

      const sanitized = sanitizeDisplayLocation(s.city, null, s.country);
      const cty = sanitized.country && sanitized.country !== 'UNKNOWN' ? sanitized.country : '';
      const city = sanitized.city || '';
      if (cty) {
        const entry = countryCities.get(cty) || { count: 0, cities: new Set<string>() };
        entry.count += 1;
        if (city) entry.cities.add(city);
        countryCities.set(cty, entry);
      }
      if (city) {
        const ck = `${city}|${cty || '—'}`;
        const prev = cityAgg.get(ck) || { city, country: cty || '—', count: 0 };
        prev.count += 1;
        cityAgg.set(ck, prev);
      }
    }

    const topCities = Array.from(cityAgg.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
    const topReferrers = Array.from(referrerAgg.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const recentScans = rawWindowScans.slice(0, 30).map((s) => {
      const lnk = linkMap.get(s.qrLinkId);
      const sanitized = sanitizeDisplayLocation(s.city, null, s.country);
      return {
        id: s.id,
        scannedAt: s.scannedAt.toISOString(),
        country: sanitized.country,
        city: sanitized.city,
        device: s.device,
        referrer: normalizeReferrerHost(s.referrer),
        linkId: s.qrLinkId,
        linkLabel: lnk?.label || (lnk ? `/${lnk.shortCode}` : 'QR Link'),
        shortCode: lnk?.shortCode || '',
        ruleFired: Boolean(s.ruleFiredId),
      };
    });

    const buildLocations = (byCountry: Array<{ country: string; scans: number }>) => {
      const merged = new Map<string, { country: string; count: number; cities: Set<string> }>();
      for (const row of byCountry) {
        const code = row.country.trim().toUpperCase();
        if (!code || code === 'UNKNOWN') continue;
        const rawCities = countryCities.get(code)?.cities;
        merged.set(code, {
          country: code,
          count: row.scans,
          cities: new Set(rawCities ? Array.from(rawCities) : []),
        });
      }
      countryCities.forEach((info, code) => {
        if (!merged.has(code)) {
          merged.set(code, { country: code, count: info.count, cities: new Set(info.cities) });
        }
      });
      return Array.from(merged.values())
        .map((m) => ({ country: m.country, count: m.count, cities: Array.from(m.cities).slice(0, 4) }))
        .sort((a, b) => b.count - a.count);
    };

    const extraPayload = {
      topCities,
      topReferrers,
      byHour,
      byWeekday,
      ruleHits,
      topLinks,
      recentScans,
      microSaasBreakdown,
      workspaceDoings,
      activityFeed,
    };

    // 1. Try pre-aggregated DailyScanRollup first
    const rollups = workspaceId
      ? await prisma.dailyScanRollup
          .findMany({
            where: {
              workspaceId,
              lagosDate: { gte: sinceDateKey },
              ...(linkId ? { sourceId: linkId } : {}),
            },
            orderBy: { lagosDate: 'asc' },
            take: 2000,
          })
          .catch(() => [])
      : [];

    if (rollups.length > 0) {
      const dayMap = new Map<string, number>();
      const deviceMap: Record<string, number> = {};
      const countryMap = new Map<string, number>();
      let totalScans = 0;
      let latestRollupDate = '';

      for (const r of rollups) {
        if (r.lagosDate > latestRollupDate) latestRollupDate = r.lagosDate;
        totalScans += r.totalScans;
        dayMap.set(r.lagosDate, (dayMap.get(r.lagosDate) || 0) + r.totalScans);

        const byDev = (r.byDevice || {}) as Record<string, number>;
        for (const [k, v] of Object.entries(byDev)) {
          const key = k.trim().toLowerCase() || 'unknown';
          deviceMap[key] = (deviceMap[key] || 0) + Number(v || 0);
        }

        const byCty = (r.byCountry || {}) as Record<string, number>;
        for (const [k, v] of Object.entries(byCty)) {
          const code = k.trim().toUpperCase();
          if (!code || code === 'UNKNOWN') continue;
          countryMap.set(code, (countryMap.get(code) || 0) + Number(v || 0));
        }
      }

      if (linkIds.length > 0 && latestRollupDate) {
        const afterRollupMs = new Date(`${latestRollupDate}T23:59:59.999Z`).getTime();
        if (afterRollupMs < Date.now()) {
          for (const s of rawWindowScans) {
            if (s.scannedAt.getTime() <= afterRollupMs) continue;
            const dayKey = s.scannedAt.toISOString().slice(0, 10);
            totalScans += 1;
            dayMap.set(dayKey, (dayMap.get(dayKey) || 0) + 1);
            const dev = (s.device || 'unknown').trim().toLowerCase() || 'unknown';
            deviceMap[dev] = (deviceMap[dev] || 0) + 1;
            const code = (s.country || '').trim().toUpperCase();
            if (code && code !== 'UNKNOWN') {
              countryMap.set(code, (countryMap.get(code) || 0) + 1);
            }
          }
        }
      }

      if (totalScans > 0) {
        const dailySeries = Array.from(dayMap.entries())
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([date, scans]) => ({ date, scans }));

        const byCountry = Array.from(countryMap.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([country, scans]) => ({ country, scans }));

        return NextResponse.json({
          source: 'daily_rollup',
          isLowSample: totalScans < 5,
          requestedDays,
          clamped: clampedDays < requestedDays,
          rangeDays: clampedDays,
          maxAllowedDays: maxDays,
          csvMaxRows,
          totalScans,
          lifetimeLinkScans,
          microSaasScans,
          totalLifetimeEngagements,
          latestScanAt: latestFromLinks > 0 ? new Date(latestFromLinks).toISOString() : null,
          dailySeries,
          byDevice: deviceMap,
          byCountry,
          locations: buildLocations(byCountry),
          ...extraPayload,
        });
      }
    }

    // 2. Fallback to raw Scan rows if rollups are missing or empty for this range
    const result = runAnalyticsQuery({
      rangeDays: clampedDays,
      linkId,
      events: rawWindowScans.map((s) => ({
        linkId: s.qrLinkId,
        scannedAt: s.scannedAt.toISOString(),
        country: s.country,
        device: s.device,
        referrer: s.referrer,
      })),
    });

    return NextResponse.json({
      source: 'raw_scan',
      isLowSample: result.totalScans > 0 && result.totalScans < 5,
      requestedDays,
      clamped: clampedDays < requestedDays,
      rangeDays: clampedDays,
      maxAllowedDays: maxDays,
      csvMaxRows,
      lifetimeLinkScans,
      microSaasScans,
      totalLifetimeEngagements,
      latestScanAt: latestFromLinks > 0 ? new Date(latestFromLinks).toISOString() : null,
      ...result,
      locations: buildLocations(result.byCountry),
      ...extraPayload,
    });
  } catch (err: unknown) {
    console.error('[analytics/query]', err);
    return NextResponse.json({ error: 'Unable to query analytics right now. Please retry.' }, { status: 500 });
  }
}
