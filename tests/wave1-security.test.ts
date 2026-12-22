import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('Wave 1 security: zero navigator.geolocation or clientGeo references remain in app/components/lib', () => {
  const dirs = ['app', 'components', 'lib'];
  const violations: string[] = [];

  function walk(dir: string) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
        const text = fs.readFileSync(full, 'utf8');
        if (/navigator\.geolocation|clientGeo|permissions\.query\(\{\s*name:\s*['"]geolocation['"]/.test(text)) {
          violations.push(path.relative(ROOT, full));
        }
      }
    }
  }

  for (const d of dirs) walk(path.join(ROOT, d));
  assert.deepEqual(violations, [], `Found forbidden geolocation calls in: ${violations.join(', ')}`);
});

test('Wave 1 security: REST v1 links endpoints enforce environment sandbox isolation and canonical ETag', () => {
  const listRoute = readSrc('app/api/v1/links/route.ts');
  const itemRoute = readSrc('app/api/v1/links/[id]/route.ts');
  const authHelper = readSrc('lib/api/v1/auth.ts');

  assert.match(listRoute, /environment:\s*auth\.actor\.environment/);
  assert.match(itemRoute, /environment:\s*auth\.actor\.environment/);
  assert.match(itemRoute, /ETag:\s*`"\$\{(?:link|updated)\.version\}"`/);
  assert.match(authHelper, /ipMatchesAllowlist/);
  assert.match(authHelper, /roleAllowsScope/);
  assert.match(authHelper, /rest_api_live_keys/);
});

test('Wave 1 security: DNS route and domain actions enforce authenticated ownership checks', () => {
  const dnsRoute = readSrc('app/api/domains/[orderId]/dns/route.ts');
  const domainActions = readSrc('app/domains-actions.ts');
  const copilotRoute = readSrc('app/api/workspace/copilot/route.ts');
  const wrappedPage = readSrc('app/wrapped/[slug]/page.tsx');

  assert.match(dnsRoute, /if \(!user\) return null/);
  assert.match(domainActions, /getUserDomainOrders/);
  assert.match(copilotRoute, /status:\s*401/);
  assert.match(wrappedPage, /if \(!isReadable\)[\s\S]*?notFound\(\)/);
});

test('Wave 1 security: /id/[shortCode] preserves mixed-case Base62 lookup and /q/[code] rewrite exists', () => {
  const idRoute = readSrc('app/id/[shortCode]/route.ts');
  const qRoute = readSrc('app/q/[code]/route.ts');

  assert.match(idRoute, /shortCode:\s*rawDecoded/);
  assert.match(qRoute, /export async function GET/);
});
