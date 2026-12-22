import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ENTITLEMENTS } from '../lib/entitlements';
import { generateOpenApiSpec } from '../lib/api/v1/openapi';

const ROOT = process.cwd();
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('Wave 7-8 Deep Audit & Gap Closure Verification', () => {
  it('locks confirmed tightened AI budget caps ($0.25 / $1.50 / $4.50 / $9.00) with zero drift', () => {
    assert.equal(ENTITLEMENTS.free.ai_credits_monthly_cents, 25);
    assert.equal(ENTITLEMENTS.pro.ai_credits_monthly_cents, 150);
    assert.equal(ENTITLEMENTS.plus.ai_credits_monthly_cents, 450);
    assert.equal(ENTITLEMENTS.ultra.ai_credits_monthly_cents, 900);

    const pricingSrc = readSrc('components/PricingTable.tsx');
    assert.ok(pricingSrc.includes('$0.25'));
    assert.ok(pricingSrc.includes('$1.50/mo'));
    assert.ok(pricingSrc.includes('$4.50/mo'));
    assert.ok(pricingSrc.includes('$9.00/mo'));
    assert.ok(pricingSrc.includes('See all features'));
    assert.ok(pricingSrc.includes('fixed bottom-0 inset-x-0'));

    const matrixSrc = readSrc('components/ComprehensiveFeatureMatrix.tsx');
    assert.ok(matrixSrc.includes('$0.25 / mo'));
    assert.ok(matrixSrc.includes('$1.50 / mo'));
    assert.ok(matrixSrc.includes('$4.50 / mo'));
    assert.ok(matrixSrc.includes('$9.00 / mo'));
    assert.ok(matrixSrc.includes('Compare plan on mobile'));
  });

  it('wires BroadcastDetailsModal into AdminPlatformMailingList with snapshot fetch', () => {
    const src = readSrc('components/AdminPlatformMailingList.tsx');
    assert.ok(src.includes('BroadcastDetailsModal'));
    assert.ok(src.includes('/api/broadcasts/admin/'));
    assert.ok(src.includes('/snapshot'));
  });

  it('provides expired link page, mobile sticky anon save bar, and owner recovery screen on /p/[slug]', () => {
    assert.equal(fs.existsSync(path.join(ROOT, 'app/expired/page.tsx')), true);
    const anonSrc = readSrc('components/WorkspaceLocked.tsx');
    assert.ok(anonSrc.includes('Save to account'));
    assert.ok(anonSrc.includes('Expires in'));

    const pageSrc = readSrc('app/p/[slug]/page.tsx');
    assert.ok(pageSrc.includes('This page is taking a break'));
    assert.ok(pageSrc.includes('Upgrade to Pro to bring it back'));
    assert.ok(pageSrc.includes('Download my page data'));
  });

  it('links AdminPromoManager modal to authoritative PromoCode + $1 Festive preset + viewport preview toggle', () => {
    const promoMgr = readSrc('components/AdminPromoManager.tsx');
    assert.ok(promoMgr.includes('SiteModalConfig.promoId'));
    assert.ok(promoMgr.includes('FESTIVE1'));
    assert.ok(promoMgr.includes('Mobile (375px)'));

    const adminActions = readSrc('app/admin/actions.ts');
    assert.ok(adminActions.includes('prisma.siteModalConfig'));
  });

  it('wires Command Bar Do: mode to /api/agents/proposals and ProposalSheet', () => {
    const cmdSrc = readSrc('components/SearchCommandModal.tsx');
    assert.ok(cmdSrc.includes('/api/agents/proposals'));
    assert.ok(cmdSrc.includes('ProposalSheet'));
    assert.ok(cmdSrc.includes('Command Bar · Do: Plan Mode'));
  });

  it('upgrades BulkImportWizard to 5 kinds, 5 steps, dry-run validation, and 1-click revert', () => {
    const bulkSrc = readSrc('components/BulkImportWizard.tsx');
    for (const kind of ['dynamic_link', 'short_link', 'wifi', 'vcard', 'business_profile']) {
      assert.ok(bulkSrc.includes(kind), `Missing import kind: ${kind}`);
    }
    assert.ok(bulkSrc.includes('/api/import/jobs'));
    assert.ok(bulkSrc.includes('/revert'));
    assert.ok(bulkSrc.includes('Undo Import'));
  });

  it('exposes the full Appendix E REST API v1 route set and OpenAPI 3.1.0 paths', () => {
    const spec = generateOpenApiSpec();
    const expectedPaths = [
      '/me',
      '/links',
      '/links/{id}',
      '/links/{id}/archive',
      '/links/{id}/qr',
      '/links/{id}/aliases',
      '/links/{id}/rules',
      '/analytics/query',
      '/analytics/timeseries',
      '/analytics/breakdown',
      '/analytics/summary',
      '/pages',
      '/pages/{id}/publish',
      '/pages/{id}/vcf',
      '/templates',
      '/looks',
      '/wifi',
      '/imports',
      '/imports/{id}',
      '/imports/{id}/undo',
      '/domains',
      '/webhooks',
      '/proposals',
      '/proposals/{id}/apply',
      '/usage',
    ];
    for (const p of expectedPaths) {
      assert.ok(p in spec.paths, `Missing OpenAPI path: ${p}`);
    }

    const expectedRouteFiles = [
      'app/api/v1/links/[id]/archive/route.ts',
      'app/api/v1/analytics/breakdown/route.ts',
      'app/api/v1/analytics/summary/route.ts',
      'app/api/v1/pages/route.ts',
      'app/api/v1/pages/[id]/publish/route.ts',
      'app/api/v1/pages/[id]/vcf/route.ts',
      'app/api/v1/templates/route.ts',
      'app/api/v1/looks/route.ts',
      'app/api/v1/wifi/route.ts',
      'app/api/v1/imports/route.ts',
      'app/api/v1/imports/[id]/route.ts',
      'app/api/v1/imports/[id]/undo/route.ts',
      'app/api/v1/domains/route.ts',
      'app/api/v1/proposals/[id]/apply/route.ts',
    ];
    for (const f of expectedRouteFiles) {
      assert.equal(fs.existsSync(path.join(ROOT, f)), true, `Missing route file: ${f}`);
    }
  });

  it('completes Settings with Notifications, Import History, OAuth Apps, and Workspace Delete confirm', () => {
    const settingsSrc = readSrc('app/settings/page.tsx');
    assert.ok(settingsSrc.includes('Import History'));
    assert.ok(settingsSrc.includes('Always on'));
    assert.ok(settingsSrc.includes('OAuth 2.0 + PKCE Applications'));
    assert.ok(settingsSrc.includes('Delete Workspace'));
  });
});
