'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { HowItWorksButton } from '@/components/ToolWalkthroughOverlay';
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
  Loader2,
  Lock,
  Bell,
  FileSpreadsheet,
  Building2,
} from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { ENTITLEMENTS, normalizeActorTier } from '@/lib/entitlements';
import { can, type WorkspaceRole } from '@/lib/rbac/can';
import { ProposalSheet, type ProposalSheetData } from '@/components/agents/ProposalSheet';
import {
  type ActivityEntry,
  type ApiKeyRow,
  type ImportJobRow,
  type MemberRow,
  type PendingInvite,
  type PlanPreview,
  type ProfileData,
  type SecurityOverview,
  type SessionEntry,
  type SettingsSection,
  type UsageSummary,
  type WebhookRow,
  type WorkspaceData,
} from '@/components/settings/types';
import {
  ImportsTab,
  NotificationsTab,
  ProfileTab,
  WorkspaceTab,
} from '@/components/settings/AccountWorkspaceTabs';
import {
  ActivityTab,
  BillingTab,
  MembersTab,
} from '@/components/settings/TeamGovernanceTabs';
import { SecurityTab, SessionsTab } from '@/components/settings/SecuritySessionsTab';
import { ApiKeysTab } from '@/components/settings/ApiKeysTab';
import { WebhooksTab } from '@/components/settings/WebhooksTab';
import { AgentsTab } from '@/components/settings/AgentsTab';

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
      { id: 'workspace', label: 'Workspace Details', icon: Building2 },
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

const VALID_SECTIONS: SettingsSection[] = [
  'profile',
  'notifications',
  'sessions',
  'workspace',
  'billing',
  'members',
  'imports',
  'security',
  'activity',
  'api',
  'webhooks',
  'agents',
];

export default function SettingsPage() {
  const [section, setSection] = useState<SettingsSection>('profile');
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [role, setRole] = useState<WorkspaceRole>('viewer');
  const [ownerTier, setOwnerTier] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tabNoticeError, setTabNoticeError] = useState<string | null>(null);

  // Members state
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [seatsUsed, setSeatsUsed] = useState(1);
  const [seatLimit, setSeatLimit] = useState(1);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberSearchDebounced, setMemberSearchDebounced] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin' | 'editor' | 'viewer' | 'billing_admin'>('editor');
  const [freshInviteUrl, setFreshInviteUrl] = useState<string | null>(null);

  // Tab data loaded lazily on section change
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [retentionDays, setRetentionDays] = useState(30);
  const [csvExportAllowed, setCsvExportAllowed] = useState(false);
  const [activityActorFilter, setActivityActorFilter] = useState<'all' | 'user' | 'agent' | 'api_key'>('all');
  const [sessions, setSessions] = useState<SessionEntry[]>([]);
  const [securityOverview, setSecurityOverview] = useState<SecurityOverview | null>(null);
  const [apiKeys, setApiKeys] = useState<ApiKeyRow[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookRow[]>([]);
  const [proposals, setProposals] = useState<ProposalSheetData[]>([]);
  const [activeProposal, setActiveProposal] = useState<ProposalSheetData | null>(null);
  const [usageSummary, setUsageSummary] = useState<UsageSummary | null>(null);
  const [planPreview, setPlanPreview] = useState<PlanPreview | null>(null);
  const [importJobs, setImportJobs] = useState<ImportJobRow[]>([]);

  const selectSection = (next: SettingsSection) => {
    setSection(next);
    setError(null);
    setTabNoticeError(null);
    setFreshInviteUrl(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', next);
      window.history.replaceState(null, '', url.toString());
    } catch {}
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const tabParam = (params.get('tab') || params.get('section') || '').toLowerCase() as SettingsSection;
      if (tabParam && VALID_SECTIONS.includes(tabParam)) {
        setSection(tabParam);
      }
    };
    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setMemberSearchDebounced(memberSearch), 250);
    return () => clearTimeout(t);
  }, [memberSearch]);

  useEffect(() => {
    if (section !== 'security') return;
    let active = true;
    fetch('/api/settings/security/overview')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setSecurityOverview(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [section]);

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
        } else if (active) {
          setError('Could not load your account profile. Please retry.');
        }
        if (wRes.ok) {
          const wData = await wRes.json();
          if (active) {
            setWorkspace(wData.workspace);
            setRole((wData.role || 'viewer') as WorkspaceRole);
            if (wData.ownerTier) setOwnerTier(wData.ownerTier);
          }
        } else if (active && wRes.status !== 401) {
          const wErr = await wRes.json().catch(() => ({}));
          setError(wErr.detail || wErr.error || 'Could not load workspace details.');
        }
      } catch {
        if (active) setError('Failed to load settings. Please retry.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadBase();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    if (section === 'members') {
      fetch(`/api/settings/members?q=${encodeURIComponent(memberSearchDebounced)}`, { signal })
        .then(async (r) => {
          if (!r.ok) {
            const err = await r.json().catch(() => ({}));
            setTabNoticeError(err.detail || err.error || 'Could not load workspace members.');
            return null;
          }
          setTabNoticeError(null);
          return r.json();
        })
        .then((d) => {
          if (!d) return;
          setMembers(d.members || []);
          setInvites(d.pendingInvites || []);
          setSeatsUsed(d.seatsUsed ?? 1);
          setSeatLimit(d.seatLimit ?? 1);
        })
        .catch((err) => {
          if (err?.name !== 'AbortError') setTabNoticeError('Network error while loading members.');
        });
    } else if (section === 'activity') {
      fetch(`/api/settings/activity?actorType=${encodeURIComponent(activityActorFilter)}`, { signal })
        .then(async (r) => {
          if (!r.ok) {
            const err = await r.json().catch(() => ({}));
            setTabNoticeError(err.detail || err.error || 'You do not have permission to view the Activity Log.');
            return null;
          }
          setTabNoticeError(null);
          return r.json();
        })
        .then((d) => {
          if (!d) return;
          setActivity(d.entries || []);
          setRetentionDays(d.retentionDays ?? 30);
          setCsvExportAllowed(Boolean(d.csvExportAllowed));
        })
        .catch((err) => {
          if (err?.name !== 'AbortError') setTabNoticeError('Network error while loading activity log.');
        });
    } else if (section === 'sessions' || section === 'security') {
      fetch('/api/settings/sessions', { signal })
        .then(async (r) => {
          if (!r.ok) {
            const err = await r.json().catch(() => ({}));
            setTabNoticeError(err.detail || err.error || 'Could not load active sessions.');
            return null;
          }
          setTabNoticeError(null);
          return r.json();
        })
        .then((d) => {
          if (!d) return;
          setSessions(d.sessions || []);
        })
        .catch((err) => {
          if (err?.name !== 'AbortError') setTabNoticeError('Network error while loading sessions.');
        });
    } else if (section === 'api') {
      fetch('/api/settings/api-keys', { signal })
        .then(async (r) => {
          if (!r.ok) {
            const err = await r.json().catch(() => ({}));
            setTabNoticeError(err.detail || err.error || 'Could not load API keys.');
            return null;
          }
          setTabNoticeError(null);
          return r.json();
        })
        .then((d) => {
          if (d?.keys) setApiKeys(d.keys);
          if (d?.ownerTier) setOwnerTier(d.ownerTier);
        })
        .catch((err) => {
          if (err?.name !== 'AbortError') setTabNoticeError('Network error while loading API keys.');
        });
    } else if (section === 'webhooks') {
      fetch('/api/v1/webhooks', { signal })
        .then(async (r) => {
          if (!r.ok) {
            const err = await r.json().catch(() => ({}));
            setTabNoticeError(err.detail || err.error || 'Could not load webhook endpoints.');
            return null;
          }
          setTabNoticeError(null);
          return r.json();
        })
        .then((d) => {
          if (Array.isArray(d?.data)) setWebhooks(d.data);
        })
        .catch((err) => {
          if (err?.name !== 'AbortError') setTabNoticeError('Network error while loading webhooks.');
        });
    } else if (section === 'agents') {
      fetch('/api/agents/proposals', { signal })
        .then(async (r) => {
          if (!r.ok) {
            const err = await r.json().catch(() => ({}));
            setTabNoticeError(err.detail || err.error || 'Could not load agent proposals.');
            return null;
          }
          setTabNoticeError(null);
          return r.json();
        })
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
        .catch((err) => {
          if (err?.name !== 'AbortError') setTabNoticeError('Network error while loading agent proposals.');
        });
    } else if (section === 'imports') {
      fetch('/api/import/jobs', { signal })
        .then(async (r) => {
          if (!r.ok) {
            const err = await r.json().catch(() => ({}));
            setTabNoticeError(err.detail || err.error || 'Could not load import history.');
            return null;
          }
          setTabNoticeError(null);
          return r.json();
        })
        .then((d) => {
          if (Array.isArray(d?.jobs)) setImportJobs(d.jobs);
        })
        .catch((err) => {
          if (err?.name !== 'AbortError') setTabNoticeError('Network error while loading import history.');
        });
    } else if (section === 'billing') {
      const effectiveTier = normalizeActorTier(ownerTier || profile?.tier);
      const ent = ENTITLEMENTS[effectiveTier];
      setTabNoticeError(null);
      fetch('/api/v1/usage', { signal })
        .then(async (r) => {
          if (!r.ok) {
            const err = await r.json().catch(() => ({}));
            setTabNoticeError(err.detail || err.error || 'Could not load usage summary.');
            return null;
          }
          return r.json();
        })
        .then((d) => {
          const lim = d?.limits;
          if (!lim) return;
          setUsageSummary({
            links: lim.links?.used ?? 0,
            pages: lim.pages_live?.used ?? 0,
            customDomains: lim.custom_domains?.used ?? 0,
            seats: lim.workspace_seats?.used ?? 1,
            limits: {
              links: lim.links?.limit ?? ent.links_total,
              customDomains: lim.custom_domains?.limit ?? ent.custom_domains,
              pages: lim.pages_live?.limit ?? ent.pages_live,
              seats: lim.workspace_seats?.limit ?? ent.workspace_seats,
              aiBudgetUsd: Number((ent.ai_credits_monthly_cents / 100).toFixed(2)),
            },
          });
        })
        .catch((err) => {
          if (err?.name !== 'AbortError') setTabNoticeError('Network error while loading usage summary.');
        });

      const allowedBilling = can({ userId: '', workspaceId: '', role }, 'billing:manage');
      if (allowedBilling && effectiveTier !== 'free') {
        fetch('/api/billing/plan-change', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetTier: 'free', confirm: false }),
          signal,
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d?.preview) setPlanPreview(d);
          })
          .catch(() => {});
      } else {
        setPlanPreview(null);
      }
    }

    return () => controller.abort();
  }, [section, memberSearchDebounced, activityActorFilter, ownerTier, profile?.tier, role]);

  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);
  const showToast = (msg: string) => {
    setNotice(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setNotice(null), 3500);
  };

  const handleSaveProfile = async (e?: React.FormEvent, toastMsg = 'Profile saved.') => {
    if (e && 'preventDefault' in e) e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError(null);
    try {
      const trimmedName = (profile.name || '').trim();
      if (!trimmedName) {
        setError('Display name cannot be empty.');
        setSaving(false);
        return;
      }
      const res = await fetch('/api/settings/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(trimmedName ? { name: trimmedName } : {}),
          timezone: profile.preferences.timezone,
          language: profile.preferences.language,
          reducedMotion: profile.preferences.reducedMotion,
          notifyDigest: profile.preferences.notifyDigest,
          agentDigestEmail: profile.preferences.agentDigestEmail,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.detail || 'Could not save preferences.');
      } else {
        showToast(toastMsg);
      }
    } catch {
      setError('Network error while saving preferences.');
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
          ...(ENTITLEMENTS[tierKey].agents_workspace_instructions
            ? { agentInstructions: workspace.agentInstructions ?? null }
            : {}),
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.detail || d.error || 'Could not save workspace details.');
      } else {
        showToast('Workspace updated.');
      }
    } catch {
      setError('Network error while saving workspace.');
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
      if (d.inviteUrl) setFreshInviteUrl(d.inviteUrl);
      showToast('Invite created. Copy the invite link below to share.');
    } catch {
      setError('Network error while sending invite.');
    } finally {
      setSaving(false);
    }
  };

  const handleResendInvite = async (id: string) => {
    setError(null);
    try {
      const res = await fetch(`/api/settings/members/invites/${encodeURIComponent(id)}/resend`, { method: 'POST' });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(d.detail || d.error || 'Could not refresh invite.');
        return;
      }
      if (d.inviteUrl) setFreshInviteUrl(d.inviteUrl);
      showToast('Invite refreshed for 7 more days.');
    } catch {
      setError('Network error while refreshing invite.');
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    setError(null);
    try {
      const res = await fetch('/api/settings/sessions', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(d.detail || d.error || 'Could not revoke session.');
        return;
      }
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      showToast('Session revoked.');
    } catch {
      setError('Network error while revoking session.');
    }
  };

  const copySecretText = async (text: string, successLabel: string) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(text);
      showToast(successLabel);
    } catch {
      setError('Could not copy automatically. Please select and copy the text manually.');
    }
  };

  const tierKey = normalizeActorTier(ownerTier || profile?.tier);
  const apiLocked = !ENTITLEMENTS[tierKey].sandbox_keys_oauth;
  const liveKeysAllowed = ENTITLEMENTS[tierKey].rest_api_live_keys;
  const rbacActor = { userId: '', workspaceId: workspace?.id || '', role };
  const canManageWorkspace = can(rbacActor, 'members:manage');
  const canManageMembers = can(rbacActor, 'members:manage');
  const canManageApiKeys = can(rbacActor, 'api_keys:manage');
  const canManageWebhooks = can(rbacActor, 'webhooks:manage');
  const canManageBilling = can(rbacActor, 'billing:manage');
  const canDeleteLinks = can(rbacActor, 'links:delete');
  const seatsFull = seatsUsed >= seatLimit;

  return (
    <div className="text-foreground px-4 py-4 sm:px-6 lg:px-8">
      <div className="w-full space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-border">
          <div className="flex items-center gap-2.5">
            <Link
              href="/#workspace"
              className="w-8 h-8 rounded-lg bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3 shrink-0"
              aria-label="Back to workspace"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground leading-none mb-0.5">
                Workspace / Settings
              </p>
              <h1 className="text-lg font-bold tracking-tight leading-tight">Settings</h1>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <HowItWorksButton toolId="settings" />
            <Link
              href="/docs"
              className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium inline-flex items-center gap-1.5"
            >
              <span>API docs</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </header>

        {notice && (
          <div role="status" className="rounded-lg bg-brand/15 border border-brand/30 px-3 py-2 text-xs text-foreground">
            {notice}
          </div>
        )}
        {error && (
          <div role="alert" className="rounded-lg bg-destructive/10 border border-destructive/30 px-3 py-2 text-xs text-foreground">
            {error}
          </div>
        )}

        {/* Mobile horizontal tab strip so content is immediately visible above the fold */}
        <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Settings sections">
          {NAV_GROUPS.flatMap((g) => g.items).map((item) => {
            const active = section === item.id;
            const showApiLock = item.id === 'api' && apiLocked;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-current={active ? 'page' : undefined}
                onClick={() => selectSection(item.id)}
                className={`h-8 px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border inline-flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-brand/15 text-brand border-brand/25 font-semibold'
                    : 'bg-surface-1 text-muted-foreground border-border'
                }`}
              >
                <span>{item.label}</span>
                {showApiLock && <Lock className="w-2.5 h-2.5 shrink-0" />}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[200px_minmax(0,1fr)] gap-5 items-start">
          {/* Secondary Left Nav — sticky while scrolling right pane */}
          <nav
            className="hidden lg:block space-y-3.5 lg:sticky lg:top-4 lg:self-start lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto lg:pr-1"
            aria-label="Settings navigation"
          >
            {NAV_GROUPS.map((group) => (
              <div key={group.label} className="space-y-0.5">
                <p className="px-2.5 text-[10px] font-mono uppercase tracking-wider text-muted-foreground/80 font-semibold">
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
                      aria-current={active ? 'page' : undefined}
                      onClick={() => selectSection(item.id)}
                      className={`w-full min-h-[34px] px-2.5 rounded-lg text-[12.5px] font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-brand/15 text-brand border border-brand/25'
                          : 'text-muted-foreground hover:text-foreground hover:bg-surface-2 border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {showApiLock && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-surface-3 px-1.5 py-0.5 text-[9.5px] font-mono text-muted-foreground shrink-0">
                          <Lock className="w-2.5 h-2.5" /> Plus
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Content Column — delegates each tab to its dedicated module */}
          <main className="space-y-4 min-w-0">
            {loading ? (
              <div className="rounded-xl bg-surface-1 border border-border p-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading settings…
              </div>
            ) : !profile && !workspace ? (
              <div className="rounded-xl bg-surface-1 border border-border p-8 text-center space-y-3">
                <p className="text-sm font-semibold text-foreground">
                  {error || 'Unable to load workspace settings.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Link
                    href="/?auth=signin&next=/settings"
                    className="h-9 px-4 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center"
                  >
                    Sign in
                  </Link>
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="h-9 px-4 rounded-lg border border-border bg-surface-2 text-xs font-semibold cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              </div>
            ) : (
              <>
                {tabNoticeError && section !== 'activity' && (
                  <div role="alert" className="rounded-lg bg-destructive/10 border border-destructive/30 px-3 py-2 text-xs text-destructive">
                    {tabNoticeError}
                  </div>
                )}

                {section === 'profile' && profile && (
                  <ProfileTab
                    profile={profile}
                    setProfile={setProfile}
                    saving={saving}
                    handleSaveProfile={handleSaveProfile}
                  />
                )}

                {section === 'notifications' && profile && (
                  <NotificationsTab
                    profile={profile}
                    setProfile={setProfile}
                    saving={saving}
                    handleSaveProfile={handleSaveProfile}
                  />
                )}

                {section === 'workspace' && workspace && (
                  <WorkspaceTab
                    workspace={workspace}
                    setWorkspace={setWorkspace}
                    role={role}
                    tierKey={tierKey}
                    canManageWorkspace={canManageWorkspace}
                    saving={saving}
                    setSaving={setSaving}
                    setError={setError}
                    showToast={showToast}
                    handleSaveWorkspace={handleSaveWorkspace}
                  />
                )}

                {section === 'imports' && (
                  <ImportsTab
                    importJobs={importJobs}
                    setImportJobs={setImportJobs}
                    canDeleteLinks={canDeleteLinks}
                    setError={setError}
                    showToast={showToast}
                  />
                )}

                {section === 'members' && (
                  <MembersTab
                    members={members}
                    setMembers={setMembers}
                    invites={invites}
                    setInvites={setInvites}
                    seatsUsed={seatsUsed}
                    setSeatsUsed={setSeatsUsed}
                    seatLimit={seatLimit}
                    seatsFull={seatsFull}
                    tierKey={tierKey}
                    role={role}
                    canManageMembers={canManageMembers}
                    memberSearch={memberSearch}
                    setMemberSearch={setMemberSearch}
                    freshInviteUrl={freshInviteUrl}
                    setFreshInviteUrl={setFreshInviteUrl}
                    setInviteOpen={setInviteOpen}
                    handleResendInvite={handleResendInvite}
                    copySecretText={copySecretText}
                    setError={setError}
                    showToast={showToast}
                  />
                )}

                {section === 'sessions' && (
                  <SessionsTab
                    sessions={sessions}
                    setSessions={setSessions}
                    handleRevokeSession={handleRevokeSession}
                    setError={setError}
                    showToast={showToast}
                  />
                )}

                {section === 'security' && (
                  <SecurityTab
                    securityOverview={securityOverview}
                    setSecurityOverview={setSecurityOverview}
                    sessionsCount={sessions.length}
                    activeApiKeysCount={apiKeys.filter((k) => !k.revokedAt).length}
                    activeWebhooksCount={webhooks.filter((w) => w.enabled !== false).length}
                    setSessions={setSessions}
                    selectSection={selectSection}
                    setError={setError}
                    showToast={showToast}
                  />
                )}

                {section === 'activity' && (
                  <ActivityTab
                    activity={activity}
                    retentionDays={retentionDays}
                    tierKey={tierKey}
                    activityActorFilter={activityActorFilter}
                    setActivityActorFilter={setActivityActorFilter}
                    csvExportAllowed={csvExportAllowed}
                    tabNoticeError={tabNoticeError}
                  />
                )}

                {section === 'billing' && (
                  <BillingTab
                    tierKey={tierKey}
                    usageSummary={usageSummary}
                    planPreview={planPreview}
                    canManageBilling={canManageBilling}
                    setError={setError}
                  />
                )}

                {section === 'api' && (
                  <ApiKeysTab
                    apiKeys={apiKeys}
                    setApiKeys={setApiKeys}
                    apiLocked={apiLocked}
                    liveKeysAllowed={liveKeysAllowed}
                    canManageApiKeys={canManageApiKeys}
                    saving={saving}
                    setSaving={setSaving}
                    setError={setError}
                    showToast={showToast}
                    copySecretText={copySecretText}
                  />
                )}

                {section === 'webhooks' && (
                  <WebhooksTab
                    webhooks={webhooks}
                    setWebhooks={setWebhooks}
                    canManageWebhooks={canManageWebhooks}
                    saving={saving}
                    setSaving={setSaving}
                    setError={setError}
                    showToast={showToast}
                    copySecretText={copySecretText}
                  />
                )}

                {section === 'agents' && (
                  <AgentsTab
                    proposals={proposals}
                    setProposals={setProposals}
                    setActiveProposal={setActiveProposal}
                    setTabNoticeError={setTabNoticeError}
                    showToast={showToast}
                  />
                )}
              </>
            )}
          </main>
        </div>
      </div>

      <Dialog open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite workspace member" size="sm">
        <form onSubmit={handleInviteMember} className="space-y-3">
          <label className="block space-y-1 text-xs">
            <span className="font-medium">Email address</span>
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className="w-full h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium">Role</span>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as 'admin' | 'editor' | 'viewer' | 'billing_admin')}
              className="w-full h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs"
            >
              <option value="editor">Editor</option>
              <option value="viewer">Viewer</option>
              <option value="admin">Admin</option>
              <option value="billing_admin">Billing Admin</option>
            </select>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              className="h-8 px-3 rounded-lg bg-surface-2 border border-border text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-8 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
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
          const d = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(d.detail || d.error || 'Could not apply proposal.');
          const nextActions = Array.isArray(d.proposal?.actionsJson) ? d.proposal.actionsJson : undefined;
          setProposals((prev) =>
            prev.map((x) =>
              x.id === proposalId
                ? { ...x, status: d.proposal.status, ...(nextActions ? { actions: nextActions } : {}) }
                : x
            )
          );
          setActiveProposal((prev) =>
            prev ? { ...prev, status: d.proposal.status, ...(nextActions ? { actions: nextActions } : {}) } : null
          );
          showToast('Proposal applied.');
        }}
        onReject={async (proposalId) => {
          const res = await fetch(`/api/agents/proposals/${encodeURIComponent(proposalId)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ decision: 'reject' }),
          });
          const d = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(d.detail || d.error || 'Could not reject proposal.');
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
          const d = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(d.detail || d.error || 'Could not undo proposal.');
          const nextActions = Array.isArray(d.proposal?.actionsJson) ? d.proposal.actionsJson : undefined;
          const nextStatus = d.proposal?.status || 'undone';
          setProposals((prev) =>
            prev.map((x) =>
              x.id === proposalId
                ? { ...x, status: nextStatus, ...(nextActions ? { actions: nextActions } : {}) }
                : x
            )
          );
          setActiveProposal((prev) =>
            prev ? { ...prev, status: nextStatus, ...(nextActions ? { actions: nextActions } : {}) } : null
          );
          showToast(
            nextStatus === 'partially_applied'
              ? 'Partially undone — some actions remain applied.'
              : 'Proposal undone.'
          );
        }}
      />
    </div>
  );
}
