import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AGENT_REGISTRY,
  applyProposal,
  createProposal,
  undoProposal,
} from '../lib/agents/proposals';

test('Workstream AE: all 8 agents are registered and write proposals support expiry, apply, and reversible undo', () => {
  assert.equal(AGENT_REGISTRY.length, 8);
  assert.ok(AGENT_REGISTRY.every((a) => a.requiresProposalForWrites));

  const t0 = new Date('2026-12-22T12:00:00Z');
  const prop = createProposal({
    id: 'prop_1',
    agentId: 'routing_composer',
    summary: 'Add weekend brunch routing rule',
    targetResource: 'link:abc12',
    before: { rules: [] },
    after: { rules: [{ id: 'brunch', destination: 'https://bistro.ng/brunch' }] },
    ttlMinutes: 15,
    now: t0,
  });

  // Expired proposal cannot be applied
  const late = applyProposal(prop, new Date(t0.getTime() + 20 * 60_000));
  assert.equal(late.ok, false);

  // Valid apply
  const applied = applyProposal(prop, new Date(t0.getTime() + 5 * 60_000));
  assert.equal(applied.ok, true);
  if (applied.ok) {
    assert.equal(applied.proposal.status, 'applied');

    // Undo restores exact `before` snapshot
    const undone = undoProposal(applied.proposal, new Date(t0.getTime() + 6 * 60_000));
    assert.equal(undone.ok, true);
    if (undone.ok) {
      assert.equal(undone.proposal.status, 'undone');
      assert.deepEqual(undone.restoreState, { rules: [] });
    }
  }
});
