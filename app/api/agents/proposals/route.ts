import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { recordAuditEvent, requireWorkspacePermission } from '@/lib/rbac/workspace';
import { isAgentsKillSwitchActive } from '@/lib/ai/tool-registry';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

function isSafeEvidenceHref(href?: string): boolean {
  if (!href) return true;
  const trimmed = href.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.startsWith('/\\')) return true;
  try {
    return new URL(trimmed).protocol === 'https:';
  } catch {
    return false;
  }
}

const CreateProposalSchema = z.object({
  agentId: z.string().min(2).max(64),
  title: z.string().trim().min(2).max(120),
  summary: z.string().trim().min(2).max(500),
  actions: z
    .array(
      z.object({
        actionId: z.string().min(1),
        type: z.string().min(1).optional(),
        toolName: z.string().min(1).optional(),
        targetId: z.string().min(1).optional(),
        targetResource: z.string().min(1),
        summary: z.string().min(1),
        params: z.record(z.string(), z.unknown()).optional(),
        after: z.record(z.string(), z.unknown()).optional(),
        irreversible: z.boolean().optional(),
      })
    )
    .min(1),
  evidence: z
    .array(
      z.object({
        label: z.string().min(1),
        href: z.string().refine(isSafeEvidenceHref, 'Evidence URL must be HTTPS or relative path.').optional(),
      })
    )
    .default([]),
});

export const GET = withProblemHandler('agents/proposals GET', async () => {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const perm = await requireWorkspacePermission(user.id, 'links:read');
  if (!perm.ok) {
    return NextResponse.json({ error: perm.error }, { status: 403 });
  }

  const proposals = await prisma.proposal.findMany({
    where: { workspaceId: perm.ctx.workspaceId },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });

  return NextResponse.json({ proposals, agentsDisabled: isAgentsKillSwitchActive() });
});

export const POST = withProblemHandler('agents/proposals POST', async (req: NextRequest) => {
  if (isAgentsKillSwitchActive()) {
    return NextResponse.json(
      { error: 'AI agents are temporarily disabled by workspace policy.', code: 'agents_disabled' },
      { status: 503 }
    );
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const perm = await requireWorkspacePermission(user.id, 'links:write');
  if (!perm.ok) {
    return NextResponse.json({ error: perm.error }, { status: 403 });
  }

  const raw = await req.json().catch(() => null);
  const parsed = CreateProposalSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid proposal payload', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const ws = perm.ctx;
  const hasIrreversible = parsed.data.actions.some((a) => Boolean(a.irreversible));
  const expiresAt = new Date(Date.now() + 30 * 60_000);

  const proposal = await prisma.proposal.create({
    data: {
      workspaceId: ws.workspaceId,
      agentId: parsed.data.agentId,
      createdByUserId: user.id,
      title: parsed.data.title,
      summary: parsed.data.summary,
      status: 'pending',
      actionsJson: parsed.data.actions as any,
      evidenceJson: parsed.data.evidence,
      hasIrreversible,
      appliedAuditLogIds: [],
      expiresAt,
    },
  });

  await recordAuditEvent({
    workspaceId: ws.workspaceId,
    actorType: 'agent',
    actorId: parsed.data.agentId,
    actorLabel: parsed.data.agentId,
    onBehalfOfUserId: user.id,
    action: 'proposal.created',
    resourceType: 'proposal',
    resourceId: proposal.id,
    after: { title: proposal.title, actionsCount: parsed.data.actions.length },
  });

  return NextResponse.json({ proposal }, { status: 201 });
});
