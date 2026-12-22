import test from 'node:test';
import assert from 'node:assert/strict';
import { can, canRemoveOrDemoteMember } from '../lib/rbac/can';

test('Workstream AG: RBAC can() enforces workspace isolation and role permissions independently of plan tier', () => {
  const owner = { userId: 'u1', workspaceId: 'ws_1', role: 'owner' as const };
  const editor = { userId: 'u2', workspaceId: 'ws_1', role: 'editor' as const };
  const viewer = { userId: 'u3', workspaceId: 'ws_1', role: 'viewer' as const };
  const billing = { userId: 'u4', workspaceId: 'ws_1', role: 'billing_admin' as const };

  assert.equal(can(owner, 'billing:manage', { workspaceId: 'ws_1' }), true);
  // Cross-workspace access must always fail
  assert.equal(can(owner, 'links:read', { workspaceId: 'ws_other' }), false);

  assert.equal(can(editor, 'links:write', { workspaceId: 'ws_1' }), true);
  assert.equal(can(editor, 'billing:manage', { workspaceId: 'ws_1' }), false);

  assert.equal(can(viewer, 'links:read', { workspaceId: 'ws_1' }), true);
  assert.equal(can(viewer, 'links:write', { workspaceId: 'ws_1' }), false);

  assert.equal(can(billing, 'billing:manage', { workspaceId: 'ws_1' }), true);
  assert.equal(can(billing, 'links:write', { workspaceId: 'ws_1' }), false);

  // Sole owner protection
  assert.equal(
    canRemoveOrDemoteMember({ actorRole: 'owner', targetRole: 'owner', ownerCountInWorkspace: 1 }).allowed,
    false
  );
  assert.equal(
    canRemoveOrDemoteMember({ actorRole: 'admin', targetRole: 'owner', ownerCountInWorkspace: 2 }).allowed,
    false
  );
  assert.equal(
    canRemoveOrDemoteMember({ actorRole: 'owner', targetRole: 'editor', ownerCountInWorkspace: 1 }).allowed,
    true
  );
});
