import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/**
 * GET /api/broadcasts/admin/[id]/snapshot (Workstream G)
 * Returns immutable BroadcastSnapshot for an admin newsletter campaign.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  const adminEmail = (process.env.ADMIN_EMAIL || 'oseghaleleonard39@gmail.com').toLowerCase();
  if (!user || user.email.toLowerCase() !== adminEmail) {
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

  return NextResponse.json({
    id: campaign.id,
    subject: campaign.snapshot?.subject || campaign.subject,
    renderedHtml: campaign.snapshot?.renderedHtml || campaign.bodyHtml,
    plainText:
      campaign.snapshot?.plainText ||
      campaign.bodyHtml.replace(/<[^>]*>?/gm, ' ').replace(/\s+/g, ' ').trim(),
    sha256: campaign.snapshot?.sha256 || null,
    sentAt: campaign.sentAt?.toISOString() || null,
    recipientCount: campaign.recipientCount,
  });
}
