import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  METRIC_DIMENSIONS,
  isValidMetricDimension,
  parseRangeDays,
  parseMetricLimit,
  aggregateScanRows,
  buildDimensionPayload,
  type RawScanRow,
} from '@/lib/api/v1/metrics';
import { generateOpenApiSpec } from '@/lib/api/v1/openapi';
import { GET as getLlmsTxt } from '@/app/docs/llms.txt/route';
import { safeDecodeGeoLabel } from '@/lib/geo/countryCoords';

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

// ============================================================================
// AGENT 1: Home & Dashboard Split + Quick-Create Launchpad
// ============================================================================

test('Agent 1: Dashboard nav item sits immediately under Home in WorkspaceShell (desktop + mobile) and WorkspaceSubpageLayout', () => {
  const shell = read('components/WorkspaceShell.tsx');
  const subpage = read('components/WorkspaceSubpageLayout.tsx');

  // WorkspaceSection union includes 'dashboard'
  assert.match(shell, /'overview'\s*\n\s*\|\s*'dashboard'/);
  assert.match(shell, /VALID_SECTIONS[\s\S]*?'overview',\s*\n\s*'dashboard'/);

  // navSections defines 'Home' immediately followed by 'Dashboard' (shared by desktop sidebar and mobile drawer)
  const navOrderMatch = shell.match(
    /id:\s*'overview'\s*as\s*WorkspaceSection,\s*\n\s*label:\s*'Home',[\s\S]*?\},\s*\n\s*\{\s*\n\s*id:\s*'dashboard'\s*as\s*WorkspaceSection,\s*\n\s*label:\s*'Dashboard',/
  );
  assert.ok(navOrderMatch, 'WorkspaceShell navSections must place Dashboard immediately after Home');

  // Both desktop sidebar and mobile drawer iterate navSections
  const navSectionsMapMatches = shell.match(/navSections\.map\(/g) || [];
  assert.ok(
    navSectionsMapMatches.length >= 2,
    `Expected navSections.map in both desktop sidebar and mobile drawer, found ${navSectionsMapMatches.length}`
  );

  // WorkspaceSubpageLayout has Home -> Dashboard linking to /#workspace?section=dashboard (shared by desktop + mobile renderNavBody)
  const subpageOrderMatch = subpage.match(
    /href:\s*'\/#workspace\?section=overview',\s*label:\s*'Home'[\s\S]*?\},\s*\n\s*\{\s*href:\s*'\/#workspace\?section=dashboard',\s*label:\s*'Dashboard'/
  );
  assert.ok(subpageOrderMatch, 'WorkspaceSubpageLayout must place Dashboard right under Home linking to /#workspace?section=dashboard');
  assert.equal((subpage.match(/renderNavBody\((false|true)\)/g) || []).length, 2, 'WorkspaceSubpageLayout must render shared nav in both desktop and mobile');
});

test('Agent 1: Home (overview) renders ONLY WorkspaceHomeLaunchpad and Dashboard renders WorkspaceOverviewTab', () => {
  const shell = read('components/WorkspaceShell.tsx');

  const overviewBlockMatch = shell.match(
    /activeSection === 'overview' && \(([\s\S]*?)\)\s*\}/
  );
  assert.ok(overviewBlockMatch, 'Must have overview render block');
  const overviewBlock = overviewBlockMatch[1];
  assert.ok(overviewBlock.includes('<WorkspaceHomeLaunchpad'), 'Home view must render <WorkspaceHomeLaunchpad />');
  assert.equal(overviewBlock.includes('WorkspaceOverviewTab'), false, 'Home view must NOT render WorkspaceOverviewTab');
  assert.equal(overviewBlock.includes('Scan Velocity'), false, 'Home view must NOT render telemetry widgets');

  const dashboardBlockMatch = shell.match(
    /activeSection === 'dashboard' && \(([\s\S]*?)\)\s*\}/
  );
  assert.ok(dashboardBlockMatch, 'Must have dashboard render block');
  const dashboardBlock = dashboardBlockMatch[1];
  assert.ok(dashboardBlock.includes('<WorkspaceOverviewTab'), 'Dashboard view must render <WorkspaceOverviewTab />');
  assert.equal(dashboardBlock.includes('WorkspaceHomeLaunchpad'), false, 'Dashboard view must NOT render WorkspaceHomeLaunchpad');

  // Single-band app bar is hidden on both overview and dashboard
  assert.match(shell, /activeSection !== 'overview' && activeSection !== 'dashboard'/);
});

test('Agent 1: Every endpoint called by WorkspaceHomeLaunchpad exists, accepts browser session cookies, and returns expected fields', () => {
  const launchpad = read('components/WorkspaceHomeLaunchpad.tsx');
  const v1Auth = read('lib/api/v1/auth.ts');

  // 1. POST /api/v1/links
  assert.ok(launchpad.includes("fetch('/api/v1/links'"), 'Launchpad must call /api/v1/links');
  const v1Links = read('app/api/v1/links/route.ts');
  assert.ok(v1Links.includes("resolveV1Auth(req, 'links:write')"), 'POST /api/v1/links must use resolveV1Auth');
  assert.ok(v1Auth.includes('getCurrentUser()'), 'resolveV1Auth must fall back to browser session cookie auth via getCurrentUser()');
  assert.match(
    v1Links,
    /(?:return NextResponse\.json\(\s*|const responseBody\s*=\s*)\{\s*id:\s*created\.id,/,
    'POST /api/v1/links must return top-level id matching launchpad data?.id'
  );
  assert.ok(launchpad.includes('if (!res.ok || !data?.id)'), 'Launchpad must check data?.id from /api/v1/links');
  assert.ok(launchpad.includes('router.push(`/links/${data.id}`)'), 'Launchpad must navigate to /links/${data.id}');
  assert.ok(fs.existsSync(path.join(ROOT, 'app/links/[id]/page.tsx')), '/links/[id] route must exist');

  // 2. POST /api/pages
  assert.ok(launchpad.includes("fetch('/api/pages'"), 'Launchpad must call /api/pages');
  const apiPages = read('app/api/pages/route.ts');
  assert.ok(apiPages.includes('getCurrentUser()'), 'POST /api/pages must accept browser session cookie auth');
  assert.match(apiPages, /return NextResponse\.json\(\s*\{\s*page,/, 'POST /api/pages must return { page } matching launchpad data?.page?.id');
  assert.ok(launchpad.includes('const pageId = data?.page?.id;'), 'Launchpad must read data?.page?.id');
  assert.ok(launchpad.includes('router.push(`/builder/${pageId}`)'), 'Launchpad must navigate to /builder/${pageId}');

  // 3. POST /api/vcard
  assert.ok(launchpad.includes("fetch('/api/vcard'"), 'Launchpad must call /api/vcard');
  const apiVcard = read('app/api/vcard/route.ts');
  assert.ok(apiVcard.includes('getCurrentUser()'), 'POST /api/vcard must accept browser session cookie auth');
  assert.ok(apiVcard.includes('return NextResponse.json({ success: true, vcard: created })'), 'POST /api/vcard must return { success: true, vcard }');
  assert.ok(launchpad.includes("onNavigateSection('vcard')"), 'Launchpad must navigate to vcard section on success');

  // 4. POST /api/wifi
  assert.ok(launchpad.includes("fetch('/api/wifi'"), 'Launchpad must call /api/wifi');
  const apiWifi = read('app/api/wifi/route.ts');
  assert.ok(apiWifi.includes('getCurrentUser()'), 'POST /api/wifi must accept browser session cookie auth');
  assert.ok(apiWifi.includes('return NextResponse.json({ success: true, wifi: created })'), 'POST /api/wifi must return { success: true, wifi }');
  assert.ok(launchpad.includes("onNavigateSection('wifi')"), 'Launchpad must navigate to wifi section on success');
});

test('Agent 1 DEFECT CHECK: POST /api/pages redirect target /builder/[pageId] MUST load prisma.page records', () => {
  const apiPages = read('app/api/pages/route.ts');
  const launchpad = read('components/WorkspaceHomeLaunchpad.tsx');
  const builderPagePath = path.join(ROOT, 'app/builder/[pageId]/page.tsx');

  assert.ok(fs.existsSync(builderPagePath), '/builder/[pageId]/page.tsx must exist');
  const builderPage = fs.readFileSync(builderPagePath, 'utf8');

  // Launchpad creates a prisma.page via POST /api/pages and redirects to /builder/${pageId}
  assert.ok(apiPages.includes('tx.page.create('), 'POST /api/pages creates a prisma.page record');
  assert.ok(launchpad.includes('router.push(`/builder/${pageId}`)'), 'Launchpad redirects to /builder/${pageId}');

  // REAL BUG CATCH: app/builder/[pageId]/page.tsx must actually look up prisma.page (not only legacy prisma.landingPage / prisma.qrLink)
  assert.ok(
    builderPage.includes('prisma.page.'),
    'CRITICAL BUG: WorkspaceHomeLaunchpad redirects newly created prisma.page IDs to /builder/${pageId}, but app/builder/[pageId]/page.tsx only queries prisma.landingPage and prisma.qrLink (never prisma.page) — users see hardcoded "Yemuel Creative Studio" demo data and saves silently do nothing.'
  );
});

test('Agent 1: Launchpad URL normalization, keyboard/form UX, loading states, and inline errors', () => {
  const launchpad = read('components/WorkspaceHomeLaunchpad.tsx');

  // Auto-prefix https:// and reject unsafe schemes
  assert.ok(launchpad.includes('`https://${trimmed}`'), 'Must auto-prefix bare hostnames with https://');
  assert.match(launchpad, /!\['http:',\s*'https:'\]\.includes\(parsed\.protocol\)/, 'Must strictly allow only http: and https: protocols');
  assert.ok(launchpad.includes('if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https?:\\/\\//i.test(trimmed))'), 'Must reject explicit non-http(s) schemes like javascript:, data:, mailto:');
  assert.ok(launchpad.includes('!parsed.hostname.includes(\'.\')'), 'Must require a dot in hostname');
  assert.ok(launchpad.includes('/[\\r\\n\\0]/'), 'Must reject control chars / CRLF');

  // Form semantics (Enter-to-submit), loading/disabled states, inline error banner (no alert())
  assert.ok(launchpad.includes('<form onSubmit={handleSubmit}'), 'Must use semantic <form onSubmit> for Enter-to-submit');
  assert.ok(launchpad.includes('type="submit"'), 'CTA must be type="submit"');
  assert.ok(launchpad.includes('disabled={submitting}'), 'Controls must disable while submitting');
  assert.ok(launchpad.includes('role="alert"'), 'Must render inline role="alert" error banner');
  assert.equal(/\balert\s*\(/.test(launchpad), false, 'Must never use window.alert()');

  // Keyboard tab navigation (ArrowRight / ArrowLeft)
  assert.ok(launchpad.includes("e.key === 'ArrowRight'") && launchpad.includes("e.key === 'ArrowLeft'"), 'Tablist must support ArrowLeft/ArrowRight');
  assert.ok(launchpad.includes('role="tablist"') && launchpad.includes('role="tab"'), 'Must use proper ARIA tablist/tab semantics');
  assert.ok(launchpad.includes("onNavigateSection('dashboard')"), 'Must offer quiet secondary link to Dashboard');
});

test('Agent 1 DEFECT CHECK: Launchpad initial activeTool state should not risk SSR/client hydration mismatch', () => {
  const launchpad = read('components/WorkspaceHomeLaunchpad.tsx');
  const readsLocalStorageInUseState = /useState<LaunchToolId>\(\(\) => \{[\s\S]*?window\.localStorage\.getItem\(LAST_TOOL_KEY\)/.test(launchpad);
  assert.equal(
    readsLocalStorageInUseState,
    false,
    'Hydration risk: WorkspaceHomeLaunchpad reads localStorage synchronously inside useState initializer (returns short_link on SSR, different tab on client reload).'
  );
});

// ============================================================================
// AGENT 2: Developer Platform Overhaul
// ============================================================================

test('Agent 2: METRIC_DIMENSIONS, isValidMetricDimension, parseRangeDays, parseMetricLimit', () => {
  const expectedDims = [
    'summary',
    'daily',
    'countries',
    'cities',
    'devices',
    'os',
    'browsers',
    'referrers',
    'referring_domains',
    'hours',
  ];
  assert.deepEqual([...METRIC_DIMENSIONS], expectedDims);
  assert.equal(METRIC_DIMENSIONS.length, 10);

  for (const dim of expectedDims) {
    assert.equal(isValidMetricDimension(dim), true, `Expected ${dim} to be valid`);
    assert.equal(isValidMetricDimension(`  ${dim.toUpperCase()}  `), true, `Expected trimmed uppercase ${dim} to be valid`);
  }
  for (const bad of ['', 'invalid', 'users', 'clicks', 'utm', '../etc', 'country']) {
    assert.equal(isValidMetricDimension(bad), false, `Expected "${bad}" to be invalid`);
  }

  // parseRangeDays clamping
  assert.equal(parseRangeDays(null), 30);
  assert.equal(parseRangeDays(undefined), 30);
  assert.equal(parseRangeDays(''), 30);
  assert.equal(parseRangeDays('abc'), 30);
  assert.equal(parseRangeDays('0'), 1);
  assert.equal(parseRangeDays('-5'), 1);
  assert.equal(parseRangeDays('9999'), 365);
  assert.equal(parseRangeDays('30'), 30);
  assert.equal(parseRangeDays('7.9'), 7);
  assert.equal(parseRangeDays('365'), 365);

  // parseMetricLimit clamping
  assert.equal(parseMetricLimit(null), 25);
  assert.equal(parseMetricLimit(undefined, 10), 10);
  assert.equal(parseMetricLimit('abc', 15), 15);
  assert.equal(parseMetricLimit('0'), 1);
  assert.equal(parseMetricLimit('-10'), 1);
  assert.equal(parseMetricLimit('500'), 100);
  assert.equal(parseMetricLimit('12.7'), 12);
});

test('Agent 2: aggregateScanRows decodes Benin%20City + Benin+City, parses UA, strips www., buckets Lagos UTC+1', () => {
  assert.equal(safeDecodeGeoLabel('Benin%20City'), 'Benin City');
  assert.equal(safeDecodeGeoLabel('Benin+City'), 'Benin City');
  assert.equal(safeDecodeGeoLabel('Benin%2520City'), 'Benin City');

  const rows: RawScanRow[] = [
    {
      // 2026-12-24 23:30 UTC => 2026-12-25 00:30 Africa/Lagos (UTC+1)
      scannedAt: new Date('2026-12-24T23:30:00.000Z'),
      country: 'ng',
      city: 'Benin%20City',
      device: null,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
      referrer: 'https://www.instagram.com/reel/abc123#frag',
    },
    {
      // 2026-12-25 14:15 UTC => 2026-12-25 15:15 Africa/Lagos (UTC+1)
      scannedAt: new Date('2026-12-25T14:15:00.000Z'),
      country: 'NG',
      city: 'Benin+City',
      device: 'android',
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
      referrer: 'https://WWW.Instagram.com/p/xyz',
    },
    {
      // 2026-12-25 14:45 UTC => 2026-12-25 15:45 Africa/Lagos (UTC+1)
      scannedAt: new Date('2026-12-25T14:45:00.000Z'),
      country: 'gb',
      city: 'London',
      device: 'desktop',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0',
      referrer: null,
    },
    {
      // 2026-12-26 00:05 UTC => 2026-12-26 01:05 Africa/Lagos (UTC+1)
      scannedAt: new Date('2026-12-26T00:05:00.000Z'),
      country: null,
      city: null,
      device: 'unknown',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Firefox/127.0',
      referrer: '   ',
    },
  ];

  const agg = aggregateScanRows(rows);
  assert.equal(agg.totalScans, 4);

  // Geo decoding merges Benin%20City and Benin+City into a single bucket
  assert.equal(agg.cities.get('Benin City'), 2);
  assert.equal(agg.cities.get('London'), 1);
  assert.equal(agg.cities.get('Unknown'), 1);
  assert.equal(agg.countries.get('NG'), 2);
  assert.equal(agg.countries.get('GB'), 1);
  assert.equal(agg.countries.get('Unknown'), 1);

  // Device fallback from UA when null or 'unknown'
  assert.equal(agg.devices.get('ios'), 1);
  assert.equal(agg.devices.get('android'), 1);
  assert.equal(agg.devices.get('desktop'), 2);

  // OS & Browser parsing
  assert.equal(agg.os.get('ios'), 1);
  assert.equal(agg.os.get('android'), 1);
  assert.equal(agg.os.get('windows'), 1);
  assert.equal(agg.os.get('macos'), 1);
  assert.equal(agg.browsers.get('safari'), 1);
  assert.equal(agg.browsers.get('chrome'), 1);
  assert.equal(agg.browsers.get('edge'), 1);
  assert.equal(agg.browsers.get('firefox'), 1);

  // Referrer fragment stripping & www. stripping
  assert.equal(agg.referrers.get('https://www.instagram.com/reel/abc123'), 1);
  assert.equal(agg.referrers.get('Direct'), 2);
  assert.equal(agg.referringDomains.get('instagram.com'), 2);
  assert.equal(agg.referringDomains.get('Direct'), 2);

  // Africa/Lagos UTC+1 date & hour bucketing (midnight rollover check!)
  assert.deepEqual(agg.dailySeries, [
    { date: '2026-12-25', scans: 3 },
    { date: '2026-12-26', scans: 1 },
  ]);
  assert.equal(agg.hours.size, 24);
  assert.equal(agg.hours.get('00'), 1); // 23:30 UTC -> 00:30 WAT
  assert.equal(agg.hours.get('15'), 2); // 14:15 & 14:45 UTC -> 15:xx WAT
  assert.equal(agg.hours.get('01'), 1); // 00:05 UTC -> 01:05 WAT
  assert.equal(agg.hours.get('23'), 0);

  // buildDimensionPayload for EVERY dimension + limit truncation + share accuracy
  const since = new Date('2026-11-25T00:00:00.000Z');
  const until = new Date('2026-12-26T00:00:00.000Z');

  for (const dim of METRIC_DIMENSIONS) {
    const payload = buildDimensionPayload({
      dimension: dim,
      days: 30,
      limit: 2,
      environment: 'live',
      activeLinks: 3,
      lifetimeScans: 100,
      since,
      until,
      truncated: false,
      agg,
    }) as Record<string, any>;

    assert.equal(payload.dimension, dim);
    assert.equal(payload.range_days, 30);
    assert.equal(payload.environment, 'live');
    assert.equal(payload.total_scans, 4);
    assert.equal(payload.since, since.toISOString());
    assert.equal(payload.until, until.toISOString());
    assert.equal('truncated' in payload, false);

    if (dim === 'summary') {
      assert.equal(payload.active_links, 3);
      assert.equal(payload.lifetime_scans, 100);
      assert.equal(payload.top_country, 'NG');
      assert.equal(payload.top_city, 'Benin City');
      assert.equal(payload.top_device, 'desktop');
      assert.equal(payload.peak_hour, '15');
      assert.equal(payload.timezone, 'Africa/Lagos');
    } else if (dim === 'daily') {
      assert.equal(payload.timezone, 'Africa/Lagos');
      assert.equal(payload.series.length, 2);
      assert.equal(payload.buckets[0].value, '2026-12-25');
      assert.equal(payload.buckets[0].count, 3);
      assert.equal(payload.buckets[0].share, 75);
      assert.equal(payload.buckets[1].share, 25);
    } else if (dim === 'hours') {
      assert.equal(payload.timezone, 'Africa/Lagos');
      assert.equal(payload.buckets.length, 24);
      assert.equal(payload.buckets[0].value, '00');
      assert.equal(payload.buckets[15].count, 2);
      assert.equal(payload.buckets[15].share, 50);
    } else {
      // limit = 2 truncates categorical dimensions cleanly
      assert.ok(Array.isArray(payload.buckets));
      assert.ok(payload.buckets.length <= 2, `Dimension ${dim} must respect limit=2`);
      assert.equal(payload.limit, 2);
      const sumCounts = payload.buckets.reduce((s: number, b: any) => s + b.count, 0);
      assert.ok(sumCounts <= 4);
    }
  }

  // Exact truncated flag when set
  const truncSummary = buildDimensionPayload({
    dimension: 'summary',
    days: 30,
    limit: 10,
    environment: 'sandbox',
    activeLinks: 1,
    lifetimeScans: 25000,
    since,
    until,
    truncated: true,
    agg,
  }) as Record<string, any>;
  assert.equal(truncSummary.truncated, true);
});

test('Agent 2 DEFECT CHECK: aggregateScanRows totalScans must exclude rows skipped for invalid scannedAt', () => {
  const agg = aggregateScanRows([
    {
      scannedAt: new Date('2026-12-25T10:00:00.000Z'),
      country: 'NG',
      city: 'Lagos',
      device: 'ios',
      userAgent: null,
      referrer: null,
    },
    {
      scannedAt: new Date('not-a-valid-date'),
      country: 'NG',
      city: 'Abuja',
      device: 'android',
      userAgent: null,
      referrer: null,
    },
  ]);

  const countedInDaily = agg.dailySeries.reduce((sum, pt) => sum + pt.scans, 0);
  assert.equal(
    agg.totalScans,
    countedInDaily,
    `BUG in lib/api/v1/metrics.ts:186 — totalScans is rows.length (${agg.totalScans}) instead of valid processed rows (${countedInDaily}), skewing share percentages when any row has an invalid scannedAt.`
  );
});

test('Agent 2: Metrics API routes enforce withProblemHandler, analytics:read, tenant/env isolation, 400 & 404 Problem JSON', () => {
  const routes = [
    'app/api/v1/links/[id]/metrics/route.ts',
    'app/api/v1/links/[id]/metrics/[dimension]/route.ts',
    'app/api/v1/workspace/metrics/[dimension]/route.ts',
  ];

  for (const rel of routes) {
    const src = read(rel);
    assert.ok(src.includes('withProblemHandler'), `${rel} must wrap handler with withProblemHandler`);
    assert.ok(src.includes("resolveV1Auth(req, 'analytics:read')"), `${rel} must enforce analytics:read`);
    assert.ok(src.includes('workspaceOwnerId: auth.actor.workspaceOwnerId'), `${rel} must scope to workspaceOwnerId`);
    assert.ok(src.includes('environment: auth.actor.environment'), `${rel} must isolate live vs sandbox`);
    assert.ok(src.includes('ENTITLEMENTS[auth.actor.tier]?.analytics_range_days'), `${rel} must bound days by plan entitlement`);
  }

  for (const rel of routes.slice(1)) {
    const src = read(rel);
    assert.ok(src.includes('!isValidMetricDimension('), `${rel} must reject unknown dimensions`);
    assert.ok(src.includes('status: 400'), `${rel} must return HTTP 400 Problem JSON for unknown dimension`);
  }

  for (const rel of routes.slice(0, 2)) {
    const src = read(rel);
    assert.ok(src.includes('!scoped.found || !scoped.link'), `${rel} must handle missing link`);
    assert.ok(src.includes('status: 404'), `${rel} must return HTTP 404 Problem JSON for missing link`);
  }

  // loadScopedScans filters archived links & enforces userId + environment
  const metricsLib = read('lib/api/v1/metrics.ts');
  assert.ok(metricsLib.includes('isArchived: false'), 'loadScopedScans must exclude archived links');
  assert.ok(metricsLib.includes('userId: params.workspaceOwnerId'), 'loadScopedScans must scope by workspaceOwnerId');
  assert.ok(metricsLib.includes('environment: params.environment'), 'loadScopedScans must scope by environment');
});

test('Agent 2: /api/v1/pages/[id] contract (GET/PATCH/DELETE, RBAC, sandbox_restricted, slugFold 409, is_edited, soft-archive)', () => {
  const src = read('app/api/v1/pages/[id]/route.ts');

  for (const method of ['GET', 'PATCH', 'DELETE']) {
    assert.match(src, new RegExp(`export const ${method} = withProblemHandler`), `pages/[id] must export ${method} wrapped in withProblemHandler`);
  }

  assert.ok(src.includes("resolveV1Auth(req, 'pages:read')"), 'GET must require pages:read');
  assert.equal((src.match(/resolveV1Auth\(req, 'pages:write'\)/g) || []).length, 2, 'PATCH and DELETE must require pages:write');
  assert.equal((src.match(/code:\s*'sandbox_restricted'/g) || []).length, 3, 'GET/PATCH/DELETE must all block sandbox keys with 403 sandbox_restricted');

  // Reserved slug & slugFold uniqueness 409
  assert.ok(src.includes('isReservedRootSlug(cleanSlug)'), 'PATCH must reject reserved root slugs');
  assert.ok(src.includes('prisma.page.findUnique({ where: { slugFold }'), 'PATCH must enforce case-insensitive slugFold uniqueness');
  assert.equal((src.match(/status:\s*409/g) || []).length >= 2, true, 'PATCH must return 409 for reserved and duplicate slugs');

  // is_edited comparison using stable serialization preserving publishedDoc
  assert.ok(src.includes('function stableSerialize('), 'Must use key-order-independent stableSerialize');
  assert.ok(src.includes('function computeIsEdited(doc: unknown, publishedDoc: unknown)'), 'Must compute is_edited from doc vs publishedDoc');
  assert.ok(src.includes('if (publishedDoc === null || publishedDoc === undefined) return false;'), 'Draft-only pages with null publishedDoc must report is_edited: false');
  assert.ok(src.includes('is_edited: computeIsEdited(p.doc, p.publishedDoc)'), 'serializePage must expose is_edited');
  assert.equal(/publishedDoc\s*:/.test(src.slice(src.indexOf('const updateData'))), false, 'PATCH must NOT overwrite publishedDoc');

  // Soft-archive DELETE (never hard prisma.page.delete)
  assert.equal(src.includes('prisma.page.delete('), false, 'DELETE must soft-archive, never hard-delete');
  assert.ok(src.includes("publicationState: 'archived'"), 'DELETE must set publicationState to archived');
  assert.ok(src.includes('archivedAt: existing.archivedAt ?? new Date()'), 'DELETE must preserve existing archivedAt timestamp');
});

test('Agent 2: generateOpenApiSpec() is 1.3.0 with all new paths, MetricBucket schema, and zero forbidden terms', () => {
  const spec = generateOpenApiSpec('https://dynamicqr.co');
  assert.equal(spec.openapi, '3.1.0');
  assert.equal(spec.info.version, '1.3.0');

  const paths = Object.keys(spec.paths);
  for (const requiredPath of [
    '/links/{id}/metrics',
    '/links/{id}/metrics/{dimension}',
    '/workspace/metrics/{dimension}',
    '/pages/{id}',
  ]) {
    assert.ok(paths.includes(requiredPath), `OpenAPI spec missing required path: ${requiredPath}`);
  }

  // Verify HTTP methods
  assert.ok('get' in (spec.paths as any)['/links/{id}/metrics']);
  assert.ok('get' in (spec.paths as any)['/links/{id}/metrics/{dimension}']);
  assert.ok('get' in (spec.paths as any)['/workspace/metrics/{dimension}']);
  assert.ok('get' in (spec.paths as any)['/pages/{id}']);
  assert.ok('patch' in (spec.paths as any)['/pages/{id}']);
  assert.ok('delete' in (spec.paths as any)['/pages/{id}']);

  // MetricBucket & Page.is_edited schemas
  const bucketSchema = (spec.components.schemas as any).MetricBucket;
  assert.ok(bucketSchema, 'OpenAPI spec must define MetricBucket schema');
  assert.deepEqual(bucketSchema.required, ['value', 'count', 'share']);
  assert.ok((spec.components.schemas as any).Page?.properties?.is_edited, 'Page schema must define is_edited');

  const serialized = JSON.stringify(spec);
  for (const pattern of [/Bitly/i, /Linktree/i, /Appendix/i, /Workstream/i]) {
    assert.equal(pattern.test(serialized), false, `OpenAPI spec must not contain forbidden term ${pattern}`);
  }
});

test('Agent 2: /docs page and /docs/llms.txt cover #metrics, #sdks, #sandbox, #mcp, 5 languages, MCP clients, zero leaks', async () => {
  const docsPage = read('app/docs/page.tsx');
  const llmsRes = await getLlmsTxt();
  assert.equal(llmsRes.status, 200);
  const llmsText = await llmsRes.text();

  for (const sectionId of ['metrics', 'sdks', 'sandbox', 'mcp']) {
    assert.ok(docsPage.includes(`id="${sectionId}"`), `app/docs/page.tsx must render section #${sectionId}`);
    assert.ok(docsPage.includes(`id: '${sectionId}'`), `app/docs/page.tsx NAV_GROUPS must include ${sectionId}`);
  }

  // 5-language switcher
  for (const lang of ['cURL', 'TypeScript', 'Python', 'Go', 'Java']) {
    assert.ok(docsPage.includes(lang), `app/docs/page.tsx must include language: ${lang}`);
  }
  assert.ok(docsPage.includes('openapi-generator-cli'), 'Docs must include openapi-generator-cli commands');
  assert.ok(docsPage.includes('@dynamicqr/sdk'), 'Docs must mention @dynamicqr/sdk');
  assert.ok(llmsText.includes('@dynamicqr/sdk'), 'llms.txt must mention @dynamicqr/sdk');
  assert.ok(llmsText.includes('openapi-generator-cli'), 'llms.txt must mention openapi-generator-cli');

  // ChatGPT / Claude / Cursor MCP guides
  for (const client of ['ChatGPT', 'Claude', 'Cursor']) {
    assert.ok(docsPage.includes(client), `Docs MCP section must cover ${client}`);
  }

  // llms.txt includes all new v1.3.0 endpoints
  for (const ep of [
    '/api/v1/links/{id}/metrics',
    '/api/v1/links/{id}/metrics/{dimension}',
    '/api/v1/workspace/metrics/{dimension}',
    '/api/v1/pages/{id}',
    'is_edited',
  ]) {
    assert.ok(llmsText.includes(ep), `llms.txt missing: ${ep}`);
  }

  // Zero forbidden competitor/jargon strings
  for (const [name, content] of [
    ['app/docs/page.tsx', docsPage],
    ['app/docs/llms.txt', llmsText],
  ] as const) {
    for (const pattern of [/Bitly/i, /Linktree/i, /Appendix\s+[A-E]/i, /Workstream\s+[A-Z]/i]) {
      assert.equal(pattern.test(content), false, `Forbidden leak ${pattern} found in ${name}`);
    }
  }
});

test('Agent 1 & 2: Zero competitor leaks or alert() across all audited files', () => {
  const files = [
    'components/WorkspaceHomeLaunchpad.tsx',
    'components/WorkspaceOverviewTab.tsx',
    'components/WorkspaceShell.tsx',
    'components/WorkspaceSubpageLayout.tsx',
    'lib/api/v1/metrics.ts',
    'app/api/v1/links/[id]/metrics/route.ts',
    'app/api/v1/links/[id]/metrics/[dimension]/route.ts',
    'app/api/v1/workspace/metrics/[dimension]/route.ts',
    'app/api/v1/pages/[id]/route.ts',
    'lib/api/v1/openapi.ts',
    'app/docs/llms.txt/route.ts',
    'app/docs/page.tsx',
  ];

  for (const rel of files) {
    const src = read(rel);
    for (const pattern of [/Bitly/i, /Linktree/i, /TinyURL/i]) {
      assert.equal(pattern.test(src), false, `Competitor reference ${pattern} found in ${rel}`);
    }
    assert.equal(src.includes('999999'), false, `Magic limit 999999 found in ${rel}`);
  }
});
