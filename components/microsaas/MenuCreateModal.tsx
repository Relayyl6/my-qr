'use client';

import React from 'react';
import {
  AlertCircle,
  Gem,
  ShoppingBag,
  Sparkles,
  Trash2,
  Utensils,
} from 'lucide-react';
import SlugAvailabilityField from '@/components/SlugAvailabilityField';
import ImageUploadField from '@/components/ImageUploadField';
import { PublishDraftBar } from '@/components/PublishDraftBar';
import { CATALOG_MODE_PRESETS, CATALOG_THEMES } from '@/lib/catalog/presets';
import { evaluatePublishRequirements, type PlanTier } from '@/lib/plans';
import { savePendingDraft } from '@/lib/drafts';
import type { MenuCreateFormState, StarterDraftState } from './types';

interface MenuCreateModalProps {
  open: boolean;
  onClose: () => void;
  formRef: React.RefObject<HTMLFormElement>;
  form: MenuCreateFormState;
  setForm: React.Dispatch<React.SetStateAction<MenuCreateFormState>>;
  starterDraft: StarterDraftState;
  setStarterDraft: React.Dispatch<React.SetStateAction<StarterDraftState>>;
  onSubmit: (e: React.FormEvent) => void;
  onSubmitMode: (mode: 'draft' | 'publish') => void;
  errorMsg: string | null;
  actionLoading: boolean;
  userTier: PlanTier;
  isAdmin: boolean;
  activeCount: number;
}

export default function MenuCreateModal({
  open,
  onClose,
  formRef,
  form,
  setForm,
  starterDraft,
  setStarterDraft,
  onSubmit,
  onSubmitMode,
  errorMsg,
  actionLoading,
  userTier,
  isAdmin,
  activeCount,
}: MenuCreateModalProps) {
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
            <Sparkles className="w-5 h-5 text-[#2F6B4F]" />
            <h3 className="text-base font-bold text-[#11140F] dark:text-white">Create Business Profile</h3>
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

          <div data-tour="menu-preset" className="space-y-1.5">
            <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Profile Type / Industry Preset</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'restaurant', label: 'Restaurant', icon: Utensils },
                  { id: 'jewelry', label: 'Jewelry', icon: Gem },
                  { id: 'retail', label: 'Product Shop', icon: ShoppingBag },
                  { id: 'custom', label: 'Custom', icon: Sparkles },
                ] as const
              ).map((presetOpt) => {
                const Icon = presetOpt.icon;
                const active = form.catalogMode === presetOpt.id;
                return (
                  <button
                    key={presetOpt.id}
                    data-tour={`menu-preset-${presetOpt.id}`}
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        catalogMode: presetOpt.id,
                        subtitle: CATALOG_MODE_PRESETS[presetOpt.id].defaultSubtitle,
                      })
                    }
                    className={`p-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      active
                        ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] border-transparent shadow-xs'
                        : 'border-[#11140F]/15 dark:border-white/15 text-[#11140F]/75 dark:text-white/75 hover:bg-gray-50 dark:hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{presetOpt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Business / Brand Name *</label>
              <input
                data-tour="menu-title"
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder={
                  form.catalogMode === 'jewelry'
                    ? 'e.g. Aurelia Fine Jewelry'
                    : form.catalogMode === 'retail'
                    ? 'e.g. Atelier Studio Shop'
                    : 'e.g. Bistro Lumina - Evening Dinner'
                }
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Header Subtitle</label>
              <input
                data-tour="menu-subtitle"
                type="text"
                value={form.subtitle}
                onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                placeholder={CATALOG_MODE_PRESETS[form.catalogMode].defaultSubtitle}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Currency Symbol</label>
              <select
                data-tour="menu-currency"
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              >
                <option value="$">$ (USD)</option>
                <option value="€">€ (EUR)</option>
                <option value="£">£ (GBP)</option>
                <option value="¥">¥ (JPY)</option>
                <option value="₦">₦ (NGN)</option>
                <option value="C$">C$ (CAD)</option>
                <option value="A$">A$ (AUD)</option>
              </select>
            </div>
            <div data-tour="menu-slug">
              <SlugAvailabilityField
                type="menu"
                label="Custom Slug"
                value={form.slug}
                onChange={(slug) => setForm({ ...form, slug })}
                placeholder="bistro-lumina"
              />
            </div>
          </div>

          <div data-tour="menu-display" className="space-y-1">
            <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Default Display Style</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setForm({ ...form, displayMode: 'cards' })}
                className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                  form.displayMode === 'cards'
                    ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] border-transparent'
                    : 'border-[#11140F]/15 dark:border-white/15 text-[#11140F]/70 dark:text-white/70'
                }`}
              >
                🖼️ Visual Cards + Pop-Up
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, displayMode: 'list' })}
                className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                  form.displayMode === 'list'
                    ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] border-transparent'
                    : 'border-[#11140F]/15 dark:border-white/15 text-[#11140F]/70 dark:text-white/70'
                }`}
              >
                📋 Compact List View
              </button>
            </div>
          </div>

          <div className="text-[11px] text-[#11140F]/75 dark:text-white/75 bg-[#F7F8F5] dark:bg-white/[0.03] p-3 rounded-xl border border-[#11140F]/10 dark:border-white/10 space-y-1">
            <div className="font-semibold text-[#11140F] dark:text-white">
              Preset: {CATALOG_MODE_PRESETS[form.catalogMode].label} · Theme: {CATALOG_THEMES[CATALOG_MODE_PRESETS[form.catalogMode].defaultTheme].label}
            </div>
            <p>
              Includes {CATALOG_MODE_PRESETS[form.catalogMode].defaultTags.slice(0, 4).join(', ')} filters and tailored {CATALOG_MODE_PRESETS[form.catalogMode].itemNoun.toLowerCase()} starter layout. Default view: <strong>{form.displayMode === 'list' ? 'Compact List View' : 'Visual Cards + Pop-Up'}</strong>.
            </p>
          </div>

          <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider">
                Starter {CATALOG_MODE_PRESETS[form.catalogMode].itemNoun}s (Optional)
              </span>
              <span className="text-[10px] font-mono text-[#11140F]/45 dark:text-white/45">
                Leave empty for sample {CATALOG_MODE_PRESETS[form.catalogMode].itemNoun.toLowerCase()}s
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_84px_auto] gap-2">
              <input
                type="text"
                value={starterDraft.category}
                onChange={(e) => setStarterDraft({ ...starterDraft, category: e.target.value })}
                placeholder={
                  form.catalogMode === 'jewelry'
                    ? 'Collection (e.g. Rings)'
                    : form.catalogMode === 'retail'
                    ? 'Collection (e.g. New Drop)'
                    : form.catalogMode === 'custom'
                    ? 'Section (e.g. Services)'
                    : 'Category (e.g. Mains)'
                }
                className="px-2.5 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
              />
              <input
                type="text"
                value={starterDraft.title}
                onChange={(e) => setStarterDraft({ ...starterDraft, title: e.target.value })}
                placeholder={
                  form.catalogMode === 'jewelry'
                    ? 'e.g. 18K Gold Signet Ring'
                    : form.catalogMode === 'retail'
                    ? 'e.g. Linen Tote Bag'
                    : form.catalogMode === 'custom'
                    ? 'e.g. Brand Strategy Call'
                    : 'e.g. Truffle Pasta'
                }
                className="px-2.5 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
              />
              <input
                type="text"
                value={starterDraft.price}
                onChange={(e) => setStarterDraft({ ...starterDraft, price: e.target.value })}
                placeholder="Price"
                className="px-2.5 py-2 text-xs font-mono rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!starterDraft.title.trim()) return;
                  setForm((prev) => ({
                    ...prev,
                    starterItems: [
                      ...prev.starterItems,
                      {
                        id: `item_${Date.now()}_${prev.starterItems.length}`,
                        category: starterDraft.category.trim(),
                        title: starterDraft.title.trim(),
                        price: starterDraft.price.trim(),
                      },
                    ],
                  }));
                  setStarterDraft({ ...starterDraft, title: '', price: '' });
                }}
                className="px-3 py-2 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                + Add
              </button>
            </div>

            {form.starterItems.length > 0 && (
              <div className="space-y-1 max-h-28 overflow-y-auto">
                {form.starterItems.map((si) => (
                  <div
                    key={si.id}
                    className="flex items-center justify-between gap-2 text-[11.5px] px-2.5 py-1.5 rounded-lg bg-[#F7F8F5] dark:bg-white/[0.04] border border-[#11140F]/10 dark:border-white/10"
                  >
                    <div className="truncate">
                      <span className="font-mono text-[10px] opacity-55 mr-1.5">
                        {si.category || CATALOG_MODE_PRESETS[form.catalogMode].categoryNoun}
                      </span>
                      <span className="font-semibold text-[#11140F] dark:text-white">{si.title}</span>
                      {si.price && (
                        <span className="ml-1.5 font-mono text-emerald-700 dark:text-emerald-400">
                          {form.currency}{si.price}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          starterItems: prev.starterItems.filter((x) => x.id !== si.id),
                        }))
                      }
                      className="text-red-500 hover:opacity-80 cursor-pointer shrink-0"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">
                WhatsApp Order / Inquiry Number (Optional)
              </label>
              <input
                type="tel"
                value={form.whatsappNumber}
                onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                placeholder="e.g. +2348012345678"
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white font-mono"
              />
            </div>
          </div>

          <div data-tour="menu-branding" className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
            <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
              Profile Visual Branding (Optional)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ImageUploadField
                label="Brand Logo / Badge"
                value={form.logoUrl}
                onChange={(url) => setForm({ ...form, logoUrl: url })}
                variant="logo"
              />
              <ImageUploadField
                label="Hero Cover Banner"
                value={form.bannerUrl}
                onChange={(url) => setForm({ ...form, bannerUrl: url })}
                variant="banner"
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
            <div data-tour="menu-publish">
              <PublishDraftBar
                evaluation={evaluatePublishRequirements({
                  userTier,
                  isAdmin,
                  quotas: [
                    {
                      key: 'business_profile_menu',
                      neededTotal: activeCount + 1,
                      selector: (e) => e.microsaas.menu,
                    },
                  ],
                })}
                onSaveDraft={() => onSubmitMode('draft')}
                onPublish={() => onSubmitMode('publish')}
                onBeforeUpgrade={() =>
                  savePendingDraft({ tool: 'menu', section: 'menu', payload: form })
                }
                isSavingDraft={actionLoading}
                isPublishing={actionLoading}
                returnTo="/#workspace?section=menu"
              />
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
