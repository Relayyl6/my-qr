import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/**
 * GET /api/spotlight/eligible (Workstream H)
 * Returns strictly consented, published, approved, non-archived items eligible for
 * public showcase or spotlight broadcasts. Default is strict opt-out.
 */
export async function GET() {
  const [microItems, pages] = await Promise.all([
    prisma.microSaasItem.findMany({
      where: {
        active: true,
        isArchived: false,
        moderationStatus: 'approved',
        OR: [{ listedInDirectory: true }, { featuredInBroadcasts: true }],
      },
      select: {
        id: true,
        type: true,
        slug: true,
        title: true,
        listedInDirectory: true,
        featuredInBroadcasts: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: 'desc' },
      take: 50,
    }),
    prisma.page.findMany({
      where: {
        publicationState: { in: ['live_free', 'live_extension', 'live_paid'] },
        publicityConsent: {
          revokedAt: null,
          OR: [{ listedInDirectory: true }, { featuredInBroadcasts: true }],
        },
      },
      select: {
        id: true,
        kind: true,
        slug: true,
        title: true,
        updatedAt: true,
        publicityConsent: {
          select: { listedInDirectory: true, featuredInBroadcasts: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: 50,
    }),
  ]);

  return NextResponse.json({
    items: [
      ...pages.map((p) => ({
        id: p.id,
        source: 'page',
        kind: p.kind,
        slug: p.slug,
        title: p.title,
        listedInDirectory: Boolean(p.publicityConsent?.listedInDirectory),
        featuredInBroadcasts: Boolean(p.publicityConsent?.featuredInBroadcasts),
      })),
      ...microItems.map((m) => ({
        id: m.id,
        source: 'microsaas',
        kind: m.type,
        slug: m.slug,
        title: m.title,
        listedInDirectory: m.listedInDirectory,
        featuredInBroadcasts: m.featuredInBroadcasts,
      })),
    ],
  });
}
