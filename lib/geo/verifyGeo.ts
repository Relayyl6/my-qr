// lib/geo/verifyGeo.ts — Multi-layer IP geolocation verification, spatial clustering, and sanity validation
import { safeDecodeGeoLabel } from '@/lib/geo/countryCoords';

export type GeoProviderId =
  | 'ipinfo'
  | 'edge'
  | 'ipwho'
  | 'ipapi_co'
  | 'freeipapi'
  | 'ip_api';

export type GeoConfidence = 'high' | 'moderate' | 'low';

export interface GeoCandidate {
  provider: GeoProviderId;
  country: string | null;
  region: string | null;
  city: string | null;
  locality: string | null;
  lat: number | null;
  lng: number | null;
  timezone: string | null;
  isp: string | null;
}

export interface VerifiedGeoResult {
  country: string | null;
  region: string | null;
  city: string | null;
  locality: string | null;
  lat: number | null;
  lng: number | null;
  timezone: string | null;
  isp: string | null;
  confidence: GeoConfidence;
  verifiedVotes: number;
  totalSources: number;
  spreadKm: number | null;
  clusterSpreadKm: number | null;
  carrierCgnat: boolean;
  regionCorrected: boolean;
  providers: GeoProviderId[];
  alternatives: string[];
  consensusNote: string;
}

const PROVIDER_WEIGHTS: Record<GeoProviderId, number> = {
  ipinfo: 1.35,
  edge: 1.25,
  ipwho: 1.15,
  ipapi_co: 1.05,
  freeipapi: 1.0,
  ip_api: 0.9,
};

/**
 * ISO 3166-2:NG subdivision codes returned by edge headers (x-vercel-ip-country-region / cf-region-code).
 * Expanding these before consensus voting prevents "LA" vs "Lagos" or "FC" vs "FCT" from splitting votes.
 */
const NG_ISO_REGION_TO_STATE: Record<string, string> = {
  AB: 'Abia',
  AD: 'Adamawa',
  AK: 'Akwa Ibom',
  AN: 'Anambra',
  BA: 'Bauchi',
  BE: 'Benue',
  BO: 'Borno',
  BY: 'Bayelsa',
  CR: 'Cross River',
  DE: 'Delta',
  EB: 'Ebonyi',
  ED: 'Edo',
  EK: 'Ekiti',
  EN: 'Enugu',
  FC: 'FCT',
  GO: 'Gombe',
  IM: 'Imo',
  JI: 'Jigawa',
  KD: 'Kaduna',
  KE: 'Kebbi',
  KN: 'Kano',
  KO: 'Kogi',
  KT: 'Katsina',
  KW: 'Kwara',
  LA: 'Lagos',
  NA: 'Nasarawa',
  NI: 'Niger',
  OG: 'Ogun',
  ON: 'Ondo',
  OS: 'Osun',
  OY: 'Oyo',
  PL: 'Plateau',
  RI: 'Rivers',
  SO: 'Sokoto',
  TA: 'Taraba',
  YO: 'Yobe',
  ZA: 'Zamfara',
};

/**
 * Known Nigerian city / town / LGA -> canonical state map.
 * Catches stale or cross-border GeoIP errors such as "Oke Mesi, Osun State"
 * (Oke-Mesi is in Ekiti State) or metropolitan LGAs reported without their parent state.
 */
const NG_CITY_TO_STATE: Record<string, string> = {
  // Ekiti State
  'oke mesi': 'Ekiti',
  'oke-mesi': 'Ekiti',
  'okemesi': 'Ekiti',
  'ado ekiti': 'Ekiti',
  'ado-ekiti': 'Ekiti',
  'ikere': 'Ekiti',
  'ikole': 'Ekiti',
  'ijero': 'Ekiti',
  'aramoko': 'Ekiti',
  'efon alaaye': 'Ekiti',
  'efon-alaaye': 'Ekiti',
  // Edo State
  'benin city': 'Edo',
  'benin': 'Edo',
  'egor': 'Edo',
  'oredo': 'Edo',
  'ikpoba okha': 'Edo',
  'ikpoba-okha': 'Edo',
  'ugbowo': 'Edo',
  'ekpoma': 'Edo',
  'auchi': 'Edo',
  'uromi': 'Edo',
  // Delta State
  'warri': 'Delta',
  'effurun': 'Delta',
  'asaba': 'Delta',
  'sapele': 'Delta',
  'ughelli': 'Delta',
  'agbor': 'Delta',
  'abraka': 'Delta',
  // Lagos State
  'lagos': 'Lagos',
  'ikeja': 'Lagos',
  'lekki': 'Lagos',
  'victoria island': 'Lagos',
  'ikoyi': 'Lagos',
  'yaba': 'Lagos',
  'surulere': 'Lagos',
  'ikorodu': 'Lagos',
  'agege': 'Lagos',
  'badagry': 'Lagos',
  'epe': 'Lagos',
  // FCT Abuja
  'abuja': 'FCT',
  'garki': 'FCT',
  'wuse': 'FCT',
  'maitama': 'FCT',
  'gwarinpa': 'FCT',
  'kubwa': 'FCT',
  'nyanya': 'FCT',
  'gwagwalada': 'FCT',
  'bwari': 'FCT',
  'lugbe': 'FCT',
  // Border towns
  'mararaba': 'Nasarawa',
  'suleja': 'Niger',
  // Enugu State
  'enugu': 'Enugu',
  'nsukka': 'Enugu',
  // Oyo State
  'ibadan': 'Oyo',
  'ogbomosho': 'Oyo',
  'ogbomoso': 'Oyo',
  'oyo': 'Oyo',
  // Osun State
  'osogbo': 'Osun',
  'oshogbo': 'Osun',
  'ile-ife': 'Osun',
  'ile ife': 'Osun',
  'ilesa': 'Osun',
  'ilesha': 'Osun',
  'ede': 'Osun',
  'iwo': 'Osun',
  // Ogun State
  'abeokuta': 'Ogun',
  'ota': 'Ogun',
  'ijebu ode': 'Ogun',
  'ijebu-ode': 'Ogun',
  'sagamu': 'Ogun',
  // Ondo State
  'akure': 'Ondo',
  'ondo': 'Ondo',
  'owo': 'Ondo',
  // Rivers State
  'port harcourt': 'Rivers',
  'obio-akpor': 'Rivers',
  'obio akpor': 'Rivers',
  // Anambra / Imo / Abia / Akwa Ibom / Cross River / Ebonyi / Bayelsa
  'onitsha': 'Anambra',
  'awka': 'Anambra',
  'nnewi': 'Anambra',
  'owerri': 'Imo',
  'aba': 'Abia',
  'umuahia': 'Abia',
  'uyo': 'Akwa Ibom',
  'calabar': 'Cross River',
  'abakaliki': 'Ebonyi',
  'yenagoa': 'Bayelsa',
  // North
  'kano': 'Kano',
  'kaduna': 'Kaduna',
  'zaria': 'Kaduna',
  'jos': 'Plateau',
  'ilorin': 'Kwara',
  'makurdi': 'Benue',
  'minna': 'Niger',
  'lokoja': 'Kogi',
  'lafia': 'Nasarawa',
  'bauchi': 'Bauchi',
  'gombe': 'Gombe',
  'yola': 'Adamawa',
  'jalingo': 'Taraba',
  'maiduguri': 'Borno',
  'damaturu': 'Yobe',
  'dutse': 'Jigawa',
  'katsina': 'Katsina',
  'sokoto': 'Sokoto',
  'gusau': 'Zamfara',
  'birnin kebbi': 'Kebbi',
  'birnin-kebbi': 'Kebbi',
};

// Verified mobile/CGNAT ASNs (AS37076 is 9mobile/EMTS NG; AS36873 Airtel NG; AS29465 MTN NG; AS37148 Globacom NG)
const CARRIER_CGNAT_PATTERN =
  /\b(AS36873|AS29465|AS37148|AS37076)\b|airtel networks|mtn nigeria|globacom|9mobile|emts limited|etisalat|starlink|t-mobile|vodafone|orange mobile|safaricom/i;

export function isCarrierCgnatIsp(isp?: string | null): boolean {
  if (!isp) return false;
  return CARRIER_CGNAT_PATTERN.test(isp);
}

export function isValidGeoCoord(lat: unknown, lng: unknown): lat is number {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
  // Reject Null Island (0, 0)
  if (Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001) return false;
  return true;
}

export function normalizeRegionLabel(region?: string | null, country?: string | null): string | null {
  const clean = safeDecodeGeoLabel(region);
  if (!clean) return null;
  if ((country || '').toUpperCase() === 'NG') {
    const upper = clean.toUpperCase();
    if (NG_ISO_REGION_TO_STATE[upper]) return NG_ISO_REGION_TO_STATE[upper];
    if (/^(abuja\s+)?federal capital territory$/i.test(clean) || /^fct$/i.test(clean)) return 'FCT';
    const stripped = clean.replace(/\s+State$/i, '').trim();
    return stripped || clean;
  }
  return clean;
}

export function normalizeCityLabel(city?: string | null): string | null {
  const clean = safeDecodeGeoLabel(city);
  if (!clean) return null;
  if (/^oke[\s-]+mesi$/i.test(clean)) return 'Oke Mesi';
  if (/^port[\s-]+harcourt$/i.test(clean)) return 'Port Harcourt';
  if (/^ado[\s-]+ekiti$/i.test(clean)) return 'Ado Ekiti';
  return clean;
}

export function validateNigerianCityState(
  city?: string | null,
  region?: string | null,
  country?: string | null
): { region: string | null; corrected: boolean } {
  const normalizedRegion = normalizeRegionLabel(region, country);
  if ((country || '').toUpperCase() !== 'NG' || !city) {
    return { region: normalizedRegion, corrected: false };
  }
  const cityKey = city.trim().toLowerCase().replace(/\s+/g, ' ');
  const expectedState = NG_CITY_TO_STATE[cityKey];
  if (!expectedState) {
    return { region: normalizedRegion, corrected: false };
  }
  if (!normalizedRegion || normalizedRegion.toLowerCase() !== expectedState.toLowerCase()) {
    return { region: expectedState, corrected: Boolean(normalizedRegion) };
  }
  return { region: expectedState, corrected: false };
}

/**
 * Safely normalizes stored or raw location strings for display across all dashboards & modals.
 * - Decodes percent-encoding / `+`
 * - Handles 1-, 2-, and 3-part labels ("Egor, Benin City, Edo") without overwriting the city segment
 * - Corrects Nigerian town->state mismatches (e.g. "Oke Mesi, Osun State" -> "Oke Mesi, Ekiti")
 * - Collapses redundant "State" suffixes & duplicate segments ("Enugu, Enugu State" -> "Enugu")
 */
export function sanitizeDisplayLocation(
  rawCity?: string | null,
  rawRegion?: string | null,
  rawCountry?: string | null
): { city: string | null; region: string | null; country: string | null; corrected: boolean } {
  const country = rawCountry ? safeDecodeGeoLabel(rawCountry).toUpperCase() || null : null;
  const decodedCity = safeDecodeGeoLabel(rawCity);
  const regionHint = normalizeRegionLabel(rawRegion, country);

  if (!decodedCity) {
    return { city: null, region: regionHint, country, corrected: false };
  }

  const rawParts = decodedCity
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  if (rawParts.length === 0) {
    return { city: null, region: regionHint, country, corrected: false };
  }

  const isNg = country === 'NG';
  let locality: string | null = null;
  let cityPart: string | null = null;
  let statePart: string | null = regionHint;
  let corrected = false;

  if (country === 'NG') {
    while (rawParts.length > 1 && /^(nigeria|ng)$/i.test(rawParts[rawParts.length - 1])) {
      rawParts.pop();
    }
  }

  if (rawParts.length >= 3) {
    locality = normalizeCityLabel(rawParts[0]);
    cityPart = normalizeCityLabel(rawParts[1]);
    statePart = normalizeRegionLabel(rawParts[rawParts.length - 1], country);
  } else if (rawParts.length === 2) {
    cityPart = normalizeCityLabel(rawParts[0]);
    statePart = normalizeRegionLabel(rawParts[1], country);
  } else {
    cityPart = normalizeCityLabel(rawParts[0]);
  }

  if (isNg) {
    const checkCity = cityPart || locality;
    if (checkCity) {
      const checked = validateNigerianCityState(checkCity, statePart, country);
      if (checked.corrected) corrected = true;
      statePart = checked.region;
    }
  }

  const deduped: string[] = [];
  const pushUnique = (val?: string | null) => {
    const clean = val?.trim();
    if (!clean) return;
    if (!deduped.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      deduped.push(clean);
    }
  };
  pushUnique(locality);
  pushUnique(cityPart);
  pushUnique(statePart);

  return {
    city: deduped.length > 0 ? deduped.join(', ') : null,
    region: statePart,
    country,
    corrected,
  };
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const rawA =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const a = Math.min(1, Math.max(0, rawA));
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getWeight(provider: GeoProviderId, hasIpInfoToken: boolean): number {
  if (provider === 'ipinfo' && hasIpInfoToken) return 1.65;
  return PROVIDER_WEIGHTS[provider] ?? 1.0;
}

function pickWeightedWinner(
  items: Array<{ value: string; weight: number }>
): { winner: string | null; winnerWeight: number; totalWeight: number } {
  if (items.length === 0) return { winner: null, winnerWeight: 0, totalWeight: 0 };
  const totals = new Map<string, { weight: number; display: string }>();
  let totalWeight = 0;
  for (const it of items) {
    const key = it.value.trim().toLowerCase();
    if (!key) continue;
    totalWeight += it.weight;
    const prev = totals.get(key);
    if (prev) {
      prev.weight += it.weight;
    } else {
      totals.set(key, { weight: it.weight, display: it.value.trim() });
    }
  }
  let best: { weight: number; display: string } | null = null;
  totals.forEach((entry) => {
    if (!best || entry.weight > best.weight) best = entry;
  });
  return {
    winner: best ? (best as { weight: number; display: string }).display : null,
    winnerWeight: best ? (best as { weight: number; display: string }).weight : 0,
    totalWeight,
  };
}

/**
 * Combines up to 6 independent IP geolocation signals (ipinfo, edge headers, ipwho,
 * ipapi.co, freeipapi, ip-api) using weighted consensus voting, Haversine spatial
 * clustering (60 km), CGNAT carrier detection, and Nigerian town->state sanity checks.
 */
export function verifyGeoConsensus(
  rawCandidates: GeoCandidate[],
  options: { hasIpInfoToken?: boolean; clusterRadiusKm?: number } = {}
): VerifiedGeoResult {
  const hasIpInfoToken = Boolean(options.hasIpInfoToken);
  const clusterRadiusKm = options.clusterRadiusKm ?? 60;

  // Step 1: Normalize and run town->state sanity correction on every candidate
  const candidates = rawCandidates
    .filter((c) => Boolean(c.country || c.region || c.city))
    .map((c) => {
      const country = c.country ? safeDecodeGeoLabel(c.country).toUpperCase() : null;
      const city = normalizeCityLabel(c.city);
      const locality = normalizeCityLabel(c.locality);
      const checked = validateNigerianCityState(city, c.region, country);
      const hasValidCoords = isValidGeoCoord(c.lat, c.lng);
      return {
        ...c,
        country,
        city,
        locality,
        region: checked.region,
        lat: hasValidCoords ? c.lat : null,
        lng: hasValidCoords ? c.lng : null,
        regionWasCorrected: checked.corrected,
        weight: getWeight(c.provider, hasIpInfoToken),
      };
    });

  if (candidates.length === 0) {
    return {
      country: null,
      region: null,
      city: null,
      locality: null,
      lat: null,
      lng: null,
      timezone: null,
      isp: null,
      confidence: 'low',
      verifiedVotes: 0,
      totalSources: 0,
      spreadKm: null,
      clusterSpreadKm: null,
      carrierCgnat: false,
      regionCorrected: false,
      providers: [],
      alternatives: [],
      consensusNote: 'No IP geolocation signals available.',
    };
  }

  // Step 2: Weighted majority country
  const countryVote = pickWeightedWinner(
    candidates.filter((c) => c.country).map((c) => ({ value: c.country!, weight: c.weight }))
  );
  const winningCountry = countryVote.winner;
  const inCountry = winningCountry
    ? candidates.filter((c) => !c.country || c.country === winningCountry)
    : candidates;

  // Prefer sources that returned a city or region for granular agreement ratios
  const granularSources = inCountry.filter((c) => Boolean(c.city || c.region));
  const votePool = granularSources.length > 0 ? granularSources : inCountry;

  // Step 3: Haversine spatial clustering among candidates with valid coordinates
  const geoPoints = votePool.filter(
    (c) => typeof c.lat === 'number' && typeof c.lng === 'number'
  );
  let spreadKm: number | null = null;
  let clusterSpreadKm: number | null = null;
  let bestCluster = votePool;

  if (geoPoints.length >= 2) {
    let maxDist = 0;
    for (let i = 0; i < geoPoints.length; i += 1) {
      for (let j = i + 1; j < geoPoints.length; j += 1) {
        const d = haversineKm(geoPoints[i].lat!, geoPoints[i].lng!, geoPoints[j].lat!, geoPoints[j].lng!);
        if (d > maxDist) maxDist = d;
      }
    }
    spreadKm = Math.round(maxDist);

    let bestClusterWeight = -1;
    let chosenMembers: typeof geoPoints = [];
    for (const anchor of geoPoints) {
      const members = geoPoints.filter(
        (other) => haversineKm(anchor.lat!, anchor.lng!, other.lat!, other.lng!) <= clusterRadiusKm
      );
      const w = members.reduce((sum, m) => sum + m.weight, 0);
      if (w > bestClusterWeight) {
        bestClusterWeight = w;
        chosenMembers = members;
      }
    }
    if (chosenMembers.length > 0) {
      bestCluster = chosenMembers;
      let innerMax = 0;
      for (let i = 0; i < chosenMembers.length; i += 1) {
        for (let j = i + 1; j < chosenMembers.length; j += 1) {
          const d = haversineKm(chosenMembers[i].lat!, chosenMembers[i].lng!, chosenMembers[j].lat!, chosenMembers[j].lng!);
          if (d > innerMax) innerMax = d;
        }
      }
      clusterSpreadKm = Math.round(innerMax);
    }
  }

  // Step 4: Region & city consensus (cluster-weighted first, falling back to full votePool)
  const regionPool = bestCluster.some((c) => c.region) ? bestCluster : votePool;
  const regionVote = pickWeightedWinner(
    regionPool.filter((c) => c.region).map((c) => ({ value: c.region!, weight: c.weight }))
  );
  const winningRegion = regionVote.winner;

  const cityPool = bestCluster.some((c) => c.city) ? bestCluster : votePool;
  const cityVote = pickWeightedWinner(
    cityPool.filter((c) => c.city).map((c) => ({ value: c.city!, weight: c.weight }))
  );
  const winningCity = cityVote.winner;

  // Validate winning city<->state one final time
  const finalCheck = validateNigerianCityState(winningCity, winningRegion, winningCountry);
  const finalRegion = finalCheck.region;

  // Compute true agreement count among granular sources
  const agreeingSources = votePool.filter((c) => {
    const cityMatch = winningCity && c.city && c.city.toLowerCase() === winningCity.toLowerCase();
    const regionMatch = finalRegion && c.region && c.region.toLowerCase() === finalRegion.toLowerCase();
    const inSpatialCluster = geoPoints.length >= 2 && bestCluster.includes(c);
    return Boolean(cityMatch || inSpatialCluster || (regionMatch && !winningCity));
  });
  const verifiedVotes = Math.max(1, agreeingSources.length);
  const totalSources = votePool.length;

  // Report regionCorrected ONLY when the winning result or an agreeing source was corrected
  const regionCorrected =
    finalCheck.corrected || agreeingSources.some((c) => c.regionWasCorrected);

  // Collect ISP (prefer ASN-tagged ISP string like "AS36873 Airtel Networks Limited")
  const isps = candidates.map((c) => c.isp).filter((v): v is string => Boolean(v));
  const bestIsp = isps.find((i) => /^AS\d+/i.test(i)) || isps[0] || null;
  const carrierCgnat = isps.some((i) => isCarrierCgnatIsp(i));

  // Build deduplicated alternative location labels when sources disagreed
  const winnerKey = `${(winningCity || '').toLowerCase()}|${(finalRegion || '').toLowerCase()}`;
  const altSet = new Set<string>();
  for (const c of votePool) {
    const key = `${(c.city || '').toLowerCase()}|${(c.region || '').toLowerCase()}`;
    if (key === winnerKey) continue;
    const parts: string[] = [];
    if (c.city) parts.push(c.city);
    if (c.region && (!c.city || c.region.toLowerCase() !== c.city.toLowerCase())) parts.push(c.region);
    const label = parts.join(', ');
    if (label) altSet.add(label);
  }
  const alternatives = Array.from(altSet).slice(0, 3);

  // Average lat/lng across the winning spatial cluster
  const clusterWithCoords = bestCluster.filter(
    (c) => typeof c.lat === 'number' && typeof c.lng === 'number'
  );
  const lat =
    clusterWithCoords.length > 0
      ? Number(
          (
            clusterWithCoords.reduce((sum, c) => sum + c.lat!, 0) / clusterWithCoords.length
          ).toFixed(4)
        )
      : null;
  const lng =
    clusterWithCoords.length > 0
      ? Number(
          (
            clusterWithCoords.reduce((sum, c) => sum + c.lng!, 0) / clusterWithCoords.length
          ).toFixed(4)
        )
      : null;

  const locality = agreeingSources.find((c) => c.locality)?.locality || null;
  const timezone =
    agreeingSources.find((c) => c.timezone)?.timezone ||
    candidates.find((c) => c.timezone)?.timezone ||
    null;

  // Step 5: Honest confidence grading using inner cluster spread (so 1 stale outlier won't nuke 5/6 fiber agreement)
  const agreementRatio = totalSources > 0 ? verifiedVotes / totalSources : 0;
  let confidence: GeoConfidence = 'low';
  if (verifiedVotes >= 3 && agreementRatio >= 0.6 && (clusterSpreadKm === null || clusterSpreadKm <= 60)) {
    confidence = 'high';
  } else if (verifiedVotes >= 2 && agreementRatio >= 0.5 && (clusterSpreadKm === null || clusterSpreadKm <= 100)) {
    confidence = 'moderate';
  } else {
    confidence = 'low';
  }

  // Mobile CGNAT pools with large cross-state spread can never honestly claim high confidence
  if (carrierCgnat && spreadKm !== null && spreadKm > 120) {
    confidence = 'low';
  }

  const consensusNote =
    carrierCgnat && spreadKm !== null && spreadKm > 120
      ? `Mobile carrier CGNAT IP — ${totalSources} sources disagree across ${spreadKm} km.`
      : confidence === 'high'
      ? `${verifiedVotes}/${totalSources} sources verified within ${clusterSpreadKm ?? clusterRadiusKm} km.`
      : confidence === 'moderate'
      ? `${verifiedVotes}/${totalSources} sources agree on this area.`
      : alternatives.length > 0
      ? `Only ${verifiedVotes}/${totalSources} sources agreed; alternatives reported.`
      : `Single-source estimate (${verifiedVotes}/${totalSources}).`;

  return {
    country: winningCountry,
    region: finalRegion,
    city: winningCity,
    locality,
    lat,
    lng,
    timezone,
    isp: bestIsp,
    confidence,
    verifiedVotes,
    totalSources,
    spreadKm,
    clusterSpreadKm,
    carrierCgnat,
    regionCorrected,
    providers: Array.from(new Set(candidates.map((c) => c.provider))),
    alternatives,
    consensusNote,
  };
}

// Bounded in-memory TTL cache for pure IP-provider candidates (never mixes caller edge headers!)
const GEO_CACHE_TTL_MS = 15 * 60 * 1000;
const GEO_CACHE_SINGLE_TTL_MS = 2 * 60 * 1000;
const GEO_CACHE_MAX = 1000;
const geoCache = new Map<string, { ts: number; ttlMs: number; candidates: GeoCandidate[] }>();

export function getCachedIpCandidates(ip: string): GeoCandidate[] | null {
  const entry = geoCache.get(ip);
  if (!entry) return null;
  if (Date.now() - entry.ts > entry.ttlMs) {
    geoCache.delete(ip);
    return null;
  }
  return entry.candidates;
}

export function setCachedIpCandidates(ip: string, candidates: GeoCandidate[]): void {
  if (candidates.length === 0) return;
  if (geoCache.size >= GEO_CACHE_MAX) {
    const oldestKey = geoCache.keys().next().value;
    if (oldestKey) geoCache.delete(oldestKey);
  }
  const ttlMs = candidates.length >= 2 ? GEO_CACHE_TTL_MS : GEO_CACHE_SINGLE_TTL_MS;
  geoCache.set(ip, { ts: Date.now(), ttlMs, candidates });
}
