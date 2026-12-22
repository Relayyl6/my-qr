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
