import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { LOOKS_CATALOG } from '@/lib/looks/catalog';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/looks (Appendix E8 / Appendix D)
 */
export const GET = withProblemHandler('v1/looks GET', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'links:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const target = req.nextUrl.searchParams.get('target')?.toLowerCase();
  const list = target ? LOOKS_CATALOG.filter((l) => l.target === target) : LOOKS_CATALOG;

  return NextResponse.json({
    data: list.map((l) => ({
      id: l.id,
      slug: l.slug,
      name: l.name,
      target: l.target,
      applies_to: l.appliesTo,
      min_tier: l.minTier,
      surface: l.surface,
      character: l.character,
      variants: l.variants,
      supported_capabilities: l.supportedCapabilities,
    })),
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
