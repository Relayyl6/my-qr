// lib/api/withProblemHandler.ts — Reusable RFC 9457 try/catch wrapper for Next.js App Router handlers
import type { NextRequest } from 'next/server';
import { problemResponse } from '@/lib/api/problem';

export function withProblemHandler<TContext = unknown>(
  label: string,
  handler: (req: NextRequest, ctx: TContext) => Promise<Response>
): (req: NextRequest, ctx: TContext) => Promise<Response> {
  return async (req: NextRequest, ctx: TContext): Promise<Response> => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      console.error(`[${label}] unhandled error:`, err);
      return problemResponse({
        code: 'internal_error',
        title: 'Internal server error',
        status: 500,
        detail: 'An unexpected error occurred while processing your request.',
      });
    }
  };
}
