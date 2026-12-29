import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { problemResponse } from '@/lib/api/problem';
import { withProblemHandler } from '@/lib/api/withProblemHandler';

export const dynamic = 'force-dynamic';

const MAX_STYLE_BYTES = 1_500_000; // ~1.5 MB safety guard after client-side compression

export const POST = withProblemHandler<{ params: Promise<{ id: string }> }>(
  'links/[id]/artwork POST',
  async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const user = await getCurrentUser();
    if (!user) return problemResponse({ code: 'unauthenticated' });

    const { id } = await params;
    const raw = await req.json().catch(() => null);
    if (!raw || typeof raw !== 'object' || !raw.styleSpec || typeof raw.styleSpec !== 'object') {
      return problemResponse({
        code: 'validation_error',
        detail: 'Missing QR artwork style specification.',
      });
    }

    const serializedSize = JSON.stringify(raw.styleSpec).length;
    if (serializedSize > MAX_STYLE_BYTES) {
      return problemResponse({
        code: 'validation_error',
        title: 'Image too large',
        detail: 'Please use a smaller center logo or background image (under 1 MB).',
      });
    }

    const link = await prisma.qrLink.findFirst({
      where: { id, userId: user.id },
      select: { id: true, shortCode: true },
    });
    if (!link) {
      return problemResponse({ code: 'not_found', detail: 'QR link not found.' });
    }

    const promptText = typeof raw.promptText === 'string' ? raw.promptText.slice(0, 400) : '';
    const scannabilityScore =
      typeof raw.scannabilityScore === 'number'
        ? Math.max(0, Math.min(100, Math.round(raw.scannabilityScore)))
        : 96;

    const isDraftStyle = raw.isPublished === true ? false : true;
    const nextStyleSpec = {
      ...(raw.styleSpec as Record<string, unknown>),
      isDraft: isDraftStyle,
    };

    const [artwork] = await prisma.$transaction([
      prisma.qrArtwork.create({
        data: {
          qrLinkId: link.id,
          prompt: promptText,
          styleSpec: nextStyleSpec as any,
          imageUrl: '',
          compositeUrl: '',
          scannabilityScore,
        },
        select: { id: true, createdAt: true },
      }),
      prisma.qrLink.update({
        where: { id: link.id },
        data: { qrStyle: nextStyleSpec as any, version: { increment: 1 } },
      }),
    ]);

    revalidatePath(`/links/${link.id}`);

    return NextResponse.json({
      ok: true,
      artworkId: artwork.id,
      savedAt: artwork.createdAt.toISOString(),
      styleSpec: nextStyleSpec,
      isDraft: isDraftStyle,
    });
  }
);
