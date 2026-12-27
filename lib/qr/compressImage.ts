/**
 * Client-side canvas image compressor for QR center logos and full-array backdrop art.
 * Shrinks multi-megabyte phone/desktop photos down to ~15-60 KB so draft saves finish
 * in milliseconds instead of exceeding payload limits or stalling Postgres JSON writes.
 */
export async function compressImageDataUrl(
  dataUrl: string,
  maxDimension = 480,
  quality = 0.82
): Promise<string> {
  if (typeof window === 'undefined' || !dataUrl || !dataUrl.startsWith('data:image/')) {
    return dataUrl;
  }
  // Keep tiny SVG data URIs (built-in emblems) untouched
  if (dataUrl.startsWith('data:image/svg+xml')) {
    return dataUrl;
  }
  // Already tiny (< 90 KB)
  if (dataUrl.length < 90_000) {
    return dataUrl;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width || maxDimension;
        const h = img.naturalHeight || img.height || maxDimension;
        const scale = Math.min(1, maxDimension / Math.max(w, h));
        const outW = Math.max(1, Math.round(w * scale));
        const outH = Math.max(1, Math.round(h * scale));

        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.clearRect(0, 0, outW, outH);
        ctx.drawImage(img, 0, 0, outW, outH);

        // Prefer WebP (preserves transparency + smallest payload); fallback to JPEG/PNG
        let compressed = canvas.toDataURL('image/webp', quality);
        if (!compressed.startsWith('data:image/webp')) {
          compressed = canvas.toDataURL('image/png');
        }
        resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
