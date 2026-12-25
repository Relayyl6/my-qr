import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ENTITLEMENTS } from '../lib/entitlements';
import { generateOpenApiSpec } from '../lib/api/v1/openapi';

const ROOT = process.cwd();
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const readSettingsBundle = () => {
  const dir = path.join(ROOT, 'components/settings');
  const parts = [readSrc('app/settings/page.tsx')];
  if (fs.existsSync(dir)) {
    for (const file of fs.readdirSync(dir)) {
      if (file.endsWith('.ts') || file.endsWith('.tsx')) {
        parts.push(fs.readFileSync(path.join(dir, file), 'utf8'));
      }
    }
  }
  return parts.join('\n');
};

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
    assert.ok(pageSrc.includes('ExpiredFallbackView'));
    assert.ok(pageSrc.includes('Upgrade to Pro'));
    assert.ok(pageSrc.includes('Extend Profile visibility?'));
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
      '/links/{id}/qr-style',
      '/links/{id}/aliases',
      '/links/{id}/rules',
      '/analytics/query',
      '/analytics/timeseries',
      '/analytics/breakdown',
      '/analytics/summary',
      '/pages',
      '/pages/{id}/publish',
      '/pages/{id}/publication',
      '/pages/{id}/extend',
      '/pages/{id}/vcf',
      '/templates',
      '/looks',
      '/wifi',
      '/imports',
      '/imports/{id}',
      '/imports/{id}/apply',
      '/imports/{id}/undo',
      '/domains',
      '/webhooks',
      '/webhooks/{id}/test',
      '/webhooks/{id}/deliveries',
      '/proposals',
      '/proposals/{id}/apply',
      '/usage',
    ];
    for (const p of expectedPaths) {
      assert.ok(p in spec.paths, `Missing OpenAPI path: ${p}`);
    }

    const expectedRouteFiles = [
      'app/api/v1/links/[id]/archive/route.ts',
      'app/api/v1/links/[id]/qr-style/route.ts',
      'app/api/v1/analytics/breakdown/route.ts',
      'app/api/v1/analytics/summary/route.ts',
      'app/api/v1/pages/route.ts',
      'app/api/v1/pages/[id]/publish/route.ts',
      'app/api/v1/pages/[id]/publication/route.ts',
      'app/api/v1/pages/[id]/extend/route.ts',
      'app/api/v1/pages/[id]/vcf/route.ts',
      'app/api/v1/templates/route.ts',
      'app/api/v1/looks/route.ts',
      'app/api/v1/wifi/route.ts',
      'app/api/v1/imports/route.ts',
      'app/api/v1/imports/[id]/route.ts',
      'app/api/v1/imports/[id]/apply/route.ts',
      'app/api/v1/imports/[id]/undo/route.ts',
      'app/api/v1/domains/route.ts',
      'app/api/v1/webhooks/[id]/test/route.ts',
      'app/api/v1/webhooks/[id]/deliveries/route.ts',
      'app/api/v1/proposals/[id]/apply/route.ts',
    ];
    for (const f of expectedRouteFiles) {
      assert.equal(fs.existsSync(path.join(ROOT, f)), true, `Missing route file: ${f}`);
    }
  });

  it('eliminates internal engineering-brief jargon and competitor leaks from prod UI and OpenAPI', () => {
    const specJson = JSON.stringify(generateOpenApiSpec());
    assert.ok(!/Appendix [A-E]/i.test(specJson), 'OpenAPI spec must never mention internal Appendix labels');
    assert.ok(!/Workstream [A-Z]/i.test(specJson), 'OpenAPI spec must never mention Workstream labels');

    const docsSrc = readSrc('app/docs/page.tsx');
    assert.ok(!/Appendix [A-E]/i.test(docsSrc));
    assert.ok(docsSrc.includes('Run in Sandbox'));
    assert.ok(docsSrc.includes('dqr_test_'));

    const llmsSrc = readSrc('app/docs/llms.txt/route.ts');
    assert.ok(llmsSrc.includes('If-Match: "1"'));
    assert.ok(llmsSrc.includes('create_link'));
    assert.ok(!llmsSrc.includes('create_short_link'));

    const settingsSrc = readSettingsBundle();
    assert.ok(!settingsSrc.includes('(Workstream Z)'));
    assert.ok(settingsSrc.includes('Import History'));
    assert.ok(settingsSrc.includes('Always on'));
    assert.ok(settingsSrc.includes('OAuth 2.0 + PKCE Applications'));
    assert.ok(settingsSrc.includes('Delete Workspace'));

    const compSrc = readSrc('components/landing/ComparisonSection.tsx');
    assert.ok(!compSrc.includes('Linktree'));
  });

  it('ships Bio Hub split preview without unlabeled checkbox, /expired redirect, /admin/wrapped, and full /integrations directory', () => {
    const bioAdmin = readSrc('components/DomainFleetOperabilities.tsx');
    assert.ok(bioAdmin.includes('aria-label="Bio page status"'));
    assert.ok(bioAdmin.includes('Live Preview'));

    const shortRedirect = readSrc('app/id/[shortCode]/route.ts');
    assert.ok(shortRedirect.includes("'/expired'"));

    assert.equal(fs.existsSync(path.join(ROOT, 'app/admin/wrapped/page.tsx')), true);

    const integrationsSrc = readSrc('components/integrations/IntegrationsDirectoryClient.tsx');
    assert.ok(integrationsSrc.includes('Connect via MCP'));
    assert.ok(integrationsSrc.includes('Test connection'));
    assert.ok(integrationsSrc.includes('Build your own integration'));
  });

  it('hardens auth flow against missing AUTH_SECRET, orphaned signups, mixed-case emails, and deactivated accounts', () => {
    const authLib = readSrc('lib/auth.ts');
    assert.ok(authLib.includes('hasConfiguredAuthSecret'));
    assert.ok(authLib.includes('shouldUseSecureCookie'));

    const authActions = readSrc('app/auth-actions.ts');
    assert.ok(authActions.includes('hasConfiguredAuthSecret()'));
    assert.ok(authActions.includes("mode: 'insensitive'"));
    assert.ok(authActions.includes('user.isDeactivated'));
    assert.ok(authActions.includes('[signIn Error]:'));
    assert.ok(authActions.includes('[signUp Error]:'));
  });

  it('wires Command Planner, Portfolio Footprint navigation, /analytics 30d + lifetime totals, and persistent subpage sidebar', () => {
    const wsShell = readSrc('components/WorkspaceShell.tsx');
    assert.ok(wsShell.includes('SearchCommandModal'));
    assert.ok(wsShell.includes('dynamicqr-open-command'));
    assert.ok(wsShell.includes("addEventListener('hashchange'"));

    const analyst = readSrc('components/CampaignAnalyst.tsx');
    assert.ok(analyst.includes('dynamicqr-navigate-section'));
    assert.ok(analyst.includes('dynamicqr-open-command'));
    assert.ok(!analyst.includes("new KeyboardEvent('keydown', { key: 'k'"));

    const cmdModal = readSrc('components/SearchCommandModal.tsx');
    assert.ok(cmdModal.includes('initialQuery'));

    const analyticsPage = readSrc('app/analytics/page.tsx');
    assert.ok(analyticsPage.includes('useState(30)'));
    assert.ok(analyticsPage.includes('totalLifetimeEngagements'));

    const analyticsApi = readSrc('app/api/analytics/query/route.ts');
    assert.ok(analyticsApi.includes('totalLifetimeEngagements'));
    assert.ok(analyticsApi.includes('lifetimeLinkScans'));

    for (const layoutPath of [
      'app/analytics/layout.tsx',
      'app/settings/layout.tsx',
      'app/pages/layout.tsx',
      'app/integrations/layout.tsx',
    ]) {
      const layoutSrc = readSrc(layoutPath);
      assert.ok(layoutSrc.includes('WorkspaceSubpageServerShell'), `Missing WorkspaceSubpageServerShell in ${layoutPath}`);
    }
  });

  it('persists sidebar scroll position, keeps Settings & Docs rails sticky, and saves platform broadcast snapshots', () => {
    const scrollHelper = readSrc('lib/sidebarScroll.ts');
    const wsShell = readSrc('components/WorkspaceShell.tsx');
    const subShell = readSrc('components/WorkspaceSubpageLayout.tsx');
    assert.ok(scrollHelper.includes('dynamicqr_sidebar_scroll'));
    assert.ok(wsShell.includes('restoreSidebarScroll'));
    assert.ok(subShell.includes('restoreSidebarScroll'));
    assert.ok(subShell.includes('PLATFORM'));
    assert.ok(subShell.includes('Bulk Import'));

    const settingsSrc = readSettingsBundle();
    assert.ok(settingsSrc.includes('lg:sticky lg:top-4'));

    const docsSrc = readSrc('app/docs/page.tsx');
    assert.ok(docsSrc.includes('md:sticky md:top-[64px]'));
    assert.ok(docsSrc.includes('Available MCP Tools'));
    assert.ok(docsSrc.includes('Event Catalog'));

    const adminActions = readSrc('app/admin/actions.ts');
    assert.ok(adminActions.includes('prisma.broadcastSnapshot.upsert'));

    const snapRoute = readSrc('app/api/broadcasts/admin/[id]/snapshot/route.ts');
    assert.ok(snapRoute.includes('integrityVerified'));
    assert.ok(snapRoute.includes('snapshot: snapshotPayload'));
  });

  it('backs every Settings tab with real APIs, eliminates raw schema jargon, wires Page CRUD, and renders templates on /p/[slug]', () => {
    const authLib = readSrc('lib/auth.ts');
    assert.ok(authLib.includes('prisma.userSession.create'));

    const wsRoute = readSrc('app/api/settings/workspace/route.ts');
    assert.ok(/export (async function DELETE|const DELETE =)/.test(wsRoute));

    assert.equal(fs.existsSync(path.join(ROOT, 'app/api/pages/[id]/route.ts')), true);
    const pageIdRoute = readSrc('app/api/pages/[id]/route.ts');
    assert.ok(pageIdRoute.includes('export async function DELETE'));
    assert.ok(pageIdRoute.includes('export async function PATCH'));

    const settingsSrc = readSettingsBundle();
    assert.ok(!settingsSrc.includes('TotpCredential'));
    assert.ok(!settingsSrc.includes('ENABLE_ENTERPRISE_SSO'));
    assert.ok(settingsSrc.includes('/api/v1/webhooks/'));
    assert.ok(settingsSrc.includes('Test ping'));
    assert.ok(settingsSrc.includes('revokeAllOthers'));

    const newPage = readSrc('app/pages/new/page.tsx');
    assert.ok(newPage.includes('/api/consent/publicity'));
    assert.ok(!newPage.includes('<LookRenderer'));

    const publicPage = readSrc('app/p/[slug]/page.tsx');
    assert.ok(publicPage.includes('PublishedPageView'));

    const sessionsRoute = readSrc('app/api/settings/sessions/route.ts');
    assert.ok(sessionsRoute.includes('prisma.userSession.updateMany'));
    assert.ok(sessionsRoute.includes('isCurrent'));

    const webhookTestRoute = readSrc('app/api/v1/webhooks/[id]/test/route.ts');
    assert.ok(webhookTestRoute.includes('prisma.webhookDelivery'));

    const pagesHub = readSrc('components/pages/PagesHubClient.tsx');
    assert.ok(pagesHub.includes('editingPage'));
  });

  it('passes the 4-domain deep audit across Settings, Pages, Analytics/Wrapped, and Integrations/Docs', () => {
    // 1. Settings & API Security
    const v1Auth = readSrc('lib/api/v1/auth.ts');
    assert.ok(v1Auth.includes("sandbox_access === 'none'"));
    const apiKeysRoute = readSrc('app/api/settings/api-keys/route.ts');
    assert.ok(apiKeysRoute.includes('requireWorkspacePermission'));
    const membersRoute = readSrc('app/api/settings/members/route.ts');
    assert.ok(/export (async function PATCH|const PATCH =)/.test(membersRoute));
    const planChange = readSrc('app/api/billing/plan-change/route.ts');
    assert.ok(planChange.includes('perm.ctx.ownerTier'));
    assert.ok(planChange.includes('billing:manage'));

    // 2. Pages & Templates
    const pagesHub = readSrc('components/pages/PagesHubClient.tsx');
    assert.ok(!pagesHub.includes('#2563EB'));
    assert.ok(pagesHub.includes('extend-trial'));
    assert.ok(pagesHub.includes('editError'));
    assert.ok(pagesHub.includes('archived'));
    const pubView = readSrc('components/pages/PublishedPageView.tsx');
    assert.ok(pubView.includes('toDataURL'));

    // 3. Analytics & Wrapped
    const wrappedPage = readSrc('app/wrapped/[slug]/page.tsx');
    assert.ok(wrappedPage.includes('if (!user)'));
    assert.ok(wrappedPage.includes('ensureActiveWorkspace'));
    assert.equal(fs.existsSync(path.join(ROOT, 'app/api/wrapped/generate/route.ts')), true);
    const v1Analytics = readSrc('app/api/v1/analytics/query/route.ts');
    assert.ok(v1Analytics.includes("resolveV1Auth(req, 'analytics:read')"));
    const analyticsPage = readSrc('app/analytics/page.tsx');
    assert.ok(!analyticsPage.includes('Pre-aggregated rollups'));
    assert.ok(analyticsPage.includes('linkIdFilter'));

    // 4. Integrations, Docs & Sidebar
    const integrationsSrc = readSrc('components/integrations/IntegrationsDirectoryClient.tsx');
    assert.ok(integrationsSrc.includes('/settings?tab=webhooks'));
    assert.ok(integrationsSrc.includes('/settings?tab=api'));
    assert.ok(integrationsSrc.includes('evaluate_qr_scannability'));
    assert.ok(!integrationsSrc.includes('create_short_link'));
    const mcpRoute = readSrc('app/api/mcp/route.ts');
    assert.ok(!mcpRoute.includes('McpDailyWriteCounter cap'));
    const openApi = readSrc('lib/api/v1/openapi.ts');
    assert.ok(!openApi.includes('GraceWindow'));
    const docsSrc = readSrc('app/docs/page.tsx');
    assert.ok(docsSrc.includes('hashchange'));
    assert.ok(!docsSrc.includes('workspace RBAC'));
    const subShell = readSrc('components/WorkspaceSubpageLayout.tsx');
    assert.ok(subShell.includes('section=links&bulk=1'));
  });
});
