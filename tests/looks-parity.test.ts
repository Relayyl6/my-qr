import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOKS_CATALOG, verifyLookCapabilityParity } from '../lib/looks/catalog';

test('Workstream AD: Appendix D catalog has exact 18 Looks, exact tier counts, and passes capability parity', () => {
  assert.equal(LOOKS_CATALOG.length, 18);
  const storefronts = LOOKS_CATALOG.filter((l) => l.target === 'storefront');
  const vcards = LOOKS_CATALOG.filter((l) => l.target === 'vcard');
  assert.equal(storefronts.length, 10);
  assert.equal(vcards.length, 8);

  // Appendix D exact tier counts:
  // vCard: Free 3, Pro 3, Plus 1, Ultra 1
  assert.equal(vcards.filter((l) => l.minTier === 'free').length, 3);
  assert.equal(vcards.filter((l) => l.minTier === 'pro').length, 3);
  assert.equal(vcards.filter((l) => l.minTier === 'plus').length, 1);
  assert.equal(vcards.filter((l) => l.minTier === 'ultra').length, 1);

  // Storefront: Free 2, Pro 4, Plus 3, Ultra 1
  assert.equal(storefronts.filter((l) => l.minTier === 'free').length, 2);
  assert.equal(storefronts.filter((l) => l.minTier === 'pro').length, 4);
  assert.equal(storefronts.filter((l) => l.minTier === 'plus').length, 3);
  assert.equal(storefronts.filter((l) => l.minTier === 'ultra').length, 1);

  // Exact migration baseline Looks exist
  assert.ok(LOOKS_CATALOG.some((l) => l.id === 'look_classic' && l.name === 'Classic' && l.minTier === 'free'));
  assert.ok(LOOKS_CATALOG.some((l) => l.id === 'look_signature' && l.name === 'Signature' && l.minTier === 'free'));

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
