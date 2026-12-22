import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ANON_MAX_LIVE_LINKS,
  canAnonCreateAnotherLink,
  createAnonSessionToken,
  resolveAnonTokenFromHeadersAndCookies,
  shouldUseSecureAnonCookie,
  verifyAnonSessionToken,
} from '../lib/anon/quickCreate';

test('Workstream Q: anonymous session tokens sign & verify with HMAC and reject tampering', () => {
  const { sessionId, signedToken } = createAnonSessionToken();
  assert.equal(verifyAnonSessionToken(signedToken), sessionId);

  // Tampered payload or signature must fail
  assert.equal(verifyAnonSessionToken(`${sessionId}.invalid`), null);
  assert.equal(verifyAnonSessionToken(`deadbeefdeadbeef.${signedToken.split('.')[1]}`), null);
  assert.equal(verifyAnonSessionToken(''), null);
  assert.equal(verifyAnonSessionToken(null), null);
});

test('Workstream Q: anonymous quick-create enforces 5 live link cap from ENTITLEMENTS', () => {
  assert.equal(ANON_MAX_LIVE_LINKS, 5);
  assert.deepEqual(canAnonCreateAnotherLink(0), { allowed: true, remaining: 5, limit: 5 });
  assert.deepEqual(canAnonCreateAnotherLink(4), { allowed: true, remaining: 1, limit: 5 });
  assert.deepEqual(canAnonCreateAnotherLink(5), { allowed: false, remaining: 0, limit: 5 });
  assert.deepEqual(canAnonCreateAnotherLink(9), { allowed: false, remaining: 0, limit: 5 });
});

test('Device-persisted anonymous token resolves across header/body fallback and stays localhost-safe', () => {
  const { sessionId, signedToken } = createAnonSessionToken();

  const viaHeader = resolveAnonTokenFromHeadersAndCookies({
    cookieToken: null,
    headerToken: signedToken,
  });
  assert.equal(viaHeader.sessionId, sessionId);
  assert.equal(viaHeader.fromCookie, false);

  const tampered = resolveAnonTokenFromHeadersAndCookies({
    cookieToken: `${sessionId}.bad`,
    headerToken: signedToken,
  });
  assert.equal(tampered.sessionId, sessionId);
  assert.equal(tampered.fromCookie, false);

  const localhostReq = {
    url: 'http://localhost:3000/api/anon/links',
    headers: new Headers({ host: 'localhost:3000' }),
  };
  assert.equal(shouldUseSecureAnonCookie(localhostReq), false);

  const httpsReq = {
    url: 'https://my-qr-sandy.vercel.app/api/anon/links',
    headers: new Headers({ host: 'my-qr-sandy.vercel.app', 'x-forwarded-proto': 'https' }),
  };
  assert.equal(shouldUseSecureAnonCookie(httpsReq), true);

  const scrapeSrc = fs.readFileSync(
    path.join(process.cwd(), 'app/api/short-links/scrape-meta/route.ts'),
    'utf8'
  );
  assert.ok(scrapeSrc.includes('export async function POST'));
  assert.ok(scrapeSrc.includes('export async function GET'));
  assert.ok(scrapeSrc.includes('metadata:'));
});

test('Anonymous claim mirrors into Short Links, honors admin unlimited quota, and clears cookie reliably', () => {
  const claimSrc = fs.readFileSync(
    path.join(process.cwd(), 'app/api/anon/claim/route.ts'),
    'utf8'
  );
  assert.ok(claimSrc.includes('isEffectiveAdminEmail'));
  assert.ok(claimSrc.includes("type: 'shortener'"));
  assert.ok(claimSrc.includes('rootShortCode'));
  assert.ok(claimSrc.includes('maxAge: 0'));

  const shellSrc = fs.readFileSync(
    path.join(process.cwd(), 'components/WorkspaceShell.tsx'),
    'utf8'
  );
  assert.ok(shellSrc.includes("dqr_post_claim_section"));
  assert.ok(shellSrc.includes('href="/analytics"'));
  assert.ok(shellSrc.includes('href="/pages"'));
  assert.ok(shellSrc.includes('href="/integrations"'));
  assert.ok(shellSrc.includes('href="/settings"'));
  assert.ok(shellSrc.includes('href="/admin/wrapped"'));
  // Ensure mobile drawer specifically includes PLATFORM links (check count >= 2 for desktop + mobile)
  assert.ok((shellSrc.match(/href="\/analytics"/g) || []).length >= 2);
  assert.ok((shellSrc.match(/href="\/pages"/g) || []).length >= 2);
  assert.ok((shellSrc.match(/href="\/integrations"/g) || []).length >= 2);
  assert.ok((shellSrc.match(/href="\/settings"/g) || []).length >= 2);
  assert.ok((shellSrc.match(/href="\/admin\/wrapped"/g) || []).length >= 2);

  const dropdownSrc = fs.readFileSync(
    path.join(process.cwd(), 'components/NewToolDropdown.tsx'),
    'utf8'
  );
  assert.ok(dropdownSrc.includes('animate-ping'));
  assert.ok(dropdownSrc.includes('Wanna create a business profile?'));
  assert.ok(dropdownSrc.includes('virtual business card'));
});
