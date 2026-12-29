import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ensureActiveWorkspace, recordAuditEvent, requireWorkspacePermission } from '@/lib/rbac/workspace';
import { LOOKS_CATALOG } from '@/lib/looks/catalog';
import { normalizePageUrl } from '@/lib/pages/templateContent';

export const dynamic = 'force-dynamic';

const ContactRowSchema = z.object({
  icon: z.enum(['phone', 'mail', 'pin', 'globe', 'clock']),
  value: z.string().trim().max(160),
});

const StatItemSchema = z.object({
  value: z.string().trim().max(32),
  label: z.string().trim().max(48),
});

const ContentItemSchema = z.object({
  label: z.string().trim().max(120),
  meta: z.string().trim().max(160).optional(),
  price: z.string().trim().max(40).optional(),
  url: z.string().trim().max(500).optional(),
});

const SocialsSchema = z.object({
  instagram: z.string().trim().max(160).optional(),
  whatsapp: z.string().trim().max(64).optional(),
  email: z.string().trim().max(160).optional(),
  website: z.string().trim().max(300).optional(),
});

const UpdatePageSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  subtitle: z.string().max(240).optional(),
  ctaLabel: z.string().max(80).optional(),
  ctaUrl: z.string().max(500).optional(),
  lookId: z.string().trim().min(1).optional(),
  monogram: z.string().max(4).optional(),
  badgeText: z.string().max(64).optional(),
  secondaryCtaLabel: z.string().max(80).optional(),
  secondaryCtaUrl: z.string().max(500).optional(),
  contactRows: z.array(ContactRowSchema).max(8).optional(),
  stats: z.array(StatItemSchema).max(6).optional(),
  items: z.array(ContentItemSchema).max(20).optional(),
  socials: SocialsSchema.optional(),
});

async function findOwnedPage(pageId: string, userId: string) {
  const ws = await ensureActiveWorkspace(userId);
  const page = await prisma.page.findFirst({
    where: {
      id: pageId,
      workspaceId: ws.workspaceId,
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

  const perm = await requireWorkspacePermission(user.id, 'pages:write');
  if (!perm.ok) return NextResponse.json({ error: perm.error }, { status: perm.status });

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
    ...(parsed.data.ctaUrl !== undefined ? { ctaUrl: normalizePageUrl(parsed.data.ctaUrl) } : {}),
    ...(parsed.data.lookId !== undefined ? { lookId: parsed.data.lookId } : {}),
    ...(parsed.data.monogram !== undefined ? { monogram: parsed.data.monogram.trim().toUpperCase() } : {}),
    ...(parsed.data.badgeText !== undefined ? { badgeText: parsed.data.badgeText.trim() } : {}),
    ...(parsed.data.secondaryCtaLabel !== undefined
      ? { secondaryCtaLabel: parsed.data.secondaryCtaLabel.trim() }
      : {}),
    ...(parsed.data.secondaryCtaUrl !== undefined
      ? { secondaryCtaUrl: normalizePageUrl(parsed.data.secondaryCtaUrl) }
      : {}),
    ...(parsed.data.contactRows !== undefined
      ? {
          contactRows: parsed.data.contactRows
            .filter((r) => r.value.trim().length > 0)
            .map((r) => ({ icon: r.icon, value: r.value.trim() })),
        }
      : {}),
    ...(parsed.data.stats !== undefined
      ? {
          stats: parsed.data.stats
            .filter((s) => s.value.trim().length > 0 || s.label.trim().length > 0)
            .map((s) => ({ value: s.value.trim(), label: s.label.trim() })),
        }
      : {}),
    ...(parsed.data.items !== undefined
      ? {
          items: parsed.data.items
            .filter((it) => it.label.trim().length > 0)
            .map((it) => ({
              label: it.label.trim(),
              meta: it.meta?.trim() || '',
              price: it.price?.trim() || '',
              url: normalizePageUrl(it.url),
            })),
        }
      : {}),
    ...(parsed.data.socials !== undefined
      ? {
          socials: {
            instagram: parsed.data.socials.instagram?.trim() || '',
            whatsapp: parsed.data.socials.whatsapp?.trim() || '',
            email: parsed.data.socials.email?.trim() || '',
            website: normalizePageUrl(parsed.data.socials.website),
          },
        }
      : {}),
  };

  const updated = await prisma.page.update({
    where: { id: page.id },
    data: {
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.lookId !== undefined ? { lookId: parsed.data.lookId } : {}),
      doc: nextDoc,
      ...(['live_free', 'live_extension', 'live_paid'].includes(page.publicationState) ? { publishedDoc: nextDoc } : {}),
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

  const perm = await requireWorkspacePermission(user.id, 'pages:write');
  if (!perm.ok) return NextResponse.json({ error: perm.error }, { status: perm.status });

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
