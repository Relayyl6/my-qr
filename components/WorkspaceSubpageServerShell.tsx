import React from 'react';
import { getCurrentUser, isPlatformAdminEmail } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { WorkspaceSubpageLayout } from '@/components/WorkspaceSubpageLayout';

export async function WorkspaceSubpageServerShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser().catch(() => null);
  const isAdmin = Boolean(user && isPlatformAdminEmail(user.email));
  const [activeLinksCount, sidebarLinks] = user
    ? await Promise.all([
        prisma.qrLink
          .count({ where: { userId: user.id, isArchived: false, published: true, environment: 'live' } })
          .catch(() => 0),
        prisma.qrLink
          .findMany({
            where: { userId: user.id, isArchived: false, published: true, environment: 'live' },
            select: {
              id: true,
              shortCode: true,
              label: true,
              published: true,
              isArchived: true,
              scanCount: true,
            },
            orderBy: { createdAt: 'desc' },
            take: 12,
          })
          .catch(() => []),
      ])
    : [0, []];

  return (
    <WorkspaceSubpageLayout
      user={
        user
          ? {
              id: user.id,
              email: user.email,
              name: user.name,
              tier: user.tier,
              avatarUrl: user.avatarUrl,
            }
          : null
      }
      isAdmin={isAdmin}
      activeLinksCount={activeLinksCount}
      sidebarLinks={sidebarLinks}
    >
      {children}
    </WorkspaceSubpageLayout>
  );
}
