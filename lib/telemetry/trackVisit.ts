import { prisma } from '@/lib/prisma';
import { purgeOldVisitorSessions } from '@/lib/telemetry/sessionRetention';
import crypto from 'crypto';

export interface VisitPayload {
  path: string;
  referrer?: string | null;
  userAgent?: string | null;
  country?: string | null;
  region?: string | null;
  city?: string | null;
  lat?: number | null;
  lng?: number | null;
  timezone?: string | null;
  isp?: string | null;
  ip?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  sessionId?: string | null;
  screenWidth?: number | null;
  screenHeight?: number | null;
  language?: string | null;
  locationSource?: 'gps_wifi' | 'ip_triangulated' | 'edge_header' | 'manual_pin' | null;
}

export interface GeoData {
  country: string | null;
  region: string | null;
  city: string | null;
  locality?: string | null;
  lat: number | null;
  lng: number | null;
  timezone: string | null;
  isp: string | null;
  source?: 'gps_wifi' | 'ip_triangulated' | 'edge_header' | 'manual_pin';
}

export interface EdgeGeoHeaders {
  country?: string | null;
  region?: string | null;
  city?: string | null;
  lat?: number | null;
  lng?: number | null;
  timezone?: string | null;
}

/**
 * Robust bot and automated crawler detector to prevent crawlers,
 * headless preview runners, and datacenter scrapers from cluttering analytics.
 */
export function isBot(ua?: string | null): boolean {
  if (!ua) return false;
  return /bot|crawler|spider|bingbot|googlebot|slurp|duckduckbot|baiduspider|yandexbot|facebookexternalhit|headlesschrome|headless|phantomjs|puppeteer|playwright|selenium|prerender|vercel|lighthouse|postmanruntime|ahrefs|semrush|curl|wget|python|node-fetch/i.test(
    ua
  );
}

/**
 * Reverse geocodes exact coordinates (from client GPS or Wi-Fi triangulation)
 * using BigDataCloud reverse geocode client API (fast, free, no key required).
 * Accurately extracts Nigerian LGAs/districts (e.g. Egor), cities (Benin City),
 * and states (Edo) rather than misattributing to ISP hubs (e.g. Warri / Lagos).
 */
export async function reverseGeocodeCoords(
  lat: number,
  lng: number
): Promise<{ locality: string | null; city: string | null; region: string | null; country: string | null }> {
  try {
    const [bdcRes, nomRes] = await Promise.allSettled([
      fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`,
        { signal: AbortSignal.timeout(2500), headers: { Accept: 'application/json' } }
      ),
      fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=16`,
        { signal: AbortSignal.timeout(2500), headers: { 'User-Agent': 'DynamicQR-Telemetry/1.0', Accept: 'application/json' } }
      ),
    ]);

    let rawLocality = '';
    let rawCity = '';
    let region: string | null = null;
    let country: string | null = null;

    if (bdcRes.status === 'fulfilled' && bdcRes.value.ok) {
      const data = await bdcRes.value.json();
      rawLocality = typeof data.locality === 'string' ? data.locality.trim() : '';
      rawCity = typeof data.city === 'string' ? data.city.trim() : '';
      region = typeof data.principalSubdivision === 'string' ? data.principalSubdivision.trim() || null : null;
      country = (typeof data.countryCode === 'string' && data.countryCode.trim()) || data.countryName || null;
    }

    if (nomRes.status === 'fulfilled' && nomRes.value.ok) {
      const nd = await nomRes.value.json();
      const addr = nd?.address || {};
      const nomSub = (addr.suburb || addr.neighbourhood || addr.town || addr.village || '').trim();
      const nomDistrict = (addr.city_district || addr.county || '').trim();
      const nomCity = (addr.city || addr.town || addr.county || '').trim();
      const nomState = typeof addr.state === 'string' ? addr.state.replace(/\s+State$/i, '').trim() : '';
      const nomCountry = typeof addr.country_code === 'string' ? addr.country_code.toUpperCase() : null;

      if (!rawLocality) rawLocality = nomDistrict || nomSub;
      if (!rawCity || rawCity.toLowerCase() === rawLocality.toLowerCase()) {
        if (nomCity && nomCity.toLowerCase() !== rawLocality.toLowerCase()) {
          rawCity = nomCity;
        }
      }
      if (!region && nomState) region = nomState;
      if (!country && nomCountry) country = nomCountry;
    }

    // Benin City metropolitan LGAs in Edo State often report the LGA as `city`
    if (
      region &&
      region.toLowerCase().includes('edo') &&
      /^(egor|oredo|ikpoba[\s-]*okha)$/i.test(rawLocality || rawCity)
    ) {
      rawLocality = rawLocality || rawCity;
      rawCity = 'Benin City';
    }

    const locality = rawLocality && rawLocality.toLowerCase() !== rawCity.toLowerCase() ? rawLocality : null;
    const city = rawCity || rawLocality || null;
    return { locality, city, region, country };
  } catch {
    return { locality: null, city: null, region: null, country: null };
  }
}

export function formatPrecisionCity(city?: string | null, locality?: string | null, region?: string | null): string | null {
  const parts: string[] = [];
  const pushUnique = (val?: string | null) => {
    const clean = val?.trim();
    if (!clean) return;
    if (!parts.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      parts.push(clean);
    }
  };
  pushUnique(locality);
  pushUnique(city);
  pushUnique(region);
  return parts.length > 0 ? parts.join(', ') : null;
}

/**
 * Multi-layer precision IP geolocation.
 * 1. Queries ipwho.is (detailed city/region/ISP)
 * 2. Fallbacks to ipinfo.io
 * 3. Fallbacks to freeipapi.com
 * 4. Fallbacks to ipapi.co
 * 5. Fallbacks to Vercel/Cloudflare edge network headers
 */
export async function resolveGeo(
  ip: string | null,
  edgeInput?: EdgeGeoHeaders | string | null,
  vercelCityLegacy?: string | null
): Promise<GeoData> {
  const edge: EdgeGeoHeaders =
    typeof edgeInput === 'object' && edgeInput !== null
      ? edgeInput
      : {
          country: typeof edgeInput === 'string' ? edgeInput : null,
          city: vercelCityLegacy || null,
        };

  const fallback: GeoData = {
    country: edge.country || null,
    region: edge.region || null,
    city: edge.city || null,
    locality: null,
    lat: edge.lat ?? null,
    lng: edge.lng ?? null,
    timezone: edge.timezone || null,
    isp: null,
    source: 'edge_header',
  };

  if (!ip || ip === '127.0.0.1' || ip === '::1' || ip.startsWith('192.168.') || ip.startsWith('10.')) {
    return fallback;
  }

  // 1. Concurrent multi-provider IP triangulation (5 providers in parallel)
  // Avoids letting a single database's BGP telco hub (e.g. Lagos) overwrite regional PoP precision
  const fetchIpApi = async (): Promise<GeoData | null> => {
    try {
      const res = await fetch(
        `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,countryCode,regionName,city,district,lat,lon,timezone,isp,org`,
        { signal: AbortSignal.timeout(2000), headers: { Accept: 'application/json' } }
      );
      if (!res.ok) return null;
      const d = await res.json();
      if (d?.status !== 'success' || (!d.city && !d.countryCode)) return null;
      return {
        country: d.countryCode || edge.country || null,
        region: d.regionName || edge.region || null,
        city: d.city || edge.city || null,
        locality: d.district?.trim() || null,
        lat: typeof d.lat === 'number' ? d.lat : edge.lat ?? null,
        lng: typeof d.lon === 'number' ? d.lon : edge.lng ?? null,
        timezone: d.timezone || edge.timezone || null,
        isp: d.isp || d.org || null,
        source: 'ip_triangulated',
      };
    } catch {
      return null;
    }
  };

  const fetchIpWho = async (): Promise<GeoData | null> => {
    try {
      const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
        signal: AbortSignal.timeout(2000),
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return null;
      const d = await res.json();
      if (!d || d.success === false || (!d.city && !d.country_code)) return null;
      return {
        country: d.country_code || edge.country || null,
        region: d.region || edge.region || null,
        city: d.city || edge.city || null,
        locality: null,
        lat: typeof d.latitude === 'number' ? d.latitude : edge.lat ?? null,
        lng: typeof d.longitude === 'number' ? d.longitude : edge.lng ?? null,
        timezone: d.timezone?.id || edge.timezone || null,
        isp: d.connection?.isp || d.connection?.org || null,
        source: 'ip_triangulated',
      };
    } catch {
      return null;
    }
  };

  const fetchIpInfo = async (): Promise<GeoData | null> => {
    try {
      const token = process.env.IPINFO_TOKEN;
      const url = token
        ? `https://ipinfo.io/${encodeURIComponent(ip)}?token=${token}`
        : `https://ipinfo.io/${encodeURIComponent(ip)}/json`;
      const res = await fetch(url, {
        signal: AbortSignal.timeout(2000),
        headers: { Accept: 'application/json' },
        next: { revalidate: 3600 },
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (!data.country && !data.city) return null;
      let lat: number | null = null;
      let lng: number | null = null;
      if (data.loc && typeof data.loc === 'string') {
        const parts = data.loc.split(',');
        lat = parseFloat(parts[0]) || null;
        lng = parseFloat(parts[1]) || null;
      }
      return {
        country: data.country || edge.country || null,
        region: data.region || edge.region || null,
        city: data.city || edge.city || null,
        locality: null,
        lat: lat ?? edge.lat ?? null,
        lng: lng ?? edge.lng ?? null,
        timezone: data.timezone || edge.timezone || null,
        isp: data.org || null,
        source: 'ip_triangulated',
      };
    } catch {
      return null;
    }
  };

  const fetchFreeIpApi = async (): Promise<GeoData | null> => {
    try {
      const res = await fetch(`https://freeipapi.com/api/json/${encodeURIComponent(ip)}`, {
        signal: AbortSignal.timeout(2000),
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return null;
      const d = await res.json();
      if (!d || (!d.cityName && !d.countryCode)) return null;
      return {
        country: d.countryCode || edge.country || null,
        region: d.regionName || edge.region || null,
        city: d.cityName || edge.city || null,
        locality: null,
        lat: typeof d.latitude === 'number' ? d.latitude : edge.lat ?? null,
        lng: typeof d.longitude === 'number' ? d.longitude : edge.lng ?? null,
        timezone: d.timeZone || edge.timezone || null,
        isp: null,
        source: 'ip_triangulated',
      };
    } catch {
      return null;
    }
  };

  const fetchIpApiCo = async (): Promise<GeoData | null> => {
    try {
      const res = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/json/`, {
        signal: AbortSignal.timeout(2000),
        headers: { 'User-Agent': 'DynamicQR-Telemetry/1.0', Accept: 'application/json' },
      });
      if (!res.ok) return null;
      const d = await res.json();
      if (d?.error || (!d?.city && !d?.country_code)) return null;
      return {
        country: d.country_code || edge.country || null,
        region: d.region || edge.region || null,
        city: d.city || edge.city || null,
        locality: null,
        lat: typeof d.latitude === 'number' ? d.latitude : edge.lat ?? null,
        lng: typeof d.longitude === 'number' ? d.longitude : edge.lng ?? null,
        timezone: d.timezone || edge.timezone || null,
        isp: d.org || null,
        source: 'ip_triangulated',
      };
    } catch {
      return null;
    }
  };

  const candidates = (
    await Promise.all([
      fetchIpApi(),
      fetchIpWho(),
      fetchIpInfo(),
      fetchFreeIpApi(),
      fetchIpApiCo(),
    ])
  ).filter((c): c is GeoData => Boolean(c && (c.city || c.region || c.country)));

  if (candidates.length > 0) {
    const isHubCity = (city?: string | null) =>
      Boolean(city && /^(lagos|ikeja|abuja)$/i.test(city.trim()));

    const nonHubCityCounts = new Map<string, number>();
    for (const c of candidates) {
      if (c.city && !isHubCity(c.city)) {
        const key = c.city.trim().toLowerCase();
        nonHubCityCounts.set(key, (nonHubCityCounts.get(key) || 0) + 1);
      }
    }

    const scoreCandidate = (g: GeoData) => {
      let score = 0;
      if (g.locality) score += 5;
      if (g.city && !isHubCity(g.city)) {
        score += 4;
        const agreeCount = nonHubCityCounts.get(g.city.trim().toLowerCase()) || 1;
        if (agreeCount >= 2) score += agreeCount * 2;
      }
      if (g.region && !isHubCity(g.region)) score += 2;
      if (g.isp) score += 1;
      return score;
    };

    const best = [...candidates].sort((a, b) => scoreCandidate(b) - scoreCandidate(a))[0];
    // Preserve non-hub Vercel/Cloudflare edge city if every IP database collapsed to a telco BGP hub
    const preferEdgeCity =
      isHubCity(best.city) && edge.city && !isHubCity(edge.city);

    return {
      country: best.country || edge.country || null,
      region: preferEdgeCity
        ? edge.region || best.region
        : best.region || candidates.find((c) => c.region && !isHubCity(c.region))?.region || edge.region || null,
      city: preferEdgeCity ? edge.city || best.city : best.city || edge.city || null,
      locality: best.locality ?? candidates.find((c) => c.locality)?.locality ?? null,
      lat: preferEdgeCity ? edge.lat ?? best.lat : best.lat ?? edge.lat ?? null,
      lng: preferEdgeCity ? edge.lng ?? best.lng : best.lng ?? edge.lng ?? null,
      timezone: best.timezone || candidates.find((c) => c.timezone)?.timezone || edge.timezone || null,
      isp: best.isp || candidates.find((c) => c.isp)?.isp || null,
      source: 'ip_triangulated',
    };
  }

  return fallback;
}

export function parseUserAgent(ua: string) {
  const uaLower = ua.toLowerCase();

  let device = 'desktop';
  if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua)) {
    device = 'tablet';
  } else if (
    /Mobile|iP(hone|od)|Android|BlackBerry|IEMobile|Kindle|Silk-Accelerated|(hpw|web)OS|Opera M(obi|ini)/i.test(ua)
  ) {
    if (/iphone|ipod/i.test(ua)) {
      device = 'ios';
    } else if (/android/i.test(ua)) {
      device = 'android';
    } else {
      device = 'mobile';
    }
  }

  let browser = 'other';
  if (/edg/i.test(uaLower)) {
    browser = 'edge';
  } else if (/chrome|crios/i.test(uaLower) && !/opr|opera/i.test(uaLower)) {
    browser = 'chrome';
  } else if (/safari/i.test(uaLower) && !/chrome|crios/i.test(uaLower)) {
    browser = 'safari';
  } else if (/firefox|fxios/i.test(uaLower)) {
    browser = 'firefox';
  } else if (/opr|opera/i.test(uaLower)) {
    browser = 'opera';
  }

  let os = 'other';
  if (/iphone|ipad|ipod/i.test(uaLower)) {
    os = 'ios';
  } else if (/mac os x|macintosh/i.test(uaLower)) {
    os = 'macos';
  } else if (/windows/i.test(uaLower)) {
    os = 'windows';
  } else if (/android/i.test(uaLower)) {
    os = 'android';
  } else if (/linux/i.test(uaLower)) {
    os = 'linux';
  }

  return { device, browser, os };
}

export function hashIp(ip: string, date: Date | string = new Date()): string {
  const dateStr =
    typeof date === 'string'
      ? date.includes('T')
        ? date.split('T')[0]
        : date
      : date.toISOString().slice(0, 10);
  const secret = process.env.AUTH_SECRET || 'qr-salt';
  return crypto
    .createHash('sha256')
    .update(`${ip}-${dateStr}-${secret}`)
    .digest('hex')
    .slice(0, 16);
}

export async function recordSiteVisit(payload: VisitPayload): Promise<void> {
  try {
    const ua = payload.userAgent || '';

    // Ignore known bots, crawlers, and automated datacenter test runners
    const isDatacenterCrawler = Boolean(
      payload.isp &&
      /amazon|aws|google cloud|microsoft azure|digitalocean|hetzner|ovh|linode|oracle cloud|alibaba cloud/i.test(payload.isp) &&
      payload.screenWidth === 800 &&
      payload.screenHeight === 600
    );

    if (isBot(ua) || isDatacenterCrawler) {
      return;
    }

    const { device, browser, os } = parseUserAgent(ua);
    const ipHash = payload.ip ? hashIp(payload.ip) : null;
    const cleanPath = (payload.path || '/').split('?')[0].slice(0, 200);

    await prisma.siteVisit.create({
      data: {
        sessionId: payload.sessionId || null,
        path: cleanPath,
        referrer: payload.referrer ? payload.referrer.slice(0, 300) : null,
        userAgent: ua ? ua.slice(0, 300) : null,
        device,
        browser,
        os,
        country: payload.country ? payload.country.slice(0, 10) : null,
        region: payload.region ? payload.region.slice(0, 100) : null,
        city: payload.city ? payload.city.slice(0, 100) : null,
        lat: payload.lat ?? null,
        lng: payload.lng ?? null,
        timezone: payload.timezone ? payload.timezone.slice(0, 60) : null,
        isp: payload.isp ? payload.isp.slice(0, 100) : null,
        ipHash,
        utmSource: payload.utmSource ? payload.utmSource.slice(0, 50) : null,
        utmMedium: payload.utmMedium ? payload.utmMedium.slice(0, 50) : null,
        utmCampaign: payload.utmCampaign ? payload.utmCampaign.slice(0, 50) : null,
        screenWidth: payload.screenWidth ?? null,
        screenHeight: payload.screenHeight ?? null,
        language: payload.language ? payload.language.slice(0, 20) : null,
      },
    });
  } catch (err) {
    console.warn('[Telemetry] recordSiteVisit failed:', err);
  }
}

/**
 * Upsert a VisitorSession row for session-level aggregation.
 * Strictly ignores bots and automated crawlers to keep admin recordings pure.
 */
export async function upsertVisitorSession(
  sessionId: string,
  payload: VisitPayload,
  geo: GeoData
): Promise<string | null> {
  try {
    const ua = payload.userAgent || '';
    const isDatacenterCrawler = Boolean(
      (geo.isp || payload.isp) &&
      /amazon|aws|google cloud|microsoft azure|digitalocean|hetzner|ovh|linode|oracle cloud|alibaba cloud/i.test((geo.isp || payload.isp) || '') &&
      payload.screenWidth === 800 &&
      payload.screenHeight === 600
    );

    if (isBot(ua) || isDatacenterCrawler) {
      return null;
    }

    const { device, browser, os } = parseUserAgent(ua);
    const ipHash = payload.ip ? hashIp(payload.ip) : null;

    const existing = await prisma.visitorSession.findUnique({ where: { id: sessionId } });

    if (existing) {
      // If higher precision geo arrived (e.g. from client GPS), update session geo
      const shouldUpdateGeo =
        (!existing.lat && geo.lat) ||
        (geo.source === 'gps_wifi' && existing.city !== geo.city);

      await prisma.visitorSession.update({
        where: { id: sessionId },
        data: {
          pageCount: { increment: 1 },
          updatedAt: new Date(),
          ...(shouldUpdateGeo && {
            country: geo.country || existing.country,
            region: geo.region || existing.region,
            city: geo.city || existing.city,
            lat: geo.lat ?? existing.lat,
            lng: geo.lng ?? existing.lng,
          }),
        },
      });
      return sessionId;
    }

    await prisma.visitorSession.upsert({
      where: { id: sessionId },
      update: {
        pageCount: { increment: 1 },
        updatedAt: new Date(),
      },
      create: {
        id: sessionId,
        ipHash,
        country: geo.country,
        region: geo.region,
        city: geo.city,
        lat: geo.lat,
        lng: geo.lng,
        timezone: geo.timezone,
        isp: geo.isp,
        device,
        browser,
        os,
        userAgent: ua.slice(0, 300),
        screenWidth: payload.screenWidth ?? null,
        screenHeight: payload.screenHeight ?? null,
        language: payload.language ?? null,
        referrer: payload.referrer ? payload.referrer.slice(0, 300) : null,
        utmSource: payload.utmSource ?? null,
        utmMedium: payload.utmMedium ?? null,
        utmCampaign: payload.utmCampaign ?? null,
        entryPath: (payload.path || '/').split('?')[0].slice(0, 200),
      },
    });
    purgeOldVisitorSessions().catch(() => {});
  } catch (err) {
    console.warn('[Telemetry] upsertVisitorSession failed:', err);
  }
  return sessionId;
}

/**
 * Direct precision geolocation triangulation update when coordinates arrive from client GPS/Wi-Fi
 */
export async function updateSessionPrecisionGeo(
  sessionId: string,
  lat: number,
  lng: number
): Promise<void> {
  try {
    const location = await reverseGeocodeCoords(lat, lng);
    if (!location.city && !location.region && !location.country && !location.locality) return;
    const richCity = formatPrecisionCity(location.city, location.locality, null);

    await prisma.visitorSession.update({
      where: { id: sessionId },
      data: {
        lat,
        lng,
        city: richCity,
        region: location.region,
        country: location.country,
        updatedAt: new Date(),
      },
    });

    // Also update recent visits for this session
    await prisma.siteVisit.updateMany({
      where: { sessionId },
      data: {
        lat,
        lng,
        city: richCity,
        region: location.region,
        country: location.country,
      },
    });
  } catch (err) {
    console.warn('[Telemetry] updateSessionPrecisionGeo failed:', err);
  }
}
