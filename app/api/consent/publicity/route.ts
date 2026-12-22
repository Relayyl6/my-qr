import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ensureActiveWorkspace } from '@/lib/rbac/workspace';

export const dynamic = 'force-dynamic';

const CONSENT_COPY_VERSION = '2026-12-v1';

const UpdateConsentSchema = z.object({
  pageId: z.string().optional(),
  microSaasItemId: z.string().optional(),
  landingPageId: z.string().optional(),
  listedInDirectory: z.boolean(),
  featuredInBroadcasts: z.boolean(),
  source: z.enum(['create_flow', 'edit_flow', 'bio_editor', 'settings']).default('settings'),
});

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const ws = await ensureActiveWorkspace(user.id);
  const { searchParams } = new URL(req.url);
  const pageId = searchParams.get('pageId') || undefined;
  const microSaasItemId = searchParams.get('microSaasItemId') || undefined;
  const landingPageId = searchParams.get('landingPageId') || undefined;

  const consent = await prisma.publicityConsent.findFirst({
    where: {
      workspaceId: ws.workspaceId,
      userId: user.id,
      ...(pageId ? { pageId } : {}),
      ...(microSaasItemId ? { microSaasItemId } : {}),
      ...(landingPageId ? { landingPageId } : {}),
      ...(!pageId && !microSaasItemId && !landingPageId
        ? { pageId: null, microSaasItemId: null, landingPageId: null }
        : {}),
    },
    include: {
      events: { orderBy: { createdAt: 'desc' }, take: 10 },
    },
  });

  return NextResponse.json({
    consent: consent || {
      listedInDirectory: false,
      featuredInBroadcasts: false,
      consentVersion: CONSENT_COPY_VERSION,
      consentedAt: null,
      revokedAt: null,
      events: [],
    },
  });
}

export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const raw = await req.json().catch(() => null);
  const parsed = UpdateConsentSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid consent payload', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const ws = await ensureActiveWorkspace(user.id);
  const { pageId, microSaasItemId, landingPageId, listedInDirectory, featuredInBroadcasts, source } =
    parsed.data;
  const grantedAny = listedInDirectory || featuredInBroadcasts;
  const now = new Date();
  const forwarded = req.headers.get('x-forwarded-for') || '';
  const ipHash = forwarded
    ? crypto.createHash('sha256').update(forwarded.split(',')[0].trim()).digest('hex').slice(0, 16)
    : null;

  const existing = await prisma.publicityConsent.findFirst({
    where: {
      workspaceId: ws.workspaceId,
      userId: user.id,
      pageId: pageId ?? null,
      microSaasItemId: microSaasItemId ?? null,
      landingPageId: landingPageId ?? null,
    },
  });

  const action = !existing
    ? grantedAny
      ? 'granted'
      : 'revoked'
    : grantedAny
      ? 'updated'
      : 'revoked';

  const saved = await prisma.$transaction(async (tx) => {
    const record = existing
      ? await tx.publicityConsent.update({
          where: { id: existing.id },
          data: {
            listedInDirectory,
            featuredInBroadcasts,
            consentedAt: grantedAny ? existing.consentedAt || now : existing.consentedAt,
            consentedBy: grantedAny ? user.id : existing.consentedBy,
            revokedAt: grantedAny ? null : now,
            revokedBy: grantedAny ? null : user.id,
            consentVersion: CONSENT_COPY_VERSION,
            source,
          },
        })
      : await tx.publicityConsent.create({
          data: {
            workspaceId: ws.workspaceId,
            userId: user.id,
            pageId: pageId ?? null,
            microSaasItemId: microSaasItemId ?? null,
            landingPageId: landingPageId ?? null,
            listedInDirectory,
            featuredInBroadcasts,
            consentedAt: grantedAny ? now : null,
            consentedBy: grantedAny ? user.id : null,
            revokedAt: grantedAny ? null : now,
            revokedBy: grantedAny ? null : user.id,
            consentVersion: CONSENT_COPY_VERSION,
            source,
          },
        });

    await tx.publicityConsentEvent.create({
      data: {
        consentId: record.id,
        actorId: user.id,
        action,
        listedInDirectory,
        featuredInBroadcasts,
        consentVersion: CONSENT_COPY_VERSION,
        consentCopyVersion: CONSENT_COPY_VERSION,
        source,
        ipHash,
      },
    });

    if (microSaasItemId) {
      await tx.microSaasItem.updateMany({
        where: { id: microSaasItemId, userId: user.id },
        data: { listedInDirectory, featuredInBroadcasts },
      });
    }
    if (landingPageId) {
      await tx.landingPage.updateMany({
        where: { id: landingPageId, qrLink: { userId: user.id } },
        data: { listedInDirectory, featuredInBroadcasts },
      });
    }

    return record;
  });

  return NextResponse.json({ consent: saved });
}
