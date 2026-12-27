'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp, Copy, RefreshCw, Search, X } from 'lucide-react';
import type { ActorTier } from '@/lib/entitlements';
import { ROLE_PERMISSIONS, type WorkspacePermission, type WorkspaceRole } from '@/lib/rbac/can';
import { escapeCsvCell } from '@/lib/url/validateAndTrack';
import type { ActivityEntry, MemberRow, PendingInvite, PlanPreview, UsageSummary } from './types';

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

const PERMISSION_MATRIX = MATRIX_PERMISSIONS.map((permission) => ({
  permission,
  owner: ROLE_PERMISSIONS.owner.has(permission),
  admin: ROLE_PERMISSIONS.admin.has(permission),
  editor: ROLE_PERMISSIONS.editor.has(permission),
  viewer: ROLE_PERMISSIONS.viewer.has(permission),
  billing_admin: ROLE_PERMISSIONS.billing_admin.has(permission),
}));

export function MembersTab({
  members,
  setMembers,
  invites,
  setInvites,
  seatsUsed,
  setSeatsUsed,
  seatLimit,
  seatsFull,
  tierKey,
  role,
  canManageMembers,
  memberSearch,
  setMemberSearch,
  freshInviteUrl,
  setFreshInviteUrl,
  setInviteOpen,
  handleResendInvite,
  copySecretText,
  setError,
  showToast,
}: {
  members: MemberRow[];
  setMembers: React.Dispatch<React.SetStateAction<MemberRow[]>>;
  invites: PendingInvite[];
  setInvites: React.Dispatch<React.SetStateAction<PendingInvite[]>>;
  seatsUsed: number;
  setSeatsUsed: React.Dispatch<React.SetStateAction<number>>;
  seatLimit: number;
  seatsFull: boolean;
  tierKey: ActorTier;
  role: WorkspaceRole;
  canManageMembers: boolean;
  memberSearch: string;
  setMemberSearch: (v: string) => void;
  freshInviteUrl: string | null;
  setFreshInviteUrl: (v: string | null) => void;
  setInviteOpen: (v: boolean) => void;
  handleResendInvite: (id: string) => Promise<void>;
  copySecretText: (text: string, label: string) => Promise<void>;
  setError: (msg: string | null) => void;
  showToast: (msg: string) => void;
}) {
  const [showMatrix, setShowMatrix] = useState(false);

  return (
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
            {members.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-6 text-center text-xs text-muted-foreground">
                  No members match your search.
                </td>
              </tr>
            ) : members.map((m) => (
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
                        try {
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
                        } catch {
                          setError('Network error while updating role.');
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
                        try {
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
                        } catch {
                          setError('Network error while removing member.');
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
              <span>
                {inv.email} <span className="font-mono text-[10.5px] uppercase text-muted-foreground">({inv.role})</span>
                {inv.expiresAt && (
                  <span className="ml-2 text-[10.5px] text-muted-foreground">
                    · Expires {new Date(inv.expiresAt).toLocaleDateString()}
                  </span>
                )}
              </span>
              {canManageMembers && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleResendInvite(inv.id)}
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
  );
}

export function ActivityTab({
  activity,
  retentionDays,
  tierKey,
  activityActorFilter,
  setActivityActorFilter,
  csvExportAllowed,
  tabNoticeError,
}: {
  activity: ActivityEntry[];
  retentionDays: number;
  tierKey: ActorTier;
  activityActorFilter: 'all' | 'user' | 'agent' | 'api_key';
  setActivityActorFilter: (v: 'all' | 'user' | 'agent' | 'api_key') => void;
  csvExportAllowed: boolean;
  tabNoticeError: string | null;
}) {
  return (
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
  );
}

export function BillingTab({
  tierKey,
  usageSummary,
  planPreview,
  canManageBilling,
  setError,
}: {
  tierKey: ActorTier;
  usageSummary: UsageSummary | null;
  planPreview: PlanPreview | null;
  canManageBilling: boolean;
  setError: (msg: string | null) => void;
}) {
  const [openingPortal, setOpeningPortal] = useState(false);

  return (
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
          scansMonthly: 0,
          aiUsedUsd: 0,
          aiRemainingUsd: planPreview!.limits!.aiBudgetUsd,
          limits: {
            ...planPreview!.limits!,
            scansMonthly: null as number | null,
          },
        };
        const aiLimit = Math.max(0.01, u.limits.aiBudgetUsd || 0);
        const aiUsed = Math.max(0, u.aiUsedUsd ?? 0);
        const aiRemaining = Math.max(0, u.aiRemainingUsd ?? aiLimit - aiUsed);
        const aiPct = Math.min(100, Math.round((aiUsed / aiLimit) * 100));
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-lg bg-surface-2 border border-border p-3">
                <p className="text-[10px] font-mono uppercase text-muted-foreground">Active Links</p>
                <p className="text-sm font-bold mt-0.5 tabular-nums">
                  {u.links} / {u.limits.links ?? 'Unlimited'}
                </p>
              </div>
              <div className="rounded-lg bg-surface-2 border border-border p-3">
                <p className="text-[10px] font-mono uppercase text-muted-foreground">Custom Domains</p>
                <p className="text-sm font-bold mt-0.5 tabular-nums">
                  {u.customDomains} / {u.limits.customDomains ?? 'Unlimited'}
                </p>
              </div>
              <div className="rounded-lg bg-surface-2 border border-border p-3">
                <p className="text-[10px] font-mono uppercase text-muted-foreground">Pages</p>
                <p className="text-sm font-bold mt-0.5 tabular-nums">
                  {u.pages} / {u.limits.pages ?? 'Unlimited'}
                </p>
              </div>
              <div className="rounded-lg bg-surface-2 border border-border p-3">
                <p className="text-[10px] font-mono uppercase text-muted-foreground">Seats</p>
                <p className="text-sm font-bold mt-0.5 tabular-nums">
                  {u.seats} / {u.limits.seats}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-lg bg-surface-2 border border-border p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-mono uppercase text-muted-foreground">AI Spend (This Month)</p>
                  <span className="text-[10.5px] font-mono text-muted-foreground tabular-nums">
                    {aiPct}% used
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-bold tabular-nums">
                    ${aiUsed.toFixed(aiUsed > 0 && aiUsed < 0.01 ? 4 : 2)}{' '}
                    <span className="text-xs font-normal text-muted-foreground">
                      / ${u.limits.aiBudgetUsd.toFixed(2)}
                    </span>
                  </p>
                  <span className="text-[11px] font-mono text-brand tabular-nums">
                    ${aiRemaining.toFixed(2)} left
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-surface-3 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      aiPct >= 90 ? 'bg-destructive' : aiPct >= 70 ? 'bg-amber-500' : 'bg-brand'
                    }`}
                    style={{ width: `${aiPct}%` }}
                  />
                </div>
              </div>

              <div className="rounded-lg bg-surface-2 border border-border p-3 space-y-1.5">
                <p className="text-[10px] font-mono uppercase text-muted-foreground">Scans This Month</p>
                <p className="text-sm font-bold tabular-nums">
                  {(u.scansMonthly ?? 0).toLocaleString()}{' '}
                  <span className="text-xs font-normal text-muted-foreground">
                    / {u.limits.scansMonthly != null ? u.limits.scansMonthly.toLocaleString() : 'Unlimited'}
                  </span>
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Includes QR scans &amp; short-link redirects across active links.
                </p>
              </div>
            </div>
          </div>
        );
      })()}

      {planPreview && tierKey !== 'free' && (
        <div className="rounded-lg bg-surface-2 border border-border p-3 text-xs space-y-1">
          <p className="font-semibold text-foreground">Downgrade protection preview</p>
          <p className="text-muted-foreground text-[11px]">
            Switching to Free includes a <strong>{planPreview.graceDays}-day grace window</strong>. Over-limit items:{' '}
            {planPreview.overLimits.links} links, {planPreview.overLimits.customDomains} custom domains,{' '}
            {planPreview.overLimits.pages} pages.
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
  );
}
