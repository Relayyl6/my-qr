import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOKS_CATALOG, verifyLookCapabilityParity } from '../lib/looks/catalog';

test('Workstream AD: catalog includes all 18 Looks and every Look passes strict capability parity', () => {
  assert.equal(LOOKS_CATALOG.length, 18);
  const storefronts = LOOKS_CATALOG.filter((l) => l.target === 'storefront');
  const vcards = LOOKS_CATALOG.filter((l) => l.target === 'vcard');
  assert.equal(storefronts.length, 10);
  assert.equal(vcards.length, 8);

  const ids = new Set(LOOKS_CATALOG.map((l) => l.id));
  assert.equal(ids.size, 18, 'Look IDs must be unique');

  for (const look of LOOKS_CATALOG) {
    const check = verifyLookCapabilityParity(look);
    assert.equal(
      check.ok,
      true,
      `Look ${look.id} failed capability parity: missing ${check.missing.join(', ')}`
    );
  }
});
