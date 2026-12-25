import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { generateBase62Code } from '@/lib/short-url';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

/**
 * GET / POST /api/v1/pages (Appendix E7)
 */
export const GET = withProblemHandler('v1/pages GET', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'pages:read');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }

  if (auth.actor.environment === 'sandbox') {
    return NextResponse.json({
      data: [],
      environment: 'sandbox',
      notice: 'Sandbox keys are isolated from live workspace pages.',
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    });
  }

  const pages = await prisma.page.findMany({
    where: { workspaceId: auth.actor.workspaceId },
    orderBy: { updatedAt: 'desc' },
    take: 50,
  });

  return NextResponse.json({
    data: pages.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      kind: p.kind,
      look_id: p.lookId,
      publication_state: p.publicationState,
      doc_version: p.docVersion,
      public_url: `/p/${p.slug}`,
      updated_at: p.updatedAt.toISOString(),
    })),
    request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
  });
});

export const POST = withProblemHandler('v1/pages POST', async (req: NextRequest) => {
  const auth = await resolveV1Auth(req, 'pages:write');
  if (!auth.ok) {
    return problemResponse({
      code: auth.code,
      title: auth.status === 401 ? 'Authentication required' : 'Forbidden',
      status: auth.status,
      detail: auth.detail,
    });
  }
  if (auth.actor.environment === 'sandbox') {
    return problemResponse({
      code: 'sandbox_restricted',
      title: 'Sandbox keys cannot create live pages',
      status: 403,
      detail: 'Use a live API key or session cookie to create workspace pages.',
    });
  }

  const body = (await req.json().catch(() => null)) as {
    title?: string;
    slug?: string;
    kind?: string;
    look_id?: string;
    doc?: Record<string, unknown>;
  } | null;

  const title = body?.title?.trim() || '';
  if (!title || title.length > 100) {
    return problemResponse({
      code: 'validation_error',
      title: 'Invalid page title',
      status: 422,
      detail: 'A title between 1 and 100 characters is required.',
    });
  }

  const rawSlug = (body?.slug || title)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const slug = rawSlug || `page-${generateBase62Code(5).toLowerCase()}`;
  const slugFold = slug.toLowerCase();

  const conflict = await prisma.page.findUnique({ where: { slugFold } });
  const finalSlug = conflict ? `${slug}-${generateBase62Code(3).toLowerCase()}` : slug;

  const allowedKinds = ['link_in_bio', 'digital_card', 'business_profile', 'storefront', 'menu', 'event', 'landing'] as const;
  const pageKind = (allowedKinds.includes((body?.kind || '') as any) ? body?.kind : 'business_profile') as (typeof allowedKinds)[number];

  let created;
  try {
    created = await prisma.page.create({
      data: {
        createdById: auth.actor.userId,
        workspaceId: auth.actor.workspaceId,
        slug: finalSlug,
        slugFold: finalSlug.toLowerCase(),
        title,
        kind: pageKind,
        lookId: body?.look_id || 'minimal-ledger',
        publicationState: 'draft',
        doc: (body?.doc || { blocks: [] }) as any,
      },
    });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      return problemResponse({
        code: 'slug_unavailable',
        title: 'Page slug already taken',
        status: 409,
        detail: `The slug "${finalSlug}" is already in use.`,
      });
    }
    throw err;
  }

  return NextResponse.json(
    {
      data: {
        id: created.id,
        slug: created.slug,
        title: created.title,
        kind: created.kind,
        look_id: created.lookId,
        publication_state: created.publicationState,
        public_url: `/p/${created.slug}`,
      },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    },
    { status: 201 }
  );
});
