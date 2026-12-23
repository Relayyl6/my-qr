import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/me (Appendix E)
 */
export const GET = withProblemHandler('v1/me GET', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req);
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  return NextResponse.json({
    data: {
      user_id: auth.actor.userId,
      workspace_id: auth.actor.workspaceId,
      tier: auth.actor.tier,
      role: auth.actor.role,
      auth_type: auth.actor.authType,
      environment: auth.actor.environment,
      scopes: auth.actor.scopes,
    },
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
