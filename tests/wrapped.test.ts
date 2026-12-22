import test from 'node:test';
import assert from 'node:assert/strict';
import { composeWrappedStory } from '../lib/wrapped/compose';

test('Workstream J: composeWrappedStory skips empty metrics and builds deterministic story slides from rollups', () => {
  const empty = composeWrappedStory('2026', []);
  assert.equal(empty.totalScans, 0);
  assert.equal(empty.slides.length, 1);
  assert.equal(empty.slides[0].kind, 'intro');

  const full = composeWrappedStory('2026', [
    { date: '2026-11-01', scans: 120, uniqueVisitors: 95, topCountry: 'NG', topLinkLabel: 'Menu QR' },
    { date: '2026-11-02', scans: 380, uniqueVisitors: 310, topCountry: 'NG', topLinkLabel: 'Black Friday Poster' },
    { date: '2026-11-03', scans: 100, uniqueVisitors: 80, topCountry: 'GB', topLinkLabel: 'Menu QR' },
  ]);

  assert.equal(full.totalScans, 600);
  const kinds = full.slides.map((s) => s.kind);
  assert.deepEqual(
    kinds,
    ['intro', 'total_scans', 'peak_day', 'top_link', 'top_country', 'repeat_rate', 'streak', 'archetype', 'outro']
  );
  const peakSlide = full.slides.find((s) => s.kind === 'peak_day');
  const countrySlide = full.slides.find((s) => s.kind === 'top_country');
  assert.ok(peakSlide?.headline.includes('2026-11-02'));
  assert.ok(countrySlide?.headline.includes('NG'));
});
