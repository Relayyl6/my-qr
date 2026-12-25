import crypto from 'node:crypto';

const DEV_FALLBACK_SECRET = 'dynamic-qr-dev-only-session-secret-not-for-prod-32c';

function getResetSecret(): string {
  const envSecret = (process.env.AUTH_SECRET || process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= 16) return `pwreset:${envSecret}`;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('AUTH_SECRET (min 16 chars) is required in production.');
  }
  return `pwreset:${DEV_FALLBACK_SECRET}`;
}

export function passwordFingerprint(passwordHash: string): string {
  return crypto.createHash('sha256').update(passwordHash).digest('hex').slice(0, 16);
}

interface ResetPayload {
  uid: string;
  em: string;
  fp: string;
  exp: number;
}

export function signPasswordResetToken(input: {
  userId: string;
  email: string;
  passwordHash: string;
  ttlSeconds?: number;
}): string {
  const payload: ResetPayload = {
    uid: input.userId,
    em: input.email.trim().toLowerCase(),
    fp: passwordFingerprint(input.passwordHash),
    exp: Math.floor(Date.now() / 1000) + (input.ttlSeconds ?? 1800),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getResetSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyPasswordResetToken(token: string): ResetPayload | null {
  if (!token || typeof token !== 'string') return null;
  const dot = token.indexOf('.');
  if (dot <= 0 || dot !== token.lastIndexOf('.')) return null;

  const encoded = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!encoded || !sig) return null;

  const expected = crypto
    .createHmac('sha256', getResetSecret())
    .update(encoded)
    .digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as ResetPayload;
    if (
      !parsed ||
      typeof parsed.uid !== 'string' ||
      typeof parsed.em !== 'string' ||
      typeof parsed.fp !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (parsed.exp <= Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}
