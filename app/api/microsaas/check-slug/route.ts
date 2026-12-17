import { NextRequest, NextResponse } from 'next/server';
import {
  MICROSAAS_SLUG_PREFIX,
  RESERVED_MICROSAAS_SLUGS,
  findMicroSaasSlugOwnerId,
  isMicroSaasSlugType,
  normalizeMicroSaasSlug,
  suggestAvailableMicroSaasSlug,
} from '@/lib/microsaas/slug';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const typeRaw = (searchParams.get('type') || '').trim().toLowerCase();
    const rawSlug = (searchParams.get('slug') || '').trim();

    if (!isMicroSaasSlugType(typeRaw)) {
      return NextResponse.json({ error: 'Invalid tool type' }, { status: 400 });
    }

    const prefix = MICROSAAS_SLUG_PREFIX[typeRaw];

    if (!rawSlug) {
      return NextResponse.json(
        { available: true, valid: true, normalized: '', empty: true },
        { headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    const normalized = normalizeMicroSaasSlug(rawSlug);
    if (!normalized) {
      return NextResponse.json(
        {
          available: false,
          valid: false,
          normalized: '',
          reason: 'Use letters, numbers, or hyphens.',
        },
        { headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    if (RESERVED_MICROSAAS_SLUGS.has(normalized)) {
      const suggestion = await suggestAvailableMicroSaasSlug(typeRaw, `${normalized}-page`);
      return NextResponse.json(
        {
          available: false,
          valid: true,
          normalized,
          suggestion,
          reason: `${prefix}${normalized} is reserved.`,
        },
        { headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    const ownerId = await findMicroSaasSlugOwnerId(typeRaw, normalized);
    if (ownerId) {
      const suggestion = await suggestAvailableMicroSaasSlug(typeRaw, normalized);
      return NextResponse.json(
        {
          available: false,
          valid: true,
          normalized,
          suggestion,
          reason: `${prefix}${normalized} is already taken.`,
        },
        { headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    return NextResponse.json(
      { available: true, valid: true, normalized },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to check slug availability' },
      { status: 500 }
    );
  }
}
