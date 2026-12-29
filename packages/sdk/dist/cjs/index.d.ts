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
    gradient?: [string, string] | {
        from: string;
        to: string;
    } | null;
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
export declare class DynamicQRError extends Error {
    readonly status: number;
    readonly code: string;
    readonly requestId?: string;
    readonly type?: string;
    readonly detail?: string;
    readonly errors?: Array<{
        field: string;
        message: string;
    }>;
    constructor(input: {
        message: string;
        status: number;
        code?: string;
        requestId?: string;
        type?: string;
        detail?: string;
        errors?: Array<{
            field: string;
            message: string;
        }>;
    });
}
/**
 * Official @dynamicqr/sdk client.
 * Zero runtime dependencies. Node.js >= 18.
 * Supports RFC 9457 errors, Idempotency-Key, If-Match ETags, and
 * `DQR-Signature: t=<unix>,v1=<hex>` dual-signature rotation verification.
 */
export declare class DynamicQR {
    private readonly apiKey;
    private readonly baseUrl;
    private readonly timeoutMs;
    private readonly fetchImpl;
    constructor(options: DynamicQROptions);
    private request;
    private requestRaw;
    readonly me: {
        get: () => Promise<{
            data: Record<string, unknown>;
            request_id?: string;
        }>;
    };
    readonly links: {
        list: (params?: {
            cursor?: string;
            limit?: number;
        }) => Promise<{
            data: unknown[];
            next_cursor: string | null;
        }>;
        get: (id: string) => Promise<{
            data: unknown;
        }>;
        create: (input: CreateLinkInput) => Promise<Record<string, unknown>>;
        update: (id: string, input: UpdateLinkInput) => Promise<{
            data: unknown;
        }>;
        updateQrStyle: (id: string, style: QrStyleInput, options?: {
            autoFix?: boolean;
        }) => Promise<{
            data: Record<string, unknown>;
        }>;
        archive: (id: string) => Promise<{
            data: unknown;
        }>;
        delete: (id: string) => Promise<{
            deleted: boolean;
            id: string;
        }>;
        qrMetadata: (id: string) => Promise<{
            data: Record<string, unknown>;
        }>;
        aliases: (id: string) => Promise<{
            data: unknown[];
        }>;
        rules: (id: string) => Promise<{
            data: unknown[];
        }>;
    };
    readonly qr: {
        presets: () => Promise<{
            data: Record<string, unknown>;
        }>;
        render: (input: {
            value: string;
            format?: "json" | "data_url" | "svg" | "png" | "pdf" | "eps";
            size?: number;
            preset?: string;
            autoFix?: boolean;
            title?: string;
            caption?: string;
            shortUrlLabel?: string;
            qrStyle?: QrStyleInput;
        } & QrPrintInput) => Promise<Record<string, unknown> | string | ArrayBuffer>;
        batch: (input: {
            linkIds: string[];
            preset?: string;
            autoFix?: boolean;
            includeSvg?: boolean;
            size?: number;
            qrStyle?: QrStyleInput;
        }) => Promise<{
            data: {
                total_requested: number;
                total_found: number;
                items: unknown[];
            };
        }>;
    };
    readonly analytics: {
        summary: (days?: number) => Promise<Record<string, unknown>>;
        timeseries: (days?: number) => Promise<{
            data: Array<{
                date: string;
                scans: number;
                unique_visitors?: number;
            }>;
        }>;
        breakdown: (dimension: "device" | "country" | "referrer" | "hour" | "rule", days?: number) => Promise<Record<string, unknown>>;
    };
    readonly pages: {
        list: () => Promise<{
            data: unknown[];
        }>;
        create: (input: {
            title: string;
            slug?: string;
            kind?: string;
            lookId?: string;
            doc?: Record<string, unknown>;
        }) => Promise<{
            data: unknown;
        }>;
        publication: (id: string) => Promise<{
            data: Record<string, unknown>;
        }>;
    };
    readonly templates: {
        list: (category?: string) => Promise<{
            data: unknown[];
        }>;
    };
    readonly looks: {
        list: (target?: "storefront" | "vcard") => Promise<{
            data: unknown[];
        }>;
    };
    readonly domains: {
        list: () => Promise<{
            data: unknown[];
        }>;
    };
    readonly imports: {
        list: () => Promise<{
            data: unknown[];
        }>;
    };
    readonly proposals: {
        list: () => Promise<{
            data: unknown[];
        }>;
    };
    readonly webhooks: {
        list: () => Promise<{
            data: unknown[];
            supported_events?: string[];
        }>;
        create: (url: string, events?: string[], description?: string) => Promise<{
            data: Record<string, unknown>;
        }>;
        update: (id: string, input: UpdateWebhookInput) => Promise<{
            data: Record<string, unknown>;
        }>;
        delete: (id: string) => Promise<{
            deleted: boolean;
            id: string;
        }>;
        deliveries: (id: string) => Promise<{
            data: unknown[];
        }>;
        test: (id: string) => Promise<{
            data: Record<string, unknown>;
        }>;
    };
    readonly usage: {
        get: () => Promise<Record<string, unknown>>;
    };
    static readonly webhooks: {
        /**
         * Verifies a `DQR-Signature` header (`t=<unix>,v1=<hex>[,v1=<prevHex>]`) against raw request bytes.
         * Supports dual-signature 24h rotation overlap and constant-time HMAC-SHA256 comparison.
         */
        verify(rawBody: string | Buffer | Uint8Array, signatureHeader: string, secret: string, toleranceOrOptions?: number | VerifyWebhookOptions): boolean;
        verifyAndParse<T = Record<string, unknown>>(rawBody: string | Buffer | Uint8Array, signatureHeader: string, secret: string, toleranceOrOptions?: number | VerifyWebhookOptions): WebhookEventEnvelope<T>;
    };
}
export default DynamicQR;
//# sourceMappingURL=index.d.ts.map