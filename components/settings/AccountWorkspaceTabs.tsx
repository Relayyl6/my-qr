'use client';

import React, { useState } from 'react';
import { Lock, RotateCcw } from 'lucide-react';
import { ENTITLEMENTS, type ActorTier } from '@/lib/entitlements';
import type { WorkspaceRole } from '@/lib/rbac/can';
import { COMMON_TIMEZONES, SUPPORTED_LANGUAGES } from '@/lib/settings/validation';
import { PublicityConsentCard } from '@/components/consent/PublicityConsentCard';
import { LANGUAGE_LABELS, type ImportJobRow, type ProfileData, type WorkspaceData } from './types';

export function ProfileTab({
  profile,
  setProfile,
  saving,
  handleSaveProfile,
}: {
  profile: ProfileData;
  setProfile: React.Dispatch<React.SetStateAction<ProfileData | null>>;
  saving: boolean;
  handleSaveProfile: (e?: React.FormEvent, toastMsg?: string) => Promise<void>;
}) {
  return (
    <form onSubmit={handleSaveProfile} className="rounded-xl bg-surface-1 border border-border p-4 space-y-3.5">
      <div>
        <h2 className="text-sm font-bold">Profile &amp; Preferences</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Personal account defaults. Appearance (System / Light / Dark) lives in the Account Menu.
        </p>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="space-y-1 text-xs">
          <span className="font-medium">Display name</span>
          <input
            value={profile.name || ''}
            onChange={(e) => setProfile({ ...profile, name: e.target.value })}
            className="w-full h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="font-medium">Email</span>
          <input
            value={profile.email}
            disabled
            className="w-full h-9 rounded-lg bg-surface-3 border border-border px-2.5 text-xs text-muted-foreground"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="font-medium">Timezone</span>
          <select
            value={profile.preferences.timezone}
            onChange={(e) =>
              setProfile({
                ...profile,
                preferences: { ...profile.preferences, timezone: e.target.value },
              })
            }
            className="w-full h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs"
          >
            {!(COMMON_TIMEZONES as readonly string[]).includes(profile.preferences.timezone) && (
              <option value={profile.preferences.timezone}>{profile.preferences.timezone}</option>
            )}
            {COMMON_TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs">
          <span className="font-medium">Language</span>
          <select
            value={profile.preferences.language}
            onChange={(e) =>
              setProfile({
                ...profile,
                preferences: { ...profile.preferences, language: e.target.value },
              })
            }
            className="w-full h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {LANGUAGE_LABELS[lang] || lang.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="pt-2.5 flex justify-end border-t border-border">
        <button
          type="submit"
          disabled={saving}
          className="h-8 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold disabled:opacity-60 cursor-pointer"
        >
          {saving ? 'Saving…' : 'Save profile'}
        </button>
      </div>
    </form>
  );
}

export function NotificationsTab({
  profile,
  setProfile,
  saving,
  handleSaveProfile,
}: {
  profile: ProfileData;
  setProfile: React.Dispatch<React.SetStateAction<ProfileData | null>>;
  saving: boolean;
  handleSaveProfile: (e?: React.FormEvent, toastMsg?: string) => Promise<void>;
}) {
  return (
    <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-3.5">
      <div>
        <h2 className="text-sm font-bold">Notifications</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Control optional digests. Transactional billing, security, trial expiry, and downgrade grace notices are always enabled.
        </p>
      </div>
      <div className="space-y-2">
        <label className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 border border-border px-3.5 py-2.5 cursor-pointer">
          <div>
            <p className="text-xs font-semibold">Weekly workspace summary</p>
            <p className="text-[11px] text-muted-foreground">Top links, scan velocity, and page traffic digest.</p>
          </div>
          <input
            type="checkbox"
            checked={profile.preferences.notifyDigest}
            onChange={(e) =>
              setProfile({
                ...profile,
                preferences: { ...profile.preferences, notifyDigest: e.target.checked },
              })
            }
            className="w-4 h-4 accent-brand rounded shrink-0"
          />
        </label>
        <label className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 border border-border px-3.5 py-2.5 cursor-pointer">
          <div>
            <p className="text-xs font-semibold">Daily agent digest email</p>
            <p className="text-[11px] text-muted-foreground">Morning summary of pending agent proposals waiting for your review.</p>
          </div>
          <input
            type="checkbox"
            checked={profile.preferences.agentDigestEmail}
            onChange={(e) =>
              setProfile({
                ...profile,
                preferences: { ...profile.preferences, agentDigestEmail: e.target.checked },
              })
            }
            className="w-4 h-4 accent-brand rounded shrink-0"
          />
        </label>
        <div className="rounded-lg bg-surface-2/60 border border-border px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold">Billing, security, trial &amp; downgrade grace alerts</p>
            <p className="text-[11px] text-muted-foreground">Receipts, sign-in alerts, 30-day free trial reminders, and 30-day grace countdowns.</p>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-brand/15 text-brand font-mono text-[10px] font-bold uppercase shrink-0">
            Always on
          </span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSaveProfile(undefined, 'Notification preferences saved.')}
          className="h-8 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold disabled:opacity-50 cursor-pointer"
        >
          {saving ? 'Saving…' : 'Save preferences'}
        </button>
        <span className="text-[11px] font-mono text-muted-foreground">
          Synced to database · Weekly: {profile.preferences.notifyDigest ? 'On' : 'Off'} · Agent digest:{' '}
          {profile.preferences.agentDigestEmail ? 'On' : 'Off'}
        </span>
      </div>
    </section>
  );
}

export function WorkspaceTab({
  workspace,
  setWorkspace,
  role,
  tierKey,
  canManageWorkspace,
  saving,
  setSaving,
  setError,
  showToast,
  handleSaveWorkspace,
}: {
  workspace: WorkspaceData;
  setWorkspace: React.Dispatch<React.SetStateAction<WorkspaceData | null>>;
  role: WorkspaceRole;
  tierKey: ActorTier;
  canManageWorkspace: boolean;
  saving: boolean;
  setSaving: (v: boolean) => void;
  setError: (msg: string | null) => void;
  showToast: (msg: string) => void;
  handleSaveWorkspace: (e: React.FormEvent) => Promise<void>;
}) {
  const [deleteWorkspaceConfirm, setDeleteWorkspaceConfirm] = useState('');

  return (
    <div className="space-y-4">
      <form onSubmit={handleSaveWorkspace} className="rounded-xl bg-surface-1 border border-border p-4 space-y-3.5">
        <div>
          <h2 className="text-sm font-bold">Workspace Details</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Slug: <code className="font-mono text-[11px]">{workspace.slug}</code> · Role:{' '}
            <span className="uppercase font-mono text-[11px]">{role}</span>
          </p>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="space-y-1 text-xs">
            <span className="font-medium">Workspace name</span>
            <input
              value={workspace.name}
              disabled={!canManageWorkspace}
              onChange={(e) => setWorkspace({ ...workspace, name: e.target.value })}
              className="w-full h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs disabled:opacity-60"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-medium">Default timezone</span>
            <select
              value={workspace.timezone}
              disabled={!canManageWorkspace}
              onChange={(e) => setWorkspace({ ...workspace, timezone: e.target.value })}
              className="w-full h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs disabled:opacity-60"
            >
              {!(COMMON_TIMEZONES as readonly string[]).includes(workspace.timezone) && (
                <option value={workspace.timezone}>{workspace.timezone}</option>
              )}
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="block space-y-1 text-xs">
          <span className="font-medium flex items-center justify-between gap-2">
            <span>Workspace AI agent instructions</span>
            {!ENTITLEMENTS[tierKey].agents_workspace_instructions && (
              <span className="inline-flex items-center gap-0.5 rounded bg-surface-3 px-1.5 py-0.5 text-[9.5px] font-mono text-muted-foreground">
                <Lock className="w-2.5 h-2.5" /> Ultra
              </span>
            )}
          </span>
          <textarea
            rows={2}
            disabled={!canManageWorkspace || !ENTITLEMENTS[tierKey].agents_workspace_instructions}
            value={workspace.agentInstructions || ''}
            onChange={(e) => setWorkspace({ ...workspace, agentInstructions: e.target.value })}
            placeholder="e.g. Always keep Nigerian Naira pricing, avoid altering printed campaign slugs…"
            className="w-full rounded-lg bg-surface-2 border border-border px-2.5 py-2 text-xs disabled:opacity-50"
          />
        </label>
        <button
          type="submit"
          disabled={saving || !canManageWorkspace}
          className="h-8 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold disabled:opacity-60 cursor-pointer"
        >
          {saving ? 'Saving…' : 'Save workspace'}
        </button>
      </form>
      <PublicityConsentCard source="settings" />

      <section className="rounded-xl bg-surface-1 border border-destructive/30 p-4 space-y-2.5">
        <div>
          <h3 className="text-sm font-bold text-destructive">Delete Workspace</h3>
          {workspace.deletionRequestedAt && (
            <p className="text-xs font-medium text-destructive mt-1">
              Deletion requested on {new Date(workspace.deletionRequestedAt).toLocaleString()}. API keys, OAuth tokens, invites, and webhooks are disabled.
            </p>
          )}
          <p className="text-xs text-muted-foreground mt-0.5">
            Requires workspace owner role. Type <code className="font-mono text-foreground">{workspace.slug}</code> to log a deletion request.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={deleteWorkspaceConfirm}
            onChange={(e) => setDeleteWorkspaceConfirm(e.target.value)}
            placeholder={`Type "${workspace.slug}"`}
            className="flex-1 h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs font-mono"
          />
          <button
            type="button"
            disabled={saving || role !== 'owner' || deleteWorkspaceConfirm.trim() !== workspace.slug}
            onClick={async () => {
              setSaving(true);
              setError(null);
              try {
                const res = await fetch('/api/settings/workspace', {
                  method: 'DELETE',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ confirmSlug: deleteWorkspaceConfirm.trim() }),
                });
                const d = await res.json().catch(() => ({}));
                if (!res.ok) {
                  setError(d.detail || d.error || 'Could not submit deletion request.');
                  return;
                }
                showToast(`Deletion request logged for "${workspace.slug}". Check Activity Log for confirmation.`);
                setWorkspace((prev) => (prev ? { ...prev, deletionRequestedAt: new Date().toISOString() } : prev));
                setDeleteWorkspaceConfirm('');
              } catch {
                setError('Network error while submitting deletion request.');
              } finally {
                setSaving(false);
              }
            }}
            className="h-9 px-3.5 rounded-lg bg-destructive text-white text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0"
          >
            Request deletion
          </button>
        </div>
      </section>
    </div>
  );
}

export function ImportsTab({
  importJobs,
  setImportJobs,
  canDeleteLinks,
  setError,
  showToast,
}: {
  importJobs: ImportJobRow[];
  setImportJobs: React.Dispatch<React.SetStateAction<ImportJobRow[]>>;
  canDeleteLinks: boolean;
  setError: (msg: string | null) => void;
  showToast: (msg: string) => void;
}) {
  return (
    <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-3">
      <div>
        <h2 className="text-sm font-bold">Import History</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Every CSV bulk import job is recorded here with 24-hour 1-click revert.
        </p>
      </div>
      <div className="divide-y divide-border">
        {importJobs.length === 0 ? (
          <p className="text-xs text-muted-foreground py-3">No bulk imports run yet.</p>
        ) : (
          importJobs.map((job) => (
            <div key={job.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <div>
                <p className="font-semibold capitalize">
                  {job.kind.replace(/_/g, ' ')}{' '}
                  <span className="font-mono text-[11px] text-muted-foreground">({job.mode})</span>
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {job.createdCount} created · {job.failedCount} failed of {job.totalRows} ·{' '}
                  <span className="uppercase font-mono">{job.status}</span> ·{' '}
                  {new Date(job.createdAt).toLocaleString()}
                </p>
              </div>
              {job.status === 'completed' && canDeleteLinks && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await fetch(`/api/import/jobs/${encodeURIComponent(job.id)}/revert`, {
                        method: 'POST',
                      });
                      const d = await res.json().catch(() => ({}));
                      if (res.ok) {
                        setImportJobs((prev) =>
                          prev.map((j) => (j.id === job.id ? { ...j, status: 'reverted' } : j))
                        );
                        showToast('Import reverted cleanly.');
                      } else {
                        setError(d.detail || d.error || 'Could not revert this import.');
                      }
                    } catch {
                      setError('Network error while reverting import.');
                    }
                  }}
                  className="h-7 px-2.5 rounded-lg bg-destructive/10 text-destructive border border-destructive/25 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Revert</span>
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
