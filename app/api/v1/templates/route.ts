import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { PAGE_TEMPLATE_OUTLINES } from '@/lib/pages/templates';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/templates (Appendix E8)
 */
export const GET = withProblemHandler('v1/templates GET', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'links:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const category = req.nextUrl.searchParams.get('category')?.toLowerCase();
  const list = category
    ? PAGE_TEMPLATE_OUTLINES.filter((t) => t.category === category)
    : PAGE_TEMPLATE_OUTLINES;

  return NextResponse.json({
    data: list.map((t) => ({
      number: t.number,
      id: t.id,
      name: t.name,
      category: t.category,
      min_tier: t.minTier,
      default_look_id: t.defaultLookId,
      sections: t.sections,
    })),
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
