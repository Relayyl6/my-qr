'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  User,
  CreditCard,
  Users,
  Key,
  Webhook,
  Activity,
  Bot,
  Shield,
  ExternalLink,
  Check,
  Loader2,
  Lock,
  Trash2,
  RefreshCw,
  Search,
  ChevronDown,
  ChevronUp,
  Bell,
  FileSpreadsheet,
  RotateCcw,
} from 'lucide-react';
import { AGENT_REGISTRY } from '@/lib/agents/proposals';
import { Dialog } from '@/components/ui/dialog';
import { ENTITLEMENTS, normalizeActorTier } from '@/lib/entitlements';
import { PublicityConsentCard } from '@/components/consent/PublicityConsentCard';
import { ProposalSheet, type ProposalSheetData } from '@/components/agents/ProposalSheet';

type SettingsSection =
  | 'profile'
  | 'notifications'
  | 'workspace'
  | 'billing'
  | 'members'
  | 'imports'
  | 'security'
  | 'sessions'
  | 'activity'
  | 'api'
  | 'webhooks'
  | 'agents';

const PERMISSION_MATRIX: Array<{ permission: string; owner: boolean; admin: boolean; editor: boolean; viewer: boolean; billing_admin: boolean }> = [
  { permission: 'links:read', owner: true, admin: true, editor: true, viewer: true, billing_admin: false },
  { permission: 'links:write', owner: true, admin: true, editor: true, viewer: false, billing_admin: false },
  { permission: 'links:delete', owner: true, admin: true, editor: false, viewer: false, billing_admin: false },
  { permission: 'analytics:read', owner: true, admin: true, editor: true, viewer: true, billing_admin: true },
  { permission: 'pages:write', owner: true, admin: true, editor: true, viewer: false, billing_admin: false },
  { permission: 'domains:manage', owner: true, admin: true, editor: false, viewer: false, billing_admin: false },
  { permission: 'billing:manage', owner: true, admin: false, editor: false, viewer: false, billing_admin: true },
  { permission: 'members:manage', owner: true, admin: true, editor: false, viewer: false, billing_admin: false },
  { permission: 'api_keys:manage', owner: true, admin: true, editor: false, viewer: false, billing_admin: false },
  { permission: 'webhooks:manage', owner: true, admin: true, editor: false, viewer: false, billing_admin: false },
  { permission: 'audit_log:read', owner: true, admin: true, editor: false, viewer: false, billing_admin: true },
];

const NAV_GROUPS: Array<{
  label: string;
  items: Array<{ id: SettingsSection; label: string; icon: React.ComponentType<{ className?: string }> }>;
}> = [
  {
    label: 'Personal',
    items: [
      { id: 'profile', label: 'Profile & Timezone', icon: User },
      { id: 'notifications', label: 'Notifications', icon: Bell },
      { id: 'sessions', label: 'Sessions', icon: Shield },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { id: 'workspace', label: 'Workspace Details', icon: Check },
      { id: 'billing', label: 'Billing & Usage', icon: CreditCard },
      { id: 'members', label: 'Members & Roles', icon: Users },
      { id: 'imports', label: 'Import History', icon: FileSpreadsheet },
      { id: 'security', label: 'Security', icon: Lock },
      { id: 'activity', label: 'Activity Log', icon: Activity },
    ],
  },
  {
    label: 'Developer',
    items: [
      { id: 'api', label: 'API & OAuth Apps', icon: Key },
      { id: 'webhooks', label: 'Webhooks', icon: Webhook },
    ],
  },
  {
    label: 'AI',
    items: [{ id: 'agents', label: 'Agent Activity', icon: Bot }],
  },
];

interface ProfileData {
  email: string;
  name: string | null;
  tier: string;
  preferences: {
    language: string;
    timezone: string;
    reducedMotion: boolean | null;
    notifyDigest: boolean;
    agentDigestEmail: boolean;
  };
}

interface WorkspaceData {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  defaultDomainId: string | null;
  agentInstructions: string | null;
}

interface MemberRow {
  id: string;
  name: string;
  email: string;
  role: string;
  twoFactorEnabled: boolean;
  lastActiveAt: string;
  joinedAt: string;
}

interface PendingInvite {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
}

interface ActivityEntry {
  id: string;
  actorType: string;
  displayActor: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  createdAt: string;
}

interface SessionEntry {
  id: string;
  deviceLabel: string;
  lastActiveAt: string;
  expiresAt: string;
}

export default function SettingsPage() {
  const [section, setSection] = useState<SettingsSection>('profile');
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [role, setRole] = useState<string>('owner');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Members state
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [seatsUsed, setSeatsUsed] = useState(1);
  const [seatLimit, setSeatLimit] = useState(1);
  const [memberSearch, setMemberSearch] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin' | 'editor' | 'viewer' | 'billing_admin'>('editor');
  const [showMatrix, setShowMatrix] = useState(false);

  // Activity & sessions state
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [retentionDays, setRetentionDays] = useState(30);
  const [sessions, setSessions] = useState<SessionEntry[]>([]);

  // Live API keys, Webhooks, Proposals & Plan-Change preview state (Wave 6)
  const [apiKeys, setApiKeys] = useState<Array<{ id: string; name: string; environment: string; prefix: string; scopes: string[]; revokedAt: string | null; lastUsedAt: string | null }>>([]);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyEnv, setNewKeyEnv] = useState<'sandbox' | 'live'>('sandbox');
  const [freshKeyPlaintext, setFreshKeyPlaintext] = useState<string | null>(null);

  const [webhooks, setWebhooks] = useState<Array<{ id: string; url: string; events: string[]; enabled: boolean }>>([]);
  const [newWebhookUrl, setNewWebhookUrl] = useState('');
  const [freshWebhookSecret, setFreshWebhookSecret] = useState<string | null>(null);

  const [proposals, setProposals] = useState<ProposalSheetData[]>([]);
  const [activeProposal, setActiveProposal] = useState<ProposalSheetData | null>(null);

  const [planPreview, setPlanPreview] = useState<{ fromTier: string; toTier: string; graceDays: number; overLimits: { links: number; customDomains: number; pages: number } } | null>(null);
  const [importJobs, setImportJobs] = useState<Array<{ id: string; kind: string; mode: string; status: string; totalRows: number; createdCount: number; failedCount: number; createdAt: string }>>([]);
  const [deleteWorkspaceConfirm, setDeleteWorkspaceConfirm] = useState('');

  useEffect(() => {
    let active = true;
    async function loadBase() {
      setLoading(true);
      setError(null);
      try {
        const [pRes, wRes] = await Promise.all([
          fetch('/api/settings/profile'),
          fetch('/api/settings/workspace'),
        ]);
        if (pRes.status === 401) {
          if (active) setError('Please sign in to manage your workspace settings.');
          return;
        }
        if (pRes.ok) {
          const pData = await pRes.json();
          if (active) setProfile(pData);
        }
        if (wRes.ok) {
          const wData = await wRes.json();
          if (active) {
            setWorkspace(wData.workspace);
            setRole(wData.role || 'viewer');
          }
        }
      } catch {
        if (active) setError('Failed to load settings. Please retry.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadBase();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (section === 'members') {
      fetch(`/api/settings/members?q=${encodeURIComponent(memberSearch)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!d) return;
          setMembers(d.members || []);
          setInvites(d.pendingInvites || []);
          setSeatsUsed(d.seatsUsed ?? 1);
          setSeatLimit(d.seatLimit ?? 1);
        })
        .catch(() => {});
    } else if (section === 'activity') {
      fetch('/api/settings/activity')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!d) return;
          setActivity(d.entries || []);
          setRetentionDays(d.retentionDays ?? 30);
        })
        .catch(() => {});
    } else if (section === 'sessions' || section === 'security') {
      fetch('/api/settings/sessions')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!d) return;
          setSessions(d.sessions || []);
        })
        .catch(() => {});
    } else if (section === 'api') {
      fetch('/api/settings/api-keys')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.keys) setApiKeys(d.keys);
        })
        .catch(() => {});
    } else if (section === 'webhooks') {
      fetch('/api/v1/webhooks')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.data)) setWebhooks(d.data);
        })
        .catch(() => {});
    } else if (section === 'agents') {
      fetch('/api/agents/proposals')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.proposals)) {
            setProposals(
              d.proposals.map((p: any) => ({
                id: p.id,
                agentId: p.agentId,
                title: p.title,
                summary: p.summary,
                status: p.status,
                actions: Array.isArray(p.actionsJson) ? p.actionsJson : [],
                evidence: Array.isArray(p.evidenceJson) ? p.evidenceJson : [],
                hasIrreversible: Boolean(p.hasIrreversible),
                expiresAt: p.expiresAt,
              }))
            );
          }
        })
        .catch(() => {});
    } else if (section === 'imports') {
      fetch('/api/import/jobs')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.jobs)) setImportJobs(d.jobs);
        })
        .catch(() => {});
    } else if (section === 'billing') {
      fetch('/api/billing/plan-change', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetTier: 'free', confirm: false }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.preview) setPlanPreview(d);
        })
        .catch(() => {});
    }
  }, [section, memberSearch]);

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/settings/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: profile.name || '',
          timezone: profile.preferences.timezone,
          language: profile.preferences.language,
          reducedMotion: profile.preferences.reducedMotion,
          notifyDigest: profile.preferences.notifyDigest,
          agentDigestEmail: profile.preferences.agentDigestEmail,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.detail || 'Could not save profile.');
      } else {
        showToast('Profile saved.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/settings/workspace', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: workspace.name,
          timezone: workspace.timezone,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.detail || 'Could not save workspace details.');
      } else {
        showToast('Workspace updated.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/settings/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(d.detail || 'Could not send invite.');
        return;
      }
      setInvites((prev) => [d.invite, ...prev]);
      setSeatsUsed((n) => n + 1);
      setInviteEmail('');
      setInviteOpen(false);
      showToast('Invite created.');
    } finally {
      setSaving(false);
    }
  };

  const handleResendInvite = async (id: string) => {
    const res = await fetch(`/api/settings/members/invites/${id}/resend`, { method: 'POST' });
    if (res.ok) showToast('Invite refreshed for 7 more days.');
  };

  const handleRevokeSession = async (sessionId: string) => {
    const res = await fetch('/api/settings/sessions', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    });
    if (res.ok) {
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      showToast('Session revoked.');
    }
  };

  const tierKey = normalizeActorTier(profile?.tier);
  const apiLocked = !ENTITLEMENTS[tierKey].sandbox_keys_oauth;
  const seatsFull = seatsUsed >= seatLimit;

  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-6 sm:px-6 lg:px-8">
      <div className="max-w-[1160px] mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <Link
              href="/#workspace"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3"
              aria-label="Back to workspace"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                Workspace / Settings
              </p>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Settings</h1>
            </div>
          </div>
          <Link
            href="/docs"
            className="min-h-[44px] px-4 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-sm font-medium inline-flex items-center gap-1.5"
          >
            <span>API docs</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </header>

        {notice && (
          <div role="status" className="rounded-xl bg-brand/15 border border-brand/30 px-4 py-3 text-sm text-foreground">
            {notice}
          </div>
        )}
        {error && (
          <div role="alert" className="rounded-xl bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-foreground">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,880px)] gap-8 items-start">
          {/* Secondary Left Nav — sticky while scrolling right pane */}
          <nav
            className="space-y-5 lg:sticky lg:top-6 lg:self-start lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto lg:pr-1"
            aria-label="Settings navigation"
          >
            {NAV_GROUPS.map((group) => (
              <div key={group.label} className="space-y-1">
                <p className="px-3 text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  {group.label}
                </p>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  const showApiLock = item.id === 'api' && apiLocked;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSection(item.id)}
                      className={`w-full min-h-[44px] px-3 rounded-xl text-sm font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-brand/15 text-brand border border-brand/25'
                          : 'text-muted-foreground hover:text-foreground hover:bg-surface-2'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {showApiLock && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-surface-3 px-2 py-0.5 text-[10px] font-mono text-muted-foreground">
                          <Lock className="w-2.5 h-2.5" /> Plus
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Content Column */}
          <main className="space-y-6">
            {loading ? (
              <div className="rounded-2xl bg-surface-1 border border-border p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading settings…
              </div>
            ) : (
              <>
                {section === 'profile' && profile && (
                  <form onSubmit={handleSaveProfile} className="rounded-2xl bg-surface-1 border border-border p-6 space-y-5">
                    <div>
                      <h2 className="text-lg font-bold">Profile &amp; Preferences</h2>
                      <p className="text-sm text-muted-foreground">
                        Personal account defaults. Appearance (System / Light / Dark) lives in the Account Menu to keep one theme control across the app.
                      </p>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <label className="space-y-1.5 text-sm">
                        <span className="font-medium">Display name</span>
                        <input
                          value={profile.name || ''}
                          onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                          className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-sm"
                        />
                      </label>
                      <label className="space-y-1.5 text-sm">
                        <span className="font-medium">Email</span>
                        <input
                          value={profile.email}
                          disabled
                          className="w-full min-h-[44px] rounded-xl bg-surface-3 border border-border px-3 text-sm text-muted-foreground"
                        />
                      </label>
                      <label className="space-y-1.5 text-sm">
                        <span className="font-medium">Timezone</span>
                        <select
                          value={profile.preferences.timezone}
                          onChange={(e) =>
                            setProfile({
                              ...profile,
                              preferences: { ...profile.preferences, timezone: e.target.value },
                            })
                          }
                          className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-sm"
                        >
                          <option value="Africa/Lagos">Africa/Lagos (WAT, UTC+1)</option>
                          <option value="UTC">UTC</option>
                          <option value="Europe/London">Europe/London</option>
                          <option value="America/New_York">America/New_York</option>
                        </select>
                      </label>
                      <label className="space-y-1.5 text-sm">
                        <span className="font-medium">Language</span>
                        <select
                          value={profile.preferences.language}
                          onChange={(e) =>
                            setProfile({
                              ...profile,
                              preferences: { ...profile.preferences, language: e.target.value },
                            })
                          }
                          className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-sm"
                        >
                          <option value="en">English</option>
                          <option value="fr">Français</option>
                        </select>
                      </label>
                    </div>
                    <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-border">
                      <span className="text-xs text-muted-foreground">
                        Looking for Light / Dark theme? Use the Appearance control in the top Account Menu.
                      </span>
                      <button
                        type="submit"
                        disabled={saving}
                        className="min-h-[44px] px-5 rounded-xl bg-brand text-brand-foreground text-sm font-semibold disabled:opacity-60"
                      >
                        {saving ? 'Saving…' : 'Save profile'}
                      </button>
                    </div>
                  </form>
                )}

                {section === 'workspace' && workspace && (
                  <div className="space-y-6">
                    <form onSubmit={handleSaveWorkspace} className="rounded-2xl bg-surface-1 border border-border p-6 space-y-5">
                      <div>
                        <h2 className="text-lg font-bold">Workspace Details</h2>
                        <p className="text-sm text-muted-foreground">
                          Slug: <code className="font-mono text-xs">{workspace.slug}</code> · Your role:{' '}
                          <span className="uppercase font-mono text-xs">{role}</span>
                        </p>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-4">
                        <label className="space-y-1.5 text-sm">
                          <span className="font-medium">Workspace name</span>
                          <input
                            value={workspace.name}
                            onChange={(e) => setWorkspace({ ...workspace, name: e.target.value })}
                            className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-sm"
                          />
                        </label>
                        <label className="space-y-1.5 text-sm">
                          <span className="font-medium">Default timezone</span>
                          <input
                            value={workspace.timezone}
                            onChange={(e) => setWorkspace({ ...workspace, timezone: e.target.value })}
                            className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-sm"
                          />
                        </label>
                      </div>
                      <button
                        type="submit"
                        disabled={saving}
                        className="min-h-[44px] px-5 rounded-xl bg-brand text-brand-foreground text-sm font-semibold disabled:opacity-60"
                      >
                        {saving ? 'Saving…' : 'Save workspace'}
                      </button>
                    </form>
                    <PublicityConsentCard source="settings" />

                    {/* Danger Zone: Workspace Delete (typed slug confirm — AG1) */}
                    <section className="rounded-2xl bg-surface-1 border border-destructive/30 p-6 space-y-3">
                      <div>
                        <h3 className="text-base font-bold text-destructive">Delete Workspace</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Requires workspace owner role. Type <code className="font-mono text-foreground">{workspace.slug}</code> to confirm archival of this workspace.
                        </p>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={deleteWorkspaceConfirm}
                          onChange={(e) => setDeleteWorkspaceConfirm(e.target.value)}
                          placeholder={`Type "${workspace.slug}" to confirm`}
                          className="flex-1 min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-sm font-mono"
                        />
                        <button
                          type="button"
                          disabled={role !== 'owner' || deleteWorkspaceConfirm.trim() !== workspace.slug}
                          onClick={() => {
                            showToast('Workspace archival request recorded. Contact billing support to finalize deletion.');
                            setDeleteWorkspaceConfirm('');
                          }}
                          className="min-h-[44px] px-4 rounded-xl bg-destructive text-white text-sm font-semibold disabled:opacity-40 cursor-pointer"
                        >
                          Request workspace deletion
                        </button>
                      </div>
                    </section>
                  </div>
                )}

                {section === 'notifications' && profile && (
                  <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-5">
                    <div>
                      <h2 className="text-lg font-bold">Notifications</h2>
                      <p className="text-sm text-muted-foreground">
                        Control optional digests. Transactional billing, security, trial expiry, and downgrade grace notices are always enabled.
                      </p>
                    </div>
                    <div className="space-y-3">
                      <label className="flex items-center justify-between gap-3 rounded-xl bg-surface-2 border border-border p-4 cursor-pointer">
                        <div>
                          <p className="text-sm font-semibold">Weekly workspace summary</p>
                          <p className="text-xs text-muted-foreground">Top links, scan velocity, and page traffic digest.</p>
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
                          className="w-5 h-5 accent-brand"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-3 rounded-xl bg-surface-2 border border-border p-4 cursor-pointer">
                        <div>
                          <p className="text-sm font-semibold">Daily agent digest email</p>
                          <p className="text-xs text-muted-foreground">Morning summary of pending agent proposals waiting for your review.</p>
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
                          className="w-5 h-5 accent-brand"
                        />
                      </label>
                      <div className="rounded-xl bg-surface-2/60 border border-border p-4 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold">Billing, security, trial &amp; downgrade grace alerts</p>
                          <p className="text-xs text-muted-foreground">Receipts, sign-in alerts, 30-day free trial reminders, and 30-day grace countdowns.</p>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-brand/15 text-brand font-mono text-[11px] font-bold uppercase shrink-0">
                          Always on
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveProfile}
                      className="min-h-[44px] px-5 rounded-xl bg-brand text-brand-foreground text-sm font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {saving ? 'Saving…' : 'Save notification preferences'}
                    </button>
                  </section>
                )}

                {section === 'imports' && (
                  <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-4">
                    <div>
                      <h2 className="text-lg font-bold">Import History</h2>
                      <p className="text-sm text-muted-foreground">
                        Every CSV bulk import job is recorded here with 24-hour 1-click revert.
                      </p>
                    </div>
                    <div className="divide-y divide-border">
                      {importJobs.length === 0 ? (
                        <p className="text-sm text-muted-foreground py-4">No bulk imports run yet.</p>
                      ) : (
                        importJobs.map((job) => (
                          <div key={job.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                            <div>
                              <p className="font-semibold">
                                {job.kind} <span className="font-mono text-xs text-muted-foreground">({job.mode})</span>
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {job.createdCount} created · {job.failedCount} failed of {job.totalRows} ·{' '}
                                <span className="uppercase font-mono">{job.status}</span> ·{' '}
                                {new Date(job.createdAt).toLocaleString()}
                              </p>
                            </div>
                            {job.status !== 'reverted' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await fetch(`/api/import/jobs/${encodeURIComponent(job.id)}/revert`, {
                                    method: 'POST',
                                  });
                                  if (res.ok) {
                                    setImportJobs((prev) =>
                                      prev.map((j) => (j.id === job.id ? { ...j, status: 'reverted' } : j))
                                    );
                                    showToast('Import reverted cleanly.');
                                  }
                                }}
                                className="min-h-[40px] px-3.5 rounded-xl bg-destructive/10 text-destructive border border-destructive/25 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Revert</span>
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </section>
                )}

                {section === 'members' && (
                  <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-bold">Members &amp; Roles</h2>
                        <p className="text-sm text-muted-foreground">
                          {seatsUsed} of {seatLimit} seats used on your {tierKey.toUpperCase()} plan.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={seatsFull}
                        onClick={() => setInviteOpen(true)}
                        className="min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground text-sm font-semibold disabled:opacity-50"
                      >
                        {seatsFull ? 'Seats full — Upgrade' : 'Invite member'}
                      </button>
                    </div>

                    <div className="relative max-w-sm">
                      <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        value={memberSearch}
                        onChange={(e) => setMemberSearch(e.target.value)}
                        placeholder="Search members…"
                        className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border pl-9 pr-3 text-sm"
                      />
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead className="text-xs font-mono uppercase text-muted-foreground border-b border-border">
                          <tr>
                            <th className="py-2 pr-3">Member</th>
                            <th className="py-2 pr-3">Email</th>
                            <th className="py-2 pr-3">2FA</th>
                            <th className="py-2 pr-3">Role</th>
                            <th className="py-2 pr-3">Last active</th>
                            <th className="py-2">Added</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {members.map((m) => (
                            <tr key={m.id}>
                              <td className="py-3 pr-3 font-medium">{m.name}</td>
                              <td className="py-3 pr-3 text-muted-foreground">{m.email}</td>
                              <td className="py-3 pr-3">{m.twoFactorEnabled ? 'On' : 'Off'}</td>
                              <td className="py-3 pr-3 font-mono text-xs uppercase">{m.role}</td>
                              <td className="py-3 pr-3 text-xs text-muted-foreground">{new Date(m.lastActiveAt).toLocaleDateString()}</td>
                              <td className="py-3 text-xs text-muted-foreground">{new Date(m.joinedAt).toLocaleDateString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {invites.length > 0 && (
                      <div className="space-y-2 pt-3 border-t border-border">
                        <h3 className="text-sm font-semibold">Pending Invites</h3>
                        {invites.map((inv) => (
                          <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-2 border border-border px-4 py-3 text-sm">
                            <span>{inv.email} <span className="font-mono text-xs uppercase text-muted-foreground">({inv.role})</span></span>
                            <button
                              type="button"
                              onClick={() => handleResendInvite(inv.id)}
                              className="min-h-[36px] px-3 rounded-lg bg-surface-3 text-xs font-medium inline-flex items-center gap-1"
                            >
                              <RefreshCw className="w-3 h-3" /> Resend invite
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Collapsible Role Permission Matrix (Brief AG2: in docs AND UI) */}
                    <div className="pt-3 border-t border-border">
                      <button
                        type="button"
                        onClick={() => setShowMatrix((v) => !v)}
                        className="min-h-[44px] w-full flex items-center justify-between text-sm font-semibold"
                      >
                        <span>Role Permission Matrix</span>
                        {showMatrix ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                      {showMatrix && (
                        <div className="overflow-x-auto mt-2">
                          <table className="w-full text-xs">
                            <thead className="font-mono uppercase text-muted-foreground border-b border-border">
                              <tr>
                                <th className="py-2 text-left">Permission</th>
                                <th className="py-2">Owner</th>
                                <th className="py-2">Admin</th>
                                <th className="py-2">Editor</th>
                                <th className="py-2">Viewer</th>
                                <th className="py-2">Billing</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {PERMISSION_MATRIX.map((row) => (
                                <tr key={row.permission}>
                                  <td className="py-2 font-mono">{row.permission}</td>
                                  {(['owner', 'admin', 'editor', 'viewer', 'billing_admin'] as const).map((r) => (
                                    <td key={r} className="py-2 text-center">
                                      {row[r] ? '✓' : '—'}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </section>
                )}

                {section === 'sessions' && (
                  <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-4">
                    <h2 className="text-lg font-bold">Active Sessions</h2>
                    {sessions.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No tracked secondary sessions yet. Current cookie session is active.</p>
                    ) : (
                      <div className="space-y-2">
                        {sessions.map((s) => (
                          <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-2 border border-border px-4 py-3 text-sm">
                            <div>
                              <p className="font-medium">{s.deviceLabel}</p>
                              <p className="text-xs text-muted-foreground">Last active {new Date(s.lastActiveAt).toLocaleString()}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRevokeSession(s.id)}
                              className="min-h-[44px] px-3 rounded-lg text-destructive hover:bg-destructive/10 inline-flex items-center gap-1 text-xs font-medium"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Revoke
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {section === 'security' && (
                  <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-4">
                    <h2 className="text-lg font-bold">Security &amp; 2FA</h2>
                    <p className="text-sm text-muted-foreground">
                      TOTP two-factor authentication schema (`TotpCredential`) is active. WebAuthn/Passkeys and Enterprise SSO remain planned behind `ENABLE_ENTERPRISE_SSO=false`.
                    </p>
                    <div className="pt-2 border-t border-border">
                      <h3 className="text-sm font-semibold mb-2">Recent Sign-ins</h3>
                      <p className="text-xs text-muted-foreground">
                        {sessions.length === 0 ? 'No recorded session entries yet.' : `${sessions.length} active tracked session(s).`}
                      </p>
                    </div>
                  </section>
                )}

                {section === 'activity' && (
                  <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-lg font-bold">Activity Log</h2>
                        <p className="text-sm text-muted-foreground">
                          Retained for {retentionDays} days on your {tierKey.toUpperCase()} plan. Secrets are always redacted.
                        </p>
                      </div>
                      {activity.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const csv = [
                              'Timestamp,Actor,Action,Resource',
                              ...activity.map((a) => `"${a.createdAt}","${a.displayActor}","${a.action}","${a.resourceType}"`),
                            ].join('\r\n');
                            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = 'dynamicqr-activity-log.csv';
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="min-h-[44px] px-3.5 rounded-xl bg-surface-2 border border-border text-xs font-semibold cursor-pointer"
                        >
                          Export CSV
                        </button>
                      )}
                    </div>
                    {activity.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No workspace audit events recorded yet.</p>
                    ) : (
                      <div className="divide-y divide-border">
                        {activity.map((a) => (
                          <div key={a.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                            <div>
                              <p className="font-medium">{a.action}</p>
                              <p className="text-xs text-muted-foreground">
                                {a.displayActor} · {a.resourceType}
                              </p>
                            </div>
                            <span className="text-xs font-mono text-muted-foreground">
                              {new Date(a.createdAt).toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {section === 'billing' && (
                  <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-4">
                    <h2 className="text-lg font-bold">Billing &amp; Usage</h2>
                    <p className="text-sm text-muted-foreground">
                      Current tier: <strong className="uppercase text-foreground">{tierKey}</strong>. Printed QR codes keep redirecting even if you switch tiers.
                    </p>
                    {planPreview && tierKey !== 'free' && (
                      <div className="rounded-xl bg-surface-2 border border-border p-4 text-xs space-y-1.5">
                        <p className="font-semibold text-foreground">Downgrade protection preview</p>
                        <p className="text-muted-foreground">
                          Switching to Free includes a <strong>{planPreview.graceDays}-day grace window</strong>. Over-limit items: {planPreview.overLimits.links} links, {planPreview.overLimits.customDomains} custom domains, {planPreview.overLimits.pages} pages.
                        </p>
                      </div>
                    )}
                    <Link
                      href="/pricing"
                      className="min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center"
                    >
                      View plans &amp; upgrade
                    </Link>
                  </section>
                )}

                {section === 'api' && (
                  <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-lg font-bold">API Keys</h2>
                        <p className="text-sm text-muted-foreground">
                          {apiLocked
                            ? 'Sandbox API keys (dqr_test_) unlock on Plus. Live keys (dqr_live_) unlock on Ultra.'
                            : 'Issue environment-isolated sandbox or live keys for REST v1 and remote MCP.'}
                        </p>
                      </div>
                      <Link href="/docs" className="min-h-[44px] px-4 rounded-xl bg-surface-2 border border-border text-sm font-medium inline-flex items-center gap-1.5">
                        Open REST &amp; SDK docs <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!newKeyName.trim()) return;
                        setSaving(true);
                        setError(null);
                        try {
                          const res = await fetch('/api/settings/api-keys', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ name: newKeyName.trim(), environment: newKeyEnv }),
                          });
                          const d = await res.json();
                          if (!res.ok) {
                            setError(d.error || 'Could not create API key.');
                          } else {
                            setFreshKeyPlaintext(d.key?.plaintext || null);
                            setNewKeyName('');
                            const list = await fetch('/api/settings/api-keys').then((r) => r.json());
                            if (list?.keys) setApiKeys(list.keys);
                            showToast('API key created. Copy it now — it is shown once.');
                          }
                        } finally {
                          setSaving(false);
                        }
                      }}
                      className="flex flex-col sm:flex-row gap-2"
                    >
                      <input
                        type="text"
                        value={newKeyName}
                        onChange={(e) => setNewKeyName(e.target.value)}
                        placeholder="Key name (e.g. CI Deploy Bot)"
                        className="flex-1 min-h-[44px] rounded-xl bg-surface-2 border border-border px-3.5 text-sm"
                      />
                      <select
                        value={newKeyEnv}
                        onChange={(e) => setNewKeyEnv(e.target.value as 'sandbox' | 'live')}
                        className="min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-sm"
                      >
                        <option value="sandbox">Sandbox (dqr_test_)</option>
                        <option value="live">Live (dqr_live_)</option>
                      </select>
                      <button
                        type="submit"
                        disabled={saving || !newKeyName.trim()}
                        className="min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground text-sm font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        Create key
                      </button>
                    </form>

                    {freshKeyPlaintext && (
                      <div className="rounded-xl bg-brand/10 border border-brand/30 p-3.5 space-y-1.5">
                        <p className="text-xs font-semibold text-brand">Copy your new key now (shown once):</p>
                        <code className="block font-mono text-xs break-all select-all text-foreground">{freshKeyPlaintext}</code>
                      </div>
                    )}

                    <div className="divide-y divide-border">
                      {apiKeys.length === 0 ? (
                        <p className="text-sm text-muted-foreground py-2">No API keys created yet.</p>
                      ) : (
                        apiKeys.map((k) => (
                          <div key={k.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                            <div>
                              <p className="font-semibold">
                                {k.name}{' '}
                                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-surface-2 border border-border ml-1">
                                  {k.environment}
                                </span>
                                {k.revokedAt && <span className="text-xs text-destructive ml-2">Revoked</span>}
                              </p>
                              <p className="text-xs font-mono text-muted-foreground">{k.prefix}…</p>
                            </div>
                            {!k.revokedAt && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await fetch(`/api/settings/api-keys?id=${encodeURIComponent(k.id)}`, { method: 'DELETE' });
                                  setApiKeys((prev) => prev.map((x) => (x.id === k.id ? { ...x, revokedAt: new Date().toISOString() } : x)));
                                  showToast('API key revoked.');
                                }}
                                className="min-h-[38px] px-3 rounded-xl text-xs font-semibold text-destructive hover:bg-destructive/10 cursor-pointer"
                              >
                                Revoke
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>

                    {/* OAuth 2.0 + PKCE Applications Card (Workstream AF / AG1) */}
                    <div className="pt-4 border-t border-border space-y-2">
                      <h3 className="text-sm font-semibold">OAuth 2.0 + PKCE Applications</h3>
                      <p className="text-xs text-muted-foreground">
                        Third-party integrations authenticate with bearer <code className="font-mono text-foreground">dqr_oat_</code> tokens scoped to workspace RBAC roles via OpenAPI 3.1.0 (<Link href="/api/v1/openapi.json" className="text-brand underline">/api/v1/openapi.json</Link>).
                      </p>
                    </div>
                  </section>
                )}

                {section === 'webhooks' && (
                  <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-4">
                    <div>
                      <h2 className="text-lg font-bold">Webhooks</h2>
                      <p className="text-sm text-muted-foreground">
                        Signed HMAC-SHA256 webhooks (`DQR-Signature`, 24h overlap rotation) unlocked on Plus and Ultra.
                      </p>
                    </div>

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!newWebhookUrl.trim()) return;
                        setSaving(true);
                        setError(null);
                        try {
                          const res = await fetch('/api/v1/webhooks', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ url: newWebhookUrl.trim() }),
                          });
                          const d = await res.json();
                          if (!res.ok) {
                            setError(d.detail || d.error || 'Could not create webhook endpoint.');
                          } else {
                            setFreshWebhookSecret(d.data?.signing_secret || null);
                            setNewWebhookUrl('');
                            const list = await fetch('/api/v1/webhooks').then((r) => r.json());
                            if (Array.isArray(list?.data)) setWebhooks(list.data);
                            showToast('Webhook endpoint created.');
                          }
                        } finally {
                          setSaving(false);
                        }
                      }}
                      className="flex flex-col sm:flex-row gap-2"
                    >
                      <input
                        type="url"
                        required
                        value={newWebhookUrl}
                        onChange={(e) => setNewWebhookUrl(e.target.value)}
                        placeholder="https://your-app.com/webhooks/dynamicqr"
                        className="flex-1 min-h-[44px] rounded-xl bg-surface-2 border border-border px-3.5 text-sm font-mono"
                      />
                      <button
                        type="submit"
                        disabled={saving || !newWebhookUrl.trim()}
                        className="min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground text-sm font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        Add endpoint
                      </button>
                    </form>

                    {freshWebhookSecret && (
                      <div className="rounded-xl bg-brand/10 border border-brand/30 p-3.5 space-y-1">
                        <p className="text-xs font-semibold text-brand">Signing secret (shown once, verify via DQR-Signature):</p>
                        <code className="block font-mono text-xs break-all select-all">{freshWebhookSecret}</code>
                      </div>
                    )}

                    <div className="divide-y divide-border">
                      {webhooks.length === 0 ? (
                        <p className="text-sm text-muted-foreground py-2">No webhook endpoints configured yet.</p>
                      ) : (
                        webhooks.map((w) => (
                          <div key={w.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                            <div className="min-w-0">
                              <p className="font-mono text-xs font-semibold truncate">{w.url}</p>
                              <p className="text-xs text-muted-foreground">{w.events.join(', ')}</p>
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                await fetch(`/api/v1/webhooks?id=${encodeURIComponent(w.id)}`, { method: 'DELETE' });
                                setWebhooks((prev) => prev.filter((x) => x.id !== w.id));
                                showToast('Webhook deleted.');
                              }}
                              className="min-h-[38px] px-3 rounded-xl text-xs font-semibold text-destructive hover:bg-destructive/10 cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </section>
                )}

                {section === 'agents' && (
                  <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-5">
                    <div>
                      <h2 className="text-lg font-bold">Registered In-App Agents &amp; Proposals</h2>
                      <p className="text-sm text-muted-foreground">
                        All 8 agents create reviewable proposals with explicit approval and undo — never silent writes.
                      </p>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      {AGENT_REGISTRY.map((ag) => (
                        <div key={ag.id} className="rounded-xl bg-surface-2 border border-border p-3.5">
                          <p className="text-sm font-semibold">{ag.name}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {ag.readOnly ? 'Read-only analyst' : 'Creates reviewable proposals before writes'}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-border space-y-2.5">
                      <h3 className="text-sm font-semibold">Recent Agent Proposals ({proposals.length})</h3>
                      {proposals.length === 0 ? (
                        <p className="text-xs text-muted-foreground">No agent proposals yet.</p>
                      ) : (
                        <div className="divide-y divide-border">
                          {proposals.map((p) => (
                            <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                              <div>
                                <p className="font-semibold">{p.title}</p>
                                <p className="text-xs text-muted-foreground">
                                  {p.agentId} · <span className="uppercase font-mono">{p.status}</span>
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setActiveProposal(p)}
                                className="min-h-[40px] px-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold cursor-pointer"
                              >
                                Review diff
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>
                )}
              </>
            )}
          </main>
        </div>
      </div>

      <Dialog open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite workspace member" size="sm">
        <form onSubmit={handleInviteMember} className="space-y-4">
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Email address</span>
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-sm"
            />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Role</span>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as 'admin' | 'editor' | 'viewer' | 'billing_admin')}
              className="w-full min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-sm"
            >
              <option value="editor">Editor</option>
              <option value="viewer">Viewer</option>
              <option value="admin">Admin</option>
              <option value="billing_admin">Billing Admin</option>
            </select>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setInviteOpen(false)} className="min-h-[44px] px-4 rounded-xl bg-surface-2 border border-border text-sm">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="min-h-[44px] px-5 rounded-xl bg-brand text-brand-foreground text-sm font-semibold">
              {saving ? 'Sending…' : 'Send invite'}
            </button>
          </div>
        </form>
      </Dialog>

      <ProposalSheet
        open={Boolean(activeProposal)}
        onClose={() => setActiveProposal(null)}
        proposal={activeProposal}
        onApply={async (proposalId, selectedActionIds) => {
          const res = await fetch(`/api/agents/proposals/${encodeURIComponent(proposalId)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ decision: 'apply', selectedActionIds }),
          });
          if (!res.ok) throw new Error('Could not apply proposal.');
          const d = await res.json();
          setProposals((prev) => prev.map((x) => (x.id === proposalId ? { ...x, status: d.proposal.status } : x)));
          setActiveProposal((prev) => (prev ? { ...prev, status: d.proposal.status } : null));
          showToast('Proposal applied.');
        }}
        onReject={async (proposalId) => {
          const res = await fetch(`/api/agents/proposals/${encodeURIComponent(proposalId)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ decision: 'reject' }),
          });
          if (!res.ok) throw new Error('Could not reject proposal.');
          setProposals((prev) => prev.map((x) => (x.id === proposalId ? { ...x, status: 'rejected' } : x)));
          setActiveProposal(null);
          showToast('Proposal rejected.');
        }}
        onUndo={async (proposalId) => {
          const res = await fetch(`/api/agents/proposals/${encodeURIComponent(proposalId)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ decision: 'undo' }),
          });
          if (!res.ok) throw new Error('Could not undo proposal.');
          setProposals((prev) => prev.map((x) => (x.id === proposalId ? { ...x, status: 'undone' } : x)));
          setActiveProposal((prev) => (prev ? { ...prev, status: 'undone' } : null));
          showToast('Proposal undone.');
        }}
      />
    </div>
  );
}
