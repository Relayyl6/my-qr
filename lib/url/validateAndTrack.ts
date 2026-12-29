/**
 * Shared URL validator, normalizer, UTM tracking applier, and CSV-injection guard
 * (Workstreams M3, P4, Q6).
 */

export interface TrackingParams {
  source?: string;
  medium?: string;
  campaign?: string;
  term?: string;
  content?: string;
}

export interface LinkRecordOg {
  title?: string;
  description?: string;
  image?: string;
}

export interface LinkRecordTracking {
  params: TrackingParams;
  conflictPolicy: 'keep_existing' | 'overwrite';
  og?: LinkRecordOg;
}

const BLOCKED_SHORTENER_HOSTS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'buff.ly',
  'cutt.ly',
  'rb.gy',
  'rebrand.ly',
  'shorturl.at',
]);

const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /\.localhost$/i,
  /\.local$/i,
  /\.internal$/i,
  /^0\./,
  /^127\./,
  /^10\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, // 100.64.0.0/10 CGNAT / metadata
  /^192\.168\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^198\.(18|19)\./, // 198.18.0.0/15 benchmarking
  /^(22[4-9]|23\d|24\d|25[0-5])\./, // multicast & reserved
  /^\[?::\]?$/,
  /^\[?::1\]?$/,
  /^\[?f[cd][0-9a-f]{2}:/i, // IPv6 ULA fc00::/7
  /^\[?fe[89ab][0-9a-f]:/i, // IPv6 link-local fe80::/10
  /^\[?::ffff:/i, // IPv4-mapped IPv6
];

const SAFE_UTM_VALUE_REGEX = /^[a-zA-Z0-9_.+~-]+$/;

export type UrlValidationResult =
  | { ok: true; url: string; normalizedUrl: string; warnings: string[] }
  | { ok: false; code: 'invalid_url' | 'unsafe_scheme' | 'private_host' | 'redirect_loop' | 'blocked_shortener'; message: string };

export function validateDestinationUrl(
  rawInput: string,
  options?: { ownHosts?: string[]; allowShorteners?: boolean }
): UrlValidationResult {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed || trimmed.length > 2048 || /[\r\n\0]/.test(trimmed)) {
    return {
      ok: false,
      code: 'invalid_url',
      message: 'Enter a valid link starting with http:// or https://',
    };
  }

  const warnings: string[] = [];
  let candidate = trimmed;

  // Reject explicit dangerous schemes before auto-prefixing
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/i.test(candidate) && !/^https?:\/\//i.test(candidate)) {
    return {
      ok: false,
      code: 'unsafe_scheme',
      message: 'Only http:// and https:// links are allowed.',
    };
  }

  if (!/^https?:\/\//i.test(candidate)) {
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(candidate)) {
      candidate = `https://${candidate}`;
      warnings.push('Added https:// automatically.');
    } else {
      return {
        ok: false,
        code: 'invalid_url',
        message: 'Enter a valid link starting with http:// or https://',
      };
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      ok: false,
      code: 'invalid_url',
      message: 'Enter a valid link starting with http:// or https://',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      ok: false,
      code: 'unsafe_scheme',
      message: 'Only http:// and https:// links are allowed.',
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/\.+$/, '');
  const isIpv4CompatIpv6 = /^\[::(?:ffff:)?[0-9a-f:.]+\]$/i.test(host);
  if (!host || !host.includes('.') || isIpv4CompatIpv6 || PRIVATE_HOST_PATTERNS.some((re) => re.test(host))) {
    return {
      ok: false,
      code: 'private_host',
      message: 'Internal, localhost, or private IP destinations are not allowed.',
    };
  }

  if (host.startsWith('xn--') || host.includes('.xn--')) {
    warnings.push('Internationalized (punycode) domain detected — double-check spelling.');
  }

  const ownHosts = (options?.ownHosts || ['my-qr-sandy.vercel.app', 'dynamicqr.co']).map((h) =>
    h.toLowerCase().replace(/\.+$/, '')
  );
  if (ownHosts.includes(host)) {
    return {
      ok: false,
      code: 'redirect_loop',
      message: 'Destination cannot point back to a DynamicQR short host (redirect loop).',
    };
  }

  if (!options?.allowShorteners && BLOCKED_SHORTENER_HOSTS.has(host)) {
    return {
      ok: false,
      code: 'blocked_shortener',
      message: 'Nested third-party URL shorteners are blocked for safety.',
    };
  }

  // Normalized canonical form for deduplication
  parsed.hostname = host;
  if ((parsed.protocol === 'https:' && parsed.port === '443') || (parsed.protocol === 'http:' && parsed.port === '80')) {
    parsed.port = '';
  }
  const normalizedUrl = parsed.toString().replace(/\/$/, '');

  return { ok: true, url: parsed.toString(), normalizedUrl, warnings };
}

export function sanitizeTrackingValue(raw?: string): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.replace(/[\r\n\0]/g, '').trim().slice(0, 100);
  if (!cleaned) return undefined;
  return cleaned;
}

export function isValidTrackingValue(raw: string): boolean {
  return raw.length <= 100 && SAFE_UTM_VALUE_REGEX.test(raw);
}

/**
 * Pure UTM tracking applier (Workstream P4).
 * Preserves existing query params and URL hash fragments; honors `keep_existing` vs `overwrite`.
 */
export function applyTracking(destinationUrl: string, tracking?: LinkRecordTracking | null): string {
  if (!tracking || !tracking.params) return destinationUrl;
  let parsed: URL;
  try {
    parsed = new URL(destinationUrl);
  } catch {
    return destinationUrl;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return destinationUrl;
  }

  const entries: Array<[string, string | undefined]> = [
    ['utm_source', sanitizeTrackingValue(tracking.params.source)],
    ['utm_medium', sanitizeTrackingValue(tracking.params.medium)],
    ['utm_campaign', sanitizeTrackingValue(tracking.params.campaign)],
    ['utm_term', sanitizeTrackingValue(tracking.params.term)],
    ['utm_content', sanitizeTrackingValue(tracking.params.content)],
  ];

  for (const [key, val] of entries) {
    if (!val) continue;
    if (tracking.conflictPolicy === 'keep_existing' && parsed.searchParams.has(key)) {
      continue;
    }
    parsed.searchParams.set(key, val);
  }

  return parsed.toString();
}

/**
 * Prevents spreadsheet formula injection (CSV injection) on exported cells (Workstream M3).
 */
export function escapeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
