'use client';

import React, { useState } from 'react';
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
} from 'lucide-react';
import { AGENT_REGISTRY } from '@/lib/agents/proposals';

type SettingsSection = 'profile' | 'billing' | 'members' | 'security' | 'activity' | 'api' | 'webhooks' | 'agents';

const NAV_GROUPS: Array<{
  label: string;
  items: Array<{ id: SettingsSection; label: string; icon: React.ComponentType<{ className?: string }> }>;
}> = [
  {
    label: 'Personal',
    items: [{ id: 'profile', label: 'Profile & Timezone', icon: User }],
  },
  {
    label: 'Workspace',
    items: [
      { id: 'billing', label: 'Billing & Usage', icon: CreditCard },
      { id: 'members', label: 'Members & Roles', icon: Users },
      { id: 'security', label: 'Security', icon: Shield },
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

export default function SettingsPage() {
  const [section, setSection] = useState<SettingsSection>('api');

  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-6 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex items-center justify-between gap-3 pb-4 border-b border-border">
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
            <span>View API docs</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Secondary Nav */}
          <nav className="lg:col-span-3 space-y-5" aria-label="Settings navigation">
            {NAV_GROUPS.map((group) => (
              <div key={group.label} className="space-y-1">
                <p className="px-3 text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  {group.label}
                </p>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSection(item.id)}
                      className={`w-full min-h-[44px] px-3 rounded-xl text-sm font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-brand/15 text-brand border border-brand/25'
                          : 'text-muted-foreground hover:text-foreground hover:bg-surface-2'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Content Column */}
          <main className="lg:col-span-9 space-y-6">
            {section === 'api' && (
              <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">API Access Tokens &amp; OAuth Apps</h2>
                    <p className="text-sm text-muted-foreground">
                      Tokens use <code className="font-mono">dqr_live_</code> and{' '}
                      <code className="font-mono">dqr_test_</code> prefixes, are shown once, and
                      enforce both RBAC roles and plan entitlements.
                    </p>
                  </div>
                  <a
                    href="/api/v1/openapi.json"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-2"
                  >
                    <span>OpenAPI 3.1 Spec</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <div className="p-4 rounded-xl bg-surface-2 border border-border text-sm text-muted-foreground">
                  No personal API tokens generated yet. Live API keys are included on Ultra; sandbox
                  keys are available on Plus and Ultra.
                </div>
              </section>
            )}

            {section === 'members' && (
              <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-4">
                <h2 className="text-lg font-bold">Workspace Roles &amp; Permissions</h2>
                <p className="text-sm text-muted-foreground">
                  Role authorization (<code className="font-mono">can()</code>) is enforced
                  independently of plan entitlements.
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border text-xs font-mono uppercase text-muted-foreground">
                        <th className="py-2 pr-4">Role</th>
                        <th className="py-2 pr-4">Links &amp; Pages</th>
                        <th className="py-2 pr-4">Billing</th>
                        <th className="py-2">API &amp; Members</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      <tr>
                        <td className="py-2.5 pr-4 font-semibold">Owner</td>
                        <td className="py-2.5 pr-4">Full</td>
                        <td className="py-2.5 pr-4">Full</td>
                        <td className="py-2.5">Full (sole owner protected)</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 pr-4 font-semibold">Admin</td>
                        <td className="py-2.5 pr-4">Full</td>
                        <td className="py-2.5 pr-4">Read</td>
                        <td className="py-2.5">Manage non-owners &amp; keys</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 pr-4 font-semibold">Editor</td>
                        <td className="py-2.5 pr-4">Create &amp; Edit</td>
                        <td className="py-2.5 pr-4">None</td>
                        <td className="py-2.5">None</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 pr-4 font-semibold">Viewer</td>
                        <td className="py-2.5 pr-4">Read-only</td>
                        <td className="py-2.5 pr-4">None</td>
                        <td className="py-2.5">None</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {section === 'agents' && (
              <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-4">
                <h2 className="text-lg font-bold">In-App Agents (Proposal-Based)</h2>
                <p className="text-sm text-muted-foreground">
                  Write agents never mutate data silently. Every action creates a reviewable
                  proposal with an undo snapshot.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {AGENT_REGISTRY.map((agent) => (
                    <div
                      key={agent.id}
                      className="p-3.5 rounded-xl bg-surface-2 border border-border flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-sm font-semibold">{agent.name}</p>
                        <p className="text-xs font-mono text-muted-foreground">{agent.id}</p>
                      </div>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-brand/15 text-brand">
                        {agent.readOnly ? 'Read-only' : 'Proposals + Undo'}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {section === 'billing' && (
              <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-4">
                <h2 className="text-lg font-bold">Billing &amp; Plan Usage</h2>
                <p className="text-sm text-muted-foreground">
                  Manage subscriptions, view 30-day downgrade grace windows, and review capped
                  resource usage. Unlimited resources never display artificial caps.
                </p>
                <Link
                  href="/pricing"
                  className="min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-2"
                >
                  <span>Compare Plans &amp; Upgrade</span>
                </Link>
              </section>
            )}

            {(section === 'profile' || section === 'security' || section === 'activity' || section === 'webhooks') && (
              <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-3">
                <h2 className="text-lg font-bold capitalize">{section}</h2>
                <p className="text-sm text-muted-foreground">
                  Default workspace timezone: <strong className="text-foreground">Africa/Lagos</strong>.
                  All transactional billing, security, trial, and downgrade notices remain active.
                </p>
              </section>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
