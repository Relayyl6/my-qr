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
  Building2,
  Copy,
  X,
} from 'lucide-react';
import { AGENT_REGISTRY } from '@/lib/agents/proposals';
import { Dialog } from '@/components/ui/dialog';
import { ENTITLEMENTS, normalizeActorTier } from '@/lib/entitlements';
import { can, ROLE_PERMISSIONS, type WorkspacePermission, type WorkspaceRole } from '@/lib/rbac/can';
import { COMMON_TIMEZONES, SUPPORTED_LANGUAGES } from '@/lib/settings/validation';
import { escapeCsvCell } from '@/lib/url/validateAndTrack';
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

const MATRIX_PERMISSIONS: WorkspacePermission[] = [
  'links:read',
  'links:write',
  'links:delete',
  'analytics:read',
  'pages:write',
  'domains:manage',
  'billing:manage',
  'members:manage',
  'api_keys:manage',
  'webhooks:manage',
  'audit_log:read',
];

const API_KEY_SCOPE_OPTIONS = [
  'links:read',
  'links:write',
  'links:delete',
  'analytics:read',
  'pages:read',
  'pages:write',
  'domains:manage',
  'webhooks:manage',
] as const;

const WEBHOOK_EVENT_OPTIONS = [
  'link.created',
  'link.updated',
  'link.deleted',
  'link.scan_batch',
  'page.published',
  'lead.captured',
  'domain.verified',
] as const;

const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  fr: 'Français',
  es: 'Español',
  pt: 'Português',
  de: 'Deutsch',
  ar: 'العربية',
};

const PERMISSION_MATRIX = MATRIX_PERMISSIONS.map((permission) => ({
  permission,
  owner: ROLE_PERMISSIONS.owner.has(permission),
  admin: ROLE_PERMISSIONS.admin.has(permission),
  editor: ROLE_PERMISSIONS.editor.has(permission),
  viewer: ROLE_PERMISSIONS.viewer.has(permission),
  billing_admin: ROLE_PERMISSIONS.billing_admin.has(permission),
}));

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
  deletionRequestedAt?: string | null;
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
  isCurrent?: boolean;
  lastActiveAt: string;
  expiresAt: string;
}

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
  const [showMatrix, setShowMatrix] = useState(false);

  // Activity & sessions state
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [retentionDays, setRetentionDays] = useState(30);
  const [csvExportAllowed, setCsvExportAllowed] = useState(false);
  const [activityActorFilter, setActivityActorFilter] = useState<'all' | 'user' | 'agent' | 'api_key'>('all');
  const [tabNoticeError, setTabNoticeError] = useState<string | null>(null);
  const [sessions, setSessions] = useState<SessionEntry[]>([]);
  const [freshInviteUrl, setFreshInviteUrl] = useState<string | null>(null);

  // Live API keys, Webhooks, Proposals & Usage state
  const [apiKeys, setApiKeys] = useState<Array<{ id: string; name: string; environment: string; prefix: string; scopes: string[]; revokedAt: string | null; lastUsedAt: string | null }>>([]);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyEnv, setNewKeyEnv] = useState<'sandbox' | 'live'>('sandbox');
  const [newKeyScopes, setNewKeyScopes] = useState<string[]>([...API_KEY_SCOPE_OPTIONS]);
  const [freshKeyPlaintext, setFreshKeyPlaintext] = useState<string | null>(null);

  const [webhooks, setWebhooks] = useState<Array<{ id: string; url: string; events: string[]; enabled: boolean }>>([]);
  const [newWebhookUrl, setNewWebhookUrl] = useState('');
  const [newWebhookEvents, setNewWebhookEvents] = useState<string[]>(['link.created', 'link.updated', 'lead.captured']);
  const [freshWebhookSecret, setFreshWebhookSecret] = useState<string | null>(null);

  const [proposals, setProposals] = useState<ProposalSheetData[]>([]);
  const [activeProposal, setActiveProposal] = useState<ProposalSheetData | null>(null);

  const [usageSummary, setUsageSummary] = useState<{
    links: number;
    pages: number;
    customDomains: number;
    seats: number;
    limits: { links: number | null; customDomains: number | null; pages: number | null; seats: number; aiBudgetUsd: number };
  } | null>(null);
  const [planPreview, setPlanPreview] = useState<{
    fromTier: string;
    toTier: string;
    graceDays: number;
    overLimits: { links: number; customDomains: number; pages: number; seats?: number };
    usage?: { links: number; customDomains: number; pages: number; seats?: number };
    limits?: { links: number | null; customDomains: number | null; pages: number | null; seats: number; aiBudgetUsd: number };
  } | null>(null);
  const [importJobs, setImportJobs] = useState<Array<{ id: string; kind: string; mode: string; status: string; totalRows: number; createdCount: number; failedCount: number; createdAt: string }>>([]);
  const [deleteWorkspaceConfirm, setDeleteWorkspaceConfirm] = useState('');
  const [testingWebhookId, setTestingWebhookId] = useState<string | null>(null);
  const [busyWebhookId, setBusyWebhookId] = useState<string | null>(null);
  const [runningAgentId, setRunningAgentId] = useState<string | null>(null);
  const [expandedAgentId, setExpandedAgentId] = useState<string | null>(null);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [webhookDeliveries, setWebhookDeliveries] = useState<Record<string, Array<{ id: string; event_type?: string; eventType?: string; status: string; last_status_code?: number | null; httpStatus?: number | null; created_at?: string; createdAt?: string }>>>({});

  const VALID_SECTIONS: SettingsSection[] = [
    'profile', 'notifications', 'sessions', 'workspace', 'billing', 'members',
    'imports', 'security', 'activity', 'api', 'webhooks', 'agents',
  ];

  const selectSection = (next: SettingsSection) => {
    setSection(next);
    setError(null);
    setTabNoticeError(null);
    setFreshKeyPlaintext(null);
    setFreshWebhookSecret(null);
    setFreshInviteUrl(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', next);
      window.history.replaceState(null, '', url.toString());
    } catch {}
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const tabParam = (params.get('tab') || params.get('section') || '').toLowerCase() as SettingsSection;
    if (tabParam && VALID_SECTIONS.includes(tabParam)) {
      setSection(tabParam);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setMemberSearchDebounced(memberSearch), 250);
    return () => clearTimeout(t);
  }, [memberSearch]);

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
    loadBase();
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
          if (err?.name !== 'AbortError') setTabNoticeError('Could not load usage summary.');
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
        <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-1">
          {NAV_GROUPS.flatMap((g) => g.items).map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                className={`h-8 px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border cursor-pointer ${
                  active
                    ? 'bg-brand/15 text-brand border-brand/25 font-semibold'
                    : 'bg-surface-1 text-muted-foreground border-border'
                }`}
              >
                {item.label}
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

          {/* Content Column */}
          <main className="space-y-4 min-w-0">
            {loading ? (
              <div className="rounded-xl bg-surface-1 border border-border p-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading settings…
              </div>
            ) : (
              <>
                {tabNoticeError && section !== 'activity' && (
                  <div role="alert" className="rounded-lg bg-destructive/10 border border-destructive/30 px-3 py-2 text-xs text-destructive">
                    {tabNoticeError}
                  </div>
                )}
                {section === 'profile' && profile && (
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
                )}

                {section === 'workspace' && workspace && (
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

                    {/* Danger Zone: Workspace Delete (real owner-only DELETE endpoint) */}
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
                )}

                {section === 'notifications' && profile && (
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
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSaveProfile(undefined, 'Notification preferences saved.')}
                      className="h-8 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {saving ? 'Saving…' : 'Save preferences'}
                    </button>
                  </section>
                )}

                {section === 'imports' && (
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
                                {job.kind.replace(/_/g, ' ')} <span className="font-mono text-[11px] text-muted-foreground">({job.mode})</span>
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
                )}

                {section === 'members' && (
                  <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div>
                        <h2 className="text-sm font-bold">Members &amp; Roles</h2>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {seatsUsed} of {seatLimit} seats used on your {tierKey.toUpperCase()} plan.
                        </p>
                      </div>
                      {!canManageMembers ? (
                        <span className="px-2 py-0.5 rounded-full bg-surface-2 border border-border text-[10px] font-mono uppercase text-muted-foreground">
                          View only ({role})
                        </span>
                      ) : seatsFull ? (
                        <Link
                          href="/pricing"
                          className="h-8 px-3 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center"
                        >
                          Seats full — Upgrade
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setInviteOpen(true)}
                          className="h-8 px-3 rounded-lg bg-brand text-brand-foreground text-xs font-semibold cursor-pointer"
                        >
                          Invite member
                        </button>
                      )}
                    </div>

                    {freshInviteUrl && (
                      <div className="rounded-lg bg-brand/10 border border-brand/30 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-brand">Share this invite link:</p>
                          <code className="block font-mono text-[11px] truncate text-foreground">{freshInviteUrl}</code>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void copySecretText(freshInviteUrl, 'Invite link copied.')}
                            className="h-7 px-2.5 rounded-md bg-brand text-brand-foreground text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Copy className="w-3 h-3" /> Copy
                          </button>
                          <button
                            type="button"
                            onClick={() => setFreshInviteUrl(null)}
                            aria-label="Dismiss invite link"
                            className="p-1 rounded hover:bg-surface-2 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="relative max-w-xs">
                      <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        value={memberSearch}
                        onChange={(e) => setMemberSearch(e.target.value)}
                        placeholder="Search members…"
                        className="w-full h-9 rounded-lg bg-surface-2 border border-border pl-8 pr-2.5 text-xs"
                      />
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="text-[10.5px] font-mono uppercase text-muted-foreground border-b border-border">
                          <tr>
                            <th className="py-2 pr-3">Member</th>
                            <th className="py-2 pr-3">Email</th>
                            <th className="py-2 pr-3">2FA</th>
                            <th className="py-2 pr-3">Role</th>
                            <th className="py-2 pr-3">Last active</th>
                            <th className="py-2 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {members.map((m) => (
                            <tr key={m.id}>
                              <td className="py-2.5 pr-3 font-medium">{m.name}</td>
                              <td className="py-2.5 pr-3 text-muted-foreground">{m.email}</td>
                              <td className="py-2.5 pr-3">{m.twoFactorEnabled ? 'On' : 'Off'}</td>
                              <td className="py-2.5 pr-3">
                                {m.role === 'owner' || !canManageMembers ? (
                                  <span className="font-mono text-[11px] uppercase text-brand font-semibold">{m.role.toUpperCase()}</span>
                                ) : (
                                  <select
                                    value={m.role}
                                    aria-label={`Role for ${m.email}`}
                                    onChange={async (e) => {
                                      const nextRole = e.target.value;
                                      const res = await fetch('/api/settings/members', {
                                        method: 'PATCH',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ memberId: m.id, role: nextRole }),
                                      });
                                      if (res.ok) {
                                        setMembers((prev) => prev.map((x) => (x.id === m.id ? { ...x, role: nextRole } : x)));
                                        showToast(`Updated ${m.email} to ${nextRole}.`);
                                      } else {
                                        const d = await res.json().catch(() => ({}));
                                        setError(d.detail || 'Could not update role.');
                                      }
                                    }}
                                    className="h-7 rounded-md bg-surface-2 border border-border px-2 text-[11px] font-mono uppercase"
                                  >
                                    <option value="admin">Admin</option>
                                    <option value="editor">Editor</option>
                                    <option value="viewer">Viewer</option>
                                    <option value="billing_admin">Billing</option>
                                  </select>
                                )}
                              </td>
                              <td className="py-2.5 pr-3 text-[11px] text-muted-foreground">{new Date(m.lastActiveAt).toLocaleDateString()}</td>
                              <td className="py-2.5 text-right">
                                {m.role !== 'owner' && canManageMembers && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const res = await fetch('/api/settings/members', {
                                        method: 'DELETE',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ memberId: m.id }),
                                      });
                                      if (res.ok) {
                                        setMembers((prev) => prev.filter((x) => x.id !== m.id));
                                        setSeatsUsed((n) => Math.max(1, n - 1));
                                        showToast(`Removed ${m.email}.`);
                                      } else {
                                        const d = await res.json().catch(() => ({}));
                                        setError(d.detail || 'Could not remove member.');
                                      }
                                    }}
                                    className="h-7 px-2 rounded-md text-[11px] font-semibold text-destructive hover:bg-destructive/10 cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {invites.length > 0 && (
                      <div className="space-y-2 pt-3 border-t border-border">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Pending Invites</h3>
                        {invites.map((inv) => (
                          <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-2 border border-border px-3 py-2 text-xs">
                            <span>{inv.email} <span className="font-mono text-[10.5px] uppercase text-muted-foreground">({inv.role})</span></span>
                            {canManageMembers && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleResendInvite(inv.id)}
                                className="h-7 px-2.5 rounded-md bg-surface-3 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                              >
                                <RefreshCw className="w-3 h-3" /> Resend
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  setError(null);
                                  try {
                                    const res = await fetch('/api/settings/members', {
                                      method: 'DELETE',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ inviteId: inv.id }),
                                    });
                                    const d = await res.json().catch(() => ({}));
                                    if (!res.ok) {
                                      setError(d.detail || d.error || 'Could not revoke invite.');
                                      return;
                                    }
                                    setInvites((prev) => prev.filter((x) => x.id !== inv.id));
                                    setSeatsUsed((n) => Math.max(1, n - 1));
                                    showToast(`Revoked invite for ${inv.email}.`);
                                  } catch {
                                    setError('Network error while revoking invite.');
                                  }
                                }}
                                className="h-7 px-2.5 rounded-md text-[11px] font-semibold text-destructive hover:bg-destructive/10 cursor-pointer"
                              >
                                Revoke
                              </button>
                            </div>
                            )}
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
                  <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-bold">Active Sessions</h2>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Devices signed into this account via browser session cookie.
                        </p>
                      </div>
                      {sessions.some((s) => !s.isCurrent) && (
                        <button
                          type="button"
                          onClick={async () => {
                            setError(null);
                            try {
                              const res = await fetch('/api/settings/sessions', {
                                method: 'DELETE',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ revokeAllOthers: true }),
                              });
                              const d = await res.json().catch(() => ({}));
                              if (!res.ok) {
                                setError(d.detail || d.error || 'Could not revoke other sessions.');
                                return;
                              }
                              setSessions((prev) => prev.filter((s) => s.isCurrent));
                              showToast('All other sessions revoked.');
                            } catch {
                              setError('Network error while revoking sessions.');
                            }
                          }}
                          className="h-8 px-3 rounded-lg bg-destructive/10 text-destructive border border-destructive/25 text-xs font-semibold cursor-pointer"
                        >
                          Revoke other sessions
                        </button>
                      )}
                    </div>
                    {sessions.length === 0 ? (
                      <div className="rounded-lg bg-surface-2 border border-border px-3.5 py-3 text-xs text-muted-foreground">
                        Current browser session is active. New sign-ins are recorded automatically with device and timestamp.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {sessions.map((s) => (
                          <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-2 border border-border px-3.5 py-2.5 text-xs">
                            <div>
                              <p className="font-semibold text-foreground inline-flex items-center gap-2">
                                <span>{s.deviceLabel}</span>
                                {s.isCurrent && (
                                  <span className="px-1.5 py-0.5 rounded bg-brand/15 text-brand text-[9.5px] font-mono uppercase">
                                    Current
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-muted-foreground">Last active {new Date(s.lastActiveAt).toLocaleString()}</p>
                            </div>
                            {!s.isCurrent && (
                              <button
                                type="button"
                                onClick={() => handleRevokeSession(s.id)}
                                className="h-7 px-2.5 rounded-lg text-destructive hover:bg-destructive/10 inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" /> Revoke
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {section === 'security' && (
                  <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-3">
                    <div>
                      <h2 className="text-sm font-bold">Security</h2>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Account protection, password hashing, and active browser sign-ins.
                      </p>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      <div className="rounded-lg bg-surface-2 border border-border p-3 space-y-1">
                        <p className="text-xs font-semibold">Password Protection</p>
                        <p className="text-[11px] text-muted-foreground">Salted bcrypt authentication with HMAC-signed HTTP-only session cookies.</p>
                      </div>
                      <div className="rounded-lg bg-surface-2 border border-border p-3 space-y-1">
                        <p className="text-xs font-semibold">Tracked Sessions</p>
                        <p className="text-[11px] text-muted-foreground">
                          {sessions.length === 0 ? 'Current cookie session active.' : `${sessions.length} active tracked session(s).`}
                        </p>
                      </div>
                    </div>
                    <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-muted-foreground">
                        Two-factor authenticator apps and enterprise SSO are rolling out gradually.
                      </span>
                      <button
                        type="button"
                        onClick={() => selectSection('sessions')}
                        className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium cursor-pointer"
                      >
                        Manage sessions
                      </button>
                    </div>
                  </section>
                )}

                {section === 'activity' && (
                  <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-bold">Activity Log</h2>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Retained for {retentionDays} days on your {tierKey.toUpperCase()} plan. Secrets are always redacted.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={activityActorFilter}
                          aria-label="Filter by actor"
                          onChange={(e) => setActivityActorFilter(e.target.value as 'all' | 'user' | 'agent' | 'api_key')}
                          className="h-8 rounded-lg bg-surface-2 border border-border px-2.5 text-xs"
                        >
                          <option value="all">All actors</option>
                          <option value="user">Users</option>
                          <option value="agent">AI Agents</option>
                          <option value="api_key">API Keys</option>
                        </select>
                        {csvExportAllowed && activity.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const csv = [
                                'Timestamp,Actor,Action,Resource',
                                ...activity.map((a) =>
                                  [a.createdAt, a.displayActor, a.action, a.resourceType]
                                    .map((v) => escapeCsvCell(v))
                                    .join(',')
                                ),
                              ].join('\r\n');
                              const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = 'dynamicqr-activity-log.csv';
                              a.click();
                              URL.revokeObjectURL(url);
                            }}
                            className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold cursor-pointer"
                          >
                            Export CSV
                          </button>
                        )}
                      </div>
                    </div>
                    {tabNoticeError ? (
                      <div className="rounded-lg bg-destructive/10 border border-destructive/30 px-3 py-2 text-xs text-destructive">
                        {tabNoticeError}
                      </div>
                    ) : activity.length === 0 ? (
                      <p className="text-xs text-muted-foreground py-2">No workspace audit events recorded yet.</p>
                    ) : (
                      <div className="divide-y divide-border">
                        {activity.map((a) => (
                          <div key={a.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div>
                              <p className="font-semibold capitalize">{a.action.replace(/[._]/g, ' ')}</p>
                              <p className="text-[11px] text-muted-foreground">
                                {a.displayActor} · {a.resourceType.replace(/_/g, ' ')}
                              </p>
                            </div>
                            <span className="text-[11px] font-mono text-muted-foreground">
                              {new Date(a.createdAt).toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {section === 'billing' && (
                  <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-bold">Billing &amp; Usage</h2>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Current tier: <strong className="uppercase text-brand">{tierKey}</strong> &middot; Printed QR codes keep redirecting even if you switch tiers.
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-brand/15 text-brand font-mono text-[10px] font-bold uppercase">
                        {tierKey} plan
                      </span>
                    </div>

                    {(usageSummary || (planPreview?.usage && planPreview?.limits)) && (() => {
                      const u = usageSummary || {
                        links: planPreview!.usage!.links,
                        customDomains: planPreview!.usage!.customDomains,
                        pages: planPreview!.usage!.pages,
                        seats: planPreview!.usage!.seats ?? 1,
                        limits: planPreview!.limits!,
                      };
                      return (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div className="rounded-lg bg-surface-2 border border-border p-3">
                          <p className="text-[10px] font-mono uppercase text-muted-foreground">Active Links</p>
                          <p className="text-sm font-bold mt-0.5">
                            {u.links} / {u.limits.links ?? 'Unlimited'}
                          </p>
                        </div>
                        <div className="rounded-lg bg-surface-2 border border-border p-3">
                          <p className="text-[10px] font-mono uppercase text-muted-foreground">Custom Domains</p>
                          <p className="text-sm font-bold mt-0.5">
                            {u.customDomains} / {u.limits.customDomains ?? 'Unlimited'}
                          </p>
                        </div>
                        <div className="rounded-lg bg-surface-2 border border-border p-3">
                          <p className="text-[10px] font-mono uppercase text-muted-foreground">Pages</p>
                          <p className="text-sm font-bold mt-0.5">
                            {u.pages} / {u.limits.pages ?? 'Unlimited'}
                          </p>
                        </div>
                        <div className="rounded-lg bg-surface-2 border border-border p-3">
                          <p className="text-[10px] font-mono uppercase text-muted-foreground">Monthly AI Cap</p>
                          <p className="text-sm font-bold mt-0.5">${u.limits.aiBudgetUsd.toFixed(2)}</p>
                        </div>
                      </div>
                      );
                    })()}

                    {planPreview && tierKey !== 'free' && (
                      <div className="rounded-lg bg-surface-2 border border-border p-3 text-xs space-y-1">
                        <p className="font-semibold text-foreground">Downgrade protection preview</p>
                        <p className="text-muted-foreground text-[11px]">
                          Switching to Free includes a <strong>{planPreview.graceDays}-day grace window</strong>. Over-limit items: {planPreview.overLimits.links} links, {planPreview.overLimits.customDomains} custom domains, {planPreview.overLimits.pages} pages.
                        </p>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Link
                        href="/pricing"
                        className="h-8 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center"
                      >
                        View plans &amp; upgrade
                      </Link>
                      <button
                        type="button"
                        disabled={openingPortal || !canManageBilling}
                        onClick={async () => {
                          setOpeningPortal(true);
                          setError(null);
                          try {
                            const res = await fetch('/api/billing/portal', { method: 'POST' });
                            const d = await res.json().catch(() => ({}));
                            if (res.ok && d.url) {
                              window.location.href = d.url;
                            } else {
                              setError(d.detail || d.error || 'Could not open billing portal.');
                            }
                          } catch {
                            setError('Network error while opening billing portal.');
                          } finally {
                            setOpeningPortal(false);
                          }
                        }}
                        className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium cursor-pointer disabled:opacity-50"
                      >
                        {openingPortal ? 'Opening…' : 'Manage billing'}
                      </button>
                    </div>
                  </section>
                )}

                {section === 'api' && (
                  <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-bold">API Keys</h2>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {apiLocked
                            ? 'Sandbox API keys (dqr_test_) unlock on Plus. Live keys (dqr_live_) unlock on Ultra.'
                            : 'Issue environment-isolated sandbox or live keys for REST v1 and remote MCP.'}
                        </p>
                      </div>
                      <Link href="/docs" className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium inline-flex items-center gap-1.5">
                        REST &amp; SDK docs <ExternalLink className="w-3 h-3" />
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
                            body: JSON.stringify({
                              name: newKeyName.trim(),
                              environment: liveKeysAllowed ? newKeyEnv : 'sandbox',
                              scopes: newKeyScopes,
                            }),
                          });
                          const d = await res.json().catch(() => ({}));
                          if (!res.ok) {
                            setError(d.detail || d.error || 'Could not create API key.');
                          } else {
                            setFreshKeyPlaintext(d.key?.plaintext || null);
                            setNewKeyName('');
                            const list = await fetch('/api/settings/api-keys').then((r) => (r.ok ? r.json() : null)).catch(() => null);
                            if (list?.keys) setApiKeys(list.keys);
                            showToast('API key created. Copy it now — it is shown once.');
                          }
                        } catch {
                          setError('Network error while creating API key.');
                        } finally {
                          setSaving(false);
                        }
                      }}
                      className="space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={newKeyName}
                          disabled={!canManageApiKeys || apiLocked}
                          onChange={(e) => setNewKeyName(e.target.value)}
                          placeholder="Key name (e.g. CI Deploy Bot)"
                          className="flex-1 h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs disabled:opacity-50"
                        />
                        <select
                          value={liveKeysAllowed ? newKeyEnv : 'sandbox'}
                          disabled={!canManageApiKeys || apiLocked}
                          onChange={(e) => {
                            const nextEnv = e.target.value as 'sandbox' | 'live';
                            setNewKeyEnv(nextEnv);
                            setNewKeyScopes(
                              nextEnv === 'sandbox'
                                ? [...API_KEY_SCOPE_OPTIONS]
                                : ['links:read', 'links:write', 'analytics:read', 'pages:read']
                            );
                          }}
                          className="h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs disabled:opacity-50"
                        >
                          <option value="sandbox">Sandbox (dqr_test_)</option>
                          <option value="live" disabled={!liveKeysAllowed}>
                            Live (dqr_live_){!liveKeysAllowed ? ' — Ultra' : ''}
                          </option>
                        </select>
                        <button
                          type="submit"
                          disabled={saving || !canManageApiKeys || apiLocked || !newKeyName.trim() || newKeyScopes.length === 0}
                          className="h-9 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold disabled:opacity-50 cursor-pointer shrink-0"
                        >
                          Create key
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10.5px] font-mono uppercase text-muted-foreground mr-1">Scopes:</span>
                        <button
                          type="button"
                          disabled={!canManageApiKeys || apiLocked}
                          onClick={() => setNewKeyScopes(['links:read', 'analytics:read', 'pages:read'])}
                          className="px-2 py-0.5 rounded border border-border bg-surface-1 hover:bg-surface-2 text-[10px] font-mono text-muted-foreground cursor-pointer disabled:opacity-50"
                        >
                          Read-only
                        </button>
                        <button
                          type="button"
                          disabled={!canManageApiKeys || apiLocked}
                          onClick={() => setNewKeyScopes([...API_KEY_SCOPE_OPTIONS])}
                          className="px-2 py-0.5 rounded border border-border bg-surface-1 hover:bg-surface-2 text-[10px] font-mono text-muted-foreground cursor-pointer mr-1 disabled:opacity-50"
                        >
                          All
                        </button>
                        {API_KEY_SCOPE_OPTIONS.map((scope) => {
                          const checked = newKeyScopes.includes(scope);
                          return (
                            <label
                              key={scope}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10.5px] font-mono cursor-pointer ${
                                checked
                                  ? 'bg-brand/10 border-brand/30 text-brand'
                                  : 'bg-surface-2 border-border text-muted-foreground'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={!canManageApiKeys || apiLocked}
                                onChange={(e) => {
                                  setNewKeyScopes((prev) =>
                                    e.target.checked ? [...prev, scope] : prev.filter((s) => s !== scope)
                                  );
                                }}
                                className="sr-only"
                              />
                              <span>{scope}</span>
                            </label>
                          );
                        })}
                      </div>
                    </form>

                    {freshKeyPlaintext && (
                      <div className="rounded-lg bg-brand/10 border border-brand/30 p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-brand">Copy your new key now (shown once):</p>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void copySecretText(freshKeyPlaintext, 'API key copied to clipboard.')}
                              className="h-7 px-2.5 rounded-md bg-brand text-brand-foreground text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" /> Copy
                            </button>
                            <button
                              type="button"
                              onClick={() => setFreshKeyPlaintext(null)}
                              aria-label="Dismiss key"
                              className="p-1 rounded hover:bg-surface-2 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <code className="block font-mono text-xs break-all select-all text-foreground">{freshKeyPlaintext}</code>
                      </div>
                    )}

                    <div className="divide-y divide-border">
                      {apiKeys.length === 0 ? (
                        <p className="text-xs text-muted-foreground py-2">No API keys created yet.</p>
                      ) : (
                        apiKeys.map((k) => (
                          <div key={k.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div>
                              <p className="font-semibold">
                                {k.name}{' '}
                                <span className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-surface-2 border border-border ml-1">
                                  {k.environment}
                                </span>
                                {k.revokedAt && <span className="text-[11px] text-destructive ml-2">Revoked</span>}
                              </p>
                              <p className="text-[11px] font-mono text-muted-foreground">{k.prefix}…</p>
                            </div>
                            {!k.revokedAt && canManageApiKeys && (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    const res = await fetch(`/api/settings/api-keys?id=${encodeURIComponent(k.id)}`, { method: 'DELETE' });
                                    if (!res.ok) {
                                      const d = await res.json().catch(() => ({}));
                                      setError(d.detail || d.error || 'Could not revoke API key.');
                                      return;
                                    }
                                    setApiKeys((prev) => prev.map((x) => (x.id === k.id ? { ...x, revokedAt: new Date().toISOString() } : x)));
                                    showToast('API key revoked.');
                                  } catch {
                                    setError('Network error while revoking API key.');
                                  }
                                }}
                                className="h-7 px-2.5 rounded-lg text-[11px] font-semibold text-destructive hover:bg-destructive/10 cursor-pointer"
                              >
                                Revoke
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>

                    {/* OAuth 2.0 + PKCE Applications Card */}
                    <div className="pt-3 border-t border-border space-y-1.5">
                      <h3 className="text-xs font-semibold">OAuth 2.0 + PKCE Applications</h3>
                      <p className="text-[11px] text-muted-foreground">
                        Third-party integrations authenticate with bearer <code className="font-mono text-foreground">dqr_oat_</code> tokens scoped to workspace roles via OpenAPI 3.1.0 (<Link href="/api/v1/openapi.json" className="text-brand underline">/api/v1/openapi.json</Link>).
                      </p>
                    </div>
                  </section>
                )}

                {section === 'webhooks' && (
                  <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-3">
                    <div>
                      <h2 className="text-sm font-bold">Webhooks</h2>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Signed HMAC-SHA256 webhooks (<code className="font-mono text-foreground">DQR-Signature</code>, 24h overlap rotation) unlocked on Plus and Ultra.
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
                            body: JSON.stringify({
                              url: newWebhookUrl.trim(),
                              events: newWebhookEvents,
                            }),
                          });
                          const d = await res.json().catch(() => ({}));
                          if (!res.ok) {
                            setError(d.detail || d.error || 'Could not create webhook endpoint.');
                          } else {
                            setFreshWebhookSecret(d.data?.signing_secret || null);
                            setNewWebhookUrl('');
                            const list = await fetch('/api/v1/webhooks').then((r) => (r.ok ? r.json() : null)).catch(() => null);
                            if (Array.isArray(list?.data)) setWebhooks(list.data);
                            showToast('Webhook endpoint created.');
                          }
                        } catch {
                          setError('Network error while creating webhook.');
                        } finally {
                          setSaving(false);
                        }
                      }}
                      className="space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="url"
                          required
                          disabled={!canManageWebhooks}
                          value={newWebhookUrl}
                          onChange={(e) => setNewWebhookUrl(e.target.value)}
                          placeholder="https://your-app.com/webhooks/dynamicqr"
                          className="flex-1 h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs font-mono disabled:opacity-50"
                        />
                        <button
                          type="submit"
                          disabled={saving || !canManageWebhooks || !newWebhookUrl.trim() || newWebhookEvents.length === 0}
                          className="h-9 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold disabled:opacity-50 cursor-pointer shrink-0"
                        >
                          Add endpoint
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10.5px] font-mono uppercase text-muted-foreground mr-1">Events:</span>
                        {WEBHOOK_EVENT_OPTIONS.map((evt) => {
                          const checked = newWebhookEvents.includes(evt);
                          return (
                            <label
                              key={evt}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10.5px] font-mono cursor-pointer ${
                                checked
                                  ? 'bg-brand/10 border-brand/30 text-brand'
                                  : 'bg-surface-2 border-border text-muted-foreground'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={!canManageWebhooks}
                                onChange={(e) => {
                                  setNewWebhookEvents((prev) =>
                                    e.target.checked ? [...prev, evt] : prev.filter((x) => x !== evt)
                                  );
                                }}
                                className="sr-only"
                              />
                              <span>{evt}</span>
                            </label>
                          );
                        })}
                      </div>
                    </form>

                    {freshWebhookSecret && (
                      <div className="rounded-lg bg-brand/10 border border-brand/30 p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-brand">Signing secret (shown once, verify via DQR-Signature):</p>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void copySecretText(freshWebhookSecret, 'Signing secret copied.')}
                              className="h-7 px-2.5 rounded-md bg-brand text-brand-foreground text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" /> Copy
                            </button>
                            <button
                              type="button"
                              onClick={() => setFreshWebhookSecret(null)}
                              aria-label="Dismiss secret"
                              className="p-1 rounded hover:bg-surface-2 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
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
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={!canManageWebhooks || testingWebhookId === w.id}
                                onClick={async () => {
                                  setTestingWebhookId(w.id);
                                  setError(null);
                                  try {
                                    const res = await fetch(`/api/v1/webhooks/${encodeURIComponent(w.id)}/test`, { method: 'POST' });
                                    const d = await res.json().catch(() => ({}));
                                    const payload = d.data || d;
                                    if (res.ok) {
                                      showToast(
                                        payload.delivered
                                          ? `Test ping delivered (HTTP ${payload.http_status}).`
                                          : `Test ping failed (${payload.error || (payload.http_status ? `HTTP ${payload.http_status}` : 'no response')}).`
                                      );
                                      const logRes = await fetch(`/api/v1/webhooks/${encodeURIComponent(w.id)}/deliveries`);
                                      const logJson = await logRes.json().catch(() => ({}));
                                      if (logRes.ok && Array.isArray(logJson.data)) {
                                        setWebhookDeliveries((prev) => ({ ...prev, [w.id]: logJson.data }));
                                      }
                                    } else {
                                      setError(d.detail || d.error || 'Could not send test ping.');
                                    }
                                  } catch {
                                    setError('Network error while sending test ping.');
                                  } finally {
                                    setTestingWebhookId(null);
                                  }
                                }}
                                className="h-7 px-2.5 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                              >
                                {testingWebhookId === w.id ? 'Pinging…' : 'Test ping'}
                              </button>
                              <button
                                type="button"
                                disabled={!canManageWebhooks}
                                onClick={async () => {
                                  setError(null);
                                  try {
                                    const res = await fetch(`/api/v1/webhooks/${encodeURIComponent(w.id)}`, {
                                      method: 'PATCH',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ enabled: !w.enabled }),
                                    });
                                    const d = await res.json().catch(() => ({}));
                                    if (!res.ok) {
                                      setError(d.detail || d.error || 'Could not update webhook status.');
                                      return;
                                    }
                                    const nextEnabled = typeof d.data?.enabled === 'boolean' ? d.data.enabled : !w.enabled;
                                    setWebhooks((prev) =>
                                      prev.map((x) => (x.id === w.id ? { ...x, enabled: nextEnabled } : x))
                                    );
                                    showToast(nextEnabled ? 'Webhook enabled.' : 'Webhook paused.');
                                  } catch {
                                    setError('Network error while updating webhook.');
                                  }
                                }}
                                className={`h-7 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer disabled:opacity-50 ${
                                  w.enabled === false
                                    ? 'bg-surface-2 border-border text-muted-foreground'
                                    : 'bg-brand/10 border-brand/30 text-brand'
                                }`}
                              >
                                {w.enabled === false ? 'Paused' : 'Active'}
                              </button>
                              <button
                                type="button"
                                disabled={!canManageWebhooks || busyWebhookId === w.id}
                                onClick={async () => {
                                  setBusyWebhookId(w.id);
                                  setError(null);
                                  try {
                                    const res = await fetch(`/api/v1/webhooks/${encodeURIComponent(w.id)}`, {
                                      method: 'PATCH',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ rotateSecret: true }),
                                    });
                                    const d = await res.json().catch(() => ({}));
                                    if (!res.ok) {
                                      setError(d.detail || d.error || 'Could not rotate signing secret.');
                                      return;
                                    }
                                    if (d.data?.signing_secret) {
                                      setFreshWebhookSecret(d.data.signing_secret);
                                      showToast('Secret rotated! Old secret remains valid for 24h overlap.');
                                    }
                                  } catch {
                                    setError('Network error while rotating signing secret.');
                                  } finally {
                                    setBusyWebhookId(null);
                                  }
                                }}
                                className="h-7 px-2.5 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                              >
                                {busyWebhookId === w.id ? 'Rotating…' : 'Rotate secret'}
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  setError(null);
                                  try {
                                    const res = await fetch(`/api/v1/webhooks/${encodeURIComponent(w.id)}/deliveries`);
                                    const d = await res.json().catch(() => ({}));
                                    if (!res.ok) {
                                      setError(d.detail || d.error || 'Could not load delivery logs.');
                                      return;
                                    }
                                    if (Array.isArray(d.data)) {
                                      setWebhookDeliveries((prev) => ({ ...prev, [w.id]: d.data }));
                                      showToast(`Loaded ${d.data.length} recent delivery log(s).`);
                                    }
                                  } catch {
                                    setError('Network error while loading delivery logs.');
                                  }
                                }}
                                className="h-7 px-2.5 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-[11px] font-semibold cursor-pointer"
                              >
                                Logs
                              </button>
                              {canManageWebhooks && (
                              <button
                                type="button"
                                onClick={async () => {
                                  setError(null);
                                  try {
                                    const res = await fetch(`/api/v1/webhooks/${encodeURIComponent(w.id)}`, { method: 'DELETE' });
                                    const d = await res.json().catch(() => ({}));
                                    if (!res.ok) {
                                      setError(d.detail || d.error || 'Could not delete webhook.');
                                      return;
                                    }
                                    setWebhooks((prev) => prev.filter((x) => x.id !== w.id));
                                    showToast('Webhook deleted.');
                                  } catch {
                                    setError('Network error while deleting webhook.');
                                  }
                                }}
                                className="h-7 px-2.5 rounded-lg text-[11px] font-semibold text-destructive hover:bg-destructive/10 cursor-pointer"
                              >
                                Delete
                              </button>
                              )}
                            </div>
                            {webhookDeliveries[w.id] && (
                              <div className="w-full mt-2 rounded-lg bg-surface-2 border border-border p-2.5 text-[11px] space-y-1">
                                {webhookDeliveries[w.id].length === 0 ? (
                                  <p className="text-muted-foreground">No deliveries logged yet.</p>
                                ) : (
                                  webhookDeliveries[w.id].slice(0, 5).map((del) => (
                                    <div key={del.id} className="flex items-center justify-between gap-2 font-mono">
                                      <span>{del.event_type || del.eventType || 'webhook.event'}</span>
                                      <span className={del.status === 'delivered' ? 'text-brand' : 'text-destructive'}>
                                        {del.status} · {del.last_status_code ?? del.httpStatus ?? '—'}
                                      </span>
                                    </div>
                                  ))
                                )}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </section>
                )}

                {section === 'agents' && (
                  <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-3.5">
                    <div>
                      <h2 className="text-sm font-bold">Registered In-App Agents &amp; Proposals</h2>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        All 8 agents create reviewable proposals with explicit approval and undo — never silent writes.
                      </p>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {AGENT_REGISTRY.map((ag) => {
                        const isRunning = runningAgentId === ag.id;
                        const isExpanded = expandedAgentId === ag.id;
                        return (
                          <div key={ag.id} className="rounded-lg bg-surface-2 border border-border p-3 space-y-2.5">
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="text-xs font-semibold truncate">{ag.name}</p>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-semibold uppercase tracking-wide ${
                                      ag.modeLabel === 'Auto-apply + Undo'
                                        ? 'bg-brand/15 text-brand'
                                        : 'bg-surface-1 text-muted-foreground border border-border'
                                    }`}
                                  >
                                    {ag.modeLabel}
                                  </span>
                                </div>
                                <p className="text-[11px] text-muted-foreground mt-1 leading-snug">
                                  {ag.description}
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={Boolean(runningAgentId)}
                                onClick={async () => {
                                  setRunningAgentId(ag.id);
                                  setTabNoticeError(null);
                                  try {
                                    const res = await fetch('/api/agents/proposals/run', {
                                      method: 'POST',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ agentId: ag.id }),
                                    });
                                    const d = await res.json().catch(() => ({}));
                                    if (!res.ok) {
                                      setTabNoticeError(d.detail || d.error || `Could not run ${ag.name}.`);
                                      return;
                                    }
                                    const p = d.proposal;
                                    if (p) {
                                      const mapped: ProposalSheetData = {
                                        id: p.id,
                                        agentId: p.agentId,
                                        title: p.title,
                                        summary: p.summary,
                                        status: p.status,
                                        actions: Array.isArray(p.actionsJson) ? p.actionsJson : [],
                                        evidence: Array.isArray(p.evidenceJson) ? p.evidenceJson : [],
                                        hasIrreversible: Boolean(p.hasIrreversible),
                                        expiresAt: p.expiresAt,
                                      };
                                      setProposals((prev) => [mapped, ...prev]);
                                      setActiveProposal(mapped);
                                      showToast(`${ag.name} created a reviewable proposal.`);
                                    }
                                  } catch {
                                    setTabNoticeError(`Network error while running ${ag.name}.`);
                                  } finally {
                                    setRunningAgentId(null);
                                  }
                                }}
                                className="h-8 px-3 rounded-lg bg-surface-1 hover:bg-surface-3 border border-border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                              >
                                {isRunning ? (
                                  <>
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                    <span>Running</span>
                                  </>
                                ) : (
                                  <>
                                    <Bot className="w-3 h-3" />
                                    <span>Run</span>
                                  </>
                                )}
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => setExpandedAgentId(isExpanded ? null : ag.id)}
                              aria-expanded={isExpanded}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-brand hover:underline cursor-pointer"
                            >
                              {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                              <span>{isExpanded ? 'Hide details' : 'What does this do?'}</span>
                            </button>

                            {isExpanded && (
                              <div className="pt-2 border-t border-border/70 space-y-2 text-[11px] text-muted-foreground">
                                <div>
                                  <p className="font-semibold text-foreground mb-1">Inspects</p>
                                  <ul className="space-y-0.5 list-disc pl-4">
                                    {ag.checks.map((item, idx) => (
                                      <li key={idx}>{item}</li>
                                    ))}
                                  </ul>
                                </div>
                                <div>
                                  <p className="font-semibold text-foreground mb-0.5">When you click Apply</p>
                                  <p className="leading-relaxed">{ag.applyBehavior}</p>
                                </div>
                                <p className="text-[10.5px] font-mono text-foreground/80">
                                  Guardrail: {ag.neverDoes}
                                </p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="pt-3 border-t border-border space-y-2">
                      <h3 className="text-xs font-semibold">Recent Agent Proposals ({proposals.length})</h3>
                      {proposals.length === 0 ? (
                        <p className="text-xs text-muted-foreground">No agent proposals yet.</p>
                      ) : (
                        <div className="divide-y divide-border">
                          {proposals.map((p) => {
                            const agentMeta = AGENT_REGISTRY.find((a) => a.id === p.agentId);
                            return (
                              <div key={p.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div>
                                  <p className="font-semibold">{p.title}</p>
                                  <p className="text-[11px] text-muted-foreground">
                                    {agentMeta?.name || p.agentId.replace(/_/g, ' ')} · <span className="uppercase font-mono">{p.status.replace(/_/g, ' ')}</span>
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setActiveProposal(p)}
                                  className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold cursor-pointer"
                                >
                                  Review diff
                                </button>
                              </div>
                            );
                          })}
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
            <button type="button" onClick={() => setInviteOpen(false)} className="h-8 px-3 rounded-lg bg-surface-2 border border-border text-xs cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="h-8 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold cursor-pointer disabled:opacity-50">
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
          setProposals((prev) =>
            prev.map((x) =>
              x.id === proposalId
                ? { ...x, status: 'undone', ...(nextActions ? { actions: nextActions } : {}) }
                : x
            )
          );
          setActiveProposal((prev) =>
            prev ? { ...prev, status: 'undone', ...(nextActions ? { actions: nextActions } : {}) } : null
          );
          showToast('Proposal undone.');
        }}
      />
    </div>
  );
}
