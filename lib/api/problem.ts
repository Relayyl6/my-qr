/**
 * Canonical RFC 9457 `application/problem+json` error builder & Appendix E14 registry.
 * Shared across REST API v1, MCP, and internal route handlers.
 */
import crypto from 'crypto';
import { NextResponse } from 'next/server';

export type ProblemCode =
  | 'invalid_request'
  | 'validation_error'
  | 'unauthenticated'
  | 'limit_reached'
  | 'ai_budget_exceeded'
  | 'entitlement_required'
  | 'forbidden'
  | 'ip_not_allowed'
  | 'sandbox_restricted'
  | 'not_found'
  | 'conflict'
  | 'slug_unavailable'
  | 'idempotency_conflict'
  | 'stale_version'
  | 'reputation_blocked'
  | 'challenge_failed'
  | 'qr_not_scannable'
  | 'rate_limited'
  | 'internal_error';

const DEFAULT_TITLES: Record<ProblemCode, string> = {
  invalid_request: 'Invalid request parameters',
  validation_error: 'Validation failed',
  unauthenticated: 'Authentication required',
  limit_reached: 'Plan limit reached',
  ai_budget_exceeded: 'Monthly AI budget reached',
  entitlement_required: 'Feature requires a higher plan',
  forbidden: 'Insufficient role or scope',
  ip_not_allowed: 'Request IP outside API key allowlist',
  sandbox_restricted: 'Sandbox keys cannot modify live resources',
  not_found: 'Resource not found',
  conflict: 'Resource conflict',
  slug_unavailable: 'Custom back-half unavailable or reserved',
  idempotency_conflict: 'Idempotency-Key reused with a different request payload',
  stale_version: 'Resource version mismatch',
  reputation_blocked: 'Destination blocked by safety check',
  challenge_failed: 'Verification check failed',
  qr_not_scannable: 'QR style failed scannability check',
  rate_limited: 'Rate limit exceeded',
  internal_error: 'Unexpected server error',
};

const DEFAULT_STATUS: Record<ProblemCode, number> = {
  invalid_request: 400,
  validation_error: 422,
  unauthenticated: 401,
  limit_reached: 402,
  ai_budget_exceeded: 402,
  entitlement_required: 403,
  forbidden: 403,
  ip_not_allowed: 403,
  sandbox_restricted: 403,
  not_found: 404,
  conflict: 409,
  slug_unavailable: 409,
  idempotency_conflict: 409,
  stale_version: 412,
  reputation_blocked: 422,
  challenge_failed: 403,
  qr_not_scannable: 422,
  rate_limited: 429,
  internal_error: 500,
};

export function generateRequestId(): string {
  return `req_${crypto.randomBytes(8).toString('hex')}`;
}

export function createPrefixedId(
  prefix: 'lnk' | 'als' | 'pg' | 'imp' | 'wh' | 'evt' | 'prp' | 'ast' | 'req',
  rawId?: string
): string {
  if (rawId) {
    return rawId.startsWith(`${prefix}_`) ? rawId : `${prefix}_${rawId}`;
  }
  return `${prefix}_${crypto.randomBytes(10).toString('base64url')}`;
}

export interface ProblemOptions {
  code: ProblemCode;
  status?: number;
  title?: string;
  detail?: string;
  instance?: string;
  requestId?: string;
  extra?: Record<string, unknown>;
  headers?: Record<string, string>;
}

export function problemResponse(opts: ProblemOptions): NextResponse {
  const status = opts.status ?? DEFAULT_STATUS[opts.code];
  const requestId = opts.requestId ?? generateRequestId();
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://dynamicqr.co').replace(/\/+$/, '');

  const body = {
    type: `${baseUrl}/docs/errors#${opts.code}`,
    title: opts.title ?? DEFAULT_TITLES[opts.code],
    status,
    detail: opts.detail ?? DEFAULT_TITLES[opts.code],
    instance: opts.instance,
    code: opts.code,
    request_id: requestId,
    ...(opts.extra ?? {}),
  };

  return new NextResponse(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/problem+json; charset=utf-8',
      'X-Request-Id': requestId,
      ...(opts.headers ?? {}),
    },
  });
}
