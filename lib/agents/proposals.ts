// lib/agents/proposals.ts — Proposal-based agent writes with real execution & undo snapshots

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
  modeLabel: 'Auto-apply + Undo' | 'Live Diagnostics' | 'Read-only analyst';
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
    description: 'Audits live QR links and fixes HTTP, tracking bloat, missing labels, duplicates, and stale links.',
    checks: [
      'Upgrades http:// destinations to https://',
      'Strips fbclid/gclid/_ga tracking bloat from destination URLs',
      'Adds descriptive titles and archives zero-scan duplicates',
      'Flags published zero-scan links older than 30 days to pause',
    ],
    applyBehavior: 'Updates approved QrLink rows directly in Postgres with a beforeSnapshot so Undo restores every exact previous value.',
    neverDoes: 'Never permanently deletes links or modifies archived rows.',
  },
  {
    id: 'campaign_analyst',
    name: 'Campaign Analyst',
    readOnly: true,
    requiresProposalForWrites: true,
    modeLabel: 'Live Diagnostics',
    description: 'Pulls live 30-day scan telemetry, top cities, peak UTC hour, device split, and stale-link fixes.',
    checks: [
      'Computes live 30-day vs lifetime scans and peak UTC hour',
      'Decodes top scan cities and smart-rule hit counts',
      'Includes one-click pause fixes for stale zero-scan links',
    ],
    applyBehavior: 'Runs any selected stale-link pause actions with Undo, and logs the full telemetry snapshot in history.',
    neverDoes: 'Never mutates active high-performing links.',
  },
  {
    id: 'routing_designer',
    name: 'Routing Designer',
    readOnly: false,
    requiresProposalForWrites: true,
    modeLabel: 'Auto-apply + Undo',
    description: 'Builds live mobile UTM RoutingRule rows for high-traffic links that have zero conditional rules.',
    checks: [
      'Scans your top 25 active published links',
      'Detects links missing mobile/OS routing rules',
      'Appends safe UTM parameters without breaking destinations',
    ],
    applyBehavior: 'Inserts real RoutingRule rows onto each selected link. Undo removes every rule created by the proposal.',
    neverDoes: 'Never overwrites existing custom routing rules.',
  },
  {
    id: 'page_builder',
    name: 'Page Builder',
    readOnly: false,
    requiresProposalForWrites: true,
    modeLabel: 'Auto-apply + Undo',
    description: 'Creates a real unpublished draft Page pre-wired with your top link, or polishes untitled drafts.',
    checks: [
      'Finds untitled or short draft page titles to polish',
      'Otherwise drafts a new workspace hub page with your top QR link',
    ],
    applyBehavior: 'Creates or updates real Page rows in draft state. Undo restores titles or deletes the created draft.',
    neverDoes: 'Never publishes a page publicly without you clicking Publish.',
  },
  {
    id: 'import_mapper',
    name: 'Import Mapper',
    readOnly: false,
    requiresProposalForWrites: true,
    modeLabel: 'Auto-apply + Undo',
    description: 'Inspects CSV import jobs for exact row-level errors and clears failed/stale jobs from the queue.',
    checks: [
      'Reads failed ImportJobRow error details and row numbers',
      'Identifies failed or un-committed draft import jobs',
    ],
    applyBehavior: 'Clears selected failed/stale import jobs cleanly (Undo restores the previous job status).',
    neverDoes: 'Never commits unreviewed CSV rows into your live workspace.',
  },
  {
    id: 'email_composer',
    name: 'Email Composer',
    readOnly: false,
    requiresProposalForWrites: true,
    modeLabel: 'Auto-apply + Undo',
    description: 'Drafts a ready-to-send HTML email campaign tailored to your top QR link, list, and optional topic.',
    checks: [
      'Selects your highest-reach active mailing list',
      'Writes subject line and styled HTML body with your top QR link',
      'Honors your optional focus/topic prompt',
    ],
    applyBehavior: 'Creates a real CustomerMailCampaign row (status: draft) inside Mailing Lists. Undo deletes the draft cleanly.',
    neverDoes: 'Never sends an email automatically — you always review and click Send.',
  },
  {
    id: 'domain_setup',
    name: 'Domain Setup',
    readOnly: true,
    requiresProposalForWrites: true,
    modeLabel: 'Live Diagnostics',
    description: 'Runs live DNS CNAME & A-record probes against every custom domain connected to your workspace.',
    checks: [
      'Queries real DNS CNAME and A records for each custom domain',
      'Reports live resolution alongside current verification status',
    ],
    applyBehavior: 'Records the live DNS probe snapshot in proposal history with direct links to Domains.',
    neverDoes: 'Never changes registrar DNS or removes custom domains.',
  },
  {
    id: 'wrapped_writer',
    name: 'Wrapped Writer',
    readOnly: false,
    requiresProposalForWrites: true,
    modeLabel: 'Auto-apply + Undo',
    description: 'Composes your year-in-review story slides from rollups or raw scans and saves a real draft recap.',
    checks: [
      'Reads DailyScanRollup rows (falls back to raw Scan rows if needed)',
      'Computes story slide deck and creator archetype',
    ],
    applyBehavior: 'Creates a real WrappedDocument (status: draft) you can preview at /wrapped/me. Undo deletes that draft.',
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
