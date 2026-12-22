import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, isPlatformAdminEmail } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/**
 * GET /api/broadcasts/admin/[id]/snapshot
 * Returns immutable BroadcastSnapshot (plus integrity status) for an admin newsletter campaign.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user || !isPlatformAdminEmail(user.email)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  const campaign = await prisma.newsletterCampaign.findUnique({
    where: { id },
    include: { snapshot: true },
  });
  if (!campaign) {
    return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
  }

  const snap = campaign.snapshot;
  const fallbackPlain = campaign.bodyHtml.replace(/<[^>]*>?/gm, ' ').replace(/\s+/g, ' ').trim();
  const computedHashA = snap
    ? crypto.createHash('sha256').update(`${snap.subject}\n${snap.renderedHtml}`).digest('hex')
    : '';
  const computedHashB = snap
    ? crypto.createHash('sha256').update(`${snap.subject}\n${snap.renderedHtml}\n${snap.plainText}`).digest('hex')
    : '';
  const integrityVerified = Boolean(
    snap && (snap.sha256 === computedHashA || snap.sha256 === computedHashB)
  );

  const snapshotPayload = snap
    ? {
        id: snap.id,
        subject: snap.subject,
        preheader: snap.preheader,
        renderedHtml: snap.renderedHtml,
        plainText: snap.plainText,
        renderVersion: snap.renderVersion,
        sha256: snap.sha256,
        recipientCount: snap.recipientCount,
        sentAt: (campaign.sentAt || snap.sentAt).toISOString(),
      }
    : null;

  return NextResponse.json({
    id: campaign.id,
    subject: snap?.subject || campaign.subject,
    renderedHtml: snap?.renderedHtml || campaign.bodyHtml,
    plainText: snap?.plainText || fallbackPlain,
    sha256: snap?.sha256 || null,
    sentAt: campaign.sentAt?.toISOString() || null,
    recipientCount: campaign.recipientCount,
    integrityVerified,
    snapshot: snapshotPayload,
  });
}
