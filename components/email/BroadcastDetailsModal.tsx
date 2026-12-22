'use client';

import React, { useMemo, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Monitor, Smartphone, ShieldCheck, Copy, Check, FileText, Code2 } from 'lucide-react';

const SANDBOXED_PREVIEW_IFRAME_ATTRS = {
  sandbox: '' as const,
  referrerPolicy: 'no-referrer' as const,
};

export interface BroadcastSnapshotView {
  id: string;
  subject: string;
  preheader?: string | null;
  renderedHtml: string;
  plainText: string;
  renderVersion: string;
  sha256: string;
  recipientCount: number;
  sentAt: string;
}

export interface BroadcastDeliveryRow {
  email: string;
  firstName?: string | null;
  status: string;
  error?: string | null;
  sentAt?: string | null;
}

export interface BroadcastDetailsModalProps {
  open: boolean;
  onClose: () => void;
  subject: string;
  sentAt?: string | null;
  status: string;
  recipientCount: number;
  deliveredCount?: number;
  snapshot: BroadcastSnapshotView | null;
  legacyBodyHtml?: string | null;
  integrityVerified?: boolean;
  deliveries?: BroadcastDeliveryRow[];
}

function escapeMerge(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Shared <BroadcastDetailsModal> (Workstream G).
 * Renders strictly inside <Dialog mobileSheet> with <iframe sandbox="" referrerPolicy="no-referrer">.
 * Zero dangerouslySetInnerHTML sinks.
 */
export function BroadcastDetailsModal({
  open,
  onClose,
  subject,
  sentAt,
  status,
  recipientCount,
  deliveredCount,
  snapshot,
  legacyBodyHtml,
  integrityVerified = false,
  deliveries = [],
}: BroadcastDetailsModalProps) {
  const [tab, setTab] = useState<'overview' | 'preview'>('overview');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [format, setFormat] = useState<'html' | 'text'>('html');
  const [selectedRecipientEmail, setSelectedRecipientEmail] = useState<string>('__default__');
  const [showLegacyRaw, setShowLegacyRaw] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);

  const selectedRecipient = useMemo(
    () => deliveries.find((d) => d.email === selectedRecipientEmail) || null,
    [deliveries, selectedRecipientEmail]
  );

  const previewHtml = useMemo(() => {
    const rawHtml = snapshot?.renderedHtml || (showLegacyRaw ? legacyBodyHtml || '' : '');
    if (!rawHtml) return '';
    const firstName = escapeMerge(selectedRecipient?.firstName || 'Alex');
    return rawHtml
      .replace(/\{\{\s*first_name\s*\}\}/gi, firstName)
      .replace(/\{\{\s*unsubscribe_url\s*\}\}/gi, '#unsubscribe-preview');
  }, [snapshot, showLegacyRaw, legacyBodyHtml, selectedRecipient]);

  const previewText = useMemo(() => {
    const raw = snapshot?.plainText || '';
    const firstName = selectedRecipient?.firstName || 'Alex';
    return raw
      .replace(/\{\{\s*first_name\s*\}\}/gi, firstName)
      .replace(/\{\{\s*unsubscribe_url\s*\}\}/gi, '#unsubscribe-preview');
  }, [snapshot, selectedRecipient]);

  const copyHash = () => {
    if (!snapshot?.sha256) return;
    navigator.clipboard.writeText(snapshot.sha256).catch(() => {});
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 1800);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      mobileSheet={true}
      size="xl"
      title={subject}
      description={
        sentAt
          ? `Sent ${new Date(sentAt).toLocaleString()} · ${recipientCount} recipients`
          : `Status: ${status} · ${recipientCount} recipients`
      }
    >
      <div className="space-y-5">
        {/* Accessible Tablist */}
        <div role="tablist" aria-label="Broadcast inspection" className="flex items-center gap-2 border-b border-border pb-3">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'overview'}
            onClick={() => setTab('overview')}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'overview'
                ? 'bg-brand text-brand-foreground'
                : 'bg-surface-2 text-muted-foreground hover:text-foreground'
            }`}
          >
            Overview &amp; Delivery
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'preview'}
            onClick={() => setTab('preview')}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'preview'
                ? 'bg-brand text-brand-foreground'
                : 'bg-surface-2 text-muted-foreground hover:text-foreground'
            }`}
          >
            Preview
          </button>
        </div>

        {tab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-surface-2 border border-border p-3.5">
                <span className="text-[11px] font-mono uppercase text-muted-foreground block">Status</span>
                <span className="text-sm font-bold text-foreground capitalize">{status}</span>
              </div>
              <div className="rounded-xl bg-surface-2 border border-border p-3.5">
                <span className="text-[11px] font-mono uppercase text-muted-foreground block">Recipients</span>
                <span className="text-sm font-bold text-foreground tabular-nums">{recipientCount}</span>
              </div>
              <div className="rounded-xl bg-surface-2 border border-border p-3.5">
                <span className="text-[11px] font-mono uppercase text-muted-foreground block">Delivered</span>
                <span className="text-sm font-bold text-brand tabular-nums">
                  {deliveredCount ?? recipientCount}
                </span>
              </div>
              <div className="rounded-xl bg-surface-2 border border-border p-3.5">
                <span className="text-[11px] font-mono uppercase text-muted-foreground block">Snapshot</span>
                <span className="text-sm font-bold text-foreground">
                  {snapshot ? (integrityVerified ? 'Verified' : 'Stored') : 'Legacy'}
                </span>
              </div>
            </div>

            {snapshot && (
              <div className="rounded-xl bg-surface-2 border border-border p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldCheck className="w-4 h-4 text-brand shrink-0" />
                  <span className="font-mono text-muted-foreground truncate">
                    SHA-256: {snapshot.sha256.slice(0, 16)}…
                  </span>
                  <span className="text-muted-foreground">({snapshot.renderVersion})</span>
                </div>
                <button
                  type="button"
                  onClick={copyHash}
                  className="min-h-[36px] px-3 rounded-lg bg-surface-1 border border-border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedHash ? <Check className="w-3.5 h-3.5 text-brand" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedHash ? 'Copied' : 'Copy SHA-256'}</span>
                </button>
              </div>
            )}

            {deliveries.length > 0 && (
              <div className="rounded-xl border border-border overflow-x-auto max-h-64 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-2 text-muted-foreground font-mono uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-2">Recipient</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {deliveries.map((d, i) => (
                      <tr key={`${d.email}-${i}`}>
                        <td className="px-3 py-2 font-mono">{d.email}</td>
                        <td className="px-3 py-2 capitalize font-medium">{d.status}</td>
                        <td className="px-3 py-2 text-muted-foreground truncate max-w-[220px]">
                          {d.error || (d.sentAt ? new Date(d.sentAt).toLocaleString() : '—')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'preview' && (
          <div className="space-y-4">
            {!snapshot ? (
              <div className="rounded-2xl bg-surface-2 border border-border p-5 space-y-3">
                <h4 className="text-sm font-semibold text-foreground">
                  Immutable snapshot not stored
                </h4>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  This broadcast was dispatched before immutable email snapshots were enabled.
                  Delivery logs remain available in the Overview tab.
                </p>
                {legacyBodyHtml && (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => setShowLegacyRaw((v) => !v)}
                      className="min-h-[44px] px-4 rounded-xl bg-surface-1 border border-border text-xs font-semibold cursor-pointer"
                    >
                      {showLegacyRaw ? 'Hide legacy raw HTML' : 'View legacy raw HTML (sandboxed)'}
                    </button>
                    {showLegacyRaw && (
                      <iframe
                        sandbox={SANDBOXED_PREVIEW_IFRAME_ATTRS.sandbox}
                        referrerPolicy={SANDBOXED_PREVIEW_IFRAME_ATTRS.referrerPolicy}
                        title={`Sandboxed legacy preview: ${subject}`}
                        srcDoc={previewHtml}
                        className="w-full h-[440px] rounded-xl bg-white border border-border"
                      />
                    )}
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-pressed={device === 'desktop'}
                      onClick={() => setDevice('desktop')}
                      className={`min-h-[44px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                        device === 'desktop'
                          ? 'bg-brand text-brand-foreground border-brand'
                          : 'bg-surface-2 border-border text-foreground'
                      }`}
                    >
                      <Monitor className="w-3.5 h-3.5" />
                      <span>Desktop (600px)</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={device === 'mobile'}
                      onClick={() => setDevice('mobile')}
                      className={`min-h-[44px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                        device === 'mobile'
                          ? 'bg-brand text-brand-foreground border-brand'
                          : 'bg-surface-2 border-border text-foreground'
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>Mobile (375px)</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={format === 'html'}
                      onClick={() => setFormat('html')}
                      className={`min-h-[44px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                        format === 'html'
                          ? 'bg-foreground text-background border-foreground'
                          : 'bg-surface-2 border-border text-foreground'
                      }`}
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      <span>HTML</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={format === 'text'}
                      onClick={() => setFormat('text')}
                      className={`min-h-[44px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                        format === 'text'
                          ? 'bg-foreground text-background border-foreground'
                          : 'bg-surface-2 border-border text-foreground'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Plain Text</span>
                    </button>

                    {deliveries.length > 0 && (
                      <select
                        aria-label="View as recipient"
                        value={selectedRecipientEmail}
                        onChange={(e) => setSelectedRecipientEmail(e.target.value)}
                        className="min-h-[44px] px-3 rounded-xl bg-surface-2 border border-border text-xs text-foreground"
                      >
                        <option value="__default__">Default preview (Alex)</option>
                        {deliveries.slice(0, 25).map((d) => (
                          <option key={d.email} value={d.email}>
                            {d.firstName ? `${d.firstName} (${d.email})` : d.email}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                {format === 'html' ? (
                  <iframe
                    sandbox={SANDBOXED_PREVIEW_IFRAME_ATTRS.sandbox}
                    referrerPolicy={SANDBOXED_PREVIEW_IFRAME_ATTRS.referrerPolicy}
                    title={`Sandboxed email preview: ${snapshot.subject}`}
                    srcDoc={previewHtml}
                    className={`mx-auto block bg-white border border-border rounded-xl shadow-elevation-1 transition-[width] duration-200 ${
                      device === 'mobile' ? 'w-[375px] max-w-full h-[520px]' : 'w-full max-w-[640px] h-[560px]'
                    }`}
                  />
                ) : (
                  <pre className="whitespace-pre-wrap break-words rounded-xl bg-surface-2 border border-border p-4 text-xs text-foreground font-mono max-h-[520px] overflow-y-auto">
                    {previewText}
                  </pre>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
}

export default BroadcastDetailsModal;
