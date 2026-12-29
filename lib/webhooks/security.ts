// lib/webhooks/security.ts — AES-256-GCM secret encryption, DQR-Signature signing,
// and SSRF-safe DNS-verified HTTP delivery (no redirect-following, full private range block).
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import https from 'node:https';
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
  const tValues: string[] = [];
  const v1Sigs: string[] = [];
  for (const part of header.split(',')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const k = part.slice(0, eqIdx).trim();
    const v = part.slice(eqIdx + 1).trim();
    if (k === 't' && v) tValues.push(v);
    else if (k === 'v1' && v) v1Sigs.push(v);
  }
  if (tValues.length !== 1 || !/^\d+$/.test(tValues[0]) || v1Sigs.length === 0) return false;
  const t = Number(tValues[0]);
  if (!Number.isSafeInteger(t)) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - t) > toleranceSec) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${tValues[0]}.${payloadJson}`)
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

function expandIpv6ToBigInt(ip: string): bigint | null {
  let addr = ip.trim().toLowerCase();
  const zoneIdx = addr.indexOf('%');
  if (zoneIdx >= 0) addr = addr.slice(0, zoneIdx);

  // Convert trailing dotted-quad IPv4 (e.g. ::ffff:127.0.0.1 or 0:0:0:0:0:ffff:127.0.0.1)
  const lastColon = addr.lastIndexOf(':');
  if (lastColon >= 0 && addr.slice(lastColon + 1).includes('.')) {
    const v4 = addr.slice(lastColon + 1);
    if (net.isIP(v4) !== 4) return null;
    const [a, b, c, d] = v4.split('.').map(Number);
    const hi = ((a << 8) | b).toString(16);
    const lo = ((c << 8) | d).toString(16);
    addr = `${addr.slice(0, lastColon + 1)}${hi}:${lo}`;
  }

  const halves = addr.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':').filter(Boolean) : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':').filter(Boolean) : [];
  const missing = 8 - (left.length + right.length);
  if ((halves.length === 1 && missing !== 0) || (halves.length === 2 && missing < 0)) return null;
  const groups = [...left, ...Array(missing).fill('0'), ...right];
  if (groups.length !== 8) return null;

  let value = BigInt(0);
  for (const g of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
    value = (value << BigInt(16)) | BigInt(parseInt(g, 16));
  }
  return value;
}

const BLOCKED_IPV6_CIDRS: Array<[bigint, number]> = [
  [BigInt(0), 96], // ::/96 (covers ::, ::1, deprecated IPv4-compatible ::127.0.0.1)
  [BigInt('0x00000000000000000000ffff00000000'), 96], // ::ffff:0:0/96 (IPv4-mapped)
  [BigInt('0x0000000000000000ffff000000000000'), 96], // ::ffff:0:0:0/96 (IPv4-translated)
  [BigInt('0x0064ff9b000000000000000000000000'), 96], // 64:ff9b::/96 (NAT64)
  [BigInt('0x0064ff9b000100000000000000000000'), 48], // 64:ff9b:1::/48 (Local-use NAT64)
  [BigInt('0x01000000000000000000000000000000'), 64], // 100::/64 (discard-only)
  [BigInt('0x20010000000000000000000000000000'), 32], // 2001::/32 (Teredo)
  [BigInt('0x20010db8000000000000000000000000'), 32], // 2001:db8::/32 (documentation)
  [BigInt('0x20020000000000000000000000000000'), 16], // 2002::/16 (6to4)
  [BigInt('0xfc000000000000000000000000000000'), 7], // fc00::/7 (ULA)
  [BigInt('0xfe800000000000000000000000000000'), 10], // fe80::/10 (link-local)
  [BigInt('0xff000000000000000000000000000000'), 8], // ff00::/8 (multicast)
];

function ipv6InCidr(val: bigint, base: bigint, prefixLen: number): boolean {
  const shift = BigInt(128 - prefixLen);
  return (val >> shift) === (base >> shift);
}

export function isBlockedIpAddress(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  const family = net.isIP(clean);
  if (family === 4) return isBlockedIpv4(clean);
  if (family === 6) {
    const val = expandIpv6ToBigInt(clean);
    if (val === null) return true;
    // Check embedded IPv4-mapped ranges explicitly against IPv4 blocklist
    if (ipv6InCidr(val, BigInt('0x00000000000000000000ffff00000000'), 96)) {
      const v4 = `${(val >> BigInt(24)) & BigInt(255)}.${(val >> BigInt(16)) & BigInt(255)}.${(val >> BigInt(8)) & BigInt(255)}.${val & BigInt(255)}`;
      return isBlockedIpv4(v4);
    }
    return BLOCKED_IPV6_CIDRS.some(([base, len]) => ipv6InCidr(val, base, len));
  }
  return true;
}

/**
 * Validates that a webhook destination URL uses HTTPS and resolves strictly
 * to public, globally-routable IP addresses. Returns the pinned IP + family
 * so outbound sockets never re-resolve DNS (eliminates DNS-rebinding TOCTOU).
 */
export async function assertSafeWebhookTarget(rawUrl: string): Promise<
  | { ok: true; url: URL; pinnedIp: string; pinnedFamily: 4 | 6 }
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

  const ipFam = net.isIP(host);
  if (ipFam === 4 || ipFam === 6) {
    if (isBlockedIpAddress(host)) {
      return { ok: false, error: 'Webhook IP address is in a blocked private/reserved range.' };
    }
    return { ok: true, url: parsed, pinnedIp: host, pinnedFamily: ipFam };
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
    const chosen = records[0];
    return {
      ok: true,
      url: parsed,
      pinnedIp: chosen.address,
      pinnedFamily: chosen.family === 6 ? 6 : 4,
    };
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

  const timeoutMs = options.timeoutMs ?? 8000;
  const startedAt = Date.now();
  const sniHost = safeCheck.url.hostname.replace(/^\[|\]$/g, '');

  try {
    const response = await new Promise<{ status: number; snippet: string }>((resolve, reject) => {
      const req = https.request(
        {
          protocol: 'https:',
          hostname: sniHost,
          port: safeCheck.url.port ? Number(safeCheck.url.port) : 443,
          path: `${safeCheck.url.pathname}${safeCheck.url.search}`,
          method: 'POST',
          servername: net.isIP(sniHost) ? undefined : sniHost,
          timeout: timeoutMs,
          lookup: (_hostname, opts, cb) => {
            if (opts && opts.all) {
              cb(null, [{ address: safeCheck.pinnedIp, family: safeCheck.pinnedFamily }]);
              return;
            }
            cb(null, safeCheck.pinnedIp, safeCheck.pinnedFamily);
          },
          headers: {
            Host: safeCheck.url.host,
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(bodyString),
            'User-Agent': 'DynamicQR-Webhooks/1.0',
            'DQR-Event': options.eventType,
            'DQR-Delivery-Id': options.eventId,
            'DQR-Signature': sigHeader,
          },
        },
        (res) => {
          const chunks: Buffer[] = [];
          let total = 0;
          res.on('data', (chunk: Buffer) => {
            if (total < 8192) {
              chunks.push(chunk);
              total += chunk.length;
            } else {
              res.destroy();
            }
          });
          res.on('end', () => {
            resolve({
              status: res.statusCode ?? 0,
              snippet: Buffer.concat(chunks).toString('utf8').slice(0, 500),
            });
          });
          res.on('close', () => {
            if (total >= 8192) {
              resolve({
                status: res.statusCode ?? 0,
                snippet: Buffer.concat(chunks).toString('utf8').slice(0, 500),
              });
            }
          });
          res.on('error', reject);
        }
      );

      req.on('timeout', () => {
        req.destroy(new Error('Request timed out'));
      });
      req.on('error', reject);
      req.write(bodyString);
      req.end();
    });

    const elapsed = Date.now() - startedAt;
    const isRedirect = response.status >= 300 && response.status < 400;
    if (isRedirect) {
      return {
        ok: false,
        httpStatus: response.status,
        responseTimeMs: elapsed,
        errorMessage: `Webhook endpoint returned redirect (${response.status}). Redirects are not followed for security.`,
        responseBodySnippet: response.snippet,
        signatureHeader: sigHeader,
      };
    }

    const ok = response.status >= 200 && response.status < 300;
    return {
      ok,
      httpStatus: response.status,
      responseTimeMs: elapsed,
      errorMessage: ok ? null : `HTTP ${response.status}`,
      responseBodySnippet: response.snippet,
      signatureHeader: sigHeader,
    };
  } catch (err) {
    const elapsed = Date.now() - startedAt;
    const message =
      err instanceof Error
        ? err.message === 'Request timed out'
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
  }
}
