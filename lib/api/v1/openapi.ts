// lib/api/v1/openapi.ts — Generated OpenAPI 3.1.0 specification

export function generateOpenApiSpec(baseUrl = 'https://dynamicqr.co') {
  return {
    openapi: '3.1.0',
    info: {
      title: 'DynamicQR Public REST API',
      version: '1.2.0',
      description:
        'Programmatic REST API for DynamicQR short links, QR rendering and styles, back-half aliases, conditional routing rules, analytics rollups, pages, templates, publish-time Looks, Wi-Fi codes, bulk imports, custom domains, signed webhooks (DQR-Signature), agent proposals, and plan usage. Errors follow RFC 9457 (application/problem+json).',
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
      '/links/{id}/archive': {
        post: { summary: 'Archive a link explicitly', operationId: 'archiveLink', responses: { '200': { description: 'Archived link' } } },
      },
      '/links/{id}/qr': {
        get: { summary: 'Render SVG QR or scan-check JSON metadata', operationId: 'renderLinkQr', responses: { '200': { description: 'SVG or JSON QR payload' } } },
      },
      '/links/{id}/qr-style': {
        put: { summary: 'Update saved QR styling with scannability validation', operationId: 'updateLinkQrStyle', responses: { '200': { description: 'Updated QR style' }, '422': { description: 'Failed scannability check' } } },
      },
      '/links/{id}/aliases': {
        get: { summary: 'List preserved back-half aliases', operationId: 'listLinkAliases', responses: { '200': { description: 'Aliases' } } },
        post: { summary: 'Attach an additional back-half alias', operationId: 'createLinkAlias', responses: { '201': { description: 'Created alias' } } },
      },
      '/links/{id}/rules': {
        get: { summary: 'List conditional routing rules', operationId: 'listRoutingRules', responses: { '200': { description: 'Routing rules' } } },
        put: { summary: 'Replace ordered conditional routing rules', operationId: 'replaceRoutingRules', responses: { '200': { description: 'Updated routing rules' } } },
        post: { summary: 'Simulate routing rule evaluation', operationId: 'simulateRoutingRules', responses: { '200': { description: 'Simulated resolution' } } },
      },
      '/analytics/query': {
        post: { summary: 'Query daily scan rollups and breakdowns', operationId: 'queryAnalytics', responses: { '200': { description: 'Aggregated analytics series' } } },
      },
      '/analytics/timeseries': {
        get: { summary: 'Query daily scan rollup timeseries', operationId: 'getAnalyticsTimeseries', responses: { '200': { description: 'Timeseries data' } } },
      },
      '/analytics/breakdown': {
        get: { summary: 'Query scan breakdown by device, country, referrer, hour, or rule', operationId: 'getAnalyticsBreakdown', responses: { '200': { description: 'Breakdown buckets' } } },
      },
      '/analytics/summary': {
        get: { summary: 'Query period and lifetime scan totals', operationId: 'getAnalyticsSummary', responses: { '200': { description: 'Summary totals' } } },
      },
      '/pages': {
        get: { summary: 'List workspace pages', operationId: 'listPages', responses: { '200': { description: 'Pages list' } } },
        post: { summary: 'Create a draft page', operationId: 'createPage', responses: { '201': { description: 'Draft page' } } },
      },
      '/pages/{id}/publish': {
        post: { summary: 'Publish a page (paid or 1x free 30-day trial)', operationId: 'publishPage', responses: { '200': { description: 'Published page' }, '402': { description: 'Trial exhausted' } } },
      },
      '/pages/{id}/publication': {
        get: { summary: 'Inspect page publication and free-trial timeline', operationId: 'getPagePublication', responses: { '200': { description: 'Publication state' } } },
      },
      '/pages/{id}/extend': {
        post: { summary: 'Grant the one-time 5-day free trial extension', operationId: 'extendPageTrial', responses: { '200': { description: 'Extended trial' }, '409': { description: 'Already used' } } },
      },
      '/pages/{id}/vcf': {
        get: { summary: 'Download vCard 3.0 (.vcf) for a page', operationId: 'downloadPageVcf', responses: { '200': { description: 'text/vcard payload' } } },
      },
      '/templates': {
        get: { summary: 'List available page templates', operationId: 'listTemplates', responses: { '200': { description: 'Template catalog' } } },
      },
      '/looks': {
        get: { summary: 'List publish-time Looks for storefronts and digital cards', operationId: 'listLooks', responses: { '200': { description: 'Looks catalog' } } },
      },
      '/wifi': {
        post: { summary: 'Create a write-only Wi-Fi QR code (never echoes password)', operationId: 'createWifiQr', responses: { '201': { description: 'Wi-Fi QR SVG and metadata' } } },
      },
      '/imports': {
        get: { summary: 'List bulk import jobs', operationId: 'listImports', responses: { '200': { description: 'Import jobs' } } },
        post: { summary: 'Dry-run or commit a bulk import job', operationId: 'createImport', responses: { '200': { description: 'Dry-run summary' }, '201': { description: 'Committed import job' } } },
      },
      '/imports/{id}': {
        get: { summary: 'Inspect a bulk import job and per-row results', operationId: 'getImport', responses: { '200': { description: 'Import job detail' } } },
      },
      '/imports/{id}/apply': {
        post: { summary: 'Commit a reviewed bulk import job', operationId: 'applyImport', responses: { '200': { description: 'Committed import job' } } },
      },
      '/imports/{id}/undo': {
        post: { summary: 'Undo a committed bulk import job', operationId: 'undoImport', responses: { '200': { description: 'Reverted import job' } } },
      },
      '/domains': {
        get: { summary: 'List workspace custom domains (read-only)', operationId: 'listDomains', responses: { '200': { description: 'Custom domains' } } },
      },
      '/webhooks': {
        get: { summary: 'List signed webhook endpoints', operationId: 'listWebhooks', responses: { '200': { description: 'Webhook endpoints' } } },
        post: { summary: 'Create webhook endpoint (DQR-Signature)', operationId: 'createWebhook', responses: { '201': { description: 'Created endpoint with one-time secret' } } },
        delete: { summary: 'Delete webhook endpoint by query or body id', operationId: 'deleteWebhook', responses: { '200': { description: 'Deleted' } } },
      },
      '/webhooks/{id}': {
        patch: { summary: 'Update webhook URL, events, enabled state, or rotate signing secret', operationId: 'updateWebhookById', responses: { '200': { description: 'Updated endpoint' } } },
        delete: { summary: 'Delete webhook endpoint by id', operationId: 'deleteWebhookById', responses: { '200': { description: 'Deleted' } } },
      },
      '/webhooks/{id}/test': {
        post: { summary: 'Send a signed DQR-Signature test webhook ping', operationId: 'testWebhook', responses: { '200': { description: 'Test delivery result' } } },
      },
      '/webhooks/{id}/deliveries': {
        get: { summary: 'List recent webhook delivery attempts', operationId: 'listWebhookDeliveries', responses: { '200': { description: 'Delivery log' } } },
      },
      '/proposals': {
        get: { summary: 'List reviewable AI agent proposals', operationId: 'listProposals', responses: { '200': { description: 'Agent proposals' } } },
      },
      '/proposals/{id}/apply': {
        post: { summary: 'Approve and apply an agent proposal', operationId: 'applyProposal', responses: { '200': { description: 'Applied proposal' } } },
      },
      '/usage': {
        get: { summary: 'Inspect plan limits, usage, and active downgrade grace status', operationId: 'getUsage', responses: { '200': { description: 'Usage summary' } } },
      },
    },
  };
}
