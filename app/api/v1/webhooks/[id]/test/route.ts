import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/webhooks/[id]/test
 * Dispatches a signed DQR-Signature test event and logs the delivery attempt.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await resolveV1Auth(req, 'webhooks:manage');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const { id } = await params;
  const endpoint = await prisma.webhookEndpoint.findFirst({
    where: { id, workspaceId: auth.actor.workspaceId },
  });
  if (!endpoint) {
    return problemResponse({ code: 'not_found', title: 'Webhook endpoint not found', status: 404, detail: `Webhook "${id}" not found.` });
  }

  const eventId = `evt_${crypto.randomBytes(8).toString('hex')}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const payload = JSON.stringify({
    id: eventId,
    type: 'webhook.test',
    api_version: '2026-12-01',
    created_at: new Date().toISOString(),
    data: { endpoint_id: endpoint.id, workspace_id: endpoint.workspaceId },
  });

  const sigHex = crypto
    .createHmac('sha256', endpoint.secretEncrypted || 'dqr_test_secret')
    .update(`${timestamp}.${payload}`)
    .digest('hex');
  const signatureHeader = `t=${timestamp},v1=${sigHex}`;

  let httpStatus = 200;
  let delivered = false;
  let errorMsg: string | null = null;

  const startedAt = Date.now();
  if (auth.actor.environment === 'sandbox') {
    delivered = true;
    httpStatus = 200;
  } else {
    try {
      const res = await fetch(endpoint.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'DQR-Signature': signatureHeader,
          'User-Agent': 'DynamicQR-Webhooks/1.0',
        },
        body: payload,
        signal: AbortSignal.timeout(5000),
      });
      httpStatus = res.status;
      delivered = res.ok;
      if (!res.ok) errorMsg = `HTTP ${res.status}`;
    } catch (e: unknown) {
      httpStatus = 0;
      delivered = false;
      errorMsg = e instanceof Error ? e.message : 'Delivery timeout';
    }
  }
  const latencyMs = Math.max(1, Date.now() - startedAt);

  // Persist delivery log row so GET /api/v1/webhooks/[id]/deliveries reflects this test ping
  await prisma.webhookDelivery
    .create({
      data: {
        endpointId: endpoint.id,
        workspaceId: endpoint.workspaceId,
        eventId,
        eventType: 'webhook.test',
        payloadJson: JSON.parse(payload),
        status: delivered ? 'delivered' : 'failed',
        attemptCount: 1,
        lastStatusCode: httpStatus || null,
        lastLatencyMs: latencyMs,
        lastError: errorMsg,
        deliveredAt: delivered ? new Date() : null,
      },
    })
    .catch(() => {});

  return NextResponse.json({
    data: {
      event_id: eventId,
      endpoint_id: endpoint.id,
      delivered,
      http_status: httpStatus,
      signature_header: signatureHeader,
      error: errorMsg,
      simulated: auth.actor.environment === 'sandbox',
    },
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
}
