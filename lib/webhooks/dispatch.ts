// lib/webhooks/dispatch.ts — Real event-driven webhook fan-out, delivery logging,
// exponential backoff scheduling, and automatic disable on repeated failures.
import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { decryptWebhookSecret, sendSignedWebhookHttp } from '@/lib/webhooks/security';
import { resolveWorkspaceOwnerTier } from '@/lib/rbac/workspace';
import { ENTITLEMENTS } from '@/lib/entitlements';

const MAX_CONSECUTIVE_FAILURES = 10;

export async function dispatchWebhookEvent(options: {
  workspaceId: string;
  eventType: string;
  payload: Record<string, unknown>;
}): Promise<{ dispatched: number; succeeded: number; failed: number }> {
  const { workspaceId, eventType, payload } = options;
  if (!workspaceId || !eventType) {
    return { dispatched: 0, succeeded: 0, failed: 0 };
  }

  const ownerMeta = await resolveWorkspaceOwnerTier(workspaceId).catch(() => null);
  if (
    !ownerMeta ||
    ownerMeta.isDeactivated ||
    ownerMeta.deletionRequestedAt ||
    !ENTITLEMENTS[ownerMeta.ownerTier]?.routing_webhooks
  ) {
    return { dispatched: 0, succeeded: 0, failed: 0 };
  }

  let endpoints: Array<{
    id: string;
    url: string;
    events: string[];
    secretEncrypted: string;
    previousSecretEncrypted: string | null;
    secretOverlapEndsAt: Date | null;
    consecutiveFailures: number;
  }> = [];

  try {
    endpoints = await prisma.webhookEndpoint.findMany({
      where: {
        workspaceId,
        enabled: true,
      },
      select: {
        id: true,
        url: true,
        events: true,
        secretEncrypted: true,
        previousSecretEncrypted: true,
        secretOverlapEndsAt: true,
        consecutiveFailures: true,
      },
    });
  } catch {
    return { dispatched: 0, succeeded: 0, failed: 0 };
  }

  const matched = endpoints.filter(
    (ep) => ep.events.includes('*') || ep.events.includes(eventType)
  );
  if (matched.length === 0) {
    return { dispatched: 0, succeeded: 0, failed: 0 };
  }

  let succeeded = 0;
  let failed = 0;

  await Promise.allSettled(
    matched.map(async (ep) => {
      const eventId = `evt_${crypto.randomBytes(10).toString('hex')}`;
      const secret = decryptWebhookSecret(ep.secretEncrypted);
      if (!secret) {
        failed += 1;
        await prisma.webhookDelivery
          .create({
            data: {
              endpointId: ep.id,
              workspaceId,
              eventId,
              eventType,
              payloadJson: payload as Prisma.InputJsonValue,
              status: 'dead_letter',
              attemptCount: 1,
              lastError:
                'Legacy webhook secret cannot be decrypted. Please rotate this endpoint signing secret.',
            },
          })
          .catch(() => {});
        return;
      }

      const overlapActive =
        Boolean(ep.previousSecretEncrypted && ep.secretOverlapEndsAt) &&
        ep.secretOverlapEndsAt!.getTime() > Date.now();
      const previousSecret = overlapActive
        ? decryptWebhookSecret(ep.previousSecretEncrypted)
        : null;

      const delivery = await sendSignedWebhookHttp({
        url: ep.url,
        secret,
        previousSecret,
        eventType,
        eventId,
        payload,
        timeoutMs: 8000,
      });

      const nextRetryAt = delivery.ok ? null : new Date(Date.now() + 5 * 60_000);

      await prisma.webhookDelivery
        .create({
          data: {
            endpointId: ep.id,
            workspaceId,
            eventId,
            eventType,
            payloadJson: {
              id: eventId,
              type: eventType,
              data: payload,
            } as Prisma.InputJsonValue,
            status: delivery.ok ? 'delivered' : 'retrying',
            attemptCount: 1,
            lastStatusCode: delivery.httpStatus,
            lastLatencyMs: delivery.responseTimeMs,
            lastResponseSnippet: delivery.responseBodySnippet,
            lastError: delivery.errorMessage,
            nextRetryAt,
            deliveredAt: delivery.ok ? new Date() : null,
          },
        })
        .catch(() => {});

      if (delivery.ok) {
        succeeded += 1;
        await prisma.webhookEndpoint
          .update({
            where: { id: ep.id },
            data: { consecutiveFailures: 0, disabledReason: null },
          })
          .catch(() => {});
      } else {
        failed += 1;
        const inc = await prisma.webhookEndpoint
          .update({
            where: { id: ep.id },
            data: { consecutiveFailures: { increment: 1 } },
            select: { consecutiveFailures: true },
          })
          .catch(() => null);
        if (inc && inc.consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
          await prisma.webhookEndpoint
            .update({
              where: { id: ep.id },
              data: {
                enabled: false,
                disabledReason: `Auto-disabled after ${inc.consecutiveFailures} consecutive failed deliveries (${delivery.errorMessage || 'unknown error'}).`,
              },
            })
            .catch(() => {});
        }
      }
    })
  );

  return { dispatched: matched.length, succeeded, failed };
}

type VercelRequestContext = {
  get?: () => { waitUntil?: (promise: Promise<unknown>) => void } | undefined;
};

const VERCEL_REQUEST_CONTEXT_SYMBOL = Symbol.for('@vercel/request-context');

/**
 * Registers background work with the serverless platform `waitUntil` hook when available
 * (keeping Vercel functions alive after the HTTP response flushes on Next.js 14),
 * falling back cleanly to non-blocking fire-and-forget in standard Node/dev runtimes.
 */
export function scheduleBackgroundTask(promise: Promise<unknown>): boolean {
  const safePromise = promise.catch((err) => {
    console.error('[webhook dispatch]', err);
  });
  const ctx = (globalThis as Record<symbol, VercelRequestContext | undefined>)[
    VERCEL_REQUEST_CONTEXT_SYMBOL
  ];
  const waitUntil = ctx?.get?.()?.waitUntil;
  if (typeof waitUntil === 'function') {
    waitUntil(safePromise);
    return true;
  }
  void safePromise;
  return false;
}

/**
 * Non-blocking wrapper for API mutations that uses platform `waitUntil` on serverless runtimes.
 */
export function emitWebhookEventAsync(options: {
  workspaceId: string;
  eventType: string;
  payload: Record<string, unknown>;
}) {
  scheduleBackgroundTask(dispatchWebhookEvent(options));
}

const BACKOFF_MS = [5 * 60_000, 15 * 60_000, 45 * 60_000, 2 * 60 * 60_000, 6 * 60 * 60_000];

export function computeNextRetryDate(attemptCount: number, now = Date.now()): Date {
  const idx = Math.max(0, Math.min(BACKOFF_MS.length - 1, attemptCount - 1));
  return new Date(now + BACKOFF_MS[idx]);
}

/**
 * Processes due `WebhookDelivery` rows in status `'retrying'` with exponential backoff
 * and transitions exhausted rows to `'dead_letter'`.
 */
export async function retryPendingWebhookDeliveries(batchSize = 50): Promise<{
  checked: number;
  delivered: number;
  retrying: number;
  deadLettered: number;
}> {
  const now = new Date();
  const leaseUntil = new Date(now.getTime() + 5 * 60_000);
  const due = await prisma.webhookDelivery.findMany({
    where: {
      OR: [
        { status: 'retrying', nextRetryAt: { lte: now } },
        { status: 'pending', nextRetryAt: { lte: now } },
      ],
    },
    include: {
      endpoint: {
        select: {
          id: true,
          url: true,
          enabled: true,
          secretEncrypted: true,
          previousSecretEncrypted: true,
          secretOverlapEndsAt: true,
        },
      },
    },
    orderBy: { nextRetryAt: 'asc' },
    take: Math.max(1, Math.min(200, batchSize)),
  });

  let delivered = 0;
  let retrying = 0;
  let deadLettered = 0;

  for (const row of due) {
    // Atomically lease the row so concurrent cron invocations never double-deliver
    const claim = await prisma.webhookDelivery.updateMany({
      where: {
        id: row.id,
        OR: [
          { status: 'retrying', nextRetryAt: { lte: now } },
          { status: 'pending', nextRetryAt: { lte: now } },
        ],
      },
      data: { status: 'pending', nextRetryAt: leaseUntil },
    });
    if (claim.count !== 1) continue;

    try {

    const ownerMeta = await resolveWorkspaceOwnerTier(row.workspaceId).catch(() => null);
    if (
      !ownerMeta ||
      ownerMeta.isDeactivated ||
      ownerMeta.deletionRequestedAt ||
      !ENTITLEMENTS[ownerMeta.ownerTier]?.routing_webhooks
    ) {
      await prisma.webhookDelivery.update({
        where: { id: row.id },
        data: { status: 'dead_letter', nextRetryAt: null, lastError: 'Workspace no longer eligible for webhooks.' },
      });
      deadLettered += 1;
      continue;
    }

    if (!row.endpoint || !row.endpoint.enabled) {
      await prisma.webhookDelivery.update({
        where: { id: row.id },
        data: { status: 'dead_letter', nextRetryAt: null, lastError: 'Webhook endpoint is disabled or removed.' },
      });
      deadLettered += 1;
      continue;
    }

    const secret = decryptWebhookSecret(row.endpoint.secretEncrypted);
    if (!secret) {
      await prisma.webhookDelivery.update({
        where: { id: row.id },
        data: { status: 'dead_letter', nextRetryAt: null, lastError: 'Webhook signing secret cannot be decrypted.' },
      });
      deadLettered += 1;
      continue;
    }

    const overlapActive =
      Boolean(row.endpoint.previousSecretEncrypted && row.endpoint.secretOverlapEndsAt) &&
      row.endpoint.secretOverlapEndsAt!.getTime() > Date.now();
    const previousSecret = overlapActive ? decryptWebhookSecret(row.endpoint.previousSecretEncrypted) : null;

    const rawPayload = (row.payloadJson && typeof row.payloadJson === 'object' ? row.payloadJson : {}) as Record<string, unknown>;
    const innerPayload =
      rawPayload.data && typeof rawPayload.data === 'object'
        ? (rawPayload.data as Record<string, unknown>)
        : rawPayload;

    const res = await sendSignedWebhookHttp({
      url: row.endpoint.url,
      secret,
      previousSecret,
      eventType: row.eventType,
      eventId: row.eventId,
      payload: innerPayload,
      timeoutMs: 5000,
    });

    const nextAttempt = (row.attemptCount || 1) + 1;
    const maxAttempts = row.maxAttempts || 5;

    if (res.ok) {
      delivered += 1;
      await prisma.webhookDelivery.update({
        where: { id: row.id },
        data: {
          status: 'delivered',
          attemptCount: nextAttempt,
          lastStatusCode: res.httpStatus,
          lastLatencyMs: res.responseTimeMs,
          lastResponseSnippet: res.responseBodySnippet,
          lastError: null,
          nextRetryAt: null,
          deliveredAt: new Date(),
        },
      });
      await prisma.webhookEndpoint
        .update({
          where: { id: row.endpoint.id },
          data: { consecutiveFailures: 0, disabledReason: null },
        })
        .catch(() => {});
    } else if (nextAttempt >= maxAttempts) {
      deadLettered += 1;
      await prisma.webhookDelivery.update({
        where: { id: row.id },
        data: {
          status: 'dead_letter',
          attemptCount: nextAttempt,
          lastStatusCode: res.httpStatus,
          lastLatencyMs: res.responseTimeMs,
          lastResponseSnippet: res.responseBodySnippet,
          lastError: res.errorMessage || 'Max retry attempts reached.',
          nextRetryAt: null,
        },
      });
      const inc = await prisma.webhookEndpoint
        .update({
          where: { id: row.endpoint.id },
          data: { consecutiveFailures: { increment: 1 } },
          select: { consecutiveFailures: true },
        })
        .catch(() => null);
      if (inc && inc.consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
        await prisma.webhookEndpoint
          .update({
            where: { id: row.endpoint.id },
            data: {
              enabled: false,
              disabledReason: `Auto-disabled after ${inc.consecutiveFailures} consecutive failed deliveries.`,
            },
          })
          .catch(() => {});
      }
    } else {
      retrying += 1;
      await prisma.webhookDelivery.update({
        where: { id: row.id },
        data: {
          status: 'retrying',
          attemptCount: nextAttempt,
          lastStatusCode: res.httpStatus,
          lastLatencyMs: res.responseTimeMs,
          lastResponseSnippet: res.responseBodySnippet,
          lastError: res.errorMessage,
          nextRetryAt: computeNextRetryDate(nextAttempt),
        },
      });
    }
    } catch (err) {
      // Never strand claimed deliveries in 'pending' forever on unexpected errors
      retrying += 1;
      await prisma.webhookDelivery
        .updateMany({
          where: { id: row.id, status: 'pending' },
          data: {
            status: 'retrying',
            nextRetryAt: computeNextRetryDate((row.attemptCount || 1) + 1),
            lastError: err instanceof Error ? err.message.slice(0, 240) : 'Retry worker error',
          },
        })
        .catch(() => {});
    }
  }

  return { checked: due.length, delivered, retrying, deadLettered };
}
