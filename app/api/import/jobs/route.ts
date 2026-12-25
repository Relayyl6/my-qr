import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { requireWorkspacePermission } from '@/lib/rbac/workspace';
import { checkEntitlement } from '@/lib/entitlements';
import { validateBulkLinkRows } from '@/lib/import/registry';
import { generateBase62Code } from '@/lib/short-url';
import { isReservedRootSlug } from '@/lib/short-url-reserved';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

const CreateImportJobSchema = z.object({
  kind: z.enum(['dynamic_link', 'short_link', 'wifi', 'vcard', 'business_profile']).default('dynamic_link'),
  mode: z.enum(['create', 'update', 'upsert']).default('create'),
  commit: z.boolean().default(false),
  idempotencyKey: z.string().min(4).max(128).optional(),
  sourceFileName: z.string().max(120).optional(),
  rows: z
    .array(
      z.object({
        rowNumber: z.number().int().positive(),
        destinationUrl: z.string(),
        label: z.string().optional(),
        customBackHalf: z.string().optional(),
      })
    )
    .min(1)
    .max(500),
});

export const GET = withProblemHandler('import/jobs GET', async () => {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const perm = await requireWorkspacePermission(user.id, 'links:read');
  if (!perm.ok) {
    return NextResponse.json({ error: perm.error }, { status: 403 });
  }
  const jobs = await prisma.importJob.findMany({
    where: { workspaceId: perm.ctx.workspaceId },
    orderBy: { createdAt: 'desc' },
    take: 25,
  });

  return NextResponse.json({ jobs });
});

export const POST = withProblemHandler('import/jobs POST', async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const raw = await req.json().catch(() => null);
  const parsed = CreateImportJobSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid import payload', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const perm = await requireWorkspacePermission(user.id, 'links:write');
  if (!perm.ok) {
    return NextResponse.json({ error: perm.error }, { status: 403 });
  }
  const ws = perm.ctx;

  // Enforce plan-tier bulk row limit before validating/committing
  const rowCap = checkEntitlement({ tier: ws.ownerTier }, 'bulk_import_rows_per_job', parsed.data.rows.length);
  if (!rowCap.allowed) {
    return NextResponse.json(
      { error: rowCap.reason ?? 'Bulk import row limit exceeded for your plan.', code: 'limit_reached' },
      { status: 402 }
    );
  }

  const requestedSlugs = Array.from(
    new Set(
      parsed.data.rows
        .map((r) => (r.customBackHalf || '').trim().toLowerCase())
        .filter(Boolean)
    )
  );
  const existingLinks =
    requestedSlugs.length > 0
      ? await prisma.qrLink.findMany({
          where: {
            OR: [
              { shortCode: { in: requestedSlugs, mode: 'insensitive' } },
              { slugFold: { in: requestedSlugs } },
            ],
          },
          select: { shortCode: true, slugFold: true },
        })
      : [];
  const existingCodes = new Set(
    existingLinks.flatMap((l) => [l.shortCode.toLowerCase(), (l.slugFold || l.shortCode).toLowerCase()])
  );

  const summary = validateBulkLinkRows(parsed.data.rows, existingCodes);

  if (!parsed.data.commit) {
    return NextResponse.json({ dryRun: true, summary });
  }

  // Enforce total active links cap (live environment only — never let sandbox links consume live quota)
  const activeCount = await prisma.qrLink.count({ where: { userId: ws.ownerId, environment: 'live', isArchived: false } });
  const totalCheck = checkEntitlement({ tier: ws.ownerTier }, 'links_total', activeCount + summary.validCount);
  if (!totalCheck.allowed) {
    return NextResponse.json(
      { error: totalCheck.reason ?? 'Importing these rows would exceed your plan link limit.', code: 'limit_reached' },
      { status: 402 }
    );
  }

  const idemKey =
    parsed.data.idempotencyKey
      ? `${ws.workspaceId}:${parsed.data.idempotencyKey}`
      : `imp_${crypto.createHash('sha256').update(`${ws.workspaceId}:${JSON.stringify(parsed.data.rows)}`).digest('hex').slice(0, 24)}`;

  const existingJob = await prisma.importJob.findFirst({
    where: { idempotencyKey: idemKey, workspaceId: ws.workspaceId },
  });
  if (existingJob) {
    return NextResponse.json({ job: existingJob, deduplicated: true });
  }

  const now = new Date();
  const job = await prisma.importJob.create({
    data: {
      userId: ws.ownerId,
      workspaceId: ws.workspaceId,
      kind: parsed.data.kind,
      mode: parsed.data.mode,
      status: 'running',
      idempotencyKey: idemKey,
      sourceFileName: parsed.data.sourceFileName || null,
      options: { commit: true },
      totalRows: summary.total,
      startedAt: now,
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
    if (!code) code = generateBase62Code(7);

    try {
      const createdLink = await prisma.qrLink.create({
        data: {
          userId: ws.ownerId,
          shortCode: code,
          slugFold: code.toLowerCase(),
          rootAllowed: true,
          qrPayloadKind: 'root',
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
          targetId: createdLink.id,
          targetTable: 'QrLink',
          normalizedData: {
            label: row.label,
            shortCode: code,
            destinationUrl: row.normalizedUrl,
          },
          errors: [],
          warnings: row.warnings,
        },
      });
    } catch (rowErr: any) {
      failedCount += 1;
      await prisma.importJobRow.create({
        data: {
          jobId: job.id,
          rowNumber: row.rowNumber,
          naturalKey: code.toLowerCase(),
          action: 'error',
          status: 'failed',
          normalizedData: { label: row.label, shortCode: code, destinationUrl: row.normalizedUrl },
          errors: [rowErr?.code === 'P2002' ? `Short code "${code}" is already taken.` : 'Failed to create link row.'],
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

  return NextResponse.json({ job: completed, summary }, { status: 201 });
});
