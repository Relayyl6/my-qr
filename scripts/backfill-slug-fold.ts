/**
 * Idempotent slugFold & rootAllowed backfill script (Workstream R4).
 * Usage:
 *   npx tsx scripts/backfill-slug-fold.ts            # dry-run report only
 *   npx tsx scripts/backfill-slug-fold.ts --apply    # apply updates in batches
 */
import { prisma } from '../lib/prisma';
import { isReservedRootSlug } from '../lib/short-url-reserved';

async function main() {
  const apply = process.argv.includes('--apply');
  const links = await prisma.qrLink.findMany({
    orderBy: { createdAt: 'asc' },
    select: { id: true, shortCode: true, slugFold: true, rootAllowed: true },
  });
  const shorteners = await prisma.microSaasItem.findMany({
    where: { type: 'shortener' },
    orderBy: { createdAt: 'asc' },
    select: { id: true, slug: true, slugFold: true, rootAllowed: true },
  });

  const claimedRoot = new Set<string>();
  const reservedCollisions: string[] = [];
  const crossTableCollisions: string[] = [];
  const caseCollisions: string[] = [];

  const linkUpdates: Array<{ id: string; slugFold: string; rootAllowed: boolean }> = [];
  for (const l of links) {
    const folded = l.shortCode.trim().toLowerCase();
    let rootAllowed = true;
    let targetFold = folded;

    if (isReservedRootSlug(folded)) {
      rootAllowed = false;
      reservedCollisions.push(`QrLink:${l.shortCode}`);
    } else if (claimedRoot.has(folded)) {
      rootAllowed = false;
      targetFold = `${folded}__legacy_${l.id.slice(-6)}`;
      caseCollisions.push(`QrLink:${l.shortCode}`);
    } else {
      claimedRoot.add(folded);
    }

    if (l.slugFold !== targetFold || l.rootAllowed !== rootAllowed) {
      linkUpdates.push({ id: l.id, slugFold: targetFold, rootAllowed });
    }
  }

  const shortUpdates: Array<{ id: string; slugFold: string; rootAllowed: boolean }> = [];
  for (const s of shorteners) {
    const folded = s.slug.trim().toLowerCase();
    let rootAllowed = true;
    let targetFold = folded;

    if (isReservedRootSlug(folded)) {
      rootAllowed = false;
      reservedCollisions.push(`Shortener:${s.slug}`);
    } else if (claimedRoot.has(folded)) {
      rootAllowed = false;
      targetFold = `${folded}__legacy_${s.id.slice(-6)}`;
      crossTableCollisions.push(`Shortener:${s.slug}`);
    } else {
      claimedRoot.add(folded);
    }

    if (s.slugFold !== targetFold || s.rootAllowed !== rootAllowed) {
      shortUpdates.push({ id: s.id, slugFold: targetFold, rootAllowed });
    }
  }

  if (apply) {
    for (const u of linkUpdates) {
      await prisma.qrLink.update({
        where: { id: u.id },
        data: { slugFold: u.slugFold, rootAllowed: u.rootAllowed },
      });
    }
    for (const u of shortUpdates) {
      await prisma.microSaasItem.update({
        where: { id: u.id },
        data: { slugFold: u.slugFold, rootAllowed: u.rootAllowed },
      });
    }
  }

  console.log(
    JSON.stringify(
      {
        mode: apply ? 'apply' : 'dry-run',
        qrLinksTotal: links.length,
        qrLinksToUpdate: linkUpdates.length,
        shortenersTotal: shorteners.length,
        shortenersToUpdate: shortUpdates.length,
        reservedCollisions,
        crossTableCollisions,
        caseCollisions,
      },
      null,
      2
    )
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
