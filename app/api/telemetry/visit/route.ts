import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  recordSiteVisit,
  resolveGeo,
  upsertVisitorSession,
  reverseGeocodeCoords,
  updateSessionPrecisionGeo,
  isBot,
  formatPrecisionCity,
  hashIp,
  GeoData,
  EdgeGeoHeaders,
} from '@/lib/telemetry/trackVisit';

function attachPrecisionGeoCookie(
  res: NextResponse,
  data: {
    locality?: string | null;
    city?: string | null;
    region?: string | null;
    country?: string | null;
    lat?: number | null;
    lng?: number | null;
    source?: 'gps_wifi' | 'manual_pin';
  }
) {
  if (!data.city && !data.locality && !data.region) return;
  res.cookies.set(
    'dqr_pgeo',
    JSON.stringify({
      locality: data.locality ?? null,
      city: data.city ?? null,
      region: data.region ?? null,
      country: data.country ?? null,
      lat: data.lat ?? null,
      lng: data.lng ?? null,
      source: data.source ?? 'gps_wifi',
      ts: Date.now(),
    }),
    {
      httpOnly: false,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24,
      secure:
        process.env.VERCEL === '1' ||
        (process.env.NODE_ENV === 'production' && !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(process.env.NEXT_PUBLIC_APP_URL?.replace(/^https?:\/\//i, '') || '')),
    }
  );
}

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const userAgent = req.headers.get('user-agent') || '';

    // Completely drop automated bots, headless crawlers, and preview test runners
    if (isBot(userAgent)) {
      return NextResponse.json({ ok: true, dropped: 'bot' });
    }

    const body = await req.json().catch(() => ({}));
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId : null;

    // Prefer x-forwarded-for first, then x-real-ip
    const ip =
      req.headers.get('cf-connecting-ip')?.trim() ||
      req.headers.get('x-real-ip')?.trim() ||
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      null;
    const ipHash = ip ? hashIp(ip) : null;

    // Check for precision geo update from client-side GPS/Wi-Fi triangulation or manual pin
    const clientLat = typeof body.clientLat === 'number' ? body.clientLat : null;
    const clientLng = typeof body.clientLng === 'number' ? body.clientLng : null;

    if (body.type === 'geo_update' && clientLat !== null && clientLng !== null) {
      const accurate = await reverseGeocodeCoords(clientLat, clientLng);
      const richCity = formatPrecisionCity(accurate.city, accurate.locality, null);
      if (sessionId) {
        updateSessionPrecisionGeo(sessionId, clientLat, clientLng).catch(() => {});
      }
      if (ipHash && (richCity || accurate.region)) {
        const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000);
        prisma.visitorSession
          .updateMany({
            where: { ipHash, updatedAt: { gte: sixHoursAgo } },
            data: {
              lat: clientLat,
              lng: clientLng,
              city: richCity,
              region: accurate.region,
              country: accurate.country,
            },
          })
          .catch(() => {});
      }
      const res = NextResponse.json({
        ok: true,
        triangulated: true,
        source: 'gps_wifi',
        geo: {
          ...accurate,
          formattedCity: formatPrecisionCity(accurate.city, accurate.locality, accurate.region),
          lat: clientLat,
          lng: clientLng,
        },
      });
      attachPrecisionGeoCookie(res, { ...accurate, lat: clientLat, lng: clientLng, source: 'gps_wifi' });
      return res;
    }

    if (body.type === 'manual_pin') {
      const manualLocality = typeof body.locality === 'string' ? body.locality.trim().slice(0, 80) : null;
      const manualCity = typeof body.city === 'string' ? body.city.trim().slice(0, 80) : null;
      const manualRegion = typeof body.region === 'string' ? body.region.trim().slice(0, 80) : null;
      const edgeCountry =
        req.headers.get('x-vercel-ip-country') ||
        req.headers.get('cf-ipcountry') ||
        null;
      const manualCountry =
        (typeof body.country === 'string' && body.country.trim().toUpperCase().slice(0, 4)) ||
        edgeCountry;

      if (!manualLocality && !manualCity && !manualRegion) {
        return NextResponse.json({ error: 'Location label required' }, { status: 400 });
      }

      const formatted = formatPrecisionCity(manualCity, manualLocality, manualRegion);
      const res = NextResponse.json({
        ok: true,
        source: 'manual_pin',
        geo: {
          locality: manualLocality,
          city: manualCity,
          region: manualRegion,
          country: manualCountry,
          formattedCity: formatted,
        },
      });
      attachPrecisionGeoCookie(res, {
        locality: manualLocality,
        city: manualCity,
        region: manualRegion,
        country: manualCountry,
        source: 'manual_pin',
      });
      return res;
    }

    const path = typeof body.path === 'string' ? body.path : '/';
    const referrer = typeof body.referrer === 'string' ? body.referrer : req.headers.get('referer');

    // Decode edge network headers from Vercel and Cloudflare
    const rawCity = req.headers.get('x-vercel-ip-city') || req.headers.get('cf-ipcity') || null;
    let edgeCity: string | null = null;
    if (rawCity) {
      try {
        edgeCity = decodeURIComponent(rawCity);
      } catch {
        edgeCity = rawCity;
      }
    }

    const edgeHeaders: EdgeGeoHeaders = {
      country: req.headers.get('x-vercel-ip-country') || req.headers.get('cf-ipcountry') || null,
      region: req.headers.get('x-vercel-ip-country-region') || req.headers.get('cf-region') || null,
      city: edgeCity,
      lat: parseFloat(req.headers.get('x-vercel-ip-latitude') || req.headers.get('cf-latitude') || '') || null,
      lng: parseFloat(req.headers.get('x-vercel-ip-longitude') || req.headers.get('cf-longitude') || '') || null,
      timezone: req.headers.get('x-vercel-ip-timezone') || req.headers.get('cf-timezone') || null,
    };

    // Multi-source IP geolocation
    let geo: GeoData = await resolveGeo(ip, edgeHeaders);

    // If client supplied precision GPS/Wi-Fi coordinates, reverse geocode to defeat mobile carrier central routing
    let gpsAccurate: { locality: string | null; city: string | null; region: string | null; country: string | null } | null = null;
    if (clientLat !== null && clientLng !== null) {
      gpsAccurate = await reverseGeocodeCoords(clientLat, clientLng);
      geo = {
        ...geo,
        lat: clientLat,
        lng: clientLng,
        locality: gpsAccurate.locality ?? geo.locality ?? null,
        city: formatPrecisionCity(gpsAccurate.city, gpsAccurate.locality, null) || geo.city,
        region: gpsAccurate.region || geo.region,
        country: gpsAccurate.country || geo.country,
        source: 'gps_wifi',
      };
    }

    const utmSource = typeof body.utmSource === 'string' ? body.utmSource : null;
    const utmMedium = typeof body.utmMedium === 'string' ? body.utmMedium : null;
    const utmCampaign = typeof body.utmCampaign === 'string' ? body.utmCampaign : null;
    const screenWidth = typeof body.screenWidth === 'number' ? body.screenWidth : null;
    const screenHeight = typeof body.screenHeight === 'number' ? body.screenHeight : null;
    const language = typeof body.language === 'string' ? body.language : null;
    const clientTimezone = typeof body.timezone === 'string' ? body.timezone : null;

    const payload = {
      path,
      referrer,
      userAgent,
      country: geo.country,
      region: geo.region,
      city: geo.city,
      lat: geo.lat,
      lng: geo.lng,
      timezone: clientTimezone || geo.timezone,
      isp: geo.isp,
      ip,
      utmSource,
      utmMedium,
      utmCampaign,
      sessionId,
      screenWidth,
      screenHeight,
      language,
      locationSource: geo.source,
    };

    // Fire-and-forget both — never block the visitor's page response
    if (sessionId) {
      upsertVisitorSession(sessionId, payload, geo).catch(() => {});
    }
    recordSiteVisit(payload).catch(() => {});

    const res = NextResponse.json({ ok: true, geo });
    if (gpsAccurate && clientLat !== null && clientLng !== null) {
      attachPrecisionGeoCookie(res, { ...gpsAccurate, lat: clientLat, lng: clientLng });
    }
    return res;
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
