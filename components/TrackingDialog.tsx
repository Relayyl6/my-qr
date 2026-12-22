'use client';

import React, { useMemo, useState } from 'react';
import { Tag, RotateCcw, Check } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import {
  applyTracking,
  type LinkRecordTracking,
  type TrackingParams,
} from '@/lib/url/validateAndTrack';

interface TrackingDialogProps {
  open: boolean;
  onClose: () => void;
  destinationUrl: string;
  initialTracking?: LinkRecordTracking | null;
  onSave: (tracking: LinkRecordTracking | null) => void;
}

const SOURCE_CHIPS = ['google', 'newsletter', 'instagram', 'qr'];
const MEDIUM_CHIPS = ['cpc', 'email', 'social', 'print'];

export function TrackingDialog({
  open,
  onClose,
  destinationUrl,
  initialTracking,
  onSave,
}: TrackingDialogProps) {
  const [params, setParams] = useState<TrackingParams>(initialTracking?.params ?? {});
  const [conflictPolicy, setConflictPolicy] = useState<'keep_existing' | 'overwrite'>(
    initialTracking?.conflictPolicy ?? 'keep_existing'
  );

  const previewUrl = useMemo(
    () =>
      applyTracking(destinationUrl || 'https://example.com', {
        params,
        conflictPolicy,
      }),
    [destinationUrl, params, conflictPolicy]
  );

  const hasAnyParam = Boolean(
    params.source || params.medium || params.campaign || params.term || params.content
  );

  const updateField = (key: keyof TrackingParams, value: string) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  const hasUppercaseOrSpaces = Object.values(params).some(
    (v) => typeof v === 'string' && /[A-Z\s]/.test(v)
  );

  const normalizeLowercase = () => {
    setParams((prev) => {
      const next: TrackingParams = {};
      for (const [k, v] of Object.entries(prev)) {
        if (typeof v === 'string') {
          next[k as keyof TrackingParams] = v.trim().toLowerCase().replace(/\s+/g, '_');
        }
      }
      return next;
    });
  };

  const handleReset = () => {
    setParams({});
    setConflictPolicy('keep_existing');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasAnyParam) {
      onSave(null);
    } else {
      onSave({ params, conflictPolicy });
    }
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add tracking to your link"
      description="Add UTM parameters so you can see where clicks come from."
      size="md"
      mobileSheet
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-foreground block" htmlFor="utm-source">
              1. Source (utm_source)
            </label>
            {hasUppercaseOrSpaces && (
              <button
                type="button"
                onClick={normalizeLowercase}
                className="text-[11px] font-semibold text-brand hover:underline cursor-pointer"
              >
                Convert to lowercase_slug
              </button>
            )}
          </div>
          <input
            id="utm-source"
            type="text"
            value={params.source || ''}
            onChange={(e) => updateField('source', e.target.value)}
            placeholder="e.g. google, newsletter, instagram, qr"
            maxLength={100}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3.5 text-sm text-foreground"
          />
          <div className="flex flex-wrap gap-1.5">
            {SOURCE_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => updateField('source', chip)}
                className="min-h-[32px] px-2.5 rounded-lg text-xs font-medium bg-surface-2 hover:bg-surface-3 border border-border text-foreground transition-colors cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-foreground block" htmlFor="utm-medium">
            Medium (utm_medium)
          </label>
          <input
            id="utm-medium"
            type="text"
            value={params.medium || ''}
            onChange={(e) => updateField('medium', e.target.value)}
            placeholder="e.g. offline, social, packaging"
            maxLength={100}
            className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3.5 text-sm text-foreground"
          />
          <div className="flex flex-wrap gap-1.5">
            {MEDIUM_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => updateField('medium', chip)}
                className="min-h-[32px] px-2.5 rounded-lg text-xs font-medium bg-surface-2 hover:bg-surface-3 border border-border text-foreground transition-colors cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground block" htmlFor="utm-campaign">
              Campaign (utm_campaign)
            </label>
            <input
              id="utm-campaign"
              type="text"
              value={params.campaign || ''}
              onChange={(e) => updateField('campaign', e.target.value)}
              placeholder="e.g. summer_launch"
              maxLength={100}
              className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3.5 text-sm text-foreground"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground block" htmlFor="utm-content">
              Content (utm_content)
            </label>
            <input
              id="utm-content"
              type="text"
              value={params.content || ''}
              onChange={(e) => updateField('content', e.target.value)}
              placeholder="e.g. table_tent_a"
              maxLength={100}
              className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3.5 text-sm text-foreground"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground block" htmlFor="utm-term">
            Term (utm_term, optional)
          </label>
          <input
            id="utm-term"
            type="text"
            value={params.term || ''}
            onChange={(e) => updateField('term', e.target.value)}
            placeholder="e.g. lagos_promo"
            maxLength={100}
            className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3.5 text-sm text-foreground"
          />
        </div>

        <fieldset className="space-y-1.5" role="radiogroup" aria-label="UTM conflict policy">
          <legend className="text-xs font-semibold text-foreground">
            3. If the destination already has UTM parameters
          </legend>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              role="radio"
              aria-checked={conflictPolicy === 'keep_existing'}
              onClick={() => setConflictPolicy('keep_existing')}
              className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                conflictPolicy === 'keep_existing'
                  ? 'bg-brand/15 border-brand text-brand'
                  : 'bg-surface-2 border-border text-muted-foreground'
              }`}
            >
              Keep existing
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={conflictPolicy === 'overwrite'}
              onClick={() => setConflictPolicy('overwrite')}
              className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                conflictPolicy === 'overwrite'
                  ? 'bg-brand/15 border-brand text-brand'
                  : 'bg-surface-2 border-border text-muted-foreground'
              }`}
            >
              Overwrite with these
            </button>
          </div>
        </fieldset>

        <div className="p-3 rounded-xl bg-surface-2 border border-border space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
            <Tag className="w-3.5 h-3.5 text-brand" />
            <span>Resolved destination preview</span>
          </div>
          <p className="text-xs font-mono text-foreground break-all">{previewUrl}</p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[44px] px-3.5 rounded-xl text-xs font-semibold text-muted-foreground hover:text-foreground bg-surface-2 border border-border inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-foreground bg-surface-2 border border-border cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl text-sm font-semibold bg-brand text-brand-foreground inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Save tracking</span>
            </button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
