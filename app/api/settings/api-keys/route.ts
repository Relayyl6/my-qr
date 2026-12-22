import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { recordAuditEvent, requireWorkspacePermission } from '@/lib/rbac/workspace';
import { generateApiKey } from '@/lib/api/v1/auth';
import { ENTITLEMENTS, normalizeActorTier } from '@/lib/entitlements';

export const dynamic = 'force-dynamic';

const CreateKeySchema = z.object({
  name: z.string().trim().min(2).max(64),
  environment: z.enum(['live', 'sandbox']).default('live'),
  scopes: z
    .array(
      z.enum([
        'links:read',
        'links:write',
        'pages:read',
        'pages:write',
        'analytics:read',
        'webhooks:manage',
      ])
    )
    .min(1)
    .default(['links:read', 'links:write', 'pages:read', 'pages:write', 'analytics:read', 'webhooks:manage']),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const perm = await requireWorkspacePermission(user.id, 'api_keys:manage');
  if (!perm.ok) {
    return NextResponse.json({ error: perm.error }, { status: 403 });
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
      lastUsedAt: true,
      revokedAt: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ keys });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const raw = await req.json().catch(() => null);
  const parsed = CreateKeySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid API key payload', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const perm = await requireWorkspacePermission(user.id, 'api_keys:manage');
  if (!perm.ok) {
    return NextResponse.json({ error: perm.error }, { status: 403 });
  }

  const tier = normalizeActorTier(user.tier);
  const ent = ENTITLEMENTS[tier];
  if (parsed.data.environment === 'live' && !ent.rest_api_live_keys) {
    return NextResponse.json(
      { error: 'Live API keys require Ultra (sandbox keys available on Plus).', code: 'entitlement_required', requiredPlan: 'ultra' },
      { status: 403 }
    );
  }
  if (parsed.data.environment === 'sandbox' && (ent.sandbox_access === 'none' || !ent.sandbox_keys_oauth) && !ent.rest_api_live_keys) {
    return NextResponse.json(
      { error: 'Sandbox API keys require Plus or Ultra.', code: 'entitlement_required', requiredPlan: 'plus' },
      { status: 403 }
    );
  }

  const ws = perm.ctx;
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
      ipAllowlist: [],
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
    after: { name: created.name, prefix: created.prefix, environment: created.environment },
  });

  return NextResponse.json(
    {
      key: {
        id: created.id,
        name: created.name,
        prefix: created.prefix,
        environment: created.environment,
        scopes: created.scopes,
        plaintext, // Returned once only!
      },
    },
    { status: 201 }
  );
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'Key id is required' }, { status: 400 });
  }

  const perm = await requireWorkspacePermission(user.id, 'api_keys:manage');
  if (!perm.ok) {
    return NextResponse.json({ error: perm.error }, { status: 403 });
  }
  const res = await prisma.apiKey.updateMany({
    where: { id, workspaceId: perm.ctx.workspaceId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (res.count === 0) {
    return NextResponse.json({ error: 'API key not found or already revoked.' }, { status: 404 });
  }
  await recordAuditEvent({
    workspaceId: perm.ctx.workspaceId,
    actorType: 'user',
    actorId: user.id,
    actorLabel: user.email,
    action: 'api_key.revoked',
    resourceType: 'api_key',
    resourceId: id,
  }).catch(() => {});

  return NextResponse.json({ revoked: true, id });
}
