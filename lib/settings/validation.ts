// lib/settings/validation.ts — Shared validation helpers for Settings & Profile routes
export const SUPPORTED_LANGUAGES = ['en', 'fr', 'es', 'pt', 'de', 'ar'] as const;

export const COMMON_TIMEZONES = [
  'Africa/Lagos',
  'Africa/Accra',
  'Africa/Nairobi',
  'Africa/Johannesburg',
  'Africa/Cairo',
  'UTC',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'America/Sao_Paulo',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
] as const;

let cachedSupportedTimezones: Set<string> | null = null;

export function isValidIanaTimezone(tz: string): boolean {
  const clean = tz.trim();
  if (!clean || clean.length > 64) return false;
  if (!cachedSupportedTimezones) {
    try {
      const intl = Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] };
      cachedSupportedTimezones = new Set(
        typeof intl.supportedValuesOf === 'function'
          ? [...intl.supportedValuesOf('timeZone'), 'UTC']
          : [...COMMON_TIMEZONES]
      );
    } catch {
      cachedSupportedTimezones = new Set([...COMMON_TIMEZONES]);
    }
  }
  return cachedSupportedTimezones.has(clean);
}

export function isSafeAvatarUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.length > 300_000) return false;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
