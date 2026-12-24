import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { TOOL_TOURS, type TourToolId } from '../lib/tours/definitions';

const root = process.cwd();

test('Editorial legal & policy suite ships all 6 pages with shared sticky TOC layout and no stray escapes', () => {
  const pages = [
    'app/privacy/page.tsx',
    'app/terms/page.tsx',
    'app/refund/page.tsx',
    'app/acceptable-use/page.tsx',
    'app/security/page.tsx',
    'app/cookies/page.tsx',
  ];

  for (const rel of pages) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.match(src, /LegalPolicyLayout/, `${rel} must use LegalPolicyLayout`);
    assert.equal(src.includes('\\$'), false, `${rel} must not contain literal \\$ escape`);
  }

  const terms = fs.readFileSync(path.join(root, 'app/terms/page.tsx'), 'utf8');
  assert.match(terms, /30/);
  assert.match(terms, /5-day extension/i);
  assert.match(terms, /90 days/i);
  assert.match(terms, /10-day payment reminder window/i);
  assert.match(terms, /keep/i);

  const refund = fs.readFileSync(path.join(root, 'app/refund/page.tsx'), 'utf8');
  assert.match(refund, /\$4\.99\/mo/);
  assert.match(refund, /\$47\.99\/yr/);
  assert.match(refund, /\$46\.99\/yr/);
  assert.match(refund, /\$3\.92\/mo/);

  const footer = fs.readFileSync(path.join(root, 'components/Footer.tsx'), 'utf8');
  assert.match(footer, /href="\/acceptable-use"/);
  assert.match(footer, /href="\/security"/);
  assert.match(footer, /href="\/cookies"/);
});

test('How it works interactive walkthrough covers every tool and is wired into top bars', () => {
  const expectedIds: TourToolId[] = [
    'all',
    'links',
    'analyst',
    'domains',
    'mailing',
    'vcard',
    'shortener',
    'menu',
    'wifi',
    'namelaunch',
    'pages',
    'analytics',
    'settings',
  ];

  for (const id of expectedIds) {
    const tour = TOOL_TOURS[id];
    assert.ok(tour, `Missing tour for tool: ${id}`);
    assert.ok(tour.steps.length >= 2, `Tour ${id} must have at least 2 steps`);
    for (const step of tour.steps) {
      assert.ok(step.selector.length > 0, `Step ${step.id} needs selector`);
      assert.ok(
        step.screenshot && (step.screenshot.src.startsWith('/tours/') || step.screenshot.src.startsWith('/images/')),
        `Step ${step.id} needs real screenshot path`
      );
      const diskPath = path.join(root, 'public', step.screenshot.src.replace(/^\//, ''));
      assert.ok(fs.existsSync(diskPath), `Missing screenshot asset on disk: ${step.screenshot.src}`);
      assert.ok(fs.statSync(diskPath).size > 10_000, `Screenshot asset appears empty: ${step.screenshot.src}`);
    }
  }

  for (const file of [
    'components/WorkspaceShell.tsx',
    'components/pages/PagesHubClient.tsx',
    'app/analytics/page.tsx',
    'app/settings/page.tsx',
  ]) {
    const src = fs.readFileSync(path.join(root, file), 'utf8');
    assert.match(src, /HowItWorksButton/, `${file} must render HowItWorksButton`);
  }
});
