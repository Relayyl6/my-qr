// lib/rbac/can.ts — Workspace RBAC separated cleanly from plan ENTITLEMENTS (Workstream AG)

export type WorkspaceRole = 'owner' | 'admin' | 'editor' | 'viewer' | 'billing_admin';

export type WorkspacePermission =
  | 'links:read'
  | 'links:write'
  | 'links:delete'
  | 'analytics:read'
  | 'pages:write'
  | 'domains:manage'
  | 'billing:manage'
  | 'members:manage'
  | 'api_keys:manage'
  | 'webhooks:manage'
  | 'audit_log:read';

export interface RbacActor {
  userId: string;
  workspaceId: string;
  role: WorkspaceRole;
}

export interface RbacResource {
  workspaceId: string;
  ownerId?: string;
}

export const ROLE_PERMISSIONS: Record<WorkspaceRole, ReadonlySet<WorkspacePermission>> = {
  owner: new Set<WorkspacePermission>([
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
  ]),
  admin: new Set<WorkspacePermission>([
    'links:read',
    'links:write',
    'links:delete',
    'analytics:read',
    'pages:write',
    'domains:manage',
    'members:manage',
    'api_keys:manage',
    'webhooks:manage',
    'audit_log:read',
  ]),
  editor: new Set<WorkspacePermission>(['links:read', 'links:write', 'analytics:read', 'pages:write']),
  viewer: new Set<WorkspacePermission>(['links:read', 'analytics:read']),
  billing_admin: new Set<WorkspacePermission>(['billing:manage', 'analytics:read', 'audit_log:read']),
};

export function getRolePermissions(role: WorkspaceRole): WorkspacePermission[] {
  return Array.from(ROLE_PERMISSIONS[role] || []);
}

export function scopeToWorkspacePermission(scope: string): WorkspacePermission | null {
  const s = scope.trim().toLowerCase();
  const map: Record<string, WorkspacePermission> = {
    'links:read': 'links:read',
    'links:write': 'links:write',
    'links:delete': 'links:delete',
    'links:archive': 'links:delete',
    'pages:read': 'links:read',
    'pages:write': 'pages:write',
    'pages:publish': 'pages:write',
    'analytics:read': 'analytics:read',
    'domains:read': 'domains:manage',
    'domains:manage': 'domains:manage',
    'billing:manage': 'billing:manage',
    'members:manage': 'members:manage',
    'api_keys:manage': 'api_keys:manage',
    'webhooks:manage': 'webhooks:manage',
    'audit_log:read': 'audit_log:read',
    'imports:read': 'links:read',
    'imports:apply': 'links:write',
    'proposals:read': 'links:read',
    'proposals:apply': 'links:write',
  };
  return map[s] ?? null;
}

export function can(
  actor: RbacActor | null | undefined,
  permission: WorkspacePermission,
  resource?: RbacResource
): boolean {
  if (!actor) return false;
  if (resource && resource.workspaceId !== actor.workspaceId) {
    return false;
  }
  return ROLE_PERMISSIONS[actor.role]?.has(permission) ?? false;
}

export function canRemoveOrDemoteMember(params: {
  actorRole: WorkspaceRole;
  targetRole: WorkspaceRole;
  ownerCountInWorkspace: number;
}): { allowed: boolean; reason?: string } {
  if (params.actorRole !== 'owner' && params.actorRole !== 'admin') {
    return { allowed: false, reason: 'Only workspace owners or admins can manage members.' };
  }
  if (params.targetRole === 'owner' && params.actorRole !== 'owner') {
    return { allowed: false, reason: 'Admins cannot modify workspace owners.' };
  }
  if (params.targetRole === 'owner' && params.ownerCountInWorkspace <= 1) {
    return { allowed: false, reason: 'Workspace must always have at least one owner.' };
  }
  return { allowed: true };
}
