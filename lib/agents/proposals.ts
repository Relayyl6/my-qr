// lib/agents/proposals.ts — Proposal-based agent writes with undo snapshots (Workstream AE)

export type AgentId =
  | 'campaign_analyst'
  | 'routing_composer'
  | 'page_builder'
  | 'qr_stylist'
  | 'broadcast_writer'
  | 'bulk_importer'
  | 'domain_concierge'
  | 'wrapped_narrator';

export type ProposalStatus = 'pending' | 'approved' | 'applied' | 'undone' | 'rejected' | 'expired';

export interface AgentProposal<TBefore = Record<string, unknown>, TAfter = Record<string, unknown>> {
  id: string;
  agentId: AgentId;
  summary: string;
  targetResource: string;
  before: TBefore;
  after: TAfter;
  status: ProposalStatus;
  createdAt: string;
  expiresAt: string;
  appliedAt?: string | null;
  undoneAt?: string | null;
}

export const AGENT_REGISTRY: ReadonlyArray<{
  id: AgentId;
  name: string;
  readOnly: boolean;
  requiresProposalForWrites: boolean;
}> = [
  { id: 'campaign_analyst', name: 'Campaign Analyst', readOnly: true, requiresProposalForWrites: true },
  { id: 'routing_composer', name: 'Routing Composer', readOnly: false, requiresProposalForWrites: true },
  { id: 'page_builder', name: 'Page Builder', readOnly: false, requiresProposalForWrites: true },
  { id: 'qr_stylist', name: 'QR Stylist', readOnly: false, requiresProposalForWrites: true },
  { id: 'broadcast_writer', name: 'Broadcast Writer', readOnly: false, requiresProposalForWrites: true },
  { id: 'bulk_importer', name: 'Bulk Importer', readOnly: false, requiresProposalForWrites: true },
  { id: 'domain_concierge', name: 'Domain Concierge', readOnly: false, requiresProposalForWrites: true },
  { id: 'wrapped_narrator', name: 'Wrapped Narrator', readOnly: true, requiresProposalForWrites: true },
] as const;

export function createProposal<TBefore, TAfter>(params: {
  id: string;
  agentId: AgentId;
  summary: string;
  targetResource: string;
  before: TBefore;
  after: TAfter;
  ttlMinutes?: number;
  now?: Date;
}): AgentProposal<TBefore, TAfter> {
  const now = params.now || new Date();
  const ttlMs = (params.ttlMinutes ?? 15) * 60_000;
  return {
    id: params.id,
    agentId: params.agentId,
    summary: params.summary,
    targetResource: params.targetResource,
    before: params.before,
    after: params.after,
    status: 'pending',
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + ttlMs).toISOString(),
  };
}

export function applyProposal<TBefore, TAfter>(
  proposal: AgentProposal<TBefore, TAfter>,
  now: Date = new Date()
): { ok: true; proposal: AgentProposal<TBefore, TAfter> } | { ok: false; reason: string } {
  if (proposal.status !== 'pending' && proposal.status !== 'approved') {
    return { ok: false, reason: `Cannot apply proposal in status '${proposal.status}'.` };
  }
  if (now.getTime() > Date.parse(proposal.expiresAt)) {
    return { ok: false, reason: 'Proposal has expired; regenerate before applying.' };
  }
  return {
    ok: true,
    proposal: {
      ...proposal,
      status: 'applied',
      appliedAt: now.toISOString(),
    },
  };
}

export function undoProposal<TBefore, TAfter>(
  proposal: AgentProposal<TBefore, TAfter>,
  now: Date = new Date()
): { ok: true; proposal: AgentProposal<TBefore, TAfter>; restoreState: TBefore } | { ok: false; reason: string } {
  if (proposal.status !== 'applied') {
    return { ok: false, reason: 'Only applied proposals can be undone.' };
  }
  return {
    ok: true,
    proposal: {
      ...proposal,
      status: 'undone',
      undoneAt: now.toISOString(),
    },
    restoreState: proposal.before,
  };
}
