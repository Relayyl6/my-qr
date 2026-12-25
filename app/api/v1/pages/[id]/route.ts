import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { resolveV1Auth } from '@/lib/api/v1/auth';
import { problemResponse } from '@/lib/api/v1/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';
import { isReservedRootSlug } from '@/lib/short-url-reserved';
import { LOOKS_CATALOG } from '@/lib/looks/catalog';
import { APP_URL } from '@/lib/config';
import { recordAuditEvent } from '@/lib/rbac/workspace';

export const dynamic = 'force-dynamic';

const SLUG_FORMAT_RE = /^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/;

function stableSerialize(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableSerialize).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableSerialize(obj[k])}`).join(',')}}`;
}

function computeIsEdited(doc: unknown, publishedDoc: unknown): boolean {
  if (publishedDoc === null || publishedDoc === undefined) return false;
  return stableSerialize(doc) !== stableSerialize(publishedDoc);
}

function serializePage(p: {
  id: string;
  slug: string;
  title: string;
  kind: string;
  publicationState: string;
  doc: unknown;
  publishedDoc: unknown;
  docVersion: number;
  lookId: string;
  lookOverrides: unknown;
  branding: unknown;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
  archivedAt: Date | null;
}) {
  const base = APP_URL.replace(/\/+$/, '');
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    kind: p.kind,
    url: `${base}/p/${p.slug}`,
    public_url: `/p/${p.slug}`,
    publication_state: p.publicationState,
    is_edited: computeIsEdited(p.doc, p.publishedDoc),
    look_id: p.lookId,
    doc_version: p.docVersion,
    content: p.doc,
    appearance: {
      look_id: p.lookId,
      look_overrides: p.lookOverrides ?? null,
      branding: p.branding ?? null,
    },
    created_at: p.createdAt.toISOString(),
    updated_at: p.updatedAt.toISOString(),
    published_at: p.publishedAt ? p.publishedAt.toISOString() : null,
    archived_at: p.archivedAt ? p.archivedAt.toISOString() : null,
  };
}

/**
 * GET /api/v1/pages/[id]
 * Fetch a single workspace page with draft/live `is_edited` tracking.
 */
export const GET = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/pages/[id] GET',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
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
      return problemResponse({
        code: 'sandbox_restricted',
        title: 'Sandbox keys cannot read live pages',
        status: 403,
        detail: 'Use a live API key or session cookie to inspect workspace pages.',
      });
    }

    const { id } = await params;
    const page = await prisma.page.findFirst({
      where: { id, workspaceId: auth.actor.workspaceId },
    });
    if (!page) {
      return problemResponse({
        code: 'not_found',
        title: 'Page not found',
        status: 404,
        detail: `Page "${id}" does not exist in this workspace.`,
      });
    }

    return NextResponse.json({
      data: serializePage(page),
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    });
  }
);

/**
 * PATCH /api/v1/pages/[id]
 * Update title, slug, doc, or lookId. Increments docVersion and preserves publishedDoc
 * so `is_edited` flips to true when draft content diverges from the published snapshot.
 */
export const PATCH = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/pages/[id] PATCH',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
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
        title: 'Sandbox keys cannot modify live pages',
        status: 403,
        detail: 'Use a live API key or session cookie to update workspace pages.',
      });
    }

    const { id } = await params;
    const existing = await prisma.page.findFirst({
      where: { id, workspaceId: auth.actor.workspaceId },
    });
    if (!existing) {
      return problemResponse({
        code: 'not_found',
        title: 'Page not found',
        status: 404,
        detail: `Page "${id}" does not exist in this workspace.`,
      });
    }

    const body = (await req.json().catch(() => null)) as {
      title?: unknown;
      slug?: unknown;
      doc?: unknown;
      lookId?: unknown;
      look_id?: unknown;
    } | null;

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return problemResponse({
        code: 'invalid_request',
        title: 'Invalid request body',
        status: 400,
        detail: 'Provide a JSON object containing at least one updatable field (title, slug, doc, look_id).',
      });
    }

    const updateData: {
      title?: string;
      slug?: string;
      slugFold?: string;
      doc?: any;
      lookId?: string;
      docVersion: { increment: number };
    } = {
      docVersion: { increment: 1 },
    };

    let hasChange = false;

    if (body.title !== undefined) {
      if (typeof body.title !== 'string') {
        return problemResponse({
          code: 'validation_error',
          title: 'Invalid page title',
          status: 422,
          detail: 'title must be a string between 1 and 100 characters.',
          errors: [{ field: 'title', message: 'Must be a string.' }],
        });
      }
      const trimmedTitle = body.title.trim();
      if (!trimmedTitle || trimmedTitle.length > 100) {
        return problemResponse({
          code: 'validation_error',
          title: 'Invalid page title',
          status: 422,
          detail: 'title must be between 1 and 100 characters.',
          errors: [{ field: 'title', message: 'Must be 1-100 characters.' }],
        });
      }
      updateData.title = trimmedTitle;
      hasChange = true;
    }

    if (body.slug !== undefined) {
      if (typeof body.slug !== 'string') {
        return problemResponse({
          code: 'validation_error',
          title: 'Invalid slug',
          status: 422,
          detail: 'slug must be a lowercase alphanumeric string with optional hyphens.',
          errors: [{ field: 'slug', message: 'Must be a string.' }],
        });
      }
      const cleanSlug = body.slug.trim().toLowerCase();
      if (!SLUG_FORMAT_RE.test(cleanSlug)) {
        return problemResponse({
          code: 'validation_error',
          title: 'Invalid slug format',
          status: 422,
          detail: 'slug must be 1-48 lowercase letters, numbers, or single hyphens (cannot start or end with a hyphen).',
          errors: [{ field: 'slug', message: 'Invalid slug format.' }],
        });
      }
      if (isReservedRootSlug(cleanSlug)) {
        return problemResponse({
          code: 'slug_unavailable',
          title: 'Slug is reserved',
          status: 409,
          detail: `The slug "${cleanSlug}" is reserved and cannot be assigned to a page.`,
          errors: [{ field: 'slug', message: 'Slug is reserved.' }],
        });
      }
      const slugFold = cleanSlug.toLowerCase();
      if (slugFold !== existing.slugFold) {
        const conflict = await prisma.page.findUnique({ where: { slugFold }, select: { id: true } });
        if (conflict && conflict.id !== existing.id) {
          return problemResponse({
            code: 'slug_unavailable',
            title: 'Slug already taken',
            status: 409,
            detail: `The slug "${cleanSlug}" is already assigned to another page.`,
            errors: [{ field: 'slug', message: 'Slug is already in use.' }],
          });
        }
      }
      updateData.slug = cleanSlug;
      updateData.slugFold = slugFold;
      hasChange = true;
    }

    const rawLookId = body.look_id !== undefined ? body.look_id : body.lookId;
    if (rawLookId !== undefined) {
      if (typeof rawLookId !== 'string' || !LOOKS_CATALOG.some((l) => l.id === rawLookId)) {
        return problemResponse({
          code: 'validation_error',
          title: 'Unknown Look',
          status: 422,
          detail: 'Provided look_id does not match any Look in the catalog.',
          errors: [{ field: 'look_id', message: 'Unknown look_id.' }],
        });
      }
      updateData.lookId = rawLookId;
      hasChange = true;
    }

    if (body.doc !== undefined) {
      if (!body.doc || typeof body.doc !== 'object' || Array.isArray(body.doc)) {
        return problemResponse({
          code: 'validation_error',
          title: 'Invalid page document',
          status: 422,
          detail: 'doc must be a JSON object.',
          errors: [{ field: 'doc', message: 'Must be an object.' }],
        });
      }
      updateData.doc = body.doc;
      hasChange = true;
    }

    if (!hasChange) {
      return problemResponse({
        code: 'validation_error',
        title: 'No updatable fields provided',
        status: 422,
        detail: 'Provide at least one of title, slug, doc, or look_id.',
      });
    }

    let updated;
    try {
      updated = await prisma.page.update({
        where: { id: existing.id },
        data: updateData,
      });
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === 'P2002') {
        return problemResponse({
          code: 'slug_unavailable',
          title: 'Slug unavailable',
          status: 409,
          detail: 'Another page already uses that slug.',
        });
      }
      throw err;
    }

    recordAuditEvent({
      workspaceId: auth.actor.workspaceId,
      actorType: auth.actor.authType === 'session' ? 'user' : auth.actor.authType,
      actorId: auth.actor.userId,
      actorLabel: auth.actor.userId,
      action: 'page.updated',
      resourceType: 'page',
      resourceId: updated.id,
      after: { title: updated.title, slug: updated.slug, lookId: updated.lookId, docVersion: updated.docVersion },
    }).catch(() => {});

    return NextResponse.json({
      data: serializePage(updated),
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    });
  }
);

/**
 * DELETE /api/v1/pages/[id]
 * Soft-archives a page cleanly by transitioning publicationState to 'archived'.
 */
export const DELETE = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'v1/pages/[id] DELETE',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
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
        title: 'Sandbox keys cannot archive live pages',
        status: 403,
        detail: 'Use a live API key or session cookie to archive workspace pages.',
      });
    }

    const { id } = await params;
    const existing = await prisma.page.findFirst({
      where: { id, workspaceId: auth.actor.workspaceId },
    });
    if (!existing) {
      return problemResponse({
        code: 'not_found',
        title: 'Page not found',
        status: 404,
        detail: `Page "${id}" does not exist in this workspace.`,
      });
    }

    await prisma.page.update({
      where: { id: existing.id },
      data: {
        publicationState: 'archived',
        archivedAt: existing.archivedAt ?? new Date(),
      },
    });

    recordAuditEvent({
      workspaceId: auth.actor.workspaceId,
      actorType: auth.actor.authType === 'session' ? 'user' : auth.actor.authType,
      actorId: auth.actor.userId,
      actorLabel: auth.actor.userId,
      action: 'page.archived',
      resourceType: 'page',
      resourceId: existing.id,
      before: { title: existing.title, slug: existing.slug, publicationState: existing.publicationState },
    }).catch(() => {});

    return NextResponse.json({
      data: {
        id: existing.id,
        deleted: true,
        publication_state: 'archived',
      },
      request_id: `req_${crypto.randomBytes(4).toString('hex')}`,
    });
  }
);
