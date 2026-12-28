'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronDown, ChevronUp, Copy, Edit3, Globe, Loader2, Pause, Play, Save, Sparkles, Tag, X } from 'lucide-react';
import { applyTracking, type LinkRecordTracking } from '@/lib/url/validateAndTrack';
import { formatShortUrl } from '@/lib/short-url';
import ImageUploadField from '@/components/ImageUploadField';

interface LinkDetailClientProps {
  id: string;
  initialShortCode: string;
  shortHost: string;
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
  initialShortCode,
  shortHost,
  initialLabel,
  initialDestination,
  initialPublished,
  initialVersion,
  initialTracking = null,
  initialNotes = '',
  initialTags = [],
  aliases,
}: LinkDetailClientProps) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [utmOpen, setUtmOpen] = useState(false);
  const [shortCode, setShortCode] = useState(initialShortCode);
  const [savedShortCode, setSavedShortCode] = useState(initialShortCode);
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
  const [ogDraft, setOgDraft] = useState({
    title: initialTracking?.og?.title || '',
    description: initialTracking?.og?.description || '',
    image: initialTracking?.og?.image || '',
  });
  const [ogImgFailed, setOgImgFailed] = useState(false);
  const [fetchingOg, setFetchingOg] = useState(false);
  const [ogFetchError, setOgFetchError] = useState<string | null>(null);
  const [notes, setNotes] = useState(initialNotes);
  const [tags, setTags] = useState<string[]>(initialTags);
  const [tagsInput, setTagsInput] = useState(initialTags.join(', '));
  const [saving, setSaving] = useState(false);
  const [copiedPreview, setCopiedPreview] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const patchLink = async (payload: {
    title?: string;
    short_code?: string;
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
        if (typeof json.data.code === 'string' && json.data.code) {
          setShortCode(json.data.code);
          setSavedShortCode(json.data.code);
        }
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
          setOgDraft({
            title: nextTracking?.og?.title || '',
            description: nextTracking?.og?.description || '',
            image: nextTracking?.og?.image || '',
          });
          setOgImgFailed(false);
        }
        if ('notes' in json.data) setNotes(json.data.notes || '');
        if (Array.isArray(json.data.tags)) {
          setTags(json.data.tags);
          setTagsInput(json.data.tags.join(', '));
        }
      }
      const renamed = Boolean(payload.short_code && payload.short_code !== savedShortCode);
      setFeedback({
        tone: 'ok',
        text: renamed
          ? 'Saved! Your old short code is kept working automatically as an alias.'
          : 'Saved. Your printed QR code stays unchanged.',
      });
      router.refresh();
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
    const cleanedOg = {
      ...(ogDraft.title.trim() ? { title: ogDraft.title.trim() } : {}),
      ...(ogDraft.description.trim() ? { description: ogDraft.description.trim() } : {}),
      ...(ogDraft.image.trim() ? { image: ogDraft.image.trim() } : {}),
    };
    const hasOg = Object.keys(cleanedOg).length > 0;
    const nextTracking: LinkRecordTracking | null =
      Object.keys(cleanedParams).length > 0 || hasOg
        ? {
            params: cleanedParams,
            conflictPolicy: utmDraft.conflictPolicy === 'overwrite' ? 'overwrite' : 'keep_existing',
            ...(hasOg ? { og: cleanedOg } : {}),
          }
        : null;
    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 12);

    const nextShortCode = shortCode.trim();
    const ok = await patchLink({
      title: label,
      ...(nextShortCode && nextShortCode !== savedShortCode ? { short_code: nextShortCode } : {}),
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

  const handleFetchOgMeta = async () => {
    if (!destination.trim()) return;
    setFetchingOg(true);
    setOgFetchError(null);
    setOgImgFailed(false);
    try {
      const res = await fetch('/api/short-links/scrape-meta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: destination.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      const meta =
        data.metadata ||
        (data.ogTitle
          ? { title: data.ogTitle, description: data.ogDescription, image: data.ogImage }
          : null);
      if (res.ok && data.success && meta) {
        setOgDraft((prev) => ({
          title: meta.title || prev.title || '',
          description: meta.description || prev.description || '',
          image: meta.image || prev.image || '',
        }));
      } else {
        setOgFetchError(data.error || 'Could not detect metadata for this URL.');
      }
    } catch {
      setOgFetchError('Could not reach metadata detector. Upload an image or type values manually.');
    } finally {
      setFetchingOg(false);
    }
  };

  const activeUtmEntries = UTM_FIELDS.filter(({ key }) => Boolean(tracking?.params?.[key]));

  const draftUtmEntries = UTM_FIELDS.map(({ key, label: fieldLabel }) => ({
    key,
    fieldLabel,
    value: utmDraft[key].trim(),
  })).filter((entry) => Boolean(entry.value));

  const previewTags = tagsInput
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 12);

  const previewTracking: LinkRecordTracking | null =
    draftUtmEntries.length > 0
      ? {
          params: Object.fromEntries(draftUtmEntries.map((e) => [e.key, e.value])),
          conflictPolicy: utmDraft.conflictPolicy === 'overwrite' ? 'overwrite' : 'keep_existing',
        }
      : null;

  const utmPreviewUrl = applyTracking(destination, previewTracking);

  const previewMeta = (() => {
    try {
      const parsed = new URL(utmPreviewUrl);
      const baseParsed = new URL(destination);
      const keptExistingKeys: string[] = [];
      const appliedKeys: string[] = [];

      for (const entry of draftUtmEntries) {
        const paramName = `utm_${entry.key}`;
        if (utmDraft.conflictPolicy === 'keep_existing' && baseParsed.searchParams.has(paramName)) {
          keptExistingKeys.push(paramName);
        } else {
          appliedKeys.push(paramName);
        }
      }

      const highlightSet = new Set(appliedKeys);
      const originAndPath = `${parsed.origin}${parsed.pathname}`;
      const queryEntries = Array.from(parsed.searchParams.entries());
      const hash = parsed.hash || '';

      return {
        host: parsed.hostname.replace(/^www\./, ''),
        pathname: parsed.pathname === '/' ? '' : parsed.pathname,
        originAndPath,
        queryEntries,
        hash,
        highlightSet,
        keptExistingKeys,
        valid: true,
      };
    } catch {
      return {
        host: destination || 'your-destination.com',
        pathname: '',
        originAndPath: destination,
        queryEntries: [] as Array<[string, string]>,
        hash: '',
        highlightSet: new Set<string>(),
        keptExistingKeys: [] as string[],
        valid: false,
      };
    }
  })();

  const handleCopyPreviewUrl = async (urlToCopy: string) => {
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopiedPreview(true);
      window.setTimeout(() => setCopiedPreview(false), 1800);
    } catch {}
  };

  const savedTaggedUrl = applyTracking(destination, tracking);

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
            <label htmlFor="edit-link-shortcode" className="text-xs font-semibold text-muted-foreground">
              Short code
            </label>
            <div className="flex items-center rounded-xl bg-surface-1 border border-border overflow-hidden focus-within:border-[#007A52] dark:focus-within:border-[#00E9A3] transition-colors">
              <span className="px-3 min-h-[44px] inline-flex items-center text-sm font-mono text-muted-foreground border-r border-border bg-surface-2/60 select-none shrink-0">
                /
              </span>
              <input
                id="edit-link-shortcode"
                type="text"
                maxLength={40}
                value={shortCode}
                onChange={(e) => setShortCode(e.target.value.replace(/\s+/g, '-'))}
                placeholder="googledrive"
                className="w-full min-h-[44px] bg-transparent px-3 text-sm font-mono text-foreground outline-none"
              />
            </div>
            <p className="text-[11px] font-mono text-muted-foreground break-all">
              Preview:{' '}
              <span className="text-[#007A52] dark:text-[#00E9A3] font-semibold">
                {formatShortUrl({ code: shortCode.trim() || savedShortCode }, { domain: shortHost })}
              </span>
              {shortCode.trim() && shortCode.trim() !== savedShortCode && (
                <span className="block font-sans text-[10.5px] text-amber-700 dark:text-amber-300 mt-0.5">
                  Renaming keeps /{savedShortCode} active as a working alias so printed QR codes never break.
                </span>
              )}
            </p>
          </div>
          <div className="space-y-1">
            <label htmlFor="edit-link-title" className="text-xs font-semibold text-muted-foreground">
              Label <span className="font-normal text-muted-foreground/70">(optional)</span>
            </label>
            <input
              id="edit-link-title"
              type="text"
              maxLength={80}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Google Drive"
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

                {/* Social Preview Image & OpenGraph Metadata */}
                <div className="rounded-xl bg-surface-2/60 border border-border p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[11px] font-mono font-semibold text-foreground">
                      Social Preview Image &amp; Meta
                    </span>
                    <button
                      type="button"
                      disabled={fetchingOg || !destination.trim()}
                      onClick={() => void handleFetchOgMeta()}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-border bg-surface-1 hover:bg-surface-3 text-[10.5px] font-semibold text-[#007A52] dark:text-[#00E9A3] cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      {fetchingOg ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Sparkles className="w-3 h-3" />
                      )}
                      <span>{fetchingOg ? 'Fetching…' : 'Auto-fetch from URL'}</span>
                    </button>
                  </div>
                  {ogFetchError && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">{ogFetchError}</p>
                  )}
                  <input
                    type="text"
                    maxLength={120}
                    value={ogDraft.title}
                    onChange={(e) => setOgDraft((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="Custom OG Title (shown on WhatsApp, Slack, X, LinkedIn)"
                    className="w-full h-9 rounded-lg bg-surface-1 border border-border px-2.5 text-xs text-foreground"
                  />
                  <textarea
                    rows={2}
                    maxLength={280}
                    value={ogDraft.description}
                    onChange={(e) => setOgDraft((prev) => ({ ...prev, description: e.target.value }))}
                    placeholder="Custom OG Description (summary under the preview image)"
                    className="w-full rounded-lg bg-surface-1 border border-border px-2.5 py-2 text-xs text-foreground resize-none"
                  />
                  <ImageUploadField
                    label="OG Preview Image (Upload, Auto-fetched, or URL)"
                    value={ogDraft.image}
                    onChange={(url) => {
                      setOgImgFailed(false);
                      setOgDraft((prev) => ({ ...prev, image: url }));
                    }}
                    variant="banner"
                    placeholder="https://.../opengraph-image.png"
                  />
                </div>

                <div className="rounded-xl bg-surface-2/80 border border-border overflow-hidden">
                  <div className="px-3 py-2 border-b border-border/70 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono uppercase tracking-wider font-semibold text-muted-foreground">
                      Live UTM &amp; Metadata Preview
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyPreviewUrl(utmPreviewUrl)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-border bg-surface-1 hover:bg-surface-3 text-[10.5px] font-medium text-foreground transition-colors cursor-pointer"
                    >
                      {copiedPreview ? (
                        <Check className="w-3 h-3 text-[#007A52] dark:text-[#00E9A3]" />
                      ) : (
                        <Copy className="w-3 h-3 text-muted-foreground" />
                      )}
                      <span>{copiedPreview ? 'Copied' : 'Copy URL'}</span>
                    </button>
                  </div>

                  <div className="p-3 space-y-2.5">
                    {/* Tagged destination URL with highlighted UTM parameters */}
                    <div className="rounded-lg bg-surface-1 border border-border px-2.5 py-2 space-y-1">
                      <span className="text-[9.5px] font-mono uppercase tracking-wider text-muted-foreground block">
                        Redirect destination
                      </span>
                      {previewMeta.valid ? (
                        <p className="text-[11px] font-mono break-all leading-relaxed text-foreground/85">
                          <span>{previewMeta.originAndPath}</span>
                          {previewMeta.queryEntries.length > 0 && (
                            <>
                              <span className="text-muted-foreground">?</span>
                              {previewMeta.queryEntries.map(([k, v], idx) => {
                                const isAdded = previewMeta.highlightSet.has(k);
                                return (
                                  <React.Fragment key={`${k}-${idx}`}>
                                    {idx > 0 && <span className="text-muted-foreground">&amp;</span>}
                                    <span
                                      className={
                                        isAdded
                                          ? 'px-0.5 rounded bg-[#007A52]/12 dark:bg-[#00E9A3]/18 text-[#007A52] dark:text-[#00E9A3] font-semibold'
                                          : 'text-foreground/75'
                                      }
                                    >
                                      {k}={v}
                                    </span>
                                  </React.Fragment>
                                );
                              })}
                            </>
                          )}
                          {previewMeta.hash && (
                            <span className="text-muted-foreground">{previewMeta.hash}</span>
                          )}
                        </p>
                      ) : (
                        <p className="text-[11px] font-mono break-all text-muted-foreground">
                          {utmPreviewUrl}
                        </p>
                      )}
                      {previewMeta.keptExistingKeys.length > 0 && (
                        <p className="text-[10.5px] text-amber-700 dark:text-amber-300">
                          Keeping destination value for {previewMeta.keptExistingKeys.join(', ')}. Switch policy to overwrite.
                        </p>
                      )}
                    </div>

                    {/* Metadata / Campaign attribution preview card */}
                    <div className="rounded-lg bg-surface-1 border border-border overflow-hidden">
                      {ogDraft.image.trim() && !ogImgFailed ? (
                        <div className="relative h-36 w-full overflow-hidden border-b border-border bg-surface-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={ogDraft.image.trim()}
                            alt={ogDraft.title.trim() || label.trim() || 'Social preview image'}
                            referrerPolicy="no-referrer"
                            onLoad={() => setOgImgFailed(false)}
                            onError={() => setOgImgFailed(true)}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : ogDraft.image.trim() && ogImgFailed ? (
                        <div className="px-3 py-2 border-b border-border bg-amber-50/70 dark:bg-amber-950/30 text-[10.5px] text-amber-800 dark:text-amber-200">
                          Could not load that preview image URL — upload an image or paste a direct PNG/JPG URL.
                        </div>
                      ) : null}

                      <div className="px-3 py-2.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[10.5px] font-mono text-muted-foreground min-w-0">
                            <Globe className="w-3 h-3 text-[#007A52] dark:text-[#00E9A3] shrink-0" />
                            <span className="truncate">
                              {previewMeta.host}
                              {previewMeta.pathname}
                            </span>
                          </span>
                          <span className="text-[9.5px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-surface-2 border border-border text-muted-foreground shrink-0">
                            {utmDraft.conflictPolicy === 'overwrite' ? 'Overwrite' : 'Keep existing'}
                          </span>
                        </div>

                        <p className="text-xs font-semibold text-foreground truncate">
                          {ogDraft.title.trim() || label.trim() || 'Untitled QR link'}
                        </p>

                        {ogDraft.description.trim() && (
                          <p className="text-[11px] text-muted-foreground line-clamp-2">
                            {ogDraft.description.trim()}
                          </p>
                        )}

                        {draftUtmEntries.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-1">
                            {draftUtmEntries.map((entry) => (
                              <span
                                key={entry.key}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#007A52]/8 dark:bg-[#00E9A3]/12 border border-[#007A52]/20 dark:border-[#00E9A3]/25 font-mono text-[10px] text-foreground"
                              >
                                <span className="text-muted-foreground">{entry.fieldLabel}=</span>
                                <span className="font-semibold text-[#007A52] dark:text-[#00E9A3]">
                                  {entry.value}
                                </span>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] text-muted-foreground">
                            Type a source, medium, or campaign above to preview how UTM metadata attaches.
                          </p>
                        )}

                        {previewTags.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            {previewTags.map((tag, idx) => (
                              <span
                                key={`${tag}-${idx}`}
                                className="px-1.5 py-0.5 rounded-full bg-surface-2 border border-border text-[10px] text-muted-foreground"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                        )}

                        {notes.trim() && (
                          <p className="text-[11px] text-muted-foreground line-clamp-2 pt-0.5 border-t border-border/60">
                            {notes.trim()}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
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

            {(tracking?.og?.image || tracking?.og?.title || tracking?.og?.description) && (
              <div className="rounded-xl border border-border bg-surface-2/50 overflow-hidden flex items-stretch gap-0">
                {tracking.og.image && (
                  <div className="w-24 sm:w-28 shrink-0 bg-surface-2 border-r border-border overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={tracking.og.image}
                      alt={tracking.og.title || label || 'Social preview image'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover min-h-[64px]"
                    />
                  </div>
                )}
                <div className="p-2.5 min-w-0 flex-1 space-y-0.5">
                  <span className="text-[9.5px] font-mono uppercase tracking-wider text-muted-foreground block">
                    Social Preview
                  </span>
                  <p className="text-xs font-semibold text-foreground truncate">
                    {tracking.og.title || label || savedShortCode}
                  </p>
                  {tracking.og.description && (
                    <p className="text-[11px] text-muted-foreground line-clamp-2">
                      {tracking.og.description}
                    </p>
                  )}
                </div>
              </div>
            )}

            {activeUtmEntries.length > 0 ? (
              <div className="space-y-2">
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
                <div className="rounded-lg bg-surface-2/70 border border-border px-2.5 py-1.5 flex items-center justify-between gap-2">
                  <p className="text-[10.5px] font-mono text-[#007A52] dark:text-[#00E9A3] truncate" title={savedTaggedUrl}>
                    {savedTaggedUrl}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleCopyPreviewUrl(savedTaggedUrl)}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-border bg-surface-1 hover:bg-surface-3 text-[10px] font-medium text-foreground shrink-0 cursor-pointer"
                  >
                    {copiedPreview ? (
                      <Check className="w-2.5 h-2.5 text-[#007A52] dark:text-[#00E9A3]" />
                    ) : (
                      <Copy className="w-2.5 h-2.5 text-muted-foreground" />
                    )}
                    <span>{copiedPreview ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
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
