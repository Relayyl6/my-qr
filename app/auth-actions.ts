'use server';

import { z } from 'zod';
import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import { hashPassword, verifyPassword, createSession, destroySession, hasConfiguredAuthSecret } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { sendEmail, buildWelcomeEmailHtml } from '@/lib/email/send';

const authSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(72, 'Password must be 72 characters or fewer'),
  name: z.string().trim().max(80).optional(),
});

export type AuthState = {
  success?: boolean;
  code?: 'EMAIL_EXISTS' | 'ACCOUNT_DEACTIVATED';
  email?: string;
  errors?: {
    email?: string[];
    password?: string[];
    name?: string[];
  };
  message?: string;
};

export async function signUp(prevState: AuthState, formData: FormData): Promise<AuthState> {
  const email = (formData.get('email') as string)?.trim().toLowerCase();
  const password = formData.get('password') as string;
  const name = (formData.get('name') as string)?.trim();

  const validated = authSchema.safeParse({ email, password, name });
  if (!validated.success) {
    return { errors: validated.error.flatten().fieldErrors };
  }

  try {
    if (process.env.NODE_ENV === 'production' && !hasConfiguredAuthSecret()) {
      console.error('[signUp Error]: AUTH_SECRET (min 16 chars) is missing in production environment.');
      return { message: 'Sign-up is temporarily unavailable (server session secret is not configured).' };
    }

    const existing = await prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: { id: true, email: true, isDeactivated: true },
    });
    if (existing) {
      if (existing.isDeactivated) {
        return {
          code: 'ACCOUNT_DEACTIVATED',
          email: existing.email,
          message: 'An account with this email already exists and is deactivated. Enter your password on Log in to continue.',
          errors: { email: ['Account already exists (deactivated)'] },
        };
      }
      return {
        code: 'EMAIL_EXISTS',
        email: existing.email,
        message: 'An account with this email already exists. Enter your password to sign in.',
        errors: { email: ['An account with this email already exists'] },
      };
    }

    const hashedPassword = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name: name || null,
        tier: 'free',
      },
    });

    // Automatically enroll user in platform's own mailing list
    await prisma.newsletterSubscriber.upsert({
      where: { email },
      create: {
        email,
        firstName: name || null,
        status: 'active',
        source: 'signup',
        token: crypto.randomBytes(24).toString('hex'),
        consentAt: new Date(),
        confirmedAt: new Date(),
      },
      update: {
        status: 'active',
        firstName: name || undefined,
        confirmedAt: new Date(),
      },
    }).catch((err) => console.error('[Platform Mailing List Auto-Enroll Error]:', err));

    // Send registration confirmation email once on signup
    sendEmail({
      to: email,
      subject: 'Welcome to DynamicQR — Your account is ready',
      html: buildWelcomeEmailHtml({
        email,
        name: user.name || undefined,
      }),
    }).catch((err) => console.error('[Registration Email Error]:', err));

    await createSession(user.id);
    revalidatePath('/');
    return { success: true };
  } catch (error) {
    console.error('[signUp Error]:', error instanceof Error ? error.message : error);
    return { message: 'Failed to create account. Please try again.' };
  }
}

export async function signIn(prevState: AuthState, formData: FormData): Promise<AuthState> {
  const email = (formData.get('email') as string)?.trim().toLowerCase();
  const password = formData.get('password') as string;

  if (!email || !password) {
    return { message: 'Please enter both email and password.' };
  }

  try {
    if (process.env.NODE_ENV === 'production' && !hasConfiguredAuthSecret()) {
      console.error('[signIn Error]: AUTH_SECRET (min 16 chars) is missing in production environment.');
      return { message: 'Sign-in is temporarily unavailable (server session secret is not configured).' };
    }

    const user = await prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
    });
    if (!user) {
      return { message: 'Invalid email or password.' };
    }

    const isValid = await verifyPassword(password, user.password);
    if (!isValid) {
      return { message: 'Invalid email or password.' };
    }

    if (user.isDeactivated) {
      return { message: 'This account is currently deactivated. Please reactivate it to continue.' };
    }

    await createSession(user.id);
    revalidatePath('/');
    return { success: true };
  } catch (error) {
    console.error('[signIn Error]:', error instanceof Error ? error.message : error);
    const msg = error instanceof Error ? error.message : '';
    if (msg.includes('AUTH_SECRET')) {
      return { message: 'Sign-in is temporarily unavailable (server session secret is not configured).' };
    }
    return { message: 'Failed to sign in. Please try again.' };
  }
}

export async function signOut(): Promise<void> {
  await destroySession();
  revalidatePath('/');
}

export async function deactivateSelfAccount(confirmationText: string): Promise<{ success?: boolean; error?: string }> {
  if (confirmationText.trim().toUpperCase() !== 'DEACTIVATE') {
    return { error: 'Please type "DEACTIVATE" exactly to confirm account deactivation.' };
  }

  const { getCurrentUser, isPlatformAdminEmail } = await import('@/lib/auth');
  const user = await getCurrentUser();
  if (!user) {
    return { error: 'You must be signed in to deactivate your account.' };
  }

  if (isPlatformAdminEmail(user.email)) {
    return { error: 'Super-Admin account cannot be deactivated via self-service.' };
  }

  try {
    const { deactivateAccountPreservingMetrics } = await import('@/lib/user/deleteAccount');
    await deactivateAccountPreservingMetrics(user.id);
    await destroySession();
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    console.error('[deactivateSelfAccount Error]:', err);
    return { error: 'Failed to deactivate account. Please try again.' };
  }
}

export async function reactivateAccountByCredentials(
  emailInput: string,
  passwordInput: string
): Promise<{ success?: boolean; error?: string }> {
  const email = emailInput?.trim().toLowerCase();
  if (!email || !passwordInput) {
    return { error: 'Please enter both email and password.' };
  }

  try {
    const user = await prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
    });
    if (!user) {
      return { error: 'Invalid credentials or account is not eligible for reactivation.' };
    }

    const isValid = await verifyPassword(passwordInput, user.password);
    if (!isValid || !user.isDeactivated) {
      return { error: 'Invalid credentials or account is not eligible for reactivation.' };
    }

    const { reactivateAccount } = await import('@/lib/user/deleteAccount');
    await reactivateAccount(user.id);
    await createSession(user.id);
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    console.error('[reactivateAccountByCredentials Error]:', err);
    return { error: 'Failed to reactivate account. Please try again.' };
  }
}

export async function deleteSelfAccount(confirmationText: string): Promise<{ success?: boolean; error?: string }> {
  if (confirmationText.trim().toUpperCase() !== 'DELETE') {
    return { error: 'Please type "DELETE" exactly to confirm permanent account deletion.' };
  }

  const { getCurrentUser, isPlatformAdminEmail } = await import('@/lib/auth');
  const user = await getCurrentUser();
  if (!user) {
    return { error: 'You must be signed in to delete your account.' };
  }

  if (isPlatformAdminEmail(user.email)) {
    return { error: 'Super-Admin account cannot be deleted via self-service.' };
  }

  try {
    const { wipeUserAccountCompletely } = await import('@/lib/user/deleteAccount');
    await wipeUserAccountCompletely(user.id);
    await destroySession();
    revalidatePath('/');
    return { success: true };
  } catch (err) {
    console.error('[deleteSelfAccount Error]:', err);
    return { error: 'Failed to delete account. Please try again.' };
  }
}

export async function updateUserProfileAvatar(avatarUrl: string): Promise<{ success: boolean; avatarUrl?: string; error?: string }> {
  try {
    const { getCurrentUser } = await import('@/lib/auth');
    const { isSafeAvatarUrl } = await import('@/lib/settings/validation');
    const user = await getCurrentUser();
    if (!user) return { success: false, error: 'Not authenticated' };

    const clean = String(avatarUrl || '').trim();
    if (!isSafeAvatarUrl(clean)) {
      return { success: false, error: 'Avatar must be a valid HTTPS image URL or small PNG/JPEG/WebP image.' };
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { avatarUrl: clean || null },
    });

    revalidatePath('/');
    return { success: true, avatarUrl: clean };
  } catch (err) {
    console.error('[updateUserProfileAvatar]', err);
    return { success: false, error: 'Failed to update avatar.' };
  }
}

export async function getUserProfileAvatar(): Promise<string | null> {
  try {
    const { getCurrentUser } = await import('@/lib/auth');
    const user = await getCurrentUser();
    return user?.avatarUrl || null;
  } catch {
    return null;
  }
}

export async function saveUserNotificationPrefs(prefs: { weeklyDigest: boolean }): Promise<{ success: boolean; error?: string }> {
  try {
    const { getCurrentUser } = await import('@/lib/auth');
    const user = await getCurrentUser();
    if (!user) return { success: false, error: 'Not authenticated' };

    const enabled = Boolean(prefs?.weeklyDigest);
    await prisma.userPreferences.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        timezone: 'Africa/Lagos',
        language: 'en',
        notifyDigest: enabled,
      },
      update: {
        notifyDigest: enabled,
      },
    });

    return { success: true };
  } catch (err) {
    console.error('[saveUserNotificationPrefs]', err);
    return { success: false, error: 'Failed to save notification preferences.' };
  }
}

export async function getUserNotificationPrefs(): Promise<{ weeklyDigest: boolean }> {
  try {
    const { getCurrentUser } = await import('@/lib/auth');
    const user = await getCurrentUser();
    if (!user) return { weeklyDigest: true };

    const prefs = await prisma.userPreferences.findUnique({
      where: { userId: user.id },
      select: { notifyDigest: true },
    });
    if (prefs) return { weeklyDigest: prefs.notifyDigest !== false };

    const record = await prisma.aiCache.findUnique({
      where: { key: `user_notif_${user.id}` },
    });
    if (!record || !record.value) return { weeklyDigest: true };
    return { weeklyDigest: (record.value as { weeklyDigest?: boolean })?.weeklyDigest !== false };
  } catch {
    return { weeklyDigest: true };
  }
}

export async function sendTestWeeklyDigestAction(): Promise<{ success: boolean; message?: string; error?: string }> {
  try {
    const { getCurrentUser } = await import('@/lib/auth');
    const user = await getCurrentUser();
    if (!user) return { success: false, error: 'Not authenticated' };

    // Simple 60-second per-user cooldown stored in aiCache to prevent spam
    const cooldownKey = `digest_test_cd_${user.id}`;
    const recent = await prisma.aiCache.findUnique({ where: { key: cooldownKey } }).catch(() => null);
    if (recent && recent.expiresAt.getTime() > Date.now()) {
      return { success: false, error: 'Please wait a minute before sending another test digest.' };
    }
    await prisma.aiCache
      .upsert({
        where: { key: cooldownKey },
        create: { key: cooldownKey, value: { sent: true }, expiresAt: new Date(Date.now() + 60_000) },
        update: { expiresAt: new Date(Date.now() + 60_000) },
      })
      .catch(() => {});

    const { aggregateUserScans } = await import('@/lib/analytics/aggregate');
    const { sendEmail, buildWeeklyDigestEmailHtml } = await import('@/lib/email/send');

    const stats = await aggregateUserScans(user.id, 7);
    const summary = stats.totalScans > 0
      ? `Your dynamic QR campaigns recorded ${stats.totalScans} verified scans across ${stats.totalLinks} links over the past 7 days.`
      : 'Your dynamic QR campaigns are live and ready. Share your QR codes on social media, posters, or packaging to start capturing verified scans.';

    const recommendations = [
      'Ensure high visual contrast on printed materials for fastest camera acquisition.',
      'Connect a custom branded domain in your workspace for 100% white-label vanity links.',
      'Review daily device analytics to optimize destination URLs for mobile vs desktop visitors.',
    ];

    const emailHtml = buildWeeklyDigestEmailHtml({
      email: user.email,
      totalScans: stats.totalScans,
      summary,
      recommendations,
    });

    const emailRes = await sendEmail({
      to: user.email,
      subject: `Weekly DynamicQR Report: ${stats.totalScans} scans (Test)`,
      html: emailHtml,
    });

    if (emailRes.success) {
      return { success: true, message: `Test weekly digest sent to ${user.email}!` };
    } else {
      return { success: false, error: 'Email service could not dispatch email. Please check SMTP configuration.' };
    }
  } catch (err) {
    console.error('[sendTestWeeklyDigestAction]', err);
    return { success: false, error: 'Failed to dispatch test digest.' };
  }
}
