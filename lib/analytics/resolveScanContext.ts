import { prisma } from '@/lib/prisma';
import {
  formatPrecisionCity,
  hashIp,
  isBot,
  parseUserAgent,
  resolveGeo,
  type EdgeGeoHeaders,
} from '@/lib/telemetry/trackVisit';
import { safeDecodeGeoLabel } from '@/lib/geo/countryCoords';
import {
  isValidGeoCoord,
  normalizeCityLabel,
  normalizeRegionLabel,
  sanitizeDisplayLocation,
  type GeoConfidence,
} from '@/lib/geo/verifyGeo';

export type LocationSource = 'gps_wifi' | 'ip_triangulated' | 'edge_header' | 'manual_pin';

export interface ResolvedScanContext {
  userAgent: string;
  isBot: boolean;
  referrer: string | null;
  acceptLanguage: string | null;
  ip: string | null;
  ipHash: string | null;
  device: string; // 'MOBILE' | 'TABLET' | 'DESKTOP'
  deviceLabel: string; // 'Mobile' | 'Tablet' | 'Desktop'
  os: string;
  browser: string;
  country: string | null;
  region: string | null;
  city: string | null; // Formatted precision label e.g. "Egor, Benin City, Edo"
  rawCity: string | null; // Raw city e.g. "Benin City"
  locality: string | null; // District / LGA e.g. "Egor"
  lat: number | null;
  lng: number | null;
  timezone: string | null;
  isp: string | null;
  locationSource: LocationSource;
  geoConfidence?: GeoConfidence;
  geoVerifiedVotes?: number;
  geoTotalSources?: number;
  geoSpreadKm?: number | null;
  geoCarrierCgnat?: boolean;
  geoRegionCorrected?: boolean;
  geoAlternatives?: string[];
  geoConsensusNote?: string;
}

interface PrecisionGeoCookie {
  locality?: string | null;
  city?: string | null;
  region?: string | null;
  country?: string | null;
  lat?: number | null;
  lng?: number | null;
  source?: LocationSource;
  ts?: number;
}

function decodeHeader(value: string | null): string | null {
  const decoded = safeDecodeGeoLabel(value);
  return decoded || null;
}

function parsePrecisionGeoCookie(cookieHeader: string | null): PrecisionGeoCookie | null {
  if (!cookieHeader) return null;
  const match = cookieHeader.match(/(?:^|;\s*)dqr_pgeo=([^;]+)/);
  if (!match?.[1]) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(match[1])) as PrecisionGeoCookie;
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.ts === 'number') {
      const now = Date.now();
      if (parsed.ts > now + 60_000 || now - parsed.ts > 24 * 60 * 60 * 1000) {
        return null;
      }
    }
    const cleanStr = (v: unknown, max = 80) =>
      typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null;
    const country = cleanStr(parsed.country, 4)?.toUpperCase() || null;
    const locality = normalizeCityLabel(cleanStr(parsed.locality));
    const city = normalizeCityLabel(cleanStr(parsed.city));
    const region = normalizeRegionLabel(cleanStr(parsed.region), country);
    if (!city && !locality && !region) return null;
    const hasCoords = isValidGeoCoord(parsed.lat, parsed.lng);
    return {
      locality,
      city,
      region,
      country,
      lat: hasCoords ? parsed.lat : null,
      lng: hasCoords ? parsed.lng : null,
      source: parsed.source === 'manual_pin' ? 'manual_pin' : 'gps_wifi',
      ts: parsed.ts,
    };
  } catch {
    return null;
  }
}

export interface HeaderReader {
  get: (key: string) => string | null;
}

export function extractClientIp(headerList: HeaderReader): string | null {
  const forwarded = headerList.get('x-forwarded-for');
  const firstForwarded = forwarded ? forwarded.split(',')[0]?.trim() : null;
  return (
    headerList.get('cf-connecting-ip')?.trim() ||
    headerList.get('x-real-ip')?.trim() ||
    firstForwarded ||
    null
  );
}

export function extractEdgeGeoHeaders(headerList: HeaderReader): EdgeGeoHeaders {
  const latRaw = headerList.get('x-vercel-ip-latitude') || headerList.get('cf-iplatitude');
  const lngRaw = headerList.get('x-vercel-ip-longitude') || headerList.get('cf-iplongitude');
  const lat = latRaw ? parseFloat(latRaw) : NaN;
  const lng = lngRaw ? parseFloat(lngRaw) : NaN;

  return {
    country:
      decodeHeader(headerList.get('x-vercel-ip-country')) ||
      decodeHeader(headerList.get('cf-ipcountry')) ||
      null,
    region:
      decodeHeader(headerList.get('x-vercel-ip-country-region')) ||
      decodeHeader(headerList.get('cf-region')) ||
      decodeHeader(headerList.get('cf-region-code')) ||
      null,
    city:
      decodeHeader(headerList.get('x-vercel-ip-city')) ||
      decodeHeader(headerList.get('cf-ipcity')) ||
      null,
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
    timezone:
      decodeHeader(headerList.get('x-vercel-ip-timezone')) ||
      decodeHeader(headerList.get('cf-timezone')) ||
      null,
  };
}

/**
 * Resolves full device, OS, browser, ISP, and multi-layer location context for
 * QR scans and Micro-SaaS link clicks. Defeats ISP gateway misattribution (e.g.
 * Warri/Lagos BGP hubs for users in Egor, Benin City, Edo) by prioritizing:
 *   1) First-party GPS/Wi-Fi calibrated `dqr_pgeo` cookie (<24h)
 *   2) Recent GPS/Wi-Fi calibrated `VisitorSession` matching same-day `ipHash` (<6h)
 *   3) Multi-source IP triangulation (ipinfo.io -> ipwho.is -> freeipapi.com -> ipapi.co)
 *   4) Decoded edge proxy headers (Vercel / Cloudflare)
 */
export async function resolveScanContext(headerList: HeaderReader): Promise<ResolvedScanContext> {
  const userAgent = headerList.get('user-agent') || '';
  const referrer = headerList.get('referer') || null;
  const acceptLanguage = headerList.get('accept-language') || null;
  const ip = extractClientIp(headerList);
  const ipHash = ip ? hashIp(ip) : null;
  const edge = extractEdgeGeoHeaders(headerList);
  const parsedUa = parseUserAgent(userAgent);
  const device = parsedUa.device.toUpperCase(); // 'MOBILE' | 'TABLET' | 'DESKTOP'

  // Layer 1: Direct browser calibrated cookie (manual pin)
  const cookieGeo = parsePrecisionGeoCookie(headerList.get('cookie'));

  // Layer 2: Multi-source IP consensus (never overwrite fresh IP data with stale shared-CGNAT VisitorSession rows)
  const ipGeo = await resolveGeo(ip, edge);

  let country: string | null = ipGeo.country ?? edge.country ?? null;
  let region: string | null = ipGeo.region ?? edge.region ?? null;
  let rawCity: string | null = ipGeo.city ?? edge.city ?? null;
  let locality: string | null = ipGeo.locality ?? null;
  let lat: number | null = ipGeo.lat ?? edge.lat ?? null;
  let lng: number | null = ipGeo.lng ?? edge.lng ?? null;
  const timezone: string | null = ipGeo.timezone ?? edge.timezone ?? null;
  const isp: string | null = ipGeo.isp ?? null;
  let locationSource: LocationSource = ipGeo.source ?? 'edge_header';
  let geoConfidence: GeoConfidence | undefined = ipGeo.confidence;
  let geoVerifiedVotes: number | undefined = ipGeo.verifiedVotes;
  let geoTotalSources: number | undefined = ipGeo.totalSources;
  let geoSpreadKm: number | null = ipGeo.spreadKm ?? null;
  let geoCarrierCgnat: boolean | undefined = ipGeo.carrierCgnat;
  let geoRegionCorrected: boolean | undefined = ipGeo.regionCorrected;
  let geoAlternatives: string[] | undefined = ipGeo.alternatives;
  let geoConsensusNote: string | undefined = ipGeo.consensusNote;

  if (cookieGeo) {
    locality = cookieGeo.locality ?? null;
    rawCity = cookieGeo.city ?? rawCity;
    region = cookieGeo.region ?? region;
    country = cookieGeo.country ?? country;
    lat = typeof cookieGeo.lat === 'number' ? cookieGeo.lat : lat;
    lng = typeof cookieGeo.lng === 'number' ? cookieGeo.lng : lng;
    locationSource = cookieGeo.source === 'manual_pin' ? 'manual_pin' : 'gps_wifi';
    geoConfidence = 'high';
    geoVerifiedVotes = undefined;
    geoTotalSources = undefined;
    geoSpreadKm = null;
    geoCarrierCgnat = false;
    geoRegionCorrected = false;
    geoAlternatives = undefined;
    geoConsensusNote =
      locationSource === 'manual_pin'
        ? 'Verified by explicit browser area pin.'
        : 'Verified by calibrated session area.';
  }

  const sanitized = sanitizeDisplayLocation(
    formatPrecisionCity(rawCity, locality, region),
    region,
    country
  );
  const city = sanitized.city;
  region = sanitized.region;
  country = sanitized.country;

  return {
    userAgent,
    isBot: isBot(userAgent),
    referrer,
    acceptLanguage,
    ip,
    ipHash,
    device,
    deviceLabel: parsedUa.device,
    os: parsedUa.os,
    browser: parsedUa.browser,
    country,
    region,
    city,
    rawCity,
    locality,
    lat,
    lng,
    timezone,
    isp,
    locationSource,
    geoConfidence,
    geoVerifiedVotes,
    geoTotalSources,
    geoSpreadKm,
    geoCarrierCgnat,
    geoRegionCorrected,
    geoAlternatives,
    geoConsensusNote,
  };
}
