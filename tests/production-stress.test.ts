import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { can, getRolePermissions, scopeToWorkspacePermission } from '../lib/rbac/can';
import { isValidIanaTimezone, isSafeAvatarUrl, COMMON_TIMEZONES, SUPPORTED_LANGUAGES } from '../lib/settings/validation';
import { problemResponse } from '../lib/api/v1/problem';
import { generateOpenApiSpec } from '../lib/api/v1/openapi';
import { SUPPORTED_WEBHOOK_EVENTS, verifyWebhookSignature, isBlockedIpAddress } from '../lib/webhooks/security';

const ROOT = process.cwd();

function read(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function readSettingsBundle(): string {
  const dir = path.join(ROOT, 'components/settings');
  const parts = [read('app/settings/page.tsx')];
  if (fs.existsSync(dir)) {
    for (const file of fs.readdirSync(dir)) {
      if (file.endsWith('.ts') || file.endsWith('.tsx')) {
        parts.push(fs.readFileSync(path.join(dir, file), 'utf8'));
      }
    }
  }
  return parts.join('\n');
}

describe('Round-2 Production Stress Audit — RBAC & ABAC Matrix', () => {
  it('maps API & MCP scopes strictly to WorkspacePermission and fails closed on unknown scopes', () => {
    assert.equal(scopeToWorkspacePermission('links:read'), 'links:read');
    assert.equal(scopeToWorkspacePermission('links:write'), 'links:write');
    assert.equal(scopeToWorkspacePermission('links:delete'), 'links:delete');
    assert.equal(scopeToWorkspacePermission('links:archive'), 'links:delete');
    assert.equal(scopeToWorkspacePermission('domains:manage'), 'domains:manage');
    assert.equal(scopeToWorkspacePermission('domains:read'), 'domains:manage');
    assert.equal(scopeToWorkspacePermission('webhooks:manage'), 'webhooks:manage');
    assert.equal(scopeToWorkspacePermission('billing:manage'), 'billing:manage');
    assert.equal(scopeToWorkspacePermission('pages:read'), 'links:read');
    assert.equal(scopeToWorkspacePermission('pages:publish'), 'pages:write');
    assert.equal(scopeToWorkspacePermission('nonexistent:wildcard'), null);
  });

  it('denies privilege escalation across viewer, editor, billing_admin, and admin roles', () => {
    const mk = (role: 'owner' | 'admin' | 'editor' | 'viewer' | 'billing_admin') => ({
      userId: 'u1',
      workspaceId: 'ws1',
      role,
    });

    // Viewer cannot mutate anything
    for (const perm of [
      'links:write',
      'links:delete',
      'pages:write',
      'domains:manage',
      'members:manage',
      'api_keys:manage',
      'webhooks:manage',
      'billing:manage',
      'audit_log:read',
    ] as const) {
      assert.equal(can(mk('viewer'), perm), false, `viewer must not have ${perm}`);
    }

    // Editor cannot delete links or administer workspace/billing/security
    for (const perm of [
      'links:delete',
      'domains:manage',
      'members:manage',
      'api_keys:manage',
      'webhooks:manage',
      'billing:manage',
      'audit_log:read',
    ] as const) {
      assert.equal(can(mk('editor'), perm), false, `editor must not have ${perm}`);
    }
    assert.equal(can(mk('editor'), 'links:write'), true);
    assert.equal(can(mk('editor'), 'pages:write'), true);

    // Billing admin cannot read/write links or manage API keys/webhooks/members
    for (const perm of ['links:read', 'links:write', 'links:delete', 'members:manage', 'api_keys:manage', 'webhooks:manage'] as const) {
      assert.equal(can(mk('billing_admin'), perm), false, `billing_admin must not have ${perm}`);
    }
    assert.equal(can(mk('billing_admin'), 'billing:manage'), true);
    assert.equal(can(mk('billing_admin'), 'audit_log:read'), true);

    // Admin cannot manage billing
    assert.equal(can(mk('admin'), 'billing:manage'), false);
    assert.equal(can(mk('admin'), 'links:delete'), true);

    // Owner has all permissions
    assert.equal(getRolePermissions('owner').length, 11);
  });
});

describe('Round-2 Production Stress Audit — Settings Validation & Problem Details', () => {
  it('validates IANA timezones accurately', () => {
    assert.equal(isValidIanaTimezone('Africa/Lagos'), true);
    assert.equal(isValidIanaTimezone('UTC'), true);
    assert.equal(isValidIanaTimezone('America/New_York'), true);
    assert.equal(isValidIanaTimezone('Mars/Olympus'), false);
    assert.equal(isValidIanaTimezone(''), false);
    assert.ok(COMMON_TIMEZONES.length >= 10);
    assert.ok(SUPPORTED_LANGUAGES.includes('en'));
  });

  it('allows only HTTPS or safe base64 image avatars', () => {
    assert.equal(isSafeAvatarUrl(''), true);
    assert.equal(isSafeAvatarUrl('https://cdn.example.com/avatar.png'), true);
    assert.equal(isSafeAvatarUrl('data:image/png;base64,iVBORw0KGgo='), true);
    assert.equal(isSafeAvatarUrl('javascript:alert(1)'), false);
    assert.equal(isSafeAvatarUrl('data:text/html;base64,PHNjcmlwdD4='), false);
    assert.equal(isSafeAvatarUrl('http://insecure.example.com/avatar.png'), false);
    assert.equal(isSafeAvatarUrl(`data:image/png;base64,${'A'.repeat(310_000)}`), false);
  });

  it('returns canonical RFC 9457 Problem Details with request_id and X-Request-Id header', async () => {
    const res = problemResponse({
      code: 'validation_error',
      title: 'Invalid field',
      status: 422,
      detail: 'Timezone is invalid.',
    });
    assert.equal(res.status, 422);
    assert.match(res.headers.get('content-type') || '', /application\/problem\+json/);
    const headerId = res.headers.get('x-request-id');
    assert.ok(headerId && headerId.startsWith('req_'));
    const body = await res.json();
    assert.equal(body.code, 'validation_error');
    assert.equal(body.request_id, headerId);
    assert.equal(body.status, 422);
  });

  it('keeps OpenAPI ProblemDetails and webhook paths aligned with implementation', () => {
    const spec = generateOpenApiSpec();
    assert.equal(spec.servers[0].url, 'https://my-qr-sandy.vercel.app/api/v1');
    assert.ok(spec.components.schemas.ProblemDetails.required.includes('request_id'));
    assert.ok(spec.components.schemas.ProblemDetails.required.includes('code'));
    assert.ok('/webhooks/{id}' in spec.paths);
    assert.ok('patch' in (spec.paths as any)['/webhooks/{id}']);
    assert.ok('delete' in (spec.paths as any)['/webhooks/{id}']);
  });
});

describe('Round-2 Production Stress Audit — Source Hardening Invariants', () => {
  it('enforces per-session random jti and DB revocation check in lib/auth.ts', () => {
    const authSrc = read('lib/auth.ts');
    assert.match(authSrc, /randomBytes/);
    assert.match(authSrc, /revokedAt/);
    assert.match(authSrc, /isDeactivated/);
    assert.doesNotMatch(authSrc, /VERCEL_ENV\?\.includes\(['"]preview['"]\)/);
  });

  it('keeps AccountSettingsModal free of dead reactivateSelfAccount and checks save responses', () => {
    const modal = read('components/AccountSettingsModal.tsx');
    assert.doesNotMatch(modal, /reactivateSelfAccount/);
    assert.match(modal, /dynamicqr_user_avatar_\$\{user\.id\}/);
    assert.match(modal, /!res\?\.success/);
  });

  it('ships /invites/accept page wired to POST /api/settings/members/invites/accept', () => {
    const page = read('app/invites/accept/page.tsx');
    assert.match(page, /\/api\/settings\/members\/invites\/accept/);
    assert.match(page, /\/settings\?tab=members/);
  });

  it('keeps webhook event options in Settings UI synced with SUPPORTED_WEBHOOK_EVENTS', () => {
    const settingsSrc = readSettingsBundle();
    for (const evt of SUPPORTED_WEBHOOK_EVENTS) {
      assert.match(settingsSrc, new RegExp(evt.replace('.', '\\.')));
    }
    assert.match(settingsSrc, /\/api\/v1\/webhooks\/\$\{encodeURIComponent\(w\.id\)\}/);
    assert.doesNotMatch(settingsSrc, /\/api\/v1\/webhooks\?id=/);
  });

  it('enforces workspaceOwnerId scoping across v1 links, imports, and page extension routes', () => {
    for (const file of [
      'app/api/v1/links/route.ts',
      'app/api/v1/links/[id]/route.ts',
      'app/api/v1/links/[id]/qr/route.ts',
      'app/api/v1/links/[id]/qr-style/route.ts',
      'app/api/v1/links/[id]/rules/route.ts',
      'app/api/v1/imports/route.ts',
      'app/api/v1/imports/[id]/undo/route.ts',
      'app/api/v1/pages/[id]/extend/route.ts',
    ]) {
      assert.match(read(file), /workspaceOwnerId/, `${file} must scope owner data by workspaceOwnerId`);
    }
  });

  it('guards billing routes with billing:manage RBAC and strips raw error.message leaks', () => {
    for (const file of [
      'app/api/billing/portal/route.ts',
      'app/api/billing/plan-change/route.ts',
      'app/api/billing/checkout/route.ts',
    ]) {
      const src = read(file);
      assert.match(src, /billing:manage/, `${file} must enforce billing:manage`);
      assert.doesNotMatch(src, /error\.message \|\|/, `${file} must not leak raw error.message`);
    }
  });
});

describe('Round-3 Production Stress Audit — Rotation, SSRF, Crons, Billing & Scoping', () => {
  it('verifies BOTH new and previous webhook signatures during 24h rotation overlap', async () => {
    const crypto = await import('node:crypto');
    const ts = Math.floor(Date.now() / 1000);
    const payload = JSON.stringify({ id: 'evt_1', type: 'link.created', data: { ok: true } });
    const newSecret = 'whsec_new_secret_123';
    const oldSecret = 'whsec_old_secret_456';
    const sigNew = crypto.createHmac('sha256', newSecret).update(`${ts}.${payload}`).digest('hex');
    const sigOld = crypto.createHmac('sha256', oldSecret).update(`${ts}.${payload}`).digest('hex');
    const dualHeader = `t=${ts},v1=${sigNew},v1=${sigOld}`;

    assert.equal(verifyWebhookSignature(newSecret, dualHeader, payload), true);
    assert.equal(verifyWebhookSignature(oldSecret, dualHeader, payload), true);
    assert.equal(verifyWebhookSignature('whsec_wrong', dualHeader, payload), false);
  });

  it('blocks expanded reserved IPv4/IPv6 ranges against SSRF', () => {
    for (const ip of ['127.0.0.1', '10.0.0.1', '169.254.169.254', '192.0.2.1', '198.51.100.1', '203.0.113.1', '::1', '::ffff:127.0.0.1', '64:ff9b::1', '2002::1', '2001:0::1', '100::1']) {
      assert.equal(isBlockedIpAddress(ip), true, `${ip} must be blocked`);
    }
    assert.equal(isBlockedIpAddress('1.1.1.1'), false);
    assert.equal(isBlockedIpAddress('8.8.8.8'), false);
  });

  it('fails closed on missing CRON_SECRET across all cron endpoints', () => {
    for (const file of [
      'app/api/cron/grace-lifecycle/route.ts',
      'app/api/cron/monthly-credit-reset/route.ts',
      'app/api/cron/publication-lifecycle/route.ts',
      'app/api/cron/weekly-digest/route.ts',
    ]) {
      const src = read(file);
      assert.match(src, /!(cronSecret|process\.env\.CRON_SECRET)/, `${file} must fail closed when CRON_SECRET is unset`);
    }
  });

  it('removes hardcoded fallback admin email from Wrapped admin routes', () => {
    for (const file of [
      'app/admin/wrapped/page.tsx',
      'app/api/wrapped/documents/route.ts',
      'app/api/wrapped/documents/[id]/route.ts',
      'app/api/wrapped/generate/route.ts',
    ]) {
      assert.doesNotMatch(read(file), /oseghaleleonard39@gmail\.com/, `${file} must not hardcode admin email`);
    }
  });

  it('hardens billing success, Paystack webhook, Stripe webhook, and OAuth env isolation', () => {
    const success = read('app/billing/success/page.tsx');
    assert.doesNotMatch(success, /prisma\.user\s*\.update/);
    assert.doesNotMatch(success, /requestedTier/);
    assert.match(success, /expectedKobo/);

    const paystack = read('app/api/webhooks/paystack/route.ts');
    assert.match(paystack, /expectedKobo/);
    assert.match(paystack, /fxRateNgnPerUsd/);

    const stripe = read('app/api/webhooks/stripe/route.ts');
    assert.match(stripe, /ALLOW_UNSIGNED_STRIPE_TEST/);
    assert.match(stripe, /\["pro", "plus", "ultra"\]\.includes\(rawTier\)/);

    const v1Auth = read('lib/api/v1/auth.ts');
    assert.match(v1Auth, /token\.environment === 'sandbox'/);
    assert.match(v1Auth, /isDeactivated/);
  });

  it('scopes MCP, import jobs, archive, analytics, and Wi-Fi to workspaceOwnerId / workspaceId', () => {
    assert.match(read('app/api/mcp/route.ts'), /workspaceOwnerId/);
    assert.doesNotMatch(read('app/api/mcp/route.ts'), /userId: auth\.actor\.userId/);
    assert.match(read('app/api/import/jobs/route.ts'), /userId: ws\.ownerId/);
    assert.match(read('app/api/v1/imports/[id]/route.ts'), /workspaceId: auth\.actor\.workspaceId/);
    assert.match(read('app/api/v1/imports/[id]/apply/route.ts'), /workspaceId: auth\.actor\.workspaceId/);
    assert.match(read('app/api/v1/links/[id]/archive/route.ts'), /workspaceOwnerId/);
    assert.match(read('app/api/v1/analytics/query/route.ts'), /workspaceOwnerId/);
    assert.match(read('app/api/v1/analytics/summary/route.ts'), /workspaceOwnerId/);
    assert.match(read('app/api/v1/wifi/route.ts'), /workspaceOwnerId/);
  });

  it('sets global security headers in next.config.mjs and fixes Settings usage meter parsing', () => {
    const nextCfg = read('next.config.mjs');
    assert.match(nextCfg, /poweredByHeader: false/);
    assert.match(nextCfg, /X-Content-Type-Options/);
    assert.match(nextCfg, /Strict-Transport-Security/);
    assert.match(nextCfg, /no-referrer/);

    const settings = readSettingsBundle();
    assert.match(settings, /d\?\.limits/);
    assert.match(settings, /busyWebhookId/);
  });
});

describe('Round-4 Architectural Follow-Ups', () => {
  it('ships webhook retry cron worker with fail-closed CRON_SECRET and exponential backoff', async () => {
    const { computeNextRetryDate } = await import('../lib/webhooks/dispatch');
    const now = Date.now();
    const t1 = computeNextRetryDate(1, now).getTime() - now;
    const t2 = computeNextRetryDate(2, now).getTime() - now;
    const t3 = computeNextRetryDate(3, now).getTime() - now;
    assert.ok(t2 > t1 && t3 > t2, 'backoff must increase exponentially');

    const cronSrc = read('app/api/cron/webhook-retries/route.ts');
    assert.match(cronSrc, /!cronSecret/);
    assert.match(cronSrc, /retryPendingWebhookDeliveries/);
    assert.match(read('vercel.json'), /\/api\/cron\/webhook-retries/);
  });

  it('cancels Stripe and Paystack subscriptions when downgrading to Free', () => {
    const src = read('app/api/billing/plan-change/route.ts');
    assert.match(src, /stripe\.subscriptions\.cancel/);
    assert.match(src, /api\.paystack\.co\/subscription\/disable/);
    assert.match(src, /withProblemHandler/);
  });

  it('persists Workspace.deletionRequestedAt and handles /?auth=signin&next=... redirect', () => {
    assert.match(read('prisma/schema.prisma'), /deletionRequestedAt\s+DateTime\?/);
    assert.match(read('app/api/settings/workspace/route.ts'), /deletionRequestedAt/);
    assert.match(read('app/api/settings/api-keys/route.ts'), /deletionRequestedAt/);
    assert.match(read('app/api/settings/members/route.ts'), /deletionRequestedAt/);
    assert.match(read('components/HeaderNav.tsx'), /postAuthNext/);
    assert.match(read('components/AuthModal.tsx'), /nextUrl/);
  });

  it('wires reversible AI proposal execution/rollback and draft import execution', () => {
    const runner = read('lib/agents/executeProposal.ts');
    assert.match(runner, /executeProposalActions/);
    assert.match(runner, /rollbackProposalActions/);
    assert.match(runner, /beforeSnapshot/);
    assert.match(read('app/api/agents/proposals/[id]/route.ts'), /executeProposalActions/);
    assert.match(read('app/api/agents/proposals/[id]/route.ts'), /rollbackProposalActions/);
    assert.match(read('app/api/v1/proposals/[id]/apply/route.ts'), /executeProposalActions/);
    assert.match(read('app/api/v1/imports/route.ts'), /save_draft/);
    assert.match(read('app/api/v1/imports/[id]/apply/route.ts'), /qrLink\.create/);
  });

  it('wraps core Settings, Billing, Usage, Domains, Webhooks, and Proposal handlers in withProblemHandler', () => {
    for (const file of [
      'app/api/settings/profile/route.ts',
      'app/api/settings/workspace/route.ts',
      'app/api/settings/members/route.ts',
      'app/api/settings/sessions/route.ts',
      'app/api/settings/activity/route.ts',
      'app/api/settings/api-keys/route.ts',
      'app/api/billing/plan-change/route.ts',
      'app/api/v1/usage/route.ts',
      'app/api/v1/domains/route.ts',
      'app/api/v1/webhooks/[id]/route.ts',
      'app/api/v1/imports/[id]/apply/route.ts',
      'app/api/v1/proposals/[id]/apply/route.ts',
      'app/api/agents/proposals/[id]/route.ts',
    ]) {
      assert.match(read(file), /withProblemHandler/, `${file} must use withProblemHandler`);
    }
  });

  it('blocks non-compressed & deprecated IPv6 SSRF forms and enforces per-action proposal RBAC', () => {
    for (const ip of [
      '0:0:0:0:0:0:0:1',
      '0:0:0:0:0:0:0:0',
      '0:0:0:0:0:ffff:127.0.0.1',
      '::127.0.0.1',
      '0064:ff9b::127.0.0.1',
      '64:ff9b:1::',
      '2001:db8::1',
    ]) {
      assert.equal(isBlockedIpAddress(ip), true, `${ip} must be blocked`);
    }
    const runner = read('lib/agents/executeProposal.ts');
    assert.match(runner, /getRequiredPermissionForAction/);
    assert.match(runner, /links:delete/);
    assert.match(runner, /members:manage/);
    assert.match(runner, /agents_workspace_instructions/);

    const sec = read('lib/webhooks/security.ts');
    assert.match(sec, /https\.request/);
    assert.match(sec, /pinnedIp/);

    const undo = read('app/api/v1/imports/[id]/undo/route.ts');
    assert.match(undo, /jobEnv !== auth\.actor\.environment/);
    assert.match(undo, /environment: jobEnv/);

    const auth = read('lib/api/v1/auth.ts');
    assert.match(auth, /deletionRequestedAt/);

    const planChange = read('app/api/billing/plan-change/route.ts');
    assert.match(planChange, /status: 502/);

    const vercel = read('vercel.json');
    assert.match(vercel, /\/api\/cron\/grace-lifecycle/);
    assert.match(vercel, /\/api\/cron\/publication-lifecycle/);
    assert.doesNotMatch(vercel, /\*\/10/);
  });

  it('wraps remaining v1, import, proposals, invites, and rates routes in withProblemHandler', () => {
    for (const file of [
      'app/api/v1/analytics/breakdown/route.ts',
      'app/api/v1/analytics/query/route.ts',
      'app/api/v1/analytics/summary/route.ts',
      'app/api/v1/analytics/timeseries/route.ts',
      'app/api/v1/imports/route.ts',
      'app/api/v1/imports/[id]/route.ts',
      'app/api/v1/imports/[id]/undo/route.ts',
      'app/api/v1/links/route.ts',
      'app/api/v1/links/[id]/route.ts',
      'app/api/v1/links/[id]/aliases/route.ts',
      'app/api/v1/links/[id]/archive/route.ts',
      'app/api/v1/links/[id]/qr/route.ts',
      'app/api/v1/links/[id]/qr-style/route.ts',
      'app/api/v1/links/[id]/rules/route.ts',
      'app/api/v1/looks/route.ts',
      'app/api/v1/me/route.ts',
      'app/api/v1/openapi.json/route.ts',
      'app/api/v1/pages/route.ts',
      'app/api/v1/pages/[id]/extend/route.ts',
      'app/api/v1/pages/[id]/publication/route.ts',
      'app/api/v1/pages/[id]/publish/route.ts',
      'app/api/v1/pages/[id]/vcf/route.ts',
      'app/api/v1/proposals/route.ts',
      'app/api/v1/templates/route.ts',
      'app/api/v1/webhooks/route.ts',
      'app/api/v1/webhooks/[id]/deliveries/route.ts',
      'app/api/v1/webhooks/[id]/test/route.ts',
      'app/api/v1/wifi/route.ts',
      'app/api/import/jobs/route.ts',
      'app/api/import/jobs/[id]/revert/route.ts',
      'app/api/agents/proposals/route.ts',
      'app/api/settings/members/invites/accept/route.ts',
      'app/api/settings/members/invites/[id]/resend/route.ts',
      'app/api/billing/rates/route.ts',
    ]) {
      assert.match(read(file), /withProblemHandler/, `${file} must use withProblemHandler`);
    }
  });

  it('scopes avatar localStorage by user.id and exposes direct /settings shortcuts', () => {
    for (const file of [
      'components/HeaderNav.tsx',
      'components/WorkspaceOverviewTab.tsx',
      'components/WorkspaceShell.tsx',
      'components/AccountSettingsModal.tsx',
    ]) {
      const src = read(file);
      assert.doesNotMatch(src, /'dynamicqr_user_avatar'/, `${file} must not use global avatar key`);
      assert.match(src, /dynamicqr_user_avatar_\$\{user\.id\}/, `${file} must scope avatar key by user.id`);
    }

    assert.match(read('components/HeaderNav.tsx'), /href="\/settings"/);
    assert.match(read('components/HeaderNav.tsx'), /setAccountModalOpen\(true\)/);
    assert.match(read('components/AccountSettingsModal.tsx'), /href="\/settings"/);
  });

  it('wires real in-app agent runners, fixes Do: command bar payload, enriches API docs, and randomizes Wrapped layouts', async () => {
    const runRoute = read('app/api/agents/proposals/run/route.ts');
    assert.match(runRoute, /withProblemHandler/);
    assert.match(runRoute, /runInAppAgent/);

    const runner = read('lib/agents/runAgent.ts');
    for (const id of [
      'link_doctor',
      'campaign_analyst',
      'routing_designer',
      'page_builder',
      'import_mapper',
      'email_composer',
      'domain_setup',
      'wrapped_writer',
    ]) {
      assert.ok(runner.includes(`'${id}'`), `runAgent must support ${id}`);
    }

    const cmd = read('components/SearchCommandModal.tsx');
    assert.match(cmd, /actionId: 'act_plan_1'/);
    assert.match(cmd, /targetResource: 'workspace'/);
    assert.match(cmd, /\/api\/agents\/proposals\/run/);
    assert.doesNotMatch(cmd, /toolName: 'links\.update_or_create'/);

    const settings = readSettingsBundle();
    assert.match(settings, /\/api\/agents\/proposals\/run/);
    assert.match(settings, /runningAgentId/);

    const openapi = read('lib/api/v1/openapi.ts');
    assert.match(openapi, /WebhookEndpoint/);
    assert.match(openapi, /Proposal/);
    assert.match(openapi, /\/openapi\.json/);
    assert.match(openapi, /SUPPORTED_WEBHOOK_EVENTS/);

    const llms = read('app/docs/llms.txt/route.ts');
    assert.match(llms, /PATCH \/ DELETE .*\/api\/v1\/webhooks\/\{id\}/);
    assert.match(llms, /\/api\/agents\/proposals\/run/);
    assert.match(llms, /SUPPORTED_WEBHOOK_EVENTS/);

    const { resolveSlideLayout, WRAPPED_SLIDE_LAYOUTS } = await import('../lib/wrapped/compose');
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      seen.add(resolveSlideLayout({ id: `s${i}`, kind: 'peak_day' }, i, i));
    }
    assert.ok(seen.size >= 4, `expected diverse layouts, saw ${Array.from(seen).join(', ')}`);
    assert.equal(WRAPPED_SLIDE_LAYOUTS.length, 6);

    assert.match(read('components/WrappedStoryPlayer.tsx'), /Shuffle/);
    assert.match(read('app/wrapped/[slug]/page.tsx'), /isPersonalSlug/);
    assert.match(read('app/analytics/page.tsx'), /href="\/wrapped\/me"/);
  });
});
