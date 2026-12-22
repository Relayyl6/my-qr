/**
 * Idempotent M1 backfill script: ensures every existing User has a default personal
 * Workspace, owner WorkspaceMember row, activeWorkspaceId, and UserPreferences row.
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function slugifyWorkspace(raw: string, fallbackId: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const suffix = fallbackId.slice(-6).toLowerCase();
  return cleaned ? `${cleaned}-${suffix}` : `ws-${suffix}`;
}

async function main() {
  const users = await prisma.user.findMany({
    select: { id: true, email: true, name: true, activeWorkspaceId: true },
  });

  let createdWorkspaces = 0;
  let ensuredMembers = 0;
  let ensuredPrefs = 0;

  for (const user of users) {
    let workspace = await prisma.workspace.findFirst({
      where: { ownerId: user.id },
      orderBy: { createdAt: 'asc' },
    });

    if (!workspace) {
      const displayName = (user.name?.trim() || user.email.split('@')[0] || 'Personal') + "'s Workspace";
      const slug = slugifyWorkspace(user.name || user.email.split('@')[0] || 'workspace', user.id);
      workspace = await prisma.workspace.create({
        data: {
          name: displayName,
          slug,
          ownerId: user.id,
          timezone: 'Africa/Lagos',
        },
      });
      createdWorkspaces += 1;
    }

    await prisma.workspaceMember.upsert({
      where: { workspaceId_userId: { workspaceId: workspace.id, userId: user.id } },
      update: {},
      create: {
        workspaceId: workspace.id,
        userId: user.id,
        role: 'owner',
      },
    });
    ensuredMembers += 1;

    if (!user.activeWorkspaceId) {
      await prisma.user.update({
        where: { id: user.id },
        data: { activeWorkspaceId: workspace.id },
      });
    }

    await prisma.userPreferences.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        language: 'en',
        timezone: 'Africa/Lagos',
      },
    });
    ensuredPrefs += 1;
  }

  console.log(
    `M1 backfill complete: users=${users.length}, createdWorkspaces=${createdWorkspaces}, ensuredMembers=${ensuredMembers}, ensuredPrefs=${ensuredPrefs}`
  );
}

main()
  .catch((err) => {
    console.error('M1 backfill failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
