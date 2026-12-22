import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ensureActiveWorkspace } from '@/lib/rbac/workspace';
import { validateBulkLinkRows } from '@/lib/import/registry';
import { generateBase62Code } from '@/lib/short-url';
import { isReservedRootSlug } from '@/lib/short-url-reserved';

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

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const ws = await ensureActiveWorkspace(user.id);
  const jobs = await prisma.importJob.findMany({
    where: { OR: [{ workspaceId: ws.workspaceId }, { userId: user.id }] },
    orderBy: { createdAt: 'desc' },
    take: 25,
  });

  return NextResponse.json({ jobs });
}

export async function POST(req: NextRequest) {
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

  const ws = await ensureActiveWorkspace(user.id);
  const existingLinks = await prisma.qrLink.findMany({
    where: { userId: user.id },
    select: { shortCode: true, slugFold: true },
  });
  const existingCodes = new Set(
    existingLinks.flatMap((l) => [l.shortCode.toLowerCase(), (l.slugFold || l.shortCode).toLowerCase()])
  );

  const summary = validateBulkLinkRows(parsed.data.rows, existingCodes);

  if (!parsed.data.commit) {
    return NextResponse.json({ dryRun: true, summary });
  }

  const idemKey =
    parsed.data.idempotencyKey ||
    `imp_${crypto.createHash('sha256').update(`${user.id}:${JSON.stringify(parsed.data.rows)}`).digest('hex').slice(0, 24)}`;

  const existingJob = await prisma.importJob.findUnique({ where: { idempotencyKey: idemKey } });
  if (existingJob) {
    return NextResponse.json({ job: existingJob, deduplicated: true });
  }

  const now = new Date();
  const job = await prisma.importJob.create({
    data: {
      userId: user.id,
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

    const createdLink = await prisma.qrLink.create({
      data: {
        userId: user.id,
        shortCode: code,
        slugFold: code.toLowerCase(),
        rootAllowed: true,
        qrPayloadKind: 'root',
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
}
