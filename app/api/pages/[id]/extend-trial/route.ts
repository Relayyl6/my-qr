import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { EXTENSION_DAYS } from '@/lib/lifecycle/publication';
import { ensureActiveWorkspace } from '@/lib/rbac/workspace';

export const dynamic = 'force-dynamic';

/**
 * POST /api/pages/[id]/extend-trial (Workstream Y)
 * Grants a one-time 5-day extension on a free trial page.
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const ws = await ensureActiveWorkspace(user.id);
  const page = await prisma.page.findFirst({
    where: {
      id,
      OR: [{ createdById: user.id }, { workspaceId: ws.workspaceId }],
    },
    select: { id: true, createdById: true },
  });
  if (!page) {
    return NextResponse.json({ error: 'Page not found.' }, { status: 404 });
  }
  const ledger = await prisma.freePublishLedger.findUnique({ where: { userId: page.createdById } });
  if (!ledger || ledger.trialItemId !== id) {
    return NextResponse.json({ error: 'No eligible free trial found for this page.' }, { status: 404 });
  }
  if (ledger.extensionUsed) {
    return NextResponse.json({ error: 'One-time 5-day trial extension has already been used.' }, { status: 409 });
  }

  const now = new Date();
  const base = ledger.freeEndsAt.getTime() > now.getTime() ? ledger.freeEndsAt : now;
  const extensionEndsAt = new Date(base.getTime() + EXTENSION_DAYS * 86_400_000);

  await prisma.$transaction([
    prisma.freePublishLedger.update({
      where: { id: ledger.id },
      data: {
        extensionUsed: true,
        extensionGrantedAt: now,
        extensionSource: 'self_service',
        extensionEndsAt,
      },
    }),
    prisma.page.updateMany({
      where: { id, createdById: page.createdById },
      data: {
        publicationState: 'live_extension',
        pausedAt: null,
        extensionUsed: true,
        extensionEndsAt,
      },
    }),
  ]);

  return NextResponse.json({
    extended: true,
    extensionEndsAt: extensionEndsAt.toISOString(),
  });
}
