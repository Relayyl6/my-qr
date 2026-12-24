import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import {
  decryptWebhookSecret,
  sendSignedWebhookHttp,
  signWebhookPayload,
} from '@/lib/webhooks/security';
import { ENTITLEMENTS } from '@/lib/entitlements';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/webhooks/[id]/test
 * Dispatches a real, SSRF-safe, AES-decrypted signed `DQR-Signature` test event
 * (no redirect following, full private/CGNAT/IPv6 blocking) and logs the delivery.
 */
export const POST = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/webhooks/[id]/test POST',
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

  if (!ENTITLEMENTS[auth.actor.tier]?.routing_webhooks) {
    return problemResponse({
      code: 'entitlement_required',
      title: 'Webhooks require Plus or Ultra',
      status: 403,
      detail: 'Upgrade to Plus or Ultra to test webhook endpoints.',
    });
  }

  const { id } = await params;
  const endpoint = await prisma.webhookEndpoint.findFirst({
    where: { id, workspaceId: auth.actor.workspaceId },
  });
  if (!endpoint) {
    return problemResponse({
      code: 'not_found',
      title: 'Webhook endpoint not found',
      status: 404,
      detail: `Webhook "${id}" not found.`,
    });
  }

  const decryptedSecret = decryptWebhookSecret(endpoint.secretEncrypted);
  if (!decryptedSecret) {
    return problemResponse({
      code: 'invalid_request',
      title: 'Webhook signing secret requires rotation',
      status: 409,
      detail:
        'This endpoint uses a legacy non-decryptable secret. Click Rotate Secret so signed deliveries match your secret.',
    });
  }

  const eventId = `evt_${crypto.randomBytes(8).toString('hex')}`;
  const eventPayload = {
    endpoint_id: endpoint.id,
    workspace_id: endpoint.workspaceId,
    test: true,
  };

  const overlapActive =
    Boolean(endpoint.previousSecretEncrypted && endpoint.secretOverlapEndsAt) &&
    endpoint.secretOverlapEndsAt!.getTime() > Date.now();
  const previousSecret = overlapActive
    ? decryptWebhookSecret(endpoint.previousSecretEncrypted)
    : null;

  let httpStatus = 200;
  let delivered = false;
  let errorMsg: string | null = null;
  let latencyMs = 1;
  let responseSnippet: string | null = null;
  let signatureHeader = signWebhookPayload(
    decryptedSecret,
    Math.floor(Date.now() / 1000),
    JSON.stringify({ id: eventId, type: 'webhook.test', data: eventPayload })
  );

  if (auth.actor.environment === 'sandbox') {
    delivered = true;
    httpStatus = 200;
  } else {
    const res = await sendSignedWebhookHttp({
      url: endpoint.url,
      secret: decryptedSecret,
      previousSecret,
      eventType: 'webhook.test',
      eventId,
      payload: eventPayload,
      timeoutMs: 6000,
    });
    delivered = res.ok;
    httpStatus = res.httpStatus ?? 0;
    latencyMs = Math.max(1, res.responseTimeMs);
    errorMsg = res.errorMessage;
    responseSnippet = res.responseBodySnippet;
    signatureHeader = res.signatureHeader;
  }

  if (auth.actor.environment !== 'sandbox') {
    await prisma.webhookDelivery
      .create({
        data: {
          endpointId: endpoint.id,
          workspaceId: endpoint.workspaceId,
          eventId,
          eventType: 'webhook.test',
          payloadJson: { id: eventId, type: 'webhook.test', data: eventPayload },
          status: delivered ? 'delivered' : 'failed',
          attemptCount: 1,
          lastStatusCode: httpStatus || null,
          lastLatencyMs: latencyMs,
          lastResponseSnippet: responseSnippet,
          lastError: errorMsg,
          deliveredAt: delivered ? new Date() : null,
        },
      })
      .catch((err) => console.error('[webhook test delivery log]', err));
  }

  return NextResponse.json({
    data: {
      event_id: eventId,
      endpoint_id: endpoint.id,
      delivered,
      http_status: httpStatus,
      latency_ms: latencyMs,
      signature_header: signatureHeader,
      error: errorMsg,
      simulated: auth.actor.environment === 'sandbox',
    },
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
