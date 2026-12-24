/**
 * Lightweight ISO-2 & country-name coordinate centroids `[longitude, latitude]`
 * used by ScanWorldMap (`d3-geo`) to plot real Scan locations with zero external
 * tile requests or API keys (works seamlessly offline / on restrictive mobile ISPs).
 */

export const COUNTRY_CENTROIDS: Record<string, { label: string; coords: [number, number] }> = {
  NG: { label: 'Nigeria', coords: [8.6753, 9.082] },
  GH: { label: 'Ghana', coords: [-1.0232, 7.9465] },
  KE: { label: 'Kenya', coords: [37.9062, -0.0236] },
  ZA: { label: 'South Africa', coords: [22.9375, -30.5595] },
  EG: { label: 'Egypt', coords: [30.8025, 26.8206] },
  MA: { label: 'Morocco', coords: [-7.0926, 31.7917] },
  RW: { label: 'Rwanda', coords: [29.8739, -1.9403] },
  TZ: { label: 'Tanzania', coords: [34.8888, -6.369] },
  US: { label: 'United States', coords: [-95.7129, 37.0902] },
  CA: { label: 'Canada', coords: [-106.3468, 56.1304] },
  MX: { label: 'Mexico', coords: [-102.5528, 23.6345] },
  BR: { label: 'Brazil', coords: [-51.9253, -14.235] },
  AR: { label: 'Argentina', coords: [-63.6167, -38.4161] },
  CO: { label: 'Colombia', coords: [-74.2973, 4.5709] },
  GB: { label: 'United Kingdom', coords: [-3.436, 55.3781] },
  UK: { label: 'United Kingdom', coords: [-3.436, 55.3781] },
  IE: { label: 'Ireland', coords: [-8.2439, 53.4129] },
  FR: { label: 'France', coords: [2.2137, 46.2276] },
  DE: { label: 'Germany', coords: [10.4515, 51.1657] },
  ES: { label: 'Spain', coords: [-3.7492, 40.4637] },
  IT: { label: 'Italy', coords: [12.5674, 41.8719] },
  PT: { label: 'Portugal', coords: [-8.2245, 39.3999] },
  NL: { label: 'Netherlands', coords: [5.2913, 52.1326] },
  BE: { label: 'Belgium', coords: [4.4699, 50.5039] },
  CH: { label: 'Switzerland', coords: [8.2275, 46.8182] },
  SE: { label: 'Sweden', coords: [18.6435, 60.1282] },
  NO: { label: 'Norway', coords: [8.4689, 60.472] },
  DK: { label: 'Denmark', coords: [9.5018, 56.2639] },
  PL: { label: 'Poland', coords: [19.1451, 51.9194] },
  UA: { label: 'Ukraine', coords: [31.1656, 48.3794] },
  TR: { label: 'Turkey', coords: [35.2433, 38.9637] },
  AE: { label: 'United Arab Emirates', coords: [53.8478, 23.4241] },
  SA: { label: 'Saudi Arabia', coords: [45.0792, 23.8859] },
  IL: { label: 'Israel', coords: [34.8516, 31.0461] },
  IN: { label: 'India', coords: [78.9629, 20.5937] },
  PK: { label: 'Pakistan', coords: [69.3451, 30.3753] },
  SG: { label: 'Singapore', coords: [103.8198, 1.3521] },
  MY: { label: 'Malaysia', coords: [101.9758, 4.2105] },
  PH: { label: 'Philippines', coords: [121.774, 12.8797] },
  ID: { label: 'Indonesia', coords: [113.9213, -0.7893] },
  JP: { label: 'Japan', coords: [138.2529, 36.2048] },
  KR: { label: 'South Korea', coords: [127.7669, 35.9078] },
  CN: { label: 'China', coords: [104.1954, 35.8617] },
  AU: { label: 'Australia', coords: [133.7751, -25.2744] },
  NZ: { label: 'New Zealand', coords: [174.886, -40.9006] },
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
} | null {
  const clean = (rawCountry || '').trim();
  if (!clean) return null;
  const upper = clean.toUpperCase();
  if (COUNTRY_CENTROIDS[upper]) {
    return { code: upper, ...COUNTRY_CENTROIDS[upper] };
  }
  const byName = COUNTRY_NAME_TO_CODE[clean.toLowerCase()];
  if (byName && COUNTRY_CENTROIDS[byName]) {
    return { code: byName, ...COUNTRY_CENTROIDS[byName] };
  }
  return null;
}
