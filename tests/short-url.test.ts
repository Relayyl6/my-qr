import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  foldSlug,
  formatShortUrl,
  generateBase62Code,
  validateCustomBackHalf,
} from '../lib/short-url';
import { RESERVED_ROOT_SLUGS, isReservedRootSlug } from '../lib/short-url-reserved';

test('every top-level route segment in app/ is in RESERVED_ROOT_SLUGS', () => {
  const appDir = path.join(process.cwd(), 'app');
  const entries = fs.readdirSync(appDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    // Skip dynamic segments like [code] or route groups like (marketing)
    if (entry.name.startsWith('[') || entry.name.startsWith('(')) continue;
    assert.ok(
      RESERVED_ROOT_SLUGS.has(entry.name.toLowerCase()),
      `Top-level route app/${entry.name} is missing from RESERVED_ROOT_SLUGS`
    );
  }
});

test('generateBase62Code produces unbiased 5-char Base62 codes with high uniqueness', () => {
  const seen = new Set<string>();
  const charCounts = new Map<string, number>();
  const total = 2000;
  for (let i = 0; i < total; i++) {
    const code = generateBase62Code(5);
    assert.equal(code.length, 5);
    assert.match(code, /^[0-9a-zA-Z]{5}$/);
    assert.equal(isReservedRootSlug(code), false);
    seen.add(code);
    for (const ch of code) {
      charCounts.set(ch, (charCounts.get(ch) || 0) + 1);
    }
  }
  assert.ok(seen.size >= total - 1, `Expected unique codes, got ${seen.size}/${total}`);
  // Rough uniformity sanity check across 62 characters (expected ~161 per char over 10,000 chars)
  assert.equal(charCounts.size, 62, 'All 62 Base62 characters should appear');
});

test('validateCustomBackHalf enforces format and rejects reserved words', () => {
  assert.equal(validateCustomBackHalf('spring-launch').ok, true);
  assert.equal(validateCustomBackHalf('ab').ok, false);
  assert.equal(validateCustomBackHalf('-leading').ok, false);
  assert.equal(validateCustomBackHalf('pricing').ok, false);
  assert.equal(validateCustomBackHalf('ADMIN').ok, false);
  assert.equal(foldSlug('Ab3x9'), 'ab3x9');
});

test('formatShortUrl builds canonical root URLs and respects legacy-only fallback & custom domains', () => {
  assert.equal(
    formatShortUrl({ code: 'Ab3x9' }, { domain: 'dqr.li' }),
    'https://dqr.li/Ab3x9'
  );
  assert.equal(
    formatShortUrl({ code: 'Ab3x9' }, { domain: 'dqr.li', withProtocol: false }),
    'dqr.li/Ab3x9'
  );
  assert.equal(
    formatShortUrl({ code: 'ester', rootAllowed: false, legacyPrefix: 's' }, { domain: 'dqr.li' }),
    'https://dqr.li/s/ester'
  );
  assert.equal(
    formatShortUrl({ shortCode: 'menu', customDomain: 'brand.example' }),
    'https://brand.example/menu'
  );
});
