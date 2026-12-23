import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
import { generateBase62Code } from '@/lib/short-url';
import { isReservedRootSlug } from '@/lib/short-url-reserved';
import { ENTITLEMENTS } from '@/lib/entitlements';
import { recordAuditEvent } from '@/lib/rbac/workspace';

export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/imports/[id]/apply
 * Atomically executes pending rows in a draft/validated import job while enforcing quotas & slug collisions.
 */
export const POST = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/imports/[id]/apply POST',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const auth = await resolveV1Auth(req, 'links:write');
    if (!auth.ok) {
      return problemResponse({
        code: auth.code,
        title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
        status: auth.status,
        detail: auth.detail,
      });
    }

    const { id } = await params;
    const job = await prisma.importJob.findFirst({
      where: { id, workspaceId: auth.actor.workspaceId },
      include: { rows: { orderBy: { rowNumber: 'asc' } } },
    });
    if (!job) {
      return problemResponse({
        code: 'not_found',
        title: 'Import job not found',
        status: 404,
        detail: `Import "${id}" not found.`,
      });
    }
    const jobEnv = ((job.options as { environment?: string } | null)?.environment || 'live') as 'live' | 'sandbox';
    if (jobEnv !== auth.actor.environment) {
      return problemResponse({
        code: 'not_found',
        title: 'Import job not found',
        status: 404,
        detail: `Import "${id}" not found in ${auth.actor.environment}.`,
      });
    }

    if (job.status === 'completed') {
      return NextResponse.json({
        data: { id: job.id, status: job.status, created_count: job.createdCount, failed_count: job.failedCount },
        request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
      });
    }

    if (job.status !== 'draft' && job.status !== 'pending' && job.status !== 'validated') {
      return problemResponse({
        code: 'conflict',
        title: 'Import job cannot be applied',
        status: 409,
        detail: `Import job in status "${job.status}" cannot be applied.`,
      });
    }

    const pendingRows = job.rows.filter((r) => r.status === 'pending' && r.action !== 'error');
    const ent = ENTITLEMENTS[auth.actor.tier];
    if (ent.links_total !== null && auth.actor.environment === 'live' && pendingRows.length > 0) {
      const activeCount = await prisma.qrLink.count({
        where: {
          userId: auth.actor.workspaceOwnerId,
          environment: auth.actor.environment,
          isArchived: false,
        },
      });
      if (activeCount + pendingRows.length > ent.links_total) {
        return problemResponse({
          code: 'limit_reached',
          title: 'Plan link limit reached',
          status: 402,
          detail: `Applying ${pendingRows.length} row(s) exceeds your plan limit of ${ent.links_total} active links (${activeCount} used).`,
        });
      }
    }

    // Claim the job atomically into 'running'
    const claimed = await prisma.importJob.updateMany({
      where: { id: job.id, workspaceId: auth.actor.workspaceId, status: job.status },
      data: { status: 'running', startedAt: new Date() },
    });
    if (claimed.count === 0) {
      return problemResponse({
        code: 'conflict',
        title: 'Import job state changed',
        status: 409,
        detail: 'Import job was updated concurrently.',
      });
    }

    let createdCount = job.createdCount;
    let failedCount = job.rows.filter((r) => r.status === 'failed').length;
    const usedCodes = new Set<string>();

    try {
      for (const row of pendingRows) {
        const data = (row.normalizedData || {}) as {
          label?: string;
          shortCode?: string;
          destinationUrl?: string;
        };
        if (!data.destinationUrl) {
          failedCount += 1;
          await prisma.importJobRow.update({
            where: { id: row.id },
            data: { status: 'failed', errors: ['Missing normalized destination URL.'] },
          });
          continue;
        }

        let code = (data.shortCode || '').trim();
        if (!code) {
          for (let i = 0; i < 8; i++) {
            const cand = generateBase62Code(5);
            if (isReservedRootSlug(cand) || usedCodes.has(cand.toLowerCase())) continue;
            const [clash, aliasClash] = await Promise.all([
              prisma.qrLink.findFirst({ where: { slugFold: cand.toLowerCase() }, select: { id: true } }),
              prisma.linkAlias.findUnique({ where: { slugFold: cand.toLowerCase() }, select: { id: true } }),
            ]);
            if (!clash && !aliasClash) {
              code = cand;
              break;
            }
          }
        }
        if (!code) code = generateBase62Code(7);

        try {
          const link = await prisma.qrLink.create({
            data: {
              userId: auth.actor.workspaceOwnerId,
              shortCode: code,
              slugFold: code.toLowerCase(),
              rootAllowed: true,
              qrPayloadKind: 'root',
              environment: jobEnv,
              destinationUrl: data.destinationUrl,
              label: data.label,
              published: true,
            },
          });
          usedCodes.add(code.toLowerCase());
          createdCount += 1;
          await prisma.importJobRow.update({
            where: { id: row.id },
            data: {
              status: 'committed',
              naturalKey: code.toLowerCase(),
              targetId: link.id,
              targetTable: 'QrLink',
            },
          });
        } catch (err: any) {
          failedCount += 1;
          await prisma.importJobRow.update({
            where: { id: row.id },
            data: {
              status: 'failed',
              errors: [err?.code === 'P2002' ? `Short code "${code}" is already taken.` : 'Failed to create link row.'],
            },
          });
        }
      }

      await prisma.importJob.update({
        where: { id: job.id },
        data: {
          status: 'completed',
          processedRows: job.rows.length,
          createdCount,
          failedCount,
          cursorRow: job.rows.length,
          completedAt: new Date(),
          revertAvailableUntil: new Date(Date.now() + 24 * 3_600_000),
        },
      });
    } catch (err) {
      await prisma.importJob
        .update({
          where: { id: job.id },
          data: { status: 'failed', createdCount, failedCount, errorSummary: 'Import execution interrupted.' },
        })
        .catch(() => {});
      throw err;
    }

    await recordAuditEvent({
      workspaceId: auth.actor.workspaceId,
      actorType: auth.actor.authType === 'session' ? 'user' : auth.actor.authType,
      actorId: auth.actor.apiKeyId || auth.actor.oauthTokenId || auth.actor.userId,
      actorLabel: auth.actor.apiKeyId ? `api_key:${auth.actor.apiKeyId.slice(-6)}` : auth.actor.userId,
      action: 'import.applied',
      resourceType: 'ImportJob',
      resourceId: job.id,
      after: { createdCount, failedCount },
      ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
      userAgent: req.headers.get('user-agent'),
    }).catch(() => {});

    return NextResponse.json({
      data: { id: job.id, status: 'completed', created_count: createdCount, failed_count: failedCount },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    });
  }
);
