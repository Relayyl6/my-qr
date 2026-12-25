/**
 * Lightweight ISO-2, country-name, and major city coordinate lookup `[longitude, latitude]`
 * used by ScanWorldMap (`d3-geo` world overview + Leaflet OpenStreetMap state/street zoom).
 */

export function safeDecodeGeoLabel(raw: string | null | undefined): string {
  const value = (raw || '').trim();
  if (!value) return '';
  let out = value;
  for (let i = 0; i < 2; i += 1) {
    if (!/%[0-9A-Fa-f]{2}/.test(out)) break;
    try {
      const decoded = decodeURIComponent(out);
      if (decoded === out) break;
      out = decoded;
    } catch {
      break;
    }
  }
  return out.replace(/\+/g, ' ').replace(/\s+/g, ' ').trim();
}

export const COUNTRY_CENTROIDS: Record<string, { label: string; coords: [number, number]; defaultZoom?: number }> = {
  NG: { label: 'Nigeria', coords: [8.6753, 9.082], defaultZoom: 6 },
  GH: { label: 'Ghana', coords: [-1.0232, 7.9465], defaultZoom: 7 },
  KE: { label: 'Kenya', coords: [37.9062, -0.0236], defaultZoom: 6 },
  ZA: { label: 'South Africa', coords: [22.9375, -30.5595], defaultZoom: 5 },
  EG: { label: 'Egypt', coords: [30.8025, 26.8206], defaultZoom: 6 },
  MA: { label: 'Morocco', coords: [-7.0926, 31.7917], defaultZoom: 6 },
  RW: { label: 'Rwanda', coords: [29.8739, -1.9403], defaultZoom: 8 },
  TZ: { label: 'Tanzania', coords: [34.8888, -6.369], defaultZoom: 6 },
  US: { label: 'United States', coords: [-95.7129, 37.0902], defaultZoom: 4 },
  CA: { label: 'Canada', coords: [-106.3468, 56.1304], defaultZoom: 4 },
  MX: { label: 'Mexico', coords: [-102.5528, 23.6345], defaultZoom: 5 },
  BR: { label: 'Brazil', coords: [-51.9253, -14.235], defaultZoom: 4 },
  AR: { label: 'Argentina', coords: [-63.6167, -38.4161], defaultZoom: 4 },
  CO: { label: 'Colombia', coords: [-74.2973, 4.5709], defaultZoom: 6 },
  GB: { label: 'United Kingdom', coords: [-3.436, 55.3781], defaultZoom: 6 },
  UK: { label: 'United Kingdom', coords: [-3.436, 55.3781], defaultZoom: 6 },
  IE: { label: 'Ireland', coords: [-8.2439, 53.4129], defaultZoom: 7 },
  FR: { label: 'France', coords: [2.2137, 46.2276], defaultZoom: 6 },
  DE: { label: 'Germany', coords: [10.4515, 51.1657], defaultZoom: 6 },
  ES: { label: 'Spain', coords: [-3.7492, 40.4637], defaultZoom: 6 },
  IT: { label: 'Italy', coords: [12.5674, 41.8719], defaultZoom: 6 },
  PT: { label: 'Portugal', coords: [-8.2245, 39.3999], defaultZoom: 7 },
  NL: { label: 'Netherlands', coords: [5.2913, 52.1326], defaultZoom: 7 },
  BE: { label: 'Belgium', coords: [4.4699, 50.5039], defaultZoom: 8 },
  CH: { label: 'Switzerland', coords: [8.2275, 46.8182], defaultZoom: 8 },
  SE: { label: 'Sweden', coords: [18.6435, 60.1282], defaultZoom: 5 },
  NO: { label: 'Norway', coords: [8.4689, 60.472], defaultZoom: 5 },
  DK: { label: 'Denmark', coords: [9.5018, 56.2639], defaultZoom: 7 },
  PL: { label: 'Poland', coords: [19.1451, 51.9194], defaultZoom: 6 },
  UA: { label: 'Ukraine', coords: [31.1656, 48.3794], defaultZoom: 6 },
  TR: { label: 'Turkey', coords: [35.2433, 38.9637], defaultZoom: 6 },
  AE: { label: 'United Arab Emirates', coords: [53.8478, 23.4241], defaultZoom: 7 },
  SA: { label: 'Saudi Arabia', coords: [45.0792, 23.8859], defaultZoom: 5 },
  IL: { label: 'Israel', coords: [34.8516, 31.0461], defaultZoom: 8 },
  IN: { label: 'India', coords: [78.9629, 20.5937], defaultZoom: 5 },
  PK: { label: 'Pakistan', coords: [69.3451, 30.3753], defaultZoom: 5 },
  SG: { label: 'Singapore', coords: [103.8198, 1.3521], defaultZoom: 11 },
  MY: { label: 'Malaysia', coords: [101.9758, 4.2105], defaultZoom: 6 },
  PH: { label: 'Philippines', coords: [121.774, 12.8797], defaultZoom: 6 },
  ID: { label: 'Indonesia', coords: [113.9213, -0.7893], defaultZoom: 5 },
  JP: { label: 'Japan', coords: [138.2529, 36.2048], defaultZoom: 6 },
  KR: { label: 'South Korea', coords: [127.7669, 35.9078], defaultZoom: 7 },
  CN: { label: 'China', coords: [104.1954, 35.8617], defaultZoom: 4 },
  AU: { label: 'Australia', coords: [133.7751, -25.2744], defaultZoom: 4 },
  NZ: { label: 'New Zealand', coords: [174.886, -40.9006], defaultZoom: 5 },
};

/** `[longitude, latitude]` lookup for Nigerian states/cities & major global cities */
export const CITY_COORDS: Record<string, [number, number]> = {
  // Nigeria (all major cities, state capitals & popular LGAs)
  'lagos': [3.3792, 6.5244],
  'ikeja': [3.3489, 6.6018],
  'lekki': [3.4705, 6.4698],
  'victoria island': [3.4219, 6.4281],
  'yaba': [3.3792, 6.5095],
  'surulere': [3.3569, 6.4969],
  'abuja': [7.4951, 9.0579],
  'garki': [7.4898, 9.0338],
  'wuse': [7.4682, 9.0765],
  'maitama': [7.4932, 9.0882],
  'benin city': [5.6037, 6.335],
  'benin': [5.6037, 6.335],
  'egor': [5.6105, 6.3578],
  'ugbowo': [5.622, 6.3982],
  'warri': [5.75, 5.5167],
  'effurun': [5.783, 5.556],
  'asaba': [6.7333, 6.1982],
  'sapele': [5.6934, 5.8941],
  'ughelli': [5.9938, 5.49],
  'abakaliki': [8.1137, 6.3249],
  'ondo': [4.8353, 7.0932],
  'kachia': [7.9539, 9.8734],
  'kaduna': [7.4388, 10.5105],
  'zaria': [7.722, 11.0855],
  'kano': [8.592, 12.0022],
  'port harcourt': [7.0498, 4.8156],
  'ibadan': [3.947, 7.3775],
  'abeokuta': [3.3515, 7.1475],
  'enugu': [7.5086, 6.4584],
  'onitsha': [6.7857, 6.1498],
  'awka': [7.0736, 6.2105],
  'owerri': [7.0333, 5.4836],
  'aba': [7.3733, 5.1066],
  'umuahia': [7.486, 5.525],
  'uyo': [7.93, 5.0333],
  'calabar': [8.3417, 4.9757],
  'yenagoa': [6.2649, 4.9268],
  'jos': [8.8921, 9.8965],
  'ilorin': [4.5421, 8.4966],
  'akure': [5.1931, 7.2571],
  'ado ekiti': [5.2194, 7.6211],
  'osogbo': [4.556, 7.771],
  'ogbomosho': [4.2436, 8.1337],
  'ile-ife': [4.56, 7.4905],
  'makurdi': [8.5214, 7.7337],
  'minna': [6.5569, 9.6139],
  'lokoja': [6.7333, 7.7969],
  'lafia': [8.5167, 8.4939],
  'bauchi': [9.8442, 10.3103],
  'gombe': [11.1731, 10.2897],
  'yola': [12.4539, 9.2035],
  'jalingo': [11.3596, 8.8937],
  'maiduguri': [13.151, 11.8311],
  'damaturu': [11.9608, 11.747],
  'dutse': [9.3389, 11.7591],
  'katsina': [7.6006, 12.9908],
  'sokoto': [5.239, 13.0059],
  'gusau': [6.6641, 12.1702],
  'birnin kebbi': [4.1975, 12.4539],
  'auchi': [6.2636, 7.0676],
  'ekpoma': [6.1403, 6.743],
  // West/East/South Africa & global hubs
  'accra': [-0.187, 5.6037],
  'kumasi': [-1.6244, 6.6885],
  'nairobi': [36.8219, -1.2921],
  'mombasa': [39.6682, -4.0435],
  'kigali': [30.0588, -1.9441],
  'johannesburg': [28.0473, -26.2041],
  'cape town': [18.4241, -33.9249],
  'durban': [31.0218, -29.8587],
  'cairo': [31.2357, 30.0444],
  'casablanca': [-7.5898, 33.5731],
  'london': [-0.1276, 51.5072],
  'manchester': [-2.2426, 53.4808],
  'birmingham': [-1.8904, 52.4862],
  'dublin': [-6.2603, 53.3498],
  'paris': [2.3522, 48.8566],
  'berlin': [13.405, 52.52],
  'amsterdam': [4.9041, 52.3676],
  'madrid': [-3.7038, 40.4168],
  'rome': [12.4964, 41.9028],
  'new york': [-74.006, 40.7128],
  'los angeles': [-118.2437, 34.0522],
  'chicago': [-87.6298, 41.8781],
  'houston': [-95.3698, 29.7604],
  'atlanta': [-84.388, 33.749],
  'miami': [-80.1918, 25.7617],
  'san francisco': [-122.4194, 37.7749],
  'toronto': [-79.3832, 43.6532],
  'vancouver': [-123.1207, 49.2827],
  'dubai': [55.2708, 25.2048],
  'riyadh': [46.6753, 24.7136],
  'mumbai': [72.8777, 19.076],
  'delhi': [77.1025, 28.7041],
  'bengaluru': [77.5946, 12.9716],
  'singapore': [103.8198, 1.3521],
  'tokyo': [139.6917, 35.6895],
  'seoul': [126.978, 37.5665],
  'sydney': [151.2093, -33.8688],
  'sao paulo': [-46.6333, -23.5505],
};

export const COUNTRY_NAME_TO_CODE: Record<string, string> = Object.entries(COUNTRY_CENTROIDS).reduce(
  (acc, [code, info]) => {
    acc[info.label.toLowerCase()] = code;
    return acc;
  },
  {} as Record<string, string>
);

export function resolveCountryPin(rawCountry: string | null | undefined): {
  code: string;
  label: string;
  coords: [number, number];
  defaultZoom: number;
} | null {
  const clean = safeDecodeGeoLabel(rawCountry);
  if (!clean) return null;
  const upper = clean.toUpperCase();
  if (COUNTRY_CENTROIDS[upper]) {
    const info = COUNTRY_CENTROIDS[upper];
    return { code: upper, label: info.label, coords: info.coords, defaultZoom: info.defaultZoom ?? 6 };
  }
  const byName = COUNTRY_NAME_TO_CODE[clean.toLowerCase()];
  if (byName && COUNTRY_CENTROIDS[byName]) {
    const info = COUNTRY_CENTROIDS[byName];
    return { code: byName, label: info.label, coords: info.coords, defaultZoom: info.defaultZoom ?? 6 };
  }
  return null;
}

export function resolveCityCoords(
  rawCity: string | null | undefined,
  rawCountry?: string | null
): [number, number] | null {
  const clean = safeDecodeGeoLabel(rawCity);
  if (!clean) return null;
  // Precision labels can look like "Egor, Benin City, Edo" — try each segment from most specific to city
  const parts = clean.split(',').map((p) => p.trim().toLowerCase()).filter(Boolean);
  for (const part of parts) {
    if (CITY_COORDS[part]) return CITY_COORDS[part];
    // Strip trailing " state" / " city" / " lga" variants
    const stripped = part.replace(/\s+(state|lga|metro|metropolis)$/i, '').trim();
    if (CITY_COORDS[stripped]) return CITY_COORDS[stripped];
  }
  const full = clean.toLowerCase();
  if (CITY_COORDS[full]) return CITY_COORDS[full];
  // Check substring match for known multi-word cities (e.g. "benin city")
  for (const [key, coords] of Object.entries(CITY_COORDS)) {
    if (key.length >= 4 && full.includes(key)) return coords;
  }
  if (rawCountry) {
    const country = resolveCountryPin(rawCountry);
    return country ? country.coords : null;
  }
  return null;
}
