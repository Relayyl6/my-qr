import crypto from 'node:crypto';

export interface DynamicQROptions {
  apiKey: string;
  baseUrl?: string;
  timeoutMs?: number;
  fetch?: typeof fetch;
}

export interface QrFrameInput {
  style: 'none' | 'bottom-label' | 'top-label' | 'card-badge' | 'floating-pill';
  label?: string;
  color?: string;
  text_color?: string;
  bg_color?: string;
}

export interface QrStyleInput {
  preset?: string;
  fg?: string;
  bg?: string;
  eye_frame_color?: string | null;
  eye_ball_color?: string | null;
  gradient?: [string, string] | { from: string; to: string } | null;
  gradient_type?: 'linear' | 'radial';
  gradient_angle?: number;
  dot_shape?: string;
  eye_frame?: string;
  eye_ball?: string;
  frame?: QrFrameInput | 'none' | 'bottom-label' | 'top-label' | 'card-badge' | 'floating-pill' | null;
  ecc?: 'L' | 'M' | 'Q' | 'H';
  margin_modules?: number;
  logo_size_pct?: number;
  logo_url?: string | null;
  logo_crop?: 'square' | 'rounded' | 'circle';
  logo_padding_pct?: number;
  logo_bg_color?: string;
  corner_radius_pct?: number;
  border_color?: string | null;
  border_width_pct?: number;
  show_short_url?: boolean;
}

export interface QrPrintInput {
  dpi?: number;
  printWidthMm?: number;
  paperSize?: 'square' | 'a4' | 'letter' | 'a5' | 'a6' | 'business-card';
  printLayout?: 'single' | 'grid-2x2' | 'grid-3x3' | 'table-tent' | 'sticker-sheet' | 'business-card';
  cropMarks?: boolean;
  cutLines?: boolean;
  bleedMm?: number;
}

export interface CreateLinkInput {
  destination: string;
  title?: string;
  backHalf?: string;
  preset?: string;
  autoFix?: boolean;
  qrStyle?: QrStyleInput;
  idempotencyKey?: string;
}

export interface UpdateLinkInput {
  destination?: string;
  title?: string;
  shortCode?: string;
  status?: 'active' | 'paused';
  tracking?: Record<string, unknown> | null;
  preset?: string;
  autoFix?: boolean;
  qrStyle?: QrStyleInput | null;
  notes?: string | null;
  tags?: string[];
  ifMatch?: string;
}

export interface UpdateWebhookInput {
  events?: string[];
  enabled?: boolean;
  description?: string | null;
  rotateSecret?: boolean;
}

export interface WebhookEventEnvelope<T = Record<string, unknown>> {
  id: string;
  type: string;
  api_version?: string;
  created_at?: string;
  workspace_id?: string;
  data: T;
}

export interface VerifyWebhookOptions {
  toleranceSeconds?: number;
  nowSeconds?: number;
}

export class DynamicQRError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;
  readonly type?: string;
  readonly detail?: string;
  readonly errors?: Array<{ field: string; message: string }>;

  constructor(input: {
    message: string;
    status: number;
    code?: string;
    requestId?: string;
    type?: string;
    detail?: string;
    errors?: Array<{ field: string; message: string }>;
  }) {
    super(input.message);
    this.name = 'DynamicQRError';
    this.status = input.status;
    this.code = input.code || 'api_error';
    this.requestId = input.requestId;
    this.type = input.type;
    this.detail = input.detail;
    this.errors = input.errors;
    Object.setPrototypeOf(this, DynamicQRError.prototype);
  }
}

const DEFAULT_BASE_URL = 'https://my-qr-sandy.vercel.app';
const DEFAULT_TIMEOUT_MS = 15_000;
const HEX_64_RE = /^[0-9a-f]{64}$/i;
const DIGITS_RE = /^\d+$/;

function bodyToBuffer(rawBody: string | Buffer | Uint8Array): Buffer {
  if (typeof rawBody === 'string') return Buffer.from(rawBody, 'utf8');
  if (Buffer.isBuffer(rawBody)) return rawBody;
  if (rawBody instanceof Uint8Array) return Buffer.from(rawBody.buffer, rawBody.byteOffset, rawBody.byteLength);
  throw new TypeError('Webhook rawBody must be a string, Buffer, or Uint8Array.');
}

/**
 * Official @dynamicqr/sdk client.
 * Zero runtime dependencies. Node.js >= 18.
 * Supports RFC 9457 errors, Idempotency-Key, If-Match ETags, and
 * `DQR-Signature: t=<unix>,v1=<hex>` dual-signature rotation verification.
 */
export class DynamicQR {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: DynamicQROptions) {
    if (!options || typeof options.apiKey !== 'string' || !options.apiKey.trim()) {
      throw new Error('DynamicQR requires a non-empty apiKey string.');
    }
    this.apiKey = options.apiKey.trim();

    const rawBase = (options.baseUrl ?? DEFAULT_BASE_URL).trim().replace(/\/+$/, '');
    let parsed: URL;
    try {
      parsed = new URL(rawBase);
    } catch {
      throw new Error(`Invalid DynamicQR baseUrl: "${rawBase}".`);
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error(`DynamicQR baseUrl must use http:// or https:// (got "${parsed.protocol}").`);
    }
    this.baseUrl = rawBase;

    const timeout = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    if (!Number.isFinite(timeout) || timeout <= 0) {
      throw new Error('DynamicQR timeoutMs must be a positive finite number.');
    }
    this.timeoutMs = timeout;

    const resolvedFetch = options.fetch ?? globalThis.fetch;
    if (typeof resolvedFetch !== 'function') {
      throw new Error('No fetch implementation available. Pass options.fetch or run on Node.js >= 18.');
    }
    this.fetchImpl = resolvedFetch;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    const onAbort = () => controller.abort();
    if (init.signal) {
      if (init.signal.aborted) {
        controller.abort();
      } else {
        init.signal.addEventListener('abort', onAbort, { once: true });
      }
    }

    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${this.apiKey}`);
    if (!headers.has('Accept')) headers.set('Accept', 'application/json');
    if (init.body !== undefined && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    let res: Response;
    try {
      res = await this.fetchImpl(`${this.baseUrl}${path}`, {
        ...init,
        headers,
        signal: controller.signal,
      });
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'AbortError') {
        throw new DynamicQRError({
          message: `Request to ${path} timed out after ${this.timeoutMs}ms.`,
          status: 408,
          code: 'timeout',
        });
      }
      throw new DynamicQRError({
        message: err instanceof Error ? err.message : `Network error calling ${path}.`,
        status: 0,
        code: 'network_error',
      });
    } finally {
      clearTimeout(timer);
      init.signal?.removeEventListener('abort', onAbort);
    }

    const requestIdHeader = res.headers.get('x-request-id') || undefined;
    if (res.status === 204) {
      return undefined as T;
    }

    const text = await res.text();
    let data: Record<string, unknown> | null = null;
    if (text.trim().length > 0) {
      try {
        data = JSON.parse(text) as Record<string, unknown>;
      } catch {
        data = null;
      }
    }

    if (!res.ok) {
      const detail = typeof data?.detail === 'string' ? data.detail : undefined;
      const title = typeof data?.title === 'string' ? data.title : undefined;
      const errorStr = typeof data?.error === 'string' ? data.error : undefined;
      const code = typeof data?.code === 'string' ? data.code : 'api_error';
      const type = typeof data?.type === 'string' ? data.type : undefined;
      const requestId =
        typeof data?.request_id === 'string' ? data.request_id : requestIdHeader;
      const errors = Array.isArray(data?.errors)
        ? (data.errors as Array<{ field: string; message: string }>)
        : undefined;
      const fallbackText =
        !data && text.trim() ? text.trim().slice(0, 180) : `HTTP ${res.status}`;

      throw new DynamicQRError({
        message: detail || title || errorStr || fallbackText,
        status: res.status,
        code,
        requestId,
        type,
        detail,
        errors,
      });
    }

    return (data ?? (text as unknown)) as T;
  }

  private async requestRaw(path: string, init: RequestInit = {}): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    const onAbort = () => controller.abort();
    if (init.signal) {
      if (init.signal.aborted) controller.abort();
      else init.signal.addEventListener('abort', onAbort, { once: true });
    }

    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${this.apiKey}`);
    if (init.body !== undefined && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    let res: Response;
    try {
      res = await this.fetchImpl(`${this.baseUrl}${path}`, {
        ...init,
        headers,
        signal: controller.signal,
      });
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'AbortError') {
        throw new DynamicQRError({
          message: `Request to ${path} timed out after ${this.timeoutMs}ms.`,
          status: 408,
          code: 'timeout',
        });
      }
      throw new DynamicQRError({
        message: err instanceof Error ? err.message : `Network error calling ${path}.`,
        status: 0,
        code: 'network_error',
      });
    } finally {
      clearTimeout(timer);
      init.signal?.removeEventListener('abort', onAbort);
    }

    if (!res.ok) {
      const text = await res.text();
      let data: Record<string, unknown> | null = null;
      try {
        data = JSON.parse(text) as Record<string, unknown>;
      } catch {
        data = null;
      }
      throw new DynamicQRError({
        message:
          (typeof data?.detail === 'string' && data.detail) ||
          (typeof data?.title === 'string' && data.title) ||
          `HTTP ${res.status}`,
        status: res.status,
        code: typeof data?.code === 'string' ? data.code : 'api_error',
        requestId: typeof data?.request_id === 'string' ? data.request_id : res.headers.get('x-request-id') || undefined,
        type: typeof data?.type === 'string' ? data.type : undefined,
        detail: typeof data?.detail === 'string' ? data.detail : undefined,
        errors: Array.isArray(data?.errors) ? (data.errors as Array<{ field: string; message: string }>) : undefined,
      });
    }

    return res;
  }

  readonly me = {
    get: () => this.request<{ data: Record<string, unknown>; request_id?: string }>('/api/v1/me'),
  };

  readonly links = {
    list: (params?: { cursor?: string; limit?: number }) => {
      const qs = new URLSearchParams();
      if (params?.cursor) qs.set('cursor', params.cursor);
      if (typeof params?.limit === 'number') qs.set('limit', String(params.limit));
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      return this.request<{ data: unknown[]; next_cursor: string | null }>(`/api/v1/links${suffix}`);
    },
    get: (id: string) =>
      this.request<{ data: unknown }>(`/api/v1/links/${encodeURIComponent(id)}`),
    create: (input: CreateLinkInput) => {
      const payload: Record<string, unknown> = {
        destination: input.destination,
        title: input.title,
        back_half: input.backHalf,
      };
      if (input.preset !== undefined) payload.preset = input.preset;
      if (input.autoFix !== undefined) payload.auto_fix = input.autoFix;
      if (input.qrStyle !== undefined) payload.qr_style = input.qrStyle;
      return this.request<Record<string, unknown>>('/api/v1/links', {
        method: 'POST',
        headers: input.idempotencyKey ? { 'Idempotency-Key': input.idempotencyKey } : undefined,
        body: JSON.stringify(payload),
      });
    },
    update: (id: string, input: UpdateLinkInput) => {
      const payload: Record<string, unknown> = {};
      if (input.destination !== undefined) payload.destination = input.destination;
      if (input.title !== undefined) payload.title = input.title;
      if (input.shortCode !== undefined) payload.short_code = input.shortCode;
      if (input.status !== undefined) payload.status = input.status;
      if (input.tracking !== undefined) payload.tracking = input.tracking;
      if (input.preset !== undefined) payload.preset = input.preset;
      if (input.autoFix !== undefined) payload.auto_fix = input.autoFix;
      if (input.qrStyle !== undefined) payload.qr_style = input.qrStyle;
      if (input.notes !== undefined) payload.notes = input.notes;
      if (input.tags !== undefined) payload.tags = input.tags;
      return this.request<{ data: unknown }>(`/api/v1/links/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: input.ifMatch ? { 'If-Match': input.ifMatch } : undefined,
        body: JSON.stringify(payload),
      });
    },
    updateQrStyle: (id: string, style: QrStyleInput, options?: { autoFix?: boolean }) =>
      this.request<{ data: Record<string, unknown> }>(
        `/api/v1/links/${encodeURIComponent(id)}/qr-style`,
        {
          method: 'PUT',
          body: JSON.stringify({
            ...style,
            ...(options?.autoFix !== undefined ? { auto_fix: options.autoFix } : {}),
          }),
        }
      ),
    archive: (id: string) =>
      this.request<{ data: unknown }>(`/api/v1/links/${encodeURIComponent(id)}/archive`, {
        method: 'POST',
      }),
    delete: (id: string) =>
      this.request<{ deleted: boolean; id: string }>(`/api/v1/links/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
    qrMetadata: (id: string) =>
      this.request<{ data: Record<string, unknown> }>(
        `/api/v1/links/${encodeURIComponent(id)}/qr?format=json`
      ),
    aliases: (id: string) =>
      this.request<{ data: unknown[] }>(`/api/v1/links/${encodeURIComponent(id)}/aliases`),
    rules: (id: string) =>
      this.request<{ data: unknown[] }>(`/api/v1/links/${encodeURIComponent(id)}/rules`),
  };

  readonly qr = {
    presets: () => this.request<{ data: Record<string, unknown> }>('/api/v1/qr/presets'),
    render: async (
      input: {
        value: string;
        format?: 'json' | 'data_url' | 'svg' | 'png' | 'pdf' | 'eps';
        size?: number;
        preset?: string;
        autoFix?: boolean;
        title?: string;
        caption?: string;
        shortUrlLabel?: string;
        qrStyle?: QrStyleInput;
      } & QrPrintInput
    ): Promise<Record<string, unknown> | string | ArrayBuffer> => {
      const format = input.format ?? 'json';
      const body = JSON.stringify({
        value: input.value,
        format,
        size: input.size,
        preset: input.preset,
        auto_fix: input.autoFix,
        title: input.title,
        caption: input.caption,
        short_url_label: input.shortUrlLabel,
        dpi: input.dpi,
        print_width_mm: input.printWidthMm,
        paper_size: input.paperSize,
        print_layout: input.printLayout,
        crop_marks: input.cropMarks,
        cut_lines: input.cutLines,
        bleed_mm: input.bleedMm,
        qr_style: input.qrStyle,
      });

      if (format === 'png' || format === 'pdf' || format === 'eps') {
        const accept =
          format === 'png' ? 'image/png' : format === 'pdf' ? 'application/pdf' : 'application/postscript';
        const res = await this.requestRaw('/api/v1/qr/render', {
          method: 'POST',
          headers: { Accept: accept },
          body,
        });
        return res.arrayBuffer();
      }

      if (format === 'svg') {
        const res = await this.requestRaw('/api/v1/qr/render', {
          method: 'POST',
          headers: { Accept: 'image/svg+xml' },
          body,
        });
        return res.text();
      }

      return this.request<Record<string, unknown>>('/api/v1/qr/render', {
        method: 'POST',
        body,
      });
    },
    batch: (input: {
      linkIds: string[];
      preset?: string;
      autoFix?: boolean;
      includeSvg?: boolean;
      size?: number;
      qrStyle?: QrStyleInput;
    }) =>
      this.request<{ data: { total_requested: number; total_found: number; items: unknown[] } }>(
        '/api/v1/qr/batch',
        {
          method: 'POST',
          body: JSON.stringify({
            link_ids: input.linkIds,
            preset: input.preset,
            auto_fix: input.autoFix,
            include_svg: input.includeSvg,
            size: input.size,
            qr_style: input.qrStyle,
          }),
        }
      ),
  };

  readonly analytics = {
    summary: (days = 30) =>
      this.request<Record<string, unknown>>(
        `/api/v1/analytics/summary?days=${encodeURIComponent(String(days))}`
      ),
    timeseries: (days = 30) =>
      this.request<{ data: Array<{ date: string; scans: number; unique_visitors?: number }> }>(
        `/api/v1/analytics/timeseries?days=${encodeURIComponent(String(days))}`
      ),
    breakdown: (dimension: 'device' | 'country' | 'referrer' | 'hour' | 'rule', days = 30) =>
      this.request<Record<string, unknown>>(
        `/api/v1/analytics/breakdown?dimension=${encodeURIComponent(dimension)}&days=${encodeURIComponent(String(days))}`
      ),
  };

  readonly pages = {
    list: () => this.request<{ data: unknown[] }>('/api/v1/pages'),
    create: (input: { title: string; slug?: string; kind?: string; lookId?: string; doc?: Record<string, unknown> }) =>
      this.request<{ data: unknown }>('/api/v1/pages', {
        method: 'POST',
        body: JSON.stringify({
          title: input.title,
          slug: input.slug,
          kind: input.kind,
          look_id: input.lookId,
          doc: input.doc,
        }),
      }),
    publication: (id: string) =>
      this.request<{ data: Record<string, unknown> }>(
        `/api/v1/pages/${encodeURIComponent(id)}/publication`
      ),
  };

  readonly templates = {
    list: (category?: string) =>
      this.request<{ data: unknown[] }>(
        category
          ? `/api/v1/templates?category=${encodeURIComponent(category)}`
          : '/api/v1/templates'
      ),
  };

  readonly looks = {
    list: (target?: 'storefront' | 'vcard') =>
      this.request<{ data: unknown[] }>(
        target ? `/api/v1/looks?target=${encodeURIComponent(target)}` : '/api/v1/looks'
      ),
  };

  readonly domains = {
    list: () => this.request<{ data: unknown[] }>('/api/v1/domains'),
  };

  readonly imports = {
    list: () => this.request<{ data: unknown[] }>('/api/v1/imports'),
  };

  readonly proposals = {
    list: () => this.request<{ data: unknown[] }>('/api/v1/proposals'),
  };

  readonly webhooks = {
    list: () => this.request<{ data: unknown[]; supported_events?: string[] }>('/api/v1/webhooks'),
    create: (url: string, events?: string[], description?: string) =>
      this.request<{ data: Record<string, unknown> }>('/api/v1/webhooks', {
        method: 'POST',
        body: JSON.stringify({ url, events, description }),
      }),
    update: (id: string, input: UpdateWebhookInput) =>
      this.request<{ data: Record<string, unknown> }>(
        `/api/v1/webhooks/${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            events: input.events,
            enabled: input.enabled,
            description: input.description,
            rotate_secret: input.rotateSecret,
          }),
        }
      ),
    delete: (id: string) =>
      this.request<{ deleted: boolean; id: string }>(
        `/api/v1/webhooks/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      ),
    deliveries: (id: string) =>
      this.request<{ data: unknown[] }>(
        `/api/v1/webhooks/${encodeURIComponent(id)}/deliveries`
      ),
    test: (id: string) =>
      this.request<{ data: Record<string, unknown> }>(
        `/api/v1/webhooks/${encodeURIComponent(id)}/test`,
        { method: 'POST' }
      ),
  };

  readonly usage = {
    get: () => this.request<Record<string, unknown>>('/api/v1/usage'),
  };

  static readonly webhooks = {
    /**
     * Verifies a `DQR-Signature` header (`t=<unix>,v1=<hex>[,v1=<prevHex>]`) against raw request bytes.
     * Supports dual-signature 24h rotation overlap and constant-time HMAC-SHA256 comparison.
     */
    verify(
      rawBody: string | Buffer | Uint8Array,
      signatureHeader: string,
      secret: string,
      toleranceOrOptions: number | VerifyWebhookOptions = 300
    ): boolean {
      if (typeof signatureHeader !== 'string' || !signatureHeader.trim()) return false;
      if (typeof secret !== 'string' || secret.length === 0) return false;

      let toleranceSeconds = 300;
      let nowSeconds = Math.floor(Date.now() / 1000);
      if (typeof toleranceOrOptions === 'number') {
        toleranceSeconds = toleranceOrOptions;
      } else if (toleranceOrOptions && typeof toleranceOrOptions === 'object') {
        if (toleranceOrOptions.toleranceSeconds !== undefined) {
          toleranceSeconds = toleranceOrOptions.toleranceSeconds;
        }
        if (toleranceOrOptions.nowSeconds !== undefined) {
          nowSeconds = toleranceOrOptions.nowSeconds;
        }
      }
      if (!Number.isFinite(toleranceSeconds) || toleranceSeconds < 0) return false;
      if (!Number.isFinite(nowSeconds)) return false;

      let payloadBuf: Buffer;
      try {
        payloadBuf = bodyToBuffer(rawBody);
      } catch {
        return false;
      }

      const tValues: string[] = [];
      const v1Values: string[] = [];
      for (const segment of signatureHeader.split(',')) {
        const eqIdx = segment.indexOf('=');
        if (eqIdx === -1) continue;
        const key = segment.slice(0, eqIdx).trim();
        const val = segment.slice(eqIdx + 1).trim();
        if (key === 't' && val) tValues.push(val);
        else if (key === 'v1' && val) v1Values.push(val);
      }

      if (tValues.length !== 1 || v1Values.length === 0) return false;
      const rawTs = tValues[0];
      if (!DIGITS_RE.test(rawTs)) return false;

      const ts = Number(rawTs);
      if (!Number.isSafeInteger(ts) || Math.abs(nowSeconds - ts) > toleranceSeconds) {
        return false;
      }

      const mac = crypto.createHmac('sha256', secret);
      mac.update(`${rawTs}.`, 'utf8');
      mac.update(payloadBuf);
      const expectedBuf = mac.digest();

      return v1Values.some((sig) => {
        if (!HEX_64_RE.test(sig)) return false;
        const sigBuf = Buffer.from(sig, 'hex');
        return sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf);
      });
    },

    verifyAndParse<T = Record<string, unknown>>(
      rawBody: string | Buffer | Uint8Array,
      signatureHeader: string,
      secret: string,
      toleranceOrOptions: number | VerifyWebhookOptions = 300
    ): WebhookEventEnvelope<T> {
      if (!DynamicQR.webhooks.verify(rawBody, signatureHeader, secret, toleranceOrOptions)) {
        throw new Error('Invalid DQR-Signature webhook signature.');
      }
      const text = bodyToBuffer(rawBody).toString('utf8');
      try {
        return JSON.parse(text) as WebhookEventEnvelope<T>;
      } catch {
        throw new Error('Verified webhook payload is not valid JSON.');
      }
    },
  };
}

export default DynamicQR;
