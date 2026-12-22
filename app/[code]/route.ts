import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isReservedRootSlug } from '@/lib/short-url-reserved';
import { GET as legacyIdGet } from '@/app/id/[shortCode]/route';
import { GET as legacyShortenerGet } from '@/app/s/[slug]/route';

export const dynamic = 'force-dynamic';

/**
 * Root-level short URL resolver: `https://{host}/{code}` (Workstream R2).
 * - Never shadows static app routes (reserved words return 404).
 * - Resolves exact match first, then case-folded match across `QrLink` and `MicroSaasItem(shortener)`.
 * - Rewrites internally to the existing redirect handlers (zero extra redirect hop).
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const raw = String(code || '').trim();

  if (!raw || raw.includes('.') || isReservedRootSlug(raw)) {
    return NextResponse.redirect(new URL('/inactive', req.url), { status: 302 });
  }

  const folded = raw.toLowerCase();

  // 1. Check LinkAlias first, then QrLink (exact + slugFold)
  const aliasMatch = await prisma.linkAlias.findUnique({
    where: { slugFold: folded },
    select: { qrLink: { select: { shortCode: true } } },
  });
  if (aliasMatch?.qrLink) {
    return legacyIdGet(req, { params: { shortCode: aliasMatch.qrLink.shortCode } });
  }

  const qrExact = await prisma.qrLink.findUnique({
    where: { shortCode: raw },
    select: { shortCode: true },
  });
  if (qrExact) {
    return legacyIdGet(req, { params: { shortCode: qrExact.shortCode } });
  }

  if (folded !== raw) {
    const qrFolded = await prisma.qrLink.findFirst({
      where: {
        OR: [
          { slugFold: folded },
          { shortCode: { equals: folded, mode: 'insensitive' } },
        ],
      },
      select: { shortCode: true },
    });
    if (qrFolded) {
      return legacyIdGet(req, { params: { shortCode: qrFolded.shortCode } });
    }
  }

  // 2. Check MicroSaasItem shortener (exact match first, then case-insensitive fold)
  const shortExact = await prisma.microSaasItem.findUnique({
    where: { type_slug: { type: 'shortener', slug: raw } },
    select: { slug: true },
  });
  if (shortExact) {
    return legacyShortenerGet(req, { params: Promise.resolve({ slug: shortExact.slug }) });
  }

  if (folded !== raw) {
    const shortFolded = await prisma.microSaasItem.findFirst({
      where: {
        type: 'shortener',
        slug: { equals: folded, mode: 'insensitive' },
      },
      select: { slug: true },
    });
    if (shortFolded) {
      return legacyShortenerGet(req, { params: Promise.resolve({ slug: shortFolded.slug }) });
    }
  }

  return NextResponse.redirect(new URL('/inactive', req.url), {
    status: 302,
    headers: { 'Cache-Control': 'public, max-age=60' },
  });
}
