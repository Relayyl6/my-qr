// lib/qr/apiStyle.ts — Unified QR style, presets, frames, gradients, auto-fix, HMAC URL signing & render mapping
import crypto from 'node:crypto';
import {
  QR_BODY_SHAPES,
  QR_EYE_BALL_SHAPES,
  QR_EYE_FRAME_SHAPES,
  type QrBodyShape,
  type QrEyeBallShape,
  type QrEyeFrameShape,
} from '@/lib/qr/qrShapeEngine';
import { evaluateQrScannability, type QrScannabilityReport } from '@/lib/qr/scannability';
import type { ServerQrRenderOptions } from '@/lib/qr/serverRenderer';
import { checkEntitlement, type ActorTier } from '@/lib/entitlements';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const BARE_HEX_RE = /^[0-9a-fA-F]{6}$/;
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

const BODY_SHAPE_SET = new Set<string>(QR_BODY_SHAPES.map((s) => s.id));
const EYE_FRAME_SET = new Set<string>(QR_EYE_FRAME_SHAPES.map((s) => s.id));
const EYE_BALL_SET = new Set<string>(QR_EYE_BALL_SHAPES.map((s) => s.id));
const ECC_SET = new Set<'L' | 'M' | 'Q' | 'H'>(['L', 'M', 'Q', 'H']);
export const QR_FRAME_STYLES = ['none', 'bottom-label', 'top-label', 'card-badge', 'floating-pill'] as const;
export type QrFrameStyleKind = (typeof QR_FRAME_STYLES)[number];
const FRAME_STYLE_SET = new Set<string>(QR_FRAME_STYLES);

const DEFAULT_FG = '#11140F';
const DEFAULT_BG = '#FFFFFF';
const DEV_FALLBACK_QR_SECRET = 'dynamic-qr-dev-only-qr-image-secret-not-prod-32c';

export interface QrFrameConfig {
  style: QrFrameStyleKind;
  label: string;
  color: string;
  textColor: string;
  bgColor: string;
}

export interface StoredQrStyle {
  fgColor: string;
  bgColor: string;
  eyeFrameColor: string | null;
  eyeBallColor: string | null;
  gradientColors: [string, string] | null;
  gradientType: 'linear' | 'radial';
  gradientAngle: number;
  dotShape: QrBodyShape;
  eyeFrame: QrEyeFrameShape;
  eyeBall: QrEyeBallShape;
  ecc: 'L' | 'M' | 'Q' | 'H';
  marginModules: number;
  logoSizePct: number;
  logoUrl: string | null;
  frame: QrFrameConfig | null;
}

export interface PublicQrStyle {
  fg: string;
  bg: string;
  eye_frame_color: string | null;
  eye_ball_color: string | null;
  gradient: [string, string] | null;
  gradient_type: 'linear' | 'radial';
  gradient_angle: number;
  dot_shape: QrBodyShape;
  eye_frame: QrEyeFrameShape;
  eye_ball: QrEyeBallShape;
  ecc: 'L' | 'M' | 'Q' | 'H';
  margin_modules: number;
  logo_size_pct: number;
  logo_url: string | null;
  frame: {
    style: QrFrameStyleKind;
    label: string;
    color: string;
    text_color: string;
    bg_color: string;
  } | null;
}

export interface QrAutoFixSuggestion {
  fg: string;
  bg: string;
  gradient: null;
  ecc: 'L' | 'M' | 'Q' | 'H';
  margin_modules: number;
  logo_size_pct: number;
  reason: string;
}

export interface QrImageUrls {
  image_url: string;
  svg_url: string;
  png_url: string;
  pdf_url: string;
  api_url: string;
}

export interface QrStudioPreset {
  id: string;
  name: string;
  description: string;
  requires_plan: 'free' | 'pro';
  style: Partial<PublicQrStyle>;
}

export const DEFAULT_STORED_QR_STYLE: StoredQrStyle = {
  fgColor: DEFAULT_FG,
  bgColor: DEFAULT_BG,
  eyeFrameColor: null,
  eyeBallColor: null,
  gradientColors: null,
  gradientType: 'linear',
  gradientAngle: 135,
  dotShape: 'square',
  eyeFrame: 'square',
  eyeBall: 'square',
  ecc: 'M',
  marginModules: 4,
  logoSizePct: 0,
  logoUrl: null,
  frame: null,
};

export const QR_STUDIO_PRESETS: QrStudioPreset[] = [
  {
    id: 'classic',
    name: 'Classic Ink',
    description: 'High-contrast obsidian matrix on pure white for universal scanning.',
    requires_plan: 'free',
    style: { fg: '#11140F', bg: '#FFFFFF', dot_shape: 'square', eye_frame: 'square', eye_ball: 'square', margin_modules: 4, frame: null },
  },
  {
    id: 'emerald-editorial',
    name: 'Emerald Editorial',
    description: 'Signature deep emerald modules with clean dark finder eyes.',
    requires_plan: 'free',
    style: { fg: '#006B47', bg: '#F8FAF8', eye_frame_color: '#11140F', eye_ball_color: '#006B47', margin_modules: 4, frame: { style: 'bottom-label', label: 'SCAN ME', color: '#006B47', text_color: '#FFFFFF', bg_color: '#FFFFFF' } },
  },
  {
    id: 'midnight-gold',
    name: 'Midnight & Amber',
    description: 'Deep slate ink accented by warm amber finder centers.',
    requires_plan: 'free',
    style: { fg: '#0F172A', bg: '#FFFFFF', eye_frame_color: '#0F172A', eye_ball_color: '#B45309', margin_modules: 4, frame: { style: 'card-badge', label: 'SCAN TO OPEN', color: '#0F172A', text_color: '#FFFFFF', bg_color: '#FAF8F5' } },
  },
  {
    id: 'ocean-gradient',
    name: 'Ocean Gradient',
    description: 'Diagonal teal-to-indigo gradient tuned for crisp contrast on white.',
    requires_plan: 'free',
    style: { fg: '#0F766E', bg: '#FFFFFF', gradient: ['#0F766E', '#1D4ED8'], gradient_type: 'linear', gradient_angle: 135, eye_frame_color: '#0F172A', eye_ball_color: '#1D4ED8', margin_modules: 4 },
  },
  {
    id: 'sunset-pop',
    name: 'Berry Pulse',
    description: 'Vibrant crimson-to-violet radial gradient with strong scan contrast.',
    requires_plan: 'free',
    style: { fg: '#9D174D', bg: '#FFFFFF', gradient: ['#9D174D', '#4338CA'], gradient_type: 'radial', gradient_angle: 135, eye_frame_color: '#4C1D95', eye_ball_color: '#9D174D', margin_modules: 4, frame: { style: 'floating-pill', label: 'TAP OR SCAN', color: '#9D174D', text_color: '#FFFFFF', bg_color: '#FFFFFF' } },
  },
  {
    id: 'executive-navy',
    name: 'Executive Navy',
    description: 'Clean corporate navy card with top label frame for decks and signage.',
    requires_plan: 'free',
    style: { fg: '#1E3A5F', bg: '#FFFFFF', eye_frame_color: '#0F172A', eye_ball_color: '#1E3A5F', margin_modules: 4, frame: { style: 'top-label', label: 'QUICK ACCESS', color: '#1E3A5F', text_color: '#FFFFFF', bg_color: '#FFFFFF' } },
  },
  {
    id: 'minimal-pill',
    name: 'Soft Rounded',
    description: 'Rounded body modules paired with smooth circular finder eyes.',
    requires_plan: 'pro',
    style: { fg: '#11140F', bg: '#FFFFFF', dot_shape: 'rounded-square', eye_frame: 'rounded', eye_ball: 'circle', margin_modules: 4, frame: { style: 'floating-pill', label: 'SCAN ME', color: '#11140F', text_color: '#FFFFFF', bg_color: '#FFFFFF' } },
  },
  {
    id: 'monochrome-dot',
    name: 'Studio Dots',
    description: 'Circular dot matrix with crisp circular eyes for modern packaging.',
    requires_plan: 'pro',
    style: { fg: '#18181B', bg: '#FFFFFF', dot_shape: 'dots', eye_frame: 'circle', eye_ball: 'circle', margin_modules: 4 },
  },
  {
    id: 'cafeteria-menu',
    name: 'Table Menu',
    description: 'Warm espresso tones with organic leaf eyes and MENU badge.',
    requires_plan: 'pro',
    style: { fg: '#3F2718', bg: '#FFFDF9', eye_frame_color: '#7C2D12', eye_ball_color: '#3F2718', dot_shape: 'classy', eye_frame: 'leaf', eye_ball: 'leaf', margin_modules: 4, frame: { style: 'bottom-label', label: 'VIEW MENU', color: '#3F2718', text_color: '#FFFDF9', bg_color: '#FFFDF9' } },
  },
  {
    id: 'print-badge',
    name: 'Diamond Badge',
    description: 'Geometric diamond matrix framed as a print-ready counter card.',
    requires_plan: 'pro',
    style: { fg: '#0F172A', bg: '#FFFFFF', gradient: ['#0F172A', '#006B47'], gradient_type: 'linear', gradient_angle: 45, dot_shape: 'diamond', eye_frame: 'rounded', eye_ball: 'rounded', margin_modules: 4, frame: { style: 'card-badge', label: 'SCAN HERE', color: '#006B47', text_color: '#FFFFFF', bg_color: '#FFFFFF' } },
  },
];

const PRESET_MAP = new Map<string, QrStudioPreset>(
  QR_STUDIO_PRESETS.map((p) => [p.id.toLowerCase(), p])
);

export function getQrPreset(presetId: string | null | undefined): QrStudioPreset | null {
  if (!presetId || typeof presetId !== 'string') return null;
  return PRESET_MAP.get(presetId.trim().toLowerCase()) || null;
}

function getQrSigningSecret(): string {
  const envSecret = (
    process.env.AUTH_SECRET ||
    process.env.SESSION_SECRET ||
    process.env.WEBHOOK_ENCRYPTION_KEY ||
    ''
  ).trim();
  if (envSecret.length >= 16) return envSecret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('AUTH_SECRET (min 16 chars) is required in production to sign QR image URLs.');
  }
  return DEV_FALLBACK_QR_SECRET;
}

export function normalizeHexColor(
  raw: unknown,
  options?: { allowTransparent?: boolean }
): { ok: true; value: string } | { ok: false; message: string } {
  if (typeof raw !== 'string') {
    return { ok: false, message: 'Color must be a 6-digit hex string such as "#11140F".' };
  }
  const trimmed = raw.trim();
  if (options?.allowTransparent && trimmed.toLowerCase() === 'transparent') {
    return { ok: true, value: 'transparent' };
  }
  if (HEX_COLOR_RE.test(trimmed)) {
    return { ok: true, value: trimmed.toUpperCase() };
  }
  if (BARE_HEX_RE.test(trimmed)) {
    return { ok: true, value: `#${trimmed.toUpperCase()}` };
  }
  return {
    ok: false,
    message: `Invalid color "${trimmed.slice(0, 32)}". Use #RRGGBB${options?.allowTransparent ? ' or "transparent"' : ''}.`,
  };
}

export function sanitizeQrLogoUrl(raw: unknown): string | null | 'INVALID' {
  if (raw === null || raw === '') return null;
  if (typeof raw !== 'string') return 'INVALID';
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > 250_000 || /[\r\n\0]/.test(trimmed)) return 'INVALID';
  if (SAFE_DATA_IMAGE_RE.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {}
  return 'INVALID';
}

function sanitizeFrameLabel(raw: unknown): string {
  if (typeof raw !== 'string') return 'SCAN ME';
  const clean = raw.replace(/[\r\n\0<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 24);
  return clean || 'SCAN ME';
}

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLin = (v: number) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function autoContrastTextColor(bgHex: string): string {
  if (!HEX_COLOR_RE.test(bgHex)) return '#FFFFFF';
  return hexLuminance(bgHex) > 0.45 ? '#11140F' : '#FFFFFF';
}

function normalizeBodyShape(raw: unknown): QrBodyShape | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === 'rounded') return 'rounded-square';
  if (BODY_SHAPE_SET.has(cleaned)) return cleaned as QrBodyShape;
  return null;
}

function normalizeEyeFrame(raw: unknown): QrEyeFrameShape | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (EYE_FRAME_SET.has(cleaned)) return cleaned as QrEyeFrameShape;
  return null;
}

function normalizeEyeBall(raw: unknown): QrEyeBallShape | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (EYE_BALL_SET.has(cleaned)) return cleaned as QrEyeBallShape;
  return null;
}

function readFrameConfig(raw: unknown, fallbackColor: string): QrFrameConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawStyle = typeof obj.style === 'string' ? obj.style.trim().toLowerCase() : 'none';
  if (rawStyle === 'none' || !FRAME_STYLE_SET.has(rawStyle)) return null;
  const colorParsed = normalizeHexColor(obj.color ?? fallbackColor);
  const color = colorParsed.ok ? colorParsed.value : fallbackColor;
  const textParsed = obj.textColor ?? obj.text_color ? normalizeHexColor(obj.textColor ?? obj.text_color) : null;
  const bgParsed = obj.bgColor ?? obj.bg_color ? normalizeHexColor(obj.bgColor ?? obj.bg_color) : null;
  return {
    style: rawStyle as QrFrameStyleKind,
    label: sanitizeFrameLabel(obj.label),
    color,
    textColor: textParsed && textParsed.ok ? textParsed.value : autoContrastTextColor(color),
    bgColor: bgParsed && bgParsed.ok ? bgParsed.value : '#FFFFFF',
  };
}

export function readStoredQrStyle(raw: unknown): StoredQrStyle {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_STORED_QR_STYLE };
  const obj = raw as Record<string, unknown>;

  const fgRes = normalizeHexColor(obj.fgColor ?? obj.fg);
  const bgRes = normalizeHexColor(obj.bgColor ?? obj.bg, { allowTransparent: true });
  const efRes = obj.eyeFrameColor ?? obj.eye_frame_color;
  const ebRes = obj.eyeBallColor ?? obj.eye_ball_color;

  const efParsed = typeof efRes === 'string' && efRes.trim() ? normalizeHexColor(efRes) : null;
  const ebParsed = typeof ebRes === 'string' && ebRes.trim() ? normalizeHexColor(ebRes) : null;

  let gradientColors: [string, string] | null = null;
  const rawGrad = obj.gradientColors ?? obj.gradient;
  if (Array.isArray(rawGrad) && rawGrad.length === 2) {
    const g0 = normalizeHexColor(rawGrad[0]);
    const g1 = normalizeHexColor(rawGrad[1]);
    if (g0.ok && g1.ok) gradientColors = [g0.value, g1.value];
  }

  const rawGradType = String(obj.gradientType ?? obj.gradient_type ?? 'linear').trim().toLowerCase();
  const gradientType: 'linear' | 'radial' = rawGradType === 'radial' ? 'radial' : 'linear';
  const rawAngle = Number(obj.gradientAngle ?? obj.gradient_angle);
  const gradientAngle = Number.isFinite(rawAngle) ? ((Math.round(rawAngle) % 360) + 360) % 360 : 135;

  const rawEcc = typeof obj.ecc === 'string' ? obj.ecc.trim().toUpperCase() : 'M';
  const ecc: 'L' | 'M' | 'Q' | 'H' = ECC_SET.has(rawEcc as 'L' | 'M' | 'Q' | 'H')
    ? (rawEcc as 'L' | 'M' | 'Q' | 'H')
    : 'M';

  const rawMargin = obj.marginModules ?? obj.margin_modules ?? obj.margin;
  const marginModules =
    typeof rawMargin === 'number' && Number.isFinite(rawMargin)
      ? Math.max(0, Math.min(12, Math.floor(rawMargin)))
      : 4;

  const rawLogoPct = obj.logoSizePct ?? obj.logo_size_pct;
  const logoSizePct =
    typeof rawLogoPct === 'number' && Number.isFinite(rawLogoPct)
      ? Math.max(0, Math.min(40, Math.floor(rawLogoPct)))
      : 0;

  const logoCheck = sanitizeQrLogoUrl(obj.logoUrl ?? obj.logo_url);
  const logoUrl = logoCheck && logoCheck !== 'INVALID' ? logoCheck : null;
  const fgColor = fgRes.ok ? fgRes.value : DEFAULT_FG;

  return {
    fgColor,
    bgColor: bgRes.ok ? bgRes.value : DEFAULT_BG,
    eyeFrameColor: efParsed && efParsed.ok ? efParsed.value : null,
    eyeBallColor: ebParsed && ebParsed.ok ? ebParsed.value : null,
    gradientColors,
    gradientType,
    gradientAngle,
    dotShape: normalizeBodyShape(obj.dotShape ?? obj.dot_shape ?? obj.bodyShape) || 'square',
    eyeFrame: normalizeEyeFrame(obj.eyeFrame ?? obj.eye_frame ?? obj.eyeFrameShape) || 'square',
    eyeBall: normalizeEyeBall(obj.eyeBall ?? obj.eye_ball ?? obj.eyeBallShape) || 'square',
    ecc: logoSizePct > 0 || logoUrl ? 'H' : ecc,
    marginModules,
    logoSizePct,
    logoUrl,
    frame: readFrameConfig(obj.frame, fgColor),
  };
}

export function serializeQrStyle(raw: unknown): PublicQrStyle {
  const s = readStoredQrStyle(raw);
  return {
    fg: s.fgColor,
    bg: s.bgColor,
    eye_frame_color: s.eyeFrameColor,
    eye_ball_color: s.eyeBallColor,
    gradient: s.gradientColors,
    gradient_type: s.gradientType,
    gradient_angle: s.gradientAngle,
    dot_shape: s.dotShape,
    eye_frame: s.eyeFrame,
    eye_ball: s.eyeBall,
    ecc: s.ecc,
    margin_modules: s.marginModules,
    logo_size_pct: s.logoSizePct,
    logo_url: s.logoUrl,
    frame: s.frame
      ? {
          style: s.frame.style,
          label: s.frame.label,
          color: s.frame.color,
          text_color: s.frame.textColor,
          bg_color: s.frame.bgColor,
        }
      : null,
  };
}

export type ParseQrStyleResult =
  | { ok: true; style: StoredQrStyle }
  | { ok: false; code: 'invalid_request'; title: string; detail: string; field: string };

export function parseQrStyleInput(
  raw: unknown,
  base?: unknown,
  presetId?: string | null
): ParseQrStyleResult {
  let seed: StoredQrStyle = base ? readStoredQrStyle(base) : { ...DEFAULT_STORED_QR_STYLE };

  if (presetId) {
    const preset = getQrPreset(presetId);
    if (!preset) {
      return {
        ok: false,
        code: 'invalid_request',
        title: 'Unknown QR preset',
        detail: `Preset "${String(presetId).slice(0, 40)}" was not found. Call GET /api/v1/qr/presets to list available presets.`,
        field: 'preset',
      };
    }
    seed = readStoredQrStyle({ ...preset.style });
  }

  if (raw === undefined || raw === null) {
    return { ok: true, style: seed };
  }
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ok: false,
      code: 'invalid_request',
      title: 'Invalid qr_style',
      detail: 'qr_style must be a JSON object.',
      field: 'qr_style',
    };
  }

  const obj = raw as Record<string, unknown>;
  const next: StoredQrStyle = { ...seed, frame: seed.frame ? { ...seed.frame } : null };

  // Also allow inline `preset` inside qr_style
  if (typeof obj.preset === 'string' && obj.preset.trim() && !presetId) {
    const preset = getQrPreset(obj.preset);
    if (!preset) {
      return {
        ok: false,
        code: 'invalid_request',
        title: 'Unknown QR preset',
        detail: `Preset "${obj.preset.slice(0, 40)}" was not found. Call GET /api/v1/qr/presets to list available presets.`,
        field: 'qr_style.preset',
      };
    }
    Object.assign(next, readStoredQrStyle({ ...preset.style }));
  }

  if ('fg' in obj || 'fgColor' in obj) {
    const val = obj.fg ?? obj.fgColor;
    if (val !== undefined) {
      const res = normalizeHexColor(val);
      if (!res.ok) return { ok: false, code: 'invalid_request', title: 'Invalid QR foreground color', detail: res.message, field: 'qr_style.fg' };
      next.fgColor = res.value;
    }
  }

  if ('bg' in obj || 'bgColor' in obj) {
    const val = obj.bg ?? obj.bgColor;
    if (val !== undefined) {
      const res = normalizeHexColor(val, { allowTransparent: true });
      if (!res.ok) return { ok: false, code: 'invalid_request', title: 'Invalid QR background color', detail: res.message, field: 'qr_style.bg' };
      next.bgColor = res.value;
    }
  }

  if ('eye_frame_color' in obj || 'eyeFrameColor' in obj) {
    const val = obj.eye_frame_color ?? obj.eyeFrameColor;
    if (val === null || val === '') {
      next.eyeFrameColor = null;
    } else if (val !== undefined) {
      const res = normalizeHexColor(val);
      if (!res.ok) return { ok: false, code: 'invalid_request', title: 'Invalid eye frame color', detail: res.message, field: 'qr_style.eye_frame_color' };
      next.eyeFrameColor = res.value;
    }
  }

  if ('eye_ball_color' in obj || 'eyeBallColor' in obj) {
    const val = obj.eye_ball_color ?? obj.eyeBallColor;
    if (val === null || val === '') {
      next.eyeBallColor = null;
    } else if (val !== undefined) {
      const res = normalizeHexColor(val);
      if (!res.ok) return { ok: false, code: 'invalid_request', title: 'Invalid eye ball color', detail: res.message, field: 'qr_style.eye_ball_color' };
      next.eyeBallColor = res.value;
    }
  }

  if ('gradient' in obj || 'gradientColors' in obj) {
    const val = obj.gradient ?? obj.gradientColors;
    if (val === null) {
      next.gradientColors = null;
    } else if (val !== undefined) {
      let rawPair: [unknown, unknown] | null = null;
      if (Array.isArray(val) && val.length === 2) {
        rawPair = [val[0], val[1]];
      } else if (val && typeof val === 'object' && 'from' in (val as Record<string, unknown>) && 'to' in (val as Record<string, unknown>)) {
        const gObj = val as { from: unknown; to: unknown };
        rawPair = [gObj.from, gObj.to];
      }
      if (!rawPair) {
        return {
          ok: false,
          code: 'invalid_request',
          title: 'Invalid QR gradient',
          detail: 'gradient must be a 2-color array ["#HEX1", "#HEX2"], { from, to }, or null.',
          field: 'qr_style.gradient',
        };
      }
      const g0 = normalizeHexColor(rawPair[0]);
      const g1 = normalizeHexColor(rawPair[1]);
      if (!g0.ok || !g1.ok) {
        return {
          ok: false,
          code: 'invalid_request',
          title: 'Invalid QR gradient color',
          detail: !g0.ok ? g0.message : (g1 as { message: string }).message,
          field: 'qr_style.gradient',
        };
      }
      next.gradientColors = [g0.value, g1.value];
    }
  }

  if ('gradient_type' in obj || 'gradientType' in obj) {
    const val = String(obj.gradient_type ?? obj.gradientType ?? '').trim().toLowerCase();
    if (val && val !== 'linear' && val !== 'radial') {
      return {
        ok: false,
        code: 'invalid_request',
        title: 'Invalid gradient_type',
        detail: 'gradient_type must be "linear" or "radial".',
        field: 'qr_style.gradient_type',
      };
    }
    if (val) next.gradientType = val as 'linear' | 'radial';
  }

  if ('gradient_angle' in obj || 'gradientAngle' in obj) {
    const val = Number(obj.gradient_angle ?? obj.gradientAngle);
    if (!Number.isFinite(val)) {
      return {
        ok: false,
        code: 'invalid_request',
        title: 'Invalid gradient_angle',
        detail: 'gradient_angle must be a finite number (degrees, e.g. 0, 45, 90, 135, 180).',
        field: 'qr_style.gradient_angle',
      };
    }
    next.gradientAngle = ((Math.round(val) % 360) + 360) % 360;
  }

  if ('dot_shape' in obj || 'bodyShape' in obj || 'dotShape' in obj) {
    const val = obj.dot_shape ?? obj.bodyShape ?? obj.dotShape;
    if (val !== undefined && val !== null) {
      const parsed = normalizeBodyShape(val);
      if (!parsed) {
        return {
          ok: false,
          code: 'invalid_request',
          title: 'Invalid QR dot shape',
          detail: `Unsupported dot_shape "${String(val).slice(0, 40)}". Call GET /api/v1/qr/presets for the full shape list.`,
          field: 'qr_style.dot_shape',
        };
      }
      next.dotShape = parsed;
    }
  }

  if ('eye_frame' in obj || 'eyeFrameShape' in obj || 'eyeFrame' in obj) {
    const val = obj.eye_frame ?? obj.eyeFrameShape ?? obj.eyeFrame;
    if (val !== undefined && val !== null) {
      const parsed = normalizeEyeFrame(val);
      if (!parsed) {
        return {
          ok: false,
          code: 'invalid_request',
          title: 'Invalid QR eye frame shape',
          detail: `Unsupported eye_frame "${String(val).slice(0, 40)}". Call GET /api/v1/qr/presets for the full shape list.`,
          field: 'qr_style.eye_frame',
        };
      }
      next.eyeFrame = parsed;
    }
  }

  if ('eye_ball' in obj || 'eyeBallShape' in obj || 'eyeBall' in obj) {
    const val = obj.eye_ball ?? obj.eyeBallShape ?? obj.eyeBall;
    if (val !== undefined && val !== null) {
      const parsed = normalizeEyeBall(val);
      if (!parsed) {
        return {
          ok: false,
          code: 'invalid_request',
          title: 'Invalid QR eye ball shape',
          detail: `Unsupported eye_ball "${String(val).slice(0, 40)}". Call GET /api/v1/qr/presets for the full shape list.`,
          field: 'qr_style.eye_ball',
        };
      }
      next.eyeBall = parsed;
    }
  }

  if ('margin_modules' in obj || 'marginModules' in obj || 'margin' in obj) {
    const val = obj.margin_modules ?? obj.marginModules ?? obj.margin;
    if (val !== undefined && val !== null) {
      const num = Number(val);
      if (!Number.isFinite(num) || num < 0 || num > 12) {
        return {
          ok: false,
          code: 'invalid_request',
          title: 'Invalid QR margin',
          detail: 'margin_modules must be a number between 0 and 12.',
          field: 'qr_style.margin_modules',
        };
      }
      next.marginModules = Math.floor(num);
    }
  }

  if ('logo_size_pct' in obj || 'logoSizePct' in obj) {
    const val = obj.logo_size_pct ?? obj.logoSizePct;
    if (val !== undefined && val !== null) {
      const num = Number(val);
      if (!Number.isFinite(num) || num < 0 || num > 40) {
        return {
          ok: false,
          code: 'invalid_request',
          title: 'Invalid logo size',
          detail: 'logo_size_pct must be a number between 0 and 40.',
          field: 'qr_style.logo_size_pct',
        };
      }
      next.logoSizePct = Math.floor(num);
    }
  }

  if ('logo_url' in obj || 'logoUrl' in obj) {
    const val = obj.logo_url ?? obj.logoUrl;
    const sanitized = sanitizeQrLogoUrl(val);
    if (sanitized === 'INVALID') {
      return {
        ok: false,
        code: 'invalid_request',
        title: 'Invalid logo URL',
        detail: 'logo_url must be an http(s) URL or PNG/JPEG/WebP/GIF data URI (max 250KB).',
        field: 'qr_style.logo_url',
      };
    }
    next.logoUrl = sanitized;
    if (sanitized && next.logoSizePct === 0) {
      next.logoSizePct = 18;
    }
  }

  if ('frame' in obj) {
    const f = obj.frame;
    if (f === null || f === 'none') {
      next.frame = null;
    } else if (typeof f === 'string') {
      const fk = f.trim().toLowerCase();
      if (!FRAME_STYLE_SET.has(fk)) {
        return {
          ok: false,
          code: 'invalid_request',
          title: 'Invalid frame style',
          detail: `Unsupported frame "${fk.slice(0, 32)}". Use one of: ${QR_FRAME_STYLES.join(', ')}.`,
          field: 'qr_style.frame',
        };
      }
      next.frame =
        fk === 'none'
          ? null
          : {
              style: fk as QrFrameStyleKind,
              label: next.frame?.label || 'SCAN ME',
              color: next.frame?.color || next.fgColor,
              textColor: next.frame?.textColor || autoContrastTextColor(next.frame?.color || next.fgColor),
              bgColor: next.frame?.bgColor || '#FFFFFF',
            };
    } else if (f && typeof f === 'object' && !Array.isArray(f)) {
      const fo = f as Record<string, unknown>;
      const rawStyle = String(fo.style ?? next.frame?.style ?? 'bottom-label').trim().toLowerCase();
      if (!FRAME_STYLE_SET.has(rawStyle)) {
        return {
          ok: false,
          code: 'invalid_request',
          title: 'Invalid frame style',
          detail: `Unsupported frame.style "${rawStyle.slice(0, 32)}". Use one of: ${QR_FRAME_STYLES.join(', ')}.`,
          field: 'qr_style.frame.style',
        };
      }
      if (rawStyle === 'none') {
        next.frame = null;
      } else {
        const fcRes = fo.color !== undefined ? normalizeHexColor(fo.color) : null;
        if (fcRes && !fcRes.ok) {
          return { ok: false, code: 'invalid_request', title: 'Invalid frame color', detail: fcRes.message, field: 'qr_style.frame.color' };
        }
        const frameColor = fcRes && fcRes.ok ? fcRes.value : next.frame?.color || next.fgColor;

        const tcRaw = fo.text_color ?? fo.textColor;
        const tcRes = tcRaw !== undefined ? normalizeHexColor(tcRaw) : null;
        if (tcRes && !tcRes.ok) {
          return { ok: false, code: 'invalid_request', title: 'Invalid frame text color', detail: tcRes.message, field: 'qr_style.frame.text_color' };
        }

        const bgRaw = fo.bg_color ?? fo.bgColor;
        const bgRes = bgRaw !== undefined ? normalizeHexColor(bgRaw) : null;
        if (bgRes && !bgRes.ok) {
          return { ok: false, code: 'invalid_request', title: 'Invalid frame background color', detail: bgRes.message, field: 'qr_style.frame.bg_color' };
        }

        next.frame = {
          style: rawStyle as QrFrameStyleKind,
          label: fo.label !== undefined ? sanitizeFrameLabel(fo.label) : next.frame?.label || 'SCAN ME',
          color: frameColor,
          textColor: tcRes && tcRes.ok ? tcRes.value : autoContrastTextColor(frameColor),
          bgColor: bgRes && bgRes.ok ? bgRes.value : next.frame?.bgColor || '#FFFFFF',
        };
      }
    } else {
      return {
        ok: false,
        code: 'invalid_request',
        title: 'Invalid frame config',
        detail: 'frame must be a preset string, an object { style, label, color, text_color, bg_color }, or null.',
        field: 'qr_style.frame',
      };
    }
  }

  if ('ecc' in obj || 'errorCorrectionLevel' in obj) {
    const val = obj.ecc ?? obj.errorCorrectionLevel;
    if (val !== undefined && val !== null) {
      const upper = String(val).trim().toUpperCase();
      if (!ECC_SET.has(upper as 'L' | 'M' | 'Q' | 'H')) {
        return {
          ok: false,
          code: 'invalid_request',
          title: 'Invalid error correction level',
          detail: 'ecc must be one of L, M, Q, or H.',
          field: 'qr_style.ecc',
        };
      }
      next.ecc = upper as 'L' | 'M' | 'Q' | 'H';
    }
  }

  if (next.logoSizePct > 0 || next.logoUrl) {
    next.ecc = 'H';
  }

  return { ok: true, style: next };
}

export function evaluateStoredQrScannability(style: StoredQrStyle): QrScannabilityReport {
  const effectiveBg = style.bgColor === 'transparent' ? '#FFFFFF' : style.bgColor;
  const baseReport = evaluateQrScannability({
    fgHex: style.fgColor,
    bgHex: effectiveBg,
    quietZoneModules: style.marginModules,
    logoCoveragePct: style.logoSizePct,
    errorCorrection: style.ecc,
  });

  if (!style.gradientColors) return baseReport;

  const r0 = evaluateQrScannability({
    fgHex: style.gradientColors[0],
    bgHex: effectiveBg,
    quietZoneModules: style.marginModules,
    logoCoveragePct: style.logoSizePct,
    errorCorrection: style.ecc,
  });
  const r1 = evaluateQrScannability({
    fgHex: style.gradientColors[1],
    bgHex: effectiveBg,
    quietZoneModules: style.marginModules,
    logoCoveragePct: style.logoSizePct,
    errorCorrection: style.ecc,
  });

  return r0.score <= r1.score ? r0 : r1;
}

export function computeQrAutoFix(style: StoredQrStyle): QrAutoFixSuggestion | null {
  const report = evaluateStoredQrScannability(style);
  if (report.score >= 85) return null;

  const effectiveBg = style.bgColor === 'transparent' ? '#FFFFFF' : style.bgColor;
  const bgLum = HEX_COLOR_RE.test(effectiveBg) ? hexLuminance(effectiveBg) : 1;
  const fixedBg = bgLum < 0.45 ? '#FFFFFF' : effectiveBg;
  const fixedFg =
    evaluateQrScannability({
      fgHex: style.fgColor,
      bgHex: fixedBg,
      quietZoneModules: 4,
      logoCoveragePct: 0,
      errorCorrection: 'H',
    }).contrastRatio < 4.5
      ? '#11140F'
      : style.fgColor;

  const fixedMargin = Math.max(4, style.marginModules);
  const fixedLogoPct = style.logoSizePct > 22 ? 20 : style.logoSizePct;
  const fixedEcc: 'L' | 'M' | 'Q' | 'H' = fixedLogoPct > 0 || style.logoUrl ? 'H' : style.ecc;

  return {
    fg: fixedFg,
    bg: fixedBg,
    gradient: null,
    ecc: fixedEcc,
    margin_modules: fixedMargin,
    logo_size_pct: fixedLogoPct,
    reason: report.issues.join(' ') || 'Adjusted contrast, quiet zone, and error correction for fast reliable scanning.',
  };
}

export function applyQrAutoFix(style: StoredQrStyle): { style: StoredQrStyle; applied: boolean; autoFix: QrAutoFixSuggestion | null } {
  const fix = computeQrAutoFix(style);
  if (!fix) return { style, applied: false, autoFix: null };
  return {
    applied: true,
    autoFix: fix,
    style: {
      ...style,
      fgColor: fix.fg,
      bgColor: style.bgColor === 'transparent' ? 'transparent' : fix.bg,
      gradientColors: fix.gradient,
      ecc: fix.ecc,
      marginModules: fix.margin_modules,
      logoSizePct: fix.logo_size_pct,
    },
  };
}

export function validateQrStyleForTier(input: {
  style: StoredQrStyle;
  tier: ActorTier;
  autoFix?: boolean;
}):
  | { ok: true; style: StoredQrStyle; scanCheck: QrScannabilityReport; autoFixApplied: boolean; autoFix: QrAutoFixSuggestion | null }
  | {
      ok: false;
      status: 403 | 422;
      code: 'entitlement_required' | 'qr_not_scannable';
      title: string;
      detail: string;
      autoFix?: QrAutoFixSuggestion | null;
    } {
  let { style } = input;
  const { tier } = input;

  const hasCustomColor =
    style.fgColor.toUpperCase() !== DEFAULT_FG ||
    style.bgColor.toUpperCase() !== DEFAULT_BG ||
    Boolean(style.eyeFrameColor) ||
    Boolean(style.eyeBallColor) ||
    Boolean(style.gradientColors) ||
    Boolean(style.frame);

  if (hasCustomColor && !checkEntitlement({ tier }, 'qr_custom_color', 1).allowed) {
    return {
      ok: false,
      status: 403,
      code: 'entitlement_required',
      title: 'Custom QR colors require an account',
      detail: 'Sign in with a Free, Pro, Plus, or Ultra account to customize QR colors, gradients, and frames.',
    };
  }

  const hasCustomShapeOrLogo =
    style.dotShape !== 'square' ||
    style.eyeFrame !== 'square' ||
    style.eyeBall !== 'square' ||
    style.logoSizePct > 0 ||
    Boolean(style.logoUrl);

  if (hasCustomShapeOrLogo && !checkEntitlement({ tier }, 'qr_logo_shapes_frames', 1).allowed) {
    return {
      ok: false,
      status: 403,
      code: 'entitlement_required',
      title: 'Custom QR shapes and logos require Pro or higher',
      detail: 'Upgrade to Pro, Plus, or Ultra to customize QR dot/eye shapes or embed a center logo.',
    };
  }

  let autoFixApplied = false;
  let autoFix = computeQrAutoFix(style);

  if (input.autoFix && autoFix) {
    const healed = applyQrAutoFix(style);
    style = healed.style;
    autoFixApplied = healed.applied;
    autoFix = healed.autoFix;
  }

  const scanCheck = evaluateStoredQrScannability(style);
  if (scanCheck.score < 65) {
    return {
      ok: false,
      status: 422,
      code: 'qr_not_scannable',
      title: 'QR style failed scannability check',
      detail:
        scanCheck.issues.join(' ') ||
        'Insufficient contrast, quiet zone, or excessive logo coverage. Pass auto_fix: true to repair automatically.',
      autoFix,
    };
  }

  return { ok: true, style, scanCheck, autoFixApplied, autoFix };
}

export function parseQrStyleQueryOverrides(searchParams: URLSearchParams): Record<string, unknown> | null {
  const out: Record<string, unknown> = {};
  const preset = searchParams.get('preset');
  const fg = searchParams.get('fg');
  const bg = searchParams.get('bg');
  const ef = searchParams.get('eye_frame_color');
  const eb = searchParams.get('eye_ball_color');
  const grad = searchParams.get('gradient');
  const gradType = searchParams.get('gradient_type');
  const gradAngle = searchParams.get('gradient_angle');
  const dotShape = searchParams.get('dot_shape');
  const eyeFrame = searchParams.get('eye_frame');
  const eyeBall = searchParams.get('eye_ball');
  const ecc = searchParams.get('ecc');
  const margin = searchParams.get('margin');
  const frameStyle = searchParams.get('frame');
  const frameLabel = searchParams.get('frame_label');
  const frameColor = searchParams.get('frame_color');
  const frameTextColor = searchParams.get('frame_text_color');

  if (preset !== null) out.preset = preset;
  if (fg !== null) out.fg = fg;
  if (bg !== null) out.bg = bg;
  if (ef !== null) out.eye_frame_color = ef;
  if (eb !== null) out.eye_ball_color = eb;
  if (grad !== null) {
    const parts = grad.split(',').map((s) => s.trim()).filter(Boolean);
    out.gradient = parts.length === 2 ? parts : grad;
  }
  if (gradType !== null) out.gradient_type = gradType;
  if (gradAngle !== null) out.gradient_angle = Number(gradAngle);
  if (dotShape !== null) out.dot_shape = dotShape;
  if (eyeFrame !== null) out.eye_frame = eyeFrame;
  if (eyeBall !== null) out.eye_ball = eyeBall;
  if (ecc !== null) out.ecc = ecc;
  if (margin !== null) out.margin_modules = Number(margin);

  if (frameStyle !== null || frameLabel !== null || frameColor !== null || frameTextColor !== null) {
    if (frameStyle === 'none') {
      out.frame = null;
    } else {
      out.frame = {
        ...(frameStyle !== null ? { style: frameStyle } : {}),
        ...(frameLabel !== null ? { label: frameLabel } : {}),
        ...(frameColor !== null ? { color: frameColor } : {}),
        ...(frameTextColor !== null ? { text_color: frameTextColor } : {}),
      };
    }
  }

  return Object.keys(out).length > 0 ? out : null;
}

export function parseQrRenderSize(raw: string | number | null | undefined, fallback = 1024): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(256, Math.min(2048, Math.floor(num)));
}

export function toServerQrRenderOptions(input: {
  value: string;
  style: StoredQrStyle;
  size?: number;
  title?: string;
  caption?: string;
}): ServerQrRenderOptions {
  const { value, style, size = 1024, title, caption } = input;
  return {
    value,
    size: parseQrRenderSize(size),
    margin: style.marginModules,
    errorCorrectionLevel: style.ecc,
    fgColor: style.fgColor,
    bgColor: style.bgColor,
    eyeFrameColor: style.eyeFrameColor || undefined,
    eyeBallColor: style.eyeBallColor || undefined,
    gradientColors: style.gradientColors,
    gradientType: style.gradientType,
    gradientAngle: style.gradientAngle,
    shape: {
      bodyShape: style.dotShape,
      eyeFrameShape: style.eyeFrame,
      eyeBallShape: style.eyeBall,
    },
    frame: style.frame,
    title,
    description: caption,
    centerImage: style.logoUrl
      ? {
          href: style.logoUrl,
          fraction: Math.max(0.12, Math.min(0.28, (style.logoSizePct || 18) / 100)),
        }
      : null,
  };
}

export function signQrImageToken(linkId: string, shortCode: string): string {
  return crypto
    .createHmac('sha256', getQrSigningSecret())
    .update(`qr_img:${linkId}:${shortCode}`)
    .digest('base64url')
    .slice(0, 24);
}

export function verifyQrImageToken(
  linkId: string,
  shortCode: string,
  provided: string | null | undefined
): boolean {
  if (!provided || typeof provided !== 'string') return false;
  const expected = signQrImageToken(linkId, shortCode);
  const a = Buffer.from(provided.trim(), 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function buildQrImageUrls(input: {
  origin: string;
  linkId: string;
  shortCode: string;
  version?: number;
}): QrImageUrls {
  const base = input.origin.replace(/\/$/, '');
  const sig = signQrImageToken(input.linkId, input.shortCode);
  const codeEnc = encodeURIComponent(input.shortCode);
  const v = typeof input.version === 'number' && Number.isFinite(input.version) ? input.version : 1;
  const qs = `v=${v}&sig=${encodeURIComponent(sig)}`;
  const pngUrl = `${base}/api/v1/qr/${codeEnc}.png?${qs}`;
  return {
    image_url: pngUrl,
    svg_url: `${base}/api/v1/qr/${codeEnc}.svg?${qs}`,
    png_url: pngUrl,
    pdf_url: `${base}/api/v1/qr/${codeEnc}.pdf?${qs}`,
    api_url: `${base}/api/v1/links/${encodeURIComponent(input.linkId)}/qr`,
  };
}
