// lib/api/v1/openapi.ts — Generated OpenAPI 3.1.0 specification
import { SUPPORTED_WEBHOOK_EVENTS } from '@/lib/webhooks/security';

const PROBLEM_REF = { $ref: '#/components/schemas/ProblemDetails' };

function problemExample(
  code: string,
  title: string,
  status: number,
  detail: string,
  origin: string,
  errors?: Array<{ field: string; message: string }>
) {
  return {
    type: `${origin}/docs#errors`,
    code,
    title,
    status,
    detail,
    request_id: 'req_a1b2c3d4',
    ...(errors ? { errors } : {}),
  };
}

function problemResponseSpec(
  description: string,
  code: string,
  title: string,
  status: number,
  detail: string,
  origin: string,
  errors?: Array<{ field: string; message: string }>
) {
  return {
    description,
    content: {
      'application/problem+json': {
        schema: PROBLEM_REF,
        example: problemExample(code, title, status, detail, origin, errors),
      },
    },
  };
}

function jsonResponse(description: string, schema: Record<string, unknown>, example?: unknown, headers?: Record<string, unknown>) {
  return {
    description,
    ...(headers ? { headers } : {}),
    content: {
      'application/json': {
        schema,
        ...(example !== undefined ? { example } : {}),
      },
    },
  };
}

function jsonBody(description: string, schema: Record<string, unknown>, example: unknown, required = true) {
  return {
    required,
    description,
    content: {
      'application/json': {
        schema,
        example,
      },
    },
  };
}

function buildErrorResponses(origin: string) {
  return {
    '400': problemResponseSpec(
      'Malformed request body or invalid query/header parameter',
      'invalid_request',
      'Invalid request',
      400,
      'Provide a valid HTTPS destination URL.',
      origin,
      [{ field: 'destination', message: 'URL must use http:// or https://.' }]
    ),
    '401': problemResponseSpec(
      'Missing, malformed, expired, or revoked API key / OAuth token',
      'unauthenticated',
      'Authentication required',
      401,
      'Provide a valid Bearer token (`dqr_live_...`, `dqr_test_...`, or `dqr_oat_...`).',
      origin
    ),
    '403': problemResponseSpec(
      'Missing scope, sandbox restriction, IP allowlist block, or plan entitlement required',
      'entitlement_required',
      'Forbidden',
      403,
      'Upgrade your workspace plan or grant the required API key scope to perform this action.',
      origin
    ),
    '404': problemResponseSpec(
      'Resource does not exist in the active workspace and environment',
      'not_found',
      'Resource not found',
      404,
      'The requested resource ID does not exist in this live workspace.',
      origin
    ),
    '422': problemResponseSpec(
      'Request passed JSON parsing but failed semantic or domain validation',
      'validation_error',
      'Validation error',
      422,
      'One or more fields failed validation.',
      origin,
      [{ field: 'title', message: 'Must be between 1 and 100 characters.' }]
    ),
    '429': problemResponseSpec(
      'Workspace or IP rate limit exceeded (check Retry-After header)',
      'rate_limited',
      'Rate limit exceeded',
      429,
      'Too many requests. Back off and retry after the Retry-After window.',
      origin
    ),
  };
}

const ID_PARAM = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'string', example: 'cm4x9a1b2c3d4e5f6g7h8i9j' },
  description: 'Unique identifier of the target resource (CUID/UUID).',
};

const IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  in: 'header',
  required: false,
  schema: { type: 'string', maxLength: 128, example: '6f9619ff-8b86-d011-b42d-00cf4fc964ff' },
  description: 'Optional client-generated UUID so retried POST writes replay the original result safely instead of duplicating records.',
};

const IF_MATCH_HEADER = {
  name: 'If-Match',
  in: 'header',
  required: false,
  schema: { type: 'string', example: '"1"' },
  description: 'Optional optimistic concurrency ETag returned by GET /links/{id} (bare quoted integer such as `"1"`). Returns 412 when stale.',
};

const ETAG_HEADER_SPEC = {
  ETag: {
    description: 'Optimistic concurrency version tag formatted as a bare quoted integer (e.g. `"2"`).',
    schema: { type: 'string', example: '"2"' },
  },
};

const METRIC_DIMENSION_ENUM = [
  'summary',
  'daily',
  'countries',
  'cities',
  'devices',
  'os',
  'browsers',
  'referrers',
  'referring_domains',
  'hours',
];

const METRIC_DIMENSION_PARAM = {
  name: 'dimension',
  in: 'path',
  required: true,
  schema: { type: 'string', enum: METRIC_DIMENSION_ENUM, example: 'countries' },
  description: 'Granular engagement breakdown dimension.',
};

const METRICS_QUERY_PARAMS = [
  {
    name: 'days',
    in: 'query',
    required: false,
    schema: { type: 'integer', minimum: 1, maximum: 365, default: 30, example: 30 },
    description: 'Rolling lookback window in days (1..365, further clamped to your workspace plan analytics history limit).',
  },
  {
    name: 'limit',
    in: 'query',
    required: false,
    schema: { type: 'integer', minimum: 1, maximum: 100, default: 25, example: 10 },
    description: 'Maximum number of ranked buckets to return for categorical dimensions (1..100).',
  },
];

const LINK_EXAMPLE_BASE = {
  id: 'cm4x9a1b2c3d4e5f6g7h8i9j',
  title: 'Spring Launch QR',
  kind: 'qr_code',
  status: 'active',
  code: 'spring26',
  short_url: 'https://my-qr-sandy.vercel.app/spring26',
  destination: 'https://example.com/launch?ref=poster',
  tracking: {
    params: {
      source: 'print_poster',
      medium: 'qr',
      campaign: 'spring_launch_2026',
    },
    conflictPolicy: 'keep_existing',
    og: {
      title: 'Spring Launch 2026',
      description: 'Discover the new collection before anyone else.',
      image: 'https://example.com/assets/launch-og.png',
    },
  },
  notes: 'Placed on front-window posters across 12 retail stores.',
  tags: ['retail', 'q2-launch'],
  scan_count: 1428,
  version: 2,
  created_at: '2026-04-01T09:15:00.000Z',
  updated_at: '2026-04-12T14:22:31.000Z',
};

const PAGE_EXAMPLE_BASE = {
  id: 'pg_01j8k2m3n4p5q6r7s8t9',
  slug: 'velvet-roastery',
  title: 'Velvet Roastery',
  kind: 'business_profile',
  url: 'https://my-qr-sandy.vercel.app/p/velvet-roastery',
  public_url: '/p/velvet-roastery',
  look_id: 'minimal-ledger',
  publication_state: 'live_paid',
  is_edited: true,
  doc_version: 5,
  content: { blocks: [{ id: 'hero_1', type: 'hero', heading: 'Velvet Roastery' }] },
  appearance: { look_id: 'minimal-ledger', look_overrides: null, branding: null },
  created_at: '2026-03-18T10:00:00.000Z',
  updated_at: '2026-04-10T16:40:00.000Z',
  published_at: '2026-03-19T08:30:00.000Z',
  archived_at: null,
};

const WEBHOOK_EXAMPLE = {
  id: 'wh_01j8k2m3n4p5q6r7s8t9',
  url: 'https://hooks.example.com/dynamicqr',
  description: 'Production scan ingestion webhook',
  events: ['link.created', 'link.updated', 'link.scan_batch'],
  enabled: true,
  consecutive_failures: 0,
  disabled_reason: null,
  secret_overlap_ends_at: null,
  created_at: '2026-04-02T11:20:00.000Z',
};

export function generateOpenApiSpec(baseUrl = 'https://my-qr-sandy.vercel.app') {
  const origin = baseUrl.replace(/\/$/, '');
  const ERROR_RESPONSES = buildErrorResponses(origin);
  const LINK_EXAMPLE = { ...LINK_EXAMPLE_BASE, short_url: `${origin}/spring26` };
  const PAGE_EXAMPLE = { ...PAGE_EXAMPLE_BASE, url: `${origin}/p/velvet-roastery` };

  return {
    openapi: '3.1.0',
    info: {
      title: 'DynamicQR Public REST API',
      version: '1.3.0',
      description:
        `Programmatic REST API for DynamicQR short links, QR rendering and styles, back-half aliases, conditional routing rules, granular engagement metrics, analytics rollups, pages with draft/live diff tracking, templates, publish-time Looks, Wi-Fi codes, bulk imports, custom domains, signed webhooks (DQR-Signature: t={unix},v1={hex} with 24h dual-secret rotation overlap), AI agent proposals, and plan usage. Errors follow RFC 9457 (application/problem+json). Sandbox keys (dqr_test_) are strictly isolated from live data and cannot mutate live pages, webhooks, or Wi-Fi records. Remote MCP JSON-RPC 2.0 endpoint: POST ${origin}/api/mcp.`,
    },
    servers: [{ url: `${origin}/api/v1`, description: 'DynamicQR REST API v1' }],
    tags: [
      { name: 'Meta & Spec', description: 'Public machine-readable OpenAPI schema discovery.' },
      { name: 'Auth & Account', description: 'Inspect authenticated API key, OAuth token, workspace, tier, and granted scopes.' },
      { name: 'Links & QR', description: 'Create, inspect, update (with ETag optimistic concurrency), archive, and render dynamic short links and QR codes.' },
      { name: 'Routing & Aliases', description: 'Manage preserved back-half aliases and ordered conditional routing rules with simulation.' },
      { name: 'Analytics & Metrics', description: 'Granular dimensional engagement metrics and daily scan rollup queries across links or the entire workspace.' },
      { name: 'Pages & Looks', description: 'Manage mobile-first pages, draft vs live diff state, publishing, free-trial extensions, vCard exports, templates, and Looks.' },
      { name: 'Wi-Fi', description: 'Generate write-only Wi-Fi QR codes without ever echoing plaintext credentials back.' },
      { name: 'Bulk Imports', description: 'Dry-run, save drafts, commit, inspect, and undo (24h window) bulk link import jobs.' },
      { name: 'Custom Domains', description: 'Inspect connected custom domains and verification status (read-only over REST).' },
      { name: 'Webhooks', description: 'Configure SSRF-safe HTTPS webhook endpoints signed with HMAC-SHA256 `DQR-Signature` headers.' },
      { name: 'AI Proposals', description: 'Review and selectively apply structured proposals created by DynamicQR AI agents.' },
      { name: 'Usage & Quotas', description: 'Inspect authoritative plan limits (`null` = unlimited), AI spend budgets, and downgrade grace state.' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'API Key / OAuth Token',
          description: 'Workspace API key (`dqr_live_` / `dqr_test_`) or OAuth access token (`dqr_oat_`). Omit for public endpoints.',
        },
      },
      schemas: {
        ProblemDetails: {
          type: 'object',
          description: 'RFC 9457 error payload returned on all 4xx/5xx responses with `Content-Type: application/problem+json`.',
          required: ['type', 'title', 'status', 'detail', 'code', 'request_id'],
          properties: {
            type: { type: 'string', format: 'uri', description: 'URI referencing error documentation.' },
            title: { type: 'string', description: 'Short human-readable summary of the problem.' },
            status: { type: 'integer', description: 'HTTP status code.' },
            detail: { type: 'string', description: 'Actionable explanation of what went wrong.' },
            code: {
              type: 'string',
              description: 'Stable machine-readable error code.',
              enum: [
                'invalid_request',
                'validation_error',
                'unauthenticated',
                'limit_reached',
                'ai_budget_exceeded',
                'entitlement_required',
                'forbidden',
                'ip_not_allowed',
                'sandbox_restricted',
                'not_found',
                'conflict',
                'slug_unavailable',
                'idempotency_conflict',
                'stale_version',
                'reputation_blocked',
                'challenge_failed',
                'qr_not_scannable',
                'rate_limited',
                'internal_error',
              ],
            },
            request_id: { type: 'string', description: 'Unique trace ID for support and log correlation.' },
            instance: { type: 'string', description: 'Optional URI identifying the specific occurrence.' },
            errors: {
              type: 'array',
              description: 'Optional field-level validation issues.',
              items: {
                type: 'object',
                required: ['field', 'message'],
                properties: {
                  field: { type: 'string', description: 'Dot-notation request field name.' },
                  message: { type: 'string', description: 'Validation error message.' },
                },
              },
            },
          },
          example: problemExample('validation_error', 'Validation error', 422, 'One or more fields failed validation.', origin, [
            { field: 'destination', message: 'Must be a valid http:// or https:// URL.' },
          ]),
        },
        OpenApiDocument: {
          type: 'object',
          description: 'Machine-readable OpenAPI 3.1.0 specification document.',
          required: ['openapi', 'info', 'servers', 'paths'],
          properties: {
            openapi: { type: 'string', example: '3.1.0' },
            info: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                version: { type: 'string' },
                description: { type: 'string' },
              },
            },
            servers: { type: 'array', items: { type: 'object' } },
            tags: { type: 'array', items: { type: 'object' } },
            components: { type: 'object' },
            paths: { type: 'object' },
          },
        },
        ActorContext: {
          type: 'object',
          description: 'Authenticated identity, workspace, plan tier, and effective scopes.',
          required: ['user_id', 'workspace_id', 'tier', 'role', 'auth_type', 'environment', 'scopes'],
          properties: {
            user_id: { type: 'string', description: 'Authenticated user ID.' },
            workspace_id: { type: 'string', description: 'Active workspace ID.' },
            tier: { type: 'string', enum: ['free', 'pro', 'plus', 'ultra'], description: 'Workspace plan tier.' },
            role: { type: 'string', description: 'Workspace member role (e.g. `owner`, `admin`, `editor`, `viewer`).' },
            auth_type: { type: 'string', enum: ['api_key', 'oauth', 'session'], description: 'Credential mechanism used.' },
            environment: { type: 'string', enum: ['live', 'sandbox'], description: 'Isolated data environment.' },
            scopes: { type: 'array', items: { type: 'string' }, description: 'Granted permission scopes.' },
          },
          example: {
            user_id: 'usr_01j8k2m3n4p5',
            workspace_id: 'ws_01j8k2m3n4p5',
            tier: 'plus',
            role: 'owner',
            auth_type: 'api_key',
            environment: 'live',
            scopes: ['links:read', 'links:write', 'links:delete', 'analytics:read', 'pages:read', 'pages:write', 'webhooks:manage', 'domains:manage'],
          },
        },
        LinkTracking: {
          type: 'object',
          description: 'UTM query tracking parameters, conflict behavior, and OpenGraph social metadata attached to a link.',
          properties: {
            params: {
              type: 'object',
              description: 'Optional UTM parameter values appended on redirect (alphanumeric + `_.+~-`, max 100 chars each).',
              properties: {
                source: { type: 'string', maxLength: 100, example: 'print_poster' },
                medium: { type: 'string', maxLength: 100, example: 'qr' },
                campaign: { type: 'string', maxLength: 100, example: 'spring_launch_2026' },
                term: { type: 'string', maxLength: 100 },
                content: { type: 'string', maxLength: 100 },
              },
            },
            conflictPolicy: {
              type: 'string',
              enum: ['keep_existing', 'overwrite'],
              default: 'keep_existing',
              description: 'Controls whether link UTM parameters overwrite parameters already present on the destination URL.',
            },
            og: {
              type: 'object',
              description: 'Custom OpenGraph / Twitter preview metadata served to social crawlers.',
              properties: {
                title: { type: 'string', maxLength: 120, example: 'Spring Launch 2026' },
                description: { type: 'string', maxLength: 280, example: 'Discover the new collection before anyone else.' },
                image: { type: 'string', description: 'Absolute `http(s)` image URL, relative `/...` path, or base64 data URI (max 500 KB).' },
              },
            },
          },
        },
        Link: {
          type: 'object',
          description: 'Dynamic short link and associated QR target.',
          required: ['id', 'code', 'short_url', 'destination', 'status'],
          properties: {
            id: { type: 'string', description: 'Unique link ID.' },
            title: { type: ['string', 'null'], description: 'Optional human-readable label (max 80 chars).' },
            kind: { type: 'string', enum: ['qr_code', 'page'], description: 'Link target type.' },
            code: { type: 'string', description: 'Current short-code back-half.' },
            short_url: { type: 'string', format: 'uri', description: 'Fully-qualified short URL encoded into the QR.' },
            destination: { type: 'string', format: 'uri', description: 'Target redirect URL.' },
            status: { type: 'string', enum: ['active', 'paused'], description: 'Live redirect state.' },
            tracking: { oneOf: [{ $ref: '#/components/schemas/LinkTracking' }, { type: 'null' }], description: 'UTM tracking and OpenGraph metadata.' },
            notes: { type: ['string', 'null'], description: 'Internal team notes (max 500 chars).' },
            tags: { type: 'array', items: { type: 'string' }, description: 'Up to 12 organization tags (max 32 chars each).' },
            scan_count: { type: 'integer', description: 'Lifetime recorded scan count.' },
            version: { type: 'integer', description: 'Monotonic version used for `ETag` / `If-Match` concurrency control.' },
            created_at: { type: 'string', format: 'date-time' },
            updated_at: { type: 'string', format: 'date-time' },
          },
          example: LINK_EXAMPLE,
        },
        LinkCreatedResponse: {
          type: 'object',
          description: 'Created link returned at top level by `POST /links` along with initial QR scannability check.',
          required: ['id', 'code', 'short_url', 'destination', 'status', 'qr', 'version', 'request_id'],
          properties: {
            id: { type: 'string' },
            title: { type: ['string', 'null'] },
            kind: { type: 'string', enum: ['qr_code'] },
            status: { type: 'string', enum: ['active'] },
            code: { type: 'string' },
            short_url: { type: 'string', format: 'uri' },
            destination: { type: 'string', format: 'uri' },
            qr: {
              type: 'object',
              properties: {
                payload: { type: 'string', format: 'uri' },
                image_url: { type: 'string', format: 'uri', description: 'Directly embeddable signed PNG QR image URL (no auth header required for published live links).' },
                svg_url: { type: 'string', format: 'uri', description: 'Directly embeddable signed vector SVG QR URL.' },
                png_url: { type: 'string', format: 'uri', description: 'Directly embeddable signed PNG QR URL.' },
                pdf_url: { type: 'string', format: 'uri', description: 'Print-ready signed PDF QR URL.' },
                eps_url: { type: 'string', format: 'uri', description: 'Pure-vector PostScript Level 3 EPS QR URL for commercial print shops.' },
                api_url: { type: 'string', format: 'uri', description: 'Authenticated render endpoint supporting sandbox, drafts, and query overrides.' },
                style: { $ref: '#/components/schemas/QrStyle' },
                scan_check: {
                  type: 'object',
                  properties: {
                    decodes: { type: 'boolean' },
                    score: { type: 'number', minimum: 0, maximum: 100 },
                    grade: { type: 'string', enum: ['excellent', 'good', 'risky'] },
                    contrast_ratio: { type: 'number' },
                    issues: { type: 'array', items: { type: 'string' } },
                  },
                },
              },
            },
            version: { type: 'integer', example: 1 },
            created_at: { type: 'string', format: 'date-time' },
            updated_at: { type: 'string', format: 'date-time' },
            request_id: { type: 'string' },
          },
        },
        LinkEnvelope: {
          type: 'object',
          required: ['data', 'request_id'],
          properties: {
            data: { $ref: '#/components/schemas/Link' },
            request_id: { type: 'string' },
          },
        },
        LinkListResponse: {
          type: 'object',
          required: ['data', 'next_cursor', 'request_id'],
          properties: {
            data: { type: 'array', items: { $ref: '#/components/schemas/Link' } },
            next_cursor: { type: ['string', 'null'], description: 'Opaque pagination cursor or `null` when complete.' },
            request_id: { type: 'string' },
          },
        },
        QrStyle: {
          type: 'object',
          description: 'Visual styling applied when rendering a QR code. Custom colors, gradients, and borders are available on Free+ (`qr_custom_color`); custom shapes, eye styles, center logos, and CTA frames require Pro+ (`qr_logo_shapes_frames`); print sheets require Pro+ (`qr_export_print_sheets`); SVG/PDF/EPS exports require Plus+ (`qr_export_svg_pdf`); bulk styled batch overrides require Ultra (`qr_export_bulk_styled`).',
          properties: {
            fg: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', default: '#11140F', description: 'Foreground hex color (Free+).' },
            bg: { type: 'string', default: '#FFFFFF', description: 'Background `#RRGGBB` hex color or `"transparent"` (Free+).' },
            eye_frame_color: { type: ['string', 'null'], pattern: '^#[0-9a-fA-F]{6}$', description: 'Optional finder eye outer frame color (Free+).' },
            eye_ball_color: { type: ['string', 'null'], pattern: '^#[0-9a-fA-F]{6}$', description: 'Optional finder eye inner ball color (Free+).' },
            gradient: {
              oneOf: [
                { type: 'array', minItems: 2, maxItems: 2, items: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' } },
                {
                  type: 'object',
                  required: ['from', 'to'],
                  properties: {
                    from: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
                    to: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
                  },
                },
                { type: 'null' },
              ],
              description: 'Optional 2-stop foreground gradient `["#HEX1", "#HEX2"]` or `{ from, to }` (Free+). Both stops are contrast-checked.',
            },
            gradient_type: { type: 'string', enum: ['linear', 'radial'], default: 'linear', description: 'Gradient mode rendered identically in SVG and PNG.' },
            gradient_angle: { type: 'integer', minimum: 0, maximum: 359, default: 135, description: 'Linear gradient angle in degrees.' },
            dot_shape: { type: 'string', default: 'square', description: 'Body module shape (Pro+), e.g. `square`, `rounded`, `dots`, `diamond`, `classy`, `mosaic`, `extra-rounded`, `fluid-wave`, `hex`, `cross`, `horizontal-bars`, `vertical-bars`.' },
            eye_frame: { type: 'string', default: 'square', description: 'Finder eye outer frame shape (Pro+), e.g. `square`, `rounded`, `circle`, `leaf`, `dotted`, `bubble`.' },
            eye_ball: { type: 'string', default: 'square', description: 'Finder eye center ball shape (Pro+), e.g. `square`, `rounded`, `circle`, `leaf`, `dots-grid`, `octagon`.' },
            frame: {
              oneOf: [
                { type: 'string', enum: ['none', 'bottom-label', 'top-label', 'card-badge', 'floating-pill'] },
                {
                  type: 'object',
                  properties: {
                    style: { type: 'string', enum: ['none', 'bottom-label', 'top-label', 'card-badge', 'floating-pill'] },
                    label: { type: 'string', maxLength: 24, default: 'SCAN ME' },
                    color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
                    text_color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
                    bg_color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
                  },
                },
                { type: 'null' },
              ],
              description: 'Optional branded CTA frame rendered in SVG, PNG, and PDF (Pro+, `qr_logo_shapes_frames`).',
            },
            ecc: { type: 'string', enum: ['L', 'M', 'Q', 'H'], default: 'M', description: 'Forced to `H` whenever `logo_size_pct > 0` or `logo_url` is set.' },
            margin_modules: { type: 'integer', minimum: 0, maximum: 12, default: 4, description: 'Quiet zone width in QR modules.' },
            logo_size_pct: { type: 'integer', minimum: 0, maximum: 40, default: 0, description: 'Center logo coverage percentage (Pro+).' },
            logo_url: { type: ['string', 'null'], description: 'Optional `https://` URL or PNG/JPEG/WebP/GIF data URI (max 250KB, Pro+).' },
            logo_crop: { type: 'string', enum: ['square', 'rounded', 'circle'], default: 'square', description: 'Center logo mask and backing plate shape (Pro+).' },
            logo_padding_pct: { type: 'integer', minimum: 0, maximum: 25, default: 10, description: 'Padding inside the center logo backing plate.' },
            logo_bg_color: { type: 'string', default: '#FFFFFF', description: 'Center logo backing plate `#RRGGBB` color or `"transparent"`.' },
            corner_radius_pct: { type: 'integer', minimum: 0, maximum: 25, default: 0, description: 'Rounded outer corner mask percentage for sticker/card QR exports.' },
            border_color: { type: ['string', 'null'], pattern: '^#[0-9a-fA-F]{6}$', description: 'Optional decorative outer border color (Free+).' },
            border_width_pct: { type: 'number', minimum: 0, maximum: 6, default: 0, description: 'Decorative outer border stroke thickness percentage.' },
            show_short_url: { type: 'boolean', default: false, description: 'Print the human-readable short URL beneath the QR on PNG/SVG/PDF.' },
          },
        },
        QrPrintSpec: {
          type: 'object',
          description: 'Physical print readiness metrics returned by `format=json` and `POST /qr/render`.',
          properties: {
            dpi: { type: 'integer', example: 300 },
            size_px: { type: 'integer', example: 1024 },
            physical_width_mm: { type: 'number', example: 80 },
            physical_height_mm: { type: 'number', example: 80 },
            physical_width_in: { type: 'number', example: 3.15 },
            module_count: { type: 'integer', example: 29 },
            module_size_mm: { type: 'number', example: 2.16 },
            pixels_per_module: { type: 'number', example: 27.7 },
            min_recommended_width_mm: { type: 'integer', example: 19 },
            recommended_scan_distance_cm: { type: 'integer', example: 64 },
            max_scan_distance_m: { type: 'number', example: 0.8 },
            paper_size: { type: 'string', enum: ['square', 'a4', 'letter', 'a5', 'a6', 'business-card'] },
            paper_dimensions_mm: {
              type: 'object',
              properties: { width: { type: 'number' }, height: { type: 'number' } },
            },
            print_layout: { type: 'string', enum: ['single', 'grid-2x2', 'grid-3x3', 'table-tent', 'sticker-sheet', 'business-card'] },
            crop_marks: { type: 'boolean' },
            cut_lines: { type: 'boolean' },
            bleed_mm: { type: 'number' },
            is_print_ready: { type: 'boolean' },
            warnings: { type: 'array', items: { type: 'string' } },
          },
        },
        QrMetadata: {
          type: 'object',
          description: 'JSON metadata, embeddable signed image URLs, and scannability diagnostics returned by `GET /links/{id}/qr?format=json`.',
          required: ['link_id', 'payload', 'image_url', 'svg_url', 'png_url', 'pdf_url', 'eps_url', 'api_url', 'qr_style', 'print_spec', 'scan_check'],
          properties: {
            link_id: { type: 'string' },
            payload: { type: 'string', format: 'uri' },
            image_url: { type: 'string', format: 'uri' },
            svg_url: { type: 'string', format: 'uri' },
            png_url: { type: 'string', format: 'uri' },
            pdf_url: { type: 'string', format: 'uri' },
            eps_url: { type: 'string', format: 'uri' },
            api_url: { type: 'string', format: 'uri' },
            qr_style: { $ref: '#/components/schemas/QrStyle' },
            print_spec: { $ref: '#/components/schemas/QrPrintSpec' },
            scan_check: {
              type: 'object',
              properties: {
                decodes: { type: 'boolean' },
                score: { type: 'number', minimum: 0, maximum: 100 },
                grade: { type: 'string', enum: ['excellent', 'good', 'risky'] },
                contrast_ratio: { type: 'number' },
                issues: { type: 'array', items: { type: 'string' } },
              },
            },
          },
        },
        LinkAlias: {
          type: 'object',
          description: 'Additional preserved short-code alias that resolves to the same destination link.',
          required: ['id', 'code', 'created_at'],
          properties: {
            id: { type: 'string' },
            code: { type: 'string' },
            created_at: { type: 'string', format: 'date-time' },
          },
        },
        RoutingRule: {
          type: 'object',
          description: 'Priority-ordered conditional redirect rule.',
          required: ['id', 'priority', 'label', 'conditions', 'destination'],
          properties: {
            id: { type: 'string' },
            priority: { type: 'integer', description: 'Lower integer evaluates first.' },
            label: { type: 'string', maxLength: 80 },
            conditions: {
              type: 'object',
              description: 'Optional match criteria (`device`, `os`, `country`, `startHour`, `endHour`, `days`, `timezone`).',
              properties: {
                device: { type: 'string', enum: ['ios', 'android', 'desktop', 'tablet'] },
                country: { type: 'string', description: 'ISO 3166-1 alpha-2 country code (e.g. `NG`, `US`).' },
                startHour: { type: 'integer', minimum: 0, maximum: 23 },
                endHour: { type: 'integer', minimum: 0, maximum: 23 },
                days: { type: 'array', items: { type: 'integer', minimum: 0, maximum: 6 } },
                timezone: { type: 'string', example: 'Africa/Lagos' },
              },
            },
            destination: { type: 'string', format: 'uri' },
          },
        },
        RoutingSimulationResult: {
          type: 'object',
          description: 'Result of dry-running conditional routing rules for a hypothetical visitor context.',
          required: ['destination', 'matchedRuleId', 'matchedLabel', 'usedFallback'],
          properties: {
            destination: { type: 'string', format: 'uri' },
            matchedRuleId: { type: ['string', 'null'], description: 'ID of the matched routing rule, or `null` when fallback URL was used.' },
            matchedLabel: { type: 'string', description: 'Human-readable label of the matched rule (or `"Default destination"`).' },
            usedFallback: { type: 'boolean', description: 'True when no rule matched and the default destination was returned.' },
          },
        },
        MetricBucket: {
          type: 'object',
          description: 'Single ranked engagement bucket.',
          required: ['value', 'count', 'share'],
          properties: {
            value: { type: 'string', description: 'Dimension label (e.g. `NG`, `ios`, `2026-04-12`).' },
            count: { type: 'integer', description: 'Raw scan count in this bucket.' },
            share: { type: 'number', description: 'Percentage share (0..100).' },
          },
          example: { value: 'NG', count: 842, share: 58.96 },
        },
        MetricsSummary: {
          type: 'object',
          properties: {
            dimension: { type: 'string', example: 'summary' },
            range_days: { type: 'integer' },
            environment: { type: 'string', enum: ['live', 'sandbox'] },
            since: { type: 'string', format: 'date-time' },
            until: { type: 'string', format: 'date-time' },
            total_scans: { type: 'integer' },
            lifetime_scans: { type: 'integer' },
            active_links: { type: 'integer' },
            top_country: { type: ['string', 'null'] },
            top_city: { type: ['string', 'null'] },
            top_device: { type: ['string', 'null'] },
            top_os: { type: ['string', 'null'] },
            top_browser: { type: ['string', 'null'] },
            top_referring_domain: { type: ['string', 'null'] },
            peak_hour: { type: ['string', 'null'], description: 'Two-digit hour in `Africa/Lagos` (00..23).' },
            timezone: { type: 'string', example: 'Africa/Lagos' },
            truncated: { type: 'boolean', description: 'True if raw scan sampling hit the 25,000-row cap.' },
          },
        },
        MetricsOverviewResponse: {
          type: 'object',
          required: ['data', 'request_id'],
          properties: {
            data: {
              type: 'object',
              properties: {
                link: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    code: { type: 'string' },
                    title: { type: ['string', 'null'] },
                    short_url: { type: 'string', format: 'uri' },
                    destination: { type: 'string', format: 'uri' },
                    status: { type: 'string', enum: ['active', 'paused'] },
                    lifetime_scans: { type: 'integer' },
                  },
                },
                range_days: { type: 'integer' },
                environment: { type: 'string', enum: ['live', 'sandbox'] },
                total_scans: { type: 'integer' },
                summary: { $ref: '#/components/schemas/MetricsSummary' },
                daily: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      date: { type: 'string', format: 'date' },
                      scans: { type: 'integer' },
                    },
                  },
                },
                countries: { type: 'array', items: { $ref: '#/components/schemas/MetricBucket' } },
                cities: { type: 'array', items: { $ref: '#/components/schemas/MetricBucket' } },
                devices: { type: 'array', items: { $ref: '#/components/schemas/MetricBucket' } },
                truncated: { type: 'boolean' },
              },
            },
            request_id: { type: 'string' },
          },
        },
        MetricDimensionResponse: {
          type: 'object',
          required: ['data', 'request_id'],
          properties: {
            data: {
              type: 'object',
              properties: {
                dimension: { type: 'string', enum: METRIC_DIMENSION_ENUM },
                range_days: { type: 'integer' },
                limit: { type: 'integer' },
                environment: { type: 'string', enum: ['live', 'sandbox'] },
                since: { type: 'string', format: 'date-time' },
                until: { type: 'string', format: 'date-time' },
                total_scans: { type: 'integer' },
                timezone: { type: 'string', example: 'Africa/Lagos' },
                series: {
                  type: 'array',
                  description: 'Included when `dimension=daily`.',
                  items: {
                    type: 'object',
                    properties: {
                      date: { type: 'string', format: 'date' },
                      scans: { type: 'integer' },
                    },
                  },
                },
                buckets: { type: 'array', items: { $ref: '#/components/schemas/MetricBucket' } },
                truncated: { type: 'boolean' },
              },
            },
            request_id: { type: 'string' },
          },
        },
        AnalyticsQueryResponse: {
          type: 'object',
          required: ['source', 'environment', 'rangeDays', 'totalScans', 'dailySeries', 'byDevice', 'byCountry'],
          properties: {
            source: { type: 'string', enum: ['daily_rollup', 'raw_scan'] },
            environment: { type: 'string', enum: ['live', 'sandbox'] },
            rangeDays: { type: 'integer' },
            maxAllowedDays: { type: ['integer', 'null'], description: '`null` means unlimited history.' },
            csvMaxRows: { type: ['integer', 'null'] },
            totalScans: { type: 'integer' },
            lifetimeLinkScans: { type: 'integer' },
            latestScanAt: { type: ['string', 'null'], format: 'date-time' },
            dailySeries: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  date: { type: 'string', format: 'date' },
                  scans: { type: 'integer' },
                },
              },
            },
            byDevice: { type: 'object', additionalProperties: { type: 'integer' } },
            byCountry: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  country: { type: 'string' },
                  scans: { type: 'integer' },
                },
              },
            },
          },
        },
        AnalyticsTimeseriesResponse: {
          type: 'object',
          required: ['data', 'range_days', 'request_id'],
          properties: {
            data: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  date: { type: 'string', format: 'date' },
                  scans: { type: 'integer' },
                  unique_visitors: { type: 'integer' },
                },
              },
            },
            range_days: { type: 'integer' },
            request_id: { type: 'string' },
          },
        },
        AnalyticsBreakdownResponse: {
          type: 'object',
          required: ['data', 'request_id'],
          properties: {
            data: {
              type: 'object',
              properties: {
                dimension: { type: 'string', enum: ['device', 'country', 'referrer', 'hour', 'rule'] },
                days: { type: 'integer' },
                buckets: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      key: { type: 'string' },
                      count: { type: 'integer' },
                    },
                  },
                },
              },
            },
            request_id: { type: 'string' },
          },
        },
        AnalyticsSummaryResponse: {
          type: 'object',
          required: ['data', 'request_id'],
          properties: {
            data: {
              type: 'object',
              properties: {
                days: { type: 'integer' },
                active_links: { type: 'integer' },
                period_scans: { type: 'integer' },
                period_uniques: { type: 'integer' },
                period_leads: { type: 'integer' },
                period_orders: { type: 'integer' },
                lifetime_scans: { type: 'integer' },
              },
            },
            request_id: { type: 'string' },
          },
        },
        Page: {
          type: 'object',
          description: 'Mobile-first micro-site or digital card with independent draft and published snapshots.',
          required: ['id', 'slug', 'title', 'kind', 'publication_state'],
          properties: {
            id: { type: 'string' },
            slug: { type: 'string' },
            title: { type: 'string' },
            kind: { type: 'string', enum: ['link_in_bio', 'digital_card', 'business_profile', 'storefront', 'menu', 'event', 'landing'] },
            url: { type: 'string', format: 'uri' },
            public_url: { type: 'string' },
            look_id: { type: 'string' },
            publication_state: { type: 'string', enum: ['draft', 'live_free', 'live_extension', 'live_paid', 'paused', 'archived'] },
            is_edited: { type: 'boolean', description: 'True when draft `doc` differs from the last published snapshot.' },
            doc_version: { type: 'integer' },
            content: { type: 'object', description: 'Draft page block document.' },
            appearance: {
              type: 'object',
              properties: {
                look_id: { type: 'string' },
                look_overrides: { type: ['object', 'null'] },
                branding: { type: ['object', 'null'] },
              },
            },
            created_at: { type: 'string', format: 'date-time' },
            updated_at: { type: 'string', format: 'date-time' },
            published_at: { type: ['string', 'null'], format: 'date-time' },
            archived_at: { type: ['string', 'null'], format: 'date-time' },
          },
          example: PAGE_EXAMPLE,
        },
        PageEnvelope: {
          type: 'object',
          required: ['data', 'request_id'],
          properties: {
            data: { $ref: '#/components/schemas/Page' },
            request_id: { type: 'string' },
          },
        },
        PageListResponse: {
          type: 'object',
          required: ['data', 'request_id'],
          properties: {
            data: { type: 'array', items: { $ref: '#/components/schemas/Page' } },
            environment: { type: 'string', enum: ['live', 'sandbox'] },
            notice: { type: 'string' },
            request_id: { type: 'string' },
          },
        },
        PagePublication: {
          type: 'object',
          description: 'Publication status and free-trial timeline for a workspace page.',
          required: ['page_id', 'state', 'extension_used', 'public_url'],
          properties: {
            page_id: { type: 'string' },
            state: { type: 'string', enum: ['draft', 'live_free', 'live_extension', 'live_paid', 'paused', 'archived'] },
            first_published_at: { type: ['string', 'null'], format: 'date-time' },
            free_ends_at: { type: ['string', 'null'], format: 'date-time' },
            extension_ends_at: { type: ['string', 'null'], format: 'date-time' },
            extension_used: { type: 'boolean' },
            public_url: { type: 'string' },
          },
        },
        Template: {
          type: 'object',
          required: ['number', 'id', 'name', 'category', 'min_tier', 'default_look_id'],
          properties: {
            number: { type: 'integer' },
            id: { type: 'string' },
            name: { type: 'string' },
            category: { type: 'string' },
            min_tier: { type: 'string', enum: ['free', 'pro', 'plus', 'ultra'] },
            default_look_id: { type: 'string' },
            sections: { type: 'array', items: { type: 'string' } },
          },
        },
        Look: {
          type: 'object',
          required: ['id', 'slug', 'name', 'target', 'min_tier'],
          properties: {
            id: { type: 'string' },
            slug: { type: 'string' },
            name: { type: 'string' },
            target: { type: 'string', enum: ['storefront', 'vcard'] },
            applies_to: { type: 'array', items: { type: 'string' } },
            min_tier: { type: 'string', enum: ['free', 'pro', 'plus', 'ultra'] },
            surface: { type: 'string' },
            character: { type: 'string' },
            variants: { type: 'array', items: { type: 'string' } },
            supported_capabilities: { type: 'array', items: { type: 'string' } },
          },
        },
        WifiQrResponse: {
          type: 'object',
          description: 'Write-only Wi-Fi QR payload response. Plaintext passwords are never echoed back.',
          required: ['data', 'request_id'],
          properties: {
            data: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                slug: { type: 'string' },
                title: { type: 'string' },
                ssid: { type: 'string' },
                security: { type: 'string', enum: ['WPA', 'WEP', 'nopass'] },
                hidden: { type: 'boolean' },
                password: {
                  type: 'object',
                  properties: { set: { type: 'boolean', description: 'True when a password was encoded into the QR.' } },
                },
                qr: {
                  type: 'object',
                  properties: {
                    payload_kind: { type: 'string', example: 'wifi_direct' },
                    scannability: { type: 'object' },
                    svg: { type: 'string', description: 'Inline SVG markup encoding the `WIFI:` URI.' },
                  },
                },
              },
            },
            request_id: { type: 'string' },
          },
        },
        ImportRowResult: {
          type: 'object',
          properties: {
            row_number: { type: 'integer' },
            action: { type: 'string', enum: ['create', 'update', 'upsert', 'skip', 'error'] },
            status: { type: 'string', enum: ['pending', 'committed', 'failed'] },
            target_id: { type: ['string', 'null'] },
            errors: { type: 'array', items: { type: 'string' } },
          },
        },
        ImportJob: {
          type: 'object',
          required: ['id', 'kind', 'mode', 'status', 'total_rows'],
          properties: {
            id: { type: 'string' },
            kind: { type: 'string', example: 'dynamic_link' },
            mode: { type: 'string', enum: ['create', 'update', 'upsert'] },
            status: { type: 'string', enum: ['draft', 'pending', 'validated', 'running', 'completed', 'failed', 'reverted'] },
            total_rows: { type: 'integer' },
            created_count: { type: 'integer' },
            failed_count: { type: 'integer' },
            created_at: { type: 'string', format: 'date-time' },
            rows: { type: 'array', items: { $ref: '#/components/schemas/ImportRowResult' } },
          },
        },
        CustomDomain: {
          type: 'object',
          required: ['id', 'domain', 'status', 'verified', 'created_at'],
          properties: {
            id: { type: 'string' },
            domain: { type: 'string', example: 'go.brand.com' },
            status: { type: 'string', example: 'active' },
            verified: { type: 'boolean' },
            frozen_at: { type: ['string', 'null'], format: 'date-time' },
            created_at: { type: 'string', format: 'date-time' },
          },
        },
        WebhookEndpoint: {
          type: 'object',
          required: ['id', 'url', 'events', 'enabled'],
          properties: {
            id: { type: 'string' },
            url: { type: 'string', format: 'uri', description: 'Public HTTPS endpoint (SSRF-filtered & IP-pinned).' },
            description: { type: ['string', 'null'] },
            events: {
              type: 'array',
              items: { type: 'string', enum: [...SUPPORTED_WEBHOOK_EVENTS] },
            },
            enabled: { type: 'boolean' },
            consecutive_failures: { type: 'integer' },
            disabled_reason: { type: ['string', 'null'] },
            secret_overlap_ends_at: { type: ['string', 'null'], format: 'date-time', description: 'Populated during the 24h dual-signature overlap window after secret rotation.' },
            created_at: { type: 'string', format: 'date-time' },
          },
          example: WEBHOOK_EXAMPLE,
        },
        WebhookCreatedResponse: {
          type: 'object',
          description: 'Returns the newly created webhook endpoint and its one-time plaintext `signing_secret`.',
          required: ['data', 'request_id'],
          properties: {
            data: {
              type: 'object',
              required: ['id', 'url', 'events', 'enabled', 'signing_secret', 'signature_header'],
              properties: {
                id: { type: 'string' },
                url: { type: 'string', format: 'uri' },
                description: { type: ['string', 'null'], maxLength: 140 },
                events: { type: 'array', items: { type: 'string', enum: [...SUPPORTED_WEBHOOK_EVENTS, '*'] } },
                enabled: { type: 'boolean' },
                signing_secret: { type: 'string', description: 'Store securely — shown only once on creation or rotation.', example: 'whsec_9a8b7c6d5e4f3g2h1i0j' },
                signature_header: { type: 'string', example: 'DQR-Signature' },
              },
            },
            request_id: { type: 'string' },
          },
        },
        WebhookDelivery: {
          type: 'object',
          required: ['id', 'event_id', 'event_type', 'status', 'attempts', 'created_at'],
          properties: {
            id: { type: 'string' },
            event_id: { type: 'string' },
            event_type: { type: 'string' },
            status: { type: 'string', enum: ['delivered', 'failed', 'pending'] },
            attempts: { type: 'integer' },
            last_status_code: { type: ['integer', 'null'] },
            created_at: { type: 'string', format: 'date-time' },
          },
        },
        Proposal: {
          type: 'object',
          required: ['id', 'agent_id', 'title', 'summary', 'status'],
          properties: {
            id: { type: 'string' },
            agent_id: {
              type: 'string',
              enum: [
                'link_doctor',
                'campaign_analyst',
                'routing_designer',
                'page_builder',
                'import_mapper',
                'email_composer',
                'domain_setup',
                'wrapped_writer',
              ],
            },
            title: { type: 'string' },
            summary: { type: 'string' },
            status: { type: 'string', enum: ['pending', 'partially_applied', 'approved', 'applied', 'undone', 'rejected', 'expired'] },
            has_irreversible: { type: 'boolean' },
            expires_at: { type: 'string', format: 'date-time' },
            created_at: { type: 'string', format: 'date-time' },
          },
        },
        UsageResponse: {
          type: 'object',
          description: 'Authoritative workspace usage and plan limits (`null` always means unlimited, never a magic sentinel integer).',
          required: ['plan', 'environment', 'timezone', 'limits', 'grace', 'request_id'],
          properties: {
            plan: { type: 'string', enum: ['free', 'pro', 'plus', 'ultra'] },
            environment: { type: 'string', enum: ['live', 'sandbox'] },
            timezone: { type: 'string', example: 'Africa/Lagos' },
            limits: {
              type: 'object',
              properties: {
                links: { type: 'object', properties: { used: { type: 'integer' }, limit: { type: ['integer', 'null'] } } },
                scans_monthly: { type: 'object', properties: { used: { type: 'integer' }, limit: { type: ['integer', 'null'] } } },
                aliases_per_link: { type: 'object', properties: { limit: { type: ['integer', 'null'] } } },
                routing_time_slots: { type: 'object', properties: { limit: { type: ['integer', 'null'] } } },
                pages_live: { type: 'object', properties: { used: { type: 'integer' }, limit: { type: ['integer', 'null'] } } },
                custom_domains: { type: 'object', properties: { used: { type: 'integer' }, limit: { type: ['integer', 'null'] } } },
                workspace_seats: { type: 'object', properties: { used: { type: 'integer' }, limit: { type: ['integer', 'null'] } } },
                analytics_range_days: { type: 'object', properties: { limit: { type: ['integer', 'null'] } } },
                ai_budget_monthly: {
                  type: 'object',
                  properties: {
                    used_usd: { type: 'number' },
                    limit_usd: { type: 'number' },
                    remaining_usd: { type: 'number' },
                  },
                },
              },
            },
            grace: {
              type: ['object', 'null'],
              properties: {
                id: { type: 'string' },
                from_plan: { type: 'string' },
                to_plan: { type: 'string' },
                reason: { type: 'string' },
                grace_ends_at: { type: 'string', format: 'date-time' },
                retention_ends_at: { type: 'string', format: 'date-time' },
              },
            },
            request_id: { type: 'string' },
          },
          example: {
            plan: 'plus',
            environment: 'live',
            timezone: 'Africa/Lagos',
            limits: {
              links: { used: 42, limit: null },
              scans_monthly: { used: 18204, limit: null },
              aliases_per_link: { limit: 10 },
              routing_time_slots: { limit: 12 },
              pages_live: { used: 3, limit: 15 },
              custom_domains: { used: 1, limit: 3 },
              workspace_seats: { used: 2, limit: 5 },
              analytics_range_days: { limit: 365 },
              ai_budget_monthly: { used_usd: 1.42, limit_usd: 5, remaining_usd: 3.58 },
            },
            grace: null,
            request_id: 'req_a1b2c3d4',
          },
        },
      },
    },
    security: [{ bearerAuth: [] }],
    paths: {
      '/openapi.json': {
        get: {
          tags: ['Meta & Spec'],
          summary: 'OpenAPI 3.1.0 specification (public)',
          description: 'Returns the live OpenAPI 3.1.0 specification document describing every REST API v1 path, schema, authentication requirement, and RFC 9457 error payload. No authentication header is required. Pass `?download=1` to trigger a file attachment download.',
          operationId: 'getOpenApiSpec',
          security: [],
          'x-required-scopes': [],
          parameters: [
            {
              name: 'raw',
              in: 'query',
              required: false,
              schema: { type: 'string', enum: ['1'], example: '1' },
              description: 'Optional flag requesting raw JSON formatting.',
            },
            {
              name: 'download',
              in: 'query',
              required: false,
              schema: { type: 'string', enum: ['1'], example: '1' },
              description: 'Optional flag returning `Content-Disposition: attachment; filename="dynamicqr-openapi.json"`.',
            },
          ],
          responses: {
            '200': jsonResponse('OpenAPI 3.1.0 specification JSON document', { $ref: '#/components/schemas/OpenApiDocument' }, {
              openapi: '3.1.0',
              info: { title: 'DynamicQR Public REST API', version: '1.3.0' },
              servers: [{ url: `${origin}/api/v1` }],
              paths: { '/me': { get: { operationId: 'getMe' } } },
            }),
          },
        },
      },
      '/me': {
        get: {
          tags: ['Auth & Account'],
          summary: 'Inspect authenticated workspace actor and scopes',
          description: 'Verify your Bearer API key or OAuth token and inspect the resolved workspace, plan tier, active environment (`live` or `sandbox`), role, and exact scope list.',
          operationId: 'getMe',
          'x-required-scopes': [],
          responses: {
            '200': jsonResponse(
              'Authenticated actor context',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: { $ref: '#/components/schemas/ActorContext' },
                  request_id: { type: 'string' },
                },
              },
              {
                data: {
                  user_id: 'usr_01j8k2m3n4p5',
                  workspace_id: 'ws_01j8k2m3n4p5',
                  tier: 'plus',
                  role: 'owner',
                  auth_type: 'api_key',
                  environment: 'live',
                  scopes: ['links:read', 'links:write', 'analytics:read'],
                },
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/links': {
        get: {
          tags: ['Links & QR'],
          summary: 'List workspace links (environment-isolated)',
          description: 'Returns non-archived dynamic links for the active workspace and environment (`live` or `sandbox`), ordered newest first with keyset cursor pagination.',
          operationId: 'listLinks',
          'x-required-scopes': ['links:read'],
          parameters: [
            {
              name: 'limit',
              in: 'query',
              required: false,
              schema: { type: 'integer', minimum: 1, maximum: 100, default: 50, example: 25 },
              description: 'Maximum number of links to return per page (1–100, default 50).',
            },
            {
              name: 'cursor',
              in: 'query',
              required: false,
              schema: { type: 'string' },
              description: 'Opaque pagination cursor from a previous `next_cursor` field.',
            },
          ],
          responses: {
            '200': jsonResponse(
              'Paginated list of workspace links',
              { $ref: '#/components/schemas/LinkListResponse' },
              {
                data: [LINK_EXAMPLE],
                next_cursor: null,
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
          },
        },
        post: {
          tags: ['Links & QR'],
          summary: 'Create a dynamic short link and QR code',
          description: 'Creates a live or sandbox short link, assigns a short code (or validates your custom `back_half` on Pro+), evaluates default QR scannability, persists `Idempotency-Key` replays for 24h (`X-Idempotent-Replay: true`), and emits `link.created` webhooks in live mode. Note: `POST /links` returns the created link object at the top level rather than inside a `data` envelope.',
          operationId: 'createLink',
          'x-required-scopes': ['links:write'],
          parameters: [IDEMPOTENCY_HEADER],
          requestBody: jsonBody(
            'Destination URL and optional metadata for the new short link.',
            {
              type: 'object',
              required: ['destination'],
              properties: {
                destination: { type: 'string', format: 'uri', description: 'Valid `http://` or `https://` target URL.' },
                title: { type: 'string', maxLength: 80, description: 'Optional human-readable label.' },
                back_half: { type: 'string', description: 'Optional custom slug (requires Pro+).' },
                qr_style: { $ref: '#/components/schemas/QrStyle', description: 'Optional QR color/gradient/shape/logo customization validated before link creation.' },
              },
            },
            {
              destination: 'https://example.com/launch',
              title: 'Spring Launch QR',
              back_half: 'spring26',
              qr_style: {
                fg: '#007A52',
                bg: '#FFFFFF',
                eye_frame_color: '#11140F',
                dot_shape: 'rounded',
              },
            }
          ),
          responses: {
            '201': jsonResponse(
              'Created link with signed embeddable QR image URLs and scan check',
              { $ref: '#/components/schemas/LinkCreatedResponse' },
              {
                id: 'cm4x9a1b2c3d4e5f6g7h8i9j',
                title: 'Spring Launch QR',
                kind: 'qr_code',
                status: 'active',
                code: 'spring26',
                short_url: `${origin}/spring26`,
                destination: 'https://example.com/launch',
                qr: {
                  payload: `${origin}/spring26`,
                  image_url: `${origin}/api/v1/qr/spring26.png?v=1&sig=signed_token`,
                  svg_url: `${origin}/api/v1/qr/spring26.svg?v=1&sig=signed_token`,
                  png_url: `${origin}/api/v1/qr/spring26.png?v=1&sig=signed_token`,
                  pdf_url: `${origin}/api/v1/qr/spring26.pdf?v=1&sig=signed_token`,
                  api_url: `${origin}/api/v1/links/cm4x9a1b2c3d4e5f6g7h8i9j/qr`,
                  style: { fg: '#007A52', bg: '#FFFFFF', eye_frame_color: '#11140F', eye_ball_color: null, gradient: null, dot_shape: 'rounded-square', eye_frame: 'square', eye_ball: 'square', ecc: 'M', margin_modules: 4, logo_size_pct: 0, logo_url: null },
                  scan_check: { decodes: true, score: 100, grade: 'excellent', contrast_ratio: 5.31, issues: [] },
                },
                version: 1,
                created_at: '2026-04-01T09:15:00.000Z',
                updated_at: '2026-04-01T09:15:00.000Z',
                request_id: 'req_a1b2c3d4',
              }
            ),
            '402': problemResponseSpec('Active link quota reached for your workspace plan', 'limit_reached', 'Link limit reached', 402, 'Your free plan includes 5 active links.', origin),
            '409': problemResponseSpec('Custom back-half is already taken or Idempotency-Key reused with a different payload', 'slug_unavailable', 'Conflict', 409, 'The code "spring26" is already in use, or Idempotency-Key was reused with a different request body.', origin),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/links/{id}': {
        get: {
          tags: ['Links & QR'],
          summary: 'Get link with bare integer ETag',
          description: 'Returns full link details including UTM tracking, OpenGraph metadata, notes, tags, and an `ETag` header containing the bare integer version (e.g. `"2"`) for safe concurrent updates.',
          operationId: 'getLink',
          'x-required-scopes': ['links:read'],
          parameters: [ID_PARAM],
          responses: {
            '200': jsonResponse(
              'Link detail',
              { $ref: '#/components/schemas/LinkEnvelope' },
              { data: LINK_EXAMPLE, request_id: 'req_a1b2c3d4' },
              ETAG_HEADER_SPEC
            ),
            ...ERROR_RESPONSES,
          },
        },
        patch: {
          tags: ['Links & QR'],
          summary: 'Update link with If-Match optimistic concurrency',
          description: 'Updates any subset of destination URL, title, status, `short_code` (previous code is atomically preserved as a `LinkAlias`), `tracking` (UTM params, conflictPolicy, OpenGraph metadata), `notes`, or `tags`. Send `If-Match: "<version>"` to guard against concurrent overwrites.',
          operationId: 'updateLink',
          'x-required-scopes': ['links:write'],
          parameters: [ID_PARAM, IF_MATCH_HEADER],
          requestBody: jsonBody(
            'Partial link fields to update.',
            {
              type: 'object',
              properties: {
                destination: { type: 'string', format: 'uri', description: 'New destination URL.' },
                title: { type: 'string', maxLength: 80, description: 'Updated human-readable label.' },
                short_code: { type: 'string', description: 'Rename the short code. The previous short code is retained as an active redirect alias.' },
                status: { type: 'string', enum: ['active', 'paused'], description: 'Pause or resume redirecting.' },
                tracking: { oneOf: [{ $ref: '#/components/schemas/LinkTracking' }, { type: 'null' }], description: 'Set to `null` to clear all UTM and OG metadata.' },
                qr_style: { oneOf: [{ $ref: '#/components/schemas/QrStyle' }, { type: 'null' }], description: 'Update QR colors/gradient/shapes/logo or set to `null` to reset to defaults.' },
                notes: { type: ['string', 'null'], maxLength: 500, description: 'Internal team notes (max 500 chars).' },
                tags: { type: 'array', maxItems: 12, items: { type: 'string', maxLength: 32 }, description: 'Up to 12 deduplicated tags.' },
              },
            },
            {
              destination: 'https://example.com/summer-sale',
              title: 'Summer Sale QR',
              short_code: 'summer26',
              status: 'active',
              tracking: {
                params: { source: 'flyer', medium: 'qr', campaign: 'summer_2026' },
                conflictPolicy: 'keep_existing',
                og: { title: 'Summer Sale', description: 'Up to 40% off storewide.', image: 'https://example.com/og-summer.png' },
              },
              notes: 'Updated creative for July rollout.',
              tags: ['summer', 'print'],
            },
            false
          ),
          responses: {
            '200': jsonResponse(
              'Updated link',
              { $ref: '#/components/schemas/LinkEnvelope' },
              { data: { ...LINK_EXAMPLE, version: 3 }, request_id: 'req_a1b2c3d4' },
              ETAG_HEADER_SPEC
            ),
            '409': problemResponseSpec('Requested short code is already in use', 'slug_unavailable', 'Short code already taken', 409, '"/summer26" is already in use. Please choose another short code.', origin),
            '412': problemResponseSpec('Stale If-Match ETag version', 'stale_version', 'Version conflict', 412, 'Expected version "2", received "1".', origin),
            ...ERROR_RESPONSES,
          },
        },
        delete: {
          tags: ['Links & QR'],
          summary: 'Archive a link',
          description: 'Soft-archives the link, disables redirecting, and emits a `link.deleted` webhook in live mode.',
          operationId: 'deleteLink',
          'x-required-scopes': ['links:delete'],
          parameters: [ID_PARAM],
          responses: {
            '200': jsonResponse(
              'Link archived',
              {
                type: 'object',
                required: ['deleted', 'id', 'request_id'],
                properties: {
                  deleted: { type: 'boolean', example: true },
                  id: { type: 'string' },
                  request_id: { type: 'string' },
                },
              },
              { deleted: true, id: 'cm4x9a1b2c3d4e5f6g7h8i9j', request_id: 'req_a1b2c3d4' }
            ),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/links/{id}/archive': {
        post: {
          tags: ['Links & QR'],
          summary: 'Archive a link explicitly',
          description: 'Explicit POST endpoint to soft-archive a link and increment its version.',
          operationId: 'archiveLink',
          'x-required-scopes': ['links:delete'],
          parameters: [ID_PARAM],
          responses: {
            '200': jsonResponse(
              'Archived link confirmation',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: {
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      archived: { type: 'boolean', example: true },
                      version: { type: 'integer' },
                    },
                  },
                  request_id: { type: 'string' },
                },
              },
              { data: { id: 'cm4x9a1b2c3d4e5f6g7h8i9j', archived: true, version: 3 }, request_id: 'req_a1b2c3d4' }
            ),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/qr/presets': {
        get: {
          tags: ['Links & QR'],
          summary: 'List QR studio presets, shapes, eyes, and frames (public)',
          description: 'Returns all 10 curated QR studio presets, 22 body module shapes, 15 eye frames, 18 eye balls, 5 branded CTA frame styles, gradient modes, and tier rules.',
          operationId: 'listQrPresets',
          security: [],
          responses: {
            '200': jsonResponse('QR studio catalog', { type: 'object' }),
          },
        },
      },
      '/qr/render': {
        post: {
          tags: ['Links & QR'],
          summary: 'Render a styled QR code on demand (zero persistence)',
          description: 'Renders any URL/Wi-Fi/vCard/text payload directly as 300/600-DPI PNG (`pHYs` chunk, Free+), base64 `data_url` (Free+), print-sheet PDF (Plus+, `qr_export_svg_pdf`; multi-up/crop marks/bleed require Pro+, `qr_export_print_sheets`), SVG/EPS vectors (Plus+, `qr_export_svg_pdf`), or JSON diagnostics + `allowed_formats` + `print_spec` without creating a database link.',
          operationId: 'renderQrPreview',
          'x-required-scopes': ['links:read'],
          requestBody: jsonBody(
            'QR payload, styling, and physical print configuration.',
            {
              type: 'object',
              required: ['value'],
              properties: {
                value: { type: 'string', maxLength: 1000, example: 'https://example.com/menu' },
                format: { type: 'string', enum: ['json', 'data_url', 'svg', 'png', 'pdf', 'eps'], default: 'json' },
                size: { type: 'integer', minimum: 256, maximum: 2048, default: 1024 },
                preset: { type: 'string', example: 'emerald-editorial' },
                auto_fix: { type: 'boolean', default: false },
                title: { type: 'string', maxLength: 80 },
                caption: { type: 'string', maxLength: 120 },
                short_url_label: { type: 'string', maxLength: 60 },
                dpi: { type: 'integer', minimum: 72, maximum: 1200, default: 300 },
                print_width_mm: { type: 'number', minimum: 10, maximum: 1000, default: 80 },
                paper_size: { type: 'string', enum: ['square', 'a4', 'letter', 'a5', 'a6', 'business-card'], default: 'square' },
                print_layout: { type: 'string', enum: ['single', 'grid-2x2', 'grid-3x3', 'table-tent', 'sticker-sheet', 'business-card'], default: 'single' },
                crop_marks: { type: 'boolean', default: false },
                cut_lines: { type: 'boolean', default: false },
                bleed_mm: { type: 'number', minimum: 0, maximum: 10, default: 0 },
                qr_style: { $ref: '#/components/schemas/QrStyle' },
              },
            },
            { value: 'https://example.com/menu', format: 'pdf', preset: 'emerald-editorial', dpi: 300, print_width_mm: 80, paper_size: 'a4', print_layout: 'table-tent', crop_marks: true, bleed_mm: 3, title: 'Table 12 Menu', caption: 'Scan to browse daily specials' }
          ),
          responses: {
            '200': { description: 'Rendered QR image bytes or JSON data URI + scan_check diagnostics.' },
            ...ERROR_RESPONSES,
          },
        },
      },
      '/qr/batch': {
        post: {
          tags: ['Links & QR'],
          summary: 'Batch generate signed QR image URLs for up to 25 links',
          description: 'Returns signed PNG/SVG/PDF/EPS embed URLs, scannability diagnostics, `allowed_formats`, and optional inline SVGs (Plus+, `qr_export_svg_pdf`) for up to 25 workspace links in one request. Applying a shared `preset` or `qr_style` override across batch exports requires Ultra (`qr_export_bulk_styled`).',
          operationId: 'batchQrLinks',
          'x-required-scopes': ['links:read'],
          requestBody: jsonBody(
            'Link IDs and optional shared QR preset/style.',
            {
              type: 'object',
              required: ['link_ids'],
              properties: {
                link_ids: { type: 'array', minItems: 1, maxItems: 25, items: { type: 'string' } },
                preset: { type: 'string' },
                qr_style: { $ref: '#/components/schemas/QrStyle' },
                auto_fix: { type: 'boolean', default: false },
                include_svg: { type: 'boolean', default: false },
                size: { type: 'integer', minimum: 256, maximum: 2048, default: 1024 },
              },
            },
            { link_ids: ['cm4x9a1b2c3d4e5f6g7h8i9j'], preset: 'ocean-gradient', include_svg: false }
          ),
          responses: {
            '200': jsonResponse('Batch QR results', { type: 'object' }),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/qr/{file}': {
        get: {
          tags: ['Links & QR'],
          summary: 'Public signed QR image link (PNG, SVG, PDF, JSON)',
          description: 'Directly embeddable QR image URL (no `Authorization` header required) issued via `qr.image_url`, `qr.svg_url`, `qr.png_url`, `qr.pdf_url`, and `qr.eps_url` for published live links. Enforces the link owner tenant tier (`qr_export_png_300dpi` Free+, `qr_custom_color` Free+, `qr_logo_shapes_frames` & `qr_export_print_sheets` Pro+, `qr_export_svg_pdf` for SVG/PDF/EPS Plus+). Supports `?preset=`, color/gradient/shape/frame overrides, `?download=1`, `?auto_fix=1`, `ETag`/`If-None-Match` 304 caching, and live `X-DQR-Scan-Score`/`X-DQR-Scan-Grade`/`X-DQR-Contrast-Ratio` headers.',
          operationId: 'getPublicSignedQrImage',
          security: [],
          parameters: [
            { name: 'file', in: 'path', required: true, schema: { type: 'string', example: 'spring26.png' }, description: 'Short code with `.png`, `.svg`, `.pdf`, `.eps`, or `.json` extension.' },
            { name: 'sig', in: 'query', required: true, schema: { type: 'string' }, description: 'HMAC signature issued by DynamicQR for this link.' },
            { name: 'preset', in: 'query', required: false, schema: { type: 'string', example: 'emerald-editorial' }, description: 'Apply any studio preset ID from `/qr/presets`.' },
            { name: 'fg', in: 'query', required: false, schema: { type: 'string', example: '007A52' }, description: 'Optional foreground color override (`#RRGGBB` or bare 6-hex).' },
            { name: 'bg', in: 'query', required: false, schema: { type: 'string', example: 'FFFFFF' }, description: 'Optional background color override (`#RRGGBB`, bare 6-hex, or `transparent`).' },
            { name: 'gradient', in: 'query', required: false, schema: { type: 'string', example: '0F766E,1D4ED8' }, description: 'Optional comma-separated 2-stop gradient.' },
            { name: 'gradient_type', in: 'query', required: false, schema: { type: 'string', enum: ['linear', 'radial'] } },
            { name: 'gradient_angle', in: 'query', required: false, schema: { type: 'integer', minimum: 0, maximum: 359 } },
            { name: 'eye_frame_color', in: 'query', required: false, schema: { type: 'string' } },
            { name: 'eye_ball_color', in: 'query', required: false, schema: { type: 'string' } },
            { name: 'dot_shape', in: 'query', required: false, schema: { type: 'string' } },
            { name: 'eye_frame', in: 'query', required: false, schema: { type: 'string' } },
            { name: 'eye_ball', in: 'query', required: false, schema: { type: 'string' } },
            { name: 'logo_crop', in: 'query', required: false, schema: { type: 'string', enum: ['square', 'rounded', 'circle'] } },
            { name: 'logo_padding_pct', in: 'query', required: false, schema: { type: 'integer', minimum: 0, maximum: 25 } },
            { name: 'logo_bg_color', in: 'query', required: false, schema: { type: 'string', example: 'FFFFFF' } },
            { name: 'corner_radius_pct', in: 'query', required: false, schema: { type: 'integer', minimum: 0, maximum: 25 } },
            { name: 'border_color', in: 'query', required: false, schema: { type: 'string', example: '11140F' } },
            { name: 'border_width_pct', in: 'query', required: false, schema: { type: 'number', minimum: 0, maximum: 6 } },
            { name: 'show_short_url', in: 'query', required: false, schema: { type: 'boolean' } },
            { name: 'frame', in: 'query', required: false, schema: { type: 'string', enum: ['none', 'bottom-label', 'top-label', 'card-badge', 'floating-pill'] } },
            { name: 'frame_label', in: 'query', required: false, schema: { type: 'string', example: 'SCAN ME' } },
            { name: 'frame_color', in: 'query', required: false, schema: { type: 'string', example: '006B47' } },
            { name: 'frame_text_color', in: 'query', required: false, schema: { type: 'string', example: 'FFFFFF' } },
            { name: 'ecc', in: 'query', required: false, schema: { type: 'string', enum: ['L', 'M', 'Q', 'H'] } },
            { name: 'margin', in: 'query', required: false, schema: { type: 'integer', minimum: 0, maximum: 12 } },
            { name: 'size', in: 'query', required: false, schema: { type: 'integer', minimum: 256, maximum: 2048, default: 1024 } },
            { name: 'dpi', in: 'query', required: false, schema: { type: 'integer', minimum: 72, maximum: 1200, default: 300 }, description: 'Embedded PNG `pHYs` DPI metadata.' },
            { name: 'print_width_mm', in: 'query', required: false, schema: { type: 'number', minimum: 10, maximum: 1000, default: 80 }, description: 'Physical width in millimeters (sets SVG `mm` & EPS BoundingBox).' },
            { name: 'paper_size', in: 'query', required: false, schema: { type: 'string', enum: ['square', 'a4', 'letter', 'a5', 'a6', 'business-card'] } },
            { name: 'print_layout', in: 'query', required: false, schema: { type: 'string', enum: ['single', 'grid-2x2', 'grid-3x3', 'table-tent', 'sticker-sheet', 'business-card'] } },
            { name: 'crop_marks', in: 'query', required: false, schema: { type: 'boolean' } },
            { name: 'cut_lines', in: 'query', required: false, schema: { type: 'boolean' } },
            { name: 'bleed_mm', in: 'query', required: false, schema: { type: 'number', minimum: 0, maximum: 10 } },
            { name: 'title', in: 'query', required: false, schema: { type: 'string' }, description: 'Optional poster header title for PDF renders.' },
            { name: 'caption', in: 'query', required: false, schema: { type: 'string' }, description: 'Optional poster footer caption for PDF renders.' },
            { name: 'download', in: 'query', required: false, schema: { type: 'boolean' }, description: 'Set to `1` for `Content-Disposition: attachment`.' },
            { name: 'auto_fix', in: 'query', required: false, schema: { type: 'boolean' }, description: 'Set to `1` to automatically repair low contrast/quiet-zone issues.' },
          ],
          responses: {
            '200': {
              description: 'Rendered QR image bytes (PNG, SVG, PDF, or EPS).',
              content: {
                'image/png': { schema: { type: 'string', format: 'binary' } },
                'image/svg+xml': { schema: { type: 'string' } },
                'application/pdf': { schema: { type: 'string', format: 'binary' } },
                'application/postscript': { schema: { type: 'string', format: 'binary' } },
              },
            },
            ...ERROR_RESPONSES,
          },
        },
      },
      '/links/{id}/qr': {
        get: {
          tags: ['Links & QR'],
          summary: 'Render styled QR (SVG, PNG, PDF) or JSON metadata',
          description: 'Renders the link QR code with its saved styling as SVG (`format=svg`, default), PNG (`format=png`), PDF (`format=pdf`), or returns JSON metadata with signed embed URLs (`format=json`). Accepts on-the-fly color, gradient, eye, shape, margin, ECC, and size query overrides.',
          operationId: 'renderLinkQr',
          'x-required-scopes': ['links:read'],
          parameters: [
            ID_PARAM,
            {
              name: 'format',
              in: 'query',
              required: false,
              schema: { type: 'string', enum: ['svg', 'png', 'pdf', 'eps', 'json'], default: 'svg', example: 'png' },
              description: 'Choose `svg`, `png`, `pdf`, `eps` for rendered bytes, or `json` for metadata, signed URLs, and `print_spec`.',
            },
            { name: 'size', in: 'query', required: false, schema: { type: 'integer', minimum: 256, maximum: 2048, default: 1024 } },
            { name: 'dpi', in: 'query', required: false, schema: { type: 'integer', minimum: 72, maximum: 1200, default: 300 } },
            { name: 'print_width_mm', in: 'query', required: false, schema: { type: 'number', minimum: 10, maximum: 1000, default: 80 } },
            { name: 'paper_size', in: 'query', required: false, schema: { type: 'string', enum: ['square', 'a4', 'letter', 'a5', 'a6', 'business-card'] } },
            { name: 'print_layout', in: 'query', required: false, schema: { type: 'string', enum: ['single', 'grid-2x2', 'grid-3x3', 'table-tent', 'sticker-sheet', 'business-card'] } },
            { name: 'crop_marks', in: 'query', required: false, schema: { type: 'boolean' } },
            { name: 'cut_lines', in: 'query', required: false, schema: { type: 'boolean' } },
            { name: 'bleed_mm', in: 'query', required: false, schema: { type: 'number', minimum: 0, maximum: 10 } },
            { name: 'corner_radius_pct', in: 'query', required: false, schema: { type: 'integer', minimum: 0, maximum: 25 } },
            { name: 'border_color', in: 'query', required: false, schema: { type: 'string' } },
            { name: 'border_width_pct', in: 'query', required: false, schema: { type: 'number', minimum: 0, maximum: 6 } },
            { name: 'show_short_url', in: 'query', required: false, schema: { type: 'boolean' } },
            { name: 'fg', in: 'query', required: false, schema: { type: 'string', example: '007A52' } },
            { name: 'bg', in: 'query', required: false, schema: { type: 'string', example: 'FFFFFF' } },
            { name: 'gradient', in: 'query', required: false, schema: { type: 'string', example: '007A52,0EA5E9' } },
            { name: 'eye_frame_color', in: 'query', required: false, schema: { type: 'string' } },
            { name: 'eye_ball_color', in: 'query', required: false, schema: { type: 'string' } },
            { name: 'dot_shape', in: 'query', required: false, schema: { type: 'string' } },
            { name: 'eye_frame', in: 'query', required: false, schema: { type: 'string' } },
            { name: 'eye_ball', in: 'query', required: false, schema: { type: 'string' } },
            { name: 'ecc', in: 'query', required: false, schema: { type: 'string', enum: ['L', 'M', 'Q', 'H'] } },
            { name: 'margin', in: 'query', required: false, schema: { type: 'integer', minimum: 0, maximum: 12 } },
          ],
          responses: {
            '200': {
              description: 'SVG/PNG/PDF QR bytes or JSON QR metadata with signed embed URLs',
              headers: {
                ETag: { description: 'Quoted link version integer.', schema: { type: 'string', example: '"2"' } },
                'X-DQR-Payload': { description: 'Encoded short URL.', schema: { type: 'string', example: `${origin}/spring26` } },
                'X-DQR-Scan-Check': { description: 'Scannability grade (`excellent`, `good`, `risky`).', schema: { type: 'string', example: 'excellent' } },
              },
              content: {
                'image/svg+xml': {
                  schema: { type: 'string', description: 'UTF-8 SVG QR markup.' },
                  example: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 33 33">...</svg>',
                },
                'image/png': {
                  schema: { type: 'string', format: 'binary' },
                },
                'application/pdf': {
                  schema: { type: 'string', format: 'binary' },
                },
                'application/postscript': {
                  schema: { type: 'string', format: 'binary' },
                },
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['data', 'request_id'],
                    properties: {
                      data: { $ref: '#/components/schemas/QrMetadata' },
                      request_id: { type: 'string' },
                    },
                  },
                  example: {
                    data: {
                      link_id: 'cm4x9a1b2c3d4e5f6g7h8i9j',
                      payload: `${origin}/spring26`,
                      image_url: `${origin}/api/v1/qr/spring26.png?v=2&sig=signed_token`,
                      svg_url: `${origin}/api/v1/qr/spring26.svg?v=2&sig=signed_token`,
                      png_url: `${origin}/api/v1/qr/spring26.png?v=2&sig=signed_token`,
                      pdf_url: `${origin}/api/v1/qr/spring26.pdf?v=2&sig=signed_token`,
                      eps_url: `${origin}/api/v1/qr/spring26.eps?v=2&sig=signed_token`,
                      api_url: `${origin}/api/v1/links/cm4x9a1b2c3d4e5f6g7h8i9j/qr`,
                      qr_style: { fg: '#11140F', bg: '#FFFFFF', eye_frame_color: null, eye_ball_color: null, gradient: null, dot_shape: 'square', eye_frame: 'square', eye_ball: 'square', ecc: 'M', margin_modules: 4, logo_size_pct: 0, logo_url: null },
                      scan_check: { decodes: true, score: 100, grade: 'excellent', contrast_ratio: 19.3, issues: [] },
                      print_spec: { dpi: 300, size_px: 1024, physical_width_mm: 80, physical_height_mm: 80, is_print_ready: true, warnings: [] },
                    },
                    request_id: 'req_a1b2c3d4',
                  },
                },
              },
            },
            ...ERROR_RESPONSES,
          },
        },
      },
      '/links/{id}/qr-style': {
        put: {
          tags: ['Links & QR'],
          summary: 'Update saved QR styling with scannability validation',
          description: 'Persists custom colors/gradients/borders (Free+, `qr_custom_color`), eye colors, module/eye shapes, CTA frames & logos (Pro+, `qr_logo_shapes_frames`), and quiet zone after verifying contrast and scannability (minimum score 65). Automatically elevates ECC to `H` when a logo is configured.',
          operationId: 'updateLinkQrStyle',
          'x-required-scopes': ['links:write'],
          parameters: [ID_PARAM],
          requestBody: jsonBody(
            'QR style configuration.',
            { $ref: '#/components/schemas/QrStyle' },
            {
              fg: '#007A52',
              bg: '#FFFFFF',
              dot_shape: 'rounded',
              eye_frame: 'rounded',
              eye_ball: 'dots',
              ecc: 'M',
              margin_modules: 4,
              logo_size_pct: 0,
            }
          ),
          responses: {
            '200': jsonResponse(
              'Updated QR style and scannability evaluation',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: {
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      qr_style: { type: 'object' },
                      scan_check: { type: 'object' },
                      version: { type: 'integer' },
                    },
                  },
                  request_id: { type: 'string' },
                },
              },
              {
                data: {
                  id: 'cm4x9a1b2c3d4e5f6g7h8i9j',
                  qr_style: { fgColor: '#007A52', bgColor: '#FFFFFF', dotShape: 'rounded', eyeFrame: 'rounded', eyeBall: 'dots', ecc: 'M', marginModules: 4, logoSizePct: 0 },
                  scan_check: { score: 92, grade: 'excellent', contrastRatio: 5.4, issues: [] },
                  version: 3,
                },
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
            '422': problemResponseSpec('QR style failed contrast, quiet zone, or logo coverage check', 'qr_not_scannable', 'QR style failed scannability check', 422, 'Insufficient contrast ratio between foreground and background.', origin),
          },
        },
      },
      '/links/{id}/aliases': {
        get: {
          tags: ['Routing & Aliases'],
          summary: 'List preserved back-half aliases',
          description: 'Lists every alternate back-half slug that permanently redirects to this link.',
          operationId: 'listLinkAliases',
          'x-required-scopes': ['links:read'],
          parameters: [ID_PARAM],
          responses: {
            '200': jsonResponse(
              'Link aliases',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: { type: 'array', items: { $ref: '#/components/schemas/LinkAlias' } },
                  request_id: { type: 'string' },
                },
              },
              {
                data: [{ id: 'al_01j8k2m3', code: 'old-spring', created_at: '2026-04-05T10:12:00.000Z' }],
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
          },
        },
        post: {
          tags: ['Routing & Aliases'],
          summary: 'Attach an additional back-half alias',
          description: 'Attaches a new custom back-half alias pointing to the link. Requires Pro+ and enforces `aliases_per_link` quotas.',
          operationId: 'createLinkAlias',
          'x-required-scopes': ['links:write'],
          parameters: [ID_PARAM],
          requestBody: jsonBody(
            'New alias short code.',
            {
              type: 'object',
              required: ['code'],
              properties: {
                code: { type: 'string', description: 'Unique back-half slug.' },
              },
            },
            { code: 'spring-vip' }
          ),
          responses: {
            '201': jsonResponse(
              'Created alias',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: { $ref: '#/components/schemas/LinkAlias' },
                  request_id: { type: 'string' },
                },
              },
              { data: { id: 'al_01j8k2m4', code: 'spring-vip', created_at: '2026-04-12T08:00:00.000Z' }, request_id: 'req_a1b2c3d4' }
            ),
            '402': problemResponseSpec('Per-link alias quota exceeded', 'limit_reached', 'Alias limit reached for this link', 402, 'Maximum aliases reached for this link.', origin),
            '409': problemResponseSpec('Alias already taken', 'slug_unavailable', 'Alias already exists', 409, 'Alias "spring-vip" is already taken.', origin),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/links/{id}/rules': {
        get: {
          tags: ['Routing & Aliases'],
          summary: 'List conditional routing rules',
          description: 'Returns priority-ordered conditional routing rules configured on the link.',
          operationId: 'listRoutingRules',
          'x-required-scopes': ['links:read'],
          parameters: [ID_PARAM],
          responses: {
            '200': jsonResponse(
              'Ordered routing rules',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: { type: 'array', items: { $ref: '#/components/schemas/RoutingRule' } },
                  request_id: { type: 'string' },
                },
              },
              {
                data: [
                  {
                    id: 'rr_01j8k2m3',
                    priority: 1,
                    label: 'iOS App Store',
                    conditions: { device: 'ios' },
                    destination: 'https://apps.apple.com/app/example',
                  },
                ],
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
          },
        },
        put: {
          tags: ['Routing & Aliases'],
          summary: 'Replace ordered conditional routing rules',
          description: 'Atomically replaces up to 25 priority-ordered routing rules on the link. Checks plan entitlements for time-slot limits, device/OS routing (Plus+), geo/country routing (Plus+), day-of-week scheduling (Pro+), and custom timezones (Plus+).',
          operationId: 'replaceRoutingRules',
          'x-required-scopes': ['links:write'],
          parameters: [ID_PARAM],
          requestBody: jsonBody(
            'Full ordered array of routing rules to replace existing rules.',
            {
              type: 'object',
              required: ['rules'],
              properties: {
                rules: {
                  type: 'array',
                  maxItems: 25,
                  items: {
                    type: 'object',
                    required: ['destination'],
                    properties: {
                      priority: { type: 'integer', description: 'Lower numbers match first.' },
                      label: { type: 'string', maxLength: 80 },
                      conditions: { type: 'object', description: 'Optional criteria: `device`, `os`, `country`, `startHour`, `endHour`, `days`, `timezone`.' },
                      destination: { type: 'string', format: 'uri' },
                    },
                  },
                },
              },
            },
            {
              rules: [
                { priority: 1, label: 'iOS App Store', conditions: { device: 'ios' }, destination: 'https://apps.apple.com/app/example' },
                { priority: 2, label: 'Android Play Store', conditions: { device: 'android' }, destination: 'https://play.google.com/store/apps/details?id=com.example' },
              ],
            }
          ),
          responses: {
            '200': jsonResponse(
              'Saved routing rules',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: { type: 'array', items: { $ref: '#/components/schemas/RoutingRule' } },
                  request_id: { type: 'string' },
                },
              },
              {
                data: [
                  { id: 'rr_01', priority: 1, label: 'iOS App Store', conditions: { device: 'ios' }, destination: 'https://apps.apple.com/app/example' },
                  { id: 'rr_02', priority: 2, label: 'Android Play Store', conditions: { device: 'android' }, destination: 'https://play.google.com/store/apps/details?id=com.example' },
                ],
                request_id: 'req_a1b2c3d4',
              }
            ),
            '402': problemResponseSpec('Time-slot routing limit exceeded', 'limit_reached', 'Time-slot routing limit exceeded', 402, 'Your plan allows up to 2 time-slot routing rule(s) per link.', origin),
            ...ERROR_RESPONSES,
          },
        },
        post: {
          tags: ['Routing & Aliases'],
          summary: 'Simulate routing rule evaluation',
          description: 'Dry-runs the link’s active routing rules for a simulated visitor device, hour, and ISO country code without recording a scan.',
          operationId: 'simulateRoutingRules',
          'x-required-scopes': ['links:read'],
          parameters: [ID_PARAM],
          requestBody: jsonBody(
            'Simulated visitor context.',
            {
              type: 'object',
              properties: {
                device: { type: 'string', enum: ['ios', 'android', 'desktop'], default: 'ios' },
                hour: { type: 'integer', minimum: 0, maximum: 23, description: 'Hour of day (0..23).' },
                country: { type: 'string', example: 'NG', description: 'Two-letter ISO country code.' },
              },
            },
            { device: 'ios', hour: 14, country: 'NG' },
            false
          ),
          responses: {
            '200': jsonResponse(
              'Simulated rule resolution',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: { $ref: '#/components/schemas/RoutingSimulationResult' },
                  request_id: { type: 'string' },
                },
              },
              {
                data: {
                  destination: 'https://apps.apple.com/app/example',
                  matchedRuleId: 'rr_01',
                  matchedLabel: 'iOS App Store',
                  usedFallback: false,
                },
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/links/{id}/metrics': {
        get: {
          tags: ['Analytics & Metrics'],
          summary: 'Get link engagement metrics overview',
          description: 'Returns a single-call engagement overview for one link: summary KPIs, daily time series, and top countries, cities, and devices.',
          operationId: 'getLinkMetrics',
          'x-required-scopes': ['analytics:read'],
          parameters: [ID_PARAM, ...METRICS_QUERY_PARAMS],
          responses: {
            '200': jsonResponse(
              'Link metrics overview',
              { $ref: '#/components/schemas/MetricsOverviewResponse' },
              {
                data: {
                  link: {
                    id: 'cm4x9a1b2c3d4e5f6g7h8i9j',
                    code: 'spring26',
                    title: 'Spring Launch QR',
                    short_url: `${origin}/spring26`,
                    destination: 'https://example.com/launch',
                    status: 'active',
                    lifetime_scans: 1428,
                  },
                  range_days: 30,
                  environment: 'live',
                  total_scans: 482,
                  summary: { dimension: 'summary', total_scans: 482, lifetime_scans: 1428, top_country: 'NG', top_city: 'Lagos', top_device: 'ios', timezone: 'Africa/Lagos' },
                  daily: [{ date: '2026-04-11', scans: 42 }, { date: '2026-04-12', scans: 61 }],
                  countries: [{ value: 'NG', count: 310, share: 64.32 }],
                  cities: [{ value: 'Lagos', count: 220, share: 45.64 }],
                  devices: [{ value: 'ios', count: 280, share: 58.09 }],
                },
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/links/{id}/metrics/{dimension}': {
        get: {
          tags: ['Analytics & Metrics'],
          summary: 'Get granular single-link metrics by dimension',
          description: 'Fetches ranked engagement buckets or daily time series for one specific dimension (`summary`, `daily`, `countries`, `cities`, `devices`, `os`, `browsers`, `referrers`, `referring_domains`, `hours`).',
          operationId: 'getLinkMetricsByDimension',
          'x-required-scopes': ['analytics:read'],
          parameters: [ID_PARAM, METRIC_DIMENSION_PARAM, ...METRICS_QUERY_PARAMS],
          responses: {
            '200': jsonResponse(
              'Dimensional engagement breakdown',
              { $ref: '#/components/schemas/MetricDimensionResponse' },
              {
                data: {
                  dimension: 'countries',
                  range_days: 30,
                  limit: 10,
                  environment: 'live',
                  since: '2026-03-14T00:00:00.000Z',
                  until: '2026-04-13T00:00:00.000Z',
                  total_scans: 482,
                  buckets: [
                    { value: 'NG', count: 310, share: 64.32 },
                    { value: 'GB', count: 98, share: 20.33 },
                  ],
                },
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
            '400': problemResponseSpec('Unsupported metric dimension', 'invalid_request', 'Invalid dimension', 400, 'Dimension must be one of: summary, daily, countries, cities, devices, os, browsers, referrers, referring_domains, hours.', origin),
          },
        },
      },
      '/workspace/metrics/{dimension}': {
        get: {
          tags: ['Analytics & Metrics'],
          summary: 'Get workspace-wide engagement metrics by dimension',
          description: 'Aggregates engagement across every non-archived link in the active environment (`live` or `sandbox`) for the requested dimension.',
          operationId: 'getWorkspaceMetricsByDimension',
          'x-required-scopes': ['analytics:read'],
          parameters: [METRIC_DIMENSION_PARAM, ...METRICS_QUERY_PARAMS],
          responses: {
            '200': jsonResponse(
              'Workspace dimensional breakdown',
              { $ref: '#/components/schemas/MetricDimensionResponse' },
              {
                data: {
                  dimension: 'devices',
                  range_days: 30,
                  limit: 10,
                  environment: 'live',
                  since: '2026-03-14T00:00:00.000Z',
                  until: '2026-04-13T00:00:00.000Z',
                  total_scans: 3820,
                  buckets: [
                    { value: 'ios', count: 1940, share: 50.79 },
                    { value: 'android', count: 1412, share: 36.96 },
                    { value: 'desktop', count: 468, share: 12.25 },
                  ],
                },
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
            '400': problemResponseSpec('Unsupported metric dimension', 'invalid_request', 'Invalid dimension', 400, 'Unsupported metric dimension.', origin),
          },
        },
      },
      '/analytics/query': {
        post: {
          tags: ['Analytics & Metrics'],
          summary: 'Query daily scan rollups and breakdowns',
          description: 'Queries fast daily scan rollups (with automatic fallback to raw scan rows) optionally filtered to a single `link_id`. Returns fields directly at top level.',
          operationId: 'queryAnalytics',
          'x-required-scopes': ['analytics:read'],
          requestBody: jsonBody(
            'Optional lookback range and link filter.',
            {
              type: 'object',
              properties: {
                range_days: { type: 'integer', minimum: 1, maximum: 3650, default: 30, description: 'Also accepts camelCase `rangeDays`.' },
                link_id: { type: 'string', description: 'Optional link filter (also accepts camelCase `linkId`).' },
              },
            },
            { range_days: 30, link_id: 'cm4x9a1b2c3d4e5f6g7h8i9j' },
            false
          ),
          responses: {
            '200': jsonResponse(
              'Aggregated analytics series',
              { $ref: '#/components/schemas/AnalyticsQueryResponse' },
              {
                source: 'daily_rollup',
                environment: 'live',
                rangeDays: 30,
                maxAllowedDays: 365,
                csvMaxRows: 10000,
                totalScans: 482,
                lifetimeLinkScans: 1428,
                latestScanAt: '2026-04-12T18:45:00.000Z',
                dailySeries: [{ date: '2026-04-12', scans: 61 }],
                byDevice: { ios: 280, android: 152, desktop: 50 },
                byCountry: [{ country: 'NG', scans: 310 }],
              }
            ),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/analytics/timeseries': {
        get: {
          tags: ['Analytics & Metrics'],
          summary: 'Query daily scan rollup timeseries',
          description: 'Returns daily scan and unique-visitor counts from pre-aggregated rollups in `Africa/Lagos` date buckets.',
          operationId: 'getAnalyticsTimeseries',
          'x-required-scopes': ['analytics:read'],
          parameters: [
            { name: 'days', in: 'query', required: false, schema: { type: 'integer', minimum: 1, maximum: 3650, default: 30 }, description: 'Clamped to plan `analytics_range_days`.' },
          ],
          responses: {
            '200': jsonResponse(
              'Daily rollup timeseries',
              { $ref: '#/components/schemas/AnalyticsTimeseriesResponse' },
              {
                data: [{ date: '2026-04-12', scans: 61, unique_visitors: 48 }],
                range_days: 30,
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/analytics/breakdown': {
        get: {
          tags: ['Analytics & Metrics'],
          summary: 'Query scan breakdown by device, country, referrer, hour, or rule',
          description: 'Aggregates rollup buckets for a single categorical dimension (up to top 50 buckets).',
          operationId: 'getAnalyticsBreakdown',
          'x-required-scopes': ['analytics:read'],
          parameters: [
            { name: 'dimension', in: 'query', required: false, schema: { type: 'string', enum: ['device', 'country', 'referrer', 'hour', 'rule'], default: 'device', example: 'country' } },
            { name: 'days', in: 'query', required: false, schema: { type: 'integer', minimum: 1, maximum: 365, default: 30 } },
          ],
          responses: {
            '200': jsonResponse(
              'Breakdown buckets',
              { $ref: '#/components/schemas/AnalyticsBreakdownResponse' },
              {
                data: {
                  dimension: 'country',
                  days: 30,
                  buckets: [{ key: 'NG', count: 310 }, { key: 'GB', count: 98 }],
                },
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/analytics/summary': {
        get: {
          tags: ['Analytics & Metrics'],
          summary: 'Query period and lifetime scan totals',
          description: 'Returns active link count, period scans/uniques/leads/orders, and cumulative lifetime scans.',
          operationId: 'getAnalyticsSummary',
          'x-required-scopes': ['analytics:read'],
          parameters: [
            { name: 'days', in: 'query', required: false, schema: { type: 'integer', minimum: 1, maximum: 365, default: 30 } },
          ],
          responses: {
            '200': jsonResponse(
              'Summary totals',
              { $ref: '#/components/schemas/AnalyticsSummaryResponse' },
              {
                data: {
                  days: 30,
                  active_links: 42,
                  period_scans: 3820,
                  period_uniques: 2911,
                  period_leads: 84,
                  period_orders: 19,
                  lifetime_scans: 18422,
                },
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/pages': {
        get: {
          tags: ['Pages & Looks'],
          summary: 'List workspace pages',
          description: 'Lists up to 50 workspace pages sorted by last updated timestamp. Sandbox keys receive an empty list with an isolation notice.',
          operationId: 'listPages',
          'x-required-scopes': ['pages:read'],
          responses: {
            '200': jsonResponse(
              'Pages list',
              { $ref: '#/components/schemas/PageListResponse' },
              { data: [PAGE_EXAMPLE], request_id: 'req_a1b2c3d4' }
            ),
            ...ERROR_RESPONSES,
          },
        },
        post: {
          tags: ['Pages & Looks'],
          summary: 'Create a draft page (live keys only)',
          description: 'Creates a new draft page. Drafts remain private until explicitly published via `POST /pages/{id}/publish`. Sandbox keys are blocked with 403 `sandbox_restricted`.',
          operationId: 'createPage',
          'x-required-scopes': ['pages:write'],
          requestBody: jsonBody(
            'Initial metadata and document blocks for the draft page.',
            {
              type: 'object',
              required: ['title'],
              properties: {
                title: { type: 'string', minLength: 1, maxLength: 100 },
                slug: { type: 'string', maxLength: 48, description: 'Optional lowercase alphanumeric slug with hyphens.' },
                kind: { type: 'string', enum: ['link_in_bio', 'digital_card', 'business_profile', 'storefront', 'menu', 'event', 'landing'], default: 'business_profile' },
                look_id: { type: 'string', default: 'minimal-ledger' },
                doc: { type: 'object', description: 'Optional initial block document JSON.' },
              },
            },
            {
              title: 'Velvet Roastery',
              slug: 'velvet-roastery',
              kind: 'business_profile',
              look_id: 'minimal-ledger',
              doc: { blocks: [] },
            }
          ),
          responses: {
            '201': jsonResponse(
              'Created draft page',
              { $ref: '#/components/schemas/PageEnvelope' },
              { data: { ...PAGE_EXAMPLE, publication_state: 'draft', is_edited: false, published_at: null }, request_id: 'req_a1b2c3d4' }
            ),
            '409': problemResponseSpec('Slug already taken', 'slug_unavailable', 'Page slug already taken', 409, 'The slug "velvet-roastery" is already in use.', origin),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/pages/{id}': {
        get: {
          tags: ['Pages & Looks'],
          summary: 'Get a single workspace page with draft/live diff state',
          description: 'Returns the full page including draft `content`, `appearance`, and `is_edited` (`true` when draft differs from last published snapshot). Live keys only.',
          operationId: 'getPage',
          'x-required-scopes': ['pages:read'],
          parameters: [ID_PARAM],
          responses: {
            '200': jsonResponse(
              'Page detail',
              { $ref: '#/components/schemas/PageEnvelope' },
              { data: PAGE_EXAMPLE, request_id: 'req_a1b2c3d4' }
            ),
            ...ERROR_RESPONSES,
          },
        },
        patch: {
          tags: ['Pages & Looks'],
          summary: 'Update a page title, slug, doc, or look_id',
          description: 'Increments `doc_version` and preserves `publishedDoc` so `is_edited` flips `true` when draft content diverges from the live snapshot.',
          operationId: 'updatePage',
          'x-required-scopes': ['pages:write'],
          parameters: [ID_PARAM],
          requestBody: jsonBody(
            'Provide at least one updatable field.',
            {
              type: 'object',
              properties: {
                title: { type: 'string', minLength: 1, maxLength: 100 },
                slug: { type: 'string', pattern: '^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$' },
                look_id: { type: 'string', description: 'Valid Look ID from `GET /looks` (also accepts camelCase `lookId`).' },
                doc: { type: 'object', description: 'Draft page JSON document.' },
              },
            },
            {
              title: 'Velvet Roastery Lagos',
              look_id: 'editorial-cream',
              doc: { blocks: [{ id: 'hero_1', type: 'hero', heading: 'Freshly Roasted Daily' }] },
            },
            false
          ),
          responses: {
            '200': jsonResponse(
              'Updated page',
              { $ref: '#/components/schemas/PageEnvelope' },
              { data: { ...PAGE_EXAMPLE, title: 'Velvet Roastery Lagos', is_edited: true, doc_version: 6 }, request_id: 'req_a1b2c3d4' }
            ),
            '409': problemResponseSpec('Slug reserved or already assigned to another page', 'slug_unavailable', 'Slug already taken', 409, 'The slug "velvet-roastery" is already assigned to another page.', origin),
            ...ERROR_RESPONSES,
          },
        },
        delete: {
          tags: ['Pages & Looks'],
          summary: 'Archive a workspace page',
          description: 'Soft-archives the page by setting `publication_state` to `archived` and preserving any existing `archived_at` timestamp.',
          operationId: 'deletePage',
          'x-required-scopes': ['pages:write'],
          parameters: [ID_PARAM],
          responses: {
            '200': jsonResponse(
              'Archived page confirmation',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: {
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      deleted: { type: 'boolean', example: true },
                      publication_state: { type: 'string', example: 'archived' },
                    },
                  },
                  request_id: { type: 'string' },
                },
              },
              { data: { id: 'pg_01j8k2m3n4p5q6r7s8t9', deleted: true, publication_state: 'archived' }, request_id: 'req_a1b2c3d4' }
            ),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/pages/{id}/publish': {
        post: {
          tags: ['Pages & Looks'],
          summary: 'Publish a page (paid or 1x free 30-day trial)',
          description: 'Copies the current draft `doc` to the live published snapshot. Paid plans check `pages_live` limits; free workspaces get one 30-day free trial page.',
          operationId: 'publishPage',
          'x-required-scopes': ['pages:write'],
          parameters: [ID_PARAM],
          responses: {
            '200': jsonResponse(
              'Published page state',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: {
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      slug: { type: 'string' },
                      publication_state: { type: 'string', enum: ['live_free', 'live_extension', 'live_paid'] },
                      free_ends_at: { type: 'string', format: 'date-time', description: 'Present for free-trial publications.' },
                      public_url: { type: 'string' },
                    },
                  },
                  request_id: { type: 'string' },
                },
              },
              { data: { id: 'pg_01j8k2m3n4p5q6r7s8t9', slug: 'velvet-roastery', publication_state: 'live_paid', public_url: '/p/velvet-roastery' }, request_id: 'req_a1b2c3d4' }
            ),
            '402': problemResponseSpec('Free trial exhausted or live page limit reached', 'limit_reached', 'Live page limit reached', 402, 'Upgrade to publish additional live pages.', origin),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/pages/{id}/publication': {
        get: {
          tags: ['Pages & Looks'],
          summary: 'Inspect page publication and free-trial timeline',
          description: 'Returns lifecycle timestamps (`first_published_at`, `free_ends_at`, `extension_ends_at`) and whether the one-time extension was consumed.',
          operationId: 'getPagePublication',
          'x-required-scopes': ['pages:read'],
          parameters: [ID_PARAM],
          responses: {
            '200': jsonResponse(
              'Publication state',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: { $ref: '#/components/schemas/PagePublication' },
                  request_id: { type: 'string' },
                },
              },
              {
                data: {
                  page_id: 'pg_01j8k2m3n4p5q6r7s8t9',
                  state: 'live_free',
                  first_published_at: '2026-04-01T10:00:00.000Z',
                  free_ends_at: '2026-05-01T10:00:00.000Z',
                  extension_ends_at: null,
                  extension_used: false,
                  public_url: '/p/velvet-roastery',
                },
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/pages/{id}/extend': {
        post: {
          tags: ['Pages & Looks'],
          summary: 'Grant the one-time 5-day free trial extension',
          description: 'Extends an active `live_free` page by 5 additional days once per workspace.',
          operationId: 'extendPageTrial',
          'x-required-scopes': ['pages:write'],
          parameters: [ID_PARAM],
          responses: {
            '200': jsonResponse(
              'Extended trial state',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: {
                    type: 'object',
                    properties: {
                      page_id: { type: 'string' },
                      state: { type: 'string', example: 'live_extension' },
                      extension_used: { type: 'boolean', example: true },
                      extension_ends_at: { type: 'string', format: 'date-time' },
                    },
                  },
                  request_id: { type: 'string' },
                },
              },
              {
                data: {
                  page_id: 'pg_01j8k2m3n4p5q6r7s8t9',
                  state: 'live_extension',
                  extension_used: true,
                  extension_ends_at: '2026-05-06T10:00:00.000Z',
                },
                request_id: 'req_a1b2c3d4',
              }
            ),
            '409': problemResponseSpec('Extension already used, trial expired, or page not eligible', 'conflict', 'Trial extension already used', 409, 'The one-time 5-day extension has already been applied to this workspace.', origin),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/pages/{id}/vcf': {
        get: {
          tags: ['Pages & Looks'],
          summary: 'Download vCard 3.0 (.vcf) for a page',
          description: 'Exports contact details on a digital card or business profile page as a downloadable `text/vcard` file.',
          operationId: 'downloadPageVcf',
          'x-required-scopes': ['pages:read'],
          parameters: [ID_PARAM],
          responses: {
            '200': {
              description: 'vCard 3.0 payload',
              content: {
                'text/vcard': {
                  schema: { type: 'string' },
                  example: 'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Velvet Roastery\r\nEND:VCARD',
                },
              },
            },
            ...ERROR_RESPONSES,
          },
        },
      },
      '/templates': {
        get: {
          tags: ['Pages & Looks'],
          summary: 'List available page templates (50 templates)',
          description: 'Returns the full page template catalog with optional category filtering.',
          operationId: 'listTemplates',
          'x-required-scopes': ['links:read'],
          parameters: [
            { name: 'category', in: 'query', required: false, schema: { type: 'string', example: 'cafe' }, description: 'Filter templates by category slug.' },
          ],
          responses: {
            '200': jsonResponse(
              'Template catalog',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: { type: 'array', items: { $ref: '#/components/schemas/Template' } },
                  request_id: { type: 'string' },
                },
              },
              {
                data: [{ number: 1, id: 'minimal-bio', name: 'Minimal Bio', category: 'creator', min_tier: 'free', default_look_id: 'minimal-ledger', sections: ['hero', 'links', 'social'] }],
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/looks': {
        get: {
          tags: ['Pages & Looks'],
          summary: 'List publish-time Looks (18 Looks)',
          description: 'Returns curated visual theme Looks for storefronts and digital vCards.',
          operationId: 'listLooks',
          'x-required-scopes': ['links:read'],
          parameters: [
            { name: 'target', in: 'query', required: false, schema: { type: 'string', enum: ['storefront', 'vcard'], example: 'storefront' } },
          ],
          responses: {
            '200': jsonResponse(
              'Looks catalog',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: { type: 'array', items: { $ref: '#/components/schemas/Look' } },
                  request_id: { type: 'string' },
                },
              },
              {
                data: [{ id: 'minimal-ledger', slug: 'minimal-ledger', name: 'Minimal Ledger', target: 'storefront', applies_to: ['business_profile'], min_tier: 'free', surface: 'light', character: 'editorial', variants: ['default'], supported_capabilities: ['custom_accent'] }],
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/wifi': {
        post: {
          tags: ['Wi-Fi'],
          summary: 'Create a write-only Wi-Fi QR code',
          description: 'Encodes a `WIFI:` QR payload as SVG and persists the record without ever echoing the plaintext password back. Live keys only.',
          operationId: 'createWifiQr',
          'x-required-scopes': ['links:write'],
          requestBody: jsonBody(
            'Wi-Fi credentials to encode.',
            {
              type: 'object',
              required: ['ssid'],
              properties: {
                ssid: { type: 'string', minLength: 1, maxLength: 64 },
                password: { type: 'string', maxLength: 128, description: 'Write-only; never returned in responses.' },
                security: { type: 'string', enum: ['WPA', 'WEP', 'nopass'], default: 'WPA' },
                hidden: { type: 'boolean', default: false },
                title: { type: 'string', maxLength: 80 },
                qr_style: { $ref: '#/components/schemas/QrStyle', description: 'Optional QR color/gradient/shape/logo customization.' },
                include_png: { type: 'boolean', default: false, description: 'When `true`, includes `qr.png_data_url` (base64 PNG data URI) without exposing the Wi-Fi payload on a public URL.' },
                size: { type: 'integer', minimum: 256, maximum: 2048, default: 1024 },
              },
            },
            {
              ssid: 'VelvetGuest',
              password: 'correct-horse-battery',
              security: 'WPA',
              hidden: false,
              title: 'Cafe Guest Wi-Fi',
            }
          ),
          responses: {
            '201': jsonResponse(
              'Wi-Fi QR SVG and redacted metadata',
              { $ref: '#/components/schemas/WifiQrResponse' },
              {
                data: {
                  id: 'wifi_01j8k2m3',
                  slug: 'wifi-a1b2c3',
                  title: 'Cafe Guest Wi-Fi',
                  ssid: 'VelvetGuest',
                  security: 'WPA',
                  hidden: false,
                  password: { set: true },
                  qr: {
                    payload_kind: 'wifi_direct',
                    scannability: { score: 98, grade: 'excellent' },
                    svg: '<svg xmlns="http://www.w3.org/2000/svg">...</svg>',
                  },
                },
                request_id: 'req_a1b2c3d4',
              }
            ),
            '402': problemResponseSpec('Active Wi-Fi QR item limit reached', 'limit_reached', 'Wi-Fi QR limit reached', 402, 'Your plan allows up to 2 active Wi-Fi QR items.', origin),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/imports': {
        get: {
          tags: ['Bulk Imports'],
          summary: 'List bulk import jobs (environment-isolated)',
          description: 'Lists up to 25 recent bulk import jobs scoped to the active workspace and environment.',
          operationId: 'listImports',
          'x-required-scopes': ['links:read'],
          responses: {
            '200': jsonResponse(
              'Import jobs list',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: { type: 'array', items: { $ref: '#/components/schemas/ImportJob' } },
                  request_id: { type: 'string' },
                },
              },
              {
                data: [{ id: 'imp_01j8k2m3', kind: 'dynamic_link', mode: 'create', status: 'completed', total_rows: 10, created_count: 10, failed_count: 0, created_at: '2026-04-10T12:00:00.000Z' }],
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
          },
        },
        post: {
          tags: ['Bulk Imports'],
          summary: 'Dry-run, save draft, or commit a bulk import job',
          description: 'Validates rows in dry-run mode by default (`commit: false`), optionally saves a reviewable draft (`save_draft: true` -> 201), or immediately creates links (`commit: true` -> 201) with 24h revert support. Both `save_draft` and `commit: true` persist `Idempotency-Key` with payload-hash conflict detection (`409 idempotency_conflict`).',
          operationId: 'createImport',
          'x-required-scopes': ['links:write'],
          parameters: [IDEMPOTENCY_HEADER],
          requestBody: jsonBody(
            'Bulk link rows and execution flags.',
            {
              type: 'object',
              required: ['rows'],
              properties: {
                kind: { type: 'string', default: 'dynamic_link' },
                mode: { type: 'string', enum: ['create'], default: 'create', description: 'Currently executes link creation rows.' },
                commit: { type: 'boolean', default: false, description: 'When `false`, runs validation only (dry-run).' },
                save_draft: { type: 'boolean', default: false, description: 'When `true` and `commit: false`, persists a draft import job you can later apply via `/imports/{id}/apply`.' },
                rows: {
                  type: 'array',
                  minItems: 1,
                  items: {
                    type: 'object',
                    required: ['destinationUrl'],
                    properties: {
                      rowNumber: { type: 'integer' },
                      destinationUrl: { type: 'string', format: 'uri' },
                      label: { type: 'string' },
                      customBackHalf: { type: 'string' },
                    },
                  },
                },
              },
            },
            {
              kind: 'dynamic_link',
              mode: 'create',
              commit: false,
              save_draft: true,
              rows: [
                { rowNumber: 1, destinationUrl: 'https://example.com/menu', label: 'Main Menu', customBackHalf: 'menu26' },
                { rowNumber: 2, destinationUrl: 'https://example.com/events', label: 'Events' },
              ],
            }
          ),
          responses: {
            '200': jsonResponse(
              'Dry-run validation summary',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: {
                    type: 'object',
                    properties: {
                      dry_run: { type: 'boolean', example: true },
                      summary: { type: 'object' },
                    },
                  },
                  request_id: { type: 'string' },
                },
              },
              { data: { dry_run: true, summary: { total: 2, valid: 2, invalid: 0, rows: [] } }, request_id: 'req_a1b2c3d4' }
            ),
            '201': jsonResponse(
              'Draft or committed import job',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: { $ref: '#/components/schemas/ImportJob' },
                  request_id: { type: 'string' },
                },
              },
              { data: { id: 'imp_01j8k2m3', status: 'completed', total_rows: 2, created_count: 2, failed_count: 0 }, request_id: 'req_a1b2c3d4' }
            ),
            '402': problemResponseSpec('Row count or resulting total links exceeds plan limit', 'limit_reached', 'Import row limit exceeded', 402, 'Your plan allows up to 250 rows per bulk import job.', origin),
            '409': problemResponseSpec('Idempotency-Key reused with a different import payload', 'idempotency_conflict', 'Idempotency key conflict', 409, 'This Idempotency-Key was already used with a different import payload.', origin),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/imports/{id}': {
        get: {
          tags: ['Bulk Imports'],
          summary: 'Inspect a bulk import job and per-row results',
          description: 'Returns import job metadata alongside up to 200 row-level validation/commit statuses.',
          operationId: 'getImport',
          'x-required-scopes': ['links:read'],
          parameters: [ID_PARAM],
          responses: {
            '200': jsonResponse(
              'Import job detail',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: { $ref: '#/components/schemas/ImportJob' },
                  request_id: { type: 'string' },
                },
              },
              {
                data: {
                  id: 'imp_01j8k2m3',
                  kind: 'dynamic_link',
                  mode: 'create',
                  status: 'completed',
                  total_rows: 2,
                  created_count: 2,
                  failed_count: 0,
                  rows: [{ row_number: 1, action: 'create', status: 'committed', target_id: 'cm4x9a1b', errors: [] }],
                },
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/imports/{id}/apply': {
        post: {
          tags: ['Bulk Imports'],
          summary: 'Commit a reviewed bulk import job',
          description: 'Atomically executes all pending rows in a `draft`, `pending`, or `validated` import job while enforcing plan quotas.',
          operationId: 'applyImport',
          'x-required-scopes': ['links:write'],
          parameters: [ID_PARAM],
          responses: {
            '200': jsonResponse(
              'Committed import summary',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: {
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      status: { type: 'string', example: 'completed' },
                      created_count: { type: 'integer' },
                      failed_count: { type: 'integer' },
                    },
                  },
                  request_id: { type: 'string' },
                },
              },
              { data: { id: 'imp_01j8k2m3', status: 'completed', created_count: 2, failed_count: 0 }, request_id: 'req_a1b2c3d4' }
            ),
            '402': problemResponseSpec('Applying rows exceeds plan link quota', 'limit_reached', 'Plan link limit reached', 402, 'Applying 2 row(s) exceeds your plan limit.', origin),
            '409': problemResponseSpec('Job is not in an applicable state', 'conflict', 'Import job cannot be applied', 409, 'Import job in status "failed" cannot be applied.', origin),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/imports/{id}/undo': {
        post: {
          tags: ['Bulk Imports'],
          summary: 'Undo a committed bulk import job (24h window)',
          description: 'Archives every link created by a completed import job within 24 hours of completion.',
          operationId: 'undoImport',
          'x-required-scopes': ['links:delete'],
          parameters: [ID_PARAM],
          responses: {
            '200': jsonResponse(
              'Reverted import job',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: {
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      status: { type: 'string', example: 'reverted' },
                      reverted_count: { type: 'integer' },
                    },
                  },
                  request_id: { type: 'string' },
                },
              },
              { data: { id: 'imp_01j8k2m3', status: 'reverted', reverted_count: 2 }, request_id: 'req_a1b2c3d4' }
            ),
            '409': problemResponseSpec('Only completed jobs can be reverted', 'conflict', 'Import cannot be undone', 409, 'Only completed import jobs can be reverted.', origin),
            '410': problemResponseSpec('24-hour revert window expired', 'conflict', 'Revert window expired', 410, 'The 24-hour revert window for this import job has expired.', origin),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/domains': {
        get: {
          tags: ['Custom Domains'],
          summary: 'List workspace custom domains (read-only)',
          description: 'Lists up to 50 custom domains connected to the workspace along with verification and grace-freeze status. Sandbox keys receive an empty array.',
          operationId: 'listDomains',
          'x-required-scopes': ['domains:manage'],
          responses: {
            '200': jsonResponse(
              'Custom domains list',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: { type: 'array', items: { $ref: '#/components/schemas/CustomDomain' } },
                  request_id: { type: 'string' },
                },
              },
              {
                data: [{ id: 'dom_01j8k2m3', domain: 'go.brand.com', status: 'active', verified: true, frozen_at: null, created_at: '2026-03-01T08:00:00.000Z' }],
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/webhooks': {
        get: {
          tags: ['Webhooks'],
          summary: 'List signed webhook endpoints and supported events',
          description: 'Lists live workspace webhook endpoints and the canonical `supported_events` enum. Sandbox keys receive an empty array.',
          operationId: 'listWebhooks',
          'x-required-scopes': ['webhooks:manage'],
          responses: {
            '200': jsonResponse(
              'Webhook endpoints and supported events',
              {
                type: 'object',
                required: ['data', 'supported_events', 'request_id'],
                properties: {
                  data: { type: 'array', items: { $ref: '#/components/schemas/WebhookEndpoint' } },
                  supported_events: { type: 'array', items: { type: 'string', enum: [...SUPPORTED_WEBHOOK_EVENTS] } },
                  environment: { type: 'string', enum: ['live', 'sandbox'] },
                  notice: { type: 'string' },
                  request_id: { type: 'string' },
                },
              },
              {
                data: [WEBHOOK_EXAMPLE],
                supported_events: [...SUPPORTED_WEBHOOK_EVENTS],
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
          },
        },
        post: {
          tags: ['Webhooks'],
          summary: 'Create webhook endpoint (DQR-Signature, Plus/Ultra)',
          description: 'Creates an SSRF-filtered, IP-pinned HTTPS webhook endpoint and returns its plaintext `signing_secret` **once**. Verify incoming requests using HMAC-SHA256 header `DQR-Signature: t=<unix>,v1=<hex>`.',
          operationId: 'createWebhook',
          'x-required-scopes': ['webhooks:manage'],
          requestBody: jsonBody(
            'HTTPS webhook endpoint configuration.',
            {
              type: 'object',
              required: ['url'],
              properties: {
                url: { type: 'string', format: 'uri', description: 'Must be a public HTTPS URL.' },
                description: { type: 'string', maxLength: 140 },
                events: { type: 'array', description: 'Defaults to `link.created`, `link.updated`, `link.deleted`, `link.scan_batch` when omitted. Supports `"*"` wildcard.', items: { type: 'string', enum: [...SUPPORTED_WEBHOOK_EVENTS, '*'] } },
              },
            },
            {
              url: 'https://hooks.example.com/dynamicqr',
              description: 'Production scan ingestion webhook',
              events: ['link.created', 'link.updated', 'link.scan_batch'],
            }
          ),
          responses: {
            '201': jsonResponse(
              'Created endpoint with one-time signing_secret',
              { $ref: '#/components/schemas/WebhookCreatedResponse' },
              {
                data: {
                  id: WEBHOOK_EXAMPLE.id,
                  url: WEBHOOK_EXAMPLE.url,
                  description: WEBHOOK_EXAMPLE.description,
                  events: WEBHOOK_EXAMPLE.events,
                  enabled: true,
                  signing_secret: 'whsec_9a8b7c6d5e4f3g2h1i0j',
                  signature_header: 'DQR-Signature',
                },
                request_id: 'req_a1b2c3d4',
              }
            ),
            '402': problemResponseSpec('Maximum of 20 webhook endpoints per workspace reached', 'limit_reached', 'Webhook endpoint limit reached', 402, 'Maximum of 20 webhook endpoints per workspace.', origin),
            ...ERROR_RESPONSES,
          },
        },
        delete: {
          tags: ['Webhooks'],
          summary: 'Delete webhook endpoint by query param ?id=',
          description: 'Removes a webhook endpoint by passing `?id=<endpoint_id>`. Prefer `DELETE /webhooks/{id}` for RESTful clients.',
          operationId: 'deleteWebhook',
          'x-required-scopes': ['webhooks:manage'],
          parameters: [{ name: 'id', in: 'query', required: true, schema: { type: 'string', example: 'wh_01j8k2m3n4p5q6r7s8t9' } }],
          responses: {
            '200': jsonResponse(
              'Webhook deleted',
              { type: 'object', properties: { deleted: { type: 'boolean', example: true }, id: { type: 'string' }, request_id: { type: 'string' } } },
              { deleted: true, id: 'wh_01j8k2m3n4p5q6r7s8t9', request_id: 'req_a1b2c3d4' }
            ),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/webhooks/{id}': {
        patch: {
          tags: ['Webhooks'],
          summary: 'Update webhook or rotate signing secret',
          description: 'Updates subscribed events, enabled state, or description. Set `rotate_secret: true` to rotate the HMAC secret with a 24-hour dual-signature overlap window.',
          operationId: 'updateWebhookById',
          'x-required-scopes': ['webhooks:manage'],
          parameters: [ID_PARAM],
          requestBody: jsonBody(
            'Partial webhook fields to update.',
            {
              type: 'object',
              properties: {
                events: { type: 'array', items: { type: 'string', enum: [...SUPPORTED_WEBHOOK_EVENTS, '*'] } },
                enabled: { type: 'boolean' },
                description: { type: 'string', maxLength: 140 },
                rotate_secret: { type: 'boolean', description: 'Rotate signing secret with 24h dual-signature overlap (also accepts `rotateSecret`).' },
              },
            },
            { enabled: true, rotate_secret: true },
            false
          ),
          responses: {
            '200': jsonResponse(
              'Updated webhook endpoint (includes one-time `signing_secret` when `rotate_secret: true`)',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: {
                    type: 'object',
                    required: ['id', 'url', 'events', 'enabled'],
                    properties: {
                      id: { type: 'string' },
                      url: { type: 'string', format: 'uri' },
                      description: { type: ['string', 'null'] },
                      events: { type: 'array', items: { type: 'string', enum: [...SUPPORTED_WEBHOOK_EVENTS, '*'] } },
                      enabled: { type: 'boolean' },
                      consecutive_failures: { type: 'integer' },
                      disabled_reason: { type: ['string', 'null'] },
                      secret_overlap_ends_at: { type: ['string', 'null'], format: 'date-time' },
                      signing_secret: { type: 'string', description: 'Returned once only when `rotate_secret: true`.' },
                    },
                  },
                  request_id: { type: 'string' },
                },
              },
              { data: { ...WEBHOOK_EXAMPLE, signing_secret: 'whsec_rotated_once_only' }, request_id: 'req_a1b2c3d4' }
            ),
            ...ERROR_RESPONSES,
          },
        },
        delete: {
          tags: ['Webhooks'],
          summary: 'Delete webhook endpoint by ID',
          description: 'Permanently deletes the webhook endpoint and stops future deliveries.',
          operationId: 'deleteWebhookById',
          'x-required-scopes': ['webhooks:manage'],
          parameters: [ID_PARAM],
          responses: {
            '200': jsonResponse(
              'Webhook deleted',
              { type: 'object', properties: { deleted: { type: 'boolean', example: true }, id: { type: 'string' }, request_id: { type: 'string' } } },
              { deleted: true, id: 'wh_01j8k2m3n4p5q6r7s8t9', request_id: 'req_a1b2c3d4' }
            ),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/webhooks/{id}/test': {
        post: {
          tags: ['Webhooks'],
          summary: 'Send a signed DQR-Signature test webhook ping',
          description: 'Dispatches a real signed `webhook.test` HTTPS POST (no redirect following, SSRF-blocked), records the delivery attempt, and returns status/latency.',
          operationId: 'testWebhook',
          'x-required-scopes': ['webhooks:manage'],
          parameters: [ID_PARAM],
          responses: {
            '200': jsonResponse(
              'Test delivery result',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: {
                    type: 'object',
                    properties: {
                      event_id: { type: 'string' },
                      endpoint_id: { type: 'string' },
                      delivered: { type: 'boolean' },
                      http_status: { type: 'integer' },
                      latency_ms: { type: 'integer' },
                      signature_header: { type: 'string' },
                      error: { type: ['string', 'null'] },
                      simulated: { type: 'boolean', example: false },
                    },
                  },
                  request_id: { type: 'string' },
                },
              },
              {
                data: {
                  event_id: 'evt_a1b2c3d4e5f6g7h8',
                  endpoint_id: 'wh_01j8k2m3n4p5q6r7s8t9',
                  delivered: true,
                  http_status: 200,
                  latency_ms: 142,
                  signature_header: 't=1744500000,v1=9f8e7d6c5b4a...',
                  error: null,
                  simulated: false,
                },
                request_id: 'req_a1b2c3d4',
              }
            ),
            '409': problemResponseSpec('Legacy endpoint secret requires rotation before test signing', 'invalid_request', 'Webhook signing secret requires rotation', 409, 'Click Rotate Secret so signed deliveries match your secret.', origin),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/webhooks/{id}/deliveries': {
        get: {
          tags: ['Webhooks'],
          summary: 'List recent webhook delivery attempts',
          description: 'Returns up to 50 recent delivery attempts (status, attempts, HTTP status code, timestamps) for the specified endpoint.',
          operationId: 'listWebhookDeliveries',
          'x-required-scopes': ['webhooks:manage'],
          parameters: [ID_PARAM],
          responses: {
            '200': jsonResponse(
              'Delivery attempt log',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: { type: 'array', items: { $ref: '#/components/schemas/WebhookDelivery' } },
                  request_id: { type: 'string' },
                },
              },
              {
                data: [{ id: 'del_01j8k2m3', event_id: 'evt_a1b2c3d4', event_type: 'webhook.test', status: 'delivered', attempts: 1, last_status_code: 200, created_at: '2026-04-12T12:00:00.000Z' }],
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/proposals': {
        get: {
          tags: ['AI Proposals'],
          summary: 'List reviewable AI agent proposals',
          description: 'Lists up to 30 recent AI agent proposals pending review or already processed. Sandbox keys receive an empty array.',
          operationId: 'listProposals',
          'x-required-scopes': ['links:read'],
          responses: {
            '200': jsonResponse(
              'Agent proposals list',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: { type: 'array', items: { $ref: '#/components/schemas/Proposal' } },
                  environment: { type: 'string', enum: ['live', 'sandbox'] },
                  notice: { type: 'string' },
                  request_id: { type: 'string' },
                },
              },
              {
                data: [
                  {
                    id: 'prop_01j8k2m3',
                    agent_id: 'link_doctor',
                    title: 'Fix 2 broken destination links',
                    summary: 'Detected 404 responses on two QR campaigns and prepared corrected targets.',
                    status: 'pending',
                    has_irreversible: false,
                    expires_at: '2026-04-15T12:00:00.000Z',
                    created_at: '2026-04-12T12:00:00.000Z',
                  },
                ],
                request_id: 'req_a1b2c3d4',
              }
            ),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/proposals/{id}/apply': {
        post: {
          tags: ['AI Proposals'],
          summary: 'Approve and apply selected actions from an agent proposal',
          description: 'Atomically transitions a pending, non-expired proposal and executes selected actions while respecting workspace scopes and kill-switch policies.',
          operationId: 'applyProposal',
          'x-required-scopes': ['links:write'],
          parameters: [ID_PARAM],
          requestBody: jsonBody(
            'Optional subset of action IDs to apply. Omit to apply all actions in the proposal.',
            {
              type: 'object',
              properties: {
                selected_action_ids: { type: 'array', items: { type: 'string' } },
              },
            },
            { selected_action_ids: ['act_1', 'act_2'] },
            false
          ),
          responses: {
            '200': jsonResponse(
              'Applied proposal result',
              {
                type: 'object',
                required: ['data', 'request_id'],
                properties: {
                  data: {
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      status: { type: 'string', enum: ['applied', 'partially_applied'] },
                      applied_action_ids: { type: 'array', items: { type: 'string' } },
                      executed_count: { type: 'integer' },
                      skipped_count: { type: 'integer' },
                      applied_at: { type: 'string', format: 'date-time' },
                    },
                  },
                  request_id: { type: 'string' },
                },
              },
              {
                data: {
                  id: 'prop_01j8k2m3',
                  status: 'applied',
                  applied_action_ids: ['act_1', 'act_2'],
                  executed_count: 2,
                  skipped_count: 0,
                  applied_at: '2026-04-12T12:30:00.000Z',
                },
                request_id: 'req_a1b2c3d4',
              }
            ),
            '409': problemResponseSpec('Proposal already finalized or processed concurrently', 'conflict', 'Proposal already finalized', 409, 'Proposal is already in status "applied".', origin),
            '410': problemResponseSpec('Proposal expired', 'conflict', 'Proposal expired', 410, 'This proposal has expired and can no longer be applied.', origin),
            ...ERROR_RESPONSES,
          },
        },
      },
      '/usage': {
        get: {
          tags: ['Usage & Quotas'],
          summary: 'Inspect plan limits, usage, and active downgrade grace status',
          description: 'Returns live usage counters alongside authoritative plan limits (`null` always means unlimited, never a magic sentinel integer), monthly AI spend budget, and any active downgrade grace window.',
          operationId: 'getUsage',
          'x-required-scopes': ['analytics:read'],
          responses: {
            '200': jsonResponse('Workspace usage and quotas', { $ref: '#/components/schemas/UsageResponse' }),
            ...ERROR_RESPONSES,
          },
        },
      },
    },
  };
}
