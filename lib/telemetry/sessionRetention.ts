import { prisma } from '@/lib/prisma';

export const SESSION_REPLAY_RETENTION_LIMIT = 250;
export const MAX_EVENTS_PER_SESSION = 5000;

let activePurgePromise: Promise<number> | null = null;

/**
 * Purges VisitorSession rows beyond the most recent `limit` (default 250).
 * Associated SessionEvent rows are automatically removed via `onDelete: Cascade`.
 */
export async function purgeOldVisitorSessions(
  limit: number = SESSION_REPLAY_RETENTION_LIMIT
): Promise<number> {
  if (activePurgePromise) {
    return activePurgePromise;
  }

  activePurgePromise = (async () => {
    let totalPurged = 0;
    try {
      while (true) {
        const overflow = await prisma.visitorSession.findMany({
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip: limit,
          take: 500,
          select: { id: true },
        });
        if (overflow.length === 0) break;

        const res = await prisma.visitorSession.deleteMany({
          where: { id: { in: overflow.map((s) => s.id) } },
        });
        totalPurged += res.count;

        if (overflow.length < 500) break;
      }
    } catch (err) {
      console.warn('[SessionRetention] purge failed:', err);
    } finally {
      activePurgePromise = null;
    }
    return totalPurged;
  })();

  return activePurgePromise;
}
