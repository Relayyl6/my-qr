import { cookies, headers } from 'next/headers';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma } from './prisma';
import { hashClientIp, hashSessionToken, parseDeviceLabel } from './auth/sessionHelpers';

const COOKIE_NAME = 'qr_session';
const DEV_FALLBACK_SECRET = 'dynamic-qr-dev-only-session-secret-not-for-prod-32c';

export function hasConfiguredAuthSecret(): boolean {
  const envSecret = (process.env.AUTH_SECRET || process.env.SESSION_SECRET || '').trim();
  return envSecret.length >= 16;
}

function getAuthSecret(): string {
  const envSecret = (process.env.AUTH_SECRET || process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= 16) {
    return envSecret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('AUTH_SECRET (min 16 chars) is required in production.');
  }
  return DEV_FALLBACK_SECRET;
}

function shouldUseSecureCookie(): boolean {
  if (process.env.VERCEL === '1') return true;
  try {
    const hdrs = headers();
    const proto = hdrs.get('x-forwarded-proto');
    if (proto) return proto.split(',')[0].trim() === 'https';
    const host = hdrs.get('host') || '';
    if (host.startsWith('localhost') || host.startsWith('127.0.0.1')) return false;
  } catch {
    // Fallback when called outside request header context
  }
  return process.env.NODE_ENV === 'production';
}

function sign(value: string): string {
  const signature = crypto.createHmac('sha256', getAuthSecret()).update(value).digest('base64url');
  return `${value}.${signature}`;
}

function verify(signedValue: string): string | null {
  const lastDot = signedValue.lastIndexOf('.');
  if (lastDot <= 0) return null;
  const value = signedValue.slice(0, lastDot);
  const signature = signedValue.slice(lastDot + 1);
  if (!value || !signature) return null;
  const expected = crypto.createHmac('sha256', getAuthSecret()).update(value).digest('base64url');
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (crypto.timingSafeEqual(sigBuf, expBuf)) {
    // Support both new `${userId}.${jti}` and legacy `${userId}` payloads
    const userId = value.includes('.') ? value.split('.')[0] : value;
    return userId || null;
  }
  return null;
}

export function isPlatformAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (!adminEmail) return false;
  return email.trim().toLowerCase() === adminEmail;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSession(userId: string): Promise<void> {
  const cookieStore = cookies();
  // Unique random jti per login so multi-device sessions & revocation work independently
  const jti = crypto.randomBytes(16).toString('base64url');
  const token = sign(`${userId}.${jti}`);
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: shouldUseSecureCookie(),
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
  try {
    await prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: new Date() },
    });
  } catch {
    // Non-fatal if column isn't generated yet during rolling update
  }
  try {
    const hdrs = headers();
    const ua = (hdrs.get('user-agent') || '').slice(0, 240);
    const ip = hdrs.get('x-forwarded-for')?.split(',')[0]?.trim() || hdrs.get('x-real-ip') || '';
    const tokenHash = hashSessionToken(token);
    const ipHash = hashClientIp(ip);
    await prisma.userSession.create({
      data: {
        userId,
        tokenHash,
        deviceLabel: parseDeviceLabel(ua),
        ipHash,
        userAgent: ua || null,
        expiresAt: new Date(Date.now() + 60 * 60 * 24 * 30 * 1000),
      },
    });
  } catch {
    // Non-fatal session telemetry write
  }
}

export async function destroySession(): Promise<void> {
  const cookieStore = cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (token) {
    try {
      await prisma.userSession.updateMany({
        where: { tokenHash: hashSessionToken(token), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    } catch {
      // Non-fatal if session row does not exist
    }
  }
  cookieStore.delete(COOKIE_NAME);
}

export async function getSessionUserId(): Promise<string | null> {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;
    const userId = verify(token);
    if (!userId) return null;
    const sessionRow = await prisma.userSession
      .findUnique({
        where: { tokenHash: hashSessionToken(token) },
        select: { revokedAt: true, expiresAt: true },
      })
      .catch(() => null);
    if (sessionRow && (sessionRow.revokedAt || sessionRow.expiresAt.getTime() <= Date.now())) {
      return null;
    }
    const user = await prisma.user
      .findUnique({ where: { id: userId }, select: { isDeactivated: true } })
      .catch(() => null);
    if (!user || user.isDeactivated) return null;
    return userId;
  } catch {
    return null;
  }
}

export async function getCurrentUser() {
  let rawToken: string | undefined;
  try {
    rawToken = cookies().get(COOKIE_NAME)?.value;
  } catch {
    return null;
  }
  if (!rawToken) return null;
  const userId = verify(rawToken);
  if (!userId) return null;
  const tokenHash = hashSessionToken(rawToken);

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      // Enforce DB-backed session revocation when a UserSession row exists
      const sessionRow = await prisma.userSession
        .findUnique({
          where: { tokenHash },
          select: { revokedAt: true, expiresAt: true },
        })
        .catch(() => null);
      if (sessionRow) {
        if (sessionRow.revokedAt || sessionRow.expiresAt.getTime() <= Date.now()) {
          return null;
        }
      }

      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          name: true,
          tier: true,
          stripeCustomerId: true,
          isDeactivated: true,
          activeWorkspaceId: true,
          avatarUrl: true,
        },
      });
      if (user) {
        if (user.isDeactivated) {
          return null;
        }
        if (isPlatformAdminEmail(user.email)) {
          user.tier = 'ultra';
        }
        if (user.avatarUrl) {
          return user;
        }
        try {
          const avatarRecord = await prisma.aiCache.findUnique({
            where: { key: `user_avatar_${user.id}` },
          });
          const legacyAvatarUrl = (avatarRecord?.value as { avatarUrl?: string } | null)?.avatarUrl || null;
          return { ...user, avatarUrl: legacyAvatarUrl };
        } catch {
          return { ...user, avatarUrl: null };
        }
      }
      return user;
    } catch (error: unknown) {
      const err = error as { code?: string; message?: string };
      const msg = String(err?.message || '');
      const isTransientConn =
        attempt === 0 &&
        (err?.code === 'P1017' ||
          err?.code === 'P1001' ||
          err?.code === 'P2024' ||
          msg.includes('closed the connection') ||
          msg.includes('ConnectionReset') ||
          msg.includes("Can't reach database") ||
          msg.includes('Timed out fetching a new connection'));
      if (isTransientConn) {
        await new Promise((r) => setTimeout(r, 250));
        continue;
      }
      return null;
    }
  }
  return null;
}
