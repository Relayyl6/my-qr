import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const GUARDED_FILES = [
  'components/QrCodeCard.tsx',
  'components/LinkList.tsx',
  'components/AdminPlatformMailingList.tsx',
  'components/CustomerMailingListManager.tsx',
];

test('Workstream R3: guarded list/QR components use formatShortUrl() instead of legacy /id/ or /s/ string concatenation', () => {
  for (const rel of GUARDED_FILES) {
    const content = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
    assert.equal(
      /\/(?:id|s)\/\$\{/.test(content),
      false,
      `Found legacy /id/ or /s/ string concatenation in ${rel} — use formatShortUrl()`
    );
  }
});

test('Workstream G: mailing list previewers contain zero dangerouslySetInnerHTML sinks', () => {
  for (const rel of [
    'components/AdminPlatformMailingList.tsx',
    'components/CustomerMailingListManager.tsx',
  ]) {
    const content = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
    assert.equal(
      content.includes('dangerouslySetInnerHTML'),
      false,
      `Found unsafe dangerouslySetInnerHTML sink in ${rel} — use sandboxed <iframe sandbox="">`
    );
  }
});
