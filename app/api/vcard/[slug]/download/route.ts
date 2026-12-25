import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { generateVCard } from '@/lib/vcard';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const item = await prisma.microSaasItem.findUnique({
      where: { type_slug: { type: 'vcard', slug } },
    });

    if (!item || !item.active) {
      return new NextResponse('vCard not found', { status: 404 });
    }

    const spec = (item.spec as Record<string, string | undefined>) || {};
    const firstName = spec.firstName || '';
    const lastName = spec.lastName || '';
    const fullName = `${firstName} ${lastName}`.trim() || item.title || slug;

    const vcardContent = generateVCard({
      name: fullName,
      firstName,
      lastName,
      company: spec.company,
      title: spec.title,
      phone: spec.phone,
      whatsapp: spec.whatsapp,
      email: spec.email,
      website: spec.website,
      address: spec.address,
      instagram: spec.instagram,
      note: spec.bio,
    });

    const safeFilename = `${slug.replace(/[^a-zA-Z0-9._-]/g, '_')}.vcf`;

    return new NextResponse(vcardContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/vcard; charset=utf-8',
        'Content-Disposition': `attachment; filename="${safeFilename}"`,
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch {
    return new NextResponse('Failed to download vCard', { status: 500 });
  }
}
