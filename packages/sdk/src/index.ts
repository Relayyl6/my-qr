import crypto from 'node:crypto';

export interface DynamicQROptions {
  apiKey: string;
  baseUrl?: string;
}

export interface CreateLinkInput {
  destination: string;
  title?: string;
  backHalf?: string;
  idempotencyKey?: string;
}

/**
 * Official @dynamicqr/sdk client (Workstream AF / Pass-2 Spec Lock).
 * Exposes static `DynamicQR.webhooks.verify(rawBody, signatureHeader, secret)`
 * using timing-safe HMAC-SHA256 verification.
 */
export class DynamicQR {
  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(options: DynamicQROptions) {
    this.apiKey = options.apiKey;
    this.baseUrl = (options.baseUrl || 'https://my-qr-sandy.vercel.app').replace(/\/+$/, '');
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
    });
    const data = await res.json();
    if (!res.ok) {
      const msg = data?.detail || data?.title || data?.error || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    return data as T;
  }

  readonly links = {
    list: () => this.request<{ data: unknown[]; next_cursor: string | null }>('/api/v1/links'),
    get: (id: string) => this.request<{ data: unknown }>(`/api/v1/links/${encodeURIComponent(id)}`),
    create: (input: CreateLinkInput) =>
      this.request<{ data: unknown }>('/api/v1/links', {
        method: 'POST',
        headers: input.idempotencyKey ? { 'Idempotency-Key': input.idempotencyKey } : undefined,
        body: JSON.stringify({
          destination: input.destination,
          title: input.title,
          back_half: input.backHalf,
        }),
      }),
    delete: (id: string) =>
      this.request<{ deleted: boolean; id: string }>(`/api/v1/links/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  };

  readonly usage = {
    get: () => this.request<Record<string, unknown>>('/api/v1/usage'),
  };

  static readonly webhooks = {
    /**
     * Verifies a `DynamicQR-Signature` header (`t=<unix>,v1=<hex>`) against raw request bytes.
     */
    verify(
      rawBody: string | Buffer,
      signatureHeader: string,
      secret: string,
      toleranceSeconds = 300
    ): boolean {
      const parts = Object.fromEntries(
        signatureHeader
          .split(',')
          .map((kv) => kv.trim().split('='))
          .filter((p): p is [string, string] => p.length === 2)
      );
      const ts = Number(parts.t);
      const sig = parts.v1;
      if (!Number.isFinite(ts) || !sig) return false;
      if (Math.abs(Math.floor(Date.now() / 1000) - ts) > toleranceSeconds) return false;

      const payload = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8');
      const expected = crypto
        .createHmac('sha256', secret)
        .update(`${ts}.${payload}`)
        .digest('hex');

      const a = Buffer.from(sig, 'utf8');
      const b = Buffer.from(expected, 'utf8');
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    },
  };
}

export default DynamicQR;
