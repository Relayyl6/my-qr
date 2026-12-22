import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/**
 * GET /api/mailing-lists/[id]/campaigns/[campaignId]/snapshot (Workstream G)
 * Strictly tenant-scoped immutable BroadcastSnapshot reader with SHA-256 verification.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; campaignId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id, campaignId } = await params;
  const campaign = await prisma.customerMailCampaign.findFirst({
    where: { id: campaignId, listId: id, userId: user.id },
    include: { snapshot: true },
  });

  if (!campaign) {
    return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
  }

  const snapshot = campaign.snapshot;
  let integrityVerified = false;
  if (snapshot) {
    const recomputed = crypto
      .createHash('sha256')
      .update(`${snapshot.subject}\n${snapshot.renderedHtml}\n${snapshot.plainText}`)
      .digest('hex');
    integrityVerified = recomputed === snapshot.sha256;
  }

  return NextResponse.json({
    campaign: {
      id: campaign.id,
      subject: campaign.subject,
      status: campaign.status,
      sentAt: campaign.sentAt,
      sentCount: campaign.sentCount,
      recipientCount: campaign.recipientCount,
      recipients: campaign.recipients,
    },
    snapshot: snapshot
      ? {
          id: snapshot.id,
          subject: snapshot.subject,
          preheader: snapshot.preheader,
          renderedHtml: snapshot.renderedHtml,
          plainText: snapshot.plainText,
          renderVersion: snapshot.renderVersion,
          sha256: snapshot.sha256,
          recipientCount: snapshot.recipientCount,
          sentAt: snapshot.sentAt.toISOString(),
        }
      : null,
    integrityVerified,
    isLegacy: !snapshot,
  });
}
