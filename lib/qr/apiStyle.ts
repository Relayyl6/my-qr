// lib/qr/apiStyle.ts — Unified QR style validation, scannability, HMAC image URL signing & render mapping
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

const DEFAULT_FG = '#11140F';
const DEFAULT_BG = '#FFFFFF';
const DEV_FALLBACK_QR_SECRET = 'dynamic-qr-dev-only-qr-image-secret-not-prod-32c';

export interface StoredQrStyle {
  fgColor: string;
  bgColor: string;
  eyeFrameColor: string | null;
  eyeBallColor: string | null;
  gradientColors: [string, string] | null;
  dotShape: QrBodyShape;
  eyeFrame: QrEyeFrameShape;
  eyeBall: QrEyeBallShape;
  ecc: 'L' | 'M' | 'Q' | 'H';
  marginModules: number;
  logoSizePct: number;
  logoUrl: string | null;
}

export interface PublicQrStyle {
  fg: string;
  bg: string;
  eye_frame_color: string | null;
  eye_ball_color: string | null;
  gradient: [string, string] | null;
  dot_shape: QrBodyShape;
  eye_frame: QrEyeFrameShape;
  eye_ball: QrEyeBallShape;
  ecc: 'L' | 'M' | 'Q' | 'H';
  margin_modules: number;
  logo_size_pct: number;
  logo_url: string | null;
}

export interface QrImageUrls {
  image_url: string;
  svg_url: string;
  png_url: string;
  pdf_url: string;
  api_url: string;
}

export const DEFAULT_STORED_QR_STYLE: StoredQrStyle = {
  fgColor: DEFAULT_FG,
  bgColor: DEFAULT_BG,
  eyeFrameColor: null,
  eyeBallColor: null,
  gradientColors: null,
  dotShape: 'square',
  eyeFrame: 'square',
  eyeBall: 'square',
  ecc: 'M',
  marginModules: 4,
  logoSizePct: 0,
  logoUrl: null,
};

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

  return {
    fgColor: fgRes.ok ? fgRes.value : DEFAULT_FG,
    bgColor: bgRes.ok ? bgRes.value : DEFAULT_BG,
    eyeFrameColor: efParsed && efParsed.ok ? efParsed.value : null,
    eyeBallColor: ebParsed && ebParsed.ok ? ebParsed.value : null,
    gradientColors,
    dotShape: normalizeBodyShape(obj.dotShape ?? obj.dot_shape ?? obj.bodyShape) || 'square',
    eyeFrame: normalizeEyeFrame(obj.eyeFrame ?? obj.eye_frame ?? obj.eyeFrameShape) || 'square',
    eyeBall: normalizeEyeBall(obj.eyeBall ?? obj.eye_ball ?? obj.eyeBallShape) || 'square',
    ecc: logoSizePct > 0 || logoUrl ? 'H' : ecc,
    marginModules,
    logoSizePct,
    logoUrl,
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
    dot_shape: s.dotShape,
    eye_frame: s.eyeFrame,
    eye_ball: s.eyeBall,
    ecc: s.ecc,
    margin_modules: s.marginModules,
    logo_size_pct: s.logoSizePct,
    logo_url: s.logoUrl,
  };
}

export type ParseQrStyleResult =
  | { ok: true; style: StoredQrStyle }
  | { ok: false; code: 'invalid_request'; title: string; detail: string; field: string };

export function parseQrStyleInput(raw: unknown, base?: unknown): ParseQrStyleResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ok: false,
      code: 'invalid_request',
      title: 'Invalid qr_style',
      detail: 'qr_style must be a JSON object.',
      field: 'qr_style',
    };
  }

  const obj = raw as Record<string, unknown>;
  const next: StoredQrStyle = base ? readStoredQrStyle(base) : { ...DEFAULT_STORED_QR_STYLE };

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

  if ('dot_shape' in obj || 'bodyShape' in obj || 'dotShape' in obj) {
    const val = obj.dot_shape ?? obj.bodyShape ?? obj.dotShape;
    if (val !== undefined && val !== null) {
      const parsed = normalizeBodyShape(val);
      if (!parsed) {
        return {
          ok: false,
          code: 'invalid_request',
          title: 'Invalid QR dot shape',
          detail: `Unsupported dot_shape "${String(val).slice(0, 40)}". Try square, rounded, dots, diamond, classy, mosaic, or fluid-wave.`,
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
          detail: `Unsupported eye_frame "${String(val).slice(0, 40)}". Try square, rounded, circle, leaf, single-rounded, or dotted.`,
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
          detail: `Unsupported eye_ball "${String(val).slice(0, 40)}". Try square, rounded, circle, leaf, diamond, or dots-grid.`,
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

  // For gradients, check worst-case contrast across both stops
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

  const worst = r0.score <= r1.score ? r0 : r1;
  return worst;
}

export function validateQrStyleForTier(input: {
  style: StoredQrStyle;
  tier: ActorTier;
}):
  | { ok: true; style: StoredQrStyle; scanCheck: QrScannabilityReport }
  | {
      ok: false;
      status: 403 | 422;
      code: 'entitlement_required' | 'qr_not_scannable';
      title: string;
      detail: string;
    } {
  const { style, tier } = input;
  const hasCustomColor =
    style.fgColor.toUpperCase() !== DEFAULT_FG ||
    style.bgColor.toUpperCase() !== DEFAULT_BG ||
    Boolean(style.eyeFrameColor) ||
    Boolean(style.eyeBallColor) ||
    Boolean(style.gradientColors);

  if (hasCustomColor && !checkEntitlement({ tier }, 'qr_custom_color', 1).allowed) {
    return {
      ok: false,
      status: 403,
      code: 'entitlement_required',
      title: 'Custom QR colors require an account',
      detail: 'Sign in with a Free, Pro, Plus, or Ultra account to customize QR colors and gradients.',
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

  const scanCheck = evaluateStoredQrScannability(style);
  if (scanCheck.score < 65) {
    return {
      ok: false,
      status: 422,
      code: 'qr_not_scannable',
      title: 'QR style failed scannability check',
      detail:
        scanCheck.issues.join(' ') ||
        'Insufficient contrast, quiet zone, or excessive logo coverage.',
    };
  }

  return { ok: true, style, scanCheck };
}

export function parseQrStyleQueryOverrides(searchParams: URLSearchParams): Record<string, unknown> | null {
  const out: Record<string, unknown> = {};
  const fg = searchParams.get('fg');
  const bg = searchParams.get('bg');
  const ef = searchParams.get('eye_frame_color');
  const eb = searchParams.get('eye_ball_color');
  const grad = searchParams.get('gradient');
  const dotShape = searchParams.get('dot_shape');
  const eyeFrame = searchParams.get('eye_frame');
  const eyeBall = searchParams.get('eye_ball');
  const ecc = searchParams.get('ecc');
  const margin = searchParams.get('margin');

  if (fg !== null) out.fg = fg;
  if (bg !== null) out.bg = bg;
  if (ef !== null) out.eye_frame_color = ef;
  if (eb !== null) out.eye_ball_color = eb;
  if (grad !== null) {
    const parts = grad.split(',').map((s) => s.trim()).filter(Boolean);
    out.gradient = parts.length === 2 ? parts : grad;
  }
  if (dotShape !== null) out.dot_shape = dotShape;
  if (eyeFrame !== null) out.eye_frame = eyeFrame;
  if (eyeBall !== null) out.eye_ball = eyeBall;
  if (ecc !== null) out.ecc = ecc;
  if (margin !== null) out.margin_modules = Number(margin);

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
}): ServerQrRenderOptions {
  const { value, style, size = 1024, title } = input;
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
    shape: {
      bodyShape: style.dotShape,
      eyeFrameShape: style.eyeFrame,
      eyeBallShape: style.eyeBall,
    },
    title,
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
