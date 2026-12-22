import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ensureActiveWorkspace } from '@/lib/rbac/workspace';
import { PagesHubClient } from '@/components/pages/PagesHubClient';

export const dynamic = 'force-dynamic';

export default async function PagesHubPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/#workspace');
  }

  const ws = await ensureActiveWorkspace(user.id);
  const pages = await prisma.page.findMany({
    where: { workspaceId: ws.workspaceId },
    orderBy: { updatedAt: 'desc' },
    take: 100,
  });

  return (
    <PagesHubClient
      initialPages={pages.map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        kind: p.kind,
        lookId: p.lookId,
        publicationState: p.publicationState,
        freeEndsAt: p.freeEndsAt ? p.freeEndsAt.toISOString() : null,
        updatedAt: p.updatedAt.toISOString(),
      }))}
    />
  );
}
