import { prisma } from '@/lib/prisma';
import { purgeOldVisitorSessions } from '@/lib/telemetry/sessionRetention';
import {
  getCachedVerifiedGeo,
  setCachedVerifiedGeo,
  verifyGeoConsensus,
  type GeoCandidate,
  type GeoConfidence,
} from '@/lib/geo/verifyGeo';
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
  confidence?: GeoConfidence;
  verifiedVotes?: number;
  totalSources?: number;
  spreadKm?: number | null;
  carrierCgnat?: boolean;
  regionCorrected?: boolean;
  alternatives?: string[];
  consensusNote?: string;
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

  // Return cached verified consensus for this IP (15-min TTL) so rapid scans never
  // rate-limit free providers or flip-flop between conflicting carrier hubs.
  const cached = getCachedVerifiedGeo(ip);
  if (cached) {
    return {
      country: cached.country || edge.country || null,
      region: cached.region || edge.region || null,
      city: cached.city || edge.city || null,
      locality: cached.locality,
      lat: cached.lat ?? edge.lat ?? null,
      lng: cached.lng ?? edge.lng ?? null,
      timezone: cached.timezone || edge.timezone || null,
      isp: cached.isp,
      source: cached.totalSources > 1 ? 'ip_triangulated' : 'edge_header',
      confidence: cached.confidence,
      verifiedVotes: cached.verifiedVotes,
      totalSources: cached.totalSources,
      spreadKm: cached.spreadKm,
      carrierCgnat: cached.carrierCgnat,
      regionCorrected: cached.regionCorrected,
      alternatives: cached.alternatives,
      consensusNote: cached.consensusNote,
    };
  }

  // Concurrent 6-source verification (5 IP providers + edge headers as an explicit voter).
  // Uses weighted consensus, Haversine spatial clustering (60 km), CGNAT detection, and
  // Nigerian town->state validation so a single stale outlier can never beat consensus.
  const edgeCandidate: GeoCandidate | null =
    edge.country || edge.region || edge.city
      ? {
          provider: 'edge',
          country: edge.country || null,
          region: edge.region || null,
          city: edge.city || null,
          locality: null,
          lat: edge.lat ?? null,
          lng: edge.lng ?? null,
          timezone: edge.timezone || null,
          isp: null,
        }
      : null;

  const fetchIpApi = async (): Promise<GeoCandidate | null> => {
    try {
      const res = await fetch(
        `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,countryCode,regionName,city,district,lat,lon,timezone,isp,org`,
        { signal: AbortSignal.timeout(2000), headers: { Accept: 'application/json' } }
      );
      if (!res.ok) return null;
      const d = await res.json();
      if (d?.status !== 'success' || (!d.city && !d.countryCode)) return null;
      return {
        provider: 'ip_api',
        country: d.countryCode || null,
        region: d.regionName || null,
        city: d.city || null,
        locality: d.district?.trim() || null,
        lat: typeof d.lat === 'number' ? d.lat : null,
        lng: typeof d.lon === 'number' ? d.lon : null,
        timezone: d.timezone || null,
        isp: d.isp || d.org || null,
      };
    } catch {
      return null;
    }
  };

  const fetchIpWho = async (): Promise<GeoCandidate | null> => {
    try {
      const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
        signal: AbortSignal.timeout(2000),
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return null;
      const d = await res.json();
      if (!d || d.success === false || (!d.city && !d.country_code)) return null;
      return {
        provider: 'ipwho',
        country: d.country_code || null,
        region: d.region || null,
        city: d.city || null,
        locality: null,
        lat: typeof d.latitude === 'number' ? d.latitude : null,
        lng: typeof d.longitude === 'number' ? d.longitude : null,
        timezone: d.timezone?.id || null,
        isp: d.connection?.isp || d.connection?.org || null,
      };
    } catch {
      return null;
    }
  };

  const hasIpInfoToken = Boolean(process.env.IPINFO_TOKEN);
  const fetchIpInfo = async (): Promise<GeoCandidate | null> => {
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
        provider: 'ipinfo',
        country: data.country || null,
        region: data.region || null,
        city: data.city || null,
        locality: null,
        lat,
        lng,
        timezone: data.timezone || null,
        isp: data.org || null,
      };
    } catch {
      return null;
    }
  };

  const fetchFreeIpApi = async (): Promise<GeoCandidate | null> => {
    try {
      const res = await fetch(`https://freeipapi.com/api/json/${encodeURIComponent(ip)}`, {
        signal: AbortSignal.timeout(2000),
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return null;
      const d = await res.json();
      if (!d || (!d.cityName && !d.countryCode)) return null;
      return {
        provider: 'freeipapi',
        country: d.countryCode || null,
        region: d.regionName || null,
        city: d.cityName || null,
        locality: null,
        lat: typeof d.latitude === 'number' ? d.latitude : null,
        lng: typeof d.longitude === 'number' ? d.longitude : null,
        timezone: d.timeZone || null,
        isp: null,
      };
    } catch {
      return null;
    }
  };

  const fetchIpApiCo = async (): Promise<GeoCandidate | null> => {
    try {
      const res = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/json/`, {
        signal: AbortSignal.timeout(2000),
        headers: { 'User-Agent': 'DynamicQR-Telemetry/1.0', Accept: 'application/json' },
      });
      if (!res.ok) return null;
      const d = await res.json();
      if (d?.error || (!d?.city && !d?.country_code)) return null;
      return {
        provider: 'ipapi_co',
        country: d.country_code || null,
        region: d.region || null,
        city: d.city || null,
        locality: null,
        lat: typeof d.latitude === 'number' ? d.latitude : null,
        lng: typeof d.longitude === 'number' ? d.longitude : null,
        timezone: d.timezone || null,
        isp: d.org || null,
      };
    } catch {
      return null;
    }
  };

  const providerResults = await Promise.all([
    fetchIpApi(),
    fetchIpWho(),
    fetchIpInfo(),
    fetchFreeIpApi(),
    fetchIpApiCo(),
  ]);

  const candidates: GeoCandidate[] = [
    ...(edgeCandidate ? [edgeCandidate] : []),
    ...providerResults.filter((c): c is GeoCandidate => Boolean(c)),
  ];

  if (candidates.length > 0) {
    const verified = verifyGeoConsensus(candidates, { hasIpInfoToken });
    if (providerResults.some(Boolean)) {
      setCachedVerifiedGeo(ip, verified);
    }

    return {
      country: verified.country || edge.country || null,
      region: verified.region || edge.region || null,
      city: verified.city || edge.city || null,
      locality: verified.locality,
      lat: verified.lat ?? edge.lat ?? null,
      lng: verified.lng ?? edge.lng ?? null,
      timezone: verified.timezone || edge.timezone || null,
      isp: verified.isp,
      source: providerResults.some(Boolean) ? 'ip_triangulated' : 'edge_header',
      confidence: verified.confidence,
      verifiedVotes: verified.verifiedVotes,
      totalSources: verified.totalSources,
      spreadKm: verified.spreadKm,
      carrierCgnat: verified.carrierCgnat,
      regionCorrected: verified.regionCorrected,
      alternatives: verified.alternatives,
      consensusNote: verified.consensusNote,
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
