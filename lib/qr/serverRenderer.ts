import QRCode from 'qrcode';
import { PNG } from 'pngjs';
import zlib from 'zlib';
import {
  generateQrPaths,
  generateStyledVectorSvg,
  QrCenterImageCrop,
  QrShapeConfig,
} from '@/lib/qr/qrShapeEngine';

export interface ServerQrFrameOptions {
  style: 'none' | 'bottom-label' | 'top-label' | 'card-badge' | 'floating-pill';
  label: string;
  color: string;
  textColor: string;
  bgColor: string;
}

export interface ServerQrRenderOptions {
  value: string;
  size?: number;
  margin?: number;
  errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
  fgColor?: string;
  eyeFrameColor?: string;
  eyeBallColor?: string;
  gradientColors?: [string, string] | null;
  gradientType?: 'linear' | 'radial';
  gradientAngle?: number;
  bgColor?: string;
  shape?: Partial<QrShapeConfig>;
  frame?: ServerQrFrameOptions | null;
  title?: string;
  description?: string;
  centerImage?: {
    href: string;
    fraction?: number;
    crop?: QrCenterImageCrop;
  } | null;
  isPreviewProtected?: boolean;
  includeWatermarkFooter?: boolean;
}

type Rgba = [number, number, number, number];
type PngImage = { width: number; height: number; data: Buffer };

function parseHexRgba(hex: string, fallback: Rgba = [17, 20, 15, 255]): Rgba {
  const clean = (hex || '').trim().replace(/^#/, '');
  if (clean === 'transparent') return [255, 255, 255, 0];
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
      255,
    ];
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
      255,
    ];
  }
  if (clean.length === 8) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
      parseInt(clean.slice(6, 8), 16),
    ];
  }
  return fallback;
}

function lerpColor(a: Rgba, b: Rgba, t: number): Rgba {
  const clamped = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * clamped),
    Math.round(a[1] + (b[1] - a[1]) * clamped),
    Math.round(a[2] + (b[2] - a[2]) * clamped),
    Math.round(a[3] + (b[3] - a[3]) * clamped),
  ];
}

function escXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function escPdfText(s: string): string {
  return s
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .trim()
    .slice(0, 72);
}

/**
 * Minimal zero-dependency 5x7 bitmap font for crisp CTA labels inside PNG frames.
 */
const FONT_5X7: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '.': ['00000', '00000', '00000', '00000', '00000', '00000', '00100'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  ':': ['00000', '00100', '00100', '00000', '00100', '00100', '00000'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function wrapSvgWithFrame(innerSvg: string, innerSize: number, frame: ServerQrFrameOptions): string {
  if (!frame || frame.style === 'none') return innerSvg;
  const label = escXml((frame.label || 'SCAN ME').toUpperCase());
  const color = escXml(frame.color || '#11140F');
  const textColor = escXml(frame.textColor || '#FFFFFF');
  const bgColor = escXml(frame.bgColor || '#FFFFFF');

  const padX = innerSize * 0.08;
  const padY = innerSize * 0.08;
  const barH = innerSize * 0.17;
  const outW = innerSize + padX * 2;
  const outH = innerSize + padY * 2 + barH + (frame.style === 'floating-pill' ? padY * 0.45 : padY * 0.25);
  const rx = outW * 0.065;
  const fontSize = Math.max(innerSize * 0.072, Math.min(innerSize * 0.095, (innerSize * 0.9) / Math.max(6, frame.label.length * 0.68)));

  // Strip outer <svg ...> and </svg> so we can embed cleanly as a nested <svg>
  const nestedSvg = innerSvg.replace(
    /^<svg[^>]*>/,
    `<svg x="${padX.toFixed(2)}" y="${(frame.style === 'top-label' ? padY + barH + padY * 0.25 : padY).toFixed(2)}" width="${innerSize}" height="${innerSize}" viewBox="0 0 ${innerSize} ${innerSize}">`
  );

  let chrome = '';
  if (frame.style === 'top-label') {
    const barY = padY * 0.7;
    const barW = outW - padX * 2;
    chrome =
      `<rect x="1.5" y="1.5" width="${(outW - 3).toFixed(2)}" height="${(outH - 3).toFixed(2)}" rx="${rx.toFixed(2)}" fill="${bgColor}" stroke="${color}" stroke-width="${Math.max(1.2, innerSize * 0.015).toFixed(2)}"/>` +
      `<rect x="${padX.toFixed(2)}" y="${barY.toFixed(2)}" width="${barW.toFixed(2)}" height="${barH.toFixed(2)}" rx="${(barH * 0.35).toFixed(2)}" fill="${color}"/>` +
      `<text x="${(outW / 2).toFixed(2)}" y="${(barY + barH * 0.66).toFixed(2)}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="${fontSize.toFixed(2)}" letter-spacing="${(fontSize * 0.14).toFixed(2)}" fill="${textColor}">${label}</text>`;
  } else if (frame.style === 'floating-pill') {
    const pillW = Math.min(outW - padX * 1.4, Math.max(innerSize * 0.56, frame.label.length * fontSize * 0.85 + barH * 0.9));
    const pillX = (outW - pillW) / 2;
    const pillY = padY + innerSize + padY * 0.4;
    const pillH = barH * 0.9;
    chrome =
      `<rect x="1.5" y="1.5" width="${(outW - 3).toFixed(2)}" height="${(outH - 3).toFixed(2)}" rx="${rx.toFixed(2)}" fill="${bgColor}" stroke="rgba(17,20,15,0.14)" stroke-width="${Math.max(0.8, innerSize * 0.008).toFixed(2)}"/>` +
      `<rect x="${pillX.toFixed(2)}" y="${pillY.toFixed(2)}" width="${pillW.toFixed(2)}" height="${pillH.toFixed(2)}" rx="${(pillH / 2).toFixed(2)}" fill="${color}"/>` +
      `<text x="${(outW / 2).toFixed(2)}" y="${(pillY + pillH * 0.66).toFixed(2)}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="${(fontSize * 0.92).toFixed(2)}" letter-spacing="${(fontSize * 0.14).toFixed(2)}" fill="${textColor}">${label}</text>`;
  } else if (frame.style === 'card-badge') {
    const footY = padY + innerSize + padY * 0.25;
    const footH = outH - footY;
    chrome =
      `<rect x="0" y="0" width="${outW.toFixed(2)}" height="${outH.toFixed(2)}" rx="${rx.toFixed(2)}" fill="${bgColor}"/>` +
      `<path d="M0 ${footY.toFixed(2)}H${outW.toFixed(2)}V${(outH - rx).toFixed(2)}Q${outW.toFixed(2)} ${outH.toFixed(2)} ${(outW - rx).toFixed(2)} ${outH.toFixed(2)}H${rx.toFixed(2)}Q0 ${outH.toFixed(2)} 0 ${(outH - rx).toFixed(2)}Z" fill="${color}"/>` +
      `<rect x="1.5" y="1.5" width="${(outW - 3).toFixed(2)}" height="${(outH - 3).toFixed(2)}" rx="${rx.toFixed(2)}" fill="none" stroke="${color}" stroke-width="${Math.max(1.5, innerSize * 0.02).toFixed(2)}"/>` +
      `<text x="${(outW / 2).toFixed(2)}" y="${(footY + footH * 0.64).toFixed(2)}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="${fontSize.toFixed(2)}" letter-spacing="${(fontSize * 0.15).toFixed(2)}" fill="${textColor}">${label}</text>`;
  } else {
    // bottom-label
    const barY = padY + innerSize + padY * 0.2;
    const barW = outW - padX * 2;
    chrome =
      `<rect x="1.5" y="1.5" width="${(outW - 3).toFixed(2)}" height="${(outH - 3).toFixed(2)}" rx="${rx.toFixed(2)}" fill="${bgColor}" stroke="${color}" stroke-width="${Math.max(1.2, innerSize * 0.015).toFixed(2)}"/>` +
      `<rect x="${padX.toFixed(2)}" y="${barY.toFixed(2)}" width="${barW.toFixed(2)}" height="${barH.toFixed(2)}" rx="${(barH * 0.35).toFixed(2)}" fill="${color}"/>` +
      `<text x="${(outW / 2).toFixed(2)}" y="${(barY + barH * 0.66).toFixed(2)}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="${fontSize.toFixed(2)}" letter-spacing="${(fontSize * 0.14).toFixed(2)}" fill="${textColor}">${label}</text>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 ${outW.toFixed(2)} ${outH.toFixed(2)}" shape-rendering="geometricPrecision">${chrome}${nestedSvg}</svg>`;
}

export function renderServerQrSvg(options: ServerQrRenderOptions): string {
  const paths = generateQrPaths(options.value, {
    shape: options.shape,
    errorCorrectionLevel: options.errorCorrectionLevel || 'H',
    margin: options.margin ?? 2,
  });

  let svg = generateStyledVectorSvg(options.value, {
    shape: options.shape,
    errorCorrectionLevel: options.errorCorrectionLevel || 'H',
    fgColor: options.fgColor || '#11140F',
    eyeFrameColor: options.eyeFrameColor,
    eyeBallColor: options.eyeBallColor,
    gradientColors: options.gradientColors || null,
    gradientType: options.gradientType || 'linear',
    gradientAngle: options.gradientAngle ?? 135,
    bgColor: options.bgColor || '#FFFFFF',
    margin: options.margin ?? 2,
    title: options.isPreviewProtected ? 'Preview QR Code' : options.title,
    description: options.isPreviewProtected
      ? 'Publish to activate this code'
      : options.description,
    centerImage: options.centerImage || null,
  });

  if (options.isPreviewProtected) {
    const total = paths.totalSize;
    const cx = total / 2;
    const cy = total / 2;
    const overlay =
      `<g transform="rotate(-24 ${cx} ${cy})" pointer-events="none">` +
      `<rect x="${total * 0.14}" y="${cy - total * 0.1}" width="${total * 0.72}" height="${total * 0.2}" rx="${total * 0.04}" fill="rgba(17, 20, 15, 0.72)"/>` +
      `<text x="${cx}" y="${cy + total * 0.032}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="${total * 0.105}" letter-spacing="${total * 0.012}" fill="#FFFFFF">PREVIEW</text>` +
      `</g>`;
    svg = svg.replace('</svg>', `${overlay}</svg>`);
  }

  if (options.frame && options.frame.style !== 'none') {
    svg = wrapSvgWithFrame(svg, paths.totalSize, options.frame);
  }

  return svg;
}

function isFinderModule(r: number, c: number, size: number): { kind: 'frame' | 'ball'; lr: number; lc: number } | null {
  const inTopLeft = r < 7 && c < 7;
  const inTopRight = r < 7 && c >= size - 7;
  const inBottomLeft = r >= size - 7 && c < 7;
  if (!inTopLeft && !inTopRight && !inBottomLeft) return null;

  const lr = r >= size - 7 ? r - (size - 7) : r;
  const lc = c >= size - 7 ? c - (size - 7) : c;
  if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return { kind: 'ball', lr, lc };
  if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return { kind: 'frame', lr, lc };
  return null;
}

function setPx(png: PngImage, x: number, y: number, color: Rgba) {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  const idx = (y * png.width + x) * 4;
  png.data[idx] = color[0];
  png.data[idx + 1] = color[1];
  png.data[idx + 2] = color[2];
  png.data[idx + 3] = color[3];
}

function fillRoundedRect(png: PngImage, x0: number, y0: number, w: number, h: number, r: number, color: Rgba) {
  const xStart = Math.max(0, Math.floor(x0));
  const yStart = Math.max(0, Math.floor(y0));
  const xEnd = Math.min(png.width, Math.ceil(x0 + w));
  const yEnd = Math.min(png.height, Math.ceil(y0 + h));
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));

  for (let y = yStart; y < yEnd; y++) {
    for (let x = xStart; x < xEnd; x++) {
      let inside = true;
      if (rad > 0) {
        const dx = Math.max(x0 + rad - (x + 0.5), 0, (x + 0.5) - (x0 + w - rad));
        const dy = Math.max(y0 + rad - (y + 0.5), 0, (y + 0.5) - (y0 + h - rad));
        inside = dx * dx + dy * dy <= rad * rad;
      }
      if (inside) setPx(png, x, y, color);
    }
  }
}

function strokeRoundedRect(
  png: PngImage,
  x0: number,
  y0: number,
  w: number,
  h: number,
  r: number,
  thickness: number,
  color: Rgba
) {
  const xStart = Math.max(0, Math.floor(x0));
  const yStart = Math.max(0, Math.floor(y0));
  const xEnd = Math.min(png.width, Math.ceil(x0 + w));
  const yEnd = Math.min(png.height, Math.ceil(y0 + h));
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  const innerRad = Math.max(0, rad - thickness);

  for (let y = yStart; y < yEnd; y++) {
    for (let x = xStart; x < xEnd; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const odx = Math.max(x0 + rad - px, 0, px - (x0 + w - rad));
      const ody = Math.max(y0 + rad - py, 0, py - (y0 + h - rad));
      if (odx * odx + ody * ody > rad * rad) continue;

      const inInnerX = px >= x0 + thickness && px <= x0 + w - thickness;
      const inInnerY = py >= y0 + thickness && py <= y0 + h - thickness;
      if (inInnerX && inInnerY) {
        const idx = Math.max(x0 + thickness + innerRad - px, 0, px - (x0 + w - thickness - innerRad));
        const idy = Math.max(y0 + thickness + innerRad - py, 0, py - (y0 + h - thickness - innerRad));
        if (idx * idx + idy * idy <= innerRad * innerRad) continue;
      }
      setPx(png, x, y, color);
    }
  }
}

function drawBitmapText(png: PngImage, text: string, centerX: number, centerY: number, scale: number, color: Rgba) {
  const clean = text.toUpperCase().slice(0, 24);
  if (!clean.length) return;
  const charW = 5 * scale;
  const gap = Math.max(1, scale);
  const totalW = clean.length * charW + (clean.length - 1) * gap;
  const totalH = 7 * scale;
  let cursorX = Math.round(centerX - totalW / 2);
  const startY = Math.round(centerY - totalH / 2);

  for (const ch of clean) {
    const glyph = FONT_5X7[ch] || FONT_5X7[' '];
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 5; c++) {
        if (glyph[r][c] !== '1') continue;
        for (let sy = 0; sy < scale; sy++) {
          for (let sx = 0; sx < scale; sx++) {
            setPx(png, cursorX + c * scale + sx, startY + r * scale + sy, color);
          }
        }
      }
    }
    cursorX += charW + gap;
  }
}

function renderCoreQrPng(options: ServerQrRenderOptions, sizePx: number): PngImage {
  const margin = options.margin ?? 2;
  const qr = QRCode.create(options.value, {
    errorCorrectionLevel: options.errorCorrectionLevel || 'H',
  });
  const modules = qr.modules;
  const modCount = modules.size;
  const totalMods = modCount + margin * 2;
  const modPx = sizePx / totalMods;

  const png = new PNG({ width: sizePx, height: sizePx });
  const bgRgba: Rgba =
    options.bgColor && options.bgColor !== 'transparent'
      ? parseHexRgba(options.bgColor, [255, 255, 255, 255])
      : [255, 255, 255, 0];

  const fgRgba = parseHexRgba(options.fgColor || '#11140F');
  const frameRgba = options.eyeFrameColor ? parseHexRgba(options.eyeFrameColor, fgRgba) : fgRgba;
  const ballRgba = options.eyeBallColor ? parseHexRgba(options.eyeBallColor, fgRgba) : fgRgba;
  const gradA = options.gradientColors?.[0] ? parseHexRgba(options.gradientColors[0], fgRgba) : null;
  const gradB = options.gradientColors?.[1] ? parseHexRgba(options.gradientColors[1], fgRgba) : null;
  const gradType = options.gradientType || 'linear';
  const gradAngle = typeof options.gradientAngle === 'number' && Number.isFinite(options.gradientAngle) ? options.gradientAngle : 135;
  const rad = ((gradAngle - 90) * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);

  const sampleGradient = (x: number, y: number): Rgba => {
    if (!gradA || !gradB) return fgRgba;
    const nx = x / sizePx - 0.5;
    const ny = y / sizePx - 0.5;
    if (gradType === 'radial') {
      const dist = Math.min(1, Math.sqrt(nx * nx + ny * ny) / 0.65);
      return lerpColor(gradA, gradB, dist);
    }
    const proj = nx * cosA + ny * sinA + 0.5;
    return lerpColor(gradA, gradB, proj);
  };

  const bodyShape = options.shape?.bodyShape || 'square';
  const eyeFrameShape = options.shape?.eyeFrameShape || 'square';
  const eyeBallShape = options.shape?.eyeBallShape || 'square';

  const isDotBody = ['dots', 'micro-dots', 'pill-grid', 'petal', 'confetti-mix'].includes(bodyShape);
  const isDiamondBody = ['diamond', 'star', 'shield-dot'].includes(bodyShape);
  const isCrossBody = bodyShape === 'cross';
  const isHexBody = bodyShape === 'hex';
  const isHBar = bodyShape === 'horizontal-bars';
  const isVBar = bodyShape === 'vertical-bars';
  const isRoundedBody = [
    'rounded-square',
    'classy',
    'classy-rounded',
    'extra-rounded',
    'fluid-wave',
    'mosaic',
    'diagonal-cut',
    'notch-square',
    'ribbon-diag',
  ].includes(bodyShape);

  // Fill background
  for (let y = 0; y < sizePx; y++) {
    for (let x = 0; x < sizePx; x++) {
      setPx(png, x, y, bgRgba);
    }
  }

  // Paint body modules (and square finder modules when finder shapes are square)
  const customFrameEyes = ['circle', 'rounded', 'single-rounded', 'leaf', 'three-rounded', 'bubble'].includes(eyeFrameShape);
  const customBallEyes = ['circle', 'rounded', 'single-rounded', 'leaf', 'three-rounded', 'bubble', 'octagon'].includes(eyeBallShape);

  for (let r = 0; r < modCount; r++) {
    for (let c = 0; c < modCount; c++) {
      if (!modules.get(r, c)) continue;
      const finder = isFinderModule(r, c, modCount);
      if (finder?.kind === 'frame' && customFrameEyes) continue;
      if (finder?.kind === 'ball' && customBallEyes) continue;

      const px0 = Math.floor((c + margin) * modPx);
      const py0 = Math.floor((r + margin) * modPx);
      const px1 = Math.ceil((c + margin + 1) * modPx);
      const py1 = Math.ceil((r + margin + 1) * modPx);
      const cx = (c + margin + 0.5) * modPx;
      const cy = (r + margin + 0.5) * modPx;

      for (let y = Math.max(0, py0); y < Math.min(sizePx, py1); y++) {
        for (let x = Math.max(0, px0); x < Math.min(sizePx, px1); x++) {
          let inside = true;
          if (!finder) {
            const dx = Math.abs(x + 0.5 - cx);
            const dy = Math.abs(y + 0.5 - cy);
            if (isDotBody) {
              const radDot = modPx * (bodyShape === 'micro-dots' ? 0.36 : 0.44);
              inside = dx * dx + dy * dy <= radDot * radDot;
            } else if (isDiamondBody) {
              inside = dx + dy <= modPx * 0.49;
            } else if (isHexBody) {
              inside = dx <= modPx * 0.45 && dy <= modPx * 0.48 && dx * 0.866 + dy * 0.5 <= modPx * 0.44;
            } else if (isCrossBody) {
              inside = (dx <= modPx * 0.22 && dy <= modPx * 0.48) || (dy <= modPx * 0.22 && dx <= modPx * 0.48);
            } else if (isHBar) {
              inside = dy <= modPx * 0.38;
            } else if (isVBar) {
              inside = dx <= modPx * 0.38;
            } else if (isRoundedBody) {
              const half = modPx * 0.46;
              const corner = modPx * (bodyShape === 'extra-rounded' ? 0.26 : 0.16);
              if (dx > half - corner && dy > half - corner) {
                const rx = dx - (half - corner);
                const ry = dy - (half - corner);
                inside = rx * rx + ry * ry <= corner * corner;
              }
            }
          }
          if (!inside) continue;

          const color =
            finder?.kind === 'ball'
              ? ballRgba
              : finder?.kind === 'frame'
              ? frameRgba
              : sampleGradient(x, y);
          setPx(png, x, y, color);
        }
      }
    }
  }

  // Paint smooth custom finder eyes if requested
  if (customFrameEyes || customBallEyes) {
    const origins: Array<[number, number]> = [
      [0, 0],
      [0, modCount - 7],
      [modCount - 7, 0],
    ];
    for (const [or, oc] of origins) {
      const ox = (oc + margin) * modPx;
      const oy = (or + margin) * modPx;
      if (customFrameEyes) {
        const radF = eyeFrameShape === 'circle' ? modPx * 3.5 : eyeFrameShape === 'bubble' ? modPx * 2.2 : modPx * 1.6;
        strokeRoundedRect(png, ox, oy, modPx * 7, modPx * 7, radF, modPx, frameRgba);
      }
      if (customBallEyes) {
        const radB = eyeBallShape === 'circle' ? modPx * 1.5 : eyeBallShape === 'bubble' ? modPx * 1.1 : modPx * 0.72;
        fillRoundedRect(png, ox + modPx * 2, oy + modPx * 2, modPx * 3, modPx * 3, radB, ballRgba);
      }
    }
  }

  return png;
}

function wrapPngWithFrame(core: PngImage, frame: ServerQrFrameOptions): PngImage {
  const inner = core.width;
  const padX = Math.round(inner * 0.08);
  const padY = Math.round(inner * 0.08);
  const barH = Math.round(inner * 0.16);
  const gap = Math.round(padY * 0.35);
  const outW = inner + padX * 2;
  const outH = inner + padY * 2 + barH + gap;
  const cardRx = Math.round(outW * 0.06);
  const borderW = Math.max(3, Math.round(inner * 0.012));

  const out = new PNG({ width: outW, height: outH });
  const bg = parseHexRgba(frame.bgColor || '#FFFFFF', [255, 255, 255, 255]);
  const accent = parseHexRgba(frame.color || '#11140F', [17, 20, 15, 255]);
  const textCol = parseHexRgba(frame.textColor || '#FFFFFF', [255, 255, 255, 255]);
  const softBorder: Rgba = [17, 20, 15, 36];

  // Outer card background
  fillRoundedRect(out, 0, 0, outW, outH, cardRx, bg);

  const qrX = padX;
  const qrY = frame.style === 'top-label' ? padY + barH + gap : padY;

  // Blit core QR into outer canvas
  for (let y = 0; y < core.height; y++) {
    for (let x = 0; x < core.width; x++) {
      const si = (y * core.width + x) * 4;
      const a = core.data[si + 3];
      if (a === 0) continue;
      setPx(out, qrX + x, qrY + y, [core.data[si], core.data[si + 1], core.data[si + 2], a]);
    }
  }

  const label = (frame.label || 'SCAN ME').toUpperCase().slice(0, 22);
  const maxScale = Math.max(2, Math.floor((barH * 0.48) / 7));
  const widthScale = Math.max(2, Math.floor((inner * 0.88) / Math.max(1, label.length * 6)));
  const fontScale = Math.min(maxScale, widthScale);

  if (frame.style === 'top-label') {
    const barY = Math.round(padY * 0.72);
    fillRoundedRect(out, padX, barY, inner, barH, Math.round(barH * 0.32), accent);
    drawBitmapText(out, label, outW / 2, barY + barH / 2, fontScale, textCol);
    strokeRoundedRect(out, 0, 0, outW, outH, cardRx, borderW, accent);
  } else if (frame.style === 'floating-pill') {
    const pillH = Math.round(barH * 0.86);
    const textW = label.length * (5 * fontScale) + Math.max(0, label.length - 1) * fontScale;
    const pillW = Math.min(inner, Math.max(Math.round(inner * 0.48), textW + Math.round(pillH * 0.9)));
    const pillX = Math.round((outW - pillW) / 2);
    const pillY = padY + inner + gap;
    fillRoundedRect(out, pillX, pillY, pillW, pillH, Math.round(pillH / 2), accent);
    drawBitmapText(out, label, outW / 2, pillY + pillH / 2, fontScale, textCol);
    strokeRoundedRect(out, 0, 0, outW, outH, cardRx, Math.max(2, Math.round(borderW * 0.6)), softBorder);
  } else if (frame.style === 'card-badge') {
    const footY = padY + inner + Math.round(gap * 0.6);
    const footH = outH - footY;
    fillRoundedRect(out, 0, footY, outW, footH, cardRx, accent);
    // Square off top corners of footer band
    fillRoundedRect(out, 0, footY, outW, Math.round(cardRx), 0, accent);
    drawBitmapText(out, label, outW / 2, footY + footH / 2, fontScale, textCol);
    strokeRoundedRect(out, 0, 0, outW, outH, cardRx, Math.max(3, borderW), accent);
  } else {
    // bottom-label
    const barY = padY + inner + Math.round(gap * 0.6);
    fillRoundedRect(out, padX, barY, inner, barH, Math.round(barH * 0.32), accent);
    drawBitmapText(out, label, outW / 2, barY + barH / 2, fontScale, textCol);
    strokeRoundedRect(out, 0, 0, outW, outH, cardRx, borderW, accent);
  }

  return out;
}

export function renderServerQrPngBuffer(options: ServerQrRenderOptions): Buffer {
  const sizePx = Math.max(256, Math.min(2048, options.size || 1024));
  const core = renderCoreQrPng(options, sizePx);
  const finalPng =
    options.frame && options.frame.style !== 'none'
      ? wrapPngWithFrame(core, options.frame)
      : core;
  return PNG.sync.write(finalPng);
}

/**
 * Generates a self-contained valid single-page PDF 1.4 embedding the lossless server-rendered QR bitmap,
 * plus crisp Helvetica vector poster header/caption text when supplied.
 */
export function renderServerQrPdfBuffer(options: ServerQrRenderOptions): Buffer {
  const sizePx = Math.max(512, Math.min(1200, options.size || 900));
  const pngBuffer = renderServerQrPngBuffer({
    ...options,
    size: sizePx,
    bgColor: options.bgColor === 'transparent' ? '#FFFFFF' : (options.bgColor || '#FFFFFF'),
  });
  const decoded = PNG.sync.read(pngBuffer);
  const w = decoded.width;
  const h = decoded.height;

  const rgb = Buffer.alloc(w * h * 3);
  for (let i = 0, j = 0; i < decoded.data.length; i += 4, j += 3) {
    const alpha = decoded.data[i + 3] / 255;
    rgb[j] = Math.round(decoded.data[i] * alpha + 255 * (1 - alpha));
    rgb[j + 1] = Math.round(decoded.data[i + 1] * alpha + 255 * (1 - alpha));
    rgb[j + 2] = Math.round(decoded.data[i + 2] * alpha + 255 * (1 - alpha));
  }

  const compressedRgb = zlib.deflateSync(rgb);

  // Page dimensions: 612 x 612 pt (or taller portrait poster when title/caption is provided)
  const titleText = options.title ? escPdfText(options.title) : '';
  const captionText = options.description ? escPdfText(options.description) : '';
  const hasHeader = Boolean(titleText);
  const hasFooter = Boolean(captionText);

  const pageW = 612;
  const pageH = hasHeader || hasFooter ? 720 : 612;
  const aspect = h / w;
  const maxDrawW = 460;
  const maxDrawH = hasHeader || hasFooter ? 520 : 468;
  let drawW = maxDrawW;
  let drawH = drawW * aspect;
  if (drawH > maxDrawH) {
    drawH = maxDrawH;
    drawW = drawH / aspect;
  }
  const offsetX = (pageW - drawW) / 2;
  const offsetY = hasHeader || hasFooter
    ? (pageH - drawH) / 2 - (hasHeader && !hasFooter ? 18 : 0) + (hasFooter && !hasHeader ? 18 : 0)
    : (pageH - drawH) / 2;

  let streamCmds = `q\n${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${offsetX.toFixed(2)} ${offsetY.toFixed(2)} cm\n/Im1 Do\nQ\n`;
  if (hasHeader) {
    const estW = Math.min(pageW - 80, titleText.length * 10.5);
    const tx = Math.max(40, (pageW - estW) / 2);
    streamCmds += `BT\n/F1 20 Tf\n0.067 0.078 0.059 rg\n${tx.toFixed(2)} ${(pageH - 58).toFixed(2)} Td\n(${titleText}) Tj\nET\n`;
  }
  if (hasFooter) {
    const estW = Math.min(pageW - 80, captionText.length * 5.8);
    const fx = Math.max(40, (pageW - estW) / 2);
    streamCmds += `BT\n/F2 11 Tf\n0.35 0.38 0.34 rg\n${fx.toFixed(2)} 42 Td\n(${captionText}) Tj\nET\n`;
  }
  const contentStream = Buffer.from(streamCmds, 'ascii');

  const chunks: Buffer[] = [];
  const offsets: number[] = [0];
  let bytePos = 0;

  const pushStr = (s: string) => {
    const b = Buffer.from(s, 'ascii');
    chunks.push(b);
    bytePos += b.length;
  };
  const pushBuf = (b: Buffer) => {
    chunks.push(b);
    bytePos += b.length;
  };

  pushBuf(
    Buffer.from([
      0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a,
      0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a,
    ])
  );

  offsets.push(bytePos);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  offsets.push(bytePos);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  offsets.push(bytePos);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im1 4 0 R >> /Font << /F1 6 0 R /F2 7 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  offsets.push(bytePos);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${compressedRgb.length} >>\nstream\n`
  );
  pushBuf(compressedRgb);
  pushStr('\nendstream\nendobj\n');

  offsets.push(bytePos);
  pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n`);
  pushBuf(contentStream);
  pushStr('endstream\nendobj\n');

  offsets.push(bytePos);
  pushStr('6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n');

  offsets.push(bytePos);
  pushStr('7 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n');

  const xrefPos = bytePos;
  pushStr(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`
  );

  return Buffer.concat(chunks);
}
