import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/webhooks/[id]/deliveries
 */
export const GET = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/webhooks/[id]/deliveries GET',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const auth = await resolveV1Auth(req, 'webhooks:manage');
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
      title: 'Sandbox keys cannot read live webhook delivery logs',
      status: 403,
      detail: 'Use a live API key or session cookie to inspect live webhook deliveries.',
    });
  }

  const { id } = await params;
  const endpoint = await prisma.webhookEndpoint.findFirst({
    where: { id, workspaceId: auth.actor.workspaceId },
    include: {
      deliveries: {
        orderBy: { createdAt: 'desc' },
        take: 50,
      },
    },
  });
  if (!endpoint) {
    return problemResponse({ code: 'not_found', title: 'Webhook endpoint not found', status: 404, detail: `Webhook "${id}" not found.` });
  }

  return NextResponse.json({
    data: endpoint.deliveries.map((d) => ({
      id: d.id,
      event_id: d.eventId,
      event_type: d.eventType,
      status: d.status,
      attempts: d.attemptCount,
      last_status_code: d.lastStatusCode,
      created_at: d.createdAt.toISOString(),
    })),
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
