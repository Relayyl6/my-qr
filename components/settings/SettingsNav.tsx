'use client';

import React from 'react';
import {
  Activity,
  Bell,
  Bot,
  Building2,
  CreditCard,
  FileSpreadsheet,
  Key,
  Lock,
  Shield,
  User,
  Users,
  Webhook,
} from 'lucide-react';
import type { SettingsSection } from './types';

export const SETTINGS_NAV_GROUPS: Array<{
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

export const VALID_SETTINGS_SECTIONS: SettingsSection[] = SETTINGS_NAV_GROUPS.flatMap((g) =>
  g.items.map((item) => item.id)
);

export function SettingsMobileTabs({
  section,
  onSelect,
}: {
  section: SettingsSection;
  onSelect: (next: SettingsSection) => void;
}) {
  return (
    <div
      className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-1"
      role="tablist"
      aria-label="Settings sections"
    >
      {SETTINGS_NAV_GROUPS.flatMap((g) => g.items).map((item) => {
        const active = section === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            aria-current={active ? 'page' : undefined}
            onClick={() => onSelect(item.id)}
            className={`h-8 px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border inline-flex items-center gap-1.5 cursor-pointer ${
              active
                ? 'bg-brand/15 text-brand border-brand/25 font-semibold'
                : 'bg-surface-1 text-muted-foreground border-border'
            }`}
          >
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function SettingsSidebarNav({
  section,
  onSelect,
}: {
  section: SettingsSection;
  onSelect: (next: SettingsSection) => void;
}) {
  return (
    <nav
      className="hidden lg:block space-y-3.5 lg:sticky lg:top-4 lg:self-start lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto lg:pr-1"
      aria-label="Settings navigation"
    >
      {SETTINGS_NAV_GROUPS.map((group) => (
        <div key={group.label} className="space-y-0.5">
          <p className="px-2.5 text-[10px] font-mono uppercase tracking-wider text-muted-foreground/80 font-semibold">
            {group.label}
          </p>
          {group.items.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelect(item.id)}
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
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
