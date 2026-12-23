import { NextResponse } from 'next/server';
import { getCurrentUser, isPlatformAdminEmail } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  if (isPlatformAdminEmail(email)) return true;
  const fallback = (process.env.ADMIN_EMAIL || 'oseghaleleonard39@gmail.com').trim().toLowerCase();
  return email.trim().toLowerCase() === fallback;
}

/**
 * GET /api/wrapped/documents
 * Lists saved Wrapped snapshots for the Admin Wrapped Studio library.
 */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!isAdminEmail(user.email)) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const documents = await prisma.wrappedDocument.findMany({
      orderBy: { updatedAt: 'desc' },
      take: 50,
      select: {
        id: true,
        scope: true,
        workspaceId: true,
        periodKey: true,
        periodLabel: true,
        periodStartLagos: true,
        periodEndLagos: true,
        version: true,
        slug: true,
        status: true,
        publicShareEnabled: true,
        showLocationsPublic: true,
        hideLabelsPublic: true,
        revokedAt: true,
        totalScans: true,
        uniqueVisitors: true,
        archetypeKey: true,
        slidesJson: true,
        themeJson: true,
        timezone: true,
        sourceWatermark: true,
        publishedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ documents }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('[wrapped/documents GET]', err);
    return NextResponse.json({ error: 'Could not load Wrapped library.' }, { status: 500 });
  }
}
