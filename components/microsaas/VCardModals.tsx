'use client';

import React from 'react';
import { AlertCircle, Contact, Plus, Trash2 } from 'lucide-react';
import SlugAvailabilityField from '@/components/SlugAvailabilityField';
import ImageUploadField from '@/components/ImageUploadField';
import { PublishDraftBar } from '@/components/PublishDraftBar';
import { evaluatePublishRequirements, type PlanTier } from '@/lib/plans';
import { savePendingDraft } from '@/lib/drafts';
import type { MicroItem, VCardCreateFormState, VCardFormFields } from './types';
import { VCardShowcaseSection, VCardThemeSection } from './VCardStyleSections';

interface VCardCreateModalProps {
  open: boolean;
  onClose: () => void;
  formRef: React.RefObject<HTMLFormElement>;
  form: VCardCreateFormState;
  setForm: React.Dispatch<React.SetStateAction<VCardCreateFormState>>;
  onSubmit: (e: React.FormEvent) => void;
  onSubmitMode: (mode: 'draft' | 'publish') => void;
  errorMsg: string | null;
  actionLoading: boolean;
  userTier: PlanTier;
  isAdmin: boolean;
  activeCount: number;
}

export function VCardCreateModal({
  open,
  onClose,
  formRef,
  form,
  setForm,
  onSubmit,
  onSubmitMode,
  errorMsg,
  actionLoading,
  userTier,
  isAdmin,
  activeCount,
}: VCardCreateModalProps) {
  if (!open) return null;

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
            <Contact className="w-5 h-5 text-[#2F6B4F]" />
            <h3 className="text-base font-bold text-[#11140F] dark:text-white">Create Digital Business Card (vCard)</h3>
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
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">First Name *</label>
              <input
                data-tour="vcard-first-name"
                type="text"
                required
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                placeholder="e.g. Sarah"
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Last Name</label>
              <input
                data-tour="vcard-last-name"
                type="text"
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                placeholder="e.g. Jenkins"
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Job Title</label>
              <input
                data-tour="vcard-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Creative Director"
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Company</label>
              <input
                data-tour="vcard-company"
                type="text"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                placeholder="e.g. Studio Acme"
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Email *</label>
              <input
                data-tour="vcard-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="e.g. sarah@acme.com"
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Phone Number</label>
              <input
                data-tour="vcard-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="e.g. +1 555-0192"
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Website or Portfolio</label>
            <input
              data-tour="vcard-website"
              type="url"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              placeholder="https://example.com"
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Bio / Pitch</label>
            <textarea
              data-tour="vcard-bio"
              rows={2}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              placeholder="Short introduction about yourself or your services..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500 resize-none"
            />
          </div>

          <div data-tour="vcard-socials" className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
            <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
              Action Tiles &amp; Messaging (Operability)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">WhatsApp Number</label>
                  {form.phone && form.whatsapp !== form.phone && (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, whatsapp: form.phone })}
                      className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono hover:underline cursor-pointer"
                    >
                      Use Phone
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={form.whatsapp}
                  onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                  placeholder="+234..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Instagram Handle</label>
                <input
                  type="text"
                  value={form.instagram}
                  onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                  placeholder="@yourusername"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Telegram Username</label>
                <input
                  type="text"
                  value={form.telegram}
                  onChange={(e) => setForm({ ...form, telegram: e.target.value })}
                  placeholder="@yourusername"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Office Address / Location</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="e.g. Lagos, Nigeria"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
                  Bio Links ({form.customLinks.length})
                </span>
                <span className="text-[10px] text-[#11140F]/50 dark:text-white/50 block">
                  Custom link buttons on your card profile.
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    customLinks: [
                      ...form.customLinks,
                      { id: Date.now().toString(), title: '', url: '' },
                    ],
                  })
                }
                className="py-1 px-2.5 rounded-lg bg-emerald-600/10 dark:bg-emerald-400/10 text-emerald-700 dark:text-emerald-300 border border-emerald-600/20 text-xs font-semibold hover:bg-emerald-600/20 transition-all flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Link</span>
              </button>
            </div>

            {form.customLinks.length > 0 && (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {form.customLinks.map((link, idx) => (
                  <div
                    key={link.id || idx}
                    className="p-2.5 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.02] flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={link.title}
                      onChange={(e) => {
                        const next = [...form.customLinks];
                        next[idx] = { ...next[idx], title: e.target.value };
                        setForm({ ...form, customLinks: next });
                      }}
                      placeholder="Title (e.g. Portfolio)"
                      className="w-1/2 px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                    />
                    <input
                      type="url"
                      value={link.url}
                      onChange={(e) => {
                        const next = [...form.customLinks];
                        next[idx] = { ...next[idx], url: e.target.value };
                        setForm({ ...form, customLinks: next });
                      }}
                      placeholder="https://..."
                      className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...form.customLinks];
                        next.splice(idx, 1);
                        setForm({ ...form, customLinks: next });
                      }}
                      className="text-[#11140F]/40 dark:text-white/40 hover:text-red-500 p-1 cursor-pointer"
                      title="Remove Link"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <VCardShowcaseSection
            formState={form}
            onUpdate={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
          />

          <VCardThemeSection
            currentTheme={form.theme}
            onSelect={(themeId) => setForm((prev) => ({ ...prev, theme: themeId }))}
          />

          <SlugAvailabilityField
            type="vcard"
            label="Custom Slug (Optional)"
            value={form.slug}
            onChange={(slug) => setForm({ ...form, slug })}
            placeholder="sarah-jenkins"
          />

          <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
            <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
              Media &amp; Visual Branding (Optional)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ImageUploadField
                label="Profile Photo / Headshot"
                value={form.avatarUrl}
                onChange={(url) => setForm({ ...form, avatarUrl: url })}
                variant="avatar"
              />
              <ImageUploadField
                label="Company / Brand Logo"
                value={form.logoUrl}
                onChange={(url) => setForm({ ...form, logoUrl: url })}
                variant="logo"
              />
            </div>
            <ImageUploadField
              label="Cover Header Banner"
              value={form.bannerUrl}
              onChange={(url) => setForm({ ...form, bannerUrl: url })}
              variant="banner"
            />
          </div>

          <div className="pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#11140F]/10 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-xs font-semibold text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <div data-tour="vcard-publish">
              <PublishDraftBar
                evaluation={evaluatePublishRequirements({
                  userTier,
                  isAdmin,
                  quotas: [
                    {
                      key: 'vcard_slots',
                      neededTotal: activeCount + 1,
                      selector: (e) => e.microsaas.vcard,
                    },
                  ],
                })}
                onSaveDraft={() => onSubmitMode('draft')}
                onPublish={() => onSubmitMode('publish')}
                onBeforeUpgrade={() =>
                  savePendingDraft({ tool: 'vcard', section: 'vcard', payload: form })
                }
                isSavingDraft={actionLoading}
                isPublishing={actionLoading}
                returnTo="/#workspace?section=vcard"
              />
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

interface VCardEditModalProps {
  open: boolean;
  editingItem: MicroItem | null;
  onClose: () => void;
  form: VCardFormFields;
  setForm: React.Dispatch<React.SetStateAction<VCardFormFields>>;
  onSubmit: (e: React.FormEvent) => void;
  actionLoading: boolean;
}

export function VCardEditModal({
  open,
  editingItem,
  onClose,
  form,
  setForm,
  onSubmit,
  actionLoading,
}: VCardEditModalProps) {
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
            <Contact className="w-5 h-5 text-[#2F6B4F]" />
            <h3 className="text-base font-bold text-[#11140F] dark:text-white">Edit Digital vCard</h3>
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
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">First Name *</label>
              <input
                type="text"
                required
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Last Name</label>
              <input
                type="text"
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Job Title</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Company</label>
              <input
                type="text"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Email *</label>
              <input
                data-tour="vcard-email"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Phone Number</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Website or Portfolio</label>
            <input
              type="url"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Bio / Pitch</label>
            <textarea
              rows={2}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500 resize-none"
            />
          </div>

          <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
            <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
              Direct Action Tiles &amp; Messaging
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">WhatsApp Number / Link</label>
                  {form.phone && form.whatsapp !== form.phone && (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, whatsapp: form.phone })}
                      className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono hover:underline cursor-pointer"
                    >
                      Use Phone
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={form.whatsapp}
                  onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                  placeholder="+234 906 498 2841"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Instagram Handle / Link</label>
                <input
                  type="text"
                  value={form.instagram}
                  onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                  placeholder="@yourusername or instagram.com/..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Telegram Username / Link</label>
                <input
                  type="text"
                  value={form.telegram}
                  onChange={(e) => setForm({ ...form, telegram: e.target.value })}
                  placeholder="@yourusername"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Office Address / Location (Directions)</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="e.g. Lagos, Nigeria"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">LinkedIn URL</label>
                <input
                  type="text"
                  value={form.linkedin}
                  onChange={(e) => setForm({ ...form, linkedin: e.target.value })}
                  placeholder="linkedin.com/in/..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Twitter / X Handle</label>
                <input
                  type="text"
                  value={form.twitter}
                  onChange={(e) => setForm({ ...form, twitter: e.target.value })}
                  placeholder="@handle"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">GitHub Username</label>
                <input
                  type="text"
                  value={form.github}
                  onChange={(e) => setForm({ ...form, github: e.target.value })}
                  placeholder="username"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
                  Bio Links ({form.customLinks.length})
                </span>
                <span className="text-[10px] text-[#11140F]/50 dark:text-white/50 block">
                  Interactive link buttons displayed on your vCard profile.
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    customLinks: [
                      ...form.customLinks,
                      { id: Date.now().toString(), title: '', url: '' },
                    ],
                  })
                }
                className="py-1 px-2.5 rounded-lg bg-emerald-600/10 dark:bg-emerald-400/10 text-emerald-700 dark:text-emerald-300 border border-emerald-600/20 text-xs font-semibold hover:bg-emerald-600/20 transition-all flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Link</span>
              </button>
            </div>

            {form.customLinks.length > 0 && (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {form.customLinks.map((link, idx) => (
                  <div
                    key={link.id || idx}
                    className="p-2.5 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.02] flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={link.title}
                      onChange={(e) => {
                        const next = [...form.customLinks];
                        next[idx] = { ...next[idx], title: e.target.value };
                        setForm({ ...form, customLinks: next });
                      }}
                      placeholder="Title (e.g. Portfolio)"
                      className="w-1/2 px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                    />
                    <input
                      type="url"
                      value={link.url}
                      onChange={(e) => {
                        const next = [...form.customLinks];
                        next[idx] = { ...next[idx], url: e.target.value };
                        setForm({ ...form, customLinks: next });
                      }}
                      placeholder="https://..."
                      className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...form.customLinks];
                        next.splice(idx, 1);
                        setForm({ ...form, customLinks: next });
                      }}
                      className="text-[#11140F]/40 dark:text-white/40 hover:text-red-500 p-1 cursor-pointer"
                      title="Remove Link"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <VCardShowcaseSection
            formState={form}
            onUpdate={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
          />

          <VCardThemeSection
            currentTheme={form.theme}
            onSelect={(themeId) => setForm((prev) => ({ ...prev, theme: themeId }))}
          />

          <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
            <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
              Media &amp; Visual Branding
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ImageUploadField
                label="Profile Photo / Headshot"
                value={form.avatarUrl}
                onChange={(url) => setForm({ ...form, avatarUrl: url })}
                variant="avatar"
              />
              <ImageUploadField
                label="Company / Brand Logo"
                value={form.logoUrl}
                onChange={(url) => setForm({ ...form, logoUrl: url })}
                variant="logo"
              />
            </div>
            <ImageUploadField
              label="Cover Header Banner"
              value={form.bannerUrl}
              onChange={(url) => setForm({ ...form, bannerUrl: url })}
              variant="banner"
            />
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
              {actionLoading ? 'Saving...' : 'Update vCard'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
