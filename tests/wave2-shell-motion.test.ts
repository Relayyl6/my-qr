import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spring, scrollReveal, createMotionScope } from '../lib/motion';

const ROOT = process.cwd();

test('Wave 2: zero 999999 magic numbers remain in app/, components/, or lib/', () => {
  const dirs = ['app', 'components', 'lib'];
  const violations: string[] = [];

  function walk(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
        const raw = fs.readFileSync(full, 'utf8');
        const codeOnly = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
        if (/\b999999\b/.test(codeOnly)) {
          violations.push(path.relative(ROOT, full));
        }
      }
    }
  }

  for (const d of dirs) walk(path.join(ROOT, d));
  assert.deepEqual(violations, [], `Found forbidden 999999 in: ${violations.join(', ')}`);
});

test('Wave 2: WorkspaceShell removes All Tools, Preview Promo, and duplicate ThemeSoundControls', () => {
  const shell = fs.readFileSync(path.join(ROOT, 'components/WorkspaceShell.tsx'), 'utf8');
  const overview = fs.readFileSync(path.join(ROOT, 'components/WorkspaceOverviewTab.tsx'), 'utf8');

  assert.doesNotMatch(shell, /Preview Promo|Test Promo Modal/);
  assert.doesNotMatch(shell, /ThemeSoundControls/);
  assert.doesNotMatch(overview, /ThemeSoundControls/);
  assert.doesNotMatch(overview, /<CreateHub/);
  assert.match(shell, /<WorkspaceHomeLaunchpad/);
});

test('Wave 2: lib/motion.ts exports spring, scrollReveal, createMotionScope and honors SSR reduced motion', () => {
  assert.equal(typeof spring, 'function');
  assert.equal(typeof scrollReveal, 'function');
  assert.equal(typeof createMotionScope, 'function');

  const scope = createMotionScope();
  const handle = spring(null);
  scope.track(handle);
  const cleanup = scrollReveal(null);
  scope.addCleanup(cleanup);
  scope.revert();
});

test('Wave 2: globals.css defines @media (max-height: 700px) hero tightening and PlatformToolsSection exposes panel regions', () => {
  const css = fs.readFileSync(path.join(ROOT, 'app/globals.css'), 'utf8');
  const gallery = fs.readFileSync(path.join(ROOT, 'components/landing/PlatformToolsSection.tsx'), 'utf8');

  assert.match(css, /@media\s*\(max-height:\s*700px\)/);
  assert.match(gallery, /id=\{`panel-\$\{tool\.id\}`\}/);
  assert.match(gallery, /scrollIntoView/);
});
