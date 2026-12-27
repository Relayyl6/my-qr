'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { createLink } from '@/app/actions';
import { useState, useEffect, useRef } from 'react';
import { enrichUrlAction, EnrichedUrlResult } from '@/lib/ai/features/url-enricher';
import { Sparkles, AlertTriangle, CheckCircle2, Loader2, Tag } from 'lucide-react';
import { APP_URL } from '@/lib/config';
import { playAudioClick } from '@/lib/theme';
import { evaluatePublishRequirements, type GatedFeatureKey } from '@/lib/plans';
import { savePendingDraft, loadPendingDraft, clearPendingDraft, clearActiveDraftReturnTarget } from '@/lib/drafts';
import { PublishDraftBar, PremiumTag } from './PublishDraftBar';
import { TrackingDialog } from './TrackingDialog';
import { formatShortUrl } from '@/lib/short-url';
import type { LinkRecordTracking } from '@/lib/url/validateAndTrack';

interface LinkFormProps {
  customDomains?: { id: string; domain: string; status: string }[];
  userTier?: string;
  isAdmin?: boolean;
  activePublishedLinksCount?: number;
}

export default function LinkForm({
  customDomains = [],
  userTier = 'free',
  isAdmin = false,
  activePublishedLinksCount = 0,
}: LinkFormProps) {
  const [state, formAction] = useFormState(createLink, {});
  const [shortCode, setShortCode] = useState('');
  const [destinationUrl, setDestinationUrl] = useState('');
  const [label, setLabel] = useState('');
  const [selectedDomainId, setSelectedDomainId] = useState('default');
  const [saveMode, setSaveMode] = useState<'draft' | 'publish'>('draft');
  const [origin, setOrigin] = useState('');
  const [isAiSuggested, setIsAiSuggested] = useState(false);
  const [isEnriching, setIsEnriching] = useState(false);
  const [enrichmentData, setEnrichmentData] = useState<EnrichedUrlResult | null>(null);
  const [hydratedDraft, setHydratedDraft] = useState(false);
  const [tracking, setTracking] = useState<LinkRecordTracking | null>(null);
  const [trackingOpen, setTrackingOpen] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);
  const saveModeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
    const pending = loadPendingDraft<{
      destinationUrl?: string;
      shortCode?: string;
      label?: string;
      customDomainId?: string;
    }>('qr_link');
    if (pending?.payload) {
      if (pending.payload.destinationUrl) setDestinationUrl(pending.payload.destinationUrl);
      if (pending.payload.shortCode) setShortCode(pending.payload.shortCode);
      if (pending.payload.label) setLabel(pending.payload.label);
      if (pending.payload.customDomainId) setSelectedDomainId(pending.payload.customDomainId);
      setHydratedDraft(true);
    }
  }, []);

  // Auto-save active edits to localStorage so work survives login/checkout
  useEffect(() => {
    if (!destinationUrl && !shortCode && !label) return;
    savePendingDraft({
      tool: 'qr_link',
      section: 'links',
      payload: {
        destinationUrl,
        shortCode,
        label,
        customDomainId: selectedDomainId,
      },
    });
  }, [destinationUrl, shortCode, label, selectedDomainId]);

  useEffect(() => {
    if (state.success) {
      playAudioClick();
      clearPendingDraft('qr_link');
      clearActiveDraftReturnTarget();
      formRef.current?.reset();
      setShortCode('');
      setDestinationUrl('');
      setLabel('');
      setSelectedDomainId('default');
      setIsAiSuggested(false);
      setEnrichmentData(null);
      setHydratedDraft(false);
      setTracking(null);
    }
  }, [state.success]);

  const publishEvaluation = evaluatePublishRequirements({
    userTier,
    isAdmin,
    features: (selectedDomainId !== 'default' ? ['custom_domain'] : []) as GatedFeatureKey[],
    quotas: [
      {
        key: 'link_slots',
        neededTotal: activePublishedLinksCount + 1,
        selector: (e) => e.link_slots,
      },
    ],
  });

  const submitWithMode = (mode: 'draft' | 'publish') => {
    setSaveMode(mode);
    if (saveModeInputRef.current) {
      saveModeInputRef.current.value = mode;
    }
    formRef.current?.requestSubmit();
  };

  const handleEnrich = async (urlToEnrich?: string) => {
    const target = urlToEnrich || destinationUrl;
    if (!target || !target.startsWith('http')) return;

    setIsEnriching(true);

    try {
      const res = await enrichUrlAction(target);
      setEnrichmentData(res);

      if (res.aiSuggestion) {
        if (!shortCode || isAiSuggested) {
          setShortCode(res.aiSuggestion.shortCode);
          setIsAiSuggested(true);
        }
        if (!label && res.aiSuggestion.label) {
          setLabel(res.aiSuggestion.label);
        }
      }
    } catch (err) {
      console.warn('Enrichment failed, using local URL parser');
      try {
        const u = new URL(target);
        const autoSlug = u.hostname.replace('www.', '').split('.')[0];
        setShortCode(autoSlug);
        setIsAiSuggested(true);
      } catch {}
    } finally {
      setIsEnriching(false);
    }
  };

  const handlePasteDestination = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').trim();
    if (pasted.startsWith('http://') || pasted.startsWith('https://')) {
      e.preventDefault();
      setDestinationUrl(pasted);
      // Automatically trigger enrichment on paste
      setTimeout(() => handleEnrich(pasted), 50);
    }
  };

  return (
    <form ref={formRef} action={formAction} className="space-y-4 sm:space-y-5 w-full min-w-0 max-w-full">
      <input ref={saveModeInputRef} type="hidden" name="saveMode" value={saveMode} />
      {hydratedDraft && !state.success && (
        <div className="rounded-xl border border-[#2F6B4F]/20 dark:border-[#34D399]/25 bg-[#2F6B4F]/5 dark:bg-[#34D399]/10 px-3 py-2 text-[12px] text-[#2F6B4F] dark:text-[#34D399] font-medium">
          Restored your saved draft.
        </div>
      )}
      {state.success && (
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-[12.5px] text-emerald-700 dark:text-emerald-300 font-medium">
          {state.published ? 'QR link published and active.' : 'Saved to drafts. Publish when ready.'}
        </div>
      )}
      {state.message && (
        <div className="rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#11140F]/[0.03] dark:bg-white/[0.04] p-3 text-[12.5px] text-[#11140F]/80 dark:text-white/80 font-medium flex flex-wrap items-center justify-between gap-2">
          <span>{state.message}</span>
          {state.requiredPlan && (
            <a
              href={`/pricing?plan=${encodeURIComponent(state.requiredPlan)}&returnTo=${encodeURIComponent('/#workspace?section=links')}`}
              className="underline font-bold text-[#2F6B4F] dark:text-[#34D399] shrink-0 hover:opacity-80"
            >
              View {state.requiredPlan.toUpperCase()} &rarr;
            </a>
          )}
        </div>
      )}

      {/* Destination URL & AI Enricher Trigger */}
      <div className="w-full min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
          <label htmlFor="destinationUrl" className="block text-[13px] font-medium text-[#11140F]/70 dark:text-white/70">
            Destination URL
          </label>
          <button
            type="button"
            onClick={() => handleEnrich()}
            disabled={isEnriching || !destinationUrl}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 disabled:opacity-40 transition-colors cursor-pointer"
          >
            {isEnriching ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Analyzing page…
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                Auto-Enrich with AI
              </>
            )}
          </button>
        </div>
        <input
          id="destinationUrl"
          data-tour="link-destination"
          type="text"
          inputMode="url"
          name="destinationUrl"
          required
          value={destinationUrl}
          onChange={(e) => setDestinationUrl(e.target.value)}
          onPaste={handlePasteDestination}
          className="block w-full min-w-0 rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.06] px-3 py-2.5 sm:py-3 text-[14px] text-[#11140F] dark:text-white placeholder:text-[#11140F]/30 dark:placeholder:text-white/30 outline-none focus:border-[#11140F] dark:focus:border-white transition-colors"
          placeholder="https://example.com/landing"
        />
        {state.errors?.destinationUrl && (
          <p className="mt-1 text-[12px] text-[#B8842E] font-medium">{state.errors.destinationUrl[0]}</p>
        )}
      </div>

      {/* Health Check Warning Banner */}
      {enrichmentData?.health && !enrichmentData.health.isHealthy && (
        <div className="w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-amber-300 dark:border-amber-500/30 bg-amber-50/80 dark:bg-amber-950/30 p-3.5 text-[12.5px] text-amber-900 dark:text-amber-200 space-y-1">
          <div className="flex items-center gap-2 font-semibold text-amber-950 dark:text-amber-100">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>Pre-Print Health Warning</span>
          </div>
          <p className="text-amber-800/90 dark:text-amber-200/80 text-[12px]">
            Checking destination before you print physical flyers:
          </p>
          <ul className="list-disc list-inside text-[11.5px] text-amber-900/80 dark:text-amber-200/75 pl-1 space-y-0.5 break-all [overflow-wrap:anywhere]">
            {enrichmentData.health.warnings.map((warn, i) => (
              <li key={i} className="break-all [overflow-wrap:anywhere]">{warn}</li>
            ))}
          </ul>
        </div>
      )}

      {/* AI Suggestion Metadata Pill */}
      {enrichmentData?.aiSuggestion && (
        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3 text-[12px] text-emerald-900 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Page verified & analyzed</span>
            <span className="text-[11px] text-emerald-700/70">
              ({enrichmentData.latencyMs}ms{enrichmentData.cached ? ' • cached' : ''})
            </span>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="px-2 py-0.5 rounded-full bg-emerald-100/90 text-emerald-800 text-[11px] font-medium">
              {enrichmentData.aiSuggestion.category}
            </span>
            {enrichmentData.aiSuggestion.suggestedTags?.map((tag, idx) => (
              <span key={idx} className="px-1.5 py-0.5 rounded bg-white/80 border border-emerald-200 text-emerald-700 text-[10.5px]">
                #{tag}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Custom Branded Domain Selector (if user has connected domains) */}
      {customDomains.length > 0 ? (
        <div className="w-full min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
            <label htmlFor="customDomainId" className="block text-[13px] font-medium text-[#11140F]/70 dark:text-white/70">
              Serving Domain Prefix
            </label>
            <PremiumTag tier="plus" label="Custom Branded Domain" />
          </div>
          <select
            id="customDomainId"
            name="customDomainId"
            value={selectedDomainId}
            onChange={(e) => setSelectedDomainId(e.target.value)}
            className="w-full rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#11140F] px-3 py-2 sm:py-2.5 text-[13px] font-mono text-[#11140F] dark:text-white outline-none focus:border-[#11140F] dark:focus:border-white transition-colors cursor-pointer"
          >
            <option value="default">{(origin || 'https://my-qr-sandy.vercel.app').replace(/^https?:\/\//, '')} (Default)</option>
            {customDomains.map((d) => (
              <option key={d.id} value={d.id}>
                {d.domain} {d.status === 'verified' ? '✓ (Active)' : '(Pending DNS)'}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <input type="hidden" name="customDomainId" value="default" />
      )}

      {/* Short Code Field */}
      <div className="w-full min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5">
          <label htmlFor="shortCode" className="block text-[13px] font-medium text-[#11140F]/70 dark:text-white/70">
            Short code
          </label>
          {isAiSuggested && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-700">
              <Sparkles className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              AI Suggested
            </span>
          )}
        </div>
        <div className="flex w-full min-w-0 rounded-xl overflow-hidden border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.06] focus-within:border-[#11140F] dark:focus-within:border-white transition-colors">
          <span
            className="inline-flex items-center border-r border-[#11140F]/10 dark:border-white/10 bg-[#11140F]/[0.03] dark:bg-white/[0.04] px-3 text-[13px] text-[#11140F]/45 dark:text-white/50 select-none shrink-0"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            /
          </span>
          <input
            data-tour="link-shortcode"
            id="shortCode"
            type="text"
            name="shortCode"
            required
            value={shortCode}
            onChange={(e) => {
              setShortCode(e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, ''));
              setIsAiSuggested(false);
            }}
            className="block w-full min-w-0 flex-1 px-3 py-2.5 sm:py-3 text-[#11140F] dark:text-white placeholder:text-[#11140F]/30 dark:placeholder:text-white/30 text-[14px] outline-none bg-transparent"
            style={{ fontFamily: 'var(--font-mono)' }}
            placeholder="promo-2026"
          />
        </div>
        <p className="mt-1.5 text-[11px] text-[#11140F]/50 dark:text-white/50 break-words leading-normal" style={{ fontFamily: 'var(--font-mono)' }}>
          Preview: <span className="text-[#11140F]/80 dark:text-emerald-400 font-medium break-words">
            {formatShortUrl(
              {
                code: shortCode || 'promo-2026',
                customDomain:
                  selectedDomainId !== 'default'
                    ? customDomains.find((d) => d.id === selectedDomainId)?.domain || 'qr.yourbrand.com'
                    : null,
              },
              { domain: origin || APP_URL }
            )}
          </span>
        </p>
        {state.errors?.shortCode && (
          <p className="mt-1 text-[12px] text-[#B8842E] font-medium">{state.errors.shortCode[0]}</p>
        )}
      </div>

      {/* Label Field */}
      <div className="w-full min-w-0">
        <label htmlFor="label" className="block text-[13px] font-medium text-[#11140F]/70 dark:text-white/70 mb-1.5">
          Label <span className="text-[#11140F]/35 dark:text-white/40 font-normal">(optional)</span>
        </label>
        <input
          data-tour="link-label"
          id="label"
          type="text"
          name="label"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          className="block w-full min-w-0 rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.06] px-3 py-2.5 sm:py-3 text-[14px] text-[#11140F] dark:text-white placeholder:text-[#11140F]/30 dark:placeholder:text-white/30 outline-none focus:border-[#11140F] dark:focus:border-white transition-colors"
          placeholder="Summer promo flyer"
        />
        {state.errors?.label && (
          <p className="mt-1 text-[12px] text-[#B8842E] font-medium">{state.errors.label[0]}</p>
        )}
      </div>

      {state.errors && Object.keys(state.errors).filter(k => k !== 'destinationUrl' && k !== 'shortCode' && k !== 'label').length > 0 && (
        <div className="rounded-lg bg-amber-50 p-2.5 border border-amber-200 text-[12px] text-amber-800 space-y-0.5">
          {Object.entries(state.errors)
            .filter(([k]) => k !== 'destinationUrl' && k !== 'shortCode' && k !== 'label')
            .map(([field, errs]) => (
              <p key={field} className="font-medium">
                {field}: {errs.join(', ')}
              </p>
            ))}
        </div>
      )}

      {/* Workstream P: Shared UTM Tracking Dialog trigger + hidden JSON payload */}
      <input type="hidden" name="trackingJson" value={tracking ? JSON.stringify(tracking) : ''} />
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <button
          data-tour="link-utm"
          type="button"
          onClick={() => setTrackingOpen(true)}
          className="min-h-[44px] px-3.5 rounded-xl border border-border bg-surface-2 hover:bg-surface-3 text-xs font-semibold text-foreground inline-flex items-center gap-2 cursor-pointer"
        >
          <Tag className="w-3.5 h-3.5 text-brand" />
          <span>
            {tracking
              ? `UTM tracking active (${Object.values(tracking.params).filter(Boolean).length} params)`
              : 'Add UTM tracking'}
          </span>
        </button>
      </div>

      <TrackingDialog
        open={trackingOpen}
        onClose={() => setTrackingOpen(false)}
        destinationUrl={destinationUrl || 'https://example.com'}
        initialTracking={tracking}
        onSave={setTracking}
      />

      <div data-tour="link-publish">
      <PublishDraftBar
        evaluation={publishEvaluation}
        onSaveDraft={() => submitWithMode('draft')}
        onPublish={() => submitWithMode('publish')}
        onBeforeUpgrade={() =>
          savePendingDraft({
            tool: 'qr_link',
            section: 'links',
            payload: {
              destinationUrl,
              shortCode,
              label,
              customDomainId: selectedDomainId,
            },
          })
        }
        returnTo="/#workspace?section=links"
      />
      </div>
    </form>
  );
}
