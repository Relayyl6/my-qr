import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { APP_URL } from '@/lib/config';
import { signPasswordResetToken } from '@/lib/auth/passwordReset';
import { sendEmail, renderEmailLayout, escapeEmailHtml } from '@/lib/email/send';
import { problemResponse } from '@/lib/api/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

const ForgotSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

export const POST = withProblemHandler('auth/forgot-password POST', async (req: NextRequest) => {
  const json = await req.json().catch(() => null);
  const parsed = ForgotSchema.safeParse(json);
  if (!parsed.success) {
    return problemResponse({
      code: 'validation_error',
      detail: parsed.error.issues[0]?.message || 'Enter a valid email address.',
    });
  }

  const email = parsed.data.email.toLowerCase();

  // Always return a generic OK response to avoid leaking whether an account exists
  const genericOk = () =>
    NextResponse.json({
      ok: true,
      message: 'If an account matches that email, we have sent a password reset link (expires in 30 minutes).',
    });

  // Soft 60-second cooldown per email
  const cooldownKey = `pw_reset_cd_${email}`;
  const recent = await prisma.aiCache.findUnique({ where: { key: cooldownKey } }).catch(() => null);
  if (recent && recent.expiresAt.getTime() > Date.now()) {
    return genericOk();
  }

  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
    select: { id: true, email: true, name: true, password: true, isDeactivated: true },
  });

  if (!user || user.isDeactivated) {
    return genericOk();
  }

  await prisma.aiCache
    .upsert({
      where: { key: cooldownKey },
      create: { key: cooldownKey, value: { sent: true }, expiresAt: new Date(Date.now() + 60_000) },
      update: { expiresAt: new Date(Date.now() + 60_000) },
    })
    .catch(() => {});

  const token = signPasswordResetToken({
    userId: user.id,
    email: user.email,
    passwordHash: user.password,
    ttlSeconds: 1800,
  });
  const resetUrl = `${APP_URL.replace(/\/+$/, '')}/reset-password?token=${encodeURIComponent(token)}`;
  const safeName = escapeEmailHtml(user.name || user.email.split('@')[0]);

  const html = renderEmailLayout({
    title: 'Reset your DynamicQR password',
    preheader: 'Use this single-use link to choose a new password (expires in 30 minutes).',
    bodyHtml: `
      <p style="margin:0 0 14px;color:#11140F;font-size:15px;">Hi ${safeName},</p>
      <p style="margin:0 0 18px;color:#3F463B;font-size:14px;line-height:1.6;">
        We received a request to reset the password for your DynamicQR account (<strong>${escapeEmailHtml(user.email)}</strong>).
        Click the button below to choose a new password. This link works once and expires in 30 minutes.
      </p>
      <p style="margin:18px 0 0;color:#6B7266;font-size:12px;line-height:1.5;">
        If you did not request this reset, you can safely ignore this email — your password has not changed.
      </p>
    `,
    ctaLabel: 'Reset Password',
    ctaUrl: resetUrl,
    footerHtml: `You received this security email because a password reset was requested for ${escapeEmailHtml(user.email)}.`,
  });

  await sendEmail({
    to: user.email,
    subject: 'Reset your DynamicQR password',
    html,
  }).catch((err) => console.error('[forgot-password email]', err));

  return genericOk();
});
