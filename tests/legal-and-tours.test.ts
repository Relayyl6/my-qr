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
    }
  }

  // Modal-driven tools must open their real create modal on Step 1
  for (const id of ['vcard', 'menu', 'shortener', 'wifi', 'mailing'] as TourToolId[]) {
    const first = TOOL_TOURS[id].steps[0];
    assert.equal(first.advanceOnClick, true, `${id} step 1 must auto-advance when user clicks real button`);
    assert.equal(first.autoClickOnNext, true, `${id} step 1 must open real modal on Next`);
  }

  // Overlay must use live blurred 4-panel cutout (never static screenshot oval modal),
  // plus minimize/free-edit mode and 10s snarky auto-resume timer
  const overlaySrc = fs.readFileSync(path.join(root, 'components/ToolWalkthroughOverlay.tsx'), 'utf8');
  assert.match(overlaySrc, /backdrop-blur-\[3px\]/);
  assert.match(overlaySrc, /IDLE_RESUME_MS/);
  assert.match(overlaySrc, /Edit freely/);
  assert.match(overlaySrc, /snarkyBanner/);
  assert.doesNotMatch(overlaySrc, /<ellipse/);

  // Branching choices exist on Business Profiles, vCards, and Wi-Fi
  assert.ok((TOOL_TOURS.menu.steps[1].choices?.length || 0) >= 4, 'menu must branch across 4 presets');
  assert.ok((TOOL_TOURS.vcard.steps[1].choices?.length || 0) >= 3, 'vcard must branch across 3 focuses');
  assert.ok((TOOL_TOURS.wifi.steps[1].choices?.length || 0) >= 3, 'wifi must branch across 3 venues');

  // Deep step coverage across modal tools
  assert.ok(TOOL_TOURS.menu.steps.length >= 8, 'menu tour must walk full modal');
  assert.ok(TOOL_TOURS.vcard.steps.length >= 9, 'vcard tour must walk full modal');
  assert.ok(TOOL_TOURS.shortener.steps.length >= 7, 'shortener tour must walk full modal');
  assert.ok(TOOL_TOURS.wifi.steps.length >= 8, 'wifi tour must walk full modal');
  assert.ok(TOOL_TOURS.mailing.steps.length >= 7, 'mailing tour must walk full modal');

  // Real DOM anchors wired in tool components (MicroSaasHub + extracted microsaas modules)
  const microSaasDir = path.join(root, 'components/microsaas');
  const microSaasFiles = fs.existsSync(microSaasDir)
    ? fs.readdirSync(microSaasDir).filter((f) => f.endsWith('.tsx')).map((f) => path.join(microSaasDir, f))
    : [];
  const microSaas = [
    fs.readFileSync(path.join(root, 'components/MicroSaasHub.tsx'), 'utf8'),
    ...microSaasFiles.map((f) => fs.readFileSync(f, 'utf8')),
  ].join('\n');
  for (const attr of [
    'data-tour="vcard-create-btn"',
    'data-tour="vcard-first-name"',
    'data-tour="vcard-phone"',
    'data-tour="vcard-socials"',
    'data-tour="menu-create-btn"',
    'data-tour="menu-preset"',
    'data-tour="menu-title"',
    'data-tour="menu-subtitle"',
    'data-tour="menu-currency"',
    'data-tour="menu-slug"',
    'data-tour="menu-display"',
    'data-tour="menu-branding"',
    'data-tour="shortener-create-btn"',
    'data-tour="shortener-autodetect"',
    'data-tour="shortener-og"',
    'data-tour="shortener-security"',
    'data-tour="wifi-create-btn"',
    'data-tour="wifi-auth"',
    'data-tour="wifi-location"',
    'data-tour="wifi-slug"',
  ]) {
    assert.ok(microSaas.includes(attr), `MicroSaasHub.tsx missing ${attr}`);
  }

  const mailing = fs.readFileSync(path.join(root, 'components/CustomerMailingListManager.tsx'), 'utf8');
  assert.ok(mailing.includes('data-tour="mailing-create-btn"'));
  assert.ok(mailing.includes('data-tour="mailing-name"'));
  assert.ok(mailing.includes('data-tour="mailing-badge"'));
  assert.ok(mailing.includes('data-tour="mailing-cta"'));
  assert.ok(mailing.includes('data-tour="mailing-headline"'));
  assert.ok(mailing.includes('data-tour="mailing-success"'));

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
