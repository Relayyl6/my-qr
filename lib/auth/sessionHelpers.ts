// lib/auth/sessionHelpers.ts — Shared session parsing & HMAC-salted IP hashing helpers
import crypto from 'node:crypto';

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function hashClientIp(ip: string): string | null {
  const clean = ip.trim();
  if (!clean) return null;
  const secret =
    process.env.AUTH_SECRET ||
    process.env.SESSION_SECRET ||
    'dynamic-qr-dev-only-ip-salt';
  return crypto.createHmac('sha256', secret).update(clean).digest('hex').slice(0, 24);
}

export function parseDeviceLabel(ua: string): string {
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Browser';
  const os = /Windows/.test(ua)
    ? 'Windows'
    : /Mac OS X/.test(ua)
      ? 'macOS'
      : /Android/.test(ua)
        ? 'Android'
        : /iPhone|iPad/.test(ua)
          ? 'iOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'Device';
  return `${browser} on ${os}`;
}
