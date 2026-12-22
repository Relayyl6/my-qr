// lib/api/v1/problem.ts — RFC 9457 Problem Details helper (Workstream AF)
import { NextResponse } from 'next/server';
import { APP_URL } from '@/lib/config';

export interface ProblemDetails {
  type: string;
  code: string;
  title: string;
  status: number;
  detail: string;
  instance?: string;
  errors?: Array<{ field: string; message: string }>;
}

export function buildProblemDetails(input: {
  code: string;
  title: string;
  status: number;
  detail: string;
  instance?: string;
  errors?: Array<{ field: string; message: string }>;
}): ProblemDetails {
  return {
    type: `${APP_URL}/docs#errors`,
    code: input.code,
    title: input.title,
    status: input.status,
    detail: input.detail,
    ...(input.instance ? { instance: input.instance } : {}),
    ...(input.errors && input.errors.length > 0 ? { errors: input.errors } : {}),
  };
}

export function problemResponse(input: Parameters<typeof buildProblemDetails>[0]): NextResponse {
  const body = buildProblemDetails(input);
  return new NextResponse(JSON.stringify(body), {
    status: body.status,
    headers: {
      'Content-Type': 'application/problem+json; charset=utf-8',
    },
  });
}
