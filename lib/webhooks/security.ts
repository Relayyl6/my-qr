// lib/webhooks/security.ts — AES-256-GCM secret encryption, DQR-Signature signing,
// and SSRF-safe DNS-verified HTTP delivery (no redirect-following, full private range block).
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';

const ENC_PREFIX = 'enc:v1:';

export const SUPPORTED_WEBHOOK_EVENTS = [
  'link.created',
  'link.updated',
  'link.deleted',
  'link.scan_batch',
  'page.published',
  'lead.captured',
  'domain.verified',
] as const;

function getEncryptionKey(): Buffer {
  const raw = (
    process.env.WEBHOOK_ENCRYPTION_KEY ||
    process.env.AUTH_SECRET ||
    process.env.SESSION_SECRET ||
    ''
  ).trim();

  if (raw.length < 16) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('WEBHOOK_ENCRYPTION_KEY or AUTH_SECRET (min 16 chars) is required for webhook signing.');
    }
    return crypto.createHash('sha256').update('dynamic-qr-dev-webhook-key-only').digest();
  }

  return crypto.createHash('sha256').update(raw).digest();
}

export function encryptWebhookSecret(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${ENC_PREFIX}${iv.toString('base64url')}.${authTag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptWebhookSecret(stored: string | null | undefined): string | null {
  if (!stored || typeof stored !== 'string') return null;
  if (!stored.startsWith(ENC_PREFIX)) {
    // Legacy one-way SHA-256 hashes cannot be decrypted back into the plaintext signing secret
    return null;
  }
  const rest = stored.slice(ENC_PREFIX.length);
  const parts = rest.split('.');
  if (parts.length !== 3) return null;
  const [ivB64, tagB64, dataB64] = parts;
  try {
    const key = getEncryptionKey();
    const iv = Buffer.from(ivB64, 'base64url');
    const authTag = Buffer.from(tagB64, 'base64url');
    const data = Buffer.from(dataB64, 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

export function signWebhookPayload(
  secret: string,
  timestampSec: number,
  payloadJson: string
): string {
  const sig = crypto
    .createHmac('sha256', secret)
    .update(`${timestampSec}.${payloadJson}`)
    .digest('hex');
  return `t=${timestampSec},v1=${sig}`;
}

export function verifyWebhookSignature(
  secret: string,
  header: string,
  payloadJson: string,
  toleranceSec = 300
): boolean {
  if (!secret || !header) return false;
  let timestampStr = '';
  const v1Sigs: string[] = [];
  for (const part of header.split(',')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const k = part.slice(0, eqIdx).trim();
    const v = part.slice(eqIdx + 1).trim();
    if (k === 't') timestampStr = v;
    else if (k === 'v1' && v) v1Sigs.push(v);
  }
  const t = Number(timestampStr);
  if (!Number.isFinite(t) || v1Sigs.length === 0) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - t) > toleranceSec) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${t}.${payloadJson}`)
    .digest('hex');
  const b = Buffer.from(expected);
  return v1Sigs.some((sig) => {
    const a = Buffer.from(sig);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
}

function isBlockedIpv4(ip: string): boolean {
  const octets = ip.split('.').map(Number);
  if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b, c] = octets;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true; // 192.0.0.0/24, TEST-NET-1
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 benchmarking
  if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
  if (a >= 224) return true; // multicast & reserved
  return false;
}

export function isBlockedIpAddress(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  const family = net.isIP(clean);
  if (family === 4) return isBlockedIpv4(clean);
  if (family === 6) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true; // fc00::/7 ULA
    if (clean.startsWith('fe8') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) {
      return true; // fe80::/10 link-local
    }
    if (clean.startsWith('ff')) return true; // multicast
    if (clean.startsWith('64:ff9b:')) return true; // NAT64 well-known prefix
    if (clean.startsWith('100:')) return true; // discard-only 100::/64
    if (clean.startsWith('2002:')) return true; // 6to4
    if (clean.startsWith('2001:0:') || clean.startsWith('2001:0000:')) return true; // Teredo
    if (clean.startsWith('::ffff:')) {
      const mapped = clean.slice('::ffff:'.length);
      if (net.isIP(mapped) === 4) return isBlockedIpv4(mapped);
      return true;
    }
    return false;
  }
  return true;
}

/**
 * Validates that a webhook destination URL uses HTTPS and resolves strictly
 * to public, globally-routable IP addresses (blocks DNS rebinding to internal IPs).
 */
export async function assertSafeWebhookTarget(rawUrl: string): Promise<
  | { ok: true; url: URL }
  | { ok: false; error: string }
> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, error: 'Invalid webhook URL.' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Webhook URL must use HTTPS.' };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return { ok: false, error: 'Webhook host cannot target localhost or internal domains.' };
  }

  if (net.isIP(host)) {
    if (isBlockedIpAddress(host)) {
      return { ok: false, error: 'Webhook IP address is in a blocked private/reserved range.' };
    }
    return { ok: true, url: parsed };
  }

  try {
    const records = await dns.lookup(host, { all: true, verbatim: true });
    if (!records || records.length === 0) {
      return { ok: false, error: 'Webhook hostname could not be resolved.' };
    }
    for (const rec of records) {
      if (isBlockedIpAddress(rec.address)) {
        return { ok: false, error: 'Webhook hostname resolves to a blocked private/reserved IP.' };
      }
    }
    return { ok: true, url: parsed };
  } catch {
    return { ok: false, error: 'DNS lookup failed for webhook hostname.' };
  }
}

export async function sendSignedWebhookHttp(options: {
  url: string;
  secret: string;
  eventType: string;
  eventId: string;
  payload: Record<string, unknown>;
  timeoutMs?: number;
  previousSecret?: string | null;
}): Promise<{
  ok: boolean;
  httpStatus: number | null;
  responseTimeMs: number;
  errorMessage: string | null;
  responseBodySnippet: string | null;
  signatureHeader: string;
}> {
  const timestampSec = Math.floor(Date.now() / 1000);
  const bodyString = JSON.stringify({
    id: options.eventId,
    type: options.eventType,
    created_at: new Date().toISOString(),
    data: options.payload,
  });

  const primarySig = signWebhookPayload(options.secret, timestampSec, bodyString);
  const sigHeader = options.previousSecret
    ? `${primarySig},v1=${crypto.createHmac('sha256', options.previousSecret).update(`${timestampSec}.${bodyString}`).digest('hex')}`
    : primarySig;

  const safeCheck = await assertSafeWebhookTarget(options.url);
  if (!safeCheck.ok) {
    return {
      ok: false,
      httpStatus: null,
      responseTimeMs: 0,
      errorMessage: safeCheck.error,
      responseBodySnippet: null,
      signatureHeader: sigHeader,
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 8000);
  const startedAt = Date.now();

  try {
    const res = await fetch(safeCheck.url.toString(), {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'DynamicQR-Webhooks/1.0',
        'DQR-Event': options.eventType,
        'DQR-Delivery-Id': options.eventId,
        'DQR-Signature': sigHeader,
      },
      body: bodyString,
      signal: controller.signal,
    });

    const elapsed = Date.now() - startedAt;
    const isRedirect = res.status >= 300 && res.status < 400;
    let snippet: string | null = null;
    try {
      const reader = res.body?.getReader();
      if (reader) {
        const chunks: Uint8Array[] = [];
        let total = 0;
        while (total < 8192) {
          const { done, value } = await reader.read();
          if (done || !value) break;
          chunks.push(value);
          total += value.byteLength;
        }
        await reader.cancel().catch(() => {});
        snippet = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8').slice(0, 500);
      } else {
        snippet = (await res.text()).slice(0, 500);
      }
    } catch {
      snippet = null;
    }

    if (isRedirect) {
      return {
        ok: false,
        httpStatus: res.status,
        responseTimeMs: elapsed,
        errorMessage: `Webhook endpoint returned redirect (${res.status}). Redirects are not followed for security.`,
        responseBodySnippet: snippet,
        signatureHeader: sigHeader,
      };
    }

    return {
      ok: res.ok,
      httpStatus: res.status,
      responseTimeMs: elapsed,
      errorMessage: res.ok ? null : `HTTP ${res.status}`,
      responseBodySnippet: snippet,
      signatureHeader: sigHeader,
    };
  } catch (err) {
    const elapsed = Date.now() - startedAt;
    const message =
      err instanceof Error
        ? err.name === 'AbortError'
          ? 'Request timed out'
          : err.message.slice(0, 240)
        : 'Delivery error';
    return {
      ok: false,
      httpStatus: null,
      responseTimeMs: elapsed,
      errorMessage: message,
      responseBodySnippet: null,
      signatureHeader: sigHeader,
    };
  } finally {
    clearTimeout(timeout);
  }
}
