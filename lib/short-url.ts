/**
 * Single Short-URL Builder & CSPRNG Base62 Slug Engine (Workstream R).
 * Every UI, QR payload, email, and export calls `formatShortUrl()`.
 */

import { randomBytes } from 'crypto';
import { APP_URL } from './config';
import { isReservedRootSlug } from './short-url-reserved';

const BASE62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const BASE62_LEN = BASE62.length; // 62
// Rejection-sampling ceiling: largest multiple of 62 <= 256 is 248 (62 * 4)
const REJECTION_LIMIT = 248;

export const CUSTOM_BACKHALF_REGEX = /^[a-z0-9](?:[a-z0-9_-]{1,38}[a-z0-9])?$/;

export function foldSlug(code: string): string {
  return String(code || '').trim().toLowerCase();
}

/**
 * Generates an unbiased CSPRNG Base62 code using rejection sampling (zero modulo bias).
 * Default length is 5 (62^5 ≈ 916M combinations); callers may pass 6 when growth threshold is hit.
 */
export function generateBase62Code(length: number = 5): string {
  const targetLen = Math.max(5, Math.min(12, Math.floor(length)));
  let attempts = 0;

  while (attempts < 16) {
    attempts++;
    let out = '';
    while (out.length < targetLen) {
      const buf = randomBytes(targetLen * 2);
      for (let i = 0; i < buf.length && out.length < targetLen; i++) {
        const byte = buf[i];
        if (byte < REJECTION_LIMIT) {
          out += BASE62[byte % BASE62_LEN];
        }
      }
    }
    if (!isReservedRootSlug(out)) {
      return out;
    }
  }

  return `${BASE62[10]}${randomBytes(4).toString('hex').slice(0, targetLen - 1)}`;
}

export function validateCustomBackHalf(raw: string):
  | { ok: true; code: string; slugFold: string }
  | { ok: false; reason: 'invalid_format' | 'reserved'; message: string } {
  const normalized = String(raw || '').trim().toLowerCase();
  if (normalized.length < 3 || normalized.length > 40 || !CUSTOM_BACKHALF_REGEX.test(normalized)) {
    return {
      ok: false,
      reason: 'invalid_format',
      message: 'Custom back-half must be 3–40 lowercase letters, digits, hyphens, or underscores (no leading/trailing hyphen).',
    };
  }
  if (isReservedRootSlug(normalized)) {
    return {
      ok: false,
      reason: 'reserved',
      message: `'${normalized}' is a reserved system route. Please choose another back-half.`,
    };
  }
  return { ok: true, code: normalized, slugFold: normalized };
}

export interface ShortUrlInput {
  code?: string;
  shortCode?: string;
  slug?: string;
  rootAllowed?: boolean;
  legacyPrefix?: 'id' | 's';
  customDomain?: string | null;
}

export interface FormatShortUrlOptions {
  withProtocol?: boolean;
  domain?: string | null;
}

export function getShortDomainHost(): string {
  const configured = (process.env.NEXT_PUBLIC_SHORT_DOMAIN || process.env.SHORT_DOMAIN || '').trim();
  if (configured) {
    return configured.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  }
  try {
    return new URL(APP_URL).host;
  } catch {
    return 'localhost:3000';
  }
}

/**
 * Canonical short URL builder (Workstream R3).
 * Produces `https://{host}/{code}` (root-level, zero path prefix) unless `rootAllowed === false`.
 */
export function formatShortUrl(
  link: ShortUrlInput,
  options?: FormatShortUrlOptions
): string {
  const code = String(link.code || link.shortCode || link.slug || '').trim();
  const withProtocol = options?.withProtocol !== false;
  const host = (options?.domain || link.customDomain || getShortDomainHost())
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');

  const protocol = host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http://' : 'https://';
  const pathPart =
    link.rootAllowed === false
      ? `/${link.legacyPrefix || 's'}/${code}`
      : `/${code}`;

  return withProtocol ? `${protocol}${host}${pathPart}` : `${host}${pathPart}`;
}
