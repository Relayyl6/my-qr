export interface PortableQrStyle {
  fgHex: string;
  bgHex: string;
  quietZoneModules: number;
  logoCoveragePct: number;
  errorCorrection: 'L' | 'M' | 'Q' | 'H';
}

export const DEFAULT_PORTABLE_QR_STYLE: PortableQrStyle = {
  fgHex: '#11140F',
  bgHex: '#FFFFFF',
  quietZoneModules: 4,
  logoCoveragePct: 0,
  errorCorrection: 'H',
};

export function validatePortableQrStyle(style: PortableQrStyle): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (style.quietZoneModules < 4) {
    errors.push('Quiet zone must be at least 4 modules for print scannability.');
  }
  if (style.logoCoveragePct > 20) {
    errors.push('Center logo coverage must not exceed 20% of the QR area.');
  }
  if (style.logoCoveragePct > 0 && style.errorCorrection !== 'H') {
    errors.push('Error correction Level H is required when embedding a center logo.');
  }
  return { ok: errors.length === 0, errors };
}

/**
 * Portable SVG frame wrapper for QR module grids (`@dynamicqr/qr`).
 */
export function renderQr(
  matrix: boolean[][],
  style: PortableQrStyle = DEFAULT_PORTABLE_QR_STYLE
): { ok: true; svg: string } | { ok: false; errors: string[] } {
  const validation = validatePortableQrStyle(style);
  if (!validation.ok) return { ok: false, errors: validation.errors };

  const size = matrix.length;
  const margin = style.quietZoneModules;
  const viewSize = size + margin * 2;
  const rects: string[] = [];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (matrix[r]?.[c]) {
        rects.push(`<rect x="${c + margin}" y="${r + margin}" width="1" height="1" fill="${style.fgHex}"/>`);
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize}" shape-rendering="crispEdges"><rect width="${viewSize}" height="${viewSize}" fill="${style.bgHex}"/>${rects.join('')}</svg>`;
  return { ok: true, svg };
}
