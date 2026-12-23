import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { recordAuditEvent, requireWorkspacePermission } from '@/lib/rbac/workspace';
import { isAgentsKillSwitchActive } from '@/lib/ai/tool-registry';
import { AGENT_REGISTRY, type AgentId } from '@/lib/agents/proposals';
import { runInAppAgent } from '@/lib/agents/runAgent';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

const RunAgentSchema = z.object({
  agentId: z.enum([
    'link_doctor',
    'campaign_analyst',
    'routing_designer',
    'page_builder',
    'import_mapper',
    'email_composer',
    'domain_setup',
    'wrapped_writer',
  ]),
  instruction: z.string().trim().max(300).optional(),
});

/**
 * POST /api/agents/proposals/run
 * Runs one of the 8 registered in-app agents against live workspace data
 * and persists a reviewable Proposal row (never silently mutates live data).
 */
export const POST = withProblemHandler('agents/proposals/run POST', async (req: NextRequest) => {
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

  const raw = await req.json().catch(() => null);
  const parsed = RunAgentSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid agentId payload', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const perm = await requireWorkspacePermission(user.id, 'links:read');
  if (!perm.ok) {
    return NextResponse.json({ error: perm.error }, { status: perm.status });
  }

  const agentId = parsed.data.agentId as AgentId;
  const agentMeta = AGENT_REGISTRY.find((a) => a.id === agentId);
  if (!agentMeta?.readOnly) {
    const writePerm = await requireWorkspacePermission(user.id, 'links:write');
    if (!writePerm.ok) {
      return NextResponse.json({ error: writePerm.error }, { status: writePerm.status });
    }
  }

  const payload = await runInAppAgent({
    agentId,
    workspaceId: perm.ctx.workspaceId,
    workspaceOwnerId: perm.ctx.ownerId,
    workspaceName: perm.ctx.workspaceName,
    instruction: parsed.data.instruction,
  });

  const hasIrreversible = payload.actions.some((a) => Boolean(a.irreversible));
  const expiresAt = new Date(Date.now() + 30 * 60_000);

  const proposal = await prisma.proposal.create({
    data: {
      workspaceId: perm.ctx.workspaceId,
      agentId: payload.agentId,
      createdByUserId: user.id,
      title: payload.title,
      summary: payload.summary,
      status: 'pending',
      actionsJson: payload.actions as any,
      evidenceJson: payload.evidence as any,
      hasIrreversible,
      appliedAuditLogIds: [],
      expiresAt,
    },
  });

  await recordAuditEvent({
    workspaceId: perm.ctx.workspaceId,
    actorType: 'agent',
    actorId: payload.agentId,
    actorLabel: agentMeta?.name || payload.agentId,
    onBehalfOfUserId: user.id,
    action: 'proposal.generated',
    resourceType: 'proposal',
    resourceId: proposal.id,
    after: { title: proposal.title, actionsCount: payload.actions.length },
  }).catch(() => {});

  return NextResponse.json({ proposal }, { status: 201 });
});
