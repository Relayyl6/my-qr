import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { validateBulkLinkRows } from '@/lib/import/registry';
import { generateBase62Code } from '@/lib/short-url';
import { isReservedRootSlug } from '@/lib/short-url-reserved';
import { ENTITLEMENTS } from '@/lib/entitlements';
import { recordAuditEvent } from '@/lib/rbac/workspace';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
import { hashCanonicalPayload, parseIdempotencyKey } from '@/lib/api/v1/idempotency';

export const dynamic = 'force-dynamic';

/**
 * GET / POST /api/v1/imports
 */
export const GET = withProblemHandler('v1/imports GET', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'links:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const allJobs = await prisma.importJob.findMany({
    where: { workspaceId: auth.actor.workspaceId },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  const jobs = allJobs
    .filter((j) => (((j.options as { environment?: string } | null)?.environment || 'live') === auth.actor.environment))
    .slice(0, 25);

  return NextResponse.json({
    data: jobs.map((j) => ({
      id: j.id,
      kind: j.kind,
      mode: j.mode,
      status: j.status,
      total_rows: j.totalRows,
      created_count: j.createdCount,
      failed_count: j.failedCount,
      created_at: j.createdAt.toISOString(),
    })),
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});

export const POST = withProblemHandler('v1/imports POST', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'links:write');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const body = (await req.json().catch(() => null)) as {
    kind?: string;
    mode?: string;
    commit?: boolean;
    save_draft?: boolean;
    persist_draft?: boolean;
    idempotencyKey?: string;
    rows?: Array<{ rowNumber?: number; destinationUrl: string; label?: string; customBackHalf?: string }>;
  } | null;

  const ent = ENTITLEMENTS[auth.actor.tier];
  const maxRows = ent?.bulk_import_rows_per_job ?? 0;
  if (maxRows <= 0) {
    return problemResponse({
      code: 'entitlement_required',
      title: 'Bulk import requires an account',
      status: 403,
      detail: 'Sign in to run bulk imports (Free includes up to 25 rows per job; higher tiers support larger batches).',
    });
  }

  if (!body || !Array.isArray(body.rows) || body.rows.length === 0) {
    return problemResponse({
      code: 'validation_error',
      title: 'Invalid import rows',
      status: 422,
      detail: `Provide between 1 and ${maxRows} rows.`,
    });
  }

  if (body.rows.length > maxRows) {
    return problemResponse({
      code: 'limit_reached',
      title: 'Import row limit exceeded',
      status: 402,
      detail: `Your plan allows up to ${maxRows} rows per bulk import job.`,
    });
  }

  const normalizedInput = body.rows
    .filter((r): r is NonNullable<typeof r> => Boolean(r && typeof r === 'object'))
    .map((r, i) => ({
      rowNumber: r.rowNumber || i + 1,
      destinationUrl: String(r.destinationUrl || ''),
      label: typeof r.label === 'string' ? r.label : undefined,
      customBackHalf: typeof r.customBackHalf === 'string' ? r.customBackHalf : undefined,
    }));

  const requestedSlugs = Array.from(
    new Set(
      normalizedInput
        .map((r) => (r.customBackHalf || '').trim().toLowerCase())
        .filter(Boolean)
    )
  );

  const [existingGlobal, existingLinksCount] = await Promise.all([
    requestedSlugs.length > 0
      ? prisma.qrLink.findMany({
          where: {
            OR: [
              { shortCode: { in: requestedSlugs, mode: 'insensitive' } },
              { slugFold: { in: requestedSlugs } },
            ],
          },
          select: { shortCode: true, slugFold: true },
        })
      : Promise.resolve([]),
    prisma.qrLink.count({
      where: {
        userId: auth.actor.workspaceOwnerId,
        environment: auth.actor.environment,
        isArchived: false,
      },
    }),
  ]);

  const existingCodes = new Set(
    existingGlobal.flatMap((e) => [e.shortCode.toLowerCase(), (e.slugFold || e.shortCode).toLowerCase()])
  );
  const summary = validateBulkLinkRows(normalizedInput, existingCodes);

  const rawIdemCandidate =
    req.headers.get('idempotency-key') ??
    (typeof body.idempotencyKey === 'string' ? body.idempotencyKey : null);
  const parsedIdem = parseIdempotencyKey(rawIdemCandidate);
  if (!parsedIdem.ok) {
    return problemResponse({
      code: 'invalid_request',
      title: 'Invalid Idempotency-Key',
      status: 400,
      detail: parsedIdem.message,
    });
  }
  const rawIdem = parsedIdem.key || '';

  const requestBodyHash = hashCanonicalPayload({
    kind: body.kind || 'dynamic_link',
    mode: body.mode || 'create',
    commit: Boolean(body.commit),
    save_draft: Boolean(body.save_draft || body.persist_draft),
    environment: auth.actor.environment,
    rows: normalizedInput,
  });

  if (!body.commit) {
    if (body.save_draft || body.persist_draft) {
      const draftKey = rawIdem
        ? `v1_drf_${crypto.createHash('sha256').update(`${auth.actor.workspaceId}:${rawIdem}`).digest('hex').slice(0, 32)}`
        : `v1_draft_${crypto.randomBytes(16).toString('hex')}`;

      if (rawIdem) {
        const priorDraft = await prisma.importJob.findUnique({ where: { idempotencyKey: draftKey } });
        if (priorDraft) {
          const priorHash = (priorDraft.options as { requestBodyHash?: string } | null)?.requestBodyHash;
          if (priorHash && priorHash !== requestBodyHash) {
            return problemResponse({
              code: 'idempotency_conflict',
              title: 'Idempotency key conflict',
              status: 409,
              detail: 'This Idempotency-Key was already used with a different import draft payload.',
            });
          }
          return NextResponse.json(
            {
              data: { id: priorDraft.id, status: priorDraft.status, dry_run: true, summary, idempotent_replay: true },
              request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
            },
            { status: 200, headers: { 'X-Idempotent-Replay': 'true' } }
          );
        }
      }

      let draftJob;
      try {
        draftJob = await prisma.importJob.create({
          data: {
            userId: auth.actor.workspaceOwnerId,
            workspaceId: auth.actor.workspaceId,
            kind: body.kind || 'dynamic_link',
            mode: body.mode || 'create',
            status: 'draft',
            idempotencyKey: draftKey,
            options: { commit: false, via: 'api_v1', environment: auth.actor.environment, requestBodyHash },
            totalRows: summary.total,
            rows: {
              create: summary.rows.map((row) => ({
                rowNumber: row.rowNumber,
                naturalKey: (row.customBackHalf || '').toLowerCase() || null,
                action: row.ok && row.normalizedUrl ? 'create' : 'error',
                status: row.ok && row.normalizedUrl ? 'pending' : 'failed',
                normalizedData: {
                  label: row.label,
                  shortCode: row.customBackHalf || undefined,
                  destinationUrl: row.normalizedUrl || undefined,
                },
                errors: row.errors,
                warnings: row.warnings,
              })),
            },
          },
        });
      } catch (err: any) {
        if (err?.code === 'P2002' && rawIdem) {
          const priorDraft = await prisma.importJob.findUnique({ where: { idempotencyKey: draftKey } });
          if (priorDraft) {
            const priorHash = (priorDraft.options as { requestBodyHash?: string } | null)?.requestBodyHash;
            if (priorHash && priorHash !== requestBodyHash) {
              return problemResponse({
                code: 'idempotency_conflict',
                title: 'Idempotency key conflict',
                status: 409,
                detail: 'This Idempotency-Key was already used with a different import draft payload.',
              });
            }
            return NextResponse.json(
              {
                data: { id: priorDraft.id, status: priorDraft.status, dry_run: true, summary, idempotent_replay: true },
                request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
              },
              { status: 200, headers: { 'X-Idempotent-Replay': 'true' } }
            );
          }
        }
        throw err;
      }

      return NextResponse.json(
        {
          data: { id: draftJob.id, status: 'draft', dry_run: true, summary },
          request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
        },
        { status: 201 }
      );
    }
    return NextResponse.json({
      data: { dry_run: true, summary },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    });
  }

  if (ent.links_total !== null && auth.actor.environment === 'live') {
    const validRows = summary.rows.filter((r) => r.ok && r.normalizedUrl).length;
    if (existingLinksCount + validRows > ent.links_total) {
      return problemResponse({
        code: 'limit_reached',
        title: 'Plan link limit reached',
        status: 402,
        detail: `Importing ${validRows} link(s) exceeds your plan limit of ${ent.links_total} active links (${existingLinksCount} currently used).`,
      });
    }
  }

  const idemKey = rawIdem
    ? `v1_imp_${crypto.createHash('sha256').update(`${auth.actor.workspaceId}:${rawIdem}`).digest('hex').slice(0, 32)}`
    : `v1_imp_${crypto.randomBytes(16).toString('hex')}`;

  if (rawIdem) {
    const prior = await prisma.importJob.findUnique({ where: { idempotencyKey: idemKey } });
    if (prior) {
      const priorHash = (prior.options as { requestBodyHash?: string } | null)?.requestBodyHash;
      if (priorHash && priorHash !== requestBodyHash) {
        return problemResponse({
          code: 'idempotency_conflict',
          title: 'Idempotency key conflict',
          status: 409,
          detail: 'This Idempotency-Key was already used with a different import payload.',
        });
      }
      return NextResponse.json(
        {
          data: {
            id: prior.id,
            status: prior.status,
            total_rows: prior.totalRows,
            created_count: prior.createdCount,
            failed_count: prior.failedCount,
            idempotent_replay: true,
          },
          request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
        },
        { headers: { 'X-Idempotent-Replay': 'true' } }
      );
    }
  }

  let job;
  try {
    job = await prisma.importJob.create({
      data: {
        userId: auth.actor.workspaceOwnerId,
        workspaceId: auth.actor.workspaceId,
        kind: body.kind || 'dynamic_link',
        mode: body.mode || 'create',
        status: 'running',
        idempotencyKey: idemKey,
        options: { commit: true, via: 'api_v1', environment: auth.actor.environment, requestBodyHash },
        totalRows: summary.total,
        startedAt: new Date(),
      },
    });
  } catch (err: any) {
    if (err?.code === 'P2002' && rawIdem) {
      const prior = await prisma.importJob.findUnique({ where: { idempotencyKey: idemKey } });
      if (prior) {
        const priorHash = (prior.options as { requestBodyHash?: string } | null)?.requestBodyHash;
        if (priorHash && priorHash !== requestBodyHash) {
          return problemResponse({
            code: 'idempotency_conflict',
            title: 'Idempotency key conflict',
            status: 409,
            detail: 'This Idempotency-Key was already used with a different import payload.',
          });
        }
        return NextResponse.json(
          {
            data: {
              id: prior.id,
              status: prior.status,
              total_rows: prior.totalRows,
              created_count: prior.createdCount,
              failed_count: prior.failedCount,
              idempotent_replay: true,
            },
            request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
          },
          { headers: { 'X-Idempotent-Replay': 'true' } }
        );
      }
    }
    throw err;
  }

  let createdCount = 0;
  let failedCount = 0;

  try {
    for (const row of summary.rows) {
      if (!row.ok || !row.normalizedUrl) {
        failedCount += 1;
        await prisma.importJobRow.create({
          data: {
            jobId: job.id,
            rowNumber: row.rowNumber,
            action: 'error',
            status: 'failed',
            normalizedData: { label: row.label },
            errors: row.errors,
            warnings: row.warnings,
          },
        });
        continue;
      }

      let code = row.customBackHalf || '';
      if (!code) {
        for (let i = 0; i < 8; i++) {
          const cand = generateBase62Code(5);
          if (!isReservedRootSlug(cand) && !existingCodes.has(cand.toLowerCase())) {
            code = cand;
            existingCodes.add(cand.toLowerCase());
            break;
          }
        }
      }

      if (!code) {
        failedCount += 1;
        await prisma.importJobRow.create({
          data: {
            jobId: job.id,
            rowNumber: row.rowNumber,
            action: 'error',
            status: 'failed',
            normalizedData: { label: row.label },
            errors: ['Could not allocate a unique short code.'],
            warnings: row.warnings,
          },
        });
        continue;
      }

      try {
        const link = await prisma.qrLink.create({
          data: {
            userId: auth.actor.workspaceOwnerId,
            shortCode: code,
            slugFold: code.toLowerCase(),
            rootAllowed: true,
            qrPayloadKind: 'root',
            environment: auth.actor.environment,
            destinationUrl: row.normalizedUrl,
            label: row.label,
            published: true,
          },
        });
        existingCodes.add(code.toLowerCase());
        createdCount += 1;
        await prisma.importJobRow.create({
          data: {
            jobId: job.id,
            rowNumber: row.rowNumber,
            naturalKey: code.toLowerCase(),
            action: 'create',
            status: 'committed',
            targetId: link.id,
            targetTable: 'QrLink',
            normalizedData: { label: row.label, shortCode: code, destinationUrl: row.normalizedUrl },
            errors: [],
            warnings: row.warnings,
          },
        });
      } catch (rowErr: any) {
        failedCount += 1;
        const msg =
          rowErr?.code === 'P2002'
            ? `Short code "${code}" is already taken.`
            : 'Failed to create link for this row.';
        await prisma.importJobRow.create({
          data: {
            jobId: job.id,
            rowNumber: row.rowNumber,
            naturalKey: code.toLowerCase(),
            action: 'error',
            status: 'failed',
            normalizedData: { label: row.label, shortCode: code, destinationUrl: row.normalizedUrl },
            errors: [msg],
            warnings: row.warnings,
          },
        });
      }
    }

    const completed = await prisma.importJob.update({
      where: { id: job.id },
      data: {
        status: 'completed',
        processedRows: summary.total,
        createdCount,
        failedCount,
        cursorRow: summary.total,
        completedAt: new Date(),
        revertAvailableUntil: new Date(Date.now() + 24 * 3_600_000),
      },
    });

    await recordAuditEvent({
      workspaceId: auth.actor.workspaceId,
      actorType: auth.actor.authType === 'session' ? 'user' : auth.actor.authType,
      actorId: auth.actor.apiKeyId || auth.actor.oauthTokenId || auth.actor.userId,
      actorLabel: auth.actor.authType,
      onBehalfOfUserId: auth.actor.userId,
      action: 'import.completed',
      resourceType: 'ImportJob',
      resourceId: completed.id,
      after: { totalRows: completed.totalRows, createdCount, failedCount, environment: auth.actor.environment },
      ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
      userAgent: req.headers.get('user-agent'),
    }).catch(() => {});

    return NextResponse.json(
      {
        data: {
          id: completed.id,
          status: completed.status,
          total_rows: completed.totalRows,
          created_count: completed.createdCount,
          failed_count: completed.failedCount,
        },
        request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('[v1/imports POST error]:', err);
    await prisma.importJob
      .update({
        where: { id: job.id },
        data: {
          status: 'failed',
          processedRows: createdCount + failedCount,
          createdCount,
          failedCount,
          errorSummary: 'Import stopped unexpectedly while processing rows.',
        },
      })
      .catch(() => {});
    return problemResponse({
      code: 'internal_error',
      title: 'Import failed',
      status: 500,
      detail: 'The import job encountered an unexpected error and was marked failed.',
    });
  }
});
