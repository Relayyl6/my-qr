import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { retryPendingWebhookDeliveries } from '@/lib/webhooks/dispatch';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * GET /api/cron/webhook-retries
 * Retries due failed webhook deliveries with exponential backoff and dead-letters exhausted rows.
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const auth = req.headers.get('authorization') || '';
  const expected = `Bearer ${cronSecret}`;
  const a = Buffer.from(auth);
  const b = Buffer.from(expected);
  const authorized = a.length === b.length && crypto.timingSafeEqual(a, b);
  if (!authorized) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const result = await retryPendingWebhookDeliveries(15);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error('[cron/webhook-retries] error:', err);
    return NextResponse.json({ error: 'Webhook retry sweep failed.' }, { status: 500 });
  }
}
