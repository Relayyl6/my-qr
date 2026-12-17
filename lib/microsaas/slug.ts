import { randomBytes } from 'crypto';
import { prisma } from '@/lib/prisma';
import {
  MICROSAAS_SLUG_PREFIX,
  RESERVED_MICROSAAS_SLUGS,
  isMicroSaasSlugType,
  normalizeMicroSaasSlug,
  type MicroSaasSlugType,
} from '@/lib/microsaas/slugFormat';

export {
  MICROSAAS_SLUG_PREFIX,
  RESERVED_MICROSAAS_SLUGS,
  isMicroSaasSlugType,
  normalizeMicroSaasSlug,
  type MicroSaasSlugType,
};

function randomSlugSuffix(bytes = 3): string {
  return randomBytes(bytes).toString('hex').slice(0, 5);
}

export function isPrismaUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: unknown }).code;
  if (code === 'P2002') return true;
  const msg = String((err as { message?: unknown }).message || '').toLowerCase();
  return msg.includes('unique constraint failed');
}

export async function findMicroSaasSlugOwnerId(
  type: MicroSaasSlugType,
  slug: string
): Promise<string | null> {
  const existing = await prisma.microSaasItem.findUnique({
    where: { type_slug: { type, slug } },
    select: { id: true },
  });
  return existing?.id ?? null;
}

export async function suggestAvailableMicroSaasSlug(
  type: MicroSaasSlugType,
  baseRaw: string
): Promise<string> {
  const cleanBase = normalizeMicroSaasSlug(baseRaw) || type;
  const trimmedBase = cleanBase.slice(0, 62).replace(/-+$/g, '') || type;

  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = normalizeMicroSaasSlug(`${trimmedBase}-${randomSlugSuffix()}`);
    if (!candidate || RESERVED_MICROSAAS_SLUGS.has(candidate)) continue;
    const exists = await findMicroSaasSlugOwnerId(type, candidate);
    if (!exists) return candidate;
  }

  return normalizeMicroSaasSlug(`${trimmedBase}-${Date.now().toString(36)}`);
}

export type SlugResolutionResult =
  | { ok: true; slug: string }
  | { ok: false; status: 400 | 409; error: string; suggestion?: string };

/**
 * Resolves a unique per-type slug (`@@unique([type, slug])`).
 * - When `customSlugRaw` has non-whitespace input, validates it and returns `409` on collision with a free suggestion.
 * - When blank, derives a slug from `defaultPrefixRaw` + random suffix and retries until free.
 */
export async function resolveUniqueMicroSaasSlug(params: {
  type: MicroSaasSlugType;
  customSlugRaw?: string | null;
  defaultPrefixRaw: string;
}): Promise<SlugResolutionResult> {
  const { type, customSlugRaw, defaultPrefixRaw } = params;
  const prefix = MICROSAAS_SLUG_PREFIX[type];
  const rawCustom = typeof customSlugRaw === 'string' ? customSlugRaw.trim() : '';

  if (rawCustom) {
    const normalized = normalizeMicroSaasSlug(rawCustom);
    if (!normalized) {
      return {
        ok: false,
        status: 400,
        error: 'Custom slug must contain letters, numbers, or hyphens.',
      };
    }
    if (RESERVED_MICROSAAS_SLUGS.has(normalized)) {
      const suggestion = await suggestAvailableMicroSaasSlug(type, `${normalized}-page`);
      return {
        ok: false,
        status: 409,
        error: `'${prefix}${normalized}' is reserved. Try '${prefix}${suggestion}' instead.`,
        suggestion,
      };
    }
    const existingId = await findMicroSaasSlugOwnerId(type, normalized);
    if (existingId) {
      const suggestion = await suggestAvailableMicroSaasSlug(type, normalized);
      return {
        ok: false,
        status: 409,
        error: `The slug '${prefix}${normalized}' is already taken. Try '${prefix}${suggestion}' instead.`,
        suggestion,
      };
    }
    return { ok: true, slug: normalized };
  }

  const autoSlug = await suggestAvailableMicroSaasSlug(type, defaultPrefixRaw);
  return { ok: true, slug: autoSlug };
}
