export type SettingsSection =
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

export const API_KEY_SCOPE_OPTIONS = [
  'links:read',
  'links:write',
  'links:delete',
  'analytics:read',
  'pages:read',
  'pages:write',
  'domains:manage',
  'webhooks:manage',
] as const;

export const WEBHOOK_EVENT_OPTIONS = [
  'link.created',
  'link.updated',
  'link.deleted',
  'link.scan_batch',
  'page.published',
  'lead.captured',
  'domain.verified',
] as const;

export const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  fr: 'Français',
  es: 'Español',
  pt: 'Português',
  de: 'Deutsch',
  ar: 'العربية',
};

export interface ProfileData {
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

export interface WorkspaceData {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  defaultDomainId: string | null;
  agentInstructions: string | null;
  deletionRequestedAt?: string | null;
}

export interface MemberRow {
  id: string;
  name: string;
  email: string;
  role: string;
  twoFactorEnabled: boolean;
  lastActiveAt: string;
  joinedAt: string;
}

export interface PendingInvite {
  id: string;
  email: string;
  role: string;
  expiresAt: string;
}

export interface ActivityEntry {
  id: string;
  actorType: string;
  displayActor: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  createdAt: string;
}

export interface ImportJobRow {
  id: string;
  kind: string;
  mode: string;
  status: string;
  totalRows: number;
  createdCount: number;
  failedCount: number;
  createdAt: string;
}

export interface UsageSummary {
  links: number;
  pages: number;
  customDomains: number;
  seats: number;
  scansMonthly?: number;
  aiUsedUsd?: number;
  aiRemainingUsd?: number;
  limits: {
    links: number | null;
    customDomains: number | null;
    pages: number | null;
    seats: number;
    scansMonthly?: number | null;
    aiBudgetUsd: number;
  };
}

export interface PlanPreview {
  fromTier: string;
  toTier: string;
  graceDays: number;
  overLimits: { links: number; customDomains: number; pages: number; seats?: number };
  usage?: { links: number; customDomains: number; pages: number; seats?: number };
  limits?: {
    links: number | null;
    customDomains: number | null;
    pages: number | null;
    seats: number;
    aiBudgetUsd: number;
  };
}

export interface SessionEntry {
  id: string;
  deviceLabel: string;
  isCurrent?: boolean;
  ipHash?: string | null;
  lastActiveAt: string;
  createdAt?: string;
  expiresAt: string;
}

export interface SecurityOverview {
  totpEnabled: boolean;
  recoveryCodesRemaining?: number;
  activeSessions: number;
  activeApiKeys: number;
  activeWebhooks: number;
  lastLoginAt: string | null;
  accountCreatedAt: string | null;
}

export interface ApiKeyRow {
  id: string;
  name: string;
  environment: string;
  prefix: string;
  scopes: string[];
  revokedAt: string | null;
  lastUsedAt: string | null;
}

export interface WebhookRow {
  id: string;
  url: string;
  description?: string | null;
  events: string[];
  enabled: boolean;
  consecutive_failures?: number;
  disabled_reason?: string | null;
  secret_overlap_ends_at?: string | null;
}

export interface WebhookDeliveryRow {
  id: string;
  event_type?: string;
  eventType?: string;
  status: string;
  last_status_code?: number | null;
  httpStatus?: number | null;
  created_at?: string;
  createdAt?: string;
}
