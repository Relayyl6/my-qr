/**
 * Real DB-backed Activity Log API (Workstream AG1).
 * Clamps retention window to ENTITLEMENTS[tier].activity_log_days and enforces `audit_log:read`.
 */
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/problem';
import { requireWorkspacePermission } from '@/lib/rbac/workspace';
import { ENTITLEMENTS, normalizeActorTier } from '@/lib/entitlements';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return problemResponse({ code: 'unauthenticated' });

  const perm = await requireWorkspacePermission(user.id, 'audit_log:read');
  if (!perm.ok) {
    return problemResponse({ code: 'forbidden', detail: perm.error });
  }

  const wsOwner = await prisma.workspace.findUnique({
    where: { id: perm.ctx.workspaceId },
    select: { owner: { select: { tier: true } } },
  });
  const tier = normalizeActorTier(wsOwner?.owner?.tier || user.tier);
  const retentionDays = ENTITLEMENTS[tier].activity_log_days;
  const minDate = new Date(Date.now() - retentionDays * 86_400_000);
  const actorType = (req.nextUrl.searchParams.get('actorType') || '').trim();
  const rawLimit = Number(req.nextUrl.searchParams.get('limit') || 50);
  const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 50;

  const logs = await prisma.auditLog.findMany({
    where: {
      workspaceId: perm.ctx.workspaceId,
      createdAt: { gte: minDate },
      ...(actorType && actorType !== 'all' ? { actorType } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      actorType: true,
      actorId: true,
      actorLabel: true,
      onBehalfOfUserId: true,
      action: true,
      resourceType: true,
      resourceId: true,
      beforeJson: true,
      afterJson: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    retentionDays,
    csvExportAllowed: ENTITLEMENTS[tier].activity_log_csv_export,
    entries: logs.map((l) => ({
      ...l,
      displayActor:
        l.actorType === 'agent'
          ? `${l.actorLabel} (AI agent)`
          : l.actorLabel,
      createdAt: l.createdAt.toISOString(),
    })),
  });
}
