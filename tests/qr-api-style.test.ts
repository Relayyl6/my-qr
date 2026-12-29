import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildQrImageUrls,
  computeQrAutoFix,
  normalizeHexColor,
  parseQrRenderSize,
  parseQrStyleInput,
  parseQrStyleQueryOverrides,
  QR_STUDIO_PRESETS,
  serializeQrStyle,
  signQrImageToken,
  toServerQrRenderOptions,
  validateQrStyleForTier,
  verifyQrImageToken,
} from '../lib/qr/apiStyle';
import { PNG } from 'pngjs';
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

test('All 10 QR studio presets validate cleanly and respect Free vs Pro tiers', () => {
  assert.equal(QR_STUDIO_PRESETS.length, 10);
  for (const preset of QR_STUDIO_PRESETS) {
    const parsed = parseQrStyleInput(undefined, undefined, preset.id);
    assert.equal(parsed.ok, true, `Preset ${preset.id} should parse`);
    if (!parsed.ok) continue;
    const checked = validateQrStyleForTier({
      style: parsed.style,
      tier: preset.requires_plan,
    });
    assert.equal(checked.ok, true, `Preset ${preset.id} should validate on ${preset.requires_plan}`);
  }
});

test('Auto-fix suggests and repairs unreadable QR styles', () => {
  const broken = parseQrStyleInput({ fg: '#EEEEEE', bg: '#FFFFFF', margin_modules: 1, logo_size_pct: 32 });
  assert.equal(broken.ok, true);
  if (!broken.ok) return;

  const suggestion = computeQrAutoFix(broken.style);
  assert.ok(suggestion);
  assert.equal(suggestion.fg, '#11140F');
  assert.equal(suggestion.margin_modules, 4);
  assert.equal(suggestion.ecc, 'H');

  const rejected = validateQrStyleForTier({ style: broken.style, tier: 'pro' });
  assert.equal(rejected.ok, false);
  if (!rejected.ok) {
    assert.equal(rejected.status, 422);
    assert.ok(rejected.autoFix);
  }

  const healed = validateQrStyleForTier({ style: broken.style, tier: 'pro', autoFix: true });
  assert.equal(healed.ok, true);
  if (healed.ok) {
    assert.equal(healed.autoFixApplied, true);
    assert.ok(healed.scanCheck.score >= 85);
  }
});

test('Branded frames, radial/angled gradients, custom PNG shapes, and poster PDF render cleanly', () => {
  for (const frameStyle of ['bottom-label', 'top-label', 'card-badge', 'floating-pill'] as const) {
    const parsed = parseQrStyleInput({
      gradient: ['#0F766E', '#1D4ED8'],
      gradient_type: 'radial',
      gradient_angle: 45,
      dot_shape: 'diamond',
      eye_frame: 'circle',
      eye_ball: 'circle',
      frame: { style: frameStyle, label: 'VIEW MENU', color: '#0F766E' },
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) continue;

    const opts = toServerQrRenderOptions({
      value: 'https://my-qr-sandy.vercel.app/menu',
      style: parsed.style,
      size: 320,
      title: 'Velvet Menu',
      caption: 'Scan to browse today',
    });

    const svg = renderServerQrSvg(opts);
    assert.ok(svg.includes('radialGradient'));
    assert.ok(svg.includes('VIEW MENU'));

    const pngBuf = renderServerQrPngBuffer(opts);
    const png = PNG.sync.read(pngBuf);
    assert.ok(png.height > png.width, `Framed PNG (${frameStyle}) should be taller than wide`);

    const pdfBuf = renderServerQrPdfBuffer(opts);
    const pdfAscii = pdfBuf.subarray(0, pdfBuf.length).toString('ascii');
    assert.ok(pdfAscii.startsWith('%PDF-1.4'));
    assert.ok(pdfAscii.includes('/Helvetica-Bold'));
    assert.ok(pdfAscii.includes('Velvet Menu'));
  }

  for (const shape of ['hex', 'cross', 'horizontal-bars', 'vertical-bars', 'dots']) {
    const parsed = parseQrStyleInput({ dot_shape: shape, eye_frame: 'rounded', eye_ball: 'rounded' });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) continue;
    const pngBuf = renderServerQrPngBuffer(
      toServerQrRenderOptions({ value: 'https://example.com', style: parsed.style, size: 256 })
    );
    assert.deepEqual(Array.from(pngBuf.subarray(0, 4)), [0x89, 0x50, 0x4e, 0x47]);
  }
});

test('OpenAPI documents signed public QR image URLs and full qr_style customization', () => {
  const spec = generateOpenApiSpec('https://my-qr-sandy.vercel.app');
  assert.ok(spec.paths['/qr/presets']);
  assert.ok(spec.paths['/qr/render']);
  assert.ok(spec.paths['/qr/batch']);
  assert.ok(spec.paths['/qr/{file}']);
  assert.deepEqual((spec.paths['/qr/{file}'].get as any).security, []);
  const qrFileParams = (spec.paths['/qr/{file}'].get as any).parameters.map((p: any) => p.name);
  for (const expected of ['preset', 'frame', 'frame_label', 'gradient_type', 'gradient_angle', 'download', 'auto_fix']) {
    assert.ok(qrFileParams.includes(expected), `Missing /qr/{file} param ${expected}`);
  }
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
