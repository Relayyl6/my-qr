import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { escapeVCardValue, foldVCardLine, generateVCard } from '../lib/vcard';

test('Workstream L2: escapeVCardValue strips CR/LF property injection and escapes RFC 6350 characters', () => {
  const malicious = 'Ada Lovelace\r\nEMAIL:attacker@evil.com';
  const escaped = escapeVCardValue(malicious);
  assert.equal(escaped.includes('\r'), false);
  assert.equal(escaped.includes('\n'), false);

  assert.equal(escapeVCardValue('Acme, Inc.; West\\East'), 'Acme\\, Inc.\\; West\\\\East');
  assert.equal(escapeVCardValue('Line 1\nLine 2', true), 'Line 1\\nLine 2');
});

test('Workstream L2: foldVCardLine wraps lines at <= 75 UTF-8 octets with CRLF + space', () => {
  const longLine = 'NOTE:' + 'A'.repeat(160);
  const folded = foldVCardLine(longLine, 75);
  const parts = folded.split('\r\n');
  assert.ok(parts.length >= 3);
  const encoder = new TextEncoder();
  for (let i = 0; i < parts.length; i++) {
    assert.ok(encoder.encode(parts[i]).length <= 75, `Line ${i} exceeded 75 octets`);
    if (i > 0) {
      assert.ok(parts[i].startsWith(' '), `Continuation line ${i} must start with space`);
    }
  }
});

test('Workstream L2: generateVCard emits valid CRLF RFC 6350 output and rejects injected lines', () => {
  const vcf = generateVCard({
    name: 'Tunde, Bakare\r\nURL:https://evil.test',
    company: 'Adorned; Studio',
    email: 'hello@adorned.ng',
    phone: '+234 800 123 4567',
    note: 'Line one\nLine two with emojis 🌍🚀 and long text ' + 'x'.repeat(100),
  });

  assert.ok(vcf.startsWith('BEGIN:VCARD\r\nVERSION:3.0\r\n'));
  assert.ok(vcf.endsWith('\r\nEND:VCARD'));
  assert.equal(vcf.includes('\r\nURL:https://evil.test'), false);
  assert.ok(vcf.includes('ORG:Adorned\\; Studio'));
});

test('Workstream L1: Bio Hub removes internal infrastructure strings', () => {
  const bioPage = fs.readFileSync(
    path.join(process.cwd(), 'app/bio/[domain]/page.tsx'),
    'utf8'
  );
  assert.equal(bioPage.includes('Edge SSL Verified'), false);
  assert.equal(bioPage.includes('Cloudflare'), false);
  assert.equal(bioPage.includes('Powered by DynamicQR NameLaunch'), false);
  assert.equal(bioPage.includes('Priority Inbox'), false);
});
