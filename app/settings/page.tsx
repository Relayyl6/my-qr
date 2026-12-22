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
} from 'lucide-react';
import { AGENT_REGISTRY } from '@/lib/agents/proposals';
import { Dialog } from '@/components/ui/dialog';
import { ENTITLEMENTS, normalizeActorTier } from '@/lib/entitlements';
import { PublicityConsentCard } from '@/components/consent/PublicityConsentCard';

type SettingsSection =
  | 'profile'
  | 'workspace'
  | 'billing'
  | 'members'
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
      { id: 'sessions', label: 'Sessions', icon: Shield },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { id: 'workspace', label: 'Workspace Details', icon: Check },
      { id: 'billing', label: 'Billing & Usage', icon: CreditCard },
      { id: 'members', label: 'Members & Roles', icon: Users },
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
          {/* Secondary Left Nav */}
          <nav className="space-y-5" aria-label="Settings navigation">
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
                  </div>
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
                    <div>
                      <h2 className="text-lg font-bold">Activity Log</h2>
                      <p className="text-sm text-muted-foreground">
                        Retained for {retentionDays} days on your {tierKey.toUpperCase()} plan. Secrets are always redacted.
                      </p>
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
                      Current tier: <strong className="uppercase text-foreground">{tierKey}</strong>. Manage upgrades, active promos, and downgrade grace windows.
                    </p>
                    <Link
                      href="/pricing"
                      className="min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center"
                    >
                      View plans &amp; upgrade
                    </Link>
                  </section>
                )}

                {section === 'api' && (
                  <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-4">
                    <h2 className="text-lg font-bold">API Keys &amp; OAuth Apps</h2>
                    <p className="text-sm text-muted-foreground">
                      {apiLocked
                        ? 'Sandbox API keys (dqr_test_) unlock on Plus. Live keys (dqr_live_) unlock on Ultra.'
                        : 'Your plan supports programmatic access. Full key issuance UI ships with Migration Batch M6 (Workstream AF).'}
                    </p>
                    <Link href="/docs" className="min-h-[44px] px-4 rounded-xl bg-surface-2 border border-border text-sm font-medium inline-flex items-center gap-1.5">
                      Open REST &amp; SDK docs <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </section>
                )}

                {section === 'webhooks' && (
                  <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-3">
                    <h2 className="text-lg font-bold">Webhooks</h2>
                    <p className="text-sm text-muted-foreground">
                      Signed HMAC-SHA256 webhooks (`X-DQR-Signature`, 24h overlap rotation) are unlocked on Plus and Ultra and wired in Migration Batch M6.
                    </p>
                  </section>
                )}

                {section === 'agents' && (
                  <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-4">
                    <h2 className="text-lg font-bold">Registered In-App Agents</h2>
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
    </div>
  );
}
