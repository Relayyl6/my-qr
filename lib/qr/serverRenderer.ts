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

export type ServerQrPaperSize = 'square' | 'a4' | 'letter' | 'a5' | 'a6' | 'business-card';
export type ServerQrPrintLayout =
  | 'single'
  | 'grid-2x2'
  | 'grid-3x3'
  | 'table-tent'
  | 'sticker-sheet'
  | 'business-card';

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
  cornerRadiusPct?: number;
  borderColor?: string;
  borderWidthPct?: number;
  dpi?: number;
  printWidthMm?: number;
  paperSize?: ServerQrPaperSize;
  printLayout?: ServerQrPrintLayout;
  cropMarks?: boolean;
  cutLines?: boolean;
  bleedMm?: number;
  shape?: Partial<QrShapeConfig>;
  frame?: ServerQrFrameOptions | null;
  title?: string;
  description?: string;
  shortUrlLabel?: string;
  centerImage?: {
    href: string;
    fraction?: number;
    crop?: QrCenterImageCrop;
    paddingPct?: number;
    bgColor?: string;
  } | null;
  isPreviewProtected?: boolean;
  includeWatermarkFooter?: boolean;
}

type Rgba = [number, number, number, number];
type PngImage = { width: number; height: number; data: Buffer };

const MM_TO_PT = 72 / 25.4;
const PAPER_PT: Record<ServerQrPaperSize, { w: number; h: number }> = {
  square: { w: 612, h: 612 },
  a4: { w: 595.28, h: 841.89 },
  letter: { w: 612, h: 792 },
  a5: { w: 419.53, h: 595.28 },
  a6: { w: 297.64, h: 419.53 },
  'business-card': { w: 252, h: 144 },
};

// Precomputed CRC-32 table (IEEE 802.3) for PNG pHYs chunk integrity
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Injects a spec-compliant PNG `pHYs` chunk immediately after `IHDR` so print tools
 * (Photoshop, Illustrator, InDesign, Preview, RIP drivers) read the exact DPI metadata.
 */
function injectPngPhysChunk(pngBuf: Buffer, dpi: number): Buffer {
  if (!Number.isFinite(dpi) || dpi <= 0 || pngBuf.length < 33) return pngBuf;
  // PNG signature (8) + IHDR chunk (4 len + 4 type + 13 data + 4 crc = 25) = 33 bytes
  const ihdrEnd = 33;
  const ppm = Math.max(1, Math.round(dpi / 0.0254));
  const chunkType = Buffer.from('pHYs', 'ascii');
  const chunkData = Buffer.alloc(9);
  chunkData.writeUInt32BE(ppm, 0); // X pixels per unit
  chunkData.writeUInt32BE(ppm, 4); // Y pixels per unit
  chunkData.writeUInt8(1, 8); // unit = meter

  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(9, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([chunkType, chunkData])), 0);

  return Buffer.concat([
    pngBuf.subarray(0, ihdrEnd),
    lenBuf,
    chunkType,
    chunkData,
    crcBuf,
    pngBuf.subarray(ihdrEnd),
  ]);
}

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

function hexToRgbFloat(hex: string): [number, number, number] {
  const [r, g, b] = parseHexRgba(hex, [17, 20, 15, 255]);
  const safe = (v: number) => (Number.isFinite(v) ? Number(Math.max(0, Math.min(1, v / 255)).toFixed(4)) : 0);
  return [safe(r), safe(g), safe(b)];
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
  return s
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escPdfText(s: string, maxLen = 72): string {
  // Slice BEFORE escaping so we never split a backslash escape sequence across the boundary
  return s
    .replace(/[^\x20-\x7E]/g, ' ')
    .trim()
    .slice(0, maxLen)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function escEpsComment(s: string, maxLen = 72): string {
  return s.replace(/[^\x20-\x7E]/g, ' ').trim().slice(0, maxLen);
}

/**
 * Minimal zero-dependency 5x7 bitmap font for crisp CTA labels & short URLs inside PNG renders.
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
  '_': ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '.': ['00000', '00000', '00000', '00000', '00000', '00000', '00100'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  ':': ['00000', '00100', '00100', '00000', '00100', '00100', '00000'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '?': ['01110', '10001', '00010', '00100', '00100', '00000', '00100'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  ',': ['00000', '00000', '00000', '00000', '00100', '00100', '01000'],
  '%': ['11001', '11010', '00100', '01000', '10011', '00011', '00000'],
  '@': ['01110', '10001', '10111', '10101', '10110', '10000', '01110'],
  '#': ['01010', '11111', '01010', '01010', '11111', '01010', '00000'],
  '*': ['00000', '01010', '00100', '11111', '00100', '01010', '00000'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  "'": ['00100', '00100', '00000', '00000', '00000', '00000', '00000'],
  '"': ['01010', '01010', '00000', '00000', '00000', '00000', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function wrapSvgWithFrame(innerSvg: string, innerSize: number, frame: ServerQrFrameOptions): { svg: string; w: number; h: number } {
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
    const barY = padY + innerSize + padY * 0.2;
    const barW = outW - padX * 2;
    chrome =
      `<rect x="1.5" y="1.5" width="${(outW - 3).toFixed(2)}" height="${(outH - 3).toFixed(2)}" rx="${rx.toFixed(2)}" fill="${bgColor}" stroke="${color}" stroke-width="${Math.max(1.2, innerSize * 0.015).toFixed(2)}"/>` +
      `<rect x="${padX.toFixed(2)}" y="${barY.toFixed(2)}" width="${barW.toFixed(2)}" height="${barH.toFixed(2)}" rx="${(barH * 0.35).toFixed(2)}" fill="${color}"/>` +
      `<text x="${(outW / 2).toFixed(2)}" y="${(barY + barH * 0.66).toFixed(2)}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="${fontSize.toFixed(2)}" letter-spacing="${(fontSize * 0.14).toFixed(2)}" fill="${textColor}">${label}</text>`;
  }

  return {
    w: outW,
    h: outH,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 ${outW.toFixed(2)} ${outH.toFixed(2)}" shape-rendering="geometricPrecision">${chrome}${nestedSvg}</svg>`,
  };
}

function buildSvgCropMarks(x: number, y: number, w: number, h: number, len: number, strokeW: number): string {
  const c = '#11140F';
  const lines = [
    // Top-left
    `<line x1="${(x - len).toFixed(2)}" y1="${y.toFixed(2)}" x2="${(x - len * 0.25).toFixed(2)}" y2="${y.toFixed(2)}"/>`,
    `<line x1="${x.toFixed(2)}" y1="${(y - len).toFixed(2)}" x2="${x.toFixed(2)}" y2="${(y - len * 0.25).toFixed(2)}"/>`,
    // Top-right
    `<line x1="${(x + w + len * 0.25).toFixed(2)}" y1="${y.toFixed(2)}" x2="${(x + w + len).toFixed(2)}" y2="${y.toFixed(2)}"/>`,
    `<line x1="${(x + w).toFixed(2)}" y1="${(y - len).toFixed(2)}" x2="${(x + w).toFixed(2)}" y2="${(y - len * 0.25).toFixed(2)}"/>`,
    // Bottom-left
    `<line x1="${(x - len).toFixed(2)}" y1="${(y + h).toFixed(2)}" x2="${(x - len * 0.25).toFixed(2)}" y2="${(y + h).toFixed(2)}"/>`,
    `<line x1="${x.toFixed(2)}" y1="${(y + h + len * 0.25).toFixed(2)}" x2="${x.toFixed(2)}" y2="${(y + h + len).toFixed(2)}"/>`,
    // Bottom-right
    `<line x1="${(x + w + len * 0.25).toFixed(2)}" y1="${(y + h).toFixed(2)}" x2="${(x + w + len).toFixed(2)}" y2="${(y + h).toFixed(2)}"/>`,
    `<line x1="${(x + w).toFixed(2)}" y1="${(y + h + len * 0.25).toFixed(2)}" x2="${(x + w).toFixed(2)}" y2="${(y + h + len).toFixed(2)}"/>`,
  ];
  return `<g stroke="${c}" stroke-width="${strokeW.toFixed(2)}" stroke-linecap="square">${lines.join('')}</g>`;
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

  let w = paths.totalSize;
  let h = paths.totalSize;

  if (options.isPreviewProtected) {
    const cx = w / 2;
    const cy = h / 2;
    const overlay =
      `<g transform="rotate(-24 ${cx} ${cy})" pointer-events="none">` +
      `<rect x="${w * 0.14}" y="${cy - w * 0.1}" width="${w * 0.72}" height="${w * 0.2}" rx="${w * 0.04}" fill="rgba(17, 20, 15, 0.72)"/>` +
      `<text x="${cx}" y="${cy + w * 0.032}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="${w * 0.105}" letter-spacing="${w * 0.012}" fill="#FFFFFF">PREVIEW</text>` +
      `</g>`;
    svg = svg.replace('</svg>', `${overlay}</svg>`);
  }

  // Optional corner radius clip & outer decorative border on unframed core QR
  const hasCornerRadius = Boolean(options.cornerRadiusPct && options.cornerRadiusPct > 0);
  const hasBorder = Boolean(options.borderColor && options.borderWidthPct && options.borderWidthPct > 0);
  if ((hasCornerRadius || hasBorder) && !(options.frame && options.frame.style !== 'none')) {
    const rx = (w * Math.min(25, options.cornerRadiusPct || 0)) / 100;
    const sw = (w * Math.min(6, options.borderWidthPct || 0)) / 100;
    const inner = svg.replace(/^<svg[^>]*>/, `<svg x="0" y="0" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`);
    const clipSeed = `${options.value}|${rx.toFixed(1)}|${options.borderColor || ''}`;
    let clipHash = 5381;
    for (let i = 0; i < clipSeed.length; i++) clipHash = ((clipHash << 5) + clipHash + clipSeed.charCodeAt(i)) >>> 0;
    const clipId = `dqr-card-clip-${clipHash.toString(36).slice(0, 6)}`;
    const clip = hasCornerRadius
      ? `<defs><clipPath id="${clipId}"><rect x="0" y="0" width="${w}" height="${h}" rx="${rx.toFixed(2)}"/></clipPath></defs>`
      : '';
    const borderRect = hasBorder
      ? `<rect x="${(sw / 2).toFixed(2)}" y="${(sw / 2).toFixed(2)}" width="${(w - sw).toFixed(2)}" height="${(h - sw).toFixed(2)}" rx="${rx.toFixed(2)}" fill="none" stroke="${escXml(options.borderColor!)}" stroke-width="${sw.toFixed(2)}"/>`
      : '';
    svg = `<svg xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 ${w} ${h}" shape-rendering="geometricPrecision">${clip}<g${hasCornerRadius ? ` clip-path="url(#${clipId})"` : ''}>${inner}</g>${borderRect}</svg>`;
  }

  if (options.frame && options.frame.style !== 'none') {
    const wrapped = wrapSvgWithFrame(svg, paths.totalSize, options.frame);
    svg = wrapped.svg;
    w = wrapped.w;
    h = wrapped.h;
  }

  // Optional crisp short URL label beneath the card/QR
  if (options.shortUrlLabel) {
    const cleanUrl = escXml(options.shortUrlLabel.slice(0, 48));
    const footH = w * 0.1;
    const fontSize = Math.max(w * 0.042, Math.min(w * 0.056, (w * 0.85) / Math.max(8, options.shortUrlLabel.length * 0.6)));
    const newH = h + footH;
    const nested = svg.replace(/^<svg[^>]*>/, `<svg x="0" y="0" width="${w.toFixed(2)}" height="${h.toFixed(2)}" viewBox="0 0 ${w.toFixed(2)} ${h.toFixed(2)}">`);
    const bgFill = options.bgColor && options.bgColor !== 'transparent' ? escXml(options.bgColor) : '#FFFFFF';
    svg =
      `<svg xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 ${w.toFixed(2)} ${newH.toFixed(2)}" shape-rendering="geometricPrecision">` +
      `<rect width="${w.toFixed(2)}" height="${newH.toFixed(2)}" fill="${bgFill}"/>` +
      nested +
      `<text x="${(w / 2).toFixed(2)}" y="${(h + footH * 0.62).toFixed(2)}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-weight="600" font-size="${fontSize.toFixed(2)}" fill="#374151">${cleanUrl}</text>` +
      `</svg>`;
    h = newH;
  }

  // Optional print crop marks & bleed box
  if (options.cropMarks || (options.bleedMm && options.bleedMm > 0)) {
    const bleedRatio = Math.min(0.2, ((options.bleedMm || 0) / Math.max(20, options.printWidthMm || 80)));
    const pad = w * (options.cropMarks ? Math.max(0.12, bleedRatio + 0.08) : bleedRatio);
    const outW = w + pad * 2;
    const outH = h + pad * 2;
    const nested = svg.replace(
      /^<svg[^>]*>/,
      `<svg x="${pad.toFixed(2)}" y="${pad.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" viewBox="0 0 ${w.toFixed(2)} ${h.toFixed(2)}">`
    );
    const marks = options.cropMarks
      ? buildSvgCropMarks(pad, pad, w, h, pad * 0.72, Math.max(0.25, w * 0.008))
      : '';
    svg = `<svg xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 ${outW.toFixed(2)} ${outH.toFixed(2)}" shape-rendering="geometricPrecision">${nested}${marks}</svg>`;
    w = outW;
    h = outH;
  }

  // Attach physical millimeter dimensions when printWidthMm is specified
  if (options.printWidthMm && Number.isFinite(options.printWidthMm) && options.printWidthMm > 0) {
    const wMm = Number(options.printWidthMm.toFixed(2));
    const hMm = Number(((wMm * h) / w).toFixed(2));
    svg = svg.replace(/^<svg /, `<svg width="${wMm}mm" height="${hMm}mm" `);
  }

  return svg;
}

/**
 * Pure-vector PostScript Level 3 EPS export (`%!PS-Adobe-3.0 EPSF-3.0`) for commercial print shops,
 * Adobe Illustrator, InDesign, and CorelDRAW. Uses exact physical millimeter-to-point BoundingBox.
 */
export function renderServerQrEpsBuffer(options: ServerQrRenderOptions): Buffer {
  const qr = QRCode.create(options.value, {
    errorCorrectionLevel: options.errorCorrectionLevel || 'H',
  });
  const modules = qr.modules;
  const modCount = modules.size;
  const margin = options.margin ?? 4;
  const totalMods = modCount + margin * 2;

  const widthMm = options.printWidthMm && options.printWidthMm > 0 ? options.printWidthMm : 80;
  const trimW = widthMm * MM_TO_PT;
  const trimH = trimW;
  const bleedPt = Math.max(0, Math.min(10, options.bleedMm || 0)) * MM_TO_PT;
  const cropLen = 14;
  const cropGap = Math.max(3, bleedPt);
  const markPad = options.cropMarks ? cropGap + cropLen + 4 : bleedPt;
  const outW = trimW + markPad * 2;
  const outH = trimH + markPad * 2;
  const modPt = trimW / totalMods;

  const [fgR, fgG, fgB] = hexToRgbFloat(options.fgColor || '#11140F');
  const [efR, efG, efB] = hexToRgbFloat(options.eyeFrameColor || options.fgColor || '#11140F');
  const [ebR, ebG, ebB] = hexToRgbFloat(options.eyeBallColor || options.fgColor || '#11140F');
  const hasBg = Boolean(options.bgColor && options.bgColor !== 'transparent');
  const [bgR, bgG, bgB] = hasBg ? hexToRgbFloat(options.bgColor!) : [1, 1, 1];

  const lines: string[] = [
    '%!PS-Adobe-3.0 EPSF-3.0',
    `%%BoundingBox: 0 0 ${Math.ceil(outW)} ${Math.ceil(outH)}`,
    `%%HiResBoundingBox: 0 0 ${outW.toFixed(3)} ${outH.toFixed(3)}`,
    `%%Title: ${escEpsComment(options.title || 'DynamicQR Vector Code')}`,
    '%%Creator: DynamicQR Print Engine',
    '%%LanguageLevel: 3',
    '%%EndComments',
    'gsave',
    '/m { moveto } bind def /l { lineto } bind def /r { rectfill } bind def',
  ];

  if (hasBg) {
    lines.push(`${bgR} ${bgG} ${bgB} setrgbcolor`);
    lines.push(`${(markPad - bleedPt).toFixed(3)} ${(markPad - bleedPt).toFixed(3)} ${(trimW + bleedPt * 2).toFixed(3)} ${(trimH + bleedPt * 2).toFixed(3)} r`);
  }

  const bodyCmds: string[] = [];
  const frameCmds: string[] = [];
  const ballCmds: string[] = [];

  for (let row = 0; row < modCount; row++) {
    for (let col = 0; col < modCount; col++) {
      if (!modules.get(row, col)) continue;
      const finder = isFinderModule(row, col, modCount);
      const x = markPad + (col + margin) * modPt;
      const y = markPad + trimH - (row + margin + 1) * modPt;
      const cmd = `${x.toFixed(3)} ${y.toFixed(3)} ${modPt.toFixed(3)} ${modPt.toFixed(3)} r`;
      if (finder?.kind === 'frame') frameCmds.push(cmd);
      else if (finder?.kind === 'ball') ballCmds.push(cmd);
      else bodyCmds.push(cmd);
    }
  }

  if (bodyCmds.length) {
    lines.push(`${fgR} ${fgG} ${fgB} setrgbcolor`);
    lines.push(...bodyCmds);
  }
  if (frameCmds.length) {
    lines.push(`${efR} ${efG} ${efB} setrgbcolor`);
    lines.push(...frameCmds);
  }
  if (ballCmds.length) {
    lines.push(`${ebR} ${ebG} ${ebB} setrgbcolor`);
    lines.push(...ballCmds);
  }

  if (options.cropMarks) {
    const l = cropLen;
    const gap = cropGap;
    const x0 = markPad;
    const y0 = markPad;
    const x1 = markPad + trimW;
    const y1 = markPad + trimH;
    lines.push('0 0 0 setrgbcolor 0.5 setlinewidth');
    lines.push(
      `newpath`,
      `${(x0 - gap - l).toFixed(2)} ${y0.toFixed(2)} m ${(x0 - gap).toFixed(2)} ${y0.toFixed(2)} l`,
      `${x0.toFixed(2)} ${(y0 - gap - l).toFixed(2)} m ${x0.toFixed(2)} ${(y0 - gap).toFixed(2)} l`,
      `${(x1 + gap).toFixed(2)} ${y0.toFixed(2)} m ${(x1 + gap + l).toFixed(2)} ${y0.toFixed(2)} l`,
      `${x1.toFixed(2)} ${(y0 - gap - l).toFixed(2)} m ${x1.toFixed(2)} ${(y0 - gap).toFixed(2)} l`,
      `${(x0 - gap - l).toFixed(2)} ${y1.toFixed(2)} m ${(x0 - gap).toFixed(2)} ${y1.toFixed(2)} l`,
      `${x0.toFixed(2)} ${(y1 + gap).toFixed(2)} m ${x0.toFixed(2)} ${(y1 + gap + l).toFixed(2)} l`,
      `${(x1 + gap).toFixed(2)} ${y1.toFixed(2)} m ${(x1 + gap + l).toFixed(2)} ${y1.toFixed(2)} l`,
      `${x1.toFixed(2)} ${(y1 + gap).toFixed(2)} m ${x1.toFixed(2)} ${(y1 + gap + l).toFixed(2)} l`,
      'stroke'
    );
  }

  lines.push('grestore', '%%EOF', '');
  return Buffer.from(lines.join('\n'), 'ascii');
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

function applyCornerRadiusMask(png: PngImage, radiusPx: number) {
  if (radiusPx <= 0) return;
  const w = png.width;
  const h = png.height;
  const rad = Math.min(radiusPx, w / 2, h / 2);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = Math.max(rad - (x + 0.5), 0, (x + 0.5) - (w - rad));
      const dy = Math.max(rad - (y + 0.5), 0, (y + 0.5) - (h - rad));
      if (dx * dx + dy * dy > rad * rad) {
        const idx = (y * w + x) * 4;
        png.data[idx + 3] = 0;
      }
    }
  }
}

function drawBitmapText(png: PngImage, text: string, centerX: number, centerY: number, scale: number, color: Rgba) {
  const clean = text.toUpperCase().slice(0, 32);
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

  // Optional center excavation window for clean logo placement
  const excavateFraction = options.centerImage?.href ? options.centerImage.fraction ?? 0.2 : 0;
  const exHalf = (modCount * excavateFraction) / 2;
  const modCenter = modCount / 2;

  const customFrameEyes = ['circle', 'rounded', 'single-rounded', 'leaf', 'three-rounded', 'bubble'].includes(eyeFrameShape);
  const customBallEyes = ['circle', 'rounded', 'single-rounded', 'leaf', 'three-rounded', 'bubble', 'octagon'].includes(eyeBallShape);

  for (let r = 0; r < modCount; r++) {
    for (let c = 0; c < modCount; c++) {
      if (!modules.get(r, c)) continue;
      if (
        exHalf > 0 &&
        Math.abs(r + 0.5 - modCenter) < exHalf &&
        Math.abs(c + 0.5 - modCenter) < exHalf
      ) {
        continue;
      }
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

  // Paint clean backing plate for center logo when logo_bg_color is non-transparent
  if (options.centerImage?.href && options.centerImage.bgColor !== 'transparent') {
    const platePx = modCount * excavateFraction * modPx;
    const plateX = (sizePx - platePx) / 2;
    const plateY = (sizePx - platePx) / 2;
    const plateRad =
      options.centerImage.crop === 'circle'
        ? platePx / 2
        : options.centerImage.crop === 'rounded'
        ? platePx * 0.16
        : 0;
    const plateCol = parseHexRgba(options.centerImage.bgColor || '#FFFFFF', [255, 255, 255, 255]);
    fillRoundedRect(png, plateX, plateY, platePx, platePx, plateRad, plateCol);
    strokeRoundedRect(png, plateX, plateY, platePx, platePx, plateRad, Math.max(1, modPx * 0.2), [17, 20, 15, 28]);
  }

  // Optional corner radius & outer decorative border on unframed core QR
  if (!(options.frame && options.frame.style !== 'none')) {
    const rx = (sizePx * Math.min(25, options.cornerRadiusPct || 0)) / 100;
    if (rx > 0) applyCornerRadiusMask(png, rx);
    if (options.borderColor && options.borderWidthPct && options.borderWidthPct > 0) {
      const bw = Math.max(2, Math.round((sizePx * Math.min(6, options.borderWidthPct)) / 100));
      strokeRoundedRect(png, 0, 0, sizePx, sizePx, rx, bw, parseHexRgba(options.borderColor));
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

  fillRoundedRect(out, 0, 0, outW, outH, cardRx, bg);

  const qrX = padX;
  const qrY = frame.style === 'top-label' ? padY + barH + gap : padY;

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
    fillRoundedRect(out, 0, footY, outW, Math.round(cardRx), 0, accent);
    drawBitmapText(out, label, outW / 2, footY + footH / 2, fontScale, textCol);
    strokeRoundedRect(out, 0, 0, outW, outH, cardRx, Math.max(3, borderW), accent);
  } else {
    const barY = padY + inner + Math.round(gap * 0.6);
    fillRoundedRect(out, padX, barY, inner, barH, Math.round(barH * 0.32), accent);
    drawBitmapText(out, label, outW / 2, barY + barH / 2, fontScale, textCol);
    strokeRoundedRect(out, 0, 0, outW, outH, cardRx, borderW, accent);
  }

  return out;
}

function appendShortUrlFooterPng(core: PngImage, label: string, bgHex?: string): PngImage {
  const clean = label.toUpperCase().slice(0, 32);
  const footH = Math.max(36, Math.round(core.width * 0.1));
  const out = new PNG({ width: core.width, height: core.height + footH });
  const bg = parseHexRgba(bgHex && bgHex !== 'transparent' ? bgHex : '#FFFFFF', [255, 255, 255, 255]);
  fillRoundedRect(out, 0, 0, out.width, out.height, 0, bg);
  for (let y = 0; y < core.height; y++) {
    for (let x = 0; x < core.width; x++) {
      const si = (y * core.width + x) * 4;
      const a = core.data[si + 3];
      if (a === 0) continue;
      setPx(out, x, y, [core.data[si], core.data[si + 1], core.data[si + 2], a]);
    }
  }
  const scale = Math.max(1, Math.min(Math.floor((footH * 0.44) / 7), Math.floor((core.width * 0.88) / Math.max(1, clean.length * 6))));
  drawBitmapText(out, clean, out.width / 2, core.height + footH / 2, scale, [55, 65, 81, 255]);
  return out;
}

export function renderServerQrPngBuffer(options: ServerQrRenderOptions): Buffer {
  const sizePx = Math.max(256, Math.min(2048, options.size || 1024));
  let finalPng = renderCoreQrPng(options, sizePx);
  if (options.frame && options.frame.style !== 'none') {
    finalPng = wrapPngWithFrame(finalPng, options.frame);
  }
  if (options.shortUrlLabel) {
    finalPng = appendShortUrlFooterPng(finalPng, options.shortUrlLabel, options.bgColor);
  }
  const rawBuf = PNG.sync.write(finalPng);
  return injectPngPhysChunk(rawBuf, options.dpi ?? 300);
}

function pdfCropMarksCmds(x0: number, y0: number, w: number, h: number, bleedPt: number): string {
  const len = 14;
  const gap = Math.max(3, bleedPt);
  const x1 = x0 + w;
  const y1 = y0 + h;
  return (
    'q 0 0 0 RG 0.5 w\n' +
    `${(x0 - gap - len).toFixed(2)} ${y0.toFixed(2)} m ${(x0 - gap).toFixed(2)} ${y0.toFixed(2)} l S\n` +
    `${x0.toFixed(2)} ${(y0 - gap - len).toFixed(2)} m ${x0.toFixed(2)} ${(y0 - gap).toFixed(2)} l S\n` +
    `${(x1 + gap).toFixed(2)} ${y0.toFixed(2)} m ${(x1 + gap + len).toFixed(2)} ${y0.toFixed(2)} l S\n` +
    `${x1.toFixed(2)} ${(y0 - gap - len).toFixed(2)} m ${x1.toFixed(2)} ${(y0 - gap).toFixed(2)} l S\n` +
    `${(x0 - gap - len).toFixed(2)} ${y1.toFixed(2)} m ${(x0 - gap).toFixed(2)} ${y1.toFixed(2)} l S\n` +
    `${x0.toFixed(2)} ${(y1 + gap).toFixed(2)} m ${x0.toFixed(2)} ${(y1 + gap + len).toFixed(2)} l S\n` +
    `${(x1 + gap).toFixed(2)} ${y1.toFixed(2)} m ${(x1 + gap + len).toFixed(2)} ${y1.toFixed(2)} l S\n` +
    `${x1.toFixed(2)} ${(y1 + gap).toFixed(2)} m ${x1.toFixed(2)} ${(y1 + gap + len).toFixed(2)} l S\n` +
    'Q\n'
  );
}

/**
 * Generates a self-contained valid single-page PDF 1.4 supporting real paper sizes
 * (square, a4, letter, a5, a6, business-card), bleed/trim boxes, multi-up print sheets
 * (single, grid-2x2, grid-3x3, sticker-sheet, table-tent, business-card), crop marks,
 * cut lines, and crisp Helvetica headers/captions/short URLs.
 */
export function renderServerQrPdfBuffer(options: ServerQrRenderOptions): Buffer {
  const layout: ServerQrPrintLayout = options.printLayout || 'single';
  const defaultPaper: ServerQrPaperSize =
    layout === 'business-card'
      ? 'business-card'
      : layout === 'single'
      ? 'square'
      : 'a4';
  const paperKey: ServerQrPaperSize = options.paperSize && PAPER_PT[options.paperSize] ? options.paperSize : defaultPaper;
  const paperBase = PAPER_PT[paperKey];
  const bleedPt = Math.max(0, Math.min(10, options.bleedMm || 0)) * MM_TO_PT;
  const slugPt = options.cropMarks ? 24 : 0;
  const originPt = slugPt + bleedPt;
  const trimW = paperBase.w;
  const trimH = paperBase.h;
  const pageW = trimW + originPt * 2;
  const pageH = trimH + originPt * 2;

  const sizePx = Math.max(480, Math.min(2048, options.size || (layout === 'single' ? 900 : 640)));
  const pngBuffer = renderServerQrPngBuffer({
    ...options,
    size: sizePx,
    bgColor: options.bgColor === 'transparent' ? '#FFFFFF' : (options.bgColor || '#FFFFFF'),
  });
  const decoded = PNG.sync.read(pngBuffer);
  const w = decoded.width;
  const h = decoded.height;
  const aspect = h / w;

  const rgb = Buffer.alloc(w * h * 3);
  for (let i = 0, j = 0; i < decoded.data.length; i += 4, j += 3) {
    const alpha = decoded.data[i + 3] / 255;
    rgb[j] = Math.round(decoded.data[i] * alpha + 255 * (1 - alpha));
    rgb[j + 1] = Math.round(decoded.data[i + 1] * alpha + 255 * (1 - alpha));
    rgb[j + 2] = Math.round(decoded.data[i + 2] * alpha + 255 * (1 - alpha));
  }
  const compressedRgb = zlib.deflateSync(rgb);

  const rawTitle = (options.title || '').trim();
  const rawCaption = (options.description || '').trim();
  const titleText = rawTitle ? escPdfText(rawTitle, 72) : '';
  const captionText = rawCaption ? escPdfText(rawCaption, 72) : '';
  let streamCmds = '';

  const drawCenteredImage = (cx: number, cy: number, maxW: number, maxH: number) => {
    let dw = maxW;
    let dh = dw * aspect;
    if (dh > maxH) {
      dh = maxH;
      dw = dh / aspect;
    }
    const ox = cx - dw / 2;
    const oy = cy - dh / 2;
    streamCmds += `q\n${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${ox.toFixed(2)} ${oy.toFixed(2)} cm\n/Im1 Do\nQ\n`;
  };

  if (layout === 'grid-2x2' || layout === 'grid-3x3' || layout === 'sticker-sheet') {
    const cols = layout === 'grid-3x3' ? 3 : 2;
    const rows = layout === 'sticker-sheet' ? 4 : layout === 'grid-3x3' ? 3 : 2;
    const cellW = trimW / cols;
    const cellH = trimH / rows;
    const pad = Math.min(cellW, cellH) * 0.14;

    if (options.cutLines || layout === 'sticker-sheet') {
      streamCmds += 'q 0.55 0.58 0.55 RG 0.5 w [4 4] 0 d\n';
      for (let c = 1; c < cols; c++) {
        const lx = originPt + c * cellW;
        streamCmds += `${lx.toFixed(2)} ${originPt.toFixed(2)} m ${lx.toFixed(2)} ${(originPt + trimH).toFixed(2)} l S\n`;
      }
      for (let r = 1; r < rows; r++) {
        const ly = originPt + r * cellH;
        streamCmds += `${originPt.toFixed(2)} ${ly.toFixed(2)} m ${(originPt + trimW).toFixed(2)} ${ly.toFixed(2)} l S\n`;
      }
      streamCmds += 'Q\n';
    }

    const cellTitle = rawTitle ? escPdfText(rawTitle, 26) : '';
    const cellTitleRawLen = rawTitle.slice(0, 26).length;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = originPt + (c + 0.5) * cellW;
        const cy = originPt + (r + 0.5) * cellH + (cellTitle && layout !== 'sticker-sheet' ? -6 : 0);
        drawCenteredImage(cx, cy, cellW - pad * 2, cellH - pad * 2 - (cellTitle && layout !== 'sticker-sheet' ? 16 : 0));
        if (cellTitle && layout !== 'sticker-sheet') {
          const tx = cx - Math.min(cellW * 0.42, cellTitleRawLen * 2.9);
          streamCmds += `BT\n/F1 9 Tf\n0.067 0.078 0.059 rg\n${tx.toFixed(2)} ${(originPt + (r + 1) * cellH - 18).toFixed(2)} Td\n(${cellTitle}) Tj\nET\n`;
        }
      }
    }
  } else if (layout === 'table-tent') {
    const midY = originPt + trimH / 2;
    const halfH = trimH / 2;
    streamCmds += 'q 0.4 0.42 0.4 RG 0.75 w [6 4] 0 d\n';
    streamCmds += `${originPt.toFixed(2)} ${midY.toFixed(2)} m ${(originPt + trimW).toFixed(2)} ${midY.toFixed(2)} l S\nQ\n`;
    streamCmds += `BT\n/F2 7 Tf\n0.45 0.47 0.45 rg\n${(originPt + 12).toFixed(2)} ${(midY + 4).toFixed(2)} Td\n(FOLD HERE) Tj\nET\n`;

    const botMax = Math.min(trimW * 0.58, halfH * 0.58);
    drawCenteredImage(originPt + trimW / 2, originPt + halfH * 0.45, botMax, botMax);
    if (titleText) {
      const tx = originPt + trimW / 2 - Math.min(trimW * 0.42, rawTitle.slice(0, 72).length * 5.2);
      streamCmds += `BT\n/F1 18 Tf\n0.067 0.078 0.059 rg\n${tx.toFixed(2)} ${(midY - 40).toFixed(2)} Td\n(${titleText}) Tj\nET\n`;
    }
    if (captionText) {
      const fx = originPt + trimW / 2 - Math.min(trimW * 0.42, rawCaption.slice(0, 72).length * 2.8);
      streamCmds += `BT\n/F2 10 Tf\n0.35 0.38 0.34 rg\n${fx.toFixed(2)} ${(originPt + 26).toFixed(2)} Td\n(${captionText}) Tj\nET\n`;
    }

    streamCmds += `q\n-1 0 0 -1 ${(originPt * 2 + trimW).toFixed(2)} ${(originPt * 2 + trimH).toFixed(2)} cm\n`;
    drawCenteredImage(originPt + trimW / 2, originPt + halfH * 0.45, botMax, botMax);
    if (titleText) {
      const tx = originPt + trimW / 2 - Math.min(trimW * 0.42, rawTitle.slice(0, 72).length * 5.2);
      streamCmds += `BT\n/F1 18 Tf\n0.067 0.078 0.059 rg\n${tx.toFixed(2)} ${(midY - 40).toFixed(2)} Td\n(${titleText}) Tj\nET\n`;
    }
    if (captionText) {
      const fx = originPt + trimW / 2 - Math.min(trimW * 0.42, rawCaption.slice(0, 72).length * 2.8);
      streamCmds += `BT\n/F2 10 Tf\n0.35 0.38 0.34 rg\n${fx.toFixed(2)} ${(originPt + 26).toFixed(2)} Td\n(${captionText}) Tj\nET\n`;
    }
    streamCmds += 'Q\n';
  } else if (layout === 'business-card') {
    const qrMax = Math.min(trimH * 0.78, trimW * 0.42);
    drawCenteredImage(originPt + trimW * 0.74, originPt + trimH / 2, qrMax, qrMax);
    const leftX = originPt + 18;
    const cardTitle = escPdfText(rawTitle || 'DynamicQR', 24);
    streamCmds += `BT\n/F1 12 Tf\n0.067 0.078 0.059 rg\n${leftX.toFixed(2)} ${(originPt + trimH * 0.62).toFixed(2)} Td\n(${cardTitle}) Tj\nET\n`;
    if (rawCaption) {
      const cardCaption = escPdfText(rawCaption, 34);
      streamCmds += `BT\n/F2 8 Tf\n0.35 0.38 0.34 rg\n${leftX.toFixed(2)} ${(originPt + trimH * 0.44).toFixed(2)} Td\n(${cardCaption}) Tj\nET\n`;
    }
  } else {
    const hasHeader = Boolean(titleText);
    const hasFooter = Boolean(captionText);
    const maxDrawW = trimW * 0.75;
    const maxDrawH = trimH * (hasHeader || hasFooter ? 0.68 : 0.76);
    const cy = originPt + trimH / 2 + (hasHeader && !hasFooter ? -16 : hasFooter && !hasHeader ? 16 : 0);
    drawCenteredImage(originPt + trimW / 2, cy, maxDrawW, maxDrawH);

    if (hasHeader) {
      const estW = Math.min(trimW - 60, rawTitle.slice(0, 72).length * 10.5);
      const tx = originPt + Math.max(30, (trimW - estW) / 2);
      streamCmds += `BT\n/F1 20 Tf\n0.067 0.078 0.059 rg\n${tx.toFixed(2)} ${(originPt + trimH - 52).toFixed(2)} Td\n(${titleText}) Tj\nET\n`;
    }
    if (hasFooter) {
      const estW = Math.min(trimW - 60, rawCaption.slice(0, 72).length * 5.8);
      const fx = originPt + Math.max(30, (trimW - estW) / 2);
      streamCmds += `BT\n/F2 11 Tf\n0.35 0.38 0.34 rg\n${fx.toFixed(2)} ${(originPt + 34).toFixed(2)} Td\n(${captionText}) Tj\nET\n`;
    }
  }

  if (options.cropMarks) {
    streamCmds += pdfCropMarksCmds(originPt, originPt, trimW, trimH, bleedPt);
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
  const mediaBox = `[0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}]`;
  const bleedBox = `[${slugPt.toFixed(2)} ${slugPt.toFixed(2)} ${(slugPt + trimW + bleedPt * 2).toFixed(2)} ${(slugPt + trimH + bleedPt * 2).toFixed(2)}]`;
  const trimBox = `[${originPt.toFixed(2)} ${originPt.toFixed(2)} ${(originPt + trimW).toFixed(2)} ${(originPt + trimH).toFixed(2)}]`;
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox ${mediaBox} /BleedBox ${bleedBox} /TrimBox ${trimBox} /Resources << /XObject << /Im1 4 0 R >> /Font << /F1 6 0 R /F2 7 0 R >> >> /Contents 5 0 R >>\nendobj\n`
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
