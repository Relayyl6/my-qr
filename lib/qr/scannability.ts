// lib/qr/scannability.ts — Deterministic QR scannability & contrast check (Workstream S)

export interface QrScannabilityInput {
  fgHex: string;
  bgHex: string;
  quietZoneModules: number;
  logoCoveragePct: number; // 0..100
  errorCorrection: 'L' | 'M' | 'Q' | 'H';
}

export interface QrScannabilityReport {
  score: number; // 0..100
  contrastRatio: number;
  grade: 'excellent' | 'good' | 'risky';
  issues: string[];
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const norm = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * norm[0] + 0.7152 * norm[1] + 0.0722 * norm[2];
}

export function evaluateQrScannability(input: QrScannabilityInput): QrScannabilityReport {
  const fgLum = relativeLuminance(hexToRgb(input.fgHex));
  const bgLum = relativeLuminance(hexToRgb(input.bgHex));
  const lighter = Math.max(fgLum, bgLum);
  const darker = Math.min(fgLum, bgLum);
  const contrastRatio = Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));

  const issues: string[] = [];
  let score = 100;

  if (contrastRatio < 3) {
    score -= 45;
    issues.push('Low contrast between foreground and background (aim for at least 4.5:1).');
  } else if (contrastRatio < 4.5) {
    score -= 20;
    issues.push('Moderate contrast; darker modules on a lighter background scan faster.');
  }

  if (fgLum > bgLum) {
    score -= 15;
    issues.push('Inverted QR (light modules on dark background) can fail on older scanners.');
  }

  if (input.quietZoneModules < 4) {
    score -= 20;
    issues.push('Quiet zone is below 4 modules; add outer margin for reliable print scanning.');
  }

  const maxLogo =
    input.errorCorrection === 'H' ? 25 : input.errorCorrection === 'Q' ? 18 : input.errorCorrection === 'M' ? 10 : 0;
  if (input.logoCoveragePct > maxLogo) {
    score -= 25;
    issues.push(
      `Logo covers ${input.logoCoveragePct}% of the code; switch to error correction H or shrink the logo.`
    );
  }

  score = Math.max(0, Math.min(100, score));
  const grade = score >= 85 ? 'excellent' : score >= 65 ? 'good' : 'risky';

  return { score, contrastRatio, grade, issues };
}

export interface ScannabilityResult {
  score: number; // 0 to 100
  contrastRatio: number;
  isAcceptable: boolean; // >= 70
  recommendations: string[];
}

export function calculateScannability(
  fgColorHex: string,
  bgColorHex: string
): ScannabilityResult {
  const report = evaluateQrScannability({
    fgHex: fgColorHex,
    bgHex: bgColorHex,
    quietZoneModules: 4,
    logoCoveragePct: 0,
    errorCorrection: 'H',
  });
  return {
    score: report.score,
    contrastRatio: report.contrastRatio,
    isAcceptable: report.score >= 70,
    recommendations: report.issues,
  };
}
