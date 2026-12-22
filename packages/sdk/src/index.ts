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

export interface UpdateLinkInput {
  destination?: string;
  title?: string;
  status?: 'active' | 'paused';
  ifMatch?: string;
}

export interface WebhookEventEnvelope {
  id: string;
  type: string;
  api_version?: string;
  created_at?: string;
  workspace_id?: string;
  data: Record<string, unknown>;
}

/**
 * Official @dynamicqr/sdk client (Workstream AF).
 * Supports `DQR-Signature: t=<unix>,v1=<hex>` multi-signature rotation overlap.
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

  readonly me = {
    get: () => this.request<{ data: Record<string, unknown> }>('/api/v1/me'),
  };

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
    update: (id: string, input: UpdateLinkInput) =>
      this.request<{ data: unknown }>(`/api/v1/links/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: input.ifMatch ? { 'If-Match': input.ifMatch } : undefined,
        body: JSON.stringify({
          destination: input.destination,
          title: input.title,
          status: input.status,
        }),
      }),
    delete: (id: string) =>
      this.request<{ deleted: boolean; id: string }>(`/api/v1/links/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    qrMetadata: (id: string) =>
      this.request<{ data: Record<string, unknown> }>(`/api/v1/links/${encodeURIComponent(id)}/qr?format=json`),
    aliases: (id: string) =>
      this.request<{ data: unknown[] }>(`/api/v1/links/${encodeURIComponent(id)}/aliases`),
    rules: (id: string) =>
      this.request<{ data: unknown[] }>(`/api/v1/links/${encodeURIComponent(id)}/rules`),
  };

  readonly analytics = {
    timeseries: (days = 30) =>
      this.request<{ data: Array<{ date: string; scans: number; unique_visitors: number }> }>(
        `/api/v1/analytics/timeseries?days=${encodeURIComponent(String(days))}`
      ),
  };

  readonly webhooks = {
    list: () => this.request<{ data: unknown[] }>('/api/v1/webhooks'),
    create: (url: string, events?: string[]) =>
      this.request<{ data: Record<string, unknown> }>('/api/v1/webhooks', {
        method: 'POST',
        body: JSON.stringify({ url, events }),
      }),
    delete: (id: string) =>
      this.request<{ deleted: boolean; id: string }>(`/api/v1/webhooks?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  };

  readonly usage = {
    get: () => this.request<Record<string, unknown>>('/api/v1/usage'),
  };

  static readonly webhooks = {
    /**
     * Verifies a `DQR-Signature` header (`t=<unix>,v1=<hex>[,v1=<prevHex>]`) against raw request bytes.
     */
    verify(
      rawBody: string | Buffer,
      signatureHeader: string,
      secret: string,
      toleranceSeconds = 300
    ): boolean {
      const pairs = signatureHeader
        .split(',')
        .map((kv) => kv.trim().split('='))
        .filter((p): p is [string, string] => p.length === 2);

      const tsEntry = pairs.find(([k]) => k === 't');
      const v1Sigs = pairs.filter(([k]) => k === 'v1').map(([, v]) => v);
      const ts = Number(tsEntry?.[1]);
      if (!Number.isFinite(ts) || v1Sigs.length === 0) return false;
      if (Math.abs(Math.floor(Date.now() / 1000) - ts) > toleranceSeconds) return false;

      const payload = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8');
      const expected = crypto
        .createHmac('sha256', secret)
        .update(`${ts}.${payload}`)
        .digest('hex');
      const b = Buffer.from(expected, 'utf8');

      return v1Sigs.some((sig) => {
        const a = Buffer.from(sig, 'utf8');
        return a.length === b.length && crypto.timingSafeEqual(a, b);
      });
    },

    verifyAndParse(
      rawBody: string | Buffer,
      signatureHeader: string,
      secret: string,
      toleranceSeconds = 300
    ): WebhookEventEnvelope {
      if (!DynamicQR.webhooks.verify(rawBody, signatureHeader, secret, toleranceSeconds)) {
        throw new Error('Invalid DQR-Signature webhook signature.');
      }
      const text = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8');
      return JSON.parse(text) as WebhookEventEnvelope;
    },
  };
}

export default DynamicQR;
