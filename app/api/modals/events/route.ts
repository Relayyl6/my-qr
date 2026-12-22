import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const SiteModalEventInputSchema = z.object({
  modalId: z.string().min(1).max(64),
  variant: z.enum(['promo', 'try_free']),
  event: z.enum(['impression', 'dismiss', 'cta_click', 'email_submit', 'copy_code']),
  pathname: z.string().startsWith('/').max(200),
  promoCode: z.string().max(64).optional(),
  sessionId: z.string().max(64).optional(),
});

const BOT_UA_PATTERN = /bot|crawl|spider|slurp|lighthouse|headless|prerender|preview/i;

/**
 * POST /api/modals/events (Workstream O)
 * First-party telemetry endpoint for SiteModal impressions, dismissals, clicks, and unlocks.
 */
export async function POST(req: NextRequest) {
  try {
    const ua = req.headers.get('user-agent') || '';
    if (BOT_UA_PATTERN.test(ua)) {
      return NextResponse.json({ accepted: false, reason: 'bot_ignored' }, { status: 202 });
    }

    const raw = await req.json().catch(() => null);
    const parsed = SiteModalEventInputSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid modal event payload', issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const pathname = parsed.data.pathname.split('?')[0] || '/';
    const device = /mobi|android|iphone|ipad/i.test(ua) ? 'mobile' : 'desktop';

    await prisma.siteModalEvent.create({
      data: {
        modalId: parsed.data.modalId,
        variant: parsed.data.variant,
        event: parsed.data.event,
        pathname,
        device,
        sessionId: parsed.data.sessionId || null,
        promoCode: parsed.data.promoCode || null,
      },
    });

    return NextResponse.json({ accepted: true }, { status: 202 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to log modal event';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
