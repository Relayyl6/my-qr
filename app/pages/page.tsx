import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ensureActiveWorkspace } from '@/lib/rbac/workspace';
import { extractPageCustomContent } from '@/lib/pages/templateContent';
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
      initialPages={pages.map((p) => {
        const doc = ((p.doc || {}) as Record<string, unknown>);
        return {
          id: p.id,
          slug: p.slug,
          title: p.title,
          subtitle: typeof doc.subtitle === 'string' ? doc.subtitle : '',
          ctaLabel: typeof doc.ctaLabel === 'string' ? doc.ctaLabel : '',
          ctaUrl: typeof doc.ctaUrl === 'string' ? doc.ctaUrl : '',
          templateId: p.templateId || (typeof doc.templateId === 'string' ? doc.templateId : null),
          customContent: extractPageCustomContent(doc),
          kind: p.kind,
          lookId: p.lookId,
          publicationState: p.publicationState,
          freeEndsAt: p.freeEndsAt ? p.freeEndsAt.toISOString() : null,
          extensionEndsAt: p.extensionEndsAt ? p.extensionEndsAt.toISOString() : null,
          extensionUsed: Boolean(p.extensionUsed),
          updatedAt: p.updatedAt.toISOString(),
        };
      })}
    />
  );
}
