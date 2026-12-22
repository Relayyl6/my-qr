/**
 * Resumable DailyScanRollup backfill script (Workstream J2).
 * Groups historical Scan rows into Africa/Lagos (UTC+1) daily rollups using RollupBackfillCursor.
 * Usage: npx tsx scripts/backfill-daily-rollups.ts
 */
import { prisma } from '../lib/prisma';

const LAGOS_OFFSET_MS = 60 * 60 * 1000; // Africa/Lagos is UTC+1 year-round (no DST)

function toLagosDateAndHour(d: Date): { lagosDate: string; lagosHour: number } {
  const shifted = new Date(d.getTime() + LAGOS_OFFSET_MS);
  return {
    lagosDate: shifted.toISOString().slice(0, 10),
    lagosHour: shifted.getUTCHours(),
  };
}

async function main() {
  const cursorId = 'scan_table';
  const cursor = await prisma.rollupBackfillCursor.upsert({
    where: { id: cursorId },
    create: { id: cursorId, status: 'running', processedCount: 0 },
    update: { status: 'running', lastError: null },
  });

  let lastId = cursor.lastProcessedId || undefined;
  let processed = cursor.processedCount || 0;
  const BATCH = 250;

  while (true) {
    const scans = await prisma.scan.findMany({
      ...(lastId ? { cursor: { id: lastId }, skip: 1 } : {}),
      orderBy: { id: 'asc' },
      take: BATCH,
      include: {
        qrLink: {
          select: {
            id: true,
            userId: true,
            shortCode: true,
            label: true,
            user: { select: { activeWorkspaceId: true } },
          },
        },
      },
    });

    if (scans.length === 0) break;

    const buckets = new Map<
      string,
      {
        workspaceId: string;
        lagosDate: string;
        sourceId: string;
        sourceTitle: string;
        sourceSlug: string;
        totalScans: number;
        byDevice: Record<string, number>;
        byCountry: Record<string, number>;
        byHour: number[];
      }
    >();

    for (const scan of scans) {
      const wsId = scan.qrLink.user?.activeWorkspaceId || scan.qrLink.userId || 'anonymous';
      const { lagosDate, lagosHour } = toLagosDateAndHour(scan.scannedAt);
      const key = `${wsId}|${lagosDate}|${scan.qrLink.id}`;
      let b = buckets.get(key);
      if (!b) {
        b = {
          workspaceId: wsId,
          lagosDate,
          sourceId: scan.qrLink.id,
          sourceTitle: scan.qrLink.label || scan.qrLink.shortCode,
          sourceSlug: scan.qrLink.shortCode,
          totalScans: 0,
          byDevice: {},
          byCountry: {},
          byHour: Array(24).fill(0),
        };
        buckets.set(key, b);
      }
      b.totalScans += 1;
      const dev = (scan.device || 'other').toLowerCase();
      b.byDevice[dev] = (b.byDevice[dev] || 0) + 1;
      if (scan.country) {
        const c = scan.country.toUpperCase();
        b.byCountry[c] = (b.byCountry[c] || 0) + 1;
      }
      b.byHour[lagosHour] = (b.byHour[lagosHour] || 0) + 1;
    }

    for (const b of Array.from(buckets.values())) {
      const existing = await prisma.dailyScanRollup.findUnique({
        where: {
          workspaceId_lagosDate_sourceKind_sourceId: {
            workspaceId: b.workspaceId,
            lagosDate: b.lagosDate,
            sourceKind: 'qr_link',
            sourceId: b.sourceId,
          },
        },
      });

      if (!existing) {
        await prisma.dailyScanRollup.create({
          data: {
            workspaceId: b.workspaceId,
            lagosDate: b.lagosDate,
            sourceKind: 'qr_link',
            sourceId: b.sourceId,
            sourceTitle: b.sourceTitle,
            sourceSlug: b.sourceSlug,
            totalScans: b.totalScans,
            uniqueVisitors: b.totalScans,
            byDevice: b.byDevice,
            byCountry: b.byCountry,
            byCity: {},
            byReferrer: {},
            byUtmSource: {},
            byUtmMedium: {},
            byUtmCampaign: {},
            byHour: b.byHour,
            byRuleFired: {},
          },
        });
      }
    }

    lastId = scans[scans.length - 1].id;
    processed += scans.length;

    await prisma.rollupBackfillCursor.update({
      where: { id: cursorId },
      data: { lastProcessedId: lastId, processedCount: processed },
    });
  }

  await prisma.rollupBackfillCursor.update({
    where: { id: cursorId },
    data: { status: 'completed', processedCount: processed },
  });

  console.log(JSON.stringify({ cursorId, status: 'completed', processedCount: processed }));
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
