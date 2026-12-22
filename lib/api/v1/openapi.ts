// lib/api/v1/openapi.ts — Generated OpenAPI 3.1.0 specification (Workstream AF)

export function generateOpenApiSpec(baseUrl = 'https://my-qr-sandy.vercel.app') {
  return {
    openapi: '3.1.0',
    info: {
      title: 'DynamicQR Public REST API',
      version: '1.0.0',
      description:
        'Programmatic access to DynamicQR short links, QR codes, analytics rollups, pages, and Looks. Errors follow RFC 9457 (application/problem+json).',
    },
    servers: [{ url: `${baseUrl}/api/v1` }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          description: 'Workspace API key prefixed with dqr_live_ or dqr_test_.',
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
          required: ['id', 'shortCode', 'shortUrl', 'destinationUrl', 'published'],
          properties: {
            id: { type: 'string' },
            shortCode: { type: 'string' },
            shortUrl: { type: 'string', format: 'uri' },
            destinationUrl: { type: 'string', format: 'uri' },
            label: { type: ['string', 'null'] },
            published: { type: 'boolean' },
            scanCount: { type: 'integer' },
          },
        },
      },
    },
    security: [{ bearerAuth: [] }],
    paths: {
      '/links': {
        get: {
          summary: 'List workspace links',
          operationId: 'listLinks',
          responses: {
            '200': { description: 'Paginated list of links' },
            '401': { description: 'Unauthorized (RFC 9457 ProblemDetails)' },
          },
        },
        post: {
          summary: 'Create a dynamic link and QR code',
          operationId: 'createLink',
          responses: {
            '201': { description: 'Created link' },
            '400': { description: 'Validation error (RFC 9457 ProblemDetails)' },
          },
        },
      },
      '/analytics/query': {
        post: {
          summary: 'Query daily scan rollups and breakdowns',
          operationId: 'queryAnalytics',
          responses: {
            '200': { description: 'Aggregated analytics series' },
          },
        },
      },
    },
  };
}
