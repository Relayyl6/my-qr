import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser, isPlatformAdminEmail } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ensureActiveWorkspace, requireWorkspacePermission } from '@/lib/rbac/workspace';
import { checkEntitlement, normalizeActorTier } from '@/lib/entitlements';
import { PAGE_TEMPLATE_OUTLINES } from '@/lib/pages/templates';
import { LOOKS_CATALOG } from '@/lib/looks/catalog';
import { isReservedRootSlug } from '@/lib/short-url-reserved';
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
  monogram: z.string().max(4).optional(),
  badgeText: z.string().max(64).optional(),
  secondaryCtaLabel: z.string().max(80).optional(),
  secondaryCtaUrl: z.string().max(500).optional(),
  contactRows: z.array(ContactRowSchema).max(8).optional(),
  stats: z.array(StatItemSchema).max(6).optional(),
  items: z.array(ContentItemSchema).max(20).optional(),
  socials: SocialsSchema.optional(),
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

  const perm = await requireWorkspacePermission(user.id, 'pages:write');
  if (!perm.ok) {
    return NextResponse.json({ error: perm.error }, { status: perm.status });
  }
  const ws = perm.ctx;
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

  const safeCtaUrl = normalizePageUrl(parsed.data.ctaUrl);
  const safeSecondaryCtaUrl = normalizePageUrl(parsed.data.secondaryCtaUrl);
  const sanitizedItems = parsed.data.items
    ?.filter((it) => it.label.trim().length > 0)
    .map((it) => ({
      label: it.label.trim(),
      meta: it.meta?.trim() || '',
      price: it.price?.trim() || '',
      url: normalizePageUrl(it.url),
    }));
  const sanitizedContacts = parsed.data.contactRows
    ?.filter((r) => r.value.trim().length > 0)
    .map((r) => ({ icon: r.icon, value: r.value.trim() }));
  const sanitizedStats = parsed.data.stats
    ?.filter((s) => s.value.trim().length > 0 || s.label.trim().length > 0)
    .map((s) => ({ value: s.value.trim(), label: s.label.trim() }));
  const sanitizedSocials = parsed.data.socials
    ? {
        instagram: parsed.data.socials.instagram?.trim() || '',
        whatsapp: parsed.data.socials.whatsapp?.trim() || '',
        email: parsed.data.socials.email?.trim() || '',
        website: normalizePageUrl(parsed.data.socials.website),
      }
    : undefined;

  const doc = {
    version: 2,
    title: parsed.data.title,
    subtitle: parsed.data.subtitle || '',
    ctaLabel: parsed.data.ctaLabel || '',
    ctaUrl: safeCtaUrl,
    monogram: parsed.data.monogram?.trim().toUpperCase() || '',
    badgeText: parsed.data.badgeText?.trim() || '',
    secondaryCtaLabel: parsed.data.secondaryCtaLabel?.trim() || '',
    secondaryCtaUrl: safeSecondaryCtaUrl,
    ...(sanitizedContacts !== undefined ? { contactRows: sanitizedContacts } : {}),
    ...(sanitizedStats !== undefined ? { stats: sanitizedStats } : {}),
    ...(sanitizedItems !== undefined ? { items: sanitizedItems } : {}),
    ...(sanitizedSocials !== undefined ? { socials: sanitizedSocials } : {}),
    templateId: template?.id || null,
    lookId: look.id,
    blocks: initialBlocks,
  };

  const tier = normalizeActorTier(ws.ownerTier);
  const isAdmin = isPlatformAdminEmail(user.email) && ws.ownerId === user.id;
  const now = new Date();
  let publicationState: 'draft' | 'live_free' | 'live_paid' = 'draft';
  let firstPublishedAt: Date | null = null;
  let freeEndsAt: Date | null = null;
  let trialUsedSavedAsDraft = false;

  if (parsed.data.publishNow) {
    if (tier !== 'free' || isAdmin) {
      const liveCount = await prisma.page.count({
        where: {
          workspaceId: ws.workspaceId,
          publicationState: { in: ['live_paid', 'live_free', 'live_extension'] },
        },
      });
      const entCheck = checkEntitlement(
        { tier, isAdmin },
        'pages_live',
        liveCount + 1,
        { mode: 'create' }
      );
      if (!entCheck.allowed) {
        return NextResponse.json(
          {
            error: `Your ${tier.toUpperCase()} plan allows up to ${entCheck.limit} live pages.`,
            code: 'limit_reached',
            limit: entCheck.limit,
          },
          { status: 402 }
        );
      }
      publicationState = 'live_paid';
      firstPublishedAt = now;
    } else {
      const existingTrial = await prisma.freePublishLedger.findUnique({ where: { userId: ws.ownerId } });
      if (!existingTrial) {
        publicationState = 'live_free';
        firstPublishedAt = now;
        freeEndsAt = new Date(now.getTime() + 30 * 86_400_000);
      } else {
        trialUsedSavedAsDraft = true;
      }
    }
  }

  let page;
  try {
    page = await prisma.$transaction(async (tx) => {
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
            userId: ws.ownerId,
            trialItemId: created.id,
            trialItemKind: parsed.data.kind,
            firstPublishedAt: now,
            freeEndsAt,
          },
        });
      }

      return created;
    });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      return NextResponse.json({ error: 'That page slug is already taken. Try a different URL.' }, { status: 409 });
    }
    throw err;
  }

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
