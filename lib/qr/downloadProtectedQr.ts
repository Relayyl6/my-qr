'use client';

import type { QrShapeConfig } from './qrShapeEngine';
import type { GatedFeatureKey } from '@/lib/plans';

export interface ProtectedQrExportOptions {
  linkId?: string;
  microSaasId?: string;
  value?: string;
  customDomain?: string | null;
  format: 'png' | 'svg' | 'pdf';
  filename: string;
  shape?: QrShapeConfig;
  size?: number;
  margin?: number;
  level?: 'L' | 'M' | 'Q' | 'H';
  fgColor?: string;
  bgColor?: string;
  gradientColors?: [string, string] | null;
  eyeFrameColor?: string;
  eyeBallColor?: string;
  isWhiteLabel?: boolean;
  isQrArt?: boolean;
  featuresUsed?: GatedFeatureKey[];
}

export interface ProtectedQrExportResult {
  ok: boolean;
  error?: string;
  requiredPlan?: string;
  unpublished?: boolean;
  requiresAuth?: boolean;
}

export async function downloadProtectedQr(
  opts: ProtectedQrExportOptions
): Promise<ProtectedQrExportResult> {
  try {
    const res = await fetch('/api/qr/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(opts),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return {
        ok: false,
        error: data.error || 'Unable to export QR code.',
        requiredPlan: data.requiredPlan,
        unpublished: Boolean(data.unpublished),
        requiresAuth: Boolean(data.requiresAuth),
      };
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = opts.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return { ok: true };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Network error exporting QR code.',
    };
  }
}
