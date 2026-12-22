import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth, hashApiKey } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { validateDestinationUrl } from '@/lib/url/validateAndTrack';
import { ENTITLEMENTS } from '@/lib/entitlements';

export const dynamic = 'force-dynamic';

/**
 * GET / POST / DELETE /api/v1/webhooks (Appendix E11)
 * Endpoints receive signed `DQR-Signature: t=<unix>,v1=<hex>` HMAC-SHA256 payloads.
 */
export async function GET(req: NextRequest) {
  const auth = await resolveV1Auth(req, 'webhooks:manage');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const endpoints = await prisma.webhookEndpoint.findMany({
    where: { workspaceId: auth.actor.workspaceId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      url: true,
      events: true,
      enabled: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    data: endpoints.map((e) => ({
      id: e.id,
      url: e.url,
      events: e.events,
      enabled: e.enabled,
      created_at: e.createdAt.toISOString(),
    })),
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
}

export async function POST(req: NextRequest) {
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
      detail: 'Upgrade to Plus or Ultra to create webhook endpoints.',
    });
  }

  const body = (await req.json().catch(() => ({}))) as {
    url?: string;
    events?: string[];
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

  const secretPlaintext = `whsec_${crypto.randomBytes(24).toString('base64url')}`;
  const created = await prisma.webhookEndpoint.create({
    data: {
      workspaceId: auth.actor.workspaceId,
      createdByUserId: auth.actor.userId,
      url: check.url,
      events: Array.isArray(body.events) && body.events.length > 0 ? body.events : ['link.updated', 'link.scan_batch'],
      secretEncrypted: hashApiKey(secretPlaintext),
      enabled: true,
    },
  });

  return NextResponse.json(
    {
      data: {
        id: created.id,
        url: created.url,
        events: created.events,
        enabled: created.enabled,
        signing_secret: secretPlaintext, // shown once
        signature_header: 'DQR-Signature',
      },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    },
    { status: 201 }
  );
}

export async function DELETE(req: NextRequest) {
  const auth = await resolveV1Auth(req, 'webhooks:manage');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) {
    return problemResponse({ code: 'invalid_request', title: 'Missing id', status: 400, detail: 'Query param id is required.' });
  }

  await prisma.webhookEndpoint.deleteMany({
    where: { id, workspaceId: auth.actor.workspaceId },
  });

  return NextResponse.json({
    deleted: true,
    id,
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
}
