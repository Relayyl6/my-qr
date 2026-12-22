import test from 'node:test';
import assert from 'node:assert/strict';
import { exportBulkResultsCsv, validateBulkLinkRows } from '../lib/import/registry';

test('Workstream M: validateBulkLinkRows validates URLs, reserved/duplicate back-halves, and exports injection-safe CSV', () => {
  const summary = validateBulkLinkRows(
    [
      { rowNumber: 1, destinationUrl: 'https://shop.example.com/a', label: 'Store A', customBackHalf: 'store-a' },
      { rowNumber: 2, destinationUrl: 'https://shop.example.com/b', label: 'Store B', customBackHalf: 'store-a' },
      { rowNumber: 3, destinationUrl: 'javascript:alert(1)', label: 'Bad Link' },
      { rowNumber: 4, destinationUrl: 'https://shop.example.com/c', customBackHalf: 'pricing' },
    ],
    new Set(['taken-code'])
  );

  assert.equal(summary.total, 4);
  assert.equal(summary.validCount, 1);
  assert.equal(summary.invalidCount, 3);
  assert.deepEqual(summary.duplicateBackHalves, ['store-a']);
  assert.equal(summary.rows[0].ok, true);
  assert.equal(summary.rows[3].ok, false);

  const csv = exportBulkResultsCsv([
    { label: '=HYPERLINK("evil")', shortUrl: 'https://dynamicqr.co/store-a', destinationUrl: 'https://shop.example.com/a', status: 'created' },
  ]);
  assert.ok(csv.includes("'=HYPERLINK"));
});
