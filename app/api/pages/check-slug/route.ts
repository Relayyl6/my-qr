import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isReservedRootSlug } from '@/lib/short-url-reserved';

export const dynamic = 'force-dynamic';

/**
 * GET /api/pages/check-slug?slug=... (Workstream U)
 * Live slug availability check against RESERVED_ROOT_SLUGS + Page.slugFold.
 */
export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get('slug') || '';
  const slug = raw.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '');

  if (slug.length < 3 || slug.length > 64) {
    return NextResponse.json({
      available: false,
      slug,
      reason: 'Slug must be between 3 and 64 characters.',
    });
  }

  if (isReservedRootSlug(slug)) {
    return NextResponse.json({
      available: false,
      slug,
      reason: `"${slug}" is a reserved system path.`,
    });
  }

  const existing = await prisma.page.findUnique({
    where: { slugFold: slug },
    select: { id: true },
  });

  return NextResponse.json({
    available: !existing,
    slug,
    reason: existing ? 'That slug is already in use.' : null,
  });
}
