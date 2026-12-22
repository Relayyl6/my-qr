import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ensureActiveWorkspace } from '@/lib/rbac/workspace';
import { PAGE_TEMPLATE_OUTLINES } from '@/lib/pages/templates';
import { LOOKS_CATALOG } from '@/lib/looks/catalog';
import { isReservedRootSlug } from '@/lib/short-url-reserved';

export const dynamic = 'force-dynamic';

function normalizeCtaUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) return `https://${trimmed}`;
  return '';
}

const CreatePageSchema = z.object({
  title: z.string().trim().min(1).max(120),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(64)
    .regex(/^[a-zA-Z0-9-]+$/, 'Slug may only contain letters, numbers, and hyphens'),
  kind: z.enum([
    'link_in_bio',
    'digital_card',
    'business_profile',
    'storefront',
    'menu',
    'booking',
    'event',
    'landing',
  ]),
  templateId: z.string().optional(),
  lookId: z.string().optional(),
  subtitle: z.string().max(240).optional(),
  ctaLabel: z.string().max(80).optional(),
  ctaUrl: z.string().max(500).optional(),
  publishNow: z.boolean().default(false),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const ws = await ensureActiveWorkspace(user.id);
  const pages = await prisma.page.findMany({
    where: { workspaceId: ws.workspaceId },
    orderBy: { updatedAt: 'desc' },
    take: 100,
  });

  return NextResponse.json({ pages });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const raw = await req.json().catch(() => null);
  const parsed = CreatePageSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid page input', issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const ws = await ensureActiveWorkspace(user.id);
  const cleanSlug = parsed.data.slug.replace(/^-+|-+$/g, '');
  const slugFold = cleanSlug.toLowerCase();

  if (cleanSlug.length < 3 || isReservedRootSlug(slugFold)) {
    return NextResponse.json(
      { error: `Slug "${parsed.data.slug}" is reserved or too short. Try another slug.`, code: 'slug_unavailable' },
      { status: 409 }
    );
  }

  const existing = await prisma.page.findUnique({ where: { slugFold } });
  if (existing) {
    return NextResponse.json(
      { error: `Slug "${cleanSlug}" is already taken.`, code: 'slug_unavailable' },
      { status: 409 }
    );
  }

  const template = parsed.data.templateId
    ? PAGE_TEMPLATE_OUTLINES.find((t) => t.id === parsed.data.templateId)
    : undefined;
  const look = LOOKS_CATALOG.find((l) => l.id === (parsed.data.lookId || template?.defaultLookId)) || LOOKS_CATALOG[0];

  const initialBlocks = (template?.sections || ['hero', 'links', 'contact']).map((sec, idx) => ({
    id: `blk_${idx + 1}`,
    type: sec,
    props: {
      heading: sec.replace(/_/g, ' '),
      description: parsed.data.subtitle || '',
    },
  }));

  const safeCtaUrl = normalizeCtaUrl(parsed.data.ctaUrl);
  const doc = {
    version: 2,
    title: parsed.data.title,
    subtitle: parsed.data.subtitle || '',
    ctaLabel: parsed.data.ctaLabel || '',
    ctaUrl: safeCtaUrl,
    templateId: template?.id || null,
    lookId: look.id,
    blocks: initialBlocks,
  };

  const tier = (user.tier || 'free').toLowerCase();
  const now = new Date();
  let publicationState: 'draft' | 'live_free' | 'live_paid' = 'draft';
  let firstPublishedAt: Date | null = null;
  let freeEndsAt: Date | null = null;
  let trialUsedSavedAsDraft = false;

  if (parsed.data.publishNow) {
    if (tier !== 'free') {
      publicationState = 'live_paid';
      firstPublishedAt = now;
    } else {
      const existingTrial = await prisma.freePublishLedger.findUnique({ where: { userId: user.id } });
      if (!existingTrial) {
        publicationState = 'live_free';
        firstPublishedAt = now;
        freeEndsAt = new Date(now.getTime() + 30 * 86_400_000);
      } else {
        trialUsedSavedAsDraft = true;
      }
    }
  }

  const page = await prisma.$transaction(async (tx) => {
    const created = await tx.page.create({
      data: {
        workspaceId: ws.workspaceId,
        createdById: user.id,
        kind: parsed.data.kind,
        title: parsed.data.title,
        slug: cleanSlug,
        slugFold,
        templateId: template?.id || null,
        templateVersion: template ? 1 : null,
        doc,
        publishedDoc: publicationState !== 'draft' ? doc : undefined,
        publicationState,
        firstPublishedAt,
        freeEndsAt,
        publishedAt: publicationState !== 'draft' ? now : null,
        lookId: look.id,
      },
    });

    if (publicationState === 'live_free' && freeEndsAt) {
      await tx.freePublishLedger.create({
        data: {
          userId: user.id,
          trialItemId: created.id,
          trialItemKind: parsed.data.kind,
          firstPublishedAt: now,
          freeEndsAt,
        },
      });
    }

    return created;
  });

  return NextResponse.json(
    {
      page,
      url: publicationState === 'draft' ? '/pages' : `/p/${page.slug}`,
      savedAsDraft: publicationState === 'draft',
      trialUsedSavedAsDraft,
    },
    { status: 201 }
  );
}
