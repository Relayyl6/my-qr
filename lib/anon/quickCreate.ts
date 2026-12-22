// lib/anon/quickCreate.ts — Anonymous Quick-Create session & quota helpers (Workstream Q)
import crypto from 'node:crypto';
import { ENTITLEMENTS } from '@/lib/entitlements';

export const ANON_COOKIE_NAME = 'dqr_anon_sid';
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
