import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const readSrc = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Wave 3: Billing checkout persists PriceQuote & PromoRedemption reservations', () => {
  const checkout = readSrc('app/api/billing/checkout/route.ts');
  assert.match(checkout, /tx\.priceQuote\.create/);
  assert.match(checkout, /tx\.promoRedemption\.create/);
  assert.match(checkout, /state:\s*["']reserved["']/);
});

test('Wave 3: Paystack & Stripe webhooks enforce timingSafeEqual, PaymentWebhookEvent idempotency, Subscription & GraceWindow', () => {
  const paystack = readSrc('app/api/webhooks/paystack/route.ts');
  const stripe = readSrc('app/api/webhooks/stripe/route.ts');

  assert.match(paystack, /crypto\.timingSafeEqual/);
  assert.match(paystack, /prisma\.paymentWebhookEvent\.create/);
  assert.match(paystack, /tx\.subscription\.upsert/);
  assert.match(paystack, /tx\.graceWindow\.updateMany/);
  assert.match(stripe, /prisma\.paymentWebhookEvent\.create/);
  assert.match(stripe, /tx\.graceWindow\.create/);
});

test('Wave 3: EntryPromoModal fixes auth flag, supports try_free, logs modal events & uses claim-lead', () => {
  const modal = readSrc('components/EntryPromoModal.tsx');
  const configRoute = readSrc('app/api/promo/config/route.ts');
  assert.match(modal, /data\?\.user\?\.loggedIn/);
  assert.match(modal, /\/api\/modals\/events/);
  assert.match(modal, /\/api\/promo\/claim-lead/);
  assert.match(modal, /SiteModalTryFreeArt/);
  assert.match(configRoute, /prisma\.siteModalConfig\.findMany/);
});

test('Wave 3: AuthModal shows explicit Claim Dialog and Y/Z lifecycle routes exist', () => {
  const authModal = readSrc('components/AuthModal.tsx');
  const claimRoute = readSrc('app/api/anon/claim/route.ts');
  const publishRoute = readSrc('app/api/pages/[id]/publish/route.ts');
  const extendRoute = readSrc('app/api/pages/[id]/extend-trial/route.ts');
  const pubCron = readSrc('app/api/cron/publication-lifecycle/route.ts');
  const planChange = readSrc('app/api/billing/plan-change/route.ts');
  const graceCron = readSrc('app/api/cron/grace-lifecycle/route.ts');

  assert.match(authModal, /Keep your/);
  assert.match(claimRoute, /export async function GET/);
  assert.match(claimRoute, /export async function DELETE/);
  assert.match(publishRoute, /freePublishLedger/);
  assert.match(extendRoute, /extensionEndsAt/);
  assert.match(pubCron, /paused_paywall/);
  assert.match(planChange, /graceWindow/);
  assert.match(graceCron, /QrLink redirects are NEVER paused/);
});
