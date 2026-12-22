import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateLinkedPromoModal } from '../lib/promos/modalLink';
import type { PromoCodeSpec } from '../lib/promos/quote';

test('Workstream D: linked promo modal auto-suppresses when promo is paused or expired and derives badge from quote()', () => {
  const now = new Date('2026-12-22T12:00:00Z');

  const activeFixedPromo: PromoCodeSpec = {
    id: 'p1',
    code: 'SAVE1',
    value: { kind: 'fixed', offMinor: { USD: 100 } },
    duration: { kind: 'once' },
    window: {
      startsAt: '2026-12-01T00:00:00Z',
      endsAt: '2026-12-31T22:59:59Z',
    },
    eligiblePlans: ['pro', 'plus', 'ultra'],
    eligibleIntervals: ['monthly'],
    maxRedemptions: null,
    perAccountLimit: 1,
    newSubscribersOnly: false,
    stackableWithYearly: false,
    status: 'active',
    version: 1,
  };

  const ok = evaluateLinkedPromoModal(
    { promoId: 'p1', enabled: true, headline: 'Holiday Offer', ctaText: 'Claim' },
    activeFixedPromo,
    now
  );
  assert.equal(ok.canShow, true);
  assert.equal(ok.discountBadge, '$1 OFF');

  const paused = evaluateLinkedPromoModal(
    { promoId: 'p1', enabled: true, headline: 'Holiday Offer', ctaText: 'Claim' },
    { ...activeFixedPromo, status: 'paused' },
    now
  );
  assert.equal(paused.canShow, false);

  const expired = evaluateLinkedPromoModal(
    { promoId: 'p1', enabled: true, headline: 'Holiday Offer', ctaText: 'Claim' },
    {
      ...activeFixedPromo,
      window: {
        startsAt: '2026-12-01T00:00:00Z',
        endsAt: '2026-12-10T22:59:59Z',
      },
    },
    now
  );
  assert.equal(expired.canShow, false);
});
