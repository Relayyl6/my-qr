'use client';

import React, { useState } from 'react';
import { Check, Edit3, Loader2, Pause, Play, Save, X } from 'lucide-react';

interface LinkDetailClientProps {
  id: string;
  initialLabel: string;
  initialDestination: string;
  initialPublished: boolean;
  initialVersion: number;
  aliases: Array<{ id: string; code: string }>;
}

/**
 * Workstream S: Interactive inline editor for `/links/[id]` with `If-Match` optimistic concurrency.
 */
export default function LinkDetailClient({
  id,
  initialLabel,
  initialDestination,
  initialPublished,
  initialVersion,
  aliases,
}: LinkDetailClientProps) {
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(initialLabel);
  const [destination, setDestination] = useState(initialDestination);
  const [published, setPublished] = useState(initialPublished);
  const [version, setVersion] = useState(initialVersion);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const patchLink = async (payload: { title?: string; destination?: string; status?: 'active' | 'paused' }) => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/links/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'If-Match': `"${version}"`,
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ tone: 'err', text: json.detail || json.error || 'Could not update link.' });
        return false;
      }
      if (json.data) {
        setLabel(json.data.title || '');
        setDestination(json.data.destination || destination);
        setPublished(json.data.status === 'active');
        if (typeof json.data.version === 'number') setVersion(json.data.version);
      }
      setFeedback({ tone: 'ok', text: 'Saved. Your printed QR code stays unchanged.' });
      return true;
    } catch {
      setFeedback({ tone: 'err', text: 'Network error while saving changes.' });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await patchLink({ title: label, destination });
    if (ok) setEditing(false);
  };

  const handleToggleStatus = async () => {
    await patchLink({ status: published ? 'paused' : 'active' });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-mono uppercase tracking-wider font-bold border ${
              published
                ? 'bg-[#007A52]/12 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] border-[#007A52]/25 dark:border-[#00E9A3]/30'
                : 'bg-amber-500/18 text-amber-800 dark:text-amber-300 border-amber-500/40'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                published ? 'bg-[#007A52] dark:bg-[#00E9A3]' : 'border border-amber-600 dark:border-amber-300'
              }`}
            />
            {published ? 'Live' : 'Draft · Paused'}
          </span>
          <span className="text-[11px] font-mono text-muted-foreground">v{version}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={handleToggleStatus}
            className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors ${
              published
                ? 'bg-surface-2 hover:bg-surface-3 border border-border text-foreground'
                : 'bg-[#007A52] dark:bg-[#00E9A3] text-white dark:text-[#05120C] hover:opacity-90'
            }`}
          >
            {published ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{published ? 'Pause' : 'Publish live'}</span>
          </button>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              published
                ? 'bg-[#007A52] dark:bg-[#00E9A3] text-white dark:text-[#05120C] hover:opacity-90'
                : 'bg-surface-2 hover:bg-surface-3 border border-border text-foreground'
            }`}
          >
            {editing ? <X className="w-3 h-3" /> : <Edit3 className="w-3 h-3" />}
            <span>{editing ? 'Cancel' : 'Edit link'}</span>
          </button>
        </div>
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="rounded-xl bg-surface-2 border border-border p-3.5 space-y-2.5">
          <div className="space-y-1">
            <label htmlFor="edit-link-title" className="text-xs font-semibold text-muted-foreground">
              Title
            </label>
            <input
              id="edit-link-title"
              type="text"
              maxLength={80}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-surface-1 border border-border px-3.5 text-sm text-foreground"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="edit-link-dest" className="text-xs font-semibold text-muted-foreground">
              Destination URL
            </label>
            <input
              id="edit-link-dest"
              type="url"
              required
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-surface-1 border border-border px-3.5 text-sm font-mono text-foreground"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 rounded-xl bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>{saving ? 'Saving…' : 'Save changes'}</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-1">
          <span className="text-xs text-muted-foreground">Destination URL</span>
          <p className="text-sm font-mono break-all text-foreground">{destination}</p>
        </div>
      )}

      {aliases.length > 0 && (
        <div className="pt-2 border-t border-border space-y-1.5">
          <span className="text-xs font-semibold text-muted-foreground">Previous back-half aliases (kept working)</span>
          <div className="flex flex-wrap gap-1.5">
            {aliases.map((a) => (
              <span
                key={a.id}
                className="px-2.5 py-1 rounded-lg bg-surface-2 border border-border font-mono text-xs text-muted-foreground"
              >
                /{a.code}
              </span>
            ))}
          </div>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className={`rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center gap-2 border ${
            feedback.tone === 'ok'
              ? 'bg-brand/10 border-brand/25 text-brand'
              : 'bg-destructive/10 border-destructive/25 text-destructive'
          }`}
        >
          {feedback.tone === 'ok' && <Check className="w-3.5 h-3.5 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}
    </div>
  );
}
