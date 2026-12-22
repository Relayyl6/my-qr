import test from 'node:test';
import assert from 'node:assert/strict';
import { runAnalyticsQuery } from '../lib/analytics/query';

test('Workstream T: runAnalyticsQuery aggregates daily series, devices, countries, and filters by linkId and rangeDays', () => {
  const now = new Date('2026-12-22T12:00:00Z');
  const res = runAnalyticsQuery({
    now,
    rangeDays: 7,
    events: [
      { linkId: 'l1', scannedAt: '2026-12-21T10:00:00Z', country: 'NG', device: 'ios' },
      { linkId: 'l1', scannedAt: '2026-12-21T14:00:00Z', country: 'NG', device: 'android' },
      { linkId: 'l2', scannedAt: '2026-12-20T09:00:00Z', country: 'GB', device: 'desktop' },
      { linkId: 'l1', scannedAt: '2026-11-01T09:00:00Z', country: 'US', device: 'ios' }, // outside 7d window
    ],
  });

  assert.equal(res.totalScans, 3);
  assert.deepEqual(res.dailySeries, [
    { date: '2026-12-20', scans: 1 },
    { date: '2026-12-21', scans: 2 },
  ]);
  assert.equal(res.byCountry[0].country, 'NG');
  assert.equal(res.byCountry[0].scans, 2);

  const scoped = runAnalyticsQuery({
    now,
    rangeDays: 7,
    linkId: 'l2',
    events: [
      { linkId: 'l1', scannedAt: '2026-12-21T10:00:00Z', country: 'NG', device: 'ios' },
      { linkId: 'l2', scannedAt: '2026-12-20T09:00:00Z', country: 'GB', device: 'desktop' },
    ],
  });
  assert.equal(scoped.totalScans, 1);
  assert.equal(scoped.byDevice.desktop, 1);
});
