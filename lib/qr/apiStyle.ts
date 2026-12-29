// lib/qr/apiStyle.ts — Unified QR style, presets, frames, gradients, physical print specs,
// logo plates, auto-fix, HMAC URL signing & render mapping
import crypto from 'node:crypto';
import QRCode from 'qrcode';
import {
  QR_BODY_SHAPES,
  QR_EYE_BALL_SHAPES,
  QR_EYE_FRAME_SHAPES,
  type QrBodyShape,
  type QrCenterImageCrop,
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
export const QR_LOGO_CROPS = ['square', 'rounded', 'circle'] as const;
const LOGO_CROP_SET = new Set<string>(QR_LOGO_CROPS);
export const QR_FRAME_STYLES = ['none', 'bottom-label', 'top-label', 'card-badge', 'floating-pill'] as const;
export type QrFrameStyleKind = (typeof QR_FRAME_STYLES)[number];
const FRAME_STYLE_SET = new Set<string>(QR_FRAME_STYLES);

export const QR_PAPER_SIZES = ['square', 'a4', 'letter', 'a5', 'a6', 'business-card'] as const;
export type QrPaperSize = (typeof QR_PAPER_SIZES)[number];
const PAPER_SIZE_SET = new Set<string>(QR_PAPER_SIZES);

export const QR_PRINT_LAYOUTS = [
  'single',
  'grid-2x2',
  'grid-3x3',
  'table-tent',
  'sticker-sheet',
  'business-card',
] as const;
export type QrPrintLayout = (typeof QR_PRINT_LAYOUTS)[number];
const PRINT_LAYOUT_SET = new Set<string>(QR_PRINT_LAYOUTS);

export const QR_DPI_PRESETS = [72, 150, 300, 600] as const;
export const QR_EXPORT_FORMATS = ['png', 'svg', 'pdf', 'eps', 'json'] as const;

export const PAPER_DIMENSIONS_MM: Record<QrPaperSize, { width: number; height: number; label: string }> = {
  square: { width: 215.9, height: 215.9, label: 'Square Print Sheet (8.5 × 8.5 in)' },
  a4: { width: 210, height: 297, label: 'ISO A4 (210 × 297 mm)' },
  letter: { width: 215.9, height: 279.4, label: 'US Letter (8.5 × 11 in)' },
  a5: { width: 148, height: 210, label: 'ISO A5 (148 × 210 mm)' },
  a6: { width: 105, height: 148, label: 'ISO A6 Postcard (105 × 148 mm)' },
  'business-card': { width: 88.9, height: 50.8, label: 'US Business Card (3.5 × 2 in)' },
};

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
  logoCrop: QrCenterImageCrop;
  logoPaddingPct: number;
  logoBgColor: string;
  cornerRadiusPct: number;
  borderColor: string | null;
  borderWidthPct: number;
  showShortUrl: boolean;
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
  logo_crop: QrCenterImageCrop;
  logo_padding_pct: number;
  logo_bg_color: string;
  corner_radius_pct: number;
  border_color: string | null;
  border_width_pct: number;
  show_short_url: boolean;
  frame: {
    style: QrFrameStyleKind;
    label: string;
    color: string;
    text_color: string;
    bg_color: string;
  } | null;
}

export interface QrPrintOptions {
  dpi: number;
  printWidthMm: number;
  paperSize: QrPaperSize;
  printLayout: QrPrintLayout;
  cropMarks: boolean;
  cutLines: boolean;
  bleedMm: number;
  showShortUrl?: boolean;
}

export interface QrPrintSpec {
  dpi: number;
  size_px: number;
  physical_width_mm: number;
  physical_height_mm: number;
  physical_width_in: number;
  module_count: number;
  module_size_mm: number;
  pixels_per_module: number;
  min_recommended_width_mm: number;
  recommended_scan_distance_cm: number;
  max_scan_distance_m: number;
  paper_size: QrPaperSize;
  paper_dimensions_mm: { width: number; height: number };
  print_layout: QrPrintLayout;
  crop_marks: boolean;
  cut_lines: boolean;
  bleed_mm: number;
  is_print_ready: boolean;
  warnings: string[];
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
  eps_url: string;
  api_url: string;
}

export interface QrStudioPreset {
  id: string;
  name: string;
  description: string;
  requires_plan: 'free' | 'pro';
  style: Partial<PublicQrStyle>;
}

export const DEFAULT_PRINT_OPTIONS: QrPrintOptions = {
  dpi: 300,
  printWidthMm: 80,
  paperSize: 'square',
  printLayout: 'single',
  cropMarks: false,
  cutLines: false,
  bleedMm: 0,
};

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
  logoCrop: 'square',
  logoPaddingPct: 10,
  logoBgColor: '#FFFFFF',
  cornerRadiusPct: 0,
  borderColor: null,
  borderWidthPct: 0,
  showShortUrl: false,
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
    description: 'Signature deep emerald modules with clean dark finder eyes and SCAN ME frame.',
    requires_plan: 'pro',
    style: { fg: '#006B47', bg: '#F8FAF8', eye_frame_color: '#11140F', eye_ball_color: '#006B47', margin_modules: 4, frame: { style: 'bottom-label', label: 'SCAN ME', color: '#006B47', text_color: '#FFFFFF', bg_color: '#FFFFFF' } },
  },
  {
    id: 'midnight-gold',
    name: 'Midnight & Amber',
    description: 'Deep slate ink accented by warm amber finder centers and badge frame.',
    requires_plan: 'pro',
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
    description: 'Vibrant crimson-to-violet radial gradient with floating pill CTA frame.',
    requires_plan: 'pro',
    style: { fg: '#9D174D', bg: '#FFFFFF', gradient: ['#9D174D', '#4338CA'], gradient_type: 'radial', gradient_angle: 135, eye_frame_color: '#4C1D95', eye_ball_color: '#9D174D', margin_modules: 4, frame: { style: 'floating-pill', label: 'TAP OR SCAN', color: '#9D174D', text_color: '#FFFFFF', bg_color: '#FFFFFF' } },
  },
  {
    id: 'executive-navy',
    name: 'Executive Navy',
    description: 'Clean corporate navy card with top label frame for decks and signage.',
    requires_plan: 'pro',
    style: { fg: '#1E3A5F', bg: '#FFFFFF', eye_frame_color: '#0F172A', eye_ball_color: '#1E3A5F', margin_modules: 4, frame: { style: 'top-label', label: 'QUICK ACCESS', color: '#1E3A5F', text_color: '#FFFFFF', bg_color: '#FFFFFF' } },
  },
  {
    id: 'minimal-pill',
    name: 'Soft Rounded',
    description: 'Rounded body modules paired with smooth circular finder eyes.',
    requires_plan: 'pro',
    style: { fg: '#11140F', bg: '#FFFFFF', dot_shape: 'rounded-square', eye_frame: 'rounded', eye_ball: 'circle', margin_modules: 4, corner_radius_pct: 6, frame: { style: 'floating-pill', label: 'SCAN ME', color: '#11140F', text_color: '#FFFFFF', bg_color: '#FFFFFF' } },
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
    if (parsed.protocol === 'https:') {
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

  const rawLogoCrop = String(obj.logoCrop ?? obj.logo_crop ?? 'square').trim().toLowerCase();
  const logoCrop: QrCenterImageCrop = LOGO_CROP_SET.has(rawLogoCrop)
    ? (rawLogoCrop as QrCenterImageCrop)
    : 'square';

  const rawLogoPad = Number(obj.logoPaddingPct ?? obj.logo_padding_pct);
  const logoPaddingPct = Number.isFinite(rawLogoPad)
    ? Math.max(0, Math.min(25, Math.floor(rawLogoPad)))
    : 10;

  const logoBgRes = normalizeHexColor(obj.logoBgColor ?? obj.logo_bg_color ?? '#FFFFFF', { allowTransparent: true });
  const logoBgColor = logoBgRes.ok ? logoBgRes.value : '#FFFFFF';

  const rawCorner = Number(obj.cornerRadiusPct ?? obj.corner_radius_pct ?? obj.corner_radius);
  const cornerRadiusPct = Number.isFinite(rawCorner) ? Math.max(0, Math.min(25, Math.floor(rawCorner))) : 0;

  const rawBorderColor = obj.borderColor ?? obj.border_color;
  const borderColParsed =
    typeof rawBorderColor === 'string' && rawBorderColor.trim() ? normalizeHexColor(rawBorderColor) : null;
  const rawBorderW = Number(obj.borderWidthPct ?? obj.border_width_pct ?? obj.border_width);
  const borderWidthPct = Number.isFinite(rawBorderW) ? Math.max(0, Math.min(6, Number(rawBorderW.toFixed(1)))) : 0;

  const fgColor = fgRes.ok ? fgRes.value : DEFAULT_FG;
  const borderColor = borderColParsed && borderColParsed.ok ? borderColParsed.value : null;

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
    logoCrop,
    logoPaddingPct,
    logoBgColor,
    cornerRadiusPct,
    borderColor,
    borderWidthPct: borderColor && borderWidthPct === 0 ? 1.5 : borderWidthPct,
    showShortUrl: Boolean(obj.showShortUrl ?? obj.show_short_url),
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
    logo_crop: s.logoCrop,
    logo_padding_pct: s.logoPaddingPct,
    logo_bg_color: s.logoBgColor,
    corner_radius_pct: s.cornerRadiusPct,
    border_color: s.borderColor,
    border_width_pct: s.borderWidthPct,
    show_short_url: s.showShortUrl,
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
    const val = 'eye_frame_color' in obj ? obj.eye_frame_color : obj.eyeFrameColor;
    if (val === null || val === '') {
      next.eyeFrameColor = null;
    } else if (val !== undefined) {
      const res = normalizeHexColor(val);
      if (!res.ok) return { ok: false, code: 'invalid_request', title: 'Invalid eye frame color', detail: res.message, field: 'qr_style.eye_frame_color' };
      next.eyeFrameColor = res.value;
    }
  }

  if ('eye_ball_color' in obj || 'eyeBallColor' in obj) {
    const val = 'eye_ball_color' in obj ? obj.eye_ball_color : obj.eyeBallColor;
    if (val === null || val === '') {
      next.eyeBallColor = null;
    } else if (val !== undefined) {
      const res = normalizeHexColor(val);
      if (!res.ok) return { ok: false, code: 'invalid_request', title: 'Invalid eye ball color', detail: res.message, field: 'qr_style.eye_ball_color' };
      next.eyeBallColor = res.value;
    }
  }

  if ('gradient' in obj || 'gradientColors' in obj) {
    const val = 'gradient' in obj ? obj.gradient : obj.gradientColors;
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
    const val = 'logo_url' in obj ? obj.logo_url : obj.logoUrl;
    const sanitized = sanitizeQrLogoUrl(val);
    if (sanitized === 'INVALID') {
      return {
        ok: false,
        code: 'invalid_request',
        title: 'Invalid logo URL',
        detail: 'logo_url must be an https:// URL or PNG/JPEG/WebP/GIF data URI (max 250KB).',
        field: 'qr_style.logo_url',
      };
    }
    next.logoUrl = sanitized;
    if (sanitized && next.logoSizePct === 0) {
      next.logoSizePct = 18;
    } else if (sanitized === null && !('logo_size_pct' in obj || 'logoSizePct' in obj)) {
      next.logoSizePct = 0;
    }
  }

  if ('logo_crop' in obj || 'logoCrop' in obj) {
    const val = String(obj.logo_crop ?? obj.logoCrop ?? '').trim().toLowerCase();
    if (val && !LOGO_CROP_SET.has(val)) {
      return {
        ok: false,
        code: 'invalid_request',
        title: 'Invalid logo_crop',
        detail: `logo_crop must be one of: ${QR_LOGO_CROPS.join(', ')}.`,
        field: 'qr_style.logo_crop',
      };
    }
    if (val) next.logoCrop = val as QrCenterImageCrop;
  }

  if ('logo_padding_pct' in obj || 'logoPaddingPct' in obj) {
    const num = Number(obj.logo_padding_pct ?? obj.logoPaddingPct);
    if (!Number.isFinite(num) || num < 0 || num > 25) {
      return {
        ok: false,
        code: 'invalid_request',
        title: 'Invalid logo_padding_pct',
        detail: 'logo_padding_pct must be a number between 0 and 25.',
        field: 'qr_style.logo_padding_pct',
      };
    }
    next.logoPaddingPct = Math.floor(num);
  }

  if ('logo_bg_color' in obj || 'logoBgColor' in obj) {
    const res = normalizeHexColor(obj.logo_bg_color ?? obj.logoBgColor, { allowTransparent: true });
    if (!res.ok) {
      return {
        ok: false,
        code: 'invalid_request',
        title: 'Invalid logo_bg_color',
        detail: res.message,
        field: 'qr_style.logo_bg_color',
      };
    }
    next.logoBgColor = res.value;
  }

  if ('corner_radius_pct' in obj || 'cornerRadiusPct' in obj || 'corner_radius' in obj) {
    const num = Number(obj.corner_radius_pct ?? obj.cornerRadiusPct ?? obj.corner_radius);
    if (!Number.isFinite(num) || num < 0 || num > 25) {
      return {
        ok: false,
        code: 'invalid_request',
        title: 'Invalid corner_radius_pct',
        detail: 'corner_radius_pct must be a number between 0 and 25.',
        field: 'qr_style.corner_radius_pct',
      };
    }
    next.cornerRadiusPct = Math.floor(num);
  }

  if ('border_color' in obj || 'borderColor' in obj) {
    const val = 'border_color' in obj ? obj.border_color : obj.borderColor;
    if (val === null || val === '') {
      next.borderColor = null;
      next.borderWidthPct = 0;
    } else if (val !== undefined) {
      const res = normalizeHexColor(val);
      if (!res.ok) {
        return {
          ok: false,
          code: 'invalid_request',
          title: 'Invalid border_color',
          detail: res.message,
          field: 'qr_style.border_color',
        };
      }
      next.borderColor = res.value;
      if (next.borderWidthPct === 0) next.borderWidthPct = 1.5;
    }
  }

  if ('border_width_pct' in obj || 'borderWidthPct' in obj || 'border_width' in obj) {
    const num = Number(obj.border_width_pct ?? obj.borderWidthPct ?? obj.border_width);
    if (!Number.isFinite(num) || num < 0 || num > 6) {
      return {
        ok: false,
        code: 'invalid_request',
        title: 'Invalid border_width_pct',
        detail: 'border_width_pct must be a number between 0 and 6.',
        field: 'qr_style.border_width_pct',
      };
    }
    next.borderWidthPct = Number(num.toFixed(1));
  }

  if ('show_short_url' in obj || 'showShortUrl' in obj) {
    next.showShortUrl = Boolean(obj.show_short_url ?? obj.showShortUrl);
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

export function parsePrintOptions(
  raw: {
    dpi?: unknown;
    print_width_mm?: unknown;
    paper_size?: unknown;
    print_layout?: unknown;
    crop_marks?: unknown;
    cut_lines?: unknown;
    bleed_mm?: unknown;
  } | null | undefined
): { ok: true; print: QrPrintOptions } | { ok: false; detail: string; field: string } {
  const out: QrPrintOptions = { ...DEFAULT_PRINT_OPTIONS };
  if (!raw) return { ok: true, print: out };

  if (raw.dpi !== undefined && raw.dpi !== null && raw.dpi !== '') {
    const d = Number(raw.dpi);
    if (!Number.isFinite(d) || d < 72 || d > 1200) {
      return { ok: false, detail: 'dpi must be a number between 72 and 1200 (recommended: 300 or 600).', field: 'dpi' };
    }
    out.dpi = Math.round(d);
  }

  if (raw.print_width_mm !== undefined && raw.print_width_mm !== null && raw.print_width_mm !== '') {
    const w = Number(raw.print_width_mm);
    if (!Number.isFinite(w) || w < 10 || w > 1000) {
      return { ok: false, detail: 'print_width_mm must be between 10 and 1000 mm.', field: 'print_width_mm' };
    }
    out.printWidthMm = Number(w.toFixed(1));
  }

  if (raw.paper_size !== undefined && raw.paper_size !== null && raw.paper_size !== '') {
    const ps = String(raw.paper_size).trim().toLowerCase();
    if (!PAPER_SIZE_SET.has(ps)) {
      return { ok: false, detail: `paper_size must be one of: ${QR_PAPER_SIZES.join(', ')}.`, field: 'paper_size' };
    }
    out.paperSize = ps as QrPaperSize;
  }

  if (raw.print_layout !== undefined && raw.print_layout !== null && raw.print_layout !== '') {
    const pl = String(raw.print_layout).trim().toLowerCase();
    if (!PRINT_LAYOUT_SET.has(pl)) {
      return { ok: false, detail: `print_layout must be one of: ${QR_PRINT_LAYOUTS.join(', ')}.`, field: 'print_layout' };
    }
    out.printLayout = pl as QrPrintLayout;
  }

  const parseBool = (val: unknown, field: string): { ok: true; value: boolean } | { ok: false; detail: string; field: string } => {
    if (val === true || val === 1 || val === '1' || String(val).trim().toLowerCase() === 'true') {
      return { ok: true, value: true };
    }
    if (val === false || val === 0 || val === '0' || String(val).trim().toLowerCase() === 'false') {
      return { ok: true, value: false };
    }
    return { ok: false, detail: `${field} must be a boolean (true/false or 1/0).`, field };
  };

  if (raw.crop_marks !== undefined && raw.crop_marks !== null && raw.crop_marks !== '') {
    const b = parseBool(raw.crop_marks, 'crop_marks');
    if (!b.ok) return b;
    out.cropMarks = b.value;
  }

  if (raw.cut_lines !== undefined && raw.cut_lines !== null && raw.cut_lines !== '') {
    const b = parseBool(raw.cut_lines, 'cut_lines');
    if (!b.ok) return b;
    out.cutLines = b.value;
  }

  if (raw.bleed_mm !== undefined && raw.bleed_mm !== null && String(raw.bleed_mm).trim() !== '') {
    const b = Number(raw.bleed_mm);
    if (!Number.isFinite(b) || b < 0 || b > 10) {
      return { ok: false, detail: 'bleed_mm must be between 0 and 10 mm.', field: 'bleed_mm' };
    }
    out.bleedMm = Number(b.toFixed(1));
  }

  if (
    out.paperSize === 'business-card' &&
    ['grid-2x2', 'grid-3x3', 'sticker-sheet', 'table-tent'].includes(out.printLayout)
  ) {
    return {
      ok: false,
      detail: `print_layout "${out.printLayout}" is not compatible with paper_size "business-card". Use "single" or "business-card" layout, or pick a larger paper size (a4, letter, a5).`,
      field: 'print_layout',
    };
  }

  return { ok: true, print: out };
}

export function parsePrintOptionsFromQuery(searchParams: URLSearchParams) {
  const hasAny =
    searchParams.has('dpi') ||
    searchParams.has('print_width_mm') ||
    searchParams.has('paper_size') ||
    searchParams.has('print_layout') ||
    searchParams.has('crop_marks') ||
    searchParams.has('cut_lines') ||
    searchParams.has('bleed_mm');
  if (!hasAny) return { ok: true as const, print: { ...DEFAULT_PRINT_OPTIONS }, hasOverrides: false };
  const parsed = parsePrintOptions({
    dpi: searchParams.get('dpi'),
    print_width_mm: searchParams.get('print_width_mm'),
    paper_size: searchParams.get('paper_size'),
    print_layout: searchParams.get('print_layout'),
    crop_marks: searchParams.get('crop_marks'),
    cut_lines: searchParams.get('cut_lines'),
    bleed_mm: searchParams.get('bleed_mm'),
  });
  if (!parsed.ok) return parsed;
  return { ...parsed, hasOverrides: true };
}

export function validateQrFormatForTier(input: {
  format: string;
  tier: ActorTier;
  dpi?: number;
}): { ok: true } | { ok: false; status: 403; code: 'entitlement_required'; title: string; detail: string } {
  const fmt = input.format.toLowerCase();
  if (fmt === 'svg' || fmt === 'pdf' || fmt === 'eps') {
    if (!checkEntitlement({ tier: input.tier }, 'qr_export_svg_pdf', 1).allowed) {
      return {
        ok: false,
        status: 403,
        code: 'entitlement_required',
        title: `${fmt.toUpperCase()} export requires Plus or Ultra`,
        detail: `Your current plan (${input.tier}) does not include vector/print ${fmt.toUpperCase()} exports (entitlement: qr_export_svg_pdf). Upgrade to Plus or Ultra, or use format=png.`,
      };
    }
  }
  if ((fmt === 'png' || fmt === 'data_url') && (input.dpi ?? 300) >= 150) {
    if (!checkEntitlement({ tier: input.tier }, 'qr_export_png_300dpi', 1).allowed) {
      return {
        ok: false,
        status: 403,
        code: 'entitlement_required',
        title: 'High-DPI PNG export requires an account',
        detail: 'Sign in with a Free, Pro, Plus, or Ultra account to export 300+ DPI PNG QR images.',
      };
    }
  }
  return { ok: true };
}

export function getAllowedQrFormatsForTier(tier: ActorTier): string[] {
  const formats: string[] = ['json'];
  if (checkEntitlement({ tier }, 'qr_export_png_300dpi', 1).allowed) {
    formats.push('png', 'data_url');
  }
  if (checkEntitlement({ tier }, 'qr_export_svg_pdf', 1).allowed) {
    formats.push('svg', 'pdf', 'eps');
  }
  return formats;
}

export function validatePrintOptionsForTier(input: {
  print: QrPrintOptions;
  tier: ActorTier;
}): { ok: true } | { ok: false; status: 403; code: 'entitlement_required'; title: string; detail: string } {
  const { print, tier } = input;
  const usesPrintSheet =
    print.printLayout !== 'single' ||
    print.cropMarks ||
    print.cutLines ||
    print.bleedMm > 0;
  if (usesPrintSheet && !checkEntitlement({ tier }, 'qr_export_print_sheets', 1).allowed) {
    return {
      ok: false,
      status: 403,
      code: 'entitlement_required',
      title: 'Print sheets and crop marks require Pro or higher',
      detail: 'Upgrade to Pro, Plus, or Ultra to generate multi-up print sheets, table tents, sticker sheets, crop marks, or bleed margins.',
    };
  }
  return { ok: true };
}

/**
 * Computes physical print readiness metrics (module size in mm, min print size, scan distance range, DPI density).
 */
export function computeQrPrintSpec(input: {
  value: string;
  style: StoredQrStyle;
  sizePx: number;
  print: QrPrintOptions;
}): QrPrintSpec {
  const qr = QRCode.create(input.value, { errorCorrectionLevel: input.style.ecc });
  const moduleCount = qr.modules.size;
  const totalModules = moduleCount + input.style.marginModules * 2;
  const paper = PAPER_DIMENSIONS_MM[input.print.paperSize] || PAPER_DIMENSIONS_MM.square;
  const physicalWidthMm = input.print.printWidthMm;
  const physicalHeightMm = Number(
    (physicalWidthMm * (input.style.frame || input.style.showShortUrl ? 1.24 : 1)).toFixed(1)
  );
  const physicalWidthIn = Number((physicalWidthMm / 25.4).toFixed(2));
  const moduleSizeMm = Number((physicalWidthMm / totalModules).toFixed(2));
  const pixelsPerModule = Number((input.sizePx / totalModules).toFixed(1));

  // Industry rule of thumb: >= 0.45mm per module (safe minimum print width) & scan distance ~10x width
  const minRecommendedWidthMm = Math.ceil(totalModules * 0.5);
  const recommendedScanDistanceCm = Math.round(physicalWidthMm * 0.8);
  const maxScanDistanceM = Number((physicalWidthMm / 100).toFixed(2));

  const warnings: string[] = [];
  if (physicalWidthMm < minRecommendedWidthMm) {
    warnings.push(
      `Physical width (${physicalWidthMm}mm) is below the recommended minimum (${minRecommendedWidthMm}mm) for reliable camera focus.`
    );
  }
  if (moduleSizeMm < 0.4) {
    warnings.push(`Module size (${moduleSizeMm}mm) may bleed on inkjet or uncoated paper.`);
  }
  if (input.print.dpi < 300) {
    warnings.push(`DPI (${input.print.dpi}) is below 300 DPI print standard.`);
  }
  if (pixelsPerModule < 6) {
    warnings.push(`Pixel density (${pixelsPerModule}px/module) is low; increase size parameter for crisp raster edges.`);
  }

  return {
    dpi: input.print.dpi,
    size_px: input.sizePx,
    physical_width_mm: physicalWidthMm,
    physical_height_mm: physicalHeightMm,
    physical_width_in: physicalWidthIn,
    module_count: moduleCount,
    module_size_mm: moduleSizeMm,
    pixels_per_module: pixelsPerModule,
    min_recommended_width_mm: minRecommendedWidthMm,
    recommended_scan_distance_cm: recommendedScanDistanceCm,
    max_scan_distance_m: maxScanDistanceM,
    paper_size: input.print.paperSize,
    paper_dimensions_mm: { width: paper.width, height: paper.height },
    print_layout: input.print.printLayout,
    crop_marks: input.print.cropMarks,
    cut_lines: input.print.cutLines,
    bleed_mm: input.print.bleedMm,
    is_print_ready: warnings.length === 0,
    warnings,
  };
}

export function evaluateStoredQrScannability(style: StoredQrStyle): QrScannabilityReport {
  const effectiveBg = style.bgColor === 'transparent' ? '#FFFFFF' : style.bgColor;
  const candidates: QrScannabilityReport[] = [
    evaluateQrScannability({
      fgHex: style.fgColor,
      bgHex: effectiveBg,
      quietZoneModules: style.marginModules,
      logoCoveragePct: style.logoSizePct,
      errorCorrection: style.ecc,
    }),
  ];

  if (style.gradientColors) {
    for (const stop of style.gradientColors) {
      candidates.push(
        evaluateQrScannability({
          fgHex: stop,
          bgHex: effectiveBg,
          quietZoneModules: style.marginModules,
          logoCoveragePct: style.logoSizePct,
          errorCorrection: style.ecc,
        })
      );
    }
  }

  // Finder eyes MUST have strong contrast or cameras cannot detect QR orientation
  if (style.eyeFrameColor) {
    candidates.push(
      evaluateQrScannability({
        fgHex: style.eyeFrameColor,
        bgHex: effectiveBg,
        quietZoneModules: style.marginModules,
        logoCoveragePct: style.logoSizePct,
        errorCorrection: style.ecc,
      })
    );
  }
  if (style.eyeBallColor) {
    candidates.push(
      evaluateQrScannability({
        fgHex: style.eyeBallColor,
        bgHex: effectiveBg,
        quietZoneModules: style.marginModules,
        logoCoveragePct: style.logoSizePct,
        errorCorrection: style.ecc,
      })
    );
  }

  return candidates.reduce((worst, cur) => (cur.score < worst.score ? cur : worst), candidates[0]);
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
      eyeFrameColor: null,
      eyeBallColor: null,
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
    Boolean(style.borderColor);

  if (hasCustomColor && !checkEntitlement({ tier }, 'qr_custom_color', 1).allowed) {
    return {
      ok: false,
      status: 403,
      code: 'entitlement_required',
      title: 'Custom QR colors require an account',
      detail: 'Sign in with a Free, Pro, Plus, or Ultra account to customize QR colors, gradients, and borders.',
    };
  }

  const hasCustomShapeOrLogo =
    style.dotShape !== 'square' ||
    style.eyeFrame !== 'square' ||
    style.eyeBall !== 'square' ||
    style.logoSizePct > 0 ||
    Boolean(style.logoUrl) ||
    style.logoCrop !== 'square' ||
    Boolean(style.frame);

  if (hasCustomShapeOrLogo && !checkEntitlement({ tier }, 'qr_logo_shapes_frames', 1).allowed) {
    return {
      ok: false,
      status: 403,
      code: 'entitlement_required',
      title: 'Custom QR shapes, logos, and frames require Pro or higher',
      detail: 'Your current plan does not include custom QR shapes, eye styles, center logos, or CTA frames (entitlement: qr_logo_shapes_frames). Upgrade to Pro, Plus, or Ultra.',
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
  const logoCrop = searchParams.get('logo_crop');
  const logoPadding = searchParams.get('logo_padding_pct');
  const logoBg = searchParams.get('logo_bg_color');
  const cornerRadius = searchParams.get('corner_radius_pct') ?? searchParams.get('corner_radius');
  const borderColor = searchParams.get('border_color');
  const borderWidth = searchParams.get('border_width_pct') ?? searchParams.get('border_width');
  const showShortUrl = searchParams.get('show_short_url');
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
    const gt = grad.trim().toLowerCase();
    if (gt === 'none' || gt === 'null') {
      out.gradient = null;
    } else {
      const parts = grad.split(',').map((s) => s.trim()).filter(Boolean);
      out.gradient = parts.length === 2 ? parts : grad;
    }
  }
  if (gradType !== null && gradType.trim() !== '') out.gradient_type = gradType;
  if (gradAngle !== null && gradAngle.trim() !== '') out.gradient_angle = Number(gradAngle);
  if (dotShape !== null && dotShape.trim() !== '') out.dot_shape = dotShape;
  if (eyeFrame !== null && eyeFrame.trim() !== '') out.eye_frame = eyeFrame;
  if (eyeBall !== null && eyeBall.trim() !== '') out.eye_ball = eyeBall;
  if (ecc !== null && ecc.trim() !== '') out.ecc = ecc;
  if (margin !== null && margin.trim() !== '') out.margin_modules = Number(margin);
  if (logoCrop !== null && logoCrop.trim() !== '') out.logo_crop = logoCrop;
  if (logoPadding !== null && logoPadding.trim() !== '') out.logo_padding_pct = Number(logoPadding);
  if (logoBg !== null && logoBg.trim() !== '') out.logo_bg_color = logoBg;
  if (cornerRadius !== null && cornerRadius.trim() !== '') out.corner_radius_pct = Number(cornerRadius);
  if (borderColor !== null && borderColor.trim() !== '') out.border_color = borderColor;
  if (borderWidth !== null && borderWidth.trim() !== '') out.border_width_pct = Number(borderWidth);
  if (showShortUrl !== null && showShortUrl.trim() !== '') {
    out.show_short_url = showShortUrl === '1' || showShortUrl.toLowerCase() === 'true';
  }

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
  shortUrlLabel?: string;
  print?: Partial<QrPrintOptions>;
}): ServerQrRenderOptions {
  const { value, style, size = 1024, title, caption, shortUrlLabel, print } = input;
  const displayCaption =
    caption ||
    (style.showShortUrl && shortUrlLabel
      ? shortUrlLabel.replace(/^https?:\/\//i, '')
      : undefined);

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
    cornerRadiusPct: style.cornerRadiusPct,
    borderColor: style.borderColor || undefined,
    borderWidthPct: style.borderWidthPct,
    dpi: print?.dpi ?? 300,
    printWidthMm: print?.printWidthMm,
    paperSize: print?.paperSize,
    printLayout: print?.printLayout,
    cropMarks: print?.cropMarks,
    cutLines: print?.cutLines,
    bleedMm: print?.bleedMm,
    shape: {
      bodyShape: style.dotShape,
      eyeFrameShape: style.eyeFrame,
      eyeBallShape: style.eyeBall,
    },
    frame: style.frame,
    title,
    description: displayCaption,
    shortUrlLabel: style.showShortUrl ? shortUrlLabel?.replace(/^https?:\/\//i, '') : undefined,
    centerImage: style.logoUrl
      ? {
          href: style.logoUrl,
          fraction: Math.max(0.12, Math.min(0.28, (style.logoSizePct || 18) / 100)),
          crop: style.logoCrop,
          paddingPct: style.logoPaddingPct,
          bgColor: style.logoBgColor,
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
    eps_url: `${base}/api/v1/qr/${codeEnc}.eps?${qs}`,
    api_url: `${base}/api/v1/links/${encodeURIComponent(input.linkId)}/qr`,
  };
}
