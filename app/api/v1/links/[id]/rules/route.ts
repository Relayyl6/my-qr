import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { validateDestinationUrl } from '@/lib/url/validateAndTrack';
import { emitWebhookEventAsync } from '@/lib/webhooks/dispatch';
import { resolveRule, type DevicePlatform, type RoutingRule as SimRule } from '@/lib/routing/resolveRule';

export const dynamic = 'force-dynamic';

/**
 * GET / POST (simulate) /api/v1/links/[id]/rules (Appendix E5)
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await resolveV1Auth(req, 'links:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const { id } = await params;
  const link = await prisma.qrLink.findFirst({
    where: { id, userId: auth.actor.userId, environment: auth.actor.environment, isArchived: false },
    include: { routingRules: { orderBy: { priority: 'asc' } } },
  });
  if (!link) {
    return problemResponse({ code: 'not_found', title: 'Link not found', status: 404, detail: `Link "${id}" not found.` });
  }

  return NextResponse.json({
    data: link.routingRules.map((r) => ({
      id: r.id,
      priority: r.priority,
      label: r.label,
      conditions: r.conditions,
      destination: r.destination,
    })),
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await resolveV1Auth(req, 'links:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const { id } = await params;
  const link = await prisma.qrLink.findFirst({
    where: { id, userId: auth.actor.userId, environment: auth.actor.environment, isArchived: false },
    include: { routingRules: { orderBy: { priority: 'asc' } } },
  });
  if (!link) {
    return problemResponse({ code: 'not_found', title: 'Link not found', status: 404, detail: `Link "${id}" not found.` });
  }

  const body = (await req.json().catch(() => ({}))) as {
    device?: DevicePlatform;
    hour?: number;
    country?: string;
  };

  const simRules: SimRule[] = link.routingRules.map((r) => {
    const c = (r.conditions as Record<string, unknown>) || {};
    return {
      id: r.id,
      label: r.label || 'Rule',
      destination: r.destination,
      device: c.device as DevicePlatform | undefined,
      country: typeof c.country === 'string' ? c.country : undefined,
    };
  });

  const resolved = resolveRule(simRules, link.destinationUrl, {
    device: body.device || 'ios',
    hour: typeof body.hour === 'number' ? body.hour : new Date().getHours(),
    country: body.country || 'NG',
  });

  return NextResponse.json({
    data: resolved,
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await resolveV1Auth(req, 'links:write');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const { id } = await params;
  const link = await prisma.qrLink.findFirst({
    where: { id, userId: auth.actor.userId, environment: auth.actor.environment, isArchived: false },
  });
  if (!link) {
    return problemResponse({ code: 'not_found', title: 'Link not found', status: 404, detail: `Link "${id}" not found.` });
  }

  const body = (await req.json().catch(() => null)) as {
    rules?: Array<{ label?: string; priority?: number; conditions?: Record<string, unknown>; destination: string }>;
  } | null;

  if (!body || !Array.isArray(body.rules)) {
    return problemResponse({
      code: 'validation_error',
      title: 'Invalid rules payload',
      status: 422,
      detail: 'Request body must include a `rules` array.',
    });
  }

  const rulesInput = body.rules.slice(0, 25);
  const validatedRules: Array<{
    priority: number;
    label: string;
    conditions: Record<string, unknown>;
    destination: string;
  }> = [];

  for (let i = 0; i < rulesInput.length; i++) {
    const r = rulesInput[i];
    const check = validateDestinationUrl(String(r?.destination || ''));
    if (!check.ok) {
      return problemResponse({
        code: 'validation_error',
        title: `Invalid rule destination at index ${i}`,
        status: 422,
        detail: check.message,
      });
    }
    validatedRules.push({
      priority: typeof r.priority === 'number' && Number.isFinite(r.priority) ? Math.floor(r.priority) : i + 1,
      label: (r.label || `Rule ${i + 1}`).slice(0, 80),
      conditions: (r.conditions || {}) as Record<string, unknown>,
      destination: check.url,
    });
  }

  await prisma.$transaction(async (tx) => {
    await tx.routingRule.deleteMany({ where: { qrLinkId: link.id } });
    for (const r of validatedRules) {
      await tx.routingRule.create({
        data: {
          qrLinkId: link.id,
          priority: r.priority,
          label: r.label,
          conditions: r.conditions as any,
          destination: r.destination,
        },
      });
    }
  });

  if (auth.actor.environment === 'live') {
    emitWebhookEventAsync({
      workspaceId: auth.actor.workspaceId,
      eventType: 'link.updated',
      payload: { id: link.id, short_code: link.shortCode, rule_count: validatedRules.length },
    });
  }

  const saved = await prisma.routingRule.findMany({
    where: { qrLinkId: link.id },
    orderBy: { priority: 'asc' },
  });

  return NextResponse.json({
    data: saved.map((r) => ({
      id: r.id,
      priority: r.priority,
      label: r.label,
      conditions: r.conditions,
      destination: r.destination,
    })),
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
}
