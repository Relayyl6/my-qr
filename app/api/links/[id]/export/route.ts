import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { escapeCsvCell } from '@/lib/url/validateAndTrack';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const adminEmail = (process.env.ADMIN_EMAIL || '__NO_ADMIN_CONFIGURED__').toLowerCase();
  const isAdmin = user.email.toLowerCase() === adminEmail;

  const link = await prisma.qrLink.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      shortCode: true,
      label: true,
      destinationUrl: true,
      userId: true,
      published: true,
      scans: {
        orderBy: { scannedAt: 'desc' },
      },
    },
  });

  if (!link) {
    return NextResponse.json({ error: 'Link not found' }, { status: 404 });
  }

  if (link.userId !== user.id && !isAdmin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!link.published) {
    return NextResponse.json(
      { error: 'Publish this QR link before downloading scan telemetry CSV.' },
      { status: 403 }
    );
  }

  const userTier = (user.tier || 'free').toLowerCase();
  const isEligible = isAdmin || ['pro', 'plus', 'ultra'].includes(userTier);
  if (!isEligible) {
    return NextResponse.json(
      { error: 'CSV Scan History export requires a Pro, Plus, or Ultra subscription.' },
      { status: 403 }
    );
  }

  // Row limits per plan: Pro 100 rows, Plus 1,000 rows, Ultra uncapped (null)
  const maxRows: number | null = isAdmin || userTier === 'ultra' ? null : userTier === 'plus' ? 1000 : 100;
  const scansToExport = maxRows === null ? link.scans : link.scans.slice(0, maxRows);

  // Build formula-safe, properly quoted CSV content (CWE-1236)
  const headers = ['Scanned At (UTC)', 'Device OS', 'Country', 'City', 'Rule Matched', 'Referrer', 'User Agent'];
  const rows = scansToExport.map((s) => [
    escapeCsvCell(s.scannedAt.toISOString()),
    escapeCsvCell(s.device || 'Unknown'),
    escapeCsvCell(s.country || 'Unknown'),
    escapeCsvCell(s.city || 'Unknown'),
    escapeCsvCell(s.ruleFiredId || 'Default Destination'),
    escapeCsvCell(s.referrer || 'Direct / Camera App'),
    escapeCsvCell(s.userAgent || 'Unknown'),
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="dynamicqr-scans-${link.shortCode}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
