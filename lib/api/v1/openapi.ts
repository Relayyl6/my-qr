// lib/api/v1/openapi.ts — Generated OpenAPI 3.1.0 specification
import { SUPPORTED_WEBHOOK_EVENTS } from '@/lib/webhooks/security';

const ERROR_RESPONSES = {
  '401': { description: 'Missing or invalid credentials', content: { 'application/problem+json': { schema: { $ref: '#/components/schemas/ProblemDetails' } } } },
  '403': { description: 'Forbidden, sandbox-restricted, or entitlement required', content: { 'application/problem+json': { schema: { $ref: '#/components/schemas/ProblemDetails' } } } },
  '404': { description: 'Resource not found', content: { 'application/problem+json': { schema: { $ref: '#/components/schemas/ProblemDetails' } } } },
  '422': { description: 'Validation error', content: { 'application/problem+json': { schema: { $ref: '#/components/schemas/ProblemDetails' } } } },
  '429': { description: 'Rate limit exceeded', content: { 'application/problem+json': { schema: { $ref: '#/components/schemas/ProblemDetails' } } } },
};

const ID_PARAM = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'string' },
};

const IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  in: 'header',
  required: false,
  schema: { type: 'string' },
  description: 'Optional client-generated UUID to make POST writes safely retryable.',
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
  schema: { type: 'string', enum: METRIC_DIMENSION_ENUM },
  description: 'Granular engagement breakdown dimension.',
};

const METRICS_QUERY_PARAMS = [
  {
    name: 'days',
    in: 'query',
    schema: { type: 'integer', minimum: 1, maximum: 365, default: 30 },
    description: 'Rolling lookback window in days (1..365, further bounded by workspace plan history).',
  },
  {
    name: 'limit',
    in: 'query',
    schema: { type: 'integer', minimum: 1, maximum: 100, default: 25 },
    description: 'Maximum number of ranked buckets to return for categorical dimensions (1..100).',
  },
];

export function generateOpenApiSpec(baseUrl = 'https://dynamicqr.co') {
  const origin = baseUrl.replace(/\/$/, '');
  return {
    openapi: '3.1.0',
    info: {
      title: 'DynamicQR Public REST API',
      version: '1.3.0',
      description:
        `Programmatic REST API for DynamicQR short links, QR rendering and styles, back-half aliases, conditional routing rules, granular engagement metrics, analytics rollups, pages with draft/live diff tracking, templates, publish-time Looks, Wi-Fi codes, bulk imports, custom domains, signed webhooks (DQR-Signature: t={unix},v1={hex} with 24h dual-secret rotation overlap), AI agent proposals, and plan usage. Errors follow RFC 9457 (application/problem+json). Sandbox keys (dqr_test_) are strictly isolated from live data and cannot mutate live pages, webhooks, or Wi-Fi records. Remote MCP JSON-RPC 2.0 endpoint: POST ${origin}/api/mcp.`,
    },
    servers: [{ url: `${origin}/api/v1` }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          description: 'Workspace API key (`dqr_live_` / `dqr_test_`) or OAuth access token (`dqr_oat_`).',
        },
      },
      schemas: {
        ProblemDetails: {
          type: 'object',
          required: ['type', 'title', 'status', 'detail', 'code', 'request_id'],
          properties: {
            type: { type: 'string', format: 'uri' },
            title: { type: 'string' },
            status: { type: 'integer' },
            detail: { type: 'string' },
            code: { type: 'string' },
            request_id: { type: 'string' },
            instance: { type: 'string' },
            errors: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  field: { type: 'string' },
                  message: { type: 'string' },
                },
              },
            },
          },
        },
        Link: {
          type: 'object',
          required: ['id', 'code', 'short_url', 'destination', 'status'],
          properties: {
            id: { type: 'string' },
            title: { type: ['string', 'null'] },
            code: { type: 'string' },
            short_url: { type: 'string', format: 'uri' },
            destination: { type: 'string', format: 'uri' },
            status: { type: 'string', enum: ['active', 'paused'] },
            scan_count: { type: 'integer' },
            version: { type: 'integer' },
          },
        },
        WebhookEndpoint: {
          type: 'object',
          required: ['id', 'url', 'events', 'enabled'],
          properties: {
            id: { type: 'string' },
            url: { type: 'string', format: 'uri', description: 'HTTPS endpoint (SSRF-filtered & IP-pinned).' },
            description: { type: ['string', 'null'] },
            events: {
              type: 'array',
              items: { type: 'string', enum: [...SUPPORTED_WEBHOOK_EVENTS] },
            },
            enabled: { type: 'boolean' },
            consecutive_failures: { type: 'integer' },
            secret_overlap_ends_at: { type: ['string', 'null'], format: 'date-time' },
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
          },
        },
        MetricBucket: {
          type: 'object',
          required: ['value', 'count', 'share'],
          properties: {
            value: { type: 'string' },
            count: { type: 'integer' },
            share: { type: 'number', description: 'Percentage share (0..100).' },
          },
        },
        Page: {
          type: 'object',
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
            is_edited: { type: 'boolean', description: 'True when draft doc differs from the last published snapshot.' },
            doc_version: { type: 'integer' },
            content: { type: 'object' },
            appearance: { type: 'object' },
            created_at: { type: 'string', format: 'date-time' },
            updated_at: { type: 'string', format: 'date-time' },
            published_at: { type: ['string', 'null'], format: 'date-time' },
            archived_at: { type: ['string', 'null'], format: 'date-time' },
          },
        },
        ImportJob: {
          type: 'object',
          required: ['id', 'kind', 'mode', 'status', 'total_rows'],
          properties: {
            id: { type: 'string' },
            kind: { type: 'string' },
            mode: { type: 'string' },
            status: { type: 'string' },
            total_rows: { type: 'integer' },
            created_count: { type: 'integer' },
            failed_count: { type: 'integer' },
          },
        },
      },
    },
    security: [{ bearerAuth: [] }],
    paths: {
      '/openapi.json': {
        get: { summary: 'OpenAPI 3.1.0 specification (public)', operationId: 'getOpenApiSpec', security: [], responses: { '200': { description: 'OpenAPI JSON document' } } },
      },
      '/me': {
        get: { summary: 'Inspect authenticated workspace actor and scopes', operationId: 'getMe', responses: { '200': { description: 'Actor context' }, ...ERROR_RESPONSES } },
      },
      '/links': {
        get: { summary: 'List workspace links (environment-isolated)', operationId: 'listLinks', responses: { '200': { description: 'Paginated links' }, ...ERROR_RESPONSES } },
        post: {
          summary: 'Create a dynamic short link and QR code',
          operationId: 'createLink',
          parameters: [IDEMPOTENCY_HEADER],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['destination'],
                  properties: {
                    destination: { type: 'string', format: 'uri' },
                    title: { type: 'string' },
                    back_half: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: { '201': { description: 'Created link' }, ...ERROR_RESPONSES },
        },
      },
      '/links/{id}': {
        get: { summary: 'Get link with bare integer ETag', operationId: 'getLink', parameters: [ID_PARAM], responses: { '200': { description: 'Link detail' }, ...ERROR_RESPONSES } },
        patch: {
          summary: 'Update link with If-Match optimistic concurrency',
          operationId: 'updateLink',
          parameters: [
            ID_PARAM,
            { name: 'If-Match', in: 'header', required: false, schema: { type: 'string' }, description: 'Bare integer ETag (e.g. "1").' },
          ],
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    destination: { type: 'string', format: 'uri' },
                    title: { type: 'string' },
                    status: { type: 'string', enum: ['active', 'paused'] },
                  },
                },
              },
            },
          },
          responses: { '200': { description: 'Updated link' }, '412': { description: 'Stale version' }, ...ERROR_RESPONSES },
        },
        delete: { summary: 'Archive a link', operationId: 'deleteLink', parameters: [ID_PARAM], responses: { '200': { description: 'Archived' }, ...ERROR_RESPONSES } },
      },
      '/links/{id}/archive': {
        post: { summary: 'Archive a link explicitly', operationId: 'archiveLink', parameters: [ID_PARAM], responses: { '200': { description: 'Archived link' }, ...ERROR_RESPONSES } },
      },
      '/links/{id}/qr': {
        get: {
          summary: 'Render SVG QR or scan-check JSON metadata',
          operationId: 'renderLinkQr',
          parameters: [
            ID_PARAM,
            { name: 'format', in: 'query', schema: { type: 'string', enum: ['svg', 'json'], default: 'svg' } },
          ],
          responses: { '200': { description: 'SVG or JSON QR payload' }, ...ERROR_RESPONSES },
        },
      },
      '/links/{id}/qr-style': {
        put: {
          summary: 'Update saved QR styling with scannability validation',
          operationId: 'updateLinkQrStyle',
          parameters: [ID_PARAM],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    fg: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
                    bg: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
                    dot_shape: { type: 'string', enum: ['square', 'rounded', 'dots', 'diamond', 'classy'] },
                    eye_frame: { type: 'string' },
                    eye_ball: { type: 'string' },
                    ecc: { type: 'string', enum: ['L', 'M', 'Q', 'H'] },
                    margin_modules: { type: 'integer', minimum: 0, maximum: 12 },
                    logo_size_pct: { type: 'integer', minimum: 0, maximum: 40 },
                  },
                },
              },
            },
          },
          responses: { '200': { description: 'Updated QR style' }, ...ERROR_RESPONSES },
        },
      },
      '/links/{id}/aliases': {
        get: { summary: 'List preserved back-half aliases', operationId: 'listLinkAliases', parameters: [ID_PARAM], responses: { '200': { description: 'Aliases' }, ...ERROR_RESPONSES } },
        post: {
          summary: 'Attach an additional back-half alias',
          operationId: 'createLinkAlias',
          parameters: [ID_PARAM],
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['code'], properties: { code: { type: 'string' } } } } } },
          responses: { '201': { description: 'Created alias' }, ...ERROR_RESPONSES },
        },
      },
      '/links/{id}/rules': {
        get: { summary: 'List conditional routing rules', operationId: 'listRoutingRules', parameters: [ID_PARAM], responses: { '200': { description: 'Routing rules' }, ...ERROR_RESPONSES } },
        put: { summary: 'Replace ordered conditional routing rules', operationId: 'replaceRoutingRules', parameters: [ID_PARAM], responses: { '200': { description: 'Updated routing rules' }, ...ERROR_RESPONSES } },
        post: { summary: 'Simulate routing rule evaluation', operationId: 'simulateRoutingRules', parameters: [ID_PARAM], responses: { '200': { description: 'Simulated resolution' }, ...ERROR_RESPONSES } },
      },
      '/links/{id}/metrics': {
        get: {
          summary: 'Get link engagement metrics overview (summary, daily series, countries, cities, devices)',
          operationId: 'getLinkMetrics',
          parameters: [ID_PARAM, ...METRICS_QUERY_PARAMS],
          responses: { '200': { description: 'Link metrics overview' }, ...ERROR_RESPONSES },
        },
      },
      '/links/{id}/metrics/{dimension}': {
        get: {
          summary: 'Get granular single-link metrics by dimension (summary, daily, countries, cities, devices, os, browsers, referrers, referring_domains, hours)',
          operationId: 'getLinkMetricsByDimension',
          parameters: [ID_PARAM, METRIC_DIMENSION_PARAM, ...METRICS_QUERY_PARAMS],
          responses: {
            '200': { description: 'Dimensional engagement breakdown' },
            '400': { description: 'Unsupported dimension', content: { 'application/problem+json': { schema: { $ref: '#/components/schemas/ProblemDetails' } } } },
            ...ERROR_RESPONSES,
          },
        },
      },
      '/workspace/metrics/{dimension}': {
        get: {
          summary: 'Get workspace-wide engagement metrics by dimension across all links in the active environment',
          operationId: 'getWorkspaceMetricsByDimension',
          parameters: [METRIC_DIMENSION_PARAM, ...METRICS_QUERY_PARAMS],
          responses: {
            '200': { description: 'Workspace dimensional breakdown' },
            '400': { description: 'Unsupported dimension', content: { 'application/problem+json': { schema: { $ref: '#/components/schemas/ProblemDetails' } } } },
            ...ERROR_RESPONSES,
          },
        },
      },
      '/analytics/query': {
        post: {
          summary: 'Query daily scan rollups and breakdowns',
          operationId: 'queryAnalytics',
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    range_days: { type: 'integer', default: 30 },
                    link_id: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: { '200': { description: 'Aggregated analytics series' }, ...ERROR_RESPONSES },
        },
      },
      '/analytics/timeseries': {
        get: {
          summary: 'Query daily scan rollup timeseries',
          operationId: 'getAnalyticsTimeseries',
          parameters: [{ name: 'days', in: 'query', schema: { type: 'integer', default: 30 } }],
          responses: { '200': { description: 'Timeseries data' }, ...ERROR_RESPONSES },
        },
      },
      '/analytics/breakdown': {
        get: {
          summary: 'Query scan breakdown by device, country, referrer, hour, or rule',
          operationId: 'getAnalyticsBreakdown',
          parameters: [
            { name: 'dimension', in: 'query', schema: { type: 'string', enum: ['device', 'country', 'referrer', 'hour', 'rule'], default: 'device' } },
            { name: 'days', in: 'query', schema: { type: 'integer', default: 30 } },
          ],
          responses: { '200': { description: 'Breakdown buckets' }, ...ERROR_RESPONSES },
        },
      },
      '/analytics/summary': {
        get: {
          summary: 'Query period and lifetime scan totals',
          operationId: 'getAnalyticsSummary',
          parameters: [{ name: 'days', in: 'query', schema: { type: 'integer', default: 30 } }],
          responses: { '200': { description: 'Summary totals' }, ...ERROR_RESPONSES },
        },
      },
      '/pages': {
        get: { summary: 'List workspace pages', operationId: 'listPages', responses: { '200': { description: 'Pages list' }, ...ERROR_RESPONSES } },
        post: {
          summary: 'Create a draft page (live keys only)',
          operationId: 'createPage',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['title'],
                  properties: {
                    title: { type: 'string' },
                    slug: { type: 'string' },
                    kind: { type: 'string' },
                    look_id: { type: 'string' },
                    doc: { type: 'object' },
                  },
                },
              },
            },
          },
          responses: { '201': { description: 'Draft page' }, ...ERROR_RESPONSES },
        },
      },
      '/pages/{id}': {
        get: {
          summary: 'Get a single workspace page with draft/live is_edited status, content, and appearance',
          operationId: 'getPage',
          parameters: [ID_PARAM],
          responses: { '200': { description: 'Page detail' }, ...ERROR_RESPONSES },
        },
        patch: {
          summary: 'Update a page title, slug, doc, or look_id (preserves published snapshot so is_edited flips true)',
          operationId: 'updatePage',
          parameters: [ID_PARAM],
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    slug: { type: 'string' },
                    look_id: { type: 'string' },
                    doc: { type: 'object' },
                  },
                },
              },
            },
          },
          responses: { '200': { description: 'Updated page' }, '409': { description: 'Slug reserved or unavailable' }, ...ERROR_RESPONSES },
        },
        delete: {
          summary: 'Archive a workspace page (sets publication_state to archived)',
          operationId: 'deletePage',
          parameters: [ID_PARAM],
          responses: { '200': { description: 'Archived page' }, ...ERROR_RESPONSES },
        },
      },
      '/pages/{id}/publish': {
        post: { summary: 'Publish a page (paid or 1x free 30-day trial)', operationId: 'publishPage', parameters: [ID_PARAM], responses: { '200': { description: 'Published page' }, '402': { description: 'Trial exhausted' }, ...ERROR_RESPONSES } },
      },
      '/pages/{id}/publication': {
        get: { summary: 'Inspect page publication and free-trial timeline', operationId: 'getPagePublication', parameters: [ID_PARAM], responses: { '200': { description: 'Publication state' }, ...ERROR_RESPONSES } },
      },
      '/pages/{id}/extend': {
        post: { summary: 'Grant the one-time 5-day free trial extension', operationId: 'extendPageTrial', parameters: [ID_PARAM], responses: { '200': { description: 'Extended trial' }, '409': { description: 'Already used' }, ...ERROR_RESPONSES } },
      },
      '/pages/{id}/vcf': {
        get: { summary: 'Download vCard 3.0 (.vcf) for a page', operationId: 'downloadPageVcf', parameters: [ID_PARAM], responses: { '200': { description: 'text/vcard payload' }, ...ERROR_RESPONSES } },
      },
      '/templates': {
        get: {
          summary: 'List available page templates (50 templates)',
          operationId: 'listTemplates',
          parameters: [{ name: 'category', in: 'query', schema: { type: 'string' } }],
          responses: { '200': { description: 'Template catalog' }, ...ERROR_RESPONSES },
        },
      },
      '/looks': {
        get: {
          summary: 'List publish-time Looks for storefronts and digital cards (18 Looks)',
          operationId: 'listLooks',
          parameters: [{ name: 'target', in: 'query', schema: { type: 'string', enum: ['storefront', 'vcard'] } }],
          responses: { '200': { description: 'Looks catalog' }, ...ERROR_RESPONSES },
        },
      },
      '/wifi': {
        post: {
          summary: 'Create a write-only Wi-Fi QR code (never echoes password)',
          operationId: 'createWifiQr',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['ssid'],
                  properties: {
                    ssid: { type: 'string' },
                    password: { type: 'string' },
                    security: { type: 'string', enum: ['WPA', 'WEP', 'nopass'] },
                    hidden: { type: 'boolean' },
                    title: { type: 'string' },
                  },
                },
              },
            },
          },
          responses: { '201': { description: 'Wi-Fi QR SVG and metadata' }, ...ERROR_RESPONSES },
        },
      },
      '/imports': {
        get: { summary: 'List bulk import jobs (environment-isolated)', operationId: 'listImports', responses: { '200': { description: 'Import jobs' }, ...ERROR_RESPONSES } },
        post: {
          summary: 'Dry-run, save draft (save_draft: true), or commit a bulk import job',
          operationId: 'createImport',
          parameters: [IDEMPOTENCY_HEADER],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['rows'],
                  properties: {
                    kind: { type: 'string', default: 'dynamic_link' },
                    mode: { type: 'string', enum: ['create', 'update', 'upsert'] },
                    commit: { type: 'boolean', default: false },
                    save_draft: { type: 'boolean', default: false },
                    rows: {
                      type: 'array',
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
              },
            },
          },
          responses: { '200': { description: 'Dry-run summary' }, '201': { description: 'Draft or committed import job' }, ...ERROR_RESPONSES },
        },
      },
      '/imports/{id}': {
        get: { summary: 'Inspect a bulk import job and per-row results', operationId: 'getImport', parameters: [ID_PARAM], responses: { '200': { description: 'Import job detail' }, ...ERROR_RESPONSES } },
      },
      '/imports/{id}/apply': {
        post: { summary: 'Commit a reviewed bulk import job', operationId: 'applyImport', parameters: [ID_PARAM], responses: { '200': { description: 'Committed import job' }, ...ERROR_RESPONSES } },
      },
      '/imports/{id}/undo': {
        post: { summary: 'Undo a committed bulk import job (24h window)', operationId: 'undoImport', parameters: [ID_PARAM], responses: { '200': { description: 'Reverted import job' }, '410': { description: 'Revert window expired' }, ...ERROR_RESPONSES } },
      },
      '/domains': {
        get: { summary: 'List workspace custom domains (read-only)', operationId: 'listDomains', responses: { '200': { description: 'Custom domains' }, ...ERROR_RESPONSES } },
      },
      '/webhooks': {
        get: { summary: 'List signed webhook endpoints and supported_events', operationId: 'listWebhooks', responses: { '200': { description: 'Webhook endpoints' }, ...ERROR_RESPONSES } },
        post: {
          summary: 'Create webhook endpoint (DQR-Signature, Plus/Ultra)',
          operationId: 'createWebhook',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['url', 'events'],
                  properties: {
                    url: { type: 'string', format: 'uri' },
                    description: { type: 'string' },
                    events: { type: 'array', items: { type: 'string', enum: [...SUPPORTED_WEBHOOK_EVENTS] } },
                  },
                },
              },
            },
          },
          responses: { '201': { description: 'Created endpoint with one-time signing_secret' }, ...ERROR_RESPONSES },
        },
        delete: {
          summary: 'Delete webhook endpoint by query param ?id=',
          operationId: 'deleteWebhook',
          parameters: [{ name: 'id', in: 'query', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Deleted' }, ...ERROR_RESPONSES },
        },
      },
      '/webhooks/{id}': {
        patch: {
          summary: 'Update webhook events, enabled state, description, or rotate signing secret (24h dual-signature overlap)',
          operationId: 'updateWebhookById',
          parameters: [ID_PARAM],
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    events: { type: 'array', items: { type: 'string', enum: [...SUPPORTED_WEBHOOK_EVENTS] } },
                    enabled: { type: 'boolean' },
                    description: { type: 'string', maxLength: 240 },
                    rotate_secret: { type: 'boolean', description: 'Rotate signing secret with 24h dual-signature overlap (also accepts camelCase rotateSecret).' },
                  },
                },
              },
            },
          },
          responses: { '200': { description: 'Updated endpoint' }, ...ERROR_RESPONSES },
        },
        delete: { summary: 'Delete webhook endpoint by id', operationId: 'deleteWebhookById', parameters: [ID_PARAM], responses: { '200': { description: 'Deleted' }, ...ERROR_RESPONSES } },
      },
      '/webhooks/{id}/test': {
        post: { summary: 'Send a signed DQR-Signature test webhook ping', operationId: 'testWebhook', parameters: [ID_PARAM], responses: { '200': { description: 'Test delivery result' }, ...ERROR_RESPONSES } },
      },
      '/webhooks/{id}/deliveries': {
        get: { summary: 'List recent webhook delivery attempts', operationId: 'listWebhookDeliveries', parameters: [ID_PARAM], responses: { '200': { description: 'Delivery log' }, ...ERROR_RESPONSES } },
      },
      '/proposals': {
        get: { summary: 'List reviewable AI agent proposals', operationId: 'listProposals', responses: { '200': { description: 'Agent proposals' }, ...ERROR_RESPONSES } },
      },
      '/proposals/{id}/apply': {
        post: {
          summary: 'Approve and apply selected actions from an agent proposal',
          operationId: 'applyProposal',
          parameters: [ID_PARAM],
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    selected_action_ids: { type: 'array', items: { type: 'string' } },
                  },
                },
              },
            },
          },
          responses: { '200': { description: 'Applied proposal' }, ...ERROR_RESPONSES },
        },
      },
      '/usage': {
        get: { summary: 'Inspect plan limits, usage, and active downgrade grace status', operationId: 'getUsage', responses: { '200': { description: 'Usage summary' }, ...ERROR_RESPONSES } },
      },
    },
  };
}
