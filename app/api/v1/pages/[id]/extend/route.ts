import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { EXTENSION_DAYS } from '@/lib/lifecycle/publication';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/pages/[id]/extend
 * Grants the one-time 5-day free-trial extension on an eligible page.
 */
export const POST = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/pages/[id]/extend POST',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const auth = await resolveV1Auth(req, 'pages:write');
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
      title: 'Sandbox keys cannot extend live page trials',
      status: 403,
      detail: 'Use a live API key or session cookie to extend a free-trial page.',
    });
  }

  const { id } = await params;
  const page = await prisma.page.findFirst({
    where: { id, workspaceId: auth.actor.workspaceId },
  });
  if (!page) {
    return problemResponse({ code: 'not_found', title: 'Page not found', status: 404, detail: `Page "${id}" not found.` });
  }

  if (page.publicationState !== 'live_free') {
    return problemResponse({
      code: 'conflict',
      title: 'Page is not eligible for free trial extension',
      status: 409,
      detail: `Only active free-trial pages can be extended (current state: ${page.publicationState}).`,
    });
  }

  if (page.freeEndsAt && page.freeEndsAt.getTime() < Date.now()) {
    return problemResponse({
      code: 'conflict',
      title: 'Free trial already expired',
      status: 409,
      detail: 'This page free trial has already ended. Upgrade to republish immediately.',
    });
  }

  const baseEnd = page.freeEndsAt ? page.freeEndsAt.getTime() : Date.now();
  const extensionEndsAt = new Date(Math.max(baseEnd, Date.now()) + EXTENSION_DAYS * 86_400_000);

  const updated = await prisma.$transaction(async (tx) => {
    const ledgerUpdate = await tx.freePublishLedger.updateMany({
      where: { userId: auth.actor.workspaceOwnerId, trialItemId: page.id, extensionUsed: false },
      data: {
        extensionUsed: true,
        extensionGrantedAt: new Date(),
        extensionSource: 'api_v1',
        extensionEndsAt,
      },
    });
    if (ledgerUpdate.count !== 1) {
      return null;
    }
    const pageUpdate = await tx.page.updateMany({
      where: { id: page.id, workspaceId: auth.actor.workspaceId, extensionUsed: false, publicationState: 'live_free' },
      data: {
        publicationState: 'live_extension',
        extensionUsed: true,
        extensionEndsAt,
      },
    });
    if (pageUpdate.count !== 1) {
      throw new Error('PAGE_EXTENSION_RACE');
    }
    return tx.page.findUnique({ where: { id: page.id } });
  }).catch((err: Error) => {
    if (err.message === 'PAGE_EXTENSION_RACE') return null;
    throw err;
  });

  if (!updated) {
    return problemResponse({
      code: 'conflict',
      title: 'Trial extension already used',
      status: 409,
      detail: 'The one-time 5-day extension has already been applied to this workspace.',
    });
  }

  return NextResponse.json({
    data: {
      page_id: updated.id,
      state: updated.publicationState,
      extension_used: updated.extensionUsed,
      extension_ends_at: extensionEndsAt.toISOString(),
    },
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
