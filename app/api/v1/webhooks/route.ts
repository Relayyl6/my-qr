import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { validateDestinationUrl } from '@/lib/url/validateAndTrack';
import { assertSafeWebhookTarget, encryptWebhookSecret, SUPPORTED_WEBHOOK_EVENTS } from '@/lib/webhooks/security';
import { ENTITLEMENTS } from '@/lib/entitlements';
import { recordAuditEvent } from '@/lib/rbac/workspace';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * GET / POST / DELETE /api/v1/webhooks
 * Endpoints receive signed `DQR-Signature: t=<unix>,v1=<hex>` HMAC-SHA256 payloads.
 * Secrets are stored encrypted with AES-256-GCM so signing verifies cleanly against
 * the plaintext `signing_secret` returned once on creation/rotation.
 */
export const GET = withProblemHandler('v1/webhooks GET', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'webhooks:manage');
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
      supported_events: SUPPORTED_WEBHOOK_EVENTS,
      notice: 'Sandbox keys are isolated from live webhook endpoints.',
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    });
  }

  const endpoints = await prisma.webhookEndpoint.findMany({
    where: { workspaceId: auth.actor.workspaceId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      url: true,
      description: true,
      events: true,
      enabled: true,
      consecutiveFailures: true,
      disabledReason: true,
      secretOverlapEndsAt: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    data: endpoints.map((e) => ({
      id: e.id,
      url: e.url,
      description: e.description,
      events: e.events,
      enabled: e.enabled,
      consecutive_failures: e.consecutiveFailures,
      disabled_reason: e.disabledReason,
      secret_overlap_ends_at: e.secretOverlapEndsAt?.toISOString() ?? null,
      created_at: e.createdAt.toISOString(),
    })),
    supported_events: SUPPORTED_WEBHOOK_EVENTS,
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});

export const POST = withProblemHandler('v1/webhooks POST', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'webhooks:manage');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  if (auth.actor.environment === 'sandbox') {
    return problemResponse({
      code: 'sandbox_restricted',
      title: 'Sandbox keys cannot create live webhook endpoints',
      status: 403,
      detail: 'Use a live API key or session cookie to create webhook endpoints.',
    });
  }

  if (!ENTITLEMENTS[auth.actor.tier]?.routing_webhooks) {
    return problemResponse({
      code: 'entitlement_required',
      title: 'Webhooks require Plus or Ultra',
      status: 403,
      detail: 'Upgrade to Plus or Ultra to create webhook endpoints.',
    });
  }

  const body = (await req.json().catch(() => ({}))) as {
    url?: string;
    events?: string[];
    description?: string;
  };
  const check = validateDestinationUrl(String(body.url || ''));
  if (!check.ok || !check.url.startsWith('https://')) {
    return problemResponse({
      code: 'invalid_request',
      title: 'Invalid webhook URL',
      status: 400,
      detail: 'Webhook URL must be a valid public HTTPS endpoint.',
    });
  }

  const safeTarget = await assertSafeWebhookTarget(check.url);
  if (!safeTarget.ok) {
    return problemResponse({
      code: 'invalid_request',
      title: 'Blocked webhook target',
      status: 400,
      detail: safeTarget.error,
    });
  }

  const rawEvents = Array.isArray(body.events) && body.events.length > 0
    ? body.events.map((e) => String(e).trim()).filter(Boolean)
    : ['link.created', 'link.updated', 'link.deleted', 'link.scan_batch'];
  const invalidEvents = rawEvents.filter((e) => e !== '*' && !(SUPPORTED_WEBHOOK_EVENTS as readonly string[]).includes(e));
  if (invalidEvents.length > 0) {
    return problemResponse({
      code: 'invalid_request',
      title: 'Unsupported webhook event(s)',
      status: 400,
      detail: `Unsupported event(s): ${invalidEvents.join(', ')}. Supported: ${SUPPORTED_WEBHOOK_EVENTS.join(', ')}`,
    });
  }
  const requestedEvents = Array.from(new Set(rawEvents));

  let secretEncrypted: string;
  const secretPlaintext = `whsec_${crypto.randomBytes(24).toString('base64url')}`;
  try {
    secretEncrypted = encryptWebhookSecret(secretPlaintext);
  } catch (err) {
    console.error('[webhooks POST] encryption unavailable:', err);
    return problemResponse({
      code: 'internal_error',
      title: 'Webhook signing key unavailable',
      status: 500,
      detail: 'Server webhook encryption key is not configured.',
    });
  }

  const existingCount = await prisma.webhookEndpoint.count({
    where: { workspaceId: auth.actor.workspaceId },
  });
  if (existingCount >= 20) {
    return problemResponse({
      code: 'limit_reached',
      title: 'Webhook endpoint limit reached',
      status: 402,
      detail: 'Maximum of 20 webhook endpoints per workspace.',
    });
  }

  const created = await prisma.webhookEndpoint.create({
    data: {
      workspaceId: auth.actor.workspaceId,
      createdByUserId: auth.actor.userId,
      url: check.url,
      description: body.description ? String(body.description).trim().slice(0, 140) : null,
      events: requestedEvents,
      secretEncrypted,
      enabled: true,
    },
  });

  await recordAuditEvent({
    workspaceId: auth.actor.workspaceId,
    actorType: auth.actor.authType === 'session' ? 'user' : auth.actor.authType,
    actorId: auth.actor.userId,
    actorLabel: auth.actor.authType,
    action: 'webhook.created',
    resourceType: 'webhook_endpoint',
    resourceId: created.id,
    after: { url: created.url, events: created.events },
  });

  return NextResponse.json(
    {
      data: {
        id: created.id,
        url: created.url,
        description: created.description,
        events: created.events,
        enabled: created.enabled,
        signing_secret: secretPlaintext, // shown once
        signature_header: 'DQR-Signature',
      },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    },
    { status: 201 }
  );
});

export const DELETE = withProblemHandler('v1/webhooks DELETE', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'webhooks:manage');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }
  if (auth.actor.environment === 'sandbox') {
    return problemResponse({
      code: 'sandbox_restricted',
      title: 'Sandbox keys cannot delete live webhook endpoints',
      status: 403,
      detail: 'Use a live API key or session cookie to delete webhook endpoints.',
    });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) {
    return problemResponse({
      code: 'invalid_request',
      title: 'Missing id',
      status: 400,
      detail: 'Query param id is required.',
    });
  }

  const deleted = await prisma.webhookEndpoint.deleteMany({
    where: { id, workspaceId: auth.actor.workspaceId },
  });

  if (deleted.count === 0) {
    return problemResponse({
      code: 'not_found',
      title: 'Webhook endpoint not found',
      status: 404,
      detail: `Webhook "${id}" was not found in this workspace.`,
    });
  }

  await recordAuditEvent({
    workspaceId: auth.actor.workspaceId,
    actorType: auth.actor.authType === 'session' ? 'user' : auth.actor.authType,
    actorId: auth.actor.userId,
    actorLabel: auth.actor.authType,
    action: 'webhook.deleted',
    resourceType: 'webhook_endpoint',
    resourceId: id,
  });

  return NextResponse.json({
    deleted: true,
    id,
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
