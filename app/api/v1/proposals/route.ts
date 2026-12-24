import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/proposals (Appendix E12)
 */
export const GET = withProblemHandler('v1/proposals GET', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'links:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  if (auth.actor.environment === 'sandbox') {
    return NextResponse.json({
      data: [],
      environment: 'sandbox',
      notice: 'Sandbox keys are isolated from live workspace proposals.',
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    });
  }

  const proposals = await prisma.proposal.findMany({
    where: { workspaceId: auth.actor.workspaceId },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });

  return NextResponse.json({
    data: proposals.map((p) => ({
      id: p.id,
      agent_id: p.agentId,
      title: p.title,
      summary: p.summary,
      status: p.status,
      has_irreversible: p.hasIrreversible,
      expires_at: p.expiresAt.toISOString(),
      created_at: p.createdAt.toISOString(),
    })),
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
