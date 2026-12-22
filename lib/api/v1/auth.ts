import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ensureActiveWorkspace } from '@/lib/rbac/workspace';
import { ENTITLEMENTS, type ActorTier } from '@/lib/entitlements';

export interface ResolvedV1Actor {
  userId: string;
  workspaceId: string;
  tier: ActorTier;
  authType: 'session' | 'api_key' | 'oauth';
  environment: 'live' | 'sandbox';
  role: 'owner' | 'admin' | 'editor' | 'viewer' | 'billing_admin';
  apiKeyId?: string;
  oauthTokenId?: string;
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

function isWriteScope(scope?: string): boolean {
  if (!scope) return false;
  return scope.endsWith(':write') || scope.includes('write') || scope.includes('delete');
}

function extractClientIp(req: NextRequest): string | null {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]?.trim() || null;
  return req.headers.get('x-real-ip')?.trim() || null;
}

function ipMatchesAllowlist(ip: string | null, allowlist: string[]): boolean {
  if (!allowlist || allowlist.length === 0) return true;
  if (!ip) return false;
  return allowlist.some((entry) => {
    const trimmed = entry.trim();
    if (!trimmed) return false;
    if (trimmed === ip) return true;
    // Basic prefix/CIDR /24 or /32 match for IPv4
    if (trimmed.endsWith('/32')) return trimmed.slice(0, -3) === ip;
    if (trimmed.endsWith('/24')) {
      const prefix = trimmed.slice(0, -3).split('.').slice(0, 3).join('.');
      return ip.startsWith(`${prefix}.`);
    }
    return false;
  });
}

function roleAllowsScope(
  role: ResolvedV1Actor['role'],
  requiredScope?: string
): boolean {
  if (!requiredScope) return true;
  if (role === 'owner' || role === 'admin') return true;
  if (role === 'editor') {
    return !requiredScope.startsWith('members:') && !requiredScope.startsWith('billing:');
  }
  if (role === 'billing_admin') {
    return requiredScope.startsWith('billing:') || requiredScope.endsWith(':read');
  }
  // viewer: read-only
  return !isWriteScope(requiredScope);
}

/**
 * Workstream AF / W: Unified REST v1 & MCP authenticator supporting:
 * - `Authorization: Bearer dqr_live_...` / `dqr_test_...` API keys (with creator role ceiling, IP allowlist, plan gate)
 * - `Authorization: Bearer dqr_oat_...` OAuth access tokens (PKCE / MCP)
 * - Browser session cookies
 */
export async function resolveV1Auth(
  req: NextRequest,
  requiredScope?: string
): Promise<
  | { ok: true; actor: ResolvedV1Actor }
  | { ok: false; status: 401 | 402 | 403; code: 'unauthenticated' | 'forbidden' | 'plan_required'; detail: string }
> {
  const authHeader = req.headers.get('authorization') || '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    const rawToken = authHeader.slice(7).trim();

    // 1. OAuth Bearer token (`dqr_oat_...`)
    if (rawToken.startsWith('dqr_oat_')) {
      const tokenHash = hashApiKey(rawToken);
      const token = await prisma.oAuthToken.findUnique({
        where: { accessTokenHash: tokenHash },
        include: {
          workspace: { include: { owner: { select: { id: true, tier: true } } } },
        },
      });
      if (!token || token.revokedAt || token.expiresAt.getTime() <= Date.now()) {
        return {
          ok: false,
          status: 401,
          code: 'unauthenticated',
          detail: 'OAuth access token is invalid, revoked, or expired.',
        };
      }
      const member = await prisma.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId: token.workspaceId, userId: token.userId } },
      });
      if (!member || member.frozenAt) {
        return {
          ok: false,
          status: 403,
          code: 'forbidden',
          detail: 'Token owner is no longer an active member of this workspace.',
        };
      }
      const role = (member.role as ResolvedV1Actor['role']) || 'viewer';
      if (requiredScope && !token.scopes.includes(requiredScope) && !token.scopes.includes('*')) {
        return {
          ok: false,
          status: 403,
          code: 'forbidden',
          detail: `OAuth token lacks required scope "${requiredScope}".`,
        };
      }
      if (!roleAllowsScope(role, requiredScope)) {
        return {
          ok: false,
          status: 403,
          code: 'forbidden',
          detail: `Workspace role "${role}" cannot perform "${requiredScope}".`,
        };
      }
      return {
        ok: true,
        actor: {
          userId: token.workspace.ownerId,
          workspaceId: token.workspaceId,
          tier: ((token.workspace.owner?.tier || 'free').toLowerCase() as ActorTier),
          authType: 'oauth',
          environment: 'live',
          role,
          oauthTokenId: token.id,
          scopes: token.scopes,
        },
      };
    }

    // 2. API Key (`dqr_live_...` / `dqr_test_...`)
    if (!rawToken.startsWith('dqr_live_') && !rawToken.startsWith('dqr_test_')) {
      return {
        ok: false,
        status: 401,
        code: 'unauthenticated',
        detail: 'Bearer token must be a valid dqr_live_, dqr_test_, or dqr_oat_ token.',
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

    // Verify environment prefix matches DB environment
    const environment: 'live' | 'sandbox' =
      key.environment === 'sandbox' || rawToken.startsWith('dqr_test_') ? 'sandbox' : 'live';

    // Plan entitlement gate
    const tier = ((key.workspace.owner?.tier || 'free').toLowerCase() as ActorTier);
    const planEnt = ENTITLEMENTS[tier] ?? ENTITLEMENTS.free;
    if (environment === 'live' && !planEnt.rest_api_live_keys) {
      return {
        ok: false,
        status: 402,
        code: 'plan_required',
        detail: 'Live REST API keys require Ultra. Use a sandbox (dqr_test_) key on Plus or upgrade.',
      };
    }
    if (environment === 'sandbox' && (planEnt.sandbox_access === 'none' || !planEnt.sandbox_keys_oauth)) {
      return {
        ok: false,
        status: 402,
        code: 'plan_required',
        detail: 'Sandbox API access requires Plus or Ultra.',
      };
    }

    // Creator workspace membership & role ceiling (AF2 / AG4)
    let creatorRole: ResolvedV1Actor['role'] = 'owner';
    if (key.createdByUserId !== key.workspace.ownerId) {
      const creatorMember = await prisma.workspaceMember.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId: key.workspaceId,
            userId: key.createdByUserId,
          },
        },
      });
      if (!creatorMember || creatorMember.frozenAt) {
        return {
          ok: false,
          status: 403,
          code: 'forbidden',
          detail: 'API key creator is no longer an active member of this workspace.',
        };
      }
      creatorRole = (creatorMember.role as ResolvedV1Actor['role']) || 'viewer';
    }

    if (!roleAllowsScope(creatorRole, requiredScope)) {
      return {
        ok: false,
        status: 403,
        code: 'forbidden',
        detail: `API key creator role "${creatorRole}" cannot perform "${requiredScope}".`,
      };
    }

    // IP allowlist enforcement when configured
    const clientIp = extractClientIp(req);
    if (!ipMatchesAllowlist(clientIp, key.ipAllowlist)) {
      return {
        ok: false,
        status: 403,
        code: 'forbidden',
        detail: 'Request IP is not in this API key IP allowlist.',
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
    const ipHash = clientIp ? hashApiKey(clientIp).slice(0, 16) : null;
    prisma.apiKey
      .update({
        where: { id: key.id },
        data: { lastUsedAt: new Date(), ...(ipHash ? { lastUsedIpHash: ipHash } : {}) },
      })
      .catch(() => {});

    return {
      ok: true,
      actor: {
        userId: key.workspace.ownerId,
        workspaceId: key.workspaceId,
        tier,
        authType: 'api_key',
        environment,
        role: creatorRole,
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
  const memberRole = (ws.role as ResolvedV1Actor['role']) || 'viewer';
  if (!roleAllowsScope(memberRole, requiredScope)) {
    return {
      ok: false,
      status: 403,
      code: 'forbidden',
      detail: `Your workspace role "${memberRole}" cannot perform "${requiredScope}".`,
    };
  }
  return {
    ok: true,
    actor: {
      userId: user.id,
      workspaceId: ws.workspaceId,
      tier: ((user.tier || 'free').toLowerCase() as ActorTier),
      authType: 'session',
      environment: 'live',
      role: memberRole,
      scopes: ['*'],
    },
  };
}
