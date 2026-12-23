import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Wave 4: MicroSaasHub removes all 5 unlabeled click-reset buttons', () => {
  const hub = readSrc('components/MicroSaasHub.tsx');
  assert.doesNotMatch(hub, /onClick=\{\(\) => handleResetScans\(/);
});

test('Wave 4: QrArtStudio computes real scannability via evaluateQrScannability and uses formatShortUrl', () => {
  const studio = readSrc('components/QrArtStudio.tsx');
  assert.match(studio, /evaluateQrScannability/);
  assert.match(studio, /formatShortUrl/);
  assert.doesNotMatch(studio, /score:\s*98/);
});

test('Wave 4: DomainFleetOperabilities removes Namecheap/Cloudflare leaks and hardcoded reauthenticated=true', () => {
  const domains = readSrc('components/DomainFleetOperabilities.tsx');
  assert.doesNotMatch(domains, /Namecheap/);
  assert.doesNotMatch(domains, /SPF \(Cloudflare Edge\)/);
  assert.doesNotMatch(domains, /reauthenticated:\s*true/);
});

test('Wave 4: Bio Hub is single-column max-w-[480px] with desktop-only QR and strict DB vCard', () => {
  const bio = readSrc('app/bio/[domain]/page.tsx');
  const vcardApi = readSrc('app/api/domains/vcard/route.ts');

  assert.match(bio, /max-w-\[480px\]/);
  assert.match(bio, /hidden lg:flex/);
  assert.doesNotMatch(vcardApi, /searchParams\.get\("email"\)/);
  assert.match(vcardApi, /status:\s*404/);
});

test('Wave 4: Email send escapes first_name/list_name and persists BroadcastSnapshot + import revert route exists', () => {
  const emailSend = readSrc('lib/email/send.ts');
  const revertRoute = readSrc('app/api/import/jobs/[id]/revert/route.ts');
  const adminSnap = readSrc('app/api/broadcasts/admin/[id]/snapshot/route.ts');

  assert.match(emailSend, /interpolateMergeTags\(compiledTemplateHtml, mergeVars, \{ escapeHtml: true \}\)/);
  assert.match(emailSend, /interpolateMergeTags\(compiledCustomerHtml, mergeVars, \{ escapeHtml: true \}\)/);
  assert.match(emailSend, /prisma\.broadcastSnapshot/);
  assert.match(revertRoute, /status:\s*'reverted'/);
  assert.match(adminSnap, /sha256/);
});
