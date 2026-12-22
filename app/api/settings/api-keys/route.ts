import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ensureActiveWorkspace, recordAuditEvent } from '@/lib/rbac/workspace';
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
    .default(['links:read', 'links:write', 'analytics:read']),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const ws = await ensureActiveWorkspace(user.id);
  const keys = await prisma.apiKey.findMany({
    where: { workspaceId: ws.workspaceId },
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

  const tier = normalizeActorTier(user.tier);
  const ent = ENTITLEMENTS[tier];
  if (parsed.data.environment === 'live' && !ent.rest_api_live_keys) {
    return NextResponse.json(
      { error: 'Live API keys require Ultra (sandbox keys available on Plus).', code: 'entitlement_required', requiredPlan: 'ultra' },
      { status: 403 }
    );
  }
  if (parsed.data.environment === 'sandbox' && !ent.sandbox_access && !ent.rest_api_live_keys) {
    return NextResponse.json(
      { error: 'Sandbox API keys require Plus or Ultra.', code: 'entitlement_required', requiredPlan: 'plus' },
      { status: 403 }
    );
  }

  const ws = await ensureActiveWorkspace(user.id);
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

  const ws = await ensureActiveWorkspace(user.id);
  await prisma.apiKey.updateMany({
    where: { id, workspaceId: ws.workspaceId, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  return NextResponse.json({ revoked: true, id });
}
