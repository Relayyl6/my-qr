// lib/agents/proposals.ts — Proposal-based agent writes with undo snapshots (Workstream AE)

export type AgentId =
  | 'link_doctor'
  | 'campaign_analyst'
  | 'routing_designer'
  | 'page_builder'
  | 'import_mapper'
  | 'email_composer'
  | 'domain_setup'
  | 'wrapped_writer';

export type ProposalStatus = 'pending' | 'partially_applied' | 'approved' | 'applied' | 'undone' | 'rejected' | 'expired';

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
  modeLabel: 'Auto-apply + Undo' | 'Advisory brief' | 'Read-only analyst';
  description: string;
  checks: string[];
  applyBehavior: string;
  neverDoes: string;
}> = [
  {
    id: 'link_doctor',
    name: 'Link Doctor',
    readOnly: false,
    requiresProposalForWrites: true,
    modeLabel: 'Auto-apply + Undo',
    description: 'Audits active live QR links for security, labeling, and inactivity issues.',
    checks: [
      'Upgrades http:// destinations to https://',
      'Adds missing titles derived from the destination hostname',
      'Flags published zero-scan links older than 30 days to pause',
    ],
    applyBehavior: 'Directly updates approved QrLink rows in Postgres and saves a beforeSnapshot so Undo restores the exact previous values.',
    neverDoes: 'Never deletes links permanently or modifies archived links.',
  },
  {
    id: 'campaign_analyst',
    name: 'Campaign Analyst',
    readOnly: true,
    requiresProposalForWrites: true,
    modeLabel: 'Read-only analyst',
    description: 'Summarizes 30-day scan rollups, top performers, and zero-scan alerts.',
    checks: [
      'Totals 30-day rollup scans vs lifetime scans',
      'Highlights the top-performing QR link',
      'Counts active links with zero recorded scans',
    ],
    applyBehavior: 'Records the snapshot in your proposal history only — does not edit any links or campaigns.',
    neverDoes: 'Never mutates workspace data.',
  },
  {
    id: 'routing_designer',
    name: 'Routing Designer',
    readOnly: false,
    requiresProposalForWrites: true,
    modeLabel: 'Advisory brief',
    description: 'Identifies high-traffic links that could benefit from conditional routing rules.',
    checks: [
      'Scans top 25 active links by scan volume',
      'Flags links with zero iOS/Android or time-window rules',
    ],
    applyBehavior: 'Logs the routing plan in proposal history for review — configure the actual rules on the link or via /api/v1/links/{id}/rules.',
    neverDoes: 'Never overwrites existing routing rules silently.',
  },
  {
    id: 'page_builder',
    name: 'Page Builder',
    readOnly: false,
    requiresProposalForWrites: true,
    modeLabel: 'Advisory brief',
    description: 'Reviews unpublished page drafts and template/Look readiness.',
    checks: [
      'Finds workspace pages still in draft state',
      'Reports each draft slug and assigned Look preset',
    ],
    applyBehavior: 'Logs the review brief in proposal history — publish pages directly from Pages or /api/v1/pages/{id}/publish.',
    neverDoes: 'Never publishes draft pages publicly without you clicking Publish.',
  },
  {
    id: 'import_mapper',
    name: 'Import Mapper',
    readOnly: false,
    requiresProposalForWrites: true,
    modeLabel: 'Advisory brief',
    description: 'Inspects recent bulk CSV import jobs for row failures or pending drafts.',
    checks: [
      'Checks last 10 import jobs in your workspace',
      'Highlights failed, partial, or validated draft jobs',
    ],
    applyBehavior: 'Logs the import review brief — retry or commit drafts via Import History or /api/v1/imports/{id}/apply.',
    neverDoes: 'Never commits bulk rows into your live workspace automatically.',
  },
  {
    id: 'email_composer',
    name: 'Email Composer',
    readOnly: false,
    requiresProposalForWrites: true,
    modeLabel: 'Advisory brief',
    description: 'Checks your mailing lists and subscriber counts to prepare a broadcast brief.',
    checks: [
      'Counts active mailing lists and total subscribers',
      'Targets your primary list as a read-only campaign brief',
    ],
    applyBehavior: 'Records approval of the brief in proposal history only — does not create a draft campaign or send any email.',
    neverDoes: 'Never sends emails automatically without explicit human action.',
  },
  {
    id: 'domain_setup',
    name: 'Domain Setup',
    readOnly: false,
    requiresProposalForWrites: true,
    modeLabel: 'Advisory brief',
    description: 'Diagnoses custom domains that still need DNS verification or are frozen.',
    checks: [
      'Lists pending, unverified, or frozen CustomDomain records',
      'Flags domains needing CNAME or TXT checks at your registrar',
    ],
    applyBehavior: 'Logs the DNS checklist in proposal history — DNS records are updated at your registrar and verified in Domains.',
    neverDoes: 'Never changes registrar DNS or removes custom domains.',
  },
  {
    id: 'wrapped_writer',
    name: 'Wrapped Writer',
    readOnly: true,
    requiresProposalForWrites: true,
    modeLabel: 'Read-only analyst',
    description: 'Previews your current-year Wrapped slide count and creator archetype.',
    checks: [
      'Reads your workspace DailyScanRollup rows for this year',
      'Computes your story slide count and archetype headline',
    ],
    applyBehavior: 'Records the editorial note only — view the full interactive story anytime at /wrapped/me.',
    neverDoes: 'Never publishes a public Wrapped snapshot automatically.',
  },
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
