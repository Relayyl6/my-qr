import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/domains (Workstream AF1 — read-only custom domain list)
 */
export const GET = withProblemHandler('v1/domains GET', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'domains:manage');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const domains =
    auth.actor.environment === 'live'
      ? await prisma.customDomain.findMany({
          where: { userId: auth.actor.workspaceOwnerId },
          orderBy: { createdAt: 'desc' },
          take: 50,
        })
      : [];

  return NextResponse.json({
    data: domains.map((d) => ({
      id: d.id,
      domain: d.domain,
      status: d.status,
      verified: d.status === 'verified' || d.status === 'active',
      frozen_at: d.frozenAt ? d.frozenAt.toISOString() : null,
      created_at: d.createdAt.toISOString(),
    })),
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
