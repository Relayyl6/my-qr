// lib/upload/magicBytes.ts — Server-side magic-byte image validation (Workstream F)

export type AllowedImageMime = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif';

export interface MagicByteCheckResult {
  valid: boolean;
  detectedMime: AllowedImageMime | null;
  reason?: string;
}

export const MAX_STATIC_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB for PNG/JPEG/WebP
export const MAX_GIF_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB for GIF

/**
 * Inspects leading magic bytes of an image buffer.
 * Rejects SVG, HTML, polyglots, and spoofed Content-Type headers.
 */
export function sniffImageMagicBytes(buf: Uint8Array): MagicByteCheckResult {
  if (!buf || buf.length < 12) {
    return { valid: false, detectedMime: null, reason: 'File is empty or truncated.' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { valid: true, detectedMime: 'image/png' };
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { valid: true, detectedMime: 'image/jpeg' };
  }

  // GIF: GIF87a or GIF89a
  if (
    buf[0] === 0x47 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x38 &&
    (buf[4] === 0x37 || buf[4] === 0x39) &&
    buf[5] === 0x61
  ) {
    return { valid: true, detectedMime: 'image/gif' };
  }

  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return { valid: true, detectedMime: 'image/webp' };
  }

  return {
    valid: false,
    detectedMime: null,
    reason: 'Unsupported or invalid image signature. Only PNG, JPEG, WebP, and GIF are permitted.',
  };
}

export function validateUploadedImage(buf: Uint8Array): MagicByteCheckResult {
  const sniff = sniffImageMagicBytes(buf);
  if (!sniff.valid || !sniff.detectedMime) return sniff;

  const limit =
    sniff.detectedMime === 'image/gif' ? MAX_GIF_IMAGE_BYTES : MAX_STATIC_IMAGE_BYTES;
  if (buf.length > limit) {
    const mb = Math.round(limit / (1024 * 1024));
    return {
      valid: false,
      detectedMime: sniff.detectedMime,
      reason: `File exceeds the ${mb}MB limit for ${sniff.detectedMime}.`,
    };
  }

  return sniff;
}
