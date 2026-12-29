import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildQrImageUrls,
  computeQrAutoFix,
  computeQrPrintSpec,
  getAllowedQrFormatsForTier,
  normalizeHexColor,
  parsePrintOptions,
  parseQrRenderSize,
  parseQrStyleInput,
  parseQrStyleQueryOverrides,
  QR_STUDIO_PRESETS,
  serializeQrStyle,
  signQrImageToken,
  toServerQrRenderOptions,
  validatePrintOptionsForTier,
  validateQrFormatForTier,
  validateQrStyleForTier,
  verifyQrImageToken,
} from '../lib/qr/apiStyle';
import { PNG } from 'pngjs';
import {
  renderServerQrEpsBuffer,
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

test('Physical print features: PNG pHYs DPI, EPS vector, print sheets, crop marks, logo plate, corner radius, print_spec', () => {
  assert.equal(parsePrintOptions({ dpi: 50 }).ok, false);
  assert.equal(parsePrintOptions({ print_width_mm: 2 }).ok, false);
  assert.equal(parsePrintOptions({ paper_size: 'tabloid-bogus' }).ok, false);
  assert.equal(parsePrintOptions({ print_layout: 'billboard' }).ok, false);
  assert.equal(parsePrintOptions({ bleed_mm: 20 }).ok, false);

  const printRes = parsePrintOptions({
    dpi: 300,
    print_width_mm: 80,
    paper_size: 'a4',
    print_layout: 'table-tent',
    crop_marks: true,
    cut_lines: true,
    bleed_mm: 3,
  });
  assert.equal(printRes.ok, true);
  if (!printRes.ok) return;
  assert.equal(validatePrintOptionsForTier({ print: printRes.print, tier: 'free' }).ok, false);
  assert.equal(validatePrintOptionsForTier({ print: printRes.print, tier: 'pro' }).ok, true);

  const styleRes = parseQrStyleInput({
    fg: '#006B47',
    bg: '#FFFFFF',
    corner_radius_pct: 10,
    border_color: '#11140F',
    border_width_pct: 2,
    show_short_url: true,
    logo_url: 'https://example.com/logo.png',
    logo_crop: 'circle',
    logo_padding_pct: 12,
    logo_bg_color: '#FFFFFF',
  });
  assert.equal(styleRes.ok, true);
  if (!styleRes.ok) return;

  const readySpec = computeQrPrintSpec({
    value: 'https://my-qr-sandy.vercel.app/menu',
    style: styleRes.style,
    sizePx: 1024,
    print: printRes.print,
  });
  assert.equal(readySpec.is_print_ready, true);
  assert.equal(readySpec.dpi, 300);
  assert.equal(readySpec.warnings.length, 0);

  const tinySpec = computeQrPrintSpec({
    value: 'https://my-qr-sandy.vercel.app/menu',
    style: styleRes.style,
    sizePx: 256,
    print: { ...printRes.print, dpi: 72, printWidthMm: 10 },
  });
  assert.equal(tinySpec.is_print_ready, false);
  assert.ok(tinySpec.warnings.length >= 2);

  const renderOpts = toServerQrRenderOptions({
    value: 'https://my-qr-sandy.vercel.app/menu',
    style: styleRes.style,
    size: 320,
    title: 'Cafe Menu',
    caption: 'Order at your table',
    shortUrlLabel: 'https://my-qr-sandy.vercel.app/menu',
    print: printRes.print,
  });
  const pngBuf = renderServerQrPngBuffer(renderOpts);
  const physIdx = pngBuf.indexOf(Buffer.from('pHYs', 'ascii'));
  assert.ok(physIdx > 8, 'PNG must include pHYs DPI chunk');
  const ppmX = pngBuf.readUInt32BE(physIdx + 4);
  const unit = pngBuf.readUInt8(physIdx + 12);
  assert.equal(unit, 1);
  assert.ok(Math.abs(ppmX - 11811) <= 1, `Expected ~11811 px/m for 300 DPI, got ${ppmX}`);
  assert.ok(PNG.sync.read(pngBuf).height > 320, 'Short URL footer should increase PNG height');

  const svg = renderServerQrSvg(renderOpts);
  assert.ok(svg.includes('width="80mm"'));
  assert.ok(svg.includes('dqr-card-clip'));
  assert.ok(svg.includes('<circle'));
  assert.ok(svg.includes('my-qr-sandy.vercel.app/menu'));

  const eps = renderServerQrEpsBuffer(renderOpts).toString('ascii');
  assert.ok(eps.startsWith('%!PS-Adobe-3.0 EPSF-3.0'));
  assert.ok(eps.includes('%%BoundingBox:'));
  assert.ok(eps.includes('%%HiResBoundingBox:'));
  assert.ok(eps.includes('setrgbcolor'));
  assert.ok(eps.includes('%%EOF'));

  for (const layout of ['single', 'grid-2x2', 'grid-3x3', 'table-tent', 'sticker-sheet', 'business-card'] as const) {
    const pdf = renderServerQrPdfBuffer({ ...renderOpts, printLayout: layout }).toString('ascii');
    assert.ok(pdf.startsWith('%PDF-1.4'), `PDF (${layout}) should start with %PDF-1.4`);
    assert.ok(pdf.includes('/TrimBox'), `PDF (${layout}) should include TrimBox`);
    assert.ok(pdf.includes('/BleedBox'), `PDF (${layout}) should include BleedBox`);
    if (layout === 'table-tent') {
      assert.ok(pdf.includes('FOLD HERE'), 'table-tent PDF should include fold line label');
    }
  }
});

test('Audit regressions: PDF/EPS crop marks inside bounds, escPdfText, eye colors, unique SVG IDs, query edge cases', () => {
  // 1. escPdfText must never leave a dangling backslash when slicing titles with ')'
  const evilTitle = 'A'.repeat(25) + ')';
  const evilPdf = renderServerQrPdfBuffer({
    value: 'https://my-qr-sandy.vercel.app/test',
    printLayout: 'grid-2x2',
    paperSize: 'a4',
    title: evilTitle,
    description: 'B'.repeat(33) + '(',
    cropMarks: true,
    bleedMm: 3,
  }).toString('ascii');
  assert.ok(evilPdf.includes('(AAAAAAAAAAAAAAAAAAAAAAAAA\\)) Tj'), 'Expected intact escaped ) in grid-2x2 PDF');

  // 2. All PDF crop marks must lie strictly inside MediaBox (0..pageW, 0..pageH)
  for (const bleedMm of [0, 3, 10]) {
    const pdf = renderServerQrPdfBuffer({
      value: 'https://my-qr-sandy.vercel.app/test',
      printLayout: 'single',
      paperSize: 'a4',
      cropMarks: true,
      bleedMm,
    }).toString('ascii');
    const mb = pdf.match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/);
    assert.ok(mb, 'MediaBox must exist');
    const pageW = Number(mb[1]);
    const pageH = Number(mb[2]);
    const lineCoords = Array.from(pdf.matchAll(/(-?[\d.]+) (-?[\d.]+) m (-?[\d.]+) (-?[\d.]+) l S/g));
    assert.equal(lineCoords.length, 8, `Expected 8 PDF crop marks at bleed=${bleedMm}`);
    for (const m of lineCoords) {
      const [x1, y1, x2, y2] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
      assert.ok(x1 >= 0 && x1 <= pageW && x2 >= 0 && x2 <= pageW, `PDF mark X out of MediaBox: ${x1},${x2} vs ${pageW}`);
      assert.ok(y1 >= 0 && y1 <= pageH && y2 >= 0 && y2 <= pageH, `PDF mark Y out of MediaBox: ${y1},${y2} vs ${pageH}`);
    }
  }

  // 3. All EPS crop marks must lie strictly inside %%HiResBoundingBox at bleed 0, 3, 10mm
  for (const bleedMm of [0, 3, 10]) {
    const eps = renderServerQrEpsBuffer({
      value: 'https://my-qr-sandy.vercel.app/test',
      printWidthMm: 80,
      cropMarks: true,
      bleedMm,
      title: 'Title (with) \\ chars',
    }).toString('ascii');
    const bb = eps.match(/%%HiResBoundingBox: 0 0 ([\d.]+) ([\d.]+)/);
    assert.ok(bb, 'HiResBoundingBox must exist');
    const maxW = Number(bb[1]);
    const maxH = Number(bb[2]);
    const segs = Array.from(eps.matchAll(/(-?[\d.]+) (-?[\d.]+) m (-?[\d.]+) (-?[\d.]+) l/g));
    assert.equal(segs.length, 8);
    for (const s of segs) {
      const [x1, y1, x2, y2] = [Number(s[1]), Number(s[2]), Number(s[3]), Number(s[4])];
      assert.ok(x1 >= 0 && x1 <= maxW && x2 >= 0 && x2 <= maxW, `EPS mark X clipped: ${x1},${x2} vs ${maxW}`);
      assert.ok(y1 >= 0 && y1 <= maxH && y2 >= 0 && y2 <= maxH, `EPS mark Y clipped: ${y1},${y2} vs ${maxH}`);
    }
  }

  // 4. Invisible eye_frame_color / eye_ball_color must fail scannability and auto-fix resets them
  const badEyes = parseQrStyleInput({ fg: '#11140F', bg: '#FFFFFF', eye_frame_color: '#FFFFFF', eye_ball_color: '#FFFFFF' });
  assert.equal(badEyes.ok, true);
  if (!badEyes.ok) return;
  const rejectedEyes = validateQrStyleForTier({ style: badEyes.style, tier: 'pro' });
  assert.equal(rejectedEyes.ok, false);
  const healedEyes = validateQrStyleForTier({ style: badEyes.style, tier: 'pro', autoFix: true });
  assert.equal(healedEyes.ok, true);
  if (healedEyes.ok) {
    assert.equal(healedEyes.style.eyeFrameColor, null);
    assert.equal(healedEyes.style.eyeBallColor, null);
  }

  // 5. business-card paper rejects grid/table-tent/sticker-sheet layouts
  assert.equal(parsePrintOptions({ paper_size: 'business-card', print_layout: 'table-tent' }).ok, false);
  assert.equal(parsePrintOptions({ paper_size: 'business-card', print_layout: 'grid-3x3' }).ok, false);
  assert.equal(parsePrintOptions({ paper_size: 'business-card', print_layout: 'business-card' }).ok, true);

  // 6. Empty query params must not coerce to 0; gradient=none clears gradient
  const emptyParsed = parseQrStyleQueryOverrides(new URLSearchParams('margin=&corner_radius=&gradient=none'));
  assert.equal(emptyParsed?.margin_modules, undefined);
  assert.equal(emptyParsed?.corner_radius_pct, undefined);
  assert.equal(emptyParsed?.gradient, null);

  // 7. Plaintext http:// logo_url is rejected; null clears logoSizePct
  assert.equal(parseQrStyleInput({ logo_url: 'http://insecure.example.com/logo.png' }).ok, false);
  const clearedLogo = parseQrStyleInput({ logo_url: null }, { logoUrl: 'https://example.com/a.png', logoSizePct: 20 });
  assert.equal(clearedLogo.ok, true);
  if (clearedLogo.ok) {
    assert.equal(clearedLogo.style.logoUrl, null);
    assert.equal(clearedLogo.style.logoSizePct, 0);
  }

  // 8. Unique SVG gradient IDs prevent inline DOM collisions
  const svgA = renderServerQrSvg({ value: 'https://example.com/a', gradientColors: ['#006B47', '#0E7490'] });
  const svgB = renderServerQrSvg({ value: 'https://example.com/b', gradientColors: ['#006B47', '#0E7490'] });
  const idA = svgA.match(/id="(dqr-grad-[^"]+)"/)?.[1];
  const idB = svgB.match(/id="(dqr-grad-[^"]+)"/)?.[1];
  assert.ok(idA && idB && idA !== idB, `Expected distinct SVG gradient IDs, got ${idA} vs ${idB}`);
});

test('OpenAPI documents signed public QR image URLs and full qr_style customization', () => {
  const spec = generateOpenApiSpec('https://my-qr-sandy.vercel.app');
  assert.ok(spec.paths['/qr/presets']);
  assert.ok(spec.paths['/qr/render']);
  assert.ok(spec.paths['/qr/batch']);
  assert.ok(spec.paths['/qr/{file}']);
  assert.deepEqual((spec.paths['/qr/{file}'].get as any).security, []);
  const qrFileParams = (spec.paths['/qr/{file}'].get as any).parameters.map((p: any) => p.name);
  for (const expected of [
    'preset', 'frame', 'frame_label', 'gradient_type', 'gradient_angle',
    'download', 'auto_fix', 'dpi', 'print_width_mm', 'paper_size', 'print_layout',
    'crop_marks', 'cut_lines', 'bleed_mm', 'logo_crop', 'corner_radius_pct', 'border_color', 'show_short_url',
  ]) {
    assert.ok(qrFileParams.includes(expected), `Missing /qr/{file} param ${expected}`);
  }
  const postLinkBody = (spec.paths['/links'].post as any).requestBody.content['application/json'].schema;
  assert.ok(postLinkBody.properties.qr_style);
  const qrFormatEnum = (spec.paths['/links/{id}/qr'].get as any).parameters.find(
    (p: any) => p.name === 'format'
  ).schema.enum;
  assert.deepEqual(qrFormatEnum, ['svg', 'png', 'pdf', 'eps', 'json']);
  const wifiProps = (spec.paths['/wifi'].post as any).requestBody.content['application/json'].schema.properties;
  assert.ok(wifiProps.qr_style);
  assert.ok(wifiProps.include_png);
});

test('Tenant tier gating matches ENTITLEMENTS matrix across formats, CTA frames, presets, and bulk styled batch', () => {
  // Format matrix: anonymous -> json only; free/pro -> + png/data_url; plus/ultra -> + svg/pdf/eps
  assert.deepEqual(getAllowedQrFormatsForTier('anonymous'), ['json']);
  assert.deepEqual(getAllowedQrFormatsForTier('free'), ['json', 'png', 'data_url']);
  assert.deepEqual(getAllowedQrFormatsForTier('pro'), ['json', 'png', 'data_url']);
  assert.deepEqual(getAllowedQrFormatsForTier('plus'), ['json', 'png', 'data_url', 'svg', 'pdf', 'eps']);
  assert.deepEqual(getAllowedQrFormatsForTier('ultra'), ['json', 'png', 'data_url', 'svg', 'pdf', 'eps']);

  // High-DPI PNG requires qr_export_png_300dpi (Free+)
  const anonPng = validateQrFormatForTier({ format: 'png', tier: 'anonymous', dpi: 300 });
  assert.equal(anonPng.ok, false);
  if (!anonPng.ok) assert.equal(anonPng.status, 403);
  assert.equal(validateQrFormatForTier({ format: 'png', tier: 'free', dpi: 300 }).ok, true);
  assert.equal(validateQrFormatForTier({ format: 'data_url', tier: 'free', dpi: 300 }).ok, true);
  assert.equal(validateQrFormatForTier({ format: 'json', tier: 'anonymous', dpi: 300 }).ok, true);

  // SVG / PDF / EPS require qr_export_svg_pdf (Plus / Ultra)
  for (const fmt of ['svg', 'pdf', 'eps'] as const) {
    for (const blockedTier of ['anonymous', 'free', 'pro'] as const) {
      const res = validateQrFormatForTier({ format: fmt, tier: blockedTier });
      assert.equal(res.ok, false, `${fmt} must be blocked on ${blockedTier}`);
      if (!res.ok) {
        assert.equal(res.status, 403);
        assert.equal(res.code, 'entitlement_required');
      }
    }
    for (const allowedTier of ['plus', 'ultra'] as const) {
      assert.equal(validateQrFormatForTier({ format: fmt, tier: allowedTier }).ok, true, `${fmt} must be allowed on ${allowedTier}`);
    }
  }

  // CTA frames require qr_logo_shapes_frames (Pro+)
  const framed = parseQrStyleInput({ frame: { style: 'bottom-label', label: 'SCAN ME' } });
  assert.equal(framed.ok, true);
  if (framed.ok) {
    const freeFrame = validateQrStyleForTier({ style: framed.style, tier: 'free' });
    assert.equal(freeFrame.ok, false);
    if (!freeFrame.ok) {
      assert.equal(freeFrame.status, 403);
      assert.equal(freeFrame.code, 'entitlement_required');
    }
    assert.equal(validateQrStyleForTier({ style: framed.style, tier: 'pro' }).ok, true);
  }

  // Framed presets must be marked requires_plan: 'pro' and fail on 'free'
  for (const id of ['emerald-editorial', 'midnight-gold', 'sunset-pop', 'executive-navy'] as const) {
    const preset = QR_STUDIO_PRESETS.find((p) => p.id === id);
    assert.ok(preset, `Preset ${id} should exist`);
    assert.equal(preset.requires_plan, 'pro');
    const parsed = parseQrStyleInput(undefined, undefined, id);
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      const freeCheck = validateQrStyleForTier({ style: parsed.style, tier: 'free' });
      assert.equal(freeCheck.ok, false, `Preset ${id} must be blocked on free`);
      assert.equal(validateQrStyleForTier({ style: parsed.style, tier: 'pro' }).ok, true);
    }
  }

  // Unframed color/gradient presets remain Free+
  for (const id of ['classic', 'ocean-gradient'] as const) {
    const preset = QR_STUDIO_PRESETS.find((p) => p.id === id);
    assert.ok(preset);
    assert.equal(preset.requires_plan, 'free');
  }
});
