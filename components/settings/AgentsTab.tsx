'use client';

import React, { useState } from 'react';
import { Bot, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import { AGENT_REGISTRY } from '@/lib/agents/proposals';
import type { ProposalSheetData } from '@/components/agents/ProposalSheet';

export function AgentsTab({
  proposals,
  setProposals,
  setActiveProposal,
  setTabNoticeError,
  showToast,
}: {
  proposals: ProposalSheetData[];
  setProposals: React.Dispatch<React.SetStateAction<ProposalSheetData[]>>;
  setActiveProposal: React.Dispatch<React.SetStateAction<ProposalSheetData | null>>;
  setTabNoticeError: (msg: string | null) => void;
  showToast: (msg: string) => void;
}) {
  const [runningAgentId, setRunningAgentId] = useState<string | null>(null);
  const [expandedAgentId, setExpandedAgentId] = useState<string | null>(null);
  const [agentInstruction, setAgentInstruction] = useState('');

  return (
    <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-3.5">
      <div>
        <h2 className="text-sm font-bold">Registered In-App Agents &amp; Proposals</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          All 8 agents perform real workspace actions (drafts, rules, fixes, DNS probes) with explicit approval and 1-click undo.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <input
          type="text"
          value={agentInstruction}
          onChange={(e) => setAgentInstruction(e.target.value)}
          maxLength={240}
          placeholder="Optional focus or topic for the next run (e.g. 'Weekend promo email', 'Clean old links')…"
          className="flex-1 h-9 rounded-lg bg-surface-2 border border-border px-3 text-xs"
        />
        {agentInstruction && (
          <button
            type="button"
            onClick={() => setAgentInstruction('')}
            className="h-9 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium cursor-pointer shrink-0"
          >
            Clear
          </button>
        )}
      </div>

      {/* items-start keeps neighbor cards from stretching when one card expands */}
      <div className="grid sm:grid-cols-2 gap-2.5 items-start">
        {AGENT_REGISTRY.map((ag) => {
          const isRunning = runningAgentId === ag.id;
          const isExpanded = expandedAgentId === ag.id;
          return (
            <div key={ag.id} className="rounded-lg bg-surface-2 border border-border p-3 space-y-2.5">
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-xs font-semibold truncate">{ag.name}</p>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-semibold uppercase tracking-wide ${
                        ag.modeLabel === 'Auto-apply + Undo'
                          ? 'bg-brand/15 text-brand'
                          : 'bg-surface-1 text-muted-foreground border border-border'
                      }`}
                    >
                      {ag.modeLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1 leading-snug">{ag.description}</p>
                </div>
                <button
                  type="button"
                  disabled={Boolean(runningAgentId)}
                  onClick={async () => {
                    setRunningAgentId(ag.id);
                    setTabNoticeError(null);
                    try {
                      const res = await fetch('/api/agents/proposals/run', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          agentId: ag.id,
                          ...(agentInstruction.trim() ? { instruction: agentInstruction.trim() } : {}),
                        }),
                      });
                      const d = await res.json().catch(() => ({}));
                      if (!res.ok) {
                        setTabNoticeError(d.detail || d.error || `Could not run ${ag.name}.`);
                        return;
                      }
                      const p = d.proposal;
                      if (p) {
                        const mapped: ProposalSheetData = {
                          id: p.id,
                          agentId: p.agentId,
                          title: p.title,
                          summary: p.summary,
                          status: p.status,
                          actions: Array.isArray(p.actionsJson) ? p.actionsJson : [],
                          evidence: Array.isArray(p.evidenceJson) ? p.evidenceJson : [],
                          hasIrreversible: Boolean(p.hasIrreversible),
                          expiresAt: p.expiresAt,
                        };
                        setProposals((prev) => [mapped, ...prev]);
                        setActiveProposal(mapped);
                        showToast(`${ag.name} created a reviewable proposal.`);
                      }
                    } catch {
                      setTabNoticeError(`Network error while running ${ag.name}.`);
                    } finally {
                      setRunningAgentId(null);
                    }
                  }}
                  className="h-8 px-3 rounded-lg bg-surface-1 hover:bg-surface-3 border border-border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {isRunning ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Running</span>
                    </>
                  ) : (
                    <>
                      <Bot className="w-3 h-3" />
                      <span>Run</span>
                    </>
                  )}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setExpandedAgentId(isExpanded ? null : ag.id)}
                aria-expanded={isExpanded}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-brand hover:underline cursor-pointer"
              >
                {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                <span>{isExpanded ? 'Hide details' : 'What does this do?'}</span>
              </button>

              {isExpanded && (
                <div className="pt-2 border-t border-border/70 space-y-2 text-[11px] text-muted-foreground">
                  <div>
                    <p className="font-semibold text-foreground mb-1">Inspects</p>
                    <ul className="space-y-0.5 list-disc pl-4">
                      {ag.checks.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-foreground mb-0.5">When you click Apply</p>
                    <p className="leading-relaxed">{ag.applyBehavior}</p>
                  </div>
                  <p className="text-[10.5px] font-mono text-foreground/80">Guardrail: {ag.neverDoes}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="pt-3 border-t border-border space-y-2">
        <h3 className="text-xs font-semibold">Recent Agent Proposals ({proposals.length})</h3>
        {proposals.length === 0 ? (
          <p className="text-xs text-muted-foreground">No agent proposals yet.</p>
        ) : (
          <div className="divide-y divide-border">
            {proposals.map((p) => {
              const agentMeta = AGENT_REGISTRY.find((a) => a.id === p.agentId);
              return (
                <div key={p.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold">{p.title}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {agentMeta?.name || p.agentId.replace(/_/g, ' ')} ·{' '}
                      <span className="uppercase font-mono">{p.status.replace(/_/g, ' ')}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveProposal(p)}
                    className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold cursor-pointer"
                  >
                    Review diff
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
