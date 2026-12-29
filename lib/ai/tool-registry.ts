/**
 * Unified ToolRegistry & Safety Guards (Workstream AE / Pass-2 Spec Lock).
 * - Single source of truth for agent/command-bar/MCP tool declarations.
 * - Explicit kill switch via `AGENTS_DISABLED=true`.
 * - PII masking helper scrubs emails, phones, and bearer tokens before LLM calls.
 */

import { AGENT_REGISTRY, type AgentId } from '@/lib/agents/proposals';

export type ToolMode = 'read' | 'propose_write';

export interface ToolSpec {
  name: string;
  agentIds: readonly AgentId[];
  mode: ToolMode;
  description: string;
  requiredPermission:
    | 'links:read'
    | 'links:write'
    | 'pages:read'
    | 'pages:write'
    | 'analytics:read'
    | 'domains:read'
    | 'domains:write'
    | 'email:write';
  irreversible?: boolean;
}

export const TOOL_REGISTRY: readonly ToolSpec[] = [
  {
    name: 'analytics.query',
    agentIds: ['campaign_analyst', 'wrapped_writer'],
    mode: 'read',
    description: 'Query scan counts, device breakdown, and top routes for the workspace.',
    requiredPermission: 'analytics:read',
  },
  {
    name: 'links.list',
    agentIds: ['campaign_analyst', 'routing_designer', 'link_doctor', 'import_mapper'],
    mode: 'read',
    description: 'List dynamic links with destination URLs and routing health.',
    requiredPermission: 'links:read',
  },
  {
    name: 'links.propose_routing_rule',
    agentIds: ['routing_designer'],
    mode: 'propose_write',
    description: 'Propose a deterministic routing rule change for user approval.',
    requiredPermission: 'links:write',
  },
  {
    name: 'qr.propose_style',
    agentIds: ['link_doctor'],
    mode: 'propose_write',
    description: 'Propose a scannability-verified QR style update.',
    requiredPermission: 'links:write',
  },
  {
    name: 'pages.propose_draft',
    agentIds: ['page_builder'],
    mode: 'propose_write',
    description: 'Propose a structured PageDocument v2 draft update.',
    requiredPermission: 'pages:write',
  },
  {
    name: 'email.propose_broadcast_draft',
    agentIds: ['email_composer'],
    mode: 'propose_write',
    description: 'Propose an EmailDocument broadcast draft (never sends without human approval).',
    requiredPermission: 'email:write',
  },
  {
    name: 'import.propose_column_mapping',
    agentIds: ['import_mapper'],
    mode: 'propose_write',
    description: 'Propose CSV column mappings for bulk import.',
    requiredPermission: 'links:write',
  },
  {
    name: 'domains.diagnose_dns',
    agentIds: ['domain_setup'],
    mode: 'read',
    description: 'Inspect CNAME, TXT, SPF, DKIM, and DMARC status for workspace domains.',
    requiredPermission: 'domains:read',
  },
] as const;

export function isAgentsKillSwitchActive(): boolean {
  return process.env.AGENTS_DISABLED === 'true' || process.env.AGENTS_DISABLED === '1';
}

export function getAgentDescriptor(agentId: AgentId) {
  return AGENT_REGISTRY.find((a) => a.id === agentId) ?? null;
}

export function maskPiiForLlm(input: string): string {
  return input
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[email-redacted]')
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [secret-redacted]')
    .replace(/\b(dqr_(?:live|test|oat)_[A-Za-z0-9_-]+|sk_[A-Za-z0-9_-]+|whsec_[A-Za-z0-9_-]+)\b/g, '[secret-redacted]')
    .replace(/(?:\+?\d[\d\s\-()]{7,}\d)/g, '[phone-redacted]');
}
