/**
 * Real DB-backed Personal Profile & Preferences API (Workstream AG1).
 * Validates IANA timezones & supported languages; returns curated response shape.
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/problem';
import { isValidIanaTimezone, SUPPORTED_LANGUAGES } from '@/lib/settings/validation';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

const UpdateProfileSchema = z.object({
  name: z.string().trim().min(1, 'Display name cannot be empty.').max(80).optional(),
  timezone: z
    .string()
    .trim()
    .refine(isValidIanaTimezone, 'Select a valid IANA timezone.')
    .optional(),
  language: z.enum(SUPPORTED_LANGUAGES).optional(),
  reducedMotion: z.boolean().nullable().optional(),
  notifyDigest: z.boolean().optional(),
  agentDigestEmail: z.boolean().optional(),
});

function formatPreferences(prefs: {
  language: string;
  timezone: string;
  reducedMotion: boolean | null;
  lastCreateTool: string | null;
  notifyDigest: boolean;
  agentDigestEmail: boolean;
  autoApplyClasses: string[];
}) {
  return {
    language: prefs.language,
    timezone: prefs.timezone,
    reducedMotion: prefs.reducedMotion,
    lastCreateTool: prefs.lastCreateTool,
    notifyDigest: prefs.notifyDigest,
    agentDigestEmail: prefs.agentDigestEmail,
    autoApplyClasses: prefs.autoApplyClasses,
  };
}

export const GET = withProblemHandler('settings/profile GET', async () => {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const prefs = await prisma.userPreferences.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      language: 'en',
      timezone: 'Africa/Lagos',
    },
  });

  return NextResponse.json({
    id: user.id,
    email: user.email,
    name: user.name,
    tier: user.tier,
    avatarUrl: user.avatarUrl,
    preferences: formatPreferences(prefs),
  });
});

export const PATCH = withProblemHandler('settings/profile PATCH', async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const json = await req.json().catch(() => null);
  const parsed = UpdateProfileSchema.safeParse(json);
  if (!parsed.success) {
    return problemResponse({
      code: 'validation_error',
      detail: parsed.error.issues[0]?.message || 'Please check your profile fields.',
      extra: { errors: parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })) },
    });
  }

  const data = parsed.data;
  if (data.name !== undefined) {
    await prisma.user.update({ where: { id: user.id }, data: { name: data.name } });
  }

  const prefs = await prisma.userPreferences.upsert({
    where: { userId: user.id },
    update: {
      ...(data.timezone !== undefined ? { timezone: data.timezone } : {}),
      ...(data.language !== undefined ? { language: data.language } : {}),
      ...(data.reducedMotion !== undefined ? { reducedMotion: data.reducedMotion } : {}),
      ...(data.notifyDigest !== undefined ? { notifyDigest: data.notifyDigest } : {}),
      ...(data.agentDigestEmail !== undefined ? { agentDigestEmail: data.agentDigestEmail } : {}),
    },
    create: {
      userId: user.id,
      timezone: data.timezone ?? 'Africa/Lagos',
      language: data.language ?? 'en',
      reducedMotion: data.reducedMotion ?? null,
      notifyDigest: data.notifyDigest ?? true,
      agentDigestEmail: data.agentDigestEmail ?? true,
    },
  });

  return NextResponse.json({
    ok: true,
    name: data.name ?? user.name,
    preferences: formatPreferences(prefs),
  });
});
