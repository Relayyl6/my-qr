// lib/api/v1/problem.ts — Thin adapter delegating to canonical RFC 9457 helper in lib/api/problem.ts
import { NextResponse } from 'next/server';
import {
  generateRequestId,
  problemResponse as canonicalProblemResponse,
  type ProblemCode,
} from '@/lib/api/problem';

export interface ProblemDetails {
  type: string;
  code: string;
  title: string;
  status: number;
  detail: string;
  request_id: string;
  instance?: string;
  errors?: Array<{ field: string; message: string }>;
}

const KNOWN_CODES = new Set<string>([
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
]);

export function buildProblemDetails(input: {
  code: string;
  title: string;
  status: number;
  detail: string;
  instance?: string;
  errors?: Array<{ field: string; message: string }>;
}): ProblemDetails {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://dynamicqr.co').replace(/\/+$/, '');
  return {
    type: `${baseUrl}/docs/errors#${input.code}`,
    code: input.code,
    title: input.title,
    status: input.status,
    detail: input.detail,
    request_id: generateRequestId(),
    ...(input.instance ? { instance: input.instance } : {}),
    ...(input.errors && input.errors.length > 0 ? { errors: input.errors } : {}),
  };
}

export function problemResponse(input: {
  code: string;
  title: string;
  status: number;
  detail: string;
  instance?: string;
  errors?: Array<{ field: string; message: string }>;
}): NextResponse {
  const canonicalCode: ProblemCode = KNOWN_CODES.has(input.code)
    ? (input.code as ProblemCode)
    : input.status === 401
      ? 'unauthenticated'
      : input.status === 403
        ? 'forbidden'
        : input.status === 404
          ? 'not_found'
          : input.status === 409
            ? 'conflict'
            : input.status === 422
              ? 'validation_error'
              : input.status >= 500
                ? 'internal_error'
                : 'invalid_request';

  return canonicalProblemResponse({
    code: canonicalCode,
    status: input.status,
    title: input.title,
    detail: input.detail,
    instance: input.instance,
    extra: {
      ...(input.code !== canonicalCode ? { code: input.code } : {}),
      ...(input.errors && input.errors.length > 0 ? { errors: input.errors } : {}),
    },
  });
}
