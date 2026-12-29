import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const FORBIDDEN_UI_PATTERNS = [
  /Bitly/i,
  /TinyURL/i,
  /Mini Linktree/i,
  /Framer Engine/i,
  /Framer Mode/i,
  /Framer-style/i,
  /social linktrees/i,
];

const FILES_TO_CHECK = [
  'components/MicroSaasHub.tsx',
  'components/microsaas/types.ts',
  'components/microsaas/QuickQrModal.tsx',
  'components/microsaas/VCardSection.tsx',
  'components/microsaas/ShortenerSection.tsx',
  'components/microsaas/MenuSection.tsx',
  'components/microsaas/WifiSection.tsx',
  'components/microsaas/VCardModals.tsx',
  'components/microsaas/VCardStyleSections.tsx',
  'components/microsaas/ShortenerModals.tsx',
  'components/microsaas/MenuCreateModal.tsx',
  'components/microsaas/WifiModals.tsx',
  'components/microsaas/LeadsModal.tsx',
  'components/LandingPageEditor.tsx',
  'components/LinkList.tsx',
  'components/builder/BuilderShell.tsx',
  'components/landing/PlatformToolsSection.tsx',
  'components/landing/IndustryPlaybooksSection.tsx',
  'components/VCardInteractiveView.tsx',
  'components/PlanUsageMeter.tsx',
  'components/ComprehensiveFeatureMatrix.tsx',
  'app/page.tsx',
];

test('Zero competitor brand names or 999999 magic limits remain in product UI surfaces', () => {
  for (const rel of FILES_TO_CHECK) {
    const content = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
    for (const pattern of FORBIDDEN_UI_PATTERNS) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden competitor reference matching ${pattern} found in ${rel}`
      );
    }
    assert.equal(
      content.includes('999999'),
      false,
      `Magic number 999999 found in ${rel} — use null for unlimited`
    );
  }
});
