import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { emitWebhookEventAsync } from '@/lib/webhooks/dispatch';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/links/[id]/archive (Appendix E3)
 */
export const POST = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/links/[id]/archive POST',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const auth = await resolveV1Auth(req, 'links:delete');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const { id } = await params;
  const link = await prisma.qrLink.findFirst({
    where: { id, userId: auth.actor.workspaceOwnerId, environment: auth.actor.environment, isArchived: false },
  });
  if (!link) {
    return problemResponse({ code: 'not_found', title: 'Link not found', status: 404, detail: `Link "${id}" not found.` });
  }

  const updated = await prisma.qrLink.update({
    where: { id: link.id },
    data: { isArchived: true, published: false, version: { increment: 1 } },
  });

  if (auth.actor.environment === 'live') {
    emitWebhookEventAsync({
      workspaceId: auth.actor.workspaceId,
      eventType: 'link.deleted',
      payload: { id: updated.id, short_code: link.shortCode, archived: true },
    });
  }

  return NextResponse.json({
    data: { id: updated.id, archived: updated.isArchived, version: updated.version },
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
