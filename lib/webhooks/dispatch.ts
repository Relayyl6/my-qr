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
  if (!ownerMeta || !ENTITLEMENTS[ownerMeta.ownerTier]?.routing_webhooks) {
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

/**
 * Non-blocking fire-and-forget wrapper for API mutations.
 */
export function emitWebhookEventAsync(options: {
  workspaceId: string;
  eventType: string;
  payload: Record<string, unknown>;
}) {
  void dispatchWebhookEvent(options).catch((err) => {
    console.error('[webhook dispatch]', err);
  });
}
