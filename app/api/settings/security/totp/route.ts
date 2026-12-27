import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser, verifyPassword } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
import { ensureActiveWorkspace, recordAuditEvent } from '@/lib/rbac/workspace';
import {
  buildOtpAuthUri,
  decryptTotpSecret,
  encryptTotpSecret,
  generateRecoveryCodes,
  generateTotpSecret,
  verifyAndConsumeRecoveryCode,
  verifyTotpCode,
} from '@/lib/auth/totp';

export const dynamic = 'force-dynamic';

const VerifySchema = z.object({
  code: z.string().trim().min(6).max(16),
});

const DisableSchema = z.object({
  password: z.string().min(1).optional(),
  code: z.string().trim().min(6).max(16).optional(),
});

async function logTotpEvent(userId: string, email: string, action: string, req: NextRequest) {
  const wsId = (await ensureActiveWorkspace(userId).catch(() => null))?.workspaceId || null;
  if (!wsId) return;
  await recordAuditEvent({
    workspaceId: wsId,
    actorType: 'user',
    actorId: userId,
    actorLabel: email,
    action,
    resourceType: 'user',
    resourceId: userId,
    ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
    userAgent: req.headers.get('user-agent'),
  }).catch(() => {});
}

export const GET = withProblemHandler('settings/security/totp GET', async () => {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const cred = await prisma.totpCredential.findUnique({
    where: { userId: user.id },
    select: { verifiedAt: true, recoveryCodesHashed: true, updatedAt: true },
  });

  return NextResponse.json({
    enabled: Boolean(cred?.verifiedAt),
    pending: Boolean(cred && !cred.verifiedAt),
    verifiedAt: cred?.verifiedAt ? cred.verifiedAt.toISOString() : null,
    recoveryCodesRemaining: cred?.verifiedAt ? cred.recoveryCodesHashed.length : 0,
  });
});

export const POST = withProblemHandler('settings/security/totp POST', async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const existing = await prisma.totpCredential.findUnique({
    where: { userId: user.id },
    select: { verifiedAt: true },
  });
  if (existing?.verifiedAt) {
    return problemResponse({
      code: 'conflict',
      detail: 'Two-factor authentication is already enabled. Disable it first to enroll a new device.',
    });
  }

  const secret = generateTotpSecret();
  const secretEncrypted = encryptTotpSecret(secret);
  const otpauthUri = buildOtpAuthUri({ secret, email: user.email, issuer: 'DynamicQR' });

  await prisma.totpCredential.upsert({
    where: { userId: user.id },
    update: { secretEncrypted, verifiedAt: null, recoveryCodesHashed: [] },
    create: { userId: user.id, secretEncrypted, verifiedAt: null, recoveryCodesHashed: [] },
  });

  await logTotpEvent(user.id, user.email, 'security.totp_enroll_started', req);

  return NextResponse.json({ secret, otpauthUri });
});

export const PUT = withProblemHandler('settings/security/totp PUT', async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const raw = await req.json().catch(() => null);
  const parsed = VerifySchema.safeParse(raw);
  if (!parsed.success) {
    return problemResponse({
      code: 'validation_error',
      detail: 'Enter the 6-digit verification code from your authenticator app.',
    });
  }

  const cred = await prisma.totpCredential.findUnique({ where: { userId: user.id } });
  if (!cred) {
    return problemResponse({
      code: 'not_found',
      detail: 'Start 2FA setup first to generate your secret key.',
    });
  }

  let secret = '';
  try {
    secret = decryptTotpSecret(cred.secretEncrypted);
  } catch {
    return problemResponse({
      code: 'internal_error',
      detail: 'Could not read pending 2FA secret. Restart setup to try again.',
    });
  }

  if (!verifyTotpCode(secret, parsed.data.code)) {
    return problemResponse({
      code: 'validation_error',
      detail: 'Invalid 6-digit code. Check your authenticator app time and try again.',
    });
  }

  const { plaintext, hashed } = generateRecoveryCodes(8);
  const verifiedAt = new Date();
  await prisma.totpCredential.update({
    where: { userId: user.id },
    data: { verifiedAt, recoveryCodesHashed: hashed },
  });

  await logTotpEvent(user.id, user.email, 'security.totp_enabled', req);

  return NextResponse.json({
    enabled: true,
    verifiedAt: verifiedAt.toISOString(),
    recoveryCodes: plaintext,
    recoveryCodesRemaining: hashed.length,
  });
});

export const DELETE = withProblemHandler('settings/security/totp DELETE', async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const raw = await req.json().catch(() => ({}));
  const parsed = DisableSchema.safeParse(raw);
  if (!parsed.success || (!parsed.data.password && !parsed.data.code)) {
    return problemResponse({
      code: 'validation_error',
      detail: 'Enter your account password or a 6-digit authenticator / recovery code to disable 2FA.',
    });
  }

  const [cred, dbUser] = await Promise.all([
    prisma.totpCredential.findUnique({ where: { userId: user.id } }),
    prisma.user.findUnique({ where: { id: user.id }, select: { password: true } }),
  ]);
  if (!cred) {
    return NextResponse.json({ enabled: false, recoveryCodesRemaining: 0 });
  }

  let verified = false;
  if (parsed.data.password && dbUser?.password) {
    verified = await verifyPassword(parsed.data.password, dbUser.password);
  }
  if (!verified && parsed.data.code) {
    try {
      const secret = decryptTotpSecret(cred.secretEncrypted);
      if (verifyTotpCode(secret, parsed.data.code)) {
        verified = true;
      } else {
        const rc = verifyAndConsumeRecoveryCode(parsed.data.code, cred.recoveryCodesHashed);
        if (rc.matched) verified = true;
      }
    } catch {
      verified = false;
    }
  }

  if (!verified) {
    return problemResponse({
      code: 'forbidden',
      title: 'Verification failed',
      detail: 'Password or authenticator code did not match.',
    });
  }

  await prisma.totpCredential.delete({ where: { userId: user.id } });
  await logTotpEvent(user.id, user.email, 'security.totp_disabled', req);

  return NextResponse.json({ enabled: false, recoveryCodesRemaining: 0 });
});
