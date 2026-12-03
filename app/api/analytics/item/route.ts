import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { APP_URL } from '@/lib/config';

export const dynamic = 'force-dynamic';

interface NormalizedScanEvent {
  scannedAt: string;
  device: string;
  country: string | null;
  city: string | null;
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
  if (d === 'desktop') return 'Desktop / Laptop';
  return 'Other / Direct';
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

    const adminEmail = (process.env.ADMIN_EMAIL || 'oseghaleleonard39@gmail.com').toLowerCase();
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
        .filter((e) => e && e.scannedAt)
        .map((e) => ({
          scannedAt: new Date(e.scannedAt).toISOString(),
          device: e.device || 'unknown',
          country: e.country || null,
          city: e.city || null,
          referrer: e.referrer || null,
        }))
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
        where: { qrLinkId: link.id },
        orderBy: { scannedAt: 'desc' },
        take: 400,
      });

      events = scanRows.map((s) => ({
        scannedAt: s.scannedAt.toISOString(),
        device: s.device || 'unknown',
        country: s.country || null,
        city: s.city || null,
        referrer: s.referrer || null,
        ruleLabel: s.ruleFiredId ? ruleMap.get(s.ruleFiredId) || 'Smart Rule' : null,
      }));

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
      rangeEvents.map((e) => (e.country ? (e.city ? `${e.city}, ${e.country}` : e.country) : 'Unknown / Direct'))
    );
    const referrerBreakdown = buildBreakdown(rangeEvents.map((e) => formatReferrerLabel(e.referrer)));

    return NextResponse.json({
      item: itemMeta,
      summary: {
        totalInRange: rangeEvents.length,
        todayScans,
        last7dScans,
        topDevice: deviceBreakdown[0]?.label || 'No data yet',
        topCountry: countryBreakdown[0]?.label || 'No data yet',
        untrackedLegacyCount: Math.max(0, itemMeta.totalScans - events.length),
      },
      dailySeries,
      deviceBreakdown,
      countryBreakdown,
      referrerBreakdown,
      recentEvents: events.slice(0, 40),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Analytics query failed' }, { status: 500 });
  }
}
