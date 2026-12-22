import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { FREE_TRIAL_DAYS } from '@/lib/lifecycle/publication';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/pages/[id]/publish (Appendix E7 + Workstream Y)
 */
export async function POST(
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
  const page = await prisma.page.findFirst({
    where: { id, createdById: auth.actor.userId },
  });
  if (!page) {
    return problemResponse({ code: 'not_found', title: 'Page not found', status: 404, detail: `Page "${id}" not found.` });
  }

  const isPaid = ['pro', 'plus', 'ultra'].includes(auth.actor.tier.toLowerCase());
  const now = new Date();

  if (isPaid) {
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
    return NextResponse.json({
      data: { id: updated.id, slug: updated.slug, publication_state: updated.publicationState, public_url: `/p/${updated.slug}` },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    });
  }

  const existingLedger = await prisma.freePublishLedger.findUnique({
    where: { userId: auth.actor.userId },
  });
  if (existingLedger && existingLedger.trialItemId !== page.id) {
    return problemResponse({
      code: 'limit_reached',
      title: 'Free business page trial already used',
      status: 402,
      detail: 'Upgrade to Pro to publish additional pages.',
    });
  }

  const freeEndsAt = existingLedger?.freeEndsAt ?? new Date(now.getTime() + FREE_TRIAL_DAYS * 86_400_000);
  const updated = await prisma.$transaction(async (tx) => {
    if (!existingLedger) {
      await tx.freePublishLedger.create({
        data: {
          userId: auth.actor.userId,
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
        publicationState: 'live_free',
        publishedAt: page.publishedAt ?? now,
        firstPublishedAt: page.firstPublishedAt ?? now,
        freeEndsAt,
        publishedDoc: page.doc as any,
        docVersion: { increment: 1 },
      },
    });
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
}
