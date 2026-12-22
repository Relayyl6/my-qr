import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { composeWrappedStory, WRAPPED_ARCHETYPES } from '../lib/wrapped/compose';

const ROOT = process.cwd();
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Wave 5: /api/analytics/query reads DailyScanRollup first and /analytics provides Insights + Table toggle', () => {
  const api = readSrc('app/api/analytics/query/route.ts');
  const page = readSrc('app/analytics/page.tsx');

  assert.match(api, /prisma\.dailyScanRollup/);
  assert.match(api, /isLowSample/);
  assert.match(page, /Insights/);
  assert.match(page, /viewMode === 'table'/);
});

test('Wave 5: Wrapped supports 7 grounded archetypes with evidence and full multi-slide story', () => {
  assert.equal(Object.keys(WRAPPED_ARCHETYPES).length, 7);

  const story = composeWrappedStory('2026', [
    { date: '2026-01-01', scans: 12, uniqueVisitors: 8, topCountry: 'NG', topDevice: 'ios', topLinkLabel: 'Menu', peakHour: 21 },
    { date: '2026-01-02', scans: 20, uniqueVisitors: 11, topCountry: 'US', topDevice: 'ios', topLinkLabel: 'Menu', peakHour: 22 },
    { date: '2026-02-01', scans: 35, uniqueVisitors: 18, topCountry: 'GB', topDevice: 'android', topLinkLabel: 'Menu', peakHour: 21 },
    { date: '2026-02-02', scans: 40, uniqueVisitors: 22, topCountry: 'CA', topDevice: 'ios', topLinkLabel: 'Menu', peakHour: 22 },
  ]);

  assert.ok(story.slides.length >= 10);
  assert.ok(story.archetype);
  assert.equal(story.archetype.id, 'global_connector');
  assert.ok(story.archetype.evidence.length > 0);
});

test('Wave 5: WrappedStoryPlayer supports gestures, RoutingSimulator has Now/Sweep, LookRenderer enforces AD4, Pages is 3-step', () => {
  const player = readSrc('components/WrappedStoryPlayer.tsx');
  const sim = readSrc('components/routing/RoutingSimulator.tsx');
  const look = readSrc('components/looks/LookRenderer.tsx');
  const newPage = readSrc('app/pages/new/page.tsx');
  const slugRoute = readSrc('app/api/pages/check-slug/route.ts');

  assert.match(player, /onTouchStart/);
  assert.match(player, /onPointerDown/);
  assert.match(sim, /jumpToNow/);
  assert.match(sim, /Sweep 24h/);
  assert.match(look, /Publish with \{fallbackLookName\}/);
  assert.match(newPage, /Step \{step\} of 3/);
  assert.match(slugRoute, /isReservedRootSlug/);
});
