// lib/anon/quickCreate.ts — Anonymous Quick-Create session & quota helpers (Workstream Q)
import crypto from 'node:crypto';
import { ENTITLEMENTS } from '@/lib/entitlements';

export const ANON_COOKIE_NAME = 'dqr_anon_sid';
export const ANON_TOKEN_HEADER = 'x-dqr-anon-token';
export const ANON_MAX_LIVE_LINKS = ENTITLEMENTS.anonymous.links_total ?? 5;
export const ANON_SESSION_TTL_DAYS = 14;
export const ANON_LINK_TTL_DAYS = 30;

export function hashAnonSecret(sessionId: string): string {
  return crypto.createHash('sha256').update(sessionId).digest('hex');
}

function getSigningSecret(): string {
  const secret =
    process.env.SESSION_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Missing SESSION_SECRET or AUTH_SECRET for anonymous session signing.');
    }
    return 'dqr-anon-dev-secret-change-me';
  }
  return secret;
}

export function createAnonSessionToken(sessionId?: string): { sessionId: string; signedToken: string } {
  const sid = sessionId || crypto.randomBytes(16).toString('hex');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(sid)
    .digest('base64url');
  return { sessionId: sid, signedToken: `${sid}.${sig}` };
}

export function verifyAnonSessionToken(token?: string | null): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [sid, sig] = parts;
  if (!/^[a-f0-9]{16,64}$/i.test(sid) || !sig) return null;

  const expected = crypto
    .createHmac('sha256', getSigningSecret())
    .update(sid)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  return sid;
}

export function canAnonCreateAnotherLink(currentLiveCount: number): {
  allowed: boolean;
  remaining: number;
  limit: number;
} {
  const safeCount = Math.max(0, Math.floor(currentLiveCount));
  const remaining = Math.max(0, ANON_MAX_LIVE_LINKS - safeCount);
  return {
    allowed: safeCount < ANON_MAX_LIVE_LINKS,
    remaining,
    limit: ANON_MAX_LIVE_LINKS,
  };
}

/**
 * Resolves a verified anonymous session from either the HttpOnly cookie or the
 * device-persisted `x-dqr-anon-token` header (so links created on the same device
 * persist across localhost, restarts, or cookie resets).
 */
export function resolveAnonTokenFromHeadersAndCookies(input: {
  cookieToken?: string | null;
  headerToken?: string | null;
  bodyToken?: string | null;
}): { sessionId: string | null; signedToken: string | null; fromCookie: boolean } {
  const cookieSid = verifyAnonSessionToken(input.cookieToken);
  if (cookieSid && input.cookieToken) {
    return { sessionId: cookieSid, signedToken: input.cookieToken, fromCookie: true };
  }
  const headerSid = verifyAnonSessionToken(input.headerToken);
  if (headerSid && input.headerToken) {
    return { sessionId: headerSid, signedToken: input.headerToken, fromCookie: false };
  }
  const bodySid = verifyAnonSessionToken(input.bodyToken);
  if (bodySid && input.bodyToken) {
    return { sessionId: bodySid, signedToken: input.bodyToken, fromCookie: false };
  }
  return { sessionId: null, signedToken: null, fromCookie: false };
}

export function shouldUseSecureAnonCookie(req: { headers: { get(name: string): string | null }; url?: string }): boolean {
  const proto = req.headers.get('x-forwarded-proto');
  if (proto) return proto.split(',')[0].trim() === 'https';
  const host = (req.headers.get('host') || '').toLowerCase();
  if (host.startsWith('localhost') || host.startsWith('127.0.0.1') || host.startsWith('[::1]')) {
    return false;
  }
  if (req.url) {
    try {
      return new URL(req.url).protocol === 'https:';
    } catch {
      // fall through
    }
  }
  return process.env.VERCEL === '1';
}
