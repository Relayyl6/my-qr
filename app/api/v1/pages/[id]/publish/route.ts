import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { FREE_TRIAL_DAYS } from '@/lib/lifecycle/publication';
import { checkEntitlement } from '@/lib/entitlements';
import { emitWebhookEventAsync } from '@/lib/webhooks/dispatch';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/pages/[id]/publish (Appendix E7 + Workstream Y)
 */
export const POST = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/pages/[id]/publish POST',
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
      title: 'Sandbox keys cannot publish live pages',
      status: 403,
      detail: 'Use a live API key or session cookie to publish pages publicly.',
    });
  }

  const { id } = await params;
  const page = await prisma.page.findFirst({
    where: { id, workspaceId: auth.actor.workspaceId },
  });
  if (!page) {
    return problemResponse({ code: 'not_found', title: 'Page not found', status: 404, detail: `Page "${id}" not found.` });
  }

  const isPaid = ['pro', 'plus', 'ultra'].includes(auth.actor.tier.toLowerCase());
  const now = new Date();

  if (isPaid) {
    const alreadyLive = ['live_free', 'live_extension', 'live_paid'].includes(page.publicationState);
    if (!alreadyLive) {
      const liveCount = await prisma.page.count({
        where: {
          workspaceId: auth.actor.workspaceId,
          publicationState: { in: ['live_free', 'live_extension', 'live_paid'] },
        },
      });
      const ent = checkEntitlement({ tier: auth.actor.tier }, 'pages_live', liveCount + 1);
      if (!ent.allowed) {
        return problemResponse({
          code: 'limit_reached',
          title: 'Live page limit reached',
          status: 402,
          detail: ent.reason ?? 'Upgrade to publish more live pages.',
        });
      }
    }

    const updated = await prisma.page.update({
      where: { id: page.id },
      data: {
        publicationState: 'live_paid',
        publishedAt: page.publishedAt ?? now,
        firstPublishedAt: page.firstPublishedAt ?? now,
        publishedDoc: page.doc as any,
        docVersion: { increment: 1 },
      },
    });
    emitWebhookEventAsync({
      workspaceId: auth.actor.workspaceId,
      eventType: 'page.published',
      payload: { id: updated.id, slug: updated.slug, state: updated.publicationState },
    });
    return NextResponse.json({
      data: { id: updated.id, slug: updated.slug, publication_state: updated.publicationState, public_url: `/p/${updated.slug}` },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    });
  }

  const existingLedger = await prisma.freePublishLedger.findUnique({
    where: { userId: auth.actor.workspaceOwnerId },
  });
  if (existingLedger && existingLedger.trialItemId !== page.id) {
    return problemResponse({
      code: 'limit_reached',
      title: 'Free business page trial already used',
      status: 402,
      detail: 'Upgrade to Pro to publish additional pages.',
    });
  }
  const effectiveEnd = existingLedger?.extensionEndsAt ?? existingLedger?.freeEndsAt;
  if (effectiveEnd && effectiveEnd.getTime() <= now.getTime()) {
    return problemResponse({
      code: 'entitlement_required',
      title: 'Free trial expired',
      status: 403,
      detail: 'Your free page trial has expired. Upgrade to Pro to keep this page live.',
    });
  }

  const freeEndsAt = existingLedger?.freeEndsAt ?? new Date(now.getTime() + FREE_TRIAL_DAYS * 86_400_000);
  let updated;
  try {
    updated = await prisma.$transaction(async (tx) => {
      if (!existingLedger) {
        await tx.freePublishLedger.create({
          data: {
            userId: auth.actor.workspaceOwnerId,
            trialItemId: page.id,
            trialItemKind: page.kind,
            firstPublishedAt: now,
            freeEndsAt,
          },
        });
      }
      return tx.page.update({
        where: { id: page.id },
        data: {
          publicationState: page.publicationState === 'live_extension' ? 'live_extension' : 'live_free',
          publishedAt: page.publishedAt ?? now,
          firstPublishedAt: page.firstPublishedAt ?? now,
          freeEndsAt,
          publishedDoc: page.doc as any,
          docVersion: { increment: 1 },
        },
      });
    });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      return problemResponse({
        code: 'limit_reached',
        title: 'Free business page trial already used',
        status: 402,
        detail: 'Upgrade to Pro to publish additional pages.',
      });
    }
    throw err;
  }

  emitWebhookEventAsync({
    workspaceId: auth.actor.workspaceId,
    eventType: 'page.published',
    payload: { id: updated.id, slug: updated.slug, state: updated.publicationState },
  });

  return NextResponse.json({
    data: {
      id: updated.id,
      slug: updated.slug,
      publication_state: updated.publicationState,
      free_ends_at: freeEndsAt.toISOString(),
      public_url: `/p/${updated.slug}`,
    },
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});
