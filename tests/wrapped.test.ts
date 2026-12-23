import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  composeWrappedStory,
  resolveWrappedTheme,
  WRAPPED_THEMES,
} from '../lib/wrapped/compose';
import {
  applyEmailFindReplace,
  compileRichEmailBody,
  interpolateMergeTags,
  validateEmailTemplate,
} from '../lib/email/format';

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
  const topLinkSlide = full.slides.find((s) => s.kind === 'top_link');
  assert.ok(peakSlide?.headline.includes('2026-11-02'));
  assert.ok(countrySlide?.headline.includes('NG'));
  assert.ok(Array.isArray(topLinkSlide?.chartBars) && topLinkSlide!.chartBars!.length >= 2);
});

test('Wrapped Studio themes, library routes, and share-card exporter are wired', () => {
  assert.ok(Object.keys(WRAPPED_THEMES).length >= 6);
  const resolved = resolveWrappedTheme({
    themeId: 'spotify_acid',
    pattern: 'waves',
    typography: 'editorial',
    customAccent: '#FF5500',
    brandName: 'Acme QR',
  });
  assert.equal(resolved.config.themeId, 'spotify_acid');
  assert.equal(resolved.preset.accent, '#FF5500');
  assert.equal(resolved.config.brandName, 'Acme QR');

  const invalidAccent = resolveWrappedTheme({ customAccent: 'not-a-hex' });
  assert.equal(invalidAccent.config.customAccent, undefined);

  const exportSrc = fs.readFileSync(path.join(process.cwd(), 'lib/wrapped/exportCard.ts'), 'utf8');
  assert.ok(exportSrc.includes('story_9_16'));
  assert.ok(exportSrc.includes('square_1_1'));
  assert.ok(exportSrc.includes('exportWrappedStoryCsv'));
  assert.ok(fs.existsSync(path.join(process.cwd(), 'app/api/wrapped/documents/route.ts')));
  assert.ok(fs.existsSync(path.join(process.cwd(), 'app/api/wrapped/documents/[id]/route.ts')));
});

test('Email regex formatter compiles lists, markdown inline styles, merge fallbacks, and validates tags', () => {
  const html = compileRichEmailBody(
    '## Big Release\n\nHello **Team**\n• Item one\n• Item two\n1. Step A\n2. Step B\n> Note here\n---\nVisit [DynamicQR](https://dynamicqr.co)'
  );
  assert.ok(html.includes('<h2 '));
  assert.ok(html.includes('<strong>Team</strong>'));
  assert.ok(html.includes('<ul '));
  assert.ok(html.includes('<ol '));
  assert.ok(html.includes('<blockquote '));
  assert.ok(html.includes('<hr '));
  assert.ok(html.includes('href="https://dynamicqr.co/"'));

  assert.equal(
    interpolateMergeTags('Hi {{ first_name | friend }}, welcome to {{list_name}}!', {
      first_name: '',
      list_name: 'VIP <Club>',
    }),
    'Hi friend, welcome to VIP &lt;Club&gt;!'
  );

  const bad = validateEmailTemplate('Hi {{first_name', 'Click <a href="javascript:alert(1)">x</a> {{nope}}');
  assert.equal(bad.valid, false);
  assert.ok(bad.unknownTags.includes('nope'));
  assert.ok(bad.warnings.length >= 3);

  const replaced = applyEmailFindReplace({
    source: 'Offer 2025 and 2025-Q4',
    find: '\\b2025\\b',
    replace: '2026',
    useRegex: true,
    caseSensitive: false,
  });
  assert.equal(replaced.matchCount, 2);
  assert.equal(replaced.result, 'Offer 2026 and 2026-Q4');
});
