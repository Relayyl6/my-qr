// lib/api/v1/pagination.ts — Keyset cursor encoding/decoding for v1 list endpoints

export interface DecodedLinkCursor {
  createdAt: Date;
  id: string;
}

export function encodeLinkCursor(input: { createdAt: Date; id: string }): string {
  const payload = JSON.stringify({ t: input.createdAt.toISOString(), id: input.id });
  return Buffer.from(payload, 'utf8').toString('base64url');
}

export function decodeLinkCursor(raw: string | null | undefined): DecodedLinkCursor | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 256) return null;
  try {
    const parsed = JSON.parse(Buffer.from(trimmed, 'base64url').toString('utf8')) as {
      t?: unknown;
      id?: unknown;
    };
    if (typeof parsed?.t !== 'string' || typeof parsed?.id !== 'string' || !parsed.id.trim()) {
      return null;
    }
    const createdAt = new Date(parsed.t);
    if (Number.isNaN(createdAt.getTime())) return null;
    return { createdAt, id: parsed.id.trim() };
  } catch {
    return null;
  }
}

export function parseListLimit(raw: string | null | undefined, fallback = 50, max = 100): number {
  if (!raw) return fallback;
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(1, Math.min(max, Math.floor(num)));
}
