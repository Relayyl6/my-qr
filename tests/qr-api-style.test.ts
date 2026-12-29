import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildQrImageUrls,
  normalizeHexColor,
  parseQrRenderSize,
  parseQrStyleInput,
  parseQrStyleQueryOverrides,
  serializeQrStyle,
  signQrImageToken,
  toServerQrRenderOptions,
  validateQrStyleForTier,
  verifyQrImageToken,
} from '../lib/qr/apiStyle';
import {
  renderServerQrPdfBuffer,
  renderServerQrPngBuffer,
  renderServerQrSvg,
} from '../lib/qr/serverRenderer';
import { generateOpenApiSpec } from '../lib/api/v1/openapi';

test('QR API style parser normalizes colors, gradients, shapes, aliases, and blocks unsafe logos', () => {
  assert.deepEqual(normalizeHexColor('007a52'), { ok: true, value: '#007A52' });
  assert.deepEqual(normalizeHexColor('#11140f'), { ok: true, value: '#11140F' });
  assert.deepEqual(normalizeHexColor('transparent', { allowTransparent: true }), { ok: true, value: 'transparent' });
  assert.equal(normalizeHexColor('transparent').ok, false);
  assert.equal(normalizeHexColor('not-a-color').ok, false);

  const parsed = parseQrStyleInput({
    fg: '#007a52',
    bg: 'ffffff',
    eye_frame_color: '11140f',
    eye_ball_color: '#0f172a',
    gradient: { from: '#007a52', to: '#0e7490' },
    dot_shape: 'rounded',
    eye_frame: 'leaf',
    eye_ball: 'circle',
    margin_modules: 4,
    logo_url: 'https://example.com/logo.png',
  });
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.style.dotShape, 'rounded-square');
  assert.deepEqual(parsed.style.gradientColors, ['#007A52', '#0E7490']);
  assert.equal(parsed.style.ecc, 'H'); // auto-elevated when logo_url is set
  assert.equal(parsed.style.logoSizePct, 18);

  const serialized = serializeQrStyle(parsed.style);
  assert.equal(serialized.fg, '#007A52');
  assert.equal(serialized.eye_frame_color, '#11140F');

  const xssLogo = parseQrStyleInput({ logo_url: 'javascript:alert(1)' });
  assert.equal(xssLogo.ok, false);
  const svgLogo = parseQrStyleInput({ logo_url: 'data:image/svg+xml;base64,PHN2Zz4=' });
  assert.equal(svgLogo.ok, false);
});

test('QR API style enforces Free+ colors, Pro+ shapes/logos, and worst-case gradient scannability', () => {
  const colored = parseQrStyleInput({ fg: '#007A52', bg: '#FFFFFF' });
  assert.equal(colored.ok, true);
  if (!colored.ok) return;
  assert.equal(validateQrStyleForTier({ style: colored.style, tier: 'anonymous' }).ok, false);
  assert.equal(validateQrStyleForTier({ style: colored.style, tier: 'free' }).ok, true);

  const shaped = parseQrStyleInput({ fg: '#007A52', bg: '#FFFFFF', dot_shape: 'dots' });
  assert.equal(shaped.ok, true);
  if (!shaped.ok) return;
  const freeShaped = validateQrStyleForTier({ style: shaped.style, tier: 'free' });
  assert.equal(freeShaped.ok, false);
  if (!freeShaped.ok) assert.equal(freeShaped.status, 403);
  assert.equal(validateQrStyleForTier({ style: shaped.style, tier: 'pro' }).ok, true);

  // Gradient with one unreadable yellow stop on white must fail scannability
  const badGrad = parseQrStyleInput({ gradient: ['#11140F', '#FFFFEE'], bg: '#FFFFFF' });
  assert.equal(badGrad.ok, true);
  if (!badGrad.ok) return;
  const badRes = validateQrStyleForTier({ style: badGrad.style, tier: 'pro' });
  assert.equal(badRes.ok, false);
  if (!badRes.ok) {
    assert.equal(badRes.status, 422);
    assert.equal(badRes.code, 'qr_not_scannable');
  }
});

test('QR signed image URLs verify HMAC tokens and render SVG, PNG, and PDF bytes', () => {
  const urls = buildQrImageUrls({
    origin: 'https://my-qr-sandy.vercel.app',
    linkId: 'lnk_123',
    shortCode: 'spring26',
    version: 3,
  });
  assert.ok(urls.image_url.includes('/api/v1/qr/spring26.png?v=3&sig='));
  assert.ok(urls.svg_url.includes('/api/v1/qr/spring26.svg?v=3&sig='));
  assert.ok(urls.pdf_url.includes('/api/v1/qr/spring26.pdf?v=3&sig='));
  assert.ok(urls.api_url.endsWith('/api/v1/links/lnk_123/qr'));

  const sig = signQrImageToken('lnk_123', 'spring26');
  assert.equal(verifyQrImageToken('lnk_123', 'spring26', sig), true);
  assert.equal(verifyQrImageToken('lnk_123', 'other26', sig), false);
  assert.equal(verifyQrImageToken('lnk_123', 'spring26', 'bad_sig'), false);

  const overrides = parseQrStyleQueryOverrides(
    new URLSearchParams('fg=007A52&bg=FFFFFF&gradient=007A52,0EA5E9&dot_shape=dots&margin=4')
  );
  assert.deepEqual(overrides?.gradient, ['#007A52', '#0EA5E9'].map((s) => s.slice(1)));
  assert.equal(parseQrRenderSize('99999'), 2048);
  assert.equal(parseQrRenderSize('10'), 256);

  const parsed = parseQrStyleInput({
    fg: '#007A52',
    bg: '#FFFFFF',
    eye_frame_color: '#11140F',
    gradient: ['#007A52', '#0E7490'],
    dot_shape: 'dots',
  });
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const opts = toServerQrRenderOptions({
    value: 'https://my-qr-sandy.vercel.app/spring26',
    style: parsed.style,
    size: 512,
    title: 'Spring QR',
  });
  const svg = renderServerQrSvg(opts);
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('#007A52'));
  assert.ok(svg.includes('#0E7490'));

  const png = renderServerQrPngBuffer(opts);
  assert.deepEqual(Array.from(png.subarray(0, 4)), [0x89, 0x50, 0x4e, 0x47]);

  const pdf = renderServerQrPdfBuffer(opts);
  assert.equal(pdf.subarray(0, 8).toString('ascii'), '%PDF-1.4');
});

test('OpenAPI documents signed public QR image URLs and full qr_style customization', () => {
  const spec = generateOpenApiSpec('https://my-qr-sandy.vercel.app');
  assert.ok(spec.paths['/qr/{file}']);
  assert.deepEqual((spec.paths['/qr/{file}'].get as any).security, []);
  const postLinkBody = (spec.paths['/links'].post as any).requestBody.content['application/json'].schema;
  assert.ok(postLinkBody.properties.qr_style);
  const qrFormatEnum = (spec.paths['/links/{id}/qr'].get as any).parameters.find(
    (p: any) => p.name === 'format'
  ).schema.enum;
  assert.deepEqual(qrFormatEnum, ['svg', 'png', 'pdf', 'json']);
  const wifiProps = (spec.paths['/wifi'].post as any).requestBody.content['application/json'].schema.properties;
  assert.ok(wifiProps.qr_style);
  assert.ok(wifiProps.include_png);
});
