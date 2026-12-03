import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { shouldIgnoreHit, type MicroSaasScanEvent } from '@/lib/analytics/microSaasScan';
import { resolveScanContext } from '@/lib/analytics/resolveScanContext';
import { formatPrecisionCity, reverseGeocodeCoords } from '@/lib/telemetry/trackVisit';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    if (shouldIgnoreHit(req.headers, false)) {
      return NextResponse.json({ ok: true, dropped: 'bot_or_prefetch' });
    }

    const body = await req.json().catch(() => ({}));
    const itemId = typeof body.itemId === 'string' ? body.itemId.trim() : '';
    if (!itemId) {
      return NextResponse.json({ error: 'Missing itemId' }, { status: 400 });
    }

    const item = await prisma.microSaasItem.findUnique({
      where: { id: itemId },
      select: { id: true, spec: true, active: true },
    });
    if (!item || !item.active) {
      return NextResponse.json({ error: 'Item not found' }, { status: 404 });
    }

    const clientLat = typeof body.clientLat === 'number' ? body.clientLat : null;
    const clientLng = typeof body.clientLng === 'number' ? body.clientLng : null;
    const clientTimezone = typeof body.timezone === 'string' ? body.timezone.trim().slice(0, 64) : null;

    const ctx = await resolveScanContext(req.headers);

    let locality = ctx.locality;
    let rawCity = ctx.rawCity;
    let region = ctx.region;
    let country = ctx.country;
    let city = ctx.city;
    let lat = ctx.lat;
    let lng = ctx.lng;
    let locationSource = ctx.locationSource;
    let gpsFix: { locality: string | null; city: string | null; region: string | null; country: string | null } | null = null;

    if (clientLat !== null && clientLng !== null) {
      gpsFix = await reverseGeocodeCoords(clientLat, clientLng);
      locality = gpsFix.locality ?? locality;
      rawCity = gpsFix.city ?? rawCity;
      region = gpsFix.region ?? region;
      country = gpsFix.country ?? country;
      city = formatPrecisionCity(rawCity, locality, region);
      lat = clientLat;
      lng = clientLng;
      locationSource = 'gps_wifi';
    }

    const currentSpec = item.spec && typeof item.spec === 'object' ? { ...(item.spec as any) } : {};
    const existingEvents: MicroSaasScanEvent[] = Array.isArray(currentSpec.scanEvents)
      ? [...currentSpec.scanEvents]
      : [];

    const nowMs = Date.now();
    const latest = existingEvents[0];
    const latestAgeMs = latest?.scannedAt ? nowMs - new Date(latest.scannedAt).getTime() : Infinity;
    const isSameVisitorRecent =
      latest &&
      latestAgeMs >= 0 &&
      latestAgeMs < 90_000 &&
      (!ctx.ipHash || !latest.ipHash || latest.ipHash === ctx.ipHash);

    let mode: 'upgraded' | 'recorded' = 'recorded';

    if (isSameVisitorRecent) {
      mode = 'upgraded';
      existingEvents[0] = {
        ...latest,
        os: ctx.os || latest.os,
        browser: ctx.browser || latest.browser,
        country: country ?? latest.country,
        region: region ?? latest.region,
        city: city ?? latest.city,
        rawCity: rawCity ?? latest.rawCity,
        locality: locality ?? latest.locality,
        isp: ctx.isp ?? latest.isp,
        timezone: clientTimezone || ctx.timezone || latest.timezone,
        lat: lat ?? latest.lat,
        lng: lng ?? latest.lng,
        locationSource: clientLat !== null ? 'gps_wifi' : latest.locationSource || locationSource,
        ipHash: ctx.ipHash ?? latest.ipHash,
      };
      currentSpec.scanEvents = existingEvents.slice(0, 250);

      await prisma.microSaasItem.update({
        where: { id: item.id },
        data: { spec: currentSpec },
      });
    } else {
      const event: MicroSaasScanEvent = {
        scannedAt: new Date(nowMs).toISOString(),
        device: ctx.device,
        os: ctx.os,
        browser: ctx.browser,
        country,
        region,
        city,
        rawCity,
        locality,
        isp: ctx.isp,
        timezone: clientTimezone || ctx.timezone,
        lat,
        lng,
        locationSource,
        ipHash: ctx.ipHash,
        referrer: ctx.referrer?.slice(0, 300) || null,
      };
      currentSpec.scanEvents = [event, ...existingEvents].slice(0, 250);

      await prisma.microSaasItem.update({
        where: { id: item.id },
        data: {
          scansCount: { increment: 1 },
          spec: currentSpec,
        },
      });
    }

    const res = NextResponse.json({ ok: true, mode, city, locationSource });
    if (gpsFix && clientLat !== null && clientLng !== null && (gpsFix.city || gpsFix.locality || gpsFix.region)) {
      res.cookies.set(
        'dqr_pgeo',
        JSON.stringify({
          locality: gpsFix.locality ?? null,
          city: gpsFix.city ?? null,
          region: gpsFix.region ?? null,
          country: gpsFix.country ?? null,
          lat: clientLat,
          lng: clientLng,
          source: 'gps_wifi',
          ts: Date.now(),
        }),
        {
          httpOnly: false,
          sameSite: 'lax',
          path: '/',
          maxAge: 60 * 60 * 24,
          secure: process.env.NODE_ENV === 'production',
        }
      );
    }
    return res;
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || 'Hit beacon error' }, { status: 500 });
  }
}
