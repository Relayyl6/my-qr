import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/problem';
import { recordAuditEvent, requireWorkspacePermission } from '@/lib/rbac/workspace';
import { generateApiKey } from '@/lib/api/v1/auth';
import { ENTITLEMENTS } from '@/lib/entitlements';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

const ALLOWED_SCOPES = [
  'links:read',
  'links:write',
  'links:delete',
  'pages:read',
  'pages:write',
  'domains:manage',
  'analytics:read',
  'webhooks:manage',
] as const;

const CreateKeySchema = z.object({
  name: z.string().trim().min(2).max(64),
  environment: z.enum(['live', 'sandbox']).default('live'),
  scopes: z.array(z.enum(ALLOWED_SCOPES)).min(1).default([...ALLOWED_SCOPES]),
  expiresAt: z.string().datetime().nullable().optional(),
  ipAllowlist: z.array(z.string().trim().min(3).max(64)).max(25).optional(),
});

export const GET = withProblemHandler('settings/api-keys GET', async () => {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const perm = await requireWorkspacePermission(user.id, 'api_keys:manage');
  if (!perm.ok) {
    return problemResponse({ code: 'forbidden', detail: perm.error });
  }

  const keys = await prisma.apiKey.findMany({
    where: { workspaceId: perm.ctx.workspaceId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      name: true,
      environment: true,
      prefix: true,
      scopes: true,
      ipAllowlist: true,
      createdByUserId: true,
      expiresAt: true,
      lastUsedAt: true,
      revokedAt: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ keys, ownerTier: perm.ctx.ownerTier });
});

export const POST = withProblemHandler('settings/api-keys POST', async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const raw = await req.json().catch(() => null);
  const parsed = CreateKeySchema.safeParse(raw);
  if (!parsed.success) {
    return problemResponse({
      code: 'validation_error',
      detail: 'Invalid API key payload.',
      extra: { errors: parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })) },
    });
  }

  const perm = await requireWorkspacePermission(user.id, 'api_keys:manage');
  if (!perm.ok) {
    return problemResponse({ code: 'forbidden', detail: perm.error });
  }

  const ent = ENTITLEMENTS[perm.ctx.ownerTier];
  if (parsed.data.environment === 'live' && !ent.rest_api_live_keys) {
    return problemResponse({
      code: 'entitlement_required',
      detail: 'Live API keys require Ultra (sandbox keys available on Plus).',
      extra: { requiredPlan: 'ultra' },
    });
  }
  if (
    parsed.data.environment === 'sandbox' &&
    (ent.sandbox_access === 'none' || !ent.sandbox_keys_oauth) &&
    !ent.rest_api_live_keys
  ) {
    return problemResponse({
      code: 'entitlement_required',
      detail: 'Sandbox API keys require Plus or Ultra.',
      extra: { requiredPlan: 'plus' },
    });
  }

  const expiresAtDate = parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null;
  if (expiresAtDate && expiresAtDate.getTime() <= Date.now()) {
    return problemResponse({ code: 'validation_error', detail: 'Expiration date must be in the future.' });
  }

  const ws = perm.ctx;
  const wsMeta = await prisma.workspace.findUnique({
    where: { id: ws.workspaceId },
    select: { deletionRequestedAt: true },
  });
  if (wsMeta?.deletionRequestedAt) {
    return problemResponse({
      code: 'conflict',
      detail: 'Cannot issue new API keys while this workspace is scheduled for deletion.',
    });
  }
  const { plaintext, prefix, keyHash } = generateApiKey(parsed.data.environment);

  const created = await prisma.apiKey.create({
    data: {
      workspaceId: ws.workspaceId,
      createdByUserId: user.id,
      name: parsed.data.name,
      environment: parsed.data.environment,
      prefix,
      keyHash,
      scopes: parsed.data.scopes,
      expiresAt: expiresAtDate,
      ipAllowlist: parsed.data.ipAllowlist ?? [],
    },
  });

  await recordAuditEvent({
    workspaceId: ws.workspaceId,
    actorType: 'user',
    actorId: user.id,
    actorLabel: user.email,
    action: 'api_key.created',
    resourceType: 'api_key',
    resourceId: created.id,
    after: {
      name: created.name,
      prefix: created.prefix,
      environment: created.environment,
      scopes: created.scopes,
      expiresAt: created.expiresAt?.toISOString() ?? null,
    },
    ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
    userAgent: req.headers.get('user-agent'),
  });

  return NextResponse.json(
    {
      key: {
        id: created.id,
        name: created.name,
        prefix: created.prefix,
        environment: created.environment,
        scopes: created.scopes,
        expiresAt: created.expiresAt?.toISOString() ?? null,
        ipAllowlist: created.ipAllowlist,
        plaintext, // Returned once only!
      },
    },
    { status: 201 }
  );
});

export const DELETE = withProblemHandler('settings/api-keys DELETE', async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) {
    return problemResponse({ code: 'invalid_request', detail: 'Key id is required.' });
  }

  const perm = await requireWorkspacePermission(user.id, 'api_keys:manage');
  if (!perm.ok) {
    return problemResponse({ code: 'forbidden', detail: perm.error });
  }

  const res = await prisma.apiKey.updateMany({
    where: { id, workspaceId: perm.ctx.workspaceId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (res.count === 0) {
    return problemResponse({ code: 'not_found', detail: 'API key not found or already revoked.' });
  }

  await recordAuditEvent({
    workspaceId: perm.ctx.workspaceId,
    actorType: 'user',
    actorId: user.id,
    actorLabel: user.email,
    action: 'api_key.revoked',
    resourceType: 'api_key',
    resourceId: id,
    ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
    userAgent: req.headers.get('user-agent'),
  });

  return NextResponse.json({ ok: true, id });
});
