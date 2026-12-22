// lib/anon/deviceStore.ts — Browser localStorage persistence for device-created anonymous links

export const ANON_TOKEN_HEADER = 'x-dqr-anon-token';
const STORAGE_TOKEN_KEY = 'dqr_anon_device_token';

export function getStoredAnonToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_TOKEN_KEY);
    return raw && raw.includes('.') ? raw : null;
  } catch {
    return null;
  }
}

export function saveStoredAnonToken(token?: string | null): void {
  if (typeof window === 'undefined' || !token || !token.includes('.')) return;
  try {
    window.localStorage.setItem(STORAGE_TOKEN_KEY, token);
  } catch {
    // Storage quota or private mode
  }
}

export function clearStoredAnonDevice(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_TOKEN_KEY);
  } catch {
    // ignore
  }
}

export function buildAnonHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  const token = getStoredAnonToken();
  if (token) {
    headers[ANON_TOKEN_HEADER] = token;
  }
  return headers;
}
