import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/**
 * POST /api/promo/claim-lead (Workstream C/D/O)
 * Records PromoClaimEligibility for email-gated promo modals and opts into newsletter.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      email?: string;
      promoCode?: string;
      source?: string;
    };

    const emailNormalized = String(body.email || '').trim().toLowerCase();
    if (!emailNormalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalized)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }

    const promoCode = String(body.promoCode || '').trim().toUpperCase();
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';
    const ipHash = crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16);

    if (promoCode) {
      const promo = await prisma.promoCode.findUnique({ where: { code: promoCode } });
      if (promo) {
        await prisma.promoClaimEligibility.upsert({
          where: {
            promoId_emailNormalized: {
              promoId: promo.id,
              emailNormalized,
            },
          },
          create: {
            promoId: promo.id,
            emailNormalized,
            source: body.source || 'promo_modal',
            ipHash,
          },
          update: {
            claimedAt: new Date(),
            ipHash,
          },
        });
      }
    }

    // Also store in newsletter subscriber list if not present
    await prisma.newsletterSubscriber
      .upsert({
        where: { email: emailNormalized },
        create: { email: emailNormalized, source: body.source || 'promo_modal' },
        update: {},
      })
      .catch(() => {});

    return NextResponse.json({ ok: true, email: emailNormalized, promoCode: promoCode || null });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to claim promo offer' },
      { status: 500 }
    );
  }
}
