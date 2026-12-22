import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { validateBulkLinkRows } from '@/lib/import/registry';
import { generateBase62Code } from '@/lib/short-url';
import { isReservedRootSlug } from '@/lib/short-url-reserved';

export const dynamic = 'force-dynamic';

/**
 * GET / POST /api/v1/imports (Appendix E10)
 */
export async function GET(req: NextRequest) {
  const auth = await resolveV1Auth(req, 'links:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  const jobs = await prisma.importJob.findMany({
    where: { userId: auth.actor.userId },
    orderBy: { createdAt: 'desc' },
    take: 25,
  });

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
}

export async function POST(req: NextRequest) {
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
    rows?: Array<{ rowNumber?: number; destinationUrl: string; label?: string; customBackHalf?: string }>;
  } | null;

  if (!body || !Array.isArray(body.rows) || body.rows.length === 0 || body.rows.length > 500) {
    return problemResponse({
      code: 'validation_error',
      title: 'Invalid import rows',
      status: 422,
      detail: 'Provide between 1 and 500 rows.',
    });
  }

  const normalizedInput = body.rows.map((r, i) => ({
    rowNumber: r.rowNumber || i + 1,
    destinationUrl: String(r.destinationUrl || ''),
    label: r.label,
    customBackHalf: r.customBackHalf,
  }));

  const existing = await prisma.qrLink.findMany({
    where: { userId: auth.actor.userId },
    select: { shortCode: true, slugFold: true },
  });
  const existingCodes = new Set(existing.flatMap((e) => [e.shortCode.toLowerCase(), (e.slugFold || e.shortCode).toLowerCase()]));
  const summary = validateBulkLinkRows(normalizedInput, existingCodes);

  if (!body.commit) {
    return NextResponse.json({
      data: { dry_run: true, summary },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    });
  }

  const idemKey = `v1_imp_${crypto.createHash('sha256').update(`${auth.actor.userId}:${Date.now()}:${Math.random()}`).digest('hex').slice(0, 24)}`;
  const job = await prisma.importJob.create({
    data: {
      userId: auth.actor.userId,
      workspaceId: auth.actor.workspaceId,
      kind: body.kind || 'dynamic_link',
      mode: body.mode || 'create',
      status: 'running',
      idempotencyKey: idemKey,
      options: { commit: true, via: 'api_v1' },
      totalRows: summary.total,
      startedAt: new Date(),
    },
  });

  let createdCount = 0;
  let failedCount = 0;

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

    const link = await prisma.qrLink.create({
      data: {
        userId: auth.actor.userId,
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
}
