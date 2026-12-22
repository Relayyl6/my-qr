'use client';

import React, { useEffect, useState } from 'react';
import { Megaphone, CheckCircle2, AlertCircle, Shield } from 'lucide-react';

export interface PublicityConsentCardProps {
  pageId?: string;
  microSaasItemId?: string;
  landingPageId?: string;
  source?: 'create_flow' | 'edit_flow' | 'bio_editor' | 'settings';
}

/**
 * Strict default-off Publicity Consent toggle card.
 * Persists every grant/withdrawal to PublicityConsent + PublicityConsentEvent.
 */
export function PublicityConsentCard({
  pageId,
  microSaasItemId,
  landingPageId,
  source = 'settings',
}: PublicityConsentCardProps) {
  const [listedInDirectory, setListedInDirectory] = useState(false);
  const [featuredInBroadcasts, setFeaturedInBroadcasts] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const qs = new URLSearchParams();
    if (pageId) qs.set('pageId', pageId);
    if (microSaasItemId) qs.set('microSaasItemId', microSaasItemId);
    if (landingPageId) qs.set('landingPageId', landingPageId);

    fetch(`/api/consent/publicity?${qs.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.consent) {
          setListedInDirectory(Boolean(data.consent.listedInDirectory));
          setFeaturedInBroadcasts(Boolean(data.consent.featuredInBroadcasts));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [pageId, microSaasItemId, landingPageId]);

  const save = async (nextDir: boolean, nextBroadcast: boolean) => {
    const prevDir = listedInDirectory;
    const prevBroadcast = featuredInBroadcasts;
    setListedInDirectory(nextDir);
    setFeaturedInBroadcasts(nextBroadcast);
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch('/api/consent/publicity', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageId,
          microSaasItemId,
          landingPageId,
          listedInDirectory: nextDir,
          featuredInBroadcasts: nextBroadcast,
          source,
        }),
      });
      if (res.ok) {
        setStatus({ ok: true, text: 'Publicity preferences saved.' });
      } else {
        setListedInDirectory(prevDir);
        setFeaturedInBroadcasts(prevBroadcast);
        setStatus({ ok: false, text: 'Could not save publicity preferences.' });
      }
    } catch {
      setListedInDirectory(prevDir);
      setFeaturedInBroadcasts(prevBroadcast);
      setStatus({ ok: false, text: 'Network error while saving preferences.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-3">
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-brand/15 text-brand flex items-center justify-center shrink-0">
            <Megaphone className="w-3.5 h-3.5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Publicity &amp; Spotlight Consent</h3>
            <p className="text-xs text-muted-foreground">
              Opt-in only. Off by default — withdraw anytime with immediate effect.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-[10.5px] font-mono text-muted-foreground shrink-0">
          <Shield className="w-3 h-3 text-brand" />
          <span>Audit logged</span>
        </span>
      </div>

      <div className="space-y-2">
        <label className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 border border-border px-3.5 py-2.5 cursor-pointer">
          <div className="space-y-0.5">
            <span className="text-xs font-semibold text-foreground block">
              List in public showcase directory
            </span>
            <span className="text-[11px] text-muted-foreground block">
              Allow published pages from this workspace to appear in DynamicQR showcase examples.
            </span>
          </div>
          <input
            type="checkbox"
            disabled={loading || saving}
            checked={listedInDirectory}
            onChange={(e) => save(e.target.checked, featuredInBroadcasts)}
            className="h-4 w-4 accent-brand shrink-0 cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 border border-border px-3.5 py-2.5 cursor-pointer">
          <div className="space-y-0.5">
            <span className="text-xs font-semibold text-foreground block">
              Feature in customer spotlight broadcasts
            </span>
            <span className="text-[11px] text-muted-foreground block">
              Allow your published page title and preview to be highlighted in DynamicQR newsletters.
            </span>
          </div>
          <input
            type="checkbox"
            disabled={loading || saving}
            checked={featuredInBroadcasts}
            onChange={(e) => save(listedInDirectory, e.target.checked)}
            className="h-4 w-4 accent-brand shrink-0 cursor-pointer"
          />
        </label>
      </div>

      {status && (
        <div
          className={`flex items-center gap-1.5 text-xs ${
            status.ok ? 'text-brand' : 'text-destructive'
          }`}
        >
          {status.ok ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{status.text}</span>
        </div>
      )}
    </section>
  );
}

export default PublicityConsentCard;
