'use client';

import React from 'react';
import { AlertCircle, Shield, Wifi } from 'lucide-react';
import SlugAvailabilityField from '@/components/SlugAvailabilityField';
import ImageUploadField from '@/components/ImageUploadField';
import { PublishDraftBar } from '@/components/PublishDraftBar';
import { evaluatePublishRequirements, type PlanTier } from '@/lib/plans';
import { savePendingDraft } from '@/lib/drafts';
import type {
  MicroItem,
  WifiCreateFormState,
  WifiEditFormState,
} from './types';

interface WifiCreateModalProps {
  open: boolean;
  onClose: () => void;
  formRef: React.RefObject<HTMLFormElement>;
  form: WifiCreateFormState;
  setForm: React.Dispatch<React.SetStateAction<WifiCreateFormState>>;
  onSubmit: (e: React.FormEvent) => void;
  onSubmitMode: (mode: 'draft' | 'publish') => void;
  errorMsg: string | null;
  actionLoading: boolean;
  userTier: PlanTier;
  isAdmin: boolean;
  activeCount: number;
}

export function WifiCreateModal({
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
}: WifiCreateModalProps) {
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
            <Wifi className="w-5 h-5 text-[#2F6B4F]" />
            <h3 className="text-base font-bold text-[#11140F] dark:text-white">Create Dynamic Wi-Fi QR Card</h3>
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
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Wi-Fi Network SSID *</label>
            <input
              data-tour="wifi-ssid"
              type="text"
              required
              value={form.ssid}
              onChange={(e) => setForm({ ...form, ssid: e.target.value })}
              placeholder="e.g. Acme_Guest_WiFi"
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Network Password</label>
              <input
                data-tour="wifi-password"
                type="text"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Leave empty for open"
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Security Encryption</label>
              <select
                data-tour="wifi-auth"
                value={form.authType}
                onChange={(e) => setForm({ ...form, authType: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              >
                <option value="WPA">WPA / WPA2 / WPA3</option>
                <option value="WEP">WEP</option>
                <option value="nopass">None (Open)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Location / Area (Optional)</label>
            <input
              data-tour="wifi-location"
              type="text"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="e.g. Ground Floor Lounge & Cafe"
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
            />
          </div>

          <div data-tour="wifi-slug">
            <SlugAvailabilityField
              type="wifi"
              label="Custom Slug (Optional)"
              value={form.slug}
              onChange={(slug) => setForm({ ...form, slug })}
              placeholder="guest-lounge"
            />
          </div>

          <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
            <label className="flex items-start justify-between gap-3 cursor-pointer rounded-xl border border-[#2F6B4F]/25 dark:border-emerald-500/30 bg-[#2F6B4F]/6 dark:bg-emerald-950/25 p-3">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-[#11140F] dark:text-white flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-emerald-400" />
                  Sovereign / Revocable Mode
                </span>
                <p className="text-[11px] text-[#11140F]/65 dark:text-white/60 leading-snug">
                  Never embeds your password inside the initial HTML or printed QR. Every scan checks live status, access code, expiry &amp; scan cap before revealing credentials or iOS profile.
                </p>
              </div>
              <input
                type="checkbox"
                checked={form.sovereignMode}
                onChange={(e) => setForm({ ...form, sovereignMode: e.target.checked })}
                className="mt-1 h-4 w-4 accent-[#2F6B4F] shrink-0"
              />
            </label>

            {form.sovereignMode && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Guest Access Code</label>
                  <input
                    type="text"
                    value={form.accessCode}
                    onChange={(e) => setForm({ ...form, accessCode: e.target.value })}
                    placeholder="Optional PIN"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Expires At</label>
                  <input
                    type="datetime-local"
                    value={form.expiresAt}
                    onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Max Scans</label>
                  <input
                    type="number"
                    min={1}
                    value={form.maxConnections}
                    onChange={(e) => setForm({ ...form, maxConnections: e.target.value })}
                    placeholder="Unlimited"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                  />
                </div>
              </div>
            )}
          </div>

          <div data-tour="wifi-branding" className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
            <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
              Venue Visual Branding (Optional)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ImageUploadField
                label="Venue Logo / Badge"
                value={form.logoUrl}
                onChange={(url) => setForm({ ...form, logoUrl: url })}
                variant="logo"
              />
              <ImageUploadField
                label="Welcome Cover Banner"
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
            <div data-tour="wifi-publish">
              <PublishDraftBar
                evaluation={evaluatePublishRequirements({
                  userTier,
                  isAdmin,
                  quotas: [
                    {
                      key: 'wifi_slots',
                      neededTotal: activeCount + 1,
                      selector: (e) => e.microsaas.wifi,
                    },
                  ],
                })}
                onSaveDraft={() => onSubmitMode('draft')}
                onPublish={() => onSubmitMode('publish')}
                onBeforeUpgrade={() =>
                  savePendingDraft({ tool: 'wifi', section: 'wifi', payload: form })
                }
                isSavingDraft={actionLoading}
                isPublishing={actionLoading}
                returnTo="/#workspace?section=wifi"
              />
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

interface WifiEditModalProps {
  open: boolean;
  editingItem: MicroItem | null;
  onClose: () => void;
  form: WifiEditFormState;
  setForm: React.Dispatch<React.SetStateAction<WifiEditFormState>>;
  onSubmit: (e: React.FormEvent) => void;
  actionLoading: boolean;
}

export function WifiEditModal({
  open,
  editingItem,
  onClose,
  form,
  setForm,
  onSubmit,
  actionLoading,
}: WifiEditModalProps) {
  if (!open || !editingItem) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#11140F]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#0E1017] rounded-3xl border border-[#11140F]/10 dark:border-white/10 shadow-2xl max-w-md w-full p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto text-[#11140F] dark:text-white"
      >
        <div className="flex items-center justify-between border-b border-[#11140F]/10 dark:border-white/10 pb-4">
          <div className="flex items-center gap-2">
            <Wifi className="w-5 h-5 text-[#2F6B4F]" />
            <h3 className="text-base font-bold text-[#11140F] dark:text-white">Edit Wi-Fi Access Card</h3>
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
            <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Wi-Fi Network SSID *</label>
            <input
              type="text"
              required
              value={form.ssid}
              onChange={(e) => setForm({ ...form, ssid: e.target.value })}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Network Password</label>
              <input
                type="text"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Leave empty for open"
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Security Encryption</label>
              <select
                value={form.authType}
                onChange={(e) => setForm({ ...form, authType: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
              >
                <option value="WPA">WPA / WPA2 / WPA3</option>
                <option value="WEP">WEP</option>
                <option value="nopass">None (Open)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Location / Area (Optional)</label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="e.g. Ground Floor Lounge & Cafe"
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Welcome Message</label>
            <input
              type="text"
              value={form.welcomeMessage}
              onChange={(e) => setForm({ ...form, welcomeMessage: e.target.value })}
              placeholder="Welcome message displayed on mobile"
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
            />
          </div>

          <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label className="flex-1 flex items-center justify-between gap-3 cursor-pointer rounded-xl border border-[#2F6B4F]/25 dark:border-emerald-500/30 bg-[#2F6B4F]/6 dark:bg-emerald-950/25 p-3">
                <span className="text-xs font-bold text-[#11140F] dark:text-white flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-emerald-400" />
                  Sovereign / Revocable Mode
                </span>
                <input
                  type="checkbox"
                  checked={form.sovereignMode}
                  onChange={(e) => setForm({ ...form, sovereignMode: e.target.checked })}
                  className="h-4 w-4 accent-[#2F6B4F] shrink-0"
                />
              </label>
              <button
                type="button"
                onClick={() => setForm({ ...form, revoked: !form.revoked })}
                className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer shrink-0 ${
                  form.revoked
                    ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-500'
                    : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30 hover:bg-rose-500/20'
                }`}
              >
                {form.revoked ? 'Restore Access' : 'Revoke Access Now'}
              </button>
            </div>

            {form.sovereignMode && (
              <div className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Guest Access Code</label>
                    <input
                      type="text"
                      value={form.accessCode}
                      onChange={(e) => setForm({ ...form, accessCode: e.target.value })}
                      placeholder="Optional PIN"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Expires At</label>
                    <input
                      type="datetime-local"
                      value={form.expiresAt}
                      onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Max Scans</label>
                    <input
                      type="number"
                      min={1}
                      value={form.maxConnections}
                      onChange={(e) => setForm({ ...form, maxConnections: e.target.value })}
                      placeholder="Unlimited"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                    />
                  </div>
                </div>
                <p className="text-[10.5px] text-[#11140F]/55 dark:text-white/55">
                  Revoking or deleting blocks every new scan and profile download immediately. To kick devices that already cached a shared WPA2 password, rotate the password on your router too.
                </p>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
            <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
              Venue Visual Branding
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ImageUploadField
                label="Venue Logo / Badge"
                value={form.logoUrl}
                onChange={(url) => setForm({ ...form, logoUrl: url })}
                variant="logo"
              />
              <ImageUploadField
                label="Welcome Cover Banner"
                value={form.bannerUrl}
                onChange={(url) => setForm({ ...form, bannerUrl: url })}
                variant="banner"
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
              {actionLoading ? 'Saving...' : 'Update Wi-Fi QR'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
