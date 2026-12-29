import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { APP_URL } from '@/lib/config';
import { parseUserAgent } from '@/lib/telemetry/trackVisit';
import { isCarrierCgnatIsp, validateNigerianCityState } from '@/lib/geo/verifyGeo';

export const dynamic = 'force-dynamic';

interface NormalizedScanEvent {
  scannedAt: string;
  device: string;
  os: string | null;
  browser: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  isp: string | null;
  timezone: string | null;
  locationSource: 'gps_wifi' | 'ip_triangulated' | 'edge_header' | 'manual_pin' | null;
  geoConfidence?: 'high' | 'moderate' | 'low' | null;
  geoVerifiedVotes?: number | null;
  geoTotalSources?: number | null;
  geoSpreadKm?: number | null;
  geoCarrierCgnat?: boolean | null;
  geoRegionCorrected?: boolean | null;
  geoAlternatives?: string[] | null;
  geoConsensusNote?: string | null;
  ipHash: string | null;
  referrer: string | null;
  ruleLabel?: string | null;
}

function buildBreakdown(values: string[]) {
  const counts = new Map<string, number>();
  for (const v of values) {
    const key = v || 'Unknown';
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const total = values.length || 1;
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([label, count]) => ({
      label,
      count,
      pct: Math.round((count / total) * 100),
    }));
}

function formatDeviceLabel(raw: string): string {
  const d = (raw || '').toLowerCase();
  if (d === 'ios') return 'iOS (iPhone / iPad)';
  if (d === 'android') return 'Android';
  if (d === 'mobile') return 'Mobile / Smartphone';
  if (d === 'tablet') return 'Tablet';
  if (d === 'desktop') return 'Desktop / Laptop';
  return 'Other / Direct';
}

function formatLocationLabel(city: string | null, country: string | null): string {
  if (city && country) return `${city}, ${country}`;
  if (city) return city;
  if (country) return country;
  return 'Unknown / Direct';
}

function computePeakHourLabel(events: NormalizedScanEvent[]): string {
  if (events.length === 0) return 'No data yet';
  const hourCounts = new Map<string, number>();
  for (const ev of events) {
    const dt = new Date(ev.scannedAt);
    const tz = ev.timezone || 'UTC';
    try {
      const hourStr = new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        hour12: true,
        timeZone: tz,
      }).format(dt);
      hourCounts.set(hourStr, (hourCounts.get(hourStr) || 0) + 1);
    } catch {
      const hourNum = dt.getUTCHours();
      const label = `${hourNum % 12 || 12} ${hourNum >= 12 ? 'PM' : 'AM'}`;
      hourCounts.set(label, (hourCounts.get(label) || 0) + 1);
    }
  }
  const top = Array.from(hourCounts.entries()).sort((a, b) => b[1] - a[1])[0];
  return top ? `${top[0]} (${top[1]})` : 'No data yet';
}

function formatReferrerLabel(raw: string | null): string {
  if (!raw) return 'Direct / Camera Scan';
  try {
    const u = new URL(raw);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return raw.slice(0, 40);
  }
}

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const adminEmail = (process.env.ADMIN_EMAIL || '__NO_ADMIN_CONFIGURED__').toLowerCase();
    const isAdmin = user.email.toLowerCase() === adminEmail;

    const kind = req.nextUrl.searchParams.get('kind') || 'qrlink';
    const id = req.nextUrl.searchParams.get('id') || '';
    const daysParam = parseInt(req.nextUrl.searchParams.get('days') || '14', 10);
    const days = [7, 14, 30, 90].includes(daysParam) ? daysParam : 14;

    if (!id) {
      return NextResponse.json({ error: 'Missing item id' }, { status: 400 });
    }

    let itemMeta: {
      id: string;
      kind: string;
      subType: string;
      title: string;
      code: string;
      publicUrl: string;
      targetUrl: string;
      totalScans: number;
      createdAt: string;
      lastScannedAt: string | null;
    };
    let events: NormalizedScanEvent[] = [];

    if (kind === 'microsaas') {
      const item = await prisma.microSaasItem.findUnique({ where: { id } });
      if (!item) {
        return NextResponse.json({ error: 'Item not found' }, { status: 404 });
      }
      if (item.userId !== user.id && !isAdmin) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }

      const spec = (item.spec as any) || {};
      const prefix =
        item.type === 'shortener'
          ? 's'
          : item.type === 'vcard'
          ? 'c'
          : item.type === 'menu'
          ? 'm'
          : item.type === 'wifi'
          ? 'w'
          : 's';

      const rawEvents: any[] = Array.isArray(spec.scanEvents) ? spec.scanEvents : [];
      events = rawEvents
        .filter((e) => {
          if (!e || !e.scannedAt) return false;
          const dt = new Date(e.scannedAt);
          return !Number.isNaN(dt.getTime());
        })
        .map((e) => {
          const rawCityStr: string | null = e.city || null;
          const rawCountryStr: string | null = e.country || null;
          const rawRegionStr: string | null = e.region || null;
          let normalizedCity = rawCityStr;
          let normalizedRegion = rawRegionStr;
          let regionCorrected = typeof e.geoRegionCorrected === 'boolean' ? e.geoRegionCorrected : null;
          if ((rawCountryStr || '').toUpperCase() === 'NG' && rawCityStr) {
            const parts = rawCityStr.split(',').map((p) => p.trim()).filter(Boolean);
            const firstPart = parts[0] || '';
            const stateHint = parts[1] || rawRegionStr;
            const check = validateNigerianCityState(firstPart, stateHint, rawCountryStr);
            if (check.corrected && check.region) {
              normalizedRegion = check.region;
              normalizedCity = parts.length >= 2 ? [firstPart, check.region, ...parts.slice(2)].join(', ') : firstPart;
              regionCorrected = true;
            }
          }
          const carrierFlag =
            typeof e.geoCarrierCgnat === 'boolean' ? e.geoCarrierCgnat : isCarrierCgnatIsp(e.isp);
          return {
            scannedAt: new Date(e.scannedAt).toISOString(),
            device: e.device || 'unknown',
            os: e.os || null,
            browser: e.browser || null,
            country: rawCountryStr,
            region: normalizedRegion,
            city: normalizedCity,
            isp: e.isp || null,
            timezone: e.timezone || null,
            locationSource: e.locationSource || null,
            geoConfidence: e.geoConfidence || (carrierFlag ? 'low' : null),
            geoVerifiedVotes: typeof e.geoVerifiedVotes === 'number' ? e.geoVerifiedVotes : null,
            geoTotalSources: typeof e.geoTotalSources === 'number' ? e.geoTotalSources : null,
            geoSpreadKm: typeof e.geoSpreadKm === 'number' ? e.geoSpreadKm : null,
            geoCarrierCgnat: carrierFlag,
            geoRegionCorrected: regionCorrected,
            geoAlternatives: Array.isArray(e.geoAlternatives) ? e.geoAlternatives : null,
            geoConsensusNote:
              typeof e.geoConsensusNote === 'string'
                ? e.geoConsensusNote
                : carrierFlag
                ? 'Mobile carrier CGNAT IP — city/state reflects carrier gateway pool, not guaranteed physical street.'
                : null,
            ipHash: e.ipHash || null,
            referrer: e.referrer || null,
          };
        })
        .sort((a, b) => new Date(b.scannedAt).getTime() - new Date(a.scannedAt).getTime());

      itemMeta = {
        id: item.id,
        kind: 'microsaas',
        subType: item.type,
        title: item.title || item.slug,
        code: `/${prefix}/${item.slug}`,
        publicUrl: `${APP_URL}/${prefix}/${item.slug}`,
        targetUrl: spec.destinationUrl || `${APP_URL}/${prefix}/${item.slug}`,
        totalScans: item.scansCount || 0,
        createdAt: item.createdAt.toISOString(),
        lastScannedAt: events[0]?.scannedAt || (item.scansCount > 0 ? item.updatedAt.toISOString() : null),
      };
    } else {
      const link = await prisma.qrLink.findUnique({
        where: { id },
        include: {
          customDomain: { select: { domain: true } },
          routingRules: { select: { id: true, label: true } },
        },
      });
      if (!link) {
        return NextResponse.json({ error: 'QR link not found' }, { status: 404 });
      }
      if (link.userId !== user.id && !isAdmin) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }

      const ruleMap = new Map(link.routingRules.map((r) => [r.id, r.label || 'Routing Rule']));
      const scanRows = await prisma.scan.findMany({
        where: {
          qrLinkId: link.id,
          OR: [{ ruleFiredId: null }, { NOT: { ruleFiredId: { startsWith: 'click:' } } }],
        },
        orderBy: { scannedAt: 'desc' },
        take: 400,
      });

      events = scanRows.map((s) => {
        const parsed = parseUserAgent(s.userAgent || '');
        return {
          scannedAt: s.scannedAt.toISOString(),
          device: s.device || parsed.device || 'unknown',
          os: s.userAgent ? parsed.os : null,
          browser: s.userAgent ? parsed.browser : null,
          country: s.country || null,
          region: null,
          city: s.city || null,
          isp: null,
          timezone: null,
          locationSource: null,
          ipHash: null,
          referrer: s.referrer || null,
          ruleLabel: s.ruleFiredId ? ruleMap.get(s.ruleFiredId) || 'Smart Rule' : null,
        };
      });

      const publicHost = link.customDomain?.domain ? `https://${link.customDomain.domain}` : APP_URL;

      itemMeta = {
        id: link.id,
        kind: 'qrlink',
        subType: link.type || 'redirect',
        title: link.label || `/${link.shortCode}`,
        code: `/id/${link.shortCode}`,
        publicUrl: `${publicHost}/id/${link.shortCode}`,
        targetUrl: link.destinationUrl,
        totalScans: link.scanCount || 0,
        createdAt: link.createdAt.toISOString(),
        lastScannedAt: link.lastScannedAt?.toISOString() || events[0]?.scannedAt || null,
      };
    }

    const now = new Date();
    const startOfRange = new Date(now);
    startOfRange.setHours(0, 0, 0, 0);
    startOfRange.setDate(startOfRange.getDate() - (days - 1));

    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const startOf7d = new Date(now);
    startOf7d.setHours(0, 0, 0, 0);
    startOf7d.setDate(startOf7d.getDate() - 6);

    // Build daily buckets
    const bucketMap = new Map<string, number>();
    for (let i = 0; i < days; i++) {
      const d = new Date(startOfRange);
      d.setDate(startOfRange.getDate() + i);
      bucketMap.set(d.toISOString().slice(0, 10), 0);
    }

    let todayScans = 0;
    let last7dScans = 0;
    const rangeEvents: NormalizedScanEvent[] = [];

    for (const ev of events) {
      const dt = new Date(ev.scannedAt);
      const dayKey = dt.toISOString().slice(0, 10);
      if (bucketMap.has(dayKey)) {
        bucketMap.set(dayKey, (bucketMap.get(dayKey) || 0) + 1);
      }
      if (dt >= startOfRange) rangeEvents.push(ev);
      if (dt >= startOfToday) todayScans++;
      if (dt >= startOf7d) last7dScans++;
    }

    const dailySeries = Array.from(bucketMap.entries()).map(([date, count]) => {
      const d = new Date(`${date}T00:00:00Z`);
      return {
        date,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
        count,
      };
    });

    const deviceBreakdown = buildBreakdown(rangeEvents.map((e) => formatDeviceLabel(e.device)));
    const countryBreakdown = buildBreakdown(
      rangeEvents.map((e) => formatLocationLabel(e.city, e.country))
    );
    const referrerBreakdown = buildBreakdown(rangeEvents.map((e) => formatReferrerLabel(e.referrer)));
    const osBreakdown = buildBreakdown(
      rangeEvents.map((e) =>
        e.os && e.browser ? `${e.os} · ${e.browser}` : e.os || formatDeviceLabel(e.device)
      )
    );
    const ispBreakdown = buildBreakdown(
      rangeEvents.filter((e) => Boolean(e.isp)).map((e) => e.isp as string)
    );
    const timezoneBreakdown = buildBreakdown(
      rangeEvents.filter((e) => Boolean(e.timezone)).map((e) => e.timezone as string)
    );

    const uniqueKeys = new Set(
      rangeEvents.map(
        (e) => e.ipHash || `${e.device}|${e.os || ''}|${e.browser || ''}|${e.country || ''}|${e.city || ''}`
      )
    );
    const uniqueVisitors = rangeEvents.length > 0 ? uniqueKeys.size : 0;
    const repeatRatePct =
      rangeEvents.length > 0
        ? Math.max(0, Math.round(((rangeEvents.length - uniqueVisitors) / rangeEvents.length) * 100))
        : 0;
    const peakHour = computePeakHourLabel(rangeEvents);
    const topLocationSource =
      rangeEvents.find((e) => e.locationSource === 'gps_wifi')?.locationSource ||
      rangeEvents.find((e) => e.locationSource === 'manual_pin')?.locationSource ||
      rangeEvents.find((e) => e.locationSource)?.locationSource ||
      null;
    const topEventWithMeta = rangeEvents.find((e) => e.geoConfidence || e.geoCarrierCgnat) || null;
    const topGeoConfidence = topEventWithMeta?.geoConfidence || null;
    const topGeoConsensusNote = topEventWithMeta?.geoConsensusNote || null;
    const topCarrierCgnat = rangeEvents.some((e) => Boolean(e.geoCarrierCgnat));

    return NextResponse.json({
      item: itemMeta,
      summary: {
        totalInRange: rangeEvents.length,
        uniqueVisitors,
        repeatRatePct,
        todayScans,
        last7dScans,
        peakHour,
        topDevice: deviceBreakdown[0]?.label || 'No data yet',
        topOsBrowser: osBreakdown[0]?.label || 'No data yet',
        topCountry: countryBreakdown[0]?.label || 'No data yet',
        topLocationSource,
        topGeoConfidence,
        topGeoConsensusNote,
        topCarrierCgnat,
        topIsp: ispBreakdown[0]?.label || null,
        topTimezone: timezoneBreakdown[0]?.label || null,
        untrackedLegacyCount: Math.max(0, itemMeta.totalScans - events.length),
      },
      dailySeries,
      deviceBreakdown,
      osBreakdown,
      countryBreakdown,
      referrerBreakdown,
      ispBreakdown,
      timezoneBreakdown,
      recentEvents: events.slice(0, 40),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Analytics query failed' }, { status: 500 });
  }
}
