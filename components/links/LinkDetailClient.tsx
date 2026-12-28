'use client';

import React, { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Edit3, Loader2, Pause, Play, Save, Tag, X } from 'lucide-react';
import type { LinkRecordTracking } from '@/lib/url/validateAndTrack';

interface LinkDetailClientProps {
  id: string;
  initialLabel: string;
  initialDestination: string;
  initialPublished: boolean;
  initialVersion: number;
  initialTracking?: LinkRecordTracking | null;
  initialNotes?: string;
  initialTags?: string[];
  aliases: Array<{ id: string; code: string }>;
}

const UTM_FIELDS = [
  { key: 'source', label: 'utm_source', placeholder: 'flyer, newsletter, instagram' },
  { key: 'medium', label: 'utm_medium', placeholder: 'qr, print, social' },
  { key: 'campaign', label: 'utm_campaign', placeholder: 'spring_launch' },
  { key: 'term', label: 'utm_term', placeholder: 'optional keyword' },
  { key: 'content', label: 'utm_content', placeholder: 'poster_a' },
] as const;

/**
 * Workstream S: Interactive inline editor for `/links/[id]` with `If-Match` optimistic concurrency,
 * plus inline UTM Tracking & Metadata management.
 */
export default function LinkDetailClient({
  id,
  initialLabel,
  initialDestination,
  initialPublished,
  initialVersion,
  initialTracking = null,
  initialNotes = '',
  initialTags = [],
  aliases,
}: LinkDetailClientProps) {
  const [editing, setEditing] = useState(false);
  const [utmOpen, setUtmOpen] = useState(false);
  const [label, setLabel] = useState(initialLabel);
  const [destination, setDestination] = useState(initialDestination);
  const [published, setPublished] = useState(initialPublished);
  const [version, setVersion] = useState(initialVersion);
  const [tracking, setTracking] = useState<LinkRecordTracking | null>(initialTracking);
  const [utmDraft, setUtmDraft] = useState({
    source: initialTracking?.params?.source || '',
    medium: initialTracking?.params?.medium || '',
    campaign: initialTracking?.params?.campaign || '',
    term: initialTracking?.params?.term || '',
    content: initialTracking?.params?.content || '',
    conflictPolicy: initialTracking?.conflictPolicy || 'keep_existing',
  });
  const [notes, setNotes] = useState(initialNotes);
  const [tags, setTags] = useState<string[]>(initialTags);
  const [tagsInput, setTagsInput] = useState(initialTags.join(', '));
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const patchLink = async (payload: {
    title?: string;
    destination?: string;
    status?: 'active' | 'paused';
    tracking?: LinkRecordTracking | null;
    notes?: string | null;
    tags?: string[];
  }) => {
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
        if ('tracking' in json.data) {
          const nextTracking = (json.data.tracking as LinkRecordTracking | null) || null;
          setTracking(nextTracking);
          setUtmDraft({
            source: nextTracking?.params?.source || '',
            medium: nextTracking?.params?.medium || '',
            campaign: nextTracking?.params?.campaign || '',
            term: nextTracking?.params?.term || '',
            content: nextTracking?.params?.content || '',
            conflictPolicy: nextTracking?.conflictPolicy || 'keep_existing',
          });
        }
        if ('notes' in json.data) setNotes(json.data.notes || '');
        if (Array.isArray(json.data.tags)) {
          setTags(json.data.tags);
          setTagsInput(json.data.tags.join(', '));
        }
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
    const cleanedParams = Object.fromEntries(
      UTM_FIELDS.map(({ key }) => [key, utmDraft[key].trim()]).filter(([, v]) => Boolean(v))
    );
    const nextTracking: LinkRecordTracking | null =
      Object.keys(cleanedParams).length > 0
        ? {
            params: cleanedParams,
            conflictPolicy: utmDraft.conflictPolicy === 'overwrite' ? 'overwrite' : 'keep_existing',
          }
        : null;
    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 12);

    const ok = await patchLink({
      title: label,
      destination,
      tracking: nextTracking,
      notes: notes.trim() || null,
      tags: parsedTags,
    });
    if (ok) {
      setEditing(false);
      setUtmOpen(false);
    }
  };

  const handleToggleStatus = async () => {
    await patchLink({ status: published ? 'paused' : 'active' });
  };

  const activeUtmEntries = UTM_FIELDS.filter(({ key }) => Boolean(tracking?.params?.[key]));

  const buildUtmPreviewUrl = () => {
    try {
      const u = new URL(destination);
      for (const { key } of UTM_FIELDS) {
        const val = utmDraft[key].trim();
        if (!val) continue;
        const paramName = `utm_${key}`;
        if (utmDraft.conflictPolicy === 'overwrite' || !u.searchParams.has(paramName)) {
          u.searchParams.set(paramName, val);
        }
      }
      return u.toString();
    } catch {
      return destination;
    }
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
        <form onSubmit={handleSave} className="rounded-xl bg-surface-2 border border-border p-3.5 space-y-3">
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

          <div className="rounded-xl border border-border bg-surface-1/60 overflow-hidden">
            <button
              type="button"
              onClick={() => setUtmOpen((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-foreground hover:bg-surface-1 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3]" />
                <span>UTM Tracking &amp; Metadata</span>
                {(activeUtmEntries.length > 0 || tags.length > 0) && (
                  <span className="px-1.5 py-0.5 rounded bg-[#007A52]/10 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] font-mono text-[10px]">
                    {activeUtmEntries.length + tags.length}
                  </span>
                )}
              </span>
              {utmOpen ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" /> : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />}
            </button>

            {utmOpen && (
              <div className="p-3.5 pt-2 border-t border-border space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {UTM_FIELDS.map(({ key, label: fieldLabel, placeholder }) => (
                    <div key={key} className="space-y-1">
                      <label htmlFor={`edit-utm-${key}`} className="text-[11px] font-mono text-muted-foreground">
                        {fieldLabel}
                      </label>
                      <input
                        id={`edit-utm-${key}`}
                        type="text"
                        maxLength={100}
                        value={utmDraft[key]}
                        onChange={(e) => setUtmDraft((prev) => ({ ...prev, [key]: e.target.value }))}
                        placeholder={placeholder}
                        className="w-full h-9 rounded-lg bg-surface-1 border border-border px-2.5 text-xs font-mono text-foreground"
                      />
                    </div>
                  ))}
                  <div className="space-y-1">
                    <label htmlFor="edit-utm-policy" className="text-[11px] font-mono text-muted-foreground">
                      Existing UTM policy
                    </label>
                    <select
                      id="edit-utm-policy"
                      value={utmDraft.conflictPolicy}
                      onChange={(e) =>
                        setUtmDraft((prev) => ({
                          ...prev,
                          conflictPolicy: e.target.value === 'overwrite' ? 'overwrite' : 'keep_existing',
                        }))
                      }
                      className="w-full h-9 rounded-lg bg-surface-1 border border-border px-2.5 text-xs text-foreground"
                    >
                      <option value="keep_existing">Keep destination UTMs</option>
                      <option value="overwrite">Overwrite destination UTMs</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="edit-link-tags" className="text-[11px] font-mono text-muted-foreground">
                    Tags (comma-separated, up to 12)
                  </label>
                  <input
                    id="edit-link-tags"
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="event, print-v2, lagos"
                    className="w-full h-9 rounded-lg bg-surface-1 border border-border px-2.5 text-xs text-foreground"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="edit-link-notes" className="text-[11px] font-mono text-muted-foreground">
                    Internal notes
                  </label>
                  <textarea
                    id="edit-link-notes"
                    rows={2}
                    maxLength={500}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Placement notes, print batch ID, or campaign context…"
                    className="w-full rounded-lg bg-surface-1 border border-border px-2.5 py-2 text-xs text-foreground resize-y"
                  />
                </div>

                {UTM_FIELDS.some(({ key }) => Boolean(utmDraft[key].trim())) && (
                  <div className="rounded-lg bg-surface-2 border border-border px-3 py-2 space-y-0.5">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
                      Tagged Destination Preview
                    </span>
                    <p className="text-[11px] font-mono text-[#007A52] dark:text-[#00E9A3] break-all">
                      {buildUtmPreviewUrl()}
                    </p>
                  </div>
                )}
              </div>
            )}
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
        <div className="space-y-2.5">
          <div className="space-y-1">
            <span className="text-xs text-muted-foreground">Destination URL</span>
            <p className="text-sm font-mono break-all text-foreground">{destination}</p>
          </div>

          <div className="pt-2.5 border-t border-border/70 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider font-semibold text-muted-foreground">
                <Tag className="w-3 h-3 text-[#007A52] dark:text-[#00E9A3]" />
                <span>UTM Tracking &amp; Metadata</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setEditing(true);
                  setUtmOpen(true);
                }}
                className="h-7 px-2.5 rounded-lg border border-border bg-surface-2 hover:bg-surface-3 text-[11px] font-semibold text-foreground inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Tag className="w-3 h-3 text-[#007A52] dark:text-[#00E9A3]" />
                <span>{activeUtmEntries.length > 0 ? 'Edit UTMs' : 'Add UTMs'}</span>
              </button>
            </div>

            {activeUtmEntries.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {activeUtmEntries.map(({ key, label: fieldLabel }) => (
                  <span
                    key={key}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#007A52]/8 dark:bg-[#00E9A3]/10 border border-[#007A52]/20 dark:border-[#00E9A3]/25 font-mono text-[10.5px] text-foreground"
                  >
                    <span className="text-muted-foreground">{fieldLabel}=</span>
                    <span className="font-semibold text-[#007A52] dark:text-[#00E9A3]">
                      {tracking?.params?.[key]}
                    </span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                No UTM parameters yet — add source, medium, or campaign tags to track this QR in analytics.
              </p>
            )}

            {tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded-full bg-surface-2 border border-border text-[10.5px] text-muted-foreground"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {notes.trim() && (
              <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap">{notes}</p>
            )}
          </div>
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
