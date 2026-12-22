import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ensureActiveWorkspace } from '@/lib/rbac/workspace';
import type { ActorTier } from '@/lib/entitlements';

export interface ResolvedV1Actor {
  userId: string;
  workspaceId: string;
  tier: ActorTier;
  authType: 'session' | 'api_key';
  environment: 'live' | 'sandbox';
  apiKeyId?: string;
  scopes: string[];
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

export function generateApiKey(environment: 'live' | 'sandbox' = 'live'): {
  plaintext: string;
  prefix: string;
  keyHash: string;
} {
  const tokenPart = crypto.randomBytes(24).toString('base64url');
  const tag = environment === 'sandbox' ? 'dqr_test_' : 'dqr_live_';
  const plaintext = `${tag}${tokenPart}`;
  const prefix = plaintext.slice(0, 17);
  return { plaintext, prefix, keyHash: hashApiKey(plaintext) };
}

/**
 * Workstream AF: Unified REST v1 authenticator supporting both
 * `Authorization: Bearer dqr_live_...` / `dqr_test_...` API keys and browser session cookies.
 */
export async function resolveV1Auth(
  req: NextRequest,
  requiredScope?: string
): Promise<
  | { ok: true; actor: ResolvedV1Actor }
  | { ok: false; status: 401 | 403; code: 'unauthenticated' | 'forbidden'; detail: string }
> {
  const authHeader = req.headers.get('authorization') || '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    const rawToken = authHeader.slice(7).trim();
    if (!rawToken.startsWith('dqr_live_') && !rawToken.startsWith('dqr_test_')) {
      return {
        ok: false,
        status: 401,
        code: 'unauthenticated',
        detail: 'Bearer token must be a valid dqr_live_ or dqr_test_ API key.',
      };
    }

    const keyHash = hashApiKey(rawToken);
    const key = await prisma.apiKey.findUnique({
      where: { keyHash },
      include: {
        workspace: {
          include: { owner: { select: { id: true, tier: true } } },
        },
      },
    });

    if (!key || key.revokedAt || (key.expiresAt && key.expiresAt.getTime() <= Date.now())) {
      return {
        ok: false,
        status: 401,
        code: 'unauthenticated',
        detail: 'API key is invalid, revoked, or expired.',
      };
    }

    if (requiredScope && !key.scopes.includes(requiredScope) && !key.scopes.includes('*')) {
      return {
        ok: false,
        status: 403,
        code: 'forbidden',
        detail: `API key lacks required scope "${requiredScope}".`,
      };
    }

    // Fire-and-forget usage timestamp update
    prisma.apiKey
      .update({ where: { id: key.id }, data: { lastUsedAt: new Date() } })
      .catch(() => {});

    return {
      ok: true,
      actor: {
        userId: key.workspace.ownerId,
        workspaceId: key.workspaceId,
        tier: ((key.workspace.owner?.tier || 'free').toLowerCase() as ActorTier),
        authType: 'api_key',
        environment: key.environment === 'sandbox' ? 'sandbox' : 'live',
        apiKeyId: key.id,
        scopes: key.scopes,
      },
    };
  }

  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      status: 401,
      code: 'unauthenticated',
      detail: 'Provide a valid session cookie or Authorization: Bearer dqr_live_... API key.',
    };
  }

  const ws = await ensureActiveWorkspace(user.id);
  return {
    ok: true,
    actor: {
      userId: user.id,
      workspaceId: ws.workspaceId,
      tier: ((user.tier || 'free').toLowerCase() as ActorTier),
      authType: 'session',
      environment: 'live',
      scopes: ['*'],
    },
  };
}
