import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sniffImageMagicBytes,
  validateUploadedImage,
  MAX_GIF_IMAGE_BYTES,
  MAX_STATIC_IMAGE_BYTES,
} from '../lib/upload/magicBytes';
import { compileEmailDocument, sanitizeEmailUrl } from '../lib/email/composer';

test('Workstream F: magic-byte sniffer accepts valid PNG/JPEG/WebP/GIF and rejects SVG or spoofed payloads', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
  const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0, 1, 0, 0, 0]);
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

  assert.equal(sniffImageMagicBytes(png).detectedMime, 'image/png');
  assert.equal(sniffImageMagicBytes(jpeg).detectedMime, 'image/jpeg');
  assert.equal(sniffImageMagicBytes(gif).detectedMime, 'image/gif');
  assert.equal(sniffImageMagicBytes(webp).detectedMime, 'image/webp');
  assert.equal(sniffImageMagicBytes(svg).valid, false);

  // Enforce 2MB cap on GIF and 5MB cap on PNG
  const bigGif = new Uint8Array(MAX_GIF_IMAGE_BYTES + 1);
  bigGif.set(gif, 0);
  assert.equal(validateUploadedImage(bigGif).valid, false);

  const bigPng = new Uint8Array(MAX_STATIC_IMAGE_BYTES + 1);
  bigPng.set(png, 0);
  assert.equal(validateUploadedImage(bigPng).valid, false);
});

test('Workstream F: EmailDocument compiler escapes HTML, strips javascript: URLs, and outputs HTML + plain text', () => {
  assert.equal(sanitizeEmailUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeEmailUrl('http://insecure.example'), null);
  assert.equal(sanitizeEmailUrl('https://dynamicqr.app/pricing'), 'https://dynamicqr.app/pricing');
  assert.equal(sanitizeEmailUrl('mailto:hi@dynamicqr.app'), 'mailto:hi@dynamicqr.app');

  const compiled = compileEmailDocument({
    subject: 'Spring Release',
    preheader: 'What is new this week',
    blocks: [
      { type: 'heading', text: 'Hello <script>alert(1)</script>' },
      { type: 'paragraph', text: 'Check out our update.' },
      { type: 'button', label: 'Unsafe CTA', href: 'javascript:alert(1)' },
      { type: 'button', label: 'Open App', href: 'https://dynamicqr.app' },
    ],
  });

  assert.equal(compiled.html.includes('<script>'), false);
  assert.equal(compiled.html.includes('javascript:'), false);
  assert.ok(compiled.html.includes('&lt;script&gt;'));
  assert.ok(compiled.html.includes('https://dynamicqr.app'));
  assert.ok(compiled.text.includes('Open App: https://dynamicqr.app'));
});
