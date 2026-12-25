'use client';

import React, { useEffect, useState } from 'react';
import { Check, X, RotateCcw, AlertTriangle, ExternalLink, Sparkles } from 'lucide-react';
import { Sheet } from '@/components/ui/sheet';

export interface ProposalActionItem {
  actionId: string;
  type?: string;
  toolName?: string;
  targetResource: string;
  targetHref?: string;
  summary: string;
  irreversible?: boolean;
  estimatedCostUsd?: number;
  executionStatus?: 'applied' | 'skipped' | 'undone';
  executionNote?: string;
}

export interface ProposalEvidenceItem {
  label: string;
  href?: string;
}

export interface ProposalSheetData {
  id: string;
  agentId: string;
  title: string;
  summary: string;
  status: 'pending' | 'partially_applied' | 'applied' | 'undone' | 'rejected' | 'expired';
  actions: ProposalActionItem[];
  evidence?: ProposalEvidenceItem[];
  hasIrreversible?: boolean;
  expiresAt?: string;
}

export interface ProposalSheetProps {
  open: boolean;
  onClose: () => void;
  proposal: ProposalSheetData | null;
  onApply: (proposalId: string, selectedActionIds?: string[]) => Promise<void>;
  onReject: (proposalId: string) => Promise<void>;
  onUndo?: (proposalId: string) => Promise<void>;
}

/**
 * Shared <ProposalSheet> built on <Sheet> (Workstream AE / Pass-2 07:1171).
 * Surfaces every write proposal with explicit Evidence links, irreversible
 * confirmation checkbox, single Apply/Reject controls, and reversible Undo.
 */
export function ProposalSheet({
  open,
  onClose,
  proposal,
  onApply,
  onReject,
  onUndo,
}: ProposalSheetProps) {
  const [busy, setBusy] = useState<'apply' | 'reject' | 'undo' | null>(null);
  const [confirmIrreversible, setConfirmIrreversible] = useState(false);
  const [deselectedIds, setDeselectedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setConfirmIrreversible(false);
    setDeselectedIds([]);
    setError(null);
  }, [proposal?.id, open]);

  if (!proposal) return null;

  const isPending = proposal.status === 'pending';
  const isApplied = proposal.status === 'applied' || proposal.status === 'partially_applied';
  const selectedActionIds = proposal.actions
    .map((a) => a.actionId)
    .filter((id) => !deselectedIds.includes(id));
  const selectedHasIrreversible = proposal.actions.some(
    (a) => selectedActionIds.includes(a.actionId) && Boolean(a.irreversible)
  );
  const toggleAction = (actionId: string) => {
    setDeselectedIds((prev) =>
      prev.includes(actionId) ? prev.filter((id) => id !== actionId) : [...prev, actionId]
    );
  };
  const needsIrreversibleAck = selectedHasIrreversible && !confirmIrreversible;

  const runAction = async (kind: 'apply' | 'reject' | 'undo', fn: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    try {
      await fn();
      if (kind === 'apply' || kind === 'reject') {
        setConfirmIrreversible(false);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Action failed. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      side="right"
      size="md"
      title={proposal.title}
      description={`Proposed by ${proposal.agentId.replace(/_/g, ' ')} · Status: ${proposal.status.replace(/_/g, ' ')}`}
    >
      <div className="space-y-5">
        <div className="rounded-xl bg-surface-2 border border-border p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-brand">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Summary</span>
          </div>
          <p className="text-sm text-foreground leading-relaxed">{proposal.summary}</p>
        </div>

        {/* Actions List */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Proposed Actions ({proposal.actions.length})
          </h3>
          <ul className="space-y-2">
            {proposal.actions.map((action) => {
              const checked = selectedActionIds.includes(action.actionId);
              return (
                <li
                  key={action.actionId}
                  className="rounded-xl bg-surface-1 border border-border p-3.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 cursor-pointer min-w-0">
                      {isPending && (
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAction(action.actionId)}
                          className="h-4 w-4 accent-[hsl(var(--brand))] shrink-0"
                        />
                      )}
                      <span className="text-xs font-mono text-brand truncate">{action.toolName || action.type || 'action'}</span>
                    </label>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {action.executionStatus && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase font-semibold ${
                            action.executionStatus === 'applied'
                              ? 'bg-brand/15 text-brand'
                              : action.executionStatus === 'undone'
                                ? 'bg-surface-2 text-muted-foreground border border-border'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {action.executionStatus === 'skipped' ? 'Info only' : action.executionStatus}
                        </span>
                      )}
                      {action.irreversible && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warning/15 text-warning text-[10px] font-semibold">
                          <AlertTriangle className="w-3 h-3" />
                          Irreversible
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-sm font-medium text-foreground">{action.summary}</p>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-mono text-muted-foreground truncate">
                      Target: {action.targetResource}
                    </p>
                    {action.targetHref && (
                      <a
                        href={action.targetHref}
                        className="text-[11px] font-semibold text-brand hover:underline inline-flex items-center gap-1 shrink-0"
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  {action.executionNote && (
                    <p className="text-[11px] text-muted-foreground pt-1 border-t border-border/60">
                      {action.executionNote}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        {/* Evidence Links (Pass-2 Spec Lock 07:1171) */}
        {proposal.evidence && proposal.evidence.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Evidence
            </h3>
            <ul className="space-y-1.5">
              {proposal.evidence.map((ev, idx) => (
                <li key={idx} className="text-xs flex items-center gap-1.5 text-muted-foreground">
                  <span className="font-mono text-foreground">Evidence:</span>
                  {ev.href ? (
                    <a
                      href={ev.href}
                      className="text-brand hover:underline inline-flex items-center gap-1 truncate"
                    >
                      <span className="truncate">{ev.label}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ) : (
                    <span className="truncate">{ev.label}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {isPending && selectedHasIrreversible && (
          <label className="flex items-start gap-2.5 rounded-xl bg-warning/10 border border-warning/30 p-3 text-xs text-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={confirmIrreversible}
              onChange={(e) => setConfirmIrreversible(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-brand"
            />
            <span>I understand this proposal includes an action that cannot be undone automatically.</span>
          </label>
        )}

        {error && (
          <div className="rounded-xl bg-destructive/10 border border-destructive/30 px-3.5 py-2.5 text-xs text-destructive">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-border">
          {isPending && (
            <>
              <button
                type="button"
                disabled={busy !== null || needsIrreversibleAck || selectedActionIds.length === 0}
                onClick={() => runAction('apply', () => onApply(proposal.id, selectedActionIds))}
                className="h-9 flex-1 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>
                  {busy === 'apply'
                    ? 'Applying…'
                    : selectedActionIds.length < proposal.actions.length
                      ? `Apply ${selectedActionIds.length} of ${proposal.actions.length}`
                      : 'Apply proposal'}
                </span>
              </button>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => runAction('reject', () => onReject(proposal.id))}
                className="h-9 px-3.5 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>{busy === 'reject' ? 'Rejecting…' : 'Reject'}</span>
              </button>
            </>
          )}

          {isApplied && onUndo && !proposal.hasIrreversible && (
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => runAction('undo', () => onUndo(proposal.id))}
              className="h-9 px-3.5 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{busy === 'undo' ? 'Undoing…' : 'Undo'}</span>
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}

export default ProposalSheet;
