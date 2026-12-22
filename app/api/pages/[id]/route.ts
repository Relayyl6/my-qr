import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ensureActiveWorkspace, recordAuditEvent } from '@/lib/rbac/workspace';
import { LOOKS_CATALOG } from '@/lib/looks/catalog';

export const dynamic = 'force-dynamic';

function normalizeCtaUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) return `https://${trimmed}`;
  return '';
}

const UpdatePageSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  subtitle: z.string().max(240).optional(),
  ctaLabel: z.string().max(80).optional(),
  ctaUrl: z.string().max(500).optional(),
  lookId: z.string().trim().min(1).optional(),
});

async function findOwnedPage(pageId: string, userId: string) {
  const ws = await ensureActiveWorkspace(userId);
  const page = await prisma.page.findFirst({
    where: {
      id: pageId,
      OR: [{ createdById: userId }, { workspaceId: ws.workspaceId }],
    },
  });
  return { page, ws };
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const { page } = await findOwnedPage(id, user.id);
  if (!page) return NextResponse.json({ error: 'Page not found' }, { status: 404 });

  return NextResponse.json({ page });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const { page, ws } = await findOwnedPage(id, user.id);
  if (!page) return NextResponse.json({ error: 'Page not found' }, { status: 404 });

  const raw = await req.json().catch(() => null);
  const parsed = UpdatePageSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid page update', issues: parsed.error.flatten() }, { status: 400 });
  }

  if (parsed.data.lookId && !LOOKS_CATALOG.some((l) => l.id === parsed.data.lookId)) {
    return NextResponse.json({ error: 'Unknown Look selected.' }, { status: 400 });
  }

  const currentDoc = ((page.doc || {}) as Record<string, unknown>);
  const nextDoc = {
    ...currentDoc,
    ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
    ...(parsed.data.subtitle !== undefined ? { subtitle: parsed.data.subtitle } : {}),
    ...(parsed.data.ctaLabel !== undefined ? { ctaLabel: parsed.data.ctaLabel } : {}),
    ...(parsed.data.ctaUrl !== undefined ? { ctaUrl: normalizeCtaUrl(parsed.data.ctaUrl) } : {}),
    ...(parsed.data.lookId !== undefined ? { lookId: parsed.data.lookId } : {}),
  };

  const updated = await prisma.page.update({
    where: { id: page.id },
    data: {
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.lookId !== undefined ? { lookId: parsed.data.lookId } : {}),
      doc: nextDoc,
      ...(page.publicationState !== 'draft' ? { publishedDoc: nextDoc } : {}),
      docVersion: { increment: 1 },
    },
  });

  await recordAuditEvent({
    workspaceId: ws.workspaceId,
    actorType: 'user',
    actorId: user.id,
    actorLabel: user.email,
    action: 'page.updated',
    resourceType: 'page',
    resourceId: updated.id,
    after: { title: updated.title, lookId: updated.lookId },
  }).catch(() => {});

  return NextResponse.json({ page: updated });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const { page, ws } = await findOwnedPage(id, user.id);
  if (!page) return NextResponse.json({ error: 'Page not found' }, { status: 404 });

  await prisma.page.delete({ where: { id: page.id } });

  await recordAuditEvent({
    workspaceId: ws.workspaceId,
    actorType: 'user',
    actorId: user.id,
    actorLabel: user.email,
    action: 'page.deleted',
    resourceType: 'page',
    resourceId: page.id,
    before: { title: page.title, slug: page.slug },
  }).catch(() => {});

  return NextResponse.json({ deleted: true, id: page.id });
}
