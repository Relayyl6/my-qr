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
 * Known Nigerian city / town / LGA → canonical state map.
 * Catches stale or cross-border GeoIP errors such as "Oke Mesi, Osun State"
 * (Oke-Mesi is in Ekiti State) or metropolitan LGAs reported without their parent state.
 */
const NG_CITY_TO_STATE: Record<string, string> = {
  // Ekiti State (Oke-Mesi frequently misattributed to Osun State by stale GeoIP tables)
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
  'sagamu': 'Ogun',
  // Ondo State
  'akure': 'Ondo',
  'ondo': 'Ondo',
  'owo': 'Ondo',
  // Rivers State
  'port harcourt': 'Rivers',
  'obio-akpor': 'Rivers',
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
};

const CARRIER_CGNAT_PATTERN =
  /AS36873|AS29465|AS37148|AS37044|AS37282|AS36924|airtel networks|mtn nigeria|globacom|9mobile|emts|etisalat|starlink|t-mobile|vodafone|orange mobile|safaricom/i;

export function isCarrierCgnatIsp(isp?: string | null): boolean {
  if (!isp) return false;
  return CARRIER_CGNAT_PATTERN.test(isp);
}

export function normalizeRegionLabel(region?: string | null, country?: string | null): string | null {
  const clean = safeDecodeGeoLabel(region);
  if (!clean) return null;
  if ((country || '').toUpperCase() === 'NG') {
    if (/^federal capital territory$/i.test(clean) || /^fct$/i.test(clean)) return 'FCT';
    return clean.replace(/\s+State$/i, '').trim() || clean;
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

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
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
 *
 * Unlike legacy non-hub scoring, a single stale outlier (e.g. ip-api returning
 * "Oke Mesi, Osun State" for an Airtel pool IP) can NEVER beat multi-provider agreement.
 */
export function verifyGeoConsensus(
  rawCandidates: GeoCandidate[],
  options: { hasIpInfoToken?: boolean; clusterRadiusKm?: number } = {}
): VerifiedGeoResult {
  const hasIpInfoToken = Boolean(options.hasIpInfoToken);
  const clusterRadiusKm = options.clusterRadiusKm ?? 60;

  // Step 1: Normalize and run town->state sanity correction on every candidate
  let anyRegionCorrected = false;
  const candidates = rawCandidates
    .filter((c) => Boolean(c.country || c.region || c.city))
    .map((c) => {
      const country = c.country ? safeDecodeGeoLabel(c.country).toUpperCase() : null;
      const city = normalizeCityLabel(c.city);
      const locality = normalizeCityLabel(c.locality);
      const checked = validateNigerianCityState(city, c.region, country);
      if (checked.corrected) anyRegionCorrected = true;
      return {
        ...c,
        country,
        city,
        locality,
        region: checked.region,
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

  // Step 3: Haversine spatial clustering among candidates with coordinates
  const geoPoints = inCountry.filter(
    (c) => typeof c.lat === 'number' && Number.isFinite(c.lat) && typeof c.lng === 'number' && Number.isFinite(c.lng)
  );
  let spreadKm: number | null = null;
  let bestCluster = inCountry;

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
    }
  }

  // Step 4: Region & city consensus (cluster-weighted first, falling back to full in-country pool)
  const regionPool = bestCluster.some((c) => c.region) ? bestCluster : inCountry;
  const regionVote = pickWeightedWinner(
    regionPool.filter((c) => c.region).map((c) => ({ value: c.region!, weight: c.weight }))
  );
  const winningRegion = regionVote.winner;

  const cityPool = bestCluster.some((c) => c.city) ? bestCluster : inCountry;
  const cityVote = pickWeightedWinner(
    cityPool.filter((c) => c.city).map((c) => ({ value: c.city!, weight: c.weight }))
  );
  const winningCity = cityVote.winner;

  // Validate winning city↔state one final time
  const finalCheck = validateNigerianCityState(winningCity, winningRegion, winningCountry);
  const finalRegion = finalCheck.region;
  const regionCorrected = anyRegionCorrected || finalCheck.corrected;

  // Compute true agreement count (how many independent sources agree with winner's city/region or cluster)
  const agreeingSources = inCountry.filter((c) => {
    const cityMatch = winningCity && c.city && c.city.toLowerCase() === winningCity.toLowerCase();
    const regionMatch = finalRegion && c.region && c.region.toLowerCase() === finalRegion.toLowerCase();
    const inSpatialCluster = geoPoints.length >= 2 && bestCluster.includes(c);
    return Boolean(cityMatch || inSpatialCluster || (regionMatch && !winningCity));
  });
  const verifiedVotes = Math.max(1, agreeingSources.length);
  const totalSources = candidates.length;

  // Collect ISP (prefer ASN-tagged ISP string like "AS36873 Airtel Networks Limited")
  const isps = candidates.map((c) => c.isp).filter((v): v is string => Boolean(v));
  const bestIsp = isps.find((i) => /^AS\d+/i.test(i)) || isps[0] || null;
  const carrierCgnat = isps.some((i) => isCarrierCgnatIsp(i));

  // Build alternative location labels when sources disagreed
  const winnerKey = `${(winningCity || '').toLowerCase()}|${(finalRegion || '').toLowerCase()}`;
  const altSet = new Set<string>();
  for (const c of inCountry) {
    const key = `${(c.city || '').toLowerCase()}|${(c.region || '').toLowerCase()}`;
    if (key === winnerKey) continue;
    const label = [c.city, c.region].filter(Boolean).join(', ');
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

  const locality =
    agreeingSources.find((c) => c.locality)?.locality || null;
  const timezone =
    agreeingSources.find((c) => c.timezone)?.timezone ||
    candidates.find((c) => c.timezone)?.timezone ||
    null;

  // Step 5: Honest confidence grading
  const agreementRatio = verifiedVotes / totalSources;
  let confidence: GeoConfidence = 'low';
  if (verifiedVotes >= 3 && agreementRatio >= 0.6 && (spreadKm === null || spreadKm <= 120)) {
    confidence = 'high';
  } else if (verifiedVotes >= 2 && (spreadKm === null || spreadKm <= 160)) {
    confidence = carrierCgnat && spreadKm !== null && spreadKm > 90 ? 'low' : 'moderate';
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
      ? `${verifiedVotes}/${totalSources} sources verified within ${clusterRadiusKm} km.`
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
    carrierCgnat,
    regionCorrected,
    providers: Array.from(new Set(candidates.map((c) => c.provider))),
    alternatives,
    consensusNote,
  };
}

// Bounded in-memory TTL cache (15 minutes per IP) so rapid scans never thrash free GeoIP limits
// or flip-flop between providers on the same session.
const GEO_CACHE_TTL_MS = 15 * 60 * 1000;
const GEO_CACHE_MAX = 1000;
const geoCache = new Map<string, { ts: number; result: VerifiedGeoResult }>();

export function getCachedVerifiedGeo(ip: string): VerifiedGeoResult | null {
  const entry = geoCache.get(ip);
  if (!entry) return null;
  if (Date.now() - entry.ts > GEO_CACHE_TTL_MS) {
    geoCache.delete(ip);
    return null;
  }
  return entry.result;
}

export function setCachedVerifiedGeo(ip: string, result: VerifiedGeoResult): void {
  if (geoCache.size >= GEO_CACHE_MAX) {
    const oldestKey = geoCache.keys().next().value;
    if (oldestKey) geoCache.delete(oldestKey);
  }
  geoCache.set(ip, { ts: Date.now(), result });
}
