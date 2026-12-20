import {
  getDomainPricingConfig,
  calculateDomainPrice,
  DomainPricingConfig,
  DEFAULT_PRICING_CONFIG,
  getActivePricingConfigSync,
} from './fxEngine';
import {
  SUPPORTED_TLDS,
  BUDGET_TLDS,
  WHOLESALE_USD_PRICING,
  DomainPricing,
  DomainSearchResult,
} from './constants';

export * from './constants';

export function calculateNgnPricing(
  wholesaleUsd: number,
  tld: string = 'xyz',
  config?: DomainPricingConfig
): DomainPricing {
  // Rely strictly on Admin Sovereignty Console configuration (with active in-memory DB sync)
  const activeConfig = config || getActivePricingConfigSync();
  const calc = calculateDomainPrice(wholesaleUsd, tld, activeConfig);
  return {
    wholesaleUsd,
    wholesaleNgn: calc.wholesaleNgn,
    platformFeeNgn: calc.platformMarkupNgn,
    totalNgn: calc.finalPriceNgn,
  };
}

const DIRECT_RDAP_BASE_BY_TLD: Record<string, string> = {
  com: 'https://rdap.verisign.com/com/v1/domain/',
  net: 'https://rdap.verisign.com/net/v1/domain/',
  org: 'https://rdap.publicinterestregistry.org/rdap/domain/',
  app: 'https://pubapi.registry.google/rdap/domain/',
  dev: 'https://pubapi.registry.google/rdap/domain/',
};

const AVAILABLE_STATUS_WORDS = new Set(['available', 'free']);
const TAKEN_STATUS_WORDS = new Set([
  'not_available',
  'not available',
  'notavailable',
  'unavailable',
  'taken',
  'registered',
  'reserved',
  'in_use',
  'in use',
  'exist',
  'exists',
]);

async function checkDirectRdapRegistered(
  domain: string,
  tld: string
): Promise<boolean | null> {
  const base = DIRECT_RDAP_BASE_BY_TLD[tld.toLowerCase()];
  if (!base) return null;
  try {
    const res = await fetch(`${base}${encodeURIComponent(domain)}`, {
      cache: 'no-store',
      headers: { Accept: 'application/rdap+json, application/json' },
      signal: AbortSignal.timeout(3500),
    });
    if (res.status === 200) return true;
    if (res.status === 404) return false;
    return null;
  } catch {
    return null;
  }
}

/**
 * Check if a domain is registered using authoritative registry RDAP (where direct registry
 * RDAP endpoints allow unthrottled lookups) and Cloudflare DNS-over-HTTPS (1.1.1.1).
 * Uses fetch so this file remains bundlable in both server and edge runtimes.
 */
async function checkDnsRegistered(domain: string, tld: string = ''): Promise<boolean> {
  const normalizedTld = (tld || domain.split('.').pop() || '').toLowerCase();

  // 1. Direct registry RDAP for major TLDs (.com, .net, .org, .app, .dev) catches parked/clientHold domains accurately
  const rdapTaken = await checkDirectRdapRegistered(domain, normalizedTld);
  if (rdapTaken !== null) {
    return rdapTaken;
  }

  // 2. Cloudflare DNS-over-HTTPS (NS -> SOA fallback)
  try {
    const url = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=NS`;
    const res = await fetch(url, {
      cache: 'no-store',
      headers: { Accept: 'application/dns-json' },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return false;
    const data = await res.json();

    // Status 0 = NOERROR with answers means NS records exist (domain is registered)
    if (data.Status === 0 && Array.isArray(data.Answer) && data.Answer.length > 0) {
      return true;
    }

    // Status 3 = NXDOMAIN -> domain is not delegated / available
    if (data.Status === 3) {
      return false;
    }

    // Status 2 = SERVFAIL can indicate broken nameserver delegation on an existing domain; double-check via rdap.org
    if (data.Status === 2) {
      try {
        const rdapOrg = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {
          cache: 'no-store',
          headers: {
            Accept: 'application/rdap+json, application/json',
            'User-Agent': 'DynamicQR-DomainCheck/1.0',
          },
          signal: AbortSignal.timeout(3000),
        });
        if (rdapOrg.status === 200) return true;
        if (rdapOrg.status === 404) return false;
      } catch {
        // Ignore rdap.org failure and inspect DoH EDE comment below
      }
      const comments = Array.isArray(data.Comment) ? data.Comment.join(' ') : '';
      if (comments.includes('No Reachable Authority at delegation')) {
        return true;
      }
    }

    // Secondary SOA check when Status === 0 returned empty Answer
    const soaUrl = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=SOA`;
    const soaRes = await fetch(soaUrl, {
      cache: 'no-store',
      headers: { Accept: 'application/dns-json' },
      signal: AbortSignal.timeout(3000),
    });
    if (soaRes.ok) {
      const soaData = await soaRes.json();
      if (soaData.Status === 0 && Array.isArray(soaData.Answer) && soaData.Answer.length > 0) {
        return true;
      }
    }

    return false;
  } catch {
    return false; // Fail open — treat as available if DoH unreachable
  }
}

export interface SearchDomainsOptions {
  offset?: number;
  limit?: number;
}

export type DomainSearchResponse = DomainSearchResult[] & {
  hasMore?: boolean;
  nextOffset?: number | null;
  totalAvailableTlds?: number;
};

/**
 * Searches domain availability across TLDs using live Registrar API or DNS probing
 * Safely fetches in batches of 10 to protect DNS rate limits and maintain fast search performance
 */
export async function searchDomains(
  rawQuery: string,
  options?: SearchDomainsOptions
): Promise<DomainSearchResponse> {
  const cleaned = rawQuery.trim().toLowerCase().replace(/[^a-z0-9.-]/g, '');
  if (!cleaned || cleaned.length < 2) {
    const empty: any = [];
    empty.hasMore = false;
    empty.nextOffset = null;
    empty.totalAvailableTlds = 0;
    return empty;
  }

  const parts = cleaned.split('.').filter(Boolean);

  interface SearchCandidate {
    domain: string;
    tld: string;
    tierCategory?: 'exact' | 'prefix' | 'extension' | 'recommended';
    matchedPrefix?: string;
  }

  let candidates: SearchCandidate[] = [];
  let hasMore = false;
  let nextOffset: number | null = null;
  let totalAvailableTlds: number = SUPPORTED_TLDS.length;

  if (parts.length >= 2) {
    // Multi-segment query: e.g. "yemuel.it" or "yemuel.it.xyz"
    const lastPart = parts[parts.length - 1];
    const isSupportedLast = (SUPPORTED_TLDS as readonly string[]).includes(lastPart);

    if (parts.length >= 3 && isSupportedLast) {
      // e.g. "yemuel.it.xyz" -> prefix is "yemuel.it", tld is "xyz"
      const prefixRaw = parts.slice(0, parts.length - 1).join('.');
      const prefixJoined = prefixRaw.replace(/[^a-z0-9]/g, '');
      const prefixHyphen = prefixRaw.replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');

      candidates.push({ domain: `${prefixJoined}.${lastPart}`, tld: lastPart, tierCategory: 'exact', matchedPrefix: prefixRaw });
      candidates.push({ domain: `${prefixHyphen}.${lastPart}`, tld: lastPart, tierCategory: 'prefix', matchedPrefix: prefixRaw });

      // Add popular supported extensions with this prefix
      const coreTlds = ['xyz', 'com', 'store', 'site', 'online', 'tech', 'co', 'io', 'app', 'dev'].filter(t => t !== lastPart);
      for (const t of coreTlds) {
        candidates.push({ domain: `${prefixJoined}.${t}`, tld: t, tierCategory: 'prefix', matchedPrefix: prefixRaw });
        candidates.push({ domain: `${prefixHyphen}.${t}`, tld: t, tierCategory: 'prefix', matchedPrefix: prefixRaw });
      }
    } else {
      // e.g. "yemuel.it"
      const label = parts[0];
      const suffix = parts[1];
      const prefixString = `${label}.${suffix}`;
      const joinedPrefix = `${label}${suffix}`;
      const hyphenPrefix = `${label}-${suffix}`;

      // 1. Exact match for the typed domain
      candidates.push({
        domain: `${label}.${suffix}`,
        tld: suffix,
        tierCategory: 'exact',
        matchedPrefix: prefixString,
      });

      // 2. Prefix / compound combinations with our popular TLDs (e.g. yemuelit.xyz, yemuel-it.xyz, yemuelit.com)
      const popularTlds = ['xyz', 'com', 'site', 'online', 'store', 'tech', 'net', 'org', 'co', 'io', 'app', 'dev'];
      for (const t of popularTlds) {
        candidates.push({
          domain: `${joinedPrefix}.${t}`,
          tld: t,
          tierCategory: 'prefix',
          matchedPrefix: prefixString,
        });
        candidates.push({
          domain: `${hyphenPrefix}.${t}`,
          tld: t,
          tierCategory: 'prefix',
          matchedPrefix: prefixString,
        });
      }

      // 3. Alternative extensions for base brand (yemuel.xyz, yemuel.com, etc.)
      for (const t of popularTlds) {
        if (!candidates.some(c => c.domain === `${label}.${t}`)) {
          candidates.push({
            domain: `${label}.${t}`,
            tld: t,
            tierCategory: 'extension',
          });
        }
      }
    }

    // Deduplicate candidates by domain
    const seen = new Set<string>();
    candidates = candidates.filter(c => {
      if (seen.has(c.domain)) return false;
      seen.add(c.domain);
      return true;
    });

    const offset = Math.max(0, options?.offset || 0);
    const limit = Math.max(1, Math.min(10, options?.limit || 10));
    totalAvailableTlds = candidates.length;
    hasMore = offset + limit < candidates.length;
    nextOffset = hasMore ? offset + limit : null;
    candidates = candidates.slice(offset, offset + limit);
  } else {
    // Normal single-word label (e.g. "yemuel")
    const label = parts[0];
    const offset = Math.max(0, options?.offset || 0);
    const limit = Math.max(1, Math.min(10, options?.limit || 10));
    const tldsToCheck = (SUPPORTED_TLDS as readonly string[]).slice(offset, offset + limit);
    hasMore = offset + limit < SUPPORTED_TLDS.length;
    nextOffset = hasMore ? offset + limit : null;
    candidates = tldsToCheck.map(tld => ({
      domain: `${label}.${tld}`,
      tld,
      tierCategory: 'extension',
    }));
  }

  // Check if live Domain Name API is configured (either API Key or Username/Password)
  const dnaApiKey = process.env.DNA_API_KEY;
  const dnaResellerId = process.env.DNA_RESELLER_ID || 'e2087205-ac6f-d5c2-1edd-3a25248464f9';
  const dnaUsername = process.env.DNA_USERNAME;
  const dnaPassword = process.env.DNA_PASSWORD;

  // Load active dynamic pricing & scaled FX configuration (DB -> Memory -> Persistent Disk)
  const pricingConfig = await getDomainPricingConfig();

  // Track resolved results per domain so partial/errored registrar responses never get treated as "Taken"
  // or drop remaining TLDs — every unresolved domain cleanly falls back through the cascade below.
  const resolvedByDomain = new Map<string, DomainSearchResult>();

  if (dnaApiKey) {
    try {
      const searchPromises = candidates.map(async (c) => {
        try {
          const res = await fetch('https://api.domainresellerapi.com/api/v1/domains/search', {
            method: 'POST',
            cache: 'no-store',
            headers: {
              'Content-Type': 'application/json',
              'X-API-KEY': dnaApiKey,
              '__reseller': dnaResellerId,
            },
            body: JSON.stringify({ domainName: c.domain }),
            signal: AbortSignal.timeout(4500),
          });
          if (!res.ok) return null;
          const data = await res.json();
          if (!data || data.error || data.errors || data.success === false) {
            return null;
          }

          const rawStatus = String(
            data.info?.status ?? data.status ?? data.data?.status ?? ''
          )
            .trim()
            .toLowerCase();

          let available: boolean | null = null;
          if (AVAILABLE_STATUS_WORDS.has(rawStatus) || data.isAvailable === true) {
            available = true;
          } else if (TAKEN_STATUS_WORDS.has(rawStatus) || data.isAvailable === false) {
            available = false;
          }

          // Unrecognized/error status (e.g. "error" or missing field): let RDAP/DNS fallback decide cleanly
          if (available === null) {
            return null;
          }

          const parsedPrice = Number(data.info?.price ?? data.price);
          const wholesaleUsd =
            Number.isFinite(parsedPrice) && parsedPrice > 0
              ? parsedPrice
              : WHOLESALE_USD_PRICING[c.tld] || 10.0;

          return {
            domain: c.domain,
            tld: c.tld,
            available,
            pricing: available ? calculateNgnPricing(wholesaleUsd, c.tld, pricingConfig || undefined) : null,
            tierCategory: c.tierCategory,
            matchedPrefix: c.matchedPrefix,
          } as DomainSearchResult;
        } catch {
          return null;
        }
      });
      const settled = await Promise.all(searchPromises);
      for (const item of settled) {
        if (item) {
          resolvedByDomain.set(item.domain.toLowerCase(), item);
        }
      }
    } catch (err) {
      console.warn('[DomainResellerAPI] Live search error, falling back:', err);
    }
  }

  // Secondary registrar check for any candidates still unresolved if classic credentials exist
  const unresolvedAfterRest = candidates.filter(
    (c) => !resolvedByDomain.has(c.domain.toLowerCase())
  );

  if (unresolvedAfterRest.length > 0 && dnaUsername && dnaPassword) {
    try {
      const dnaRes = await fetch('https://api.domainnameapi.com/api/Domain/CheckAvailability', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          UserName: dnaUsername,
          Password: dnaPassword,
          DomainList: unresolvedAfterRest.map((c) => c.domain),
          Period: 1,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (dnaRes.ok) {
        const dnaData = await dnaRes.json();
        if (dnaData && Array.isArray(dnaData.data)) {
          dnaData.data.forEach((item: any, idx: number) => {
            const c = unresolvedAfterRest[idx];
            const domainName = String(item.DomainName || c?.domain || '').toLowerCase();
            if (!domainName) return;
            const tld = String(item.TLD || c?.tld || domainName.split('.').pop() || 'xyz').toLowerCase();
            const rawStatus = String(item.Status || '').trim().toLowerCase();

            let available: boolean | null = null;
            if (AVAILABLE_STATUS_WORDS.has(rawStatus) || item.IsAvailable === true) {
              available = true;
            } else if (TAKEN_STATUS_WORDS.has(rawStatus) || item.IsAvailable === false) {
              available = false;
            }
            if (available === null) return;

            const parsedPrice = Number(item.Price);
            const wholesaleUsd =
              Number.isFinite(parsedPrice) && parsedPrice > 0
                ? parsedPrice
                : WHOLESALE_USD_PRICING[tld] || 10.0;

            resolvedByDomain.set(domainName, {
              domain: item.DomainName || c?.domain || domainName,
              tld,
              available,
              pricing: available ? calculateNgnPricing(wholesaleUsd, tld, pricingConfig || undefined) : null,
              tierCategory: c?.tierCategory,
              matchedPrefix: c?.matchedPrefix,
            });
          });
        }
      }
    } catch (err) {
      console.warn('Domain Name API query failed, falling back to RDAP/DNS check:', err);
    }
  }

  // Fallback: Check authoritative RDAP / Cloudflare DoH concurrently for every remaining candidate
  const finalUnresolved = candidates.filter(
    (c) => !resolvedByDomain.has(c.domain.toLowerCase())
  );

  if (finalUnresolved.length > 0) {
    const fallbackResults = await Promise.all(
      finalUnresolved.map(async (c) => {
        const isTaken = await checkDnsRegistered(c.domain, c.tld);
        const available = !isTaken;
        const wholesaleUsd = WHOLESALE_USD_PRICING[c.tld] || 10.0;

        return {
          domain: c.domain,
          tld: c.tld,
          available,
          pricing: available ? calculateNgnPricing(wholesaleUsd, c.tld, pricingConfig || undefined) : null,
          tierCategory: c.tierCategory,
          matchedPrefix: c.matchedPrefix,
        } as DomainSearchResult;
      })
    );
    for (const item of fallbackResults) {
      resolvedByDomain.set(item.domain.toLowerCase(), item);
    }
  }

  const results: DomainSearchResult[] = candidates
    .map((c) => resolvedByDomain.get(c.domain.toLowerCase()))
    .filter((item): item is DomainSearchResult => Boolean(item));

  const response: any = results;
  response.hasMore = hasMore;
  response.nextOffset = nextOffset;
  response.totalAvailableTlds = totalAvailableTlds;
  return response;
}
