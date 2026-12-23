import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { getCurrentUser, isPlatformAdminEmail } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  if (isPlatformAdminEmail(email)) return true;
  const fallback = (process.env.ADMIN_EMAIL || 'oseghaleleonard39@gmail.com').trim().toLowerCase();
  return email.trim().toLowerCase() === fallback;
}

function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
}

/**
 * PATCH /api/wrapped/documents/[id]
 * Updates publish status, privacy toggles, link revocation, custom slug,
 * themeJson, slidesJson, or brand watermark on a saved WrappedDocument.
 */
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!isAdminEmail(user.email)) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { id } = await context.params;
    const existing = await prisma.wrappedDocument.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Wrapped snapshot not found.' }, { status: 404 });
    }

    const body = (await req.json().catch(() => ({}))) as {
      status?: 'draft' | 'published' | 'revoked';
      publicShareEnabled?: boolean;
      showLocationsPublic?: boolean;
      hideLabelsPublic?: boolean;
      revoked?: boolean;
      slug?: string;
      periodLabel?: string;
      timezone?: string;
      sourceWatermark?: string | null;
      archetypeKey?: string | null;
      slidesJson?: unknown;
      themeJson?: unknown;
    };

    const data: Prisma.WrappedDocumentUpdateInput = {};

    if (body.status && ['draft', 'published', 'revoked'].includes(body.status)) {
      data.status = body.status;
      if (body.status === 'published' && !existing.publishedAt) {
        data.publishedAt = new Date();
      }
    }
    if (typeof body.publicShareEnabled === 'boolean') {
      data.publicShareEnabled = body.publicShareEnabled;
    }
    if (typeof body.showLocationsPublic === 'boolean') {
      data.showLocationsPublic = body.showLocationsPublic;
    }
    if (typeof body.hideLabelsPublic === 'boolean') {
      data.hideLabelsPublic = body.hideLabelsPublic;
    }
    if (typeof body.revoked === 'boolean') {
      data.revokedAt = body.revoked ? new Date() : null;
      if (body.revoked) {
        data.publicShareEnabled = false;
      }
    }
    if (typeof body.slug === 'string' && body.slug.trim()) {
      const nextSlug = sanitizeSlug(body.slug);
      if (nextSlug.length < 3) {
        return NextResponse.json({ error: 'Slug must be at least 3 characters.' }, { status: 400 });
      }
      if (nextSlug !== existing.slug) {
        const collision = await prisma.wrappedDocument.findUnique({ where: { slug: nextSlug } });
        if (collision) {
          return NextResponse.json({ error: `Slug "${nextSlug}" is already in use.` }, { status: 409 });
        }
        data.slug = nextSlug;
      }
    }
    if (typeof body.periodLabel === 'string' && body.periodLabel.trim()) {
      data.periodLabel = body.periodLabel.trim().slice(0, 48);
    }
    if (typeof body.timezone === 'string' && body.timezone.trim()) {
      data.timezone = body.timezone.trim().slice(0, 64);
    }
    if (body.sourceWatermark !== undefined) {
      data.sourceWatermark = body.sourceWatermark ? String(body.sourceWatermark).trim().slice(0, 64) : null;
    }
    if (body.archetypeKey !== undefined) {
      data.archetypeKey = body.archetypeKey ? String(body.archetypeKey).trim().slice(0, 48) : null;
    }
    if (Array.isArray(body.slidesJson)) {
      data.slidesJson = body.slidesJson as unknown as Prisma.InputJsonValue;
    }
    if (body.themeJson !== undefined) {
      data.themeJson = body.themeJson as unknown as Prisma.InputJsonValue;
    }

    const updated = await prisma.wrappedDocument.update({
      where: { id },
      data,
    });

    return NextResponse.json({ document: updated });
  } catch (err) {
    console.error('[wrapped/documents PATCH]', err);
    return NextResponse.json({ error: 'Could not update Wrapped snapshot.' }, { status: 500 });
  }
}

/**
 * DELETE /api/wrapped/documents/[id]
 * Permanently deletes a saved WrappedDocument snapshot.
 */
export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!isAdminEmail(user.email)) {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { id } = await context.params;
    await prisma.wrappedDocument.delete({ where: { id } });
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    console.error('[wrapped/documents DELETE]', err);
    return NextResponse.json({ error: 'Could not delete Wrapped snapshot.' }, { status: 500 });
  }
}
