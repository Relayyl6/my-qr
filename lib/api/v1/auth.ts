import crypto from 'node:crypto';
import net from 'node:net';
import type { NextRequest } from 'next/server';
import { getCurrentUser, isPlatformAdminEmail } from '@/lib/auth';
import { hashClientIp } from '@/lib/auth/sessionHelpers';
import { prisma } from '@/lib/prisma';
import { can, scopeToWorkspacePermission, type WorkspaceRole } from '@/lib/rbac/can';
import { ensureActiveWorkspace } from '@/lib/rbac/workspace';
import { ENTITLEMENTS, normalizeActorTier, type ActorTier } from '@/lib/entitlements';

export interface ResolvedV1Actor {
  /** The authenticated user (caller) when known, or key/token creator */
  userId: string;
  /** The workspace owner whose plan & billing own the workspace resources */
  workspaceOwnerId: string;
  workspaceId: string;
  tier: ActorTier;
  authType: 'session' | 'api_key' | 'oauth';
  environment: 'live' | 'sandbox';
  role: WorkspaceRole;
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

function extractClientIp(req: NextRequest): string | null {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]?.trim() || null;
  return req.headers.get('x-real-ip')?.trim() || null;
}

function ipv4ToUint32(ip: string): number | null {
  if (net.isIP(ip) !== 4) return null;
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return (((parts[0] << 24) >>> 0) + ((parts[1] << 16) >>> 0) + ((parts[2] << 8) >>> 0) + parts[3]) >>> 0;
}

function ipMatchesAllowlist(ip: string | null, allowlist: string[]): boolean {
  if (!allowlist || allowlist.length === 0) return true;
  if (!ip) return false;
  let cleanIp = ip.trim().toLowerCase();
  if (cleanIp.startsWith('::ffff:') && net.isIP(cleanIp.slice(7)) === 4) {
    cleanIp = cleanIp.slice(7);
  }
  const ipNum = ipv4ToUint32(cleanIp);

  return allowlist.some((entry) => {
    let trimmed = entry.trim().toLowerCase();
    if (!trimmed) return false;
    if (trimmed.startsWith('::ffff:') && net.isIP(trimmed.slice(7)) === 4) {
      trimmed = trimmed.slice(7);
    }
    if (trimmed === cleanIp) return true;
    const slashIdx = trimmed.indexOf('/');
    if (slashIdx > 0 && ipNum !== null) {
      const baseIp = trimmed.slice(0, slashIdx);
      const bits = Number(trimmed.slice(slashIdx + 1));
      const baseNum = ipv4ToUint32(baseIp);
      if (baseNum !== null && Number.isInteger(bits) && bits >= 0 && bits <= 32) {
        const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
        return (ipNum & mask) === (baseNum & mask);
      }
    }
    return false;
  });
}

function roleAllowsScope(role: WorkspaceRole, requiredScope?: string): boolean {
  if (!requiredScope) return true;
  const permission = scopeToWorkspacePermission(requiredScope);
  if (!permission) {
    // Deny unknown scopes unconditionally (fail closed!)
    return false;
  }
  return can({ userId: '', workspaceId: '', role }, permission);
}

function resolveOwnerTier(owner?: { tier?: string | null; email?: string | null } | null): ActorTier {
  if (owner?.email && isPlatformAdminEmail(owner.email)) return 'ultra';
  return normalizeActorTier(owner?.tier || 'free');
}

/**
 * Unified REST v1 & MCP authenticator supporting:
 * - `Authorization: Bearer dqr_live_...` / `dqr_test_...` API keys
 * - `Authorization: Bearer dqr_oat_...` OAuth access tokens
 * - Browser session cookies
 * Strictly enforces RBAC via `lib/rbac/can.ts` and workspace-owner plan entitlements.
 */
export async function resolveV1Auth(
  req: NextRequest,
  requiredScope?: string
): Promise<
  | { ok: true; actor: ResolvedV1Actor }
  | {
      ok: false;
      status: 401 | 402 | 403;
      code: 'unauthenticated' | 'forbidden' | 'entitlement_required' | 'ip_not_allowed';
      detail: string;
    }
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
          workspace: { include: { owner: { select: { id: true, email: true, tier: true, isDeactivated: true } } } },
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
      if (token.workspace.owner?.isDeactivated) {
        return {
          ok: false,
          status: 403,
          code: 'forbidden',
          detail: 'Workspace owner account is deactivated.',
        };
      }
      if (token.workspace.deletionRequestedAt && req.method !== 'GET' && req.method !== 'HEAD') {
        return {
          ok: false,
          status: 403,
          code: 'forbidden',
          detail: 'Workspace is scheduled for deletion and is read-only.',
        };
      }

      const tier = resolveOwnerTier(token.workspace.owner);
      const planEnt = ENTITLEMENTS[tier] ?? ENTITLEMENTS.free;
      const oauthEnv: 'live' | 'sandbox' = token.environment === 'sandbox' ? 'sandbox' : 'live';
      if (oauthEnv === 'live' && !planEnt.rest_api_live_keys) {
        return {
          ok: false,
          status: 403,
          code: 'entitlement_required',
          detail: 'Live OAuth API access requires Ultra. Use a sandbox token on Plus.',
        };
      }
      if (oauthEnv === 'sandbox' && (!planEnt.sandbox_keys_oauth || planEnt.sandbox_access === 'none')) {
        return {
          ok: false,
          status: 403,
          code: 'entitlement_required',
          detail: 'Sandbox OAuth API access requires Plus or Ultra.',
        };
      }

      const member = await prisma.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId: token.workspaceId, userId: token.userId } },
        include: { user: { select: { isDeactivated: true } } },
      });
      if (!member || member.frozenAt || member.user?.isDeactivated) {
        return {
          ok: false,
          status: 403,
          code: 'forbidden',
          detail: 'Token owner is no longer an active member of this workspace.',
        };
      }
      const role = (member.role as WorkspaceRole) || 'viewer';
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
          userId: token.userId,
          workspaceOwnerId: token.workspace.ownerId,
          workspaceId: token.workspaceId,
          tier,
          authType: 'oauth',
          environment: oauthEnv,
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
          include: { owner: { select: { id: true, email: true, tier: true, isDeactivated: true } } },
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
    if (key.workspace.owner?.isDeactivated) {
      return {
        ok: false,
        status: 403,
        code: 'forbidden',
        detail: 'Workspace owner account is deactivated.',
      };
    }
    if (key.workspace.deletionRequestedAt && req.method !== 'GET' && req.method !== 'HEAD') {
      return {
        ok: false,
        status: 403,
        code: 'forbidden',
        detail: 'Workspace is scheduled for deletion and is read-only.',
      };
    }

    const environment: 'live' | 'sandbox' =
      key.environment === 'sandbox' || rawToken.startsWith('dqr_test_') ? 'sandbox' : 'live';

    const tier = resolveOwnerTier(key.workspace.owner);
    const planEnt = ENTITLEMENTS[tier] ?? ENTITLEMENTS.free;
    if (environment === 'live' && !planEnt.rest_api_live_keys) {
      return {
        ok: false,
        status: 403,
        code: 'entitlement_required',
        detail: 'Live REST API keys require Ultra. Use a sandbox (dqr_test_) key on Plus or upgrade.',
      };
    }
    if (environment === 'sandbox' && (planEnt.sandbox_access === 'none' || !planEnt.sandbox_keys_oauth) && !planEnt.rest_api_live_keys) {
      return {
        ok: false,
        status: 403,
        code: 'entitlement_required',
        detail: 'Sandbox API access requires Plus or Ultra.',
      };
    }

    let creatorRole: WorkspaceRole = 'owner';
    if (key.createdByUserId !== key.workspace.ownerId) {
      const creatorMember = await prisma.workspaceMember.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId: key.workspaceId,
            userId: key.createdByUserId,
          },
        },
        include: { user: { select: { isDeactivated: true } } },
      });
      if (!creatorMember || creatorMember.frozenAt || creatorMember.user?.isDeactivated) {
        return {
          ok: false,
          status: 403,
          code: 'forbidden',
          detail: 'API key creator is no longer an active member of this workspace.',
        };
      }
      creatorRole = (creatorMember.role as WorkspaceRole) || 'viewer';
    }

    if (!roleAllowsScope(creatorRole, requiredScope)) {
      return {
        ok: false,
        status: 403,
        code: 'forbidden',
        detail: `API key creator role "${creatorRole}" cannot perform "${requiredScope}".`,
      };
    }

    const clientIp = extractClientIp(req);
    if (!ipMatchesAllowlist(clientIp, key.ipAllowlist)) {
      return {
        ok: false,
        status: 403,
        code: 'ip_not_allowed',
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

    const ipHash = clientIp ? hashClientIp(clientIp)?.slice(0, 16) ?? null : null;
    prisma.apiKey
      .update({
        where: { id: key.id },
        data: { lastUsedAt: new Date(), ...(ipHash ? { lastUsedIpHash: ipHash } : {}) },
      })
      .catch(() => {});

    return {
      ok: true,
      actor: {
        userId: key.createdByUserId,
        workspaceOwnerId: key.workspace.ownerId,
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
  const wsStatus = await prisma.workspace.findUnique({
    where: { id: ws.workspaceId },
    select: { deletionRequestedAt: true, owner: { select: { isDeactivated: true } } },
  });
  if (wsStatus?.owner?.isDeactivated) {
    return {
      ok: false,
      status: 403,
      code: 'forbidden',
      detail: 'Workspace owner account is deactivated.',
    };
  }
  if (wsStatus?.deletionRequestedAt && req.method !== 'GET' && req.method !== 'HEAD') {
    return {
      ok: false,
      status: 403,
      code: 'forbidden',
      detail: 'Workspace is scheduled for deletion and is read-only.',
    };
  }
  const memberRole = (ws.role as WorkspaceRole) || 'viewer';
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
      workspaceOwnerId: ws.ownerId,
      workspaceId: ws.workspaceId,
      tier: ws.ownerTier,
      authType: 'session',
      environment: 'live',
      role: memberRole,
      scopes: ['*'],
    },
  };
}
