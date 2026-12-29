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

    const exists = await prisma.microSaasItem.findUnique({
      where: { id: itemId },
      select: { id: true, active: true },
    });
    if (!exists || !exists.active) {
      return NextResponse.json({ error: 'Item not found' }, { status: 404 });
    }

    const clientLat = typeof body.clientLat === 'number' ? body.clientLat : null;
    const clientLng = typeof body.clientLng === 'number' ? body.clientLng : null;
    const clientTimezone = typeof body.timezone === 'string' ? body.timezone.trim().slice(0, 64) : null;
    const upgradeOnly = body.upgradeOnly === true;

    // Resolve slow geolocation lookups BEFORE reading spec so concurrent settings saves are never overwritten
    const [ctx, gpsFix] = await Promise.all([
      resolveScanContext(req.headers),
      clientLat !== null && clientLng !== null
        ? reverseGeocodeCoords(clientLat, clientLng)
        : Promise.resolve(null),
    ]);

    let locality = ctx.locality;
    let rawCity = ctx.rawCity;
    let region = ctx.region;
    let country = ctx.country;
    let city = ctx.city;
    let lat = ctx.lat;
    let lng = ctx.lng;
    let locationSource = ctx.locationSource;

    if (gpsFix && clientLat !== null && clientLng !== null) {
      locality = gpsFix.locality ?? locality;
      rawCity = gpsFix.city ?? rawCity;
      region = gpsFix.region ?? region;
      country = gpsFix.country ?? country;
      city = formatPrecisionCity(rawCity, locality, region);
      lat = clientLat;
      lng = clientLng;
      locationSource = 'gps_wifi';
    }

    // Re-read fresh spec right before atomic jsonb_set of `{scanEvents}`
    const freshItem = await prisma.microSaasItem.findUnique({
      where: { id: itemId },
      select: { id: true, spec: true },
    });
    if (!freshItem) {
      return NextResponse.json({ error: 'Item not found' }, { status: 404 });
    }

    const freshSpec = freshItem.spec && typeof freshItem.spec === 'object' ? (freshItem.spec as any) : {};
    const existingEvents: MicroSaasScanEvent[] = Array.isArray(freshSpec.scanEvents)
      ? [...freshSpec.scanEvents]
      : [];

    const nowMs = Date.now();
    const latest = existingEvents[0];
    const latestAgeMs = latest?.scannedAt ? nowMs - new Date(latest.scannedAt).getTime() : Infinity;
    // If SSR already handled this load (upgradeOnly === true), only enrich the exact visitor's event within 5m.
    // Otherwise (e.g. client transition / committed prerender), only dedupe genuine rapid double-fires within 5s.
    const maxUpgradeWindowMs = upgradeOnly ? 5 * 60_000 : 5_000;
    const isExactSameVisitor = Boolean(
      latest &&
        (ctx.ipHash && latest.ipHash
          ? latest.ipHash === ctx.ipHash
          : (latest.os || '') === (ctx.os || '') &&
            (latest.browser || '') === (ctx.browser || '') &&
            (latest.device || '') === (ctx.device || ''))
    );
    const isSameVisitorRecent =
      Boolean(latest) &&
      latestAgeMs >= 0 &&
      latestAgeMs < maxUpgradeWindowMs &&
      isExactSameVisitor;

    let mode: 'upgraded' | 'recorded' | 'skipped' = 'recorded';
    let nextEvents: MicroSaasScanEvent[];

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
      nextEvents = existingEvents.slice(0, 250);

      await prisma.$executeRaw`
        UPDATE "MicroSaasItem"
        SET "spec" = jsonb_set(COALESCE("spec"::jsonb, '{}'::jsonb), '{scanEvents}', ${JSON.stringify(nextEvents)}::jsonb, true),
            "updatedAt" = NOW()
        WHERE "id" = ${freshItem.id}
      `;
    } else if (upgradeOnly) {
      mode = 'skipped';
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
        geoConfidence: ctx.geoConfidence ?? null,
        geoVerifiedVotes: ctx.geoVerifiedVotes ?? null,
        geoTotalSources: ctx.geoTotalSources ?? null,
        geoSpreadKm: ctx.geoSpreadKm ?? null,
        geoCarrierCgnat: ctx.geoCarrierCgnat ?? null,
        geoRegionCorrected: ctx.geoRegionCorrected ?? null,
        geoAlternatives: ctx.geoAlternatives ?? null,
        geoConsensusNote: ctx.geoConsensusNote ?? null,
        ipHash: ctx.ipHash,
        referrer: ctx.referrer?.slice(0, 300) || null,
      };
      nextEvents = [event, ...existingEvents].slice(0, 250);

      await prisma.$executeRaw`
        UPDATE "MicroSaasItem"
        SET "scansCount" = "scansCount" + 1,
            "spec" = jsonb_set(COALESCE("spec"::jsonb, '{}'::jsonb), '{scanEvents}', ${JSON.stringify(nextEvents)}::jsonb, true),
            "updatedAt" = NOW()
        WHERE "id" = ${freshItem.id}
      `;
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
          secure:
            process.env.VERCEL === '1' ||
            (process.env.NODE_ENV === 'production' &&
              !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(
                process.env.NEXT_PUBLIC_APP_URL?.replace(/^https?:\/\//i, '') || ''
              )),
        }
      );
    }
    return res;
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || 'Hit beacon error' }, { status: 500 });
  }
}
