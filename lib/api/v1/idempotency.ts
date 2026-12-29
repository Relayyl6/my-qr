// lib/api/v1/idempotency.ts — Reusable Idempotency-Key normalization, payload hashing, and replay persistence
import crypto from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

const IDEMPOTENCY_CONTROL_RE = /[\r\n\0]/;
const DEFAULT_TTL_HOURS = 24;

export interface ParsedIdempotencyKey {
  ok: true;
  key: string | null;
}

export interface InvalidIdempotencyKey {
  ok: false;
  message: string;
}

export function parseIdempotencyKey(raw: string | null | undefined): ParsedIdempotencyKey | InvalidIdempotencyKey {
  if (raw === null || raw === undefined) return { ok: true, key: null };
  const trimmed = String(raw).trim();
  if (!trimmed) return { ok: true, key: null };
  if (trimmed.length > 128) {
    return { ok: false, message: 'Idempotency-Key header must be 128 characters or fewer.' };
  }
  if (IDEMPOTENCY_CONTROL_RE.test(trimmed)) {
    return { ok: false, message: 'Idempotency-Key header must not contain control characters.' };
  }
  return { ok: true, key: trimmed };
}

function canonicalize(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(canonicalize);
  const record = value as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(record).sort()) {
    const entry = record[key];
    if (entry !== undefined) {
      sorted[key] = canonicalize(entry);
    }
  }
  return sorted;
}

export function hashCanonicalPayload(payload: unknown): string {
  const serialized = JSON.stringify(canonicalize(payload));
  return crypto.createHash('sha256').update(serialized, 'utf8').digest('hex');
}

export type IdempotencyLookupResult =
  | { hit: 'miss' }
  | { hit: 'conflict' }
  | {
      hit: 'replay';
      statusCode: number;
      responseBody: Record<string, unknown>;
      responseHeaders: Record<string, string>;
    };

export async function readIdempotencyRecord(input: {
  workspaceId: string;
  key: string;
  method: string;
  path: string;
  requestBodyHash: string;
}): Promise<IdempotencyLookupResult> {
  const existing = await prisma.idempotencyRecord
    .findUnique({
      where: {
        workspaceId_key_method_path: {
          workspaceId: input.workspaceId,
          key: input.key,
          method: input.method.toUpperCase(),
          path: input.path,
        },
      },
    })
    .catch(() => null);

  if (!existing) return { hit: 'miss' };

  if (existing.expiresAt.getTime() <= Date.now()) {
    void prisma.idempotencyRecord
      .delete({ where: { id: existing.id } })
      .catch(() => {});
    return { hit: 'miss' };
  }

  if (existing.requestBodyHash !== input.requestBodyHash) {
    return { hit: 'conflict' };
  }

  const rawHeaders =
    existing.responseHeaders && typeof existing.responseHeaders === 'object' && !Array.isArray(existing.responseHeaders)
      ? (existing.responseHeaders as Record<string, unknown>)
      : {};
  const responseHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawHeaders)) {
    if (typeof v === 'string') responseHeaders[k] = v;
  }

  const responseBody =
    existing.responseBody && typeof existing.responseBody === 'object' && !Array.isArray(existing.responseBody)
      ? (existing.responseBody as Record<string, unknown>)
      : {};

  return {
    hit: 'replay',
    statusCode: existing.statusCode,
    responseBody,
    responseHeaders,
  };
}

export async function storeIdempotencyRecord(input: {
  workspaceId: string;
  key: string;
  method: string;
  path: string;
  requestBodyHash: string;
  statusCode: number;
  responseBody: Record<string, unknown>;
  responseHeaders?: Record<string, string>;
  ttlHours?: number;
}): Promise<void> {
  const method = input.method.toUpperCase();
  const expiresAt = new Date(Date.now() + (input.ttlHours ?? DEFAULT_TTL_HOURS) * 3_600_000);
  const headersJson = (input.responseHeaders ?? {}) as Prisma.InputJsonValue;
  const bodyJson = input.responseBody as Prisma.InputJsonValue;

  try {
    await prisma.idempotencyRecord.create({
      data: {
        workspaceId: input.workspaceId,
        key: input.key,
        method,
        path: input.path,
        requestBodyHash: input.requestBodyHash,
        statusCode: input.statusCode,
        responseHeaders: headersJson,
        responseBody: bodyJson,
        expiresAt,
      },
    });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      // Only overwrite if the existing entry had expired
      await prisma.idempotencyRecord
        .updateMany({
          where: {
            workspaceId: input.workspaceId,
            key: input.key,
            method,
            path: input.path,
            expiresAt: { lte: new Date() },
          },
          data: {
            requestBodyHash: input.requestBodyHash,
            statusCode: input.statusCode,
            responseHeaders: headersJson,
            responseBody: bodyJson,
            expiresAt,
          },
        })
        .catch(() => {});
      return;
    }
    console.error('[idempotency store]', err);
  }
}
