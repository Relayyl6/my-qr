// lib/api/v1/openapi.ts — Generated OpenAPI 3.1.0 specification (Workstream AF / Appendix E)

export function generateOpenApiSpec(baseUrl = 'https://my-qr-sandy.vercel.app') {
  return {
    openapi: '3.1.0',
    info: {
      title: 'DynamicQR Public REST API',
      version: '1.1.0',
      description:
        'Programmatic access to DynamicQR short links, QR rendering, aliases, routing rules, analytics rollups, webhooks (DQR-Signature), agent proposals, and plan usage. Errors follow RFC 9457 (application/problem+json).',
    },
    servers: [{ url: `${baseUrl}/api/v1` }],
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
          required: ['type', 'title', 'status', 'detail'],
          properties: {
            type: { type: 'string', format: 'uri' },
            title: { type: 'string' },
            status: { type: 'integer' },
            detail: { type: 'string' },
            instance: { type: 'string' },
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
      },
    },
    security: [{ bearerAuth: [] }],
    paths: {
      '/me': {
        get: { summary: 'Inspect authenticated workspace actor and scopes', operationId: 'getMe', responses: { '200': { description: 'Actor context' } } },
      },
      '/links': {
        get: { summary: 'List workspace links (environment-isolated)', operationId: 'listLinks', responses: { '200': { description: 'Paginated links' } } },
        post: { summary: 'Create a dynamic short link and QR code', operationId: 'createLink', responses: { '201': { description: 'Created link' } } },
      },
      '/links/{id}': {
        get: { summary: 'Get link with bare integer ETag', operationId: 'getLink', responses: { '200': { description: 'Link detail' } } },
        patch: { summary: 'Update link with If-Match optimistic concurrency', operationId: 'updateLink', responses: { '200': { description: 'Updated link' }, '412': { description: 'Stale version' } } },
        delete: { summary: 'Archive a link', operationId: 'deleteLink', responses: { '200': { description: 'Archived' } } },
      },
      '/links/{id}/qr': {
        get: { summary: 'Render SVG QR or scan-check JSON metadata', operationId: 'renderLinkQr', responses: { '200': { description: 'SVG or JSON QR payload' } } },
      },
      '/links/{id}/aliases': {
        get: { summary: 'List preserved back-half aliases', operationId: 'listLinkAliases', responses: { '200': { description: 'Aliases' } } },
        post: { summary: 'Attach an additional back-half alias', operationId: 'createLinkAlias', responses: { '201': { description: 'Created alias' } } },
      },
      '/links/{id}/rules': {
        get: { summary: 'List conditional routing rules', operationId: 'listRoutingRules', responses: { '200': { description: 'Routing rules' } } },
        post: { summary: 'Simulate routing rule evaluation', operationId: 'simulateRoutingRules', responses: { '200': { description: 'Simulated resolution' } } },
      },
      '/analytics/query': {
        post: { summary: 'Query daily scan rollups and breakdowns', operationId: 'queryAnalytics', responses: { '200': { description: 'Aggregated analytics series' } } },
      },
      '/analytics/timeseries': {
        get: { summary: 'Query daily scan rollup timeseries', operationId: 'getAnalyticsTimeseries', responses: { '200': { description: 'Timeseries data' } } },
      },
      '/webhooks': {
        get: { summary: 'List signed webhook endpoints', operationId: 'listWebhooks', responses: { '200': { description: 'Webhook endpoints' } } },
        post: { summary: 'Create webhook endpoint (DQR-Signature)', operationId: 'createWebhook', responses: { '201': { description: 'Created endpoint with one-time secret' } } },
        delete: { summary: 'Delete webhook endpoint', operationId: 'deleteWebhook', responses: { '200': { description: 'Deleted' } } },
      },
      '/proposals': {
        get: { summary: 'List reviewable AI agent proposals', operationId: 'listProposals', responses: { '200': { description: 'Agent proposals' } } },
      },
      '/usage': {
        get: { summary: 'Inspect plan limits, usage, and active GraceWindow', operationId: 'getUsage', responses: { '200': { description: 'Usage summary' } } },
      },
    },
  };
}
