import Link from 'next/link';
import LegalPolicyLayout, { type LegalSection } from '@/components/LegalPolicyLayout';

export const metadata = {
  title: 'Billing, Refund & Cancellation Policy — DynamicQR',
  description:
    'Details on Stripe and Paystack billing, monthly vs annual plans, promo code stacking, 14-day refunds, 10-day failed-payment grace, and 30-day user downgrade grace.',
};

const sections: LegalSection[] = [
  {
    id: 'payment-gateways',
    number: '01',
    title: 'Payment gateways & currencies',
    content: (
      <>
        <p>
          Subscriptions are billed securely through <strong>Stripe</strong> (USD) or{' '}
          <strong>Paystack</strong> (NGN, converted using our live buffered FX rate rounded to the
          nearest ₦100). DynamicQR never stores your card number or bank credentials.
        </p>
      </>
    ),
  },
  {
    id: 'monthly-vs-annual',
    number: '02',
    title: 'Monthly vs annual billing',
    content: (
      <>
        <p>
          You can switch between Monthly and Annual billing at any time on the{' '}
          <Link href="/pricing">Pricing</Link> page:
        </p>
        <ul>
          <li>
            <strong>Monthly plans:</strong> Renew every 30 days (Pro $4.99/mo, Plus $11.99/mo,
            Ultra $19.99/mo).
          </li>
          <li>
            <strong>Annual plans (20% off):</strong> Billed once upfront (Pro $47.99/yr, Plus
            $119.99/yr, Ultra $191.99/yr). Paying the annual fee locks in your plan tier and
            features for <strong>12 full months (365 days)</strong> with no monthly renewal
            interruptions.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'promo-codes',
    number: '03',
    title: 'Promo codes & fixed discounts',
    content: (
      <>
        <p>
          Promotional codes (percentage or fixed-dollar amounts such as $1 off) apply according to
          their eligible plans, billing intervals, expiration window, and per-account limits.
        </p>
        <p>
          When a fixed discount is stackable with Annual billing, the discount is deducted once from
          the <strong>total annual invoice</strong> (for example, $47.99 − $1.00 = $46.99/yr, or
          $3.92/mo effective), never subtracted per month. Codes marked non-stackable apply only to
          Monthly billing and cannot combine with the 20% yearly discount.
        </p>
      </>
    ),
  },
  {
    id: 'money-back',
    number: '04',
    title: '14-day money-back guarantee',
    content: (
      <>
        <p>
          If you subscribe to Pro, Plus, or Ultra and decide within <strong>14 calendar days</strong>{' '}
          of your initial charge that DynamicQR is not the right fit, email us for a full 100%
          refund — no friction and no hidden cancellation fees.
        </p>
        <p>
          Refund eligibility covers initial plan purchases and accidental duplicate charges. Custom
          domain registration fees paid to third-party registrars are non-refundable once registered.
        </p>
      </>
    ),
  },
  {
    id: 'cancellation',
    number: '05',
    title: 'Self-service cancellation & 30-day grace',
    content: (
      <>
        <p>
          You can cancel or downgrade directly from your billing portal or Settings at any time.
          When you cancel:
        </p>
        <ul>
          <li>You keep full access through the end of your already-paid billing period.</li>
          <li>No further charges are made after cancellation.</li>
          <li>
            A <strong>30-day user downgrade grace window</strong> applies (subject to a rolling
            90-day anti-cycling cap), letting existing paid assets continue functioning while new
            creations follow your target plan limits.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'failed-renewals',
    number: '06',
    title: 'Failed payments & 10-day reminder window',
    content: (
      <>
        <p>
          If a recurring payment fails, your account enters a{' '}
          <strong>10-day payment reminder period</strong> rather than shutting down immediately:
        </p>
        <ul>
          <li>
            We email you consistently (Days 0, 1, 3, 5, 7, 9, and the final day) and display an
            in-app reminder modal with direct links to pay monthly or switch to Annual billing.
          </li>
          <li>
            If unpaid after Day 10, your plan automatically moves to <strong>Free</strong>. Excess
            custom domains, extra seats, and higher AI budgets are frozen and retained for 90 days
            so renewing later brings everything back cleanly.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'printed-links',
    number: '07',
    title: 'Your printed QR codes & data',
    content: (
      <>
        <p>
          Your physical QR codes keep redirecting normally even after cancellation, downgrade, or
          an unpaid renewal — provided they comply with our{' '}
          <Link href="/acceptable-use">Acceptable Use Policy</Link>. Gated Free-tier pages (like
          Business Profiles and vCards) follow the 30-day window + one-time 5-day extension outlined
          in our <Link href="/terms#free-tier-window">Terms of Service</Link>.
        </p>
      </>
    ),
  },
  {
    id: 'requesting-refund',
    number: '08',
    title: 'How to request a refund',
    content: (
      <>
        <p>
          Send an email from your account address to{' '}
          <a href="mailto:oseghaleleonard39@gmail.com">oseghaleleonard39@gmail.com</a> with your
          invoice reference or checkout email. Approved refunds are returned to your original
          payment method via Stripe or Paystack within 3–7 business days depending on your bank.
        </p>
      </>
    ),
  },
];

export default function RefundPage() {
  return (
    <LegalPolicyLayout
      currentPath="/refund"
      eyebrow="BILLING"
      lastUpdated="24 December 2026"
      title="Billing & Refund Policy"
      intro={
        <>
          <p>
            Straightforward rules for subscriptions, annual savings, promo discounts, failed-payment
            grace periods, cancellations, and refunds across Stripe and Paystack.
          </p>
          <p>
            No surprise lock-ins, no hostage QR codes, and a clear 14-day money-back guarantee on
            initial paid plans.
          </p>
        </>
      }
      sections={sections}
    />
  );
}
