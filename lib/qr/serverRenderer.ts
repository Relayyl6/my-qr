import QRCode from 'qrcode';
import { PNG } from 'pngjs';
import zlib from 'zlib';
import {
  generateQrPaths,
  generateStyledVectorSvg,
  QrCenterImageCrop,
  QrShapeConfig,
} from '@/lib/qr/qrShapeEngine';

export interface ServerQrRenderOptions {
  value: string;
  size?: number;
  margin?: number;
  errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
  fgColor?: string;
  eyeFrameColor?: string;
  eyeBallColor?: string;
  gradientColors?: [string, string] | null;
  bgColor?: string;
  shape?: Partial<QrShapeConfig>;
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

function parseHexRgba(hex: string, fallback: [number, number, number, number] = [17, 20, 15, 255]): [number, number, number, number] {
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

function lerpColor(
  a: [number, number, number, number],
  b: [number, number, number, number],
  t: number
): [number, number, number, number] {
  const clamped = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * clamped),
    Math.round(a[1] + (b[1] - a[1]) * clamped),
    Math.round(a[2] + (b[2] - a[2]) * clamped),
    Math.round(a[3] + (b[3] - a[3]) * clamped),
  ];
}

export function renderServerQrSvg(options: ServerQrRenderOptions): string {
  const svg = generateStyledVectorSvg(options.value, {
    shape: options.shape,
    errorCorrectionLevel: options.errorCorrectionLevel || 'H',
    fgColor: options.fgColor || '#11140F',
    eyeFrameColor: options.eyeFrameColor,
    eyeBallColor: options.eyeBallColor,
    gradientColors: options.gradientColors || null,
    bgColor: options.bgColor || '#FFFFFF',
    margin: options.margin ?? 2,
    title: options.isPreviewProtected ? 'Preview QR Code' : options.title,
    description: options.isPreviewProtected
      ? 'Publish to activate this code'
      : options.description,
    centerImage: options.centerImage || null,
  });

  if (!options.isPreviewProtected) {
    return svg;
  }

  const paths = generateQrPaths(options.value, {
    shape: options.shape,
    errorCorrectionLevel: options.errorCorrectionLevel || 'H',
    margin: options.margin ?? 2,
  });
  const total = paths.totalSize;
  const cx = total / 2;
  const cy = total / 2;

  const overlay =
    `<g transform="rotate(-24 ${cx} ${cy})" pointer-events="none">` +
    `<rect x="${total * 0.14}" y="${cy - total * 0.1}" width="${total * 0.72}" height="${total * 0.2}" rx="${total * 0.04}" fill="rgba(17, 20, 15, 0.72)"/>` +
    `<text x="${cx}" y="${cy + total * 0.032}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="${total * 0.105}" letter-spacing="${total * 0.012}" fill="#FFFFFF">PREVIEW</text>` +
    `</g>`;

  return svg.replace('</svg>', `${overlay}</svg>`);
}

function isFinderModule(r: number, c: number, size: number): 'frame' | 'ball' | null {
  const inTopLeft = r < 7 && c < 7;
  const inTopRight = r < 7 && c >= size - 7;
  const inBottomLeft = r >= size - 7 && c < 7;
  if (!inTopLeft && !inTopRight && !inBottomLeft) return null;

  const lr = r >= size - 7 ? r - (size - 7) : r;
  const lc = c >= size - 7 ? c - (size - 7) : c;
  if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return 'ball';
  if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return 'frame';
  return null;
}

export function renderServerQrPngBuffer(options: ServerQrRenderOptions): Buffer {
  const sizePx = Math.max(256, Math.min(2048, options.size || 1024));
  const margin = options.margin ?? 2;
  const qr = QRCode.create(options.value, {
    errorCorrectionLevel: options.errorCorrectionLevel || 'H',
  });
  const modules = qr.modules;
  const modCount = modules.size;
  const totalMods = modCount + margin * 2;
  const modPx = sizePx / totalMods;

  const png = new PNG({ width: sizePx, height: sizePx });
  const bgRgba =
    options.bgColor && options.bgColor !== 'transparent'
      ? parseHexRgba(options.bgColor, [255, 255, 255, 255])
      : ([255, 255, 255, 0] as [number, number, number, number]);

  const fgRgba = parseHexRgba(options.fgColor || '#11140F');
  const frameRgba = options.eyeFrameColor ? parseHexRgba(options.eyeFrameColor, fgRgba) : fgRgba;
  const ballRgba = options.eyeBallColor ? parseHexRgba(options.eyeBallColor, fgRgba) : fgRgba;
  const gradA = options.gradientColors?.[0] ? parseHexRgba(options.gradientColors[0], fgRgba) : null;
  const gradB = options.gradientColors?.[1] ? parseHexRgba(options.gradientColors[1], fgRgba) : null;

  const bodyShape = options.shape?.bodyShape || 'square';
  const isDotBody = ['dots', 'micro-dots', 'pill-grid', 'petal', 'confetti-mix'].includes(bodyShape);
  const isRoundedBody = [
    'rounded-square',
    'classy',
    'classy-rounded',
    'extra-rounded',
    'fluid-wave',
    'mosaic',
  ].includes(bodyShape);

  // Fill background
  for (let y = 0; y < sizePx; y++) {
    for (let x = 0; x < sizePx; x++) {
      const idx = (y * sizePx + x) * 4;
      png.data[idx] = bgRgba[0];
      png.data[idx + 1] = bgRgba[1];
      png.data[idx + 2] = bgRgba[2];
      png.data[idx + 3] = bgRgba[3];
    }
  }

  // Paint modules cleanly
  for (let r = 0; r < modCount; r++) {
    for (let c = 0; c < modCount; c++) {
      if (!modules.get(r, c)) continue;

      const finderKind = isFinderModule(r, c, modCount);
      const px0 = Math.floor((c + margin) * modPx);
      const py0 = Math.floor((r + margin) * modPx);
      const px1 = Math.ceil((c + margin + 1) * modPx);
      const py1 = Math.ceil((r + margin + 1) * modPx);

      const cx = ((c + margin + 0.5) * modPx);
      const cy = ((r + margin + 0.5) * modPx);
      const radius = modPx * (isDotBody ? 0.44 : 0.48);

      for (let y = Math.max(0, py0); y < Math.min(sizePx, py1); y++) {
        for (let x = Math.max(0, px0); x < Math.min(sizePx, px1); x++) {
          let inside = true;
          if (!finderKind && isDotBody) {
            const dx = x + 0.5 - cx;
            const dy = y + 0.5 - cy;
            inside = dx * dx + dy * dy <= radius * radius;
          } else if (!finderKind && isRoundedBody) {
            const dx = Math.abs(x + 0.5 - cx);
            const dy = Math.abs(y + 0.5 - cy);
            const half = modPx * 0.46;
            const corner = modPx * 0.14;
            if (dx > half - corner && dy > half - corner) {
              const rx = dx - (half - corner);
              const ry = dy - (half - corner);
              inside = rx * rx + ry * ry <= corner * corner;
            }
          }
          if (!inside) continue;

          const color =
            finderKind === 'ball'
              ? ballRgba
              : finderKind === 'frame'
              ? frameRgba
              : gradA && gradB
              ? lerpColor(gradA, gradB, (x / sizePx + y / sizePx) / 2)
              : fgRgba;

          const idx = (y * sizePx + x) * 4;
          png.data[idx] = color[0];
          png.data[idx + 1] = color[1];
          png.data[idx + 2] = color[2];
          png.data[idx + 3] = color[3];
        }
      }
    }
  }

  return PNG.sync.write(png);
}

/**
 * Generates a self-contained valid single-page PDF 1.4 embedding the lossless server-rendered QR bitmap.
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

  // Page dimensions: 612 x 612 pt (8.5in square high-res print sheet)
  const pagePts = 612;
  const drawPts = 468;
  const offsetPts = (pagePts - drawPts) / 2;
  const contentStream = Buffer.from(
    `q\n${drawPts} 0 0 ${drawPts} ${offsetPts} ${offsetPts} cm\n/Im1 Do\nQ\n`,
    'ascii'
  );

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
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pagePts} ${pagePts}] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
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
