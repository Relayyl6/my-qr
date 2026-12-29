'use client';

import React from 'react';
import {
  AlertCircle,
  Clock,
  Key,
  Link2,
  Loader2,
  Shield,
  Sparkles,
} from 'lucide-react';
import SlugAvailabilityField from '@/components/SlugAvailabilityField';
import ImageUploadField from '@/components/ImageUploadField';
import { PublishDraftBar } from '@/components/PublishDraftBar';
import { evaluatePublishRequirements, type PlanTier } from '@/lib/plans';
import { savePendingDraft } from '@/lib/drafts';
import type {
  MicroItem,
  ShortenerCreateFormState,
  ShortenerFormFields,
} from './types';

const UTM_PRESETS = [
  { label: '𝕏 Twitter', s: 'twitter', m: 'social', c: 'share' },
  { label: 'LinkedIn', s: 'linkedin', m: 'social', c: 'post' },
  { label: 'Instagram', s: 'instagram', m: 'social', c: 'bio' },
  { label: 'Facebook', s: 'facebook', m: 'social', c: 'feed' },
  { label: 'Google Ads', s: 'google', m: 'cpc', c: 'ad' },
  { label: 'Newsletter', s: 'newsletter', m: 'email', c: 'blast' },
];

interface ShortenerCreateModalProps {
  open: boolean;
  onClose: () => void;
  formRef: React.RefObject<HTMLFormElement>;
  form: ShortenerCreateFormState;
  setForm: React.Dispatch<React.SetStateAction<ShortenerCreateFormState>>;
  onSubmit: (e: React.FormEvent) => void;
  onSubmitMode: (mode: 'draft' | 'publish') => void;
  onScrapeMeta: () => void;
  isScrapingMeta: boolean;
  metaScrapeError: string | null;
  ogPreviewFailed: boolean;
  setOgPreviewFailed: React.Dispatch<React.SetStateAction<boolean>>;
  errorMsg: string | null;
  actionLoading: boolean;
  userTier: PlanTier;
  isAdmin: boolean;
  activeCount: number;
}

export function ShortenerCreateModal({
  open,
  onClose,
  formRef,
  form,
  setForm,
  onSubmit,
  onSubmitMode,
  onScrapeMeta,
  isScrapingMeta,
  metaScrapeError,
  ogPreviewFailed,
  setOgPreviewFailed,
  errorMsg,
  actionLoading,
  userTier,
  isAdmin,
  activeCount,
}: ShortenerCreateModalProps) {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#101211] rounded-3xl border border-[#11140F]/10 dark:border-white/12 shadow-2xl max-w-xl w-full p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200 text-[#11140F] dark:text-white max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-[#11140F]/10 dark:border-white/10 pb-4">
          <div className="flex items-center gap-2">
            <Link2 className="w-5 h-5 text-[#2F6B4F]" />
            <h3 className="text-base font-bold text-[#11140F] dark:text-white">Create Branded Short Link</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white text-sm font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form ref={formRef} onSubmit={onSubmit} className="space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Destination URL *</label>
              <button
                data-tour="shortener-autodetect"
                type="button"
                onClick={onScrapeMeta}
                disabled={isScrapingMeta || !form.destinationUrl}
                className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                {isScrapingMeta ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Detecting Meta...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3 h-3" />
                    <span>Auto-Detect Meta</span>
                  </>
                )}
              </button>
            </div>
            <input
              data-tour="shortener-url"
              type="url"
              required
              value={form.destinationUrl}
              onChange={(e) => setForm({ ...form, destinationUrl: e.target.value })}
              placeholder="https://yourwebsite.com/long-page-url-to-shorten"
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
            />
            {metaScrapeError && (
              <p className="text-[10.5px] text-red-600 dark:text-red-400">{metaScrapeError}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Title / Memo</label>
              <input
                data-tour="shortener-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Portfolio Promo Link"
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              />
            </div>
            <div data-tour="shortener-slug">
              <SlugAvailabilityField
                type="shortener"
                label="Custom Slug"
                value={form.slug}
                onChange={(slug) => setForm({ ...form, slug })}
                placeholder="custom-slug"
              />
            </div>
          </div>

          <div data-tour="shortener-og" className="p-3.5 bg-[#F7F8F5] dark:bg-white/[0.03] rounded-2xl border border-[#11140F]/10 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>Social Media Unfurl &amp; OG Metadata</span>
              </span>
              <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">Social Meta</span>
            </div>

            {(form.ogTitle || form.destinationUrl || form.ogImage) && (
              <div className="rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#151912] overflow-hidden text-xs shadow-2xs">
                {form.ogImage && !ogPreviewFailed ? (
                  <div className="relative h-36 w-full overflow-hidden border-b border-black/5 dark:border-white/5 bg-[#F2F4F0] dark:bg-black/30">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={form.ogImage}
                      alt={form.ogTitle || 'Social preview image'}
                      referrerPolicy="no-referrer"
                      onLoad={() => setOgPreviewFailed(false)}
                      onError={() => setOgPreviewFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : form.ogImage && ogPreviewFailed ? (
                  <div className="px-3 py-2.5 border-b border-black/5 dark:border-white/5 bg-amber-50/70 dark:bg-amber-950/30 text-[10.5px] text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
                    <span>Could not load that image URL — upload a preview image or paste a direct PNG/JPG URL below.</span>
                  </div>
                ) : null}
                <div className="p-3 space-y-1">
                  <div className="font-mono text-[10px] text-[#11140F]/45 dark:text-white/45 truncate">
                    {(() => {
                      if (!form.destinationUrl) return 'yourdomain.com';
                      try {
                        const raw = form.destinationUrl.trim();
                        return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).hostname;
                      } catch {
                        return form.destinationUrl;
                      }
                    })()}
                  </div>
                  <div className="font-bold text-xs text-[#11140F] dark:text-white truncate">
                    {form.ogTitle || form.title || 'Dynamic Link Preview'}
                  </div>
                  <div className="text-[11px] text-[#11140F]/65 dark:text-white/65 line-clamp-2">
                    {form.ogDescription || 'High-speed smart link redirect with device routing and social preview tags.'}
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <input
                type="text"
                value={form.ogTitle}
                onChange={(e) => setForm({ ...form, ogTitle: e.target.value })}
                placeholder="Custom OG Card Title (e.g. My Portfolio & Services)"
                className="w-full px-2.5 py-1.5 text-[11px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
              />
              <textarea
                rows={2}
                value={form.ogDescription}
                onChange={(e) => setForm({ ...form, ogDescription: e.target.value })}
                placeholder="Custom Social Description (summary for WhatsApp / Twitter / LinkedIn)"
                className="w-full px-2.5 py-1.5 text-[11px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white resize-none"
              />
              <ImageUploadField
                label="OG Preview Image (Auto-detected, Upload, or URL)"
                value={form.ogImage}
                onChange={(url) => {
                  setOgPreviewFailed(false);
                  setForm({ ...form, ogImage: url });
                }}
                variant="banner"
                placeholder="https://.../opengraph-image.png"
              />
            </div>
          </div>

          <div data-tour="shortener-security" className="p-3.5 bg-[#F7F8F5] dark:bg-white/[0.03] rounded-2xl border border-[#11140F]/10 dark:border-white/10 space-y-2.5">
            <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
              Security, Passcode &amp; Limits (Optional)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="space-y-1">
                <label className="text-[10.5px] font-semibold text-[#11140F]/70 dark:text-white/70 flex items-center gap-1">
                  <Key className="w-3 h-3 text-amber-600" />
                  <span>Passcode Gate</span>
                </label>
                <input
                  type="text"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="PIN / Secret"
                  className="w-full px-2.5 py-1.5 text-[11px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10.5px] font-semibold text-[#11140F]/70 dark:text-white/70 flex items-center gap-1">
                  <Shield className="w-3 h-3 text-indigo-600" />
                  <span>Max Click Limit</span>
                </label>
                <input
                  type="number"
                  min="1"
                  value={form.maxClicks}
                  onChange={(e) => setForm({ ...form, maxClicks: e.target.value })}
                  placeholder="e.g. 500"
                  className="w-full px-2.5 py-1.5 text-[11px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10.5px] font-semibold text-[#11140F]/70 dark:text-white/70 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-rose-600" />
                  <span>Expiration Date</span>
                </label>
                <input
                  type="datetime-local"
                  value={form.expiresAt}
                  onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                  className="w-full px-2 py-1.5 text-[10.5px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                />
              </div>
            </div>
          </div>

          <div className="p-3 bg-[#F7F8F5] dark:bg-white/[0.03] rounded-xl border border-[#11140F]/10 dark:border-white/10 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
                UTM Analytics Parameters (Optional)
              </span>
              <div className="flex items-center gap-1 flex-wrap">
                {UTM_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        utmSource: p.s,
                        utmMedium: p.m,
                        utmCampaign: p.c,
                      }))
                    }
                    className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-white dark:bg-white/10 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-[#11140F]/70 dark:text-white/70 hover:text-emerald-700 dark:hover:text-emerald-300 border border-[#11140F]/10 dark:border-white/10 transition-colors cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={form.utmSource}
                onChange={(e) => setForm({ ...form, utmSource: e.target.value })}
                placeholder="utm_source"
                className="px-2.5 py-1.5 text-[11px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
              />
              <input
                type="text"
                value={form.utmMedium}
                onChange={(e) => setForm({ ...form, utmMedium: e.target.value })}
                placeholder="utm_medium"
                className="px-2.5 py-1.5 text-[11px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
              />
              <input
                type="text"
                value={form.utmCampaign}
                onChange={(e) => setForm({ ...form, utmCampaign: e.target.value })}
                placeholder="utm_campaign"
                className="px-2.5 py-1.5 text-[11px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
              />
            </div>
          </div>

          <div className="p-3 bg-[#F7F8F5] dark:bg-white/[0.03] rounded-xl border border-[#11140F]/10 dark:border-white/10 space-y-2.5">
            <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
              Device OS Conditional Routing (Optional)
            </span>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="url"
                value={form.iosUrl}
                onChange={(e) => setForm({ ...form, iosUrl: e.target.value })}
                placeholder="Apple App Store URL (iOS)"
                className="px-2.5 py-1.5 text-[11px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
              />
              <input
                type="url"
                value={form.androidUrl}
                onChange={(e) => setForm({ ...form, androidUrl: e.target.value })}
                placeholder="Google Play URL (Android)"
                className="px-2.5 py-1.5 text-[11px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
              />
            </div>
          </div>

          <div className="pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#11140F]/10 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-xs font-semibold text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <div data-tour="shortener-publish">
              <PublishDraftBar
                evaluation={evaluatePublishRequirements({
                  userTier,
                  isAdmin,
                  quotas: [
                    {
                      key: 'shortener_slots',
                      neededTotal: activeCount + 1,
                      selector: (e) => e.microsaas.shortener,
                    },
                  ],
                })}
                onSaveDraft={() => onSubmitMode('draft')}
                onPublish={() => onSubmitMode('publish')}
                onBeforeUpgrade={() =>
                  savePendingDraft({ tool: 'shortener', section: 'shortener', payload: form })
                }
                isSavingDraft={actionLoading}
                isPublishing={actionLoading}
                returnTo="/#workspace?section=shortener"
              />
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ShortenerEditModalProps {
  open: boolean;
  editingItem: MicroItem | null;
  onClose: () => void;
  form: ShortenerFormFields;
  setForm: React.Dispatch<React.SetStateAction<ShortenerFormFields>>;
  onSubmit: (e: React.FormEvent) => void;
  actionLoading: boolean;
}

export function ShortenerEditModal({
  open,
  editingItem,
  onClose,
  form,
  setForm,
  onSubmit,
  actionLoading,
}: ShortenerEditModalProps) {
  if (!open || !editingItem) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#11140F]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#0E1017] rounded-3xl border border-[#11140F]/10 dark:border-white/10 shadow-2xl max-w-xl w-full p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto text-[#11140F] dark:text-white"
      >
        <div className="flex items-center justify-between border-b border-[#11140F]/10 dark:border-white/10 pb-4">
          <div className="flex items-center gap-2">
            <Link2 className="w-5 h-5 text-[#2F6B4F]" />
            <h3 className="text-base font-bold text-[#11140F] dark:text-white">Edit Short Link</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white text-sm font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Link Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Destination URL *</label>
            <input
              type="url"
              required
              value={form.destinationUrl}
              onChange={(e) => setForm({ ...form, destinationUrl: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
            />
          </div>

          <div className="p-3 bg-[#F7F8F5] dark:bg-white/[0.03] rounded-xl space-y-2 border border-[#11140F]/8 dark:border-white/10">
            <span className="text-[11px] font-semibold text-[#11140F] dark:text-white flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>OpenGraph Social Preview</span>
            </span>
            <input
              type="text"
              value={form.ogTitle}
              onChange={(e) => setForm({ ...form, ogTitle: e.target.value })}
              placeholder="Custom OG Card Title"
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
            />
            <textarea
              rows={2}
              value={form.ogDescription}
              onChange={(e) => setForm({ ...form, ogDescription: e.target.value })}
              placeholder="Custom Social Description for unfurl previews"
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white resize-none"
            />
            <ImageUploadField
              label="OG Preview Image"
              value={form.ogImage}
              onChange={(url) => setForm({ ...form, ogImage: url })}
              variant="banner"
              placeholder="https://.../opengraph-image.png"
            />
          </div>

          <div className="p-3 bg-[#F7F8F5] dark:bg-white/[0.03] rounded-xl space-y-2 border border-[#11140F]/8 dark:border-white/10">
            <span className="text-[11px] font-semibold text-[#11140F] dark:text-white block">Security &amp; Expiration</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] text-[#11140F]/60 dark:text-white/60">Passcode PIN</label>
                <input
                  type="text"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Optional Secret"
                  className="w-full px-2 py-1 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-[#11140F]/60 dark:text-white/60">Max Clicks</label>
                <input
                  type="number"
                  min="1"
                  value={form.maxClicks}
                  onChange={(e) => setForm({ ...form, maxClicks: e.target.value })}
                  placeholder="e.g. 1000"
                  className="w-full px-2 py-1 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-[#11140F]/60 dark:text-white/60">Expires At</label>
                <input
                  type="datetime-local"
                  value={form.expiresAt}
                  onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                  className="w-full px-2 py-1 text-[10px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">iOS App Store Fallback</label>
              <input
                type="url"
                value={form.iosUrl}
                onChange={(e) => setForm({ ...form, iosUrl: e.target.value })}
                placeholder="https://apps.apple.com/..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Android Play Store Fallback</label>
              <input
                type="url"
                value={form.androidUrl}
                onChange={(e) => setForm({ ...form, androidUrl: e.target.value })}
                placeholder="https://play.google.com/..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="p-3 bg-[#F7F8F5] dark:bg-white/[0.03] rounded-xl space-y-2 border border-[#11140F]/8 dark:border-white/10">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-semibold text-[#11140F] dark:text-white block">Marketing UTM Parameters</span>
              <div className="flex items-center gap-1 flex-wrap">
                {UTM_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        utmSource: p.s,
                        utmMedium: p.m,
                        utmCampaign: p.c,
                      }))
                    }
                    className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-white dark:bg-white/10 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-[#11140F]/70 dark:text-white/70 hover:text-emerald-700 dark:hover:text-emerald-300 border border-[#11140F]/10 dark:border-white/10 transition-colors cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={form.utmSource}
                onChange={(e) => setForm({ ...form, utmSource: e.target.value })}
                placeholder="utm_source"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white placeholder-[#11140F]/30 dark:placeholder-white/30"
              />
              <input
                type="text"
                value={form.utmMedium}
                onChange={(e) => setForm({ ...form, utmMedium: e.target.value })}
                placeholder="utm_medium"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white placeholder-[#11140F]/30 dark:placeholder-white/30"
              />
              <input
                type="text"
                value={form.utmCampaign}
                onChange={(e) => setForm({ ...form, utmCampaign: e.target.value })}
                placeholder="utm_campaign"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white placeholder-[#11140F]/30 dark:placeholder-white/30"
              />
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#11140F]/10 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionLoading}
              className="px-5 py-2.5 rounded-xl bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] text-xs font-bold hover:bg-[#2A2E25] dark:hover:bg-white/90 transition-all cursor-pointer shadow-xs disabled:opacity-50"
            >
              {actionLoading ? 'Saving...' : 'Update Short Link'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
