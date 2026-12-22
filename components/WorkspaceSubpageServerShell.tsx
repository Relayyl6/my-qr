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
  const activeLinksCount = user
    ? await prisma.qrLink
        .count({ where: { userId: user.id, isArchived: false } })
        .catch(() => 0)
    : 0;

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
    >
      {children}
    </WorkspaceSubpageLayout>
  );
}
