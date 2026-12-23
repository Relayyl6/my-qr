import { NextRequest, NextResponse } from 'next/server';
import { retryPendingWebhookDeliveries } from '@/lib/webhooks/dispatch';

export const dynamic = 'force-dynamic';

/**
 * GET /api/cron/webhook-retries
 * Retries due failed webhook deliveries with exponential backoff and dead-letters exhausted rows.
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization');
  if (!cronSecret || auth !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const result = await retryPendingWebhookDeliveries(50);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error('[cron/webhook-retries] error:', err);
    return NextResponse.json({ error: 'Webhook retry sweep failed.' }, { status: 500 });
  }
}
