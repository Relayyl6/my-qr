import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/pages/[id]/publication
 */
export const GET = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/pages/[id]/publication GET',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const auth = await resolveV1Auth(req, 'pages:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  if (auth.actor.environment === 'sandbox') {
    return problemResponse({
      code: 'sandbox_restricted',
      title: 'Sandbox keys cannot read live page publication state',
      status: 403,
      detail: 'Use a live API key or session cookie to inspect live page publication status.',
    });
  }

  const { id } = await params;
  const page = await prisma.page.findFirst({
    where: { id, workspaceId: auth.actor.workspaceId },
  });
  if (!page) {
    return problemResponse({ code: 'not_found', title: 'Page not found', status: 404, detail: `Page "${id}" not found.` });
  }

  return NextResponse.json({
    data: {
      page_id: page.id,
      state: page.publicationState,
      first_published_at: page.firstPublishedAt ? page.firstPublishedAt.toISOString() : null,
      free_ends_at: page.freeEndsAt ? page.freeEndsAt.toISOString() : null,
      extension_ends_at: page.extensionEndsAt ? page.extensionEndsAt.toISOString() : null,
      extension_used: page.extensionUsed,
      public_url: `/p/${page.slug}`,
    },
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
