import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/v1/problem';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { validateDestinationUrl } from '@/lib/url/validateAndTrack';
import { formatShortUrl } from '@/lib/short-url';
import { APP_URL } from '@/lib/config';
import { emitWebhookEventAsync } from '@/lib/webhooks/dispatch';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

function serializeLink(l: {
  id: string;
  label: string | null;
  type: string;
  published: boolean;
  shortCode: string;
  destinationUrl: string;
  scanCount: number;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: l.id,
    title: l.label,
    kind: l.type === 'landing-page' ? 'page' : 'qr_code',
    status: l.published ? 'active' : 'paused',
    code: l.shortCode,
    short_url: formatShortUrl({ code: l.shortCode }, { domain: APP_URL }),
    destination: l.destinationUrl,
    scan_count: l.scanCount,
    version: l.version,
    created_at: l.createdAt.toISOString(),
    updated_at: l.updatedAt.toISOString(),
  };
}

export const GET = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/links/[id] GET',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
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
    where: {
      id,
      userId: auth.actor.workspaceOwnerId,
      environment: auth.actor.environment,
      isArchived: false,
    },
  });
  if (!link) {
    return problemResponse({
      code: 'not_found',
      title: 'Link not found',
      status: 404,
      detail: `Link "${id}" does not exist in this ${auth.actor.environment} workspace.`,
    });
  }

  return NextResponse.json(
    {
      data: serializeLink(link),
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    },
    { headers: { ETag: `"${link.version}"` } }
  );
});

export const PATCH = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/links/[id] PATCH',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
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
  const existing = await prisma.qrLink.findFirst({
    where: {
      id,
      userId: auth.actor.workspaceOwnerId,
      environment: auth.actor.environment,
      isArchived: false,
    },
  });
  if (!existing) {
    return problemResponse({
      code: 'not_found',
      title: 'Link not found',
      status: 404,
      detail: `Link "${id}" does not exist in this ${auth.actor.environment} workspace.`,
    });
  }

  const ifMatch = req.headers.get('if-match');
  if (ifMatch) {
    const cleaned = ifMatch.replace(/^W\//i, '').replace(/"/g, '').replace(/^v/i, '').trim();
    if (cleaned !== String(existing.version)) {
      return problemResponse({
        code: 'stale_version',
        title: 'Version conflict',
        status: 412,
        detail: `Expected version "${existing.version}", received ${ifMatch}.`,
      });
    }
  }

  const body = (await req.json().catch(() => null)) as {
    destination?: string;
    title?: string;
    status?: 'active' | 'paused';
  } | null;

  const data: { destinationUrl?: string; label?: string; published?: boolean; version: number } = {
    version: existing.version + 1,
  };

  if (typeof body?.destination === 'string') {
    const check = validateDestinationUrl(body.destination);
    if (!check.ok) {
      return problemResponse({
        code: 'invalid_request',
        title: 'Invalid destination URL',
        status: 400,
        detail: check.message,
        errors: [{ field: 'destination', message: check.message }],
      });
    }
    data.destinationUrl = check.url;
  }

  if (typeof body?.title === 'string') {
    data.label = body.title.trim().slice(0, 80);
  }
  if (body?.status === 'active' || body?.status === 'paused') {
    data.published = body.status === 'active';
  }

  const updateRes = await prisma.qrLink.updateMany({
    where: {
      id: existing.id,
      userId: auth.actor.workspaceOwnerId,
      version: existing.version,
    },
    data,
  });

  if (updateRes.count !== 1) {
    return problemResponse({
      code: 'stale_version',
      title: 'Version conflict',
      status: 412,
      detail: 'This link was modified concurrently. Refetch to obtain the latest ETag and retry.',
    });
  }

  const updated = await prisma.qrLink.findUnique({ where: { id: existing.id } });
  if (!updated) {
    return problemResponse({
      code: 'not_found',
      title: 'Link not found',
      status: 404,
      detail: `Link "${id}" no longer exists.`,
    });
  }

  if (auth.actor.environment === 'live') {
    emitWebhookEventAsync({
      workspaceId: auth.actor.workspaceId,
      eventType: 'link.updated',
      payload: {
        id: updated.id,
        short_code: updated.shortCode,
        destination: updated.destinationUrl,
        status: updated.published ? 'active' : 'paused',
        version: updated.version,
      },
    });
  }

  return NextResponse.json(
    {
      data: serializeLink(updated),
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    },
    { headers: { ETag: `"${updated.version}"` } }
  );
});

export const DELETE = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/links/[id] DELETE',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const auth = await resolveV1Auth(req, 'links:delete');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const { id } = await params;
  const existing = await prisma.qrLink.findFirst({
    where: {
      id,
      userId: auth.actor.workspaceOwnerId,
      environment: auth.actor.environment,
      isArchived: false,
    },
  });
  if (!existing) {
    return problemResponse({
      code: 'not_found',
      title: 'Link not found',
      status: 404,
      detail: `Link "${id}" does not exist in this workspace.`,
    });
  }

  await prisma.qrLink.update({
    where: { id: existing.id },
    data: { isArchived: true, published: false, version: existing.version + 1 },
  });

  if (auth.actor.environment === 'live') {
    emitWebhookEventAsync({
      workspaceId: auth.actor.workspaceId,
      eventType: 'link.deleted',
      payload: { id: existing.id, short_code: existing.shortCode },
    });
  }

  return NextResponse.json({
    deleted: true,
    id: existing.id,
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
