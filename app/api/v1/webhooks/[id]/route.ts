import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { encryptWebhookSecret, SUPPORTED_WEBHOOK_EVENTS } from '@/lib/webhooks/security';
import { ENTITLEMENTS } from '@/lib/entitlements';
import { recordAuditEvent } from '@/lib/rbac/workspace';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * PATCH / DELETE /api/v1/webhooks/[id]
 * Supports enabling/disabling an endpoint, updating subscribed events, and
 * rotating the signing secret with a 24-hour dual-signature overlap window.
 */
export const PATCH = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/webhooks/[id] PATCH',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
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
      title: 'Sandbox keys cannot modify live webhook endpoints',
      status: 403,
      detail: 'Use a live API key or session cookie to manage webhook endpoints.',
    });
  }

  const { id } = await params;
  const existing = await prisma.webhookEndpoint.findFirst({
    where: { id, workspaceId: auth.actor.workspaceId },
  });
  if (!existing) {
    return problemResponse({
      code: 'not_found',
      title: 'Webhook endpoint not found',
      status: 404,
      detail: `Webhook "${id}" not found.`,
    });
  }

  const rawBody = await req.json().catch(() => null);
  const body = (rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody) ? rawBody : {}) as {
    enabled?: boolean;
    events?: string[];
    description?: string | null;
    rotateSecret?: boolean;
    rotate_secret?: boolean;
  };
  const shouldRotateSecret = Boolean(body.rotateSecret ?? body.rotate_secret);

  let newSecretPlaintext: string | undefined;
  const updateData: Record<string, unknown> = {};

  if (typeof body.enabled === 'boolean') {
    if (body.enabled && !ENTITLEMENTS[auth.actor.tier]?.routing_webhooks) {
      return problemResponse({
        code: 'entitlement_required',
        title: 'Webhooks require Plus or Ultra',
        status: 403,
        detail: 'Upgrade to Plus or Ultra to enable webhook endpoints.',
      });
    }
    updateData.enabled = body.enabled;
    if (body.enabled) {
      updateData.consecutiveFailures = 0;
      updateData.disabledReason = null;
    }
  }
  if (body.description !== undefined) {
    updateData.description = body.description ? String(body.description).trim().slice(0, 140) : null;
  }
  if (Array.isArray(body.events)) {
    const deduped = Array.from(new Set(body.events.map((e) => String(e).trim()).filter(Boolean)));
    const invalid = deduped.filter((e) => e !== '*' && !(SUPPORTED_WEBHOOK_EVENTS as readonly string[]).includes(e));
    if (deduped.length === 0 || invalid.length > 0) {
      return problemResponse({
        code: 'invalid_request',
        title: 'Invalid event list',
        status: 400,
        detail:
          invalid.length > 0
            ? `Unsupported event(s): ${invalid.join(', ')}. Supported: ${SUPPORTED_WEBHOOK_EVENTS.join(', ')}`
            : `Select at least one supported event: ${SUPPORTED_WEBHOOK_EVENTS.join(', ')}`,
      });
    }
    updateData.events = deduped;
  }
  if (shouldRotateSecret) {
    newSecretPlaintext = `whsec_${crypto.randomBytes(24).toString('base64url')}`;
    try {
      updateData.secretEncrypted = encryptWebhookSecret(newSecretPlaintext);
    } catch {
      return problemResponse({
        code: 'internal_error',
        title: 'Webhook signing key unavailable',
        status: 500,
        detail: 'Server webhook encryption key is not configured.',
      });
    }
    updateData.previousSecretEncrypted = existing.secretEncrypted;
    updateData.secretOverlapEndsAt = new Date(Date.now() + 24 * 60 * 60_000);
  }

  const updated = await prisma.webhookEndpoint.update({
    where: { id: existing.id },
    data: updateData,
    select: {
      id: true,
      url: true,
      description: true,
      events: true,
      enabled: true,
      consecutiveFailures: true,
      disabledReason: true,
      secretOverlapEndsAt: true,
    },
  });

  await recordAuditEvent({
    workspaceId: auth.actor.workspaceId,
    actorType: auth.actor.authType === 'session' ? 'user' : auth.actor.authType,
    actorId: auth.actor.userId,
    actorLabel: auth.actor.authType,
    action: shouldRotateSecret ? 'webhook.secret_rotated' : 'webhook.updated',
    resourceType: 'webhook_endpoint',
    resourceId: updated.id,
    after: { enabled: updated.enabled, events: updated.events, rotated: shouldRotateSecret },
  });

  return NextResponse.json({
    data: {
      id: updated.id,
      url: updated.url,
      description: updated.description,
      events: updated.events,
      enabled: updated.enabled,
      consecutive_failures: updated.consecutiveFailures,
      disabled_reason: updated.disabledReason,
      secret_overlap_ends_at: updated.secretOverlapEndsAt?.toISOString() ?? null,
      ...(newSecretPlaintext ? { signing_secret: newSecretPlaintext } : {}),
    },
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});

export const DELETE = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/webhooks/[id] DELETE',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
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
      title: 'Sandbox keys cannot modify live webhook endpoints',
      status: 403,
      detail: 'Use a live API key or session cookie to manage webhook endpoints.',
    });
  }

  const { id } = await params;
  const deleted = await prisma.webhookEndpoint.deleteMany({
    where: { id, workspaceId: auth.actor.workspaceId },
  });

  if (deleted.count === 0) {
    return problemResponse({
      code: 'not_found',
      title: 'Webhook endpoint not found',
      status: 404,
      detail: `Webhook "${id}" not found.`,
    });
  }

  await recordAuditEvent({
    workspaceId: auth.actor.workspaceId,
    actorType: auth.actor.authType === 'session' ? 'user' : auth.actor.authType,
    actorId: auth.actor.apiKeyId || auth.actor.oauthTokenId || auth.actor.userId,
    actorLabel: auth.actor.apiKeyId ? `api_key:${auth.actor.apiKeyId.slice(-6)}` : auth.actor.userId,
    action: 'webhook.deleted',
    resourceType: 'webhook_endpoint',
    resourceId: id,
    ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
    userAgent: req.headers.get('user-agent'),
  }).catch(() => {});

  return NextResponse.json({
    deleted: true,
    id,
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
