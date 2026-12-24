import Link from 'next/link';
import LegalPolicyLayout, { type LegalSection } from '@/components/LegalPolicyLayout';

export const metadata = {
  title: 'Terms of Service — DynamicQR',
  description:
    'Terms of Service covering DynamicQR plans, 30-day free gated feature windows, 5-day extensions, billing, failed-payment downgrades, and permanent QR redirects.',
};

const sections: LegalSection[] = [
  {
    id: 'acceptance',
    number: '01',
    title: 'Acceptance of terms',
    content: (
      <>
        <p>
          By accessing, signing up for, or using DynamicQR (&ldquo;the Service&rdquo;), you agree to
          be bound by these Terms of Service, our <Link href="/privacy">Privacy Policy</Link>, our{' '}
          <Link href="/acceptable-use">Acceptable Use Policy</Link>, and our{' '}
          <Link href="/refund">Billing &amp; Refund Policy</Link>. If you use DynamicQR on behalf of
          a business or team, you confirm you have authority to bind that organization.
        </p>
      </>
    ),
  },
  {
    id: 'service-overview',
    number: '02',
    title: 'What DynamicQR provides',
    content: (
      <>
        <p>
          DynamicQR is a unified QR routing and micro-SaaS platform that lets you create and manage:
        </p>
        <ul>
          <li>Dynamic QR codes and custom short links whose destinations can be changed anytime.</li>
          <li>Conditional routing rules by time slot, device OS, country, and referrer.</li>
          <li>Business Profiles, menus, catalogs, shopping carts, and digital vCards.</li>
          <li>Visual landing pages, Wi-Fi QR cards, and branded QR styling / Print Studio exports.</li>
          <li>Double-opt-in mailing lists, campaign broadcasts, and analytics rollups / Wrapped stories.</li>
          <li>Developer tools including a versioned REST API, signed webhooks, bulk import, and MCP tools.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'accounts-and-anon',
    number: '03',
    title: 'Accounts & anonymous quick links',
    content: (
      <>
        <p>
          You may create a small number of quick links anonymously before registering. When you sign
          in on the same device, DynamicQR lets you claim those links into your account. You are
          responsible for keeping your login credentials, API keys, and workspace invites secure and
          for all activity occurring under your account.
        </p>
      </>
    ),
  },
  {
    id: 'free-tier-window',
    number: '04',
    title: 'Free tier & 30-day feature window',
    content: (
      <>
        <p>
          Our Free plan lets you explore and operate core features — including publishing a Business
          Profile, digital vCards, and landing pages — without upfront payment. To keep our platform
          sustainable, certain paid-tier features published on the Free plan operate on a{' '}
          <strong>time-limited visibility window</strong>:
        </p>
        <ul>
          <li>
            <strong>Days 0 to 30 (Active):</strong> Your published Business Profile, vCard, or gated
            page is live and accessible at its public URL. We send periodic email reminders to your
            account email as Day 30 approaches.
          </li>
          <li>
            <strong>Day 30 (Paused / Expired Page):</strong> If your account has not upgraded to a
            paid plan, public access is dialed back and visitors see our Expired fallback page.{' '}
            <strong>All of your underlying data stays intact in the database.</strong>
          </li>
          <li>
            <strong>One-time 5-day extension:</strong> From your editor or the Expired page (while
            signed in), you can claim a single one-time <strong>5-day extension</strong> to bring
            your page back online while you decide whether to upgrade. No further free extensions are
            available after those 5 days.
          </li>
          <li>
            <strong>After the 5-day extension (~90-day retention):</strong> If still unpaid, the
            public URL returns to the Expired fallback state and we notify you by email that the
            page is temporarily suspended until payment. If unrenewed for approximately{' '}
            <strong>90 days</strong>, the page may be taken down permanently from its public URL.
          </li>
        </ul>
        <p>
          Upgrading to Pro, Plus, or Ultra lifts the 30-day limit immediately and restores full
          public visibility.
        </p>
      </>
    ),
  },
  {
    id: 'paid-subscriptions',
    number: '05',
    title: 'Paid plans & annual guarantee',
    content: (
      <>
        <p>
          Paid tiers (<strong>Pro</strong>, <strong>Plus</strong>, and <strong>Ultra</strong>) are
          available on recurring monthly or annual billing via Stripe (USD) or Paystack (NGN).
          Annual billing offers a 20% discount billed once upfront and{' '}
          <strong>locks in your plan and tier features for 12 full months (365 days)</strong>.
        </p>
        <p>
          Each paid plan includes a monthly AI compute budget. Unused AI credits reset at the start
          of each billing cycle and do not roll over. Promo codes apply strictly according to their
          published plan, interval, and yearly-stacking rules.
        </p>
      </>
    ),
  },
  {
    id: 'failed-payments',
    number: '06',
    title: 'Failed renewals & 10-day grace',
    content: (
      <>
        <p>
          If a scheduled renewal payment fails at the end of your billing cycle, we do not cut off
          your service overnight. Instead, DynamicQR opens a{' '}
          <strong>10-day payment reminder window</strong>:
        </p>
        <ul>
          <li>
            We send consistent reminder emails and show an in-app billing modal and banner noting
            your remaining days, what moves to Free if unpaid, and options to pay monthly or switch
            to Annual billing (20% cheaper, 12 months guaranteed).
          </li>
          <li>
            If payment is still not received after those <strong>10 days</strong>, your account
            automatically downgrades to the <strong>Free</strong> plan. Over-limit secondary
            resources (such as extra custom domains, workspace seats, and higher AI budgets) are
            paused/frozen and retained for 90 days so upgrading later restores them.
          </li>
        </ul>
        <p>
          See our <Link href="/refund">Billing &amp; Refund Policy</Link> for full details on
          cancellations, grace windows, and refunds.
        </p>
      </>
    ),
  },
  {
    id: 'qr-redirect-promise',
    number: '07',
    title: 'Printed QR redirect commitment',
    content: (
      <>
        <p>
          Physical QR codes are often printed on packaging, signage, and business cards. Unless a
          link violates our <Link href="/acceptable-use">Acceptable Use Policy</Link> or is
          explicitly deleted by you,{' '}
          <strong>
            existing dynamic QR redirects continue to resolve even after a downgrade or failed
            renewal
          </strong>
          . We never kill printed QR links simply because a subscription ended.
        </p>
      </>
    ),
  },
  {
    id: 'ip-and-content',
    number: '08',
    title: 'Intellectual property & user content',
    content: (
      <>
        <p>
          You retain ownership of all brand names, logos, images, product catalogs, copy, and
          subscriber lists you upload to DynamicQR. You grant us a limited license solely to host,
          render, optimize, and deliver that content as needed to operate the Service.
        </p>
        <p>
          The DynamicQR software, visual templates, Looks, SDKs, APIs, and brand marks remain our
          intellectual property. You may not resell, scrape, reverse-engineer, or copy the Service
          in violation of these Terms.
        </p>
      </>
    ),
  },
  {
    id: 'acceptable-use',
    number: '09',
    title: 'Acceptable use & enforcement',
    content: (
      <>
        <p>
          You may not use DynamicQR for phishing, malware, spam campaigns, illegal products,
          impersonation, or denial-of-service abuse against our redirectors. Our full rules and
          reporting process live in the <Link href="/acceptable-use">Acceptable Use Policy</Link>.
          We may suspend or terminate links or accounts that breach these rules without prior
          notice.
        </p>
      </>
    ),
  },
  {
    id: 'uptime-and-liability',
    number: '10',
    title: 'Availability & limitation of liability',
    content: (
      <>
        <p>
          We operate DynamicQR on modern edge infrastructure with high-availability PostgreSQL and
          strive for 99.9%+ redirect uptime. However, the Service is provided &ldquo;as is&rdquo;
          without warranties of uninterrupted perfection, and we are not responsible for outages of
          third-party destination sites, DNS registrars, email providers, or mobile networks.
        </p>
        <p>
          To the maximum extent permitted by law, DynamicQR&apos;s aggregate liability for any claim
          arising out of these Terms is limited to the fees you paid us during the 12 months
          preceding the event giving rise to the claim.
        </p>
      </>
    ),
  },
  {
    id: 'changes-and-contact',
    number: '11',
    title: 'Updates & contact',
    content: (
      <>
        <p>
          We may revise these Terms from time to time as DynamicQR adds features or updates pricing.
          Material changes will be noted with an updated date above and communicated via email or
          in-app notice. Continued use after changes take effect constitutes acceptance.
        </p>
        <p>
          Questions about these Terms? Reach us at{' '}
          <a href="mailto:oseghaleleonard39@gmail.com">oseghaleleonard39@gmail.com</a>.
        </p>
      </>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPolicyLayout
      currentPath="/terms"
      eyebrow="LEGAL"
      lastUpdated="24 December 2026"
      title="Terms of Service"
      intro={
        <>
          <p>
            These Terms govern your access to and use of DynamicQR — including our dynamic QR
            redirect network, short links, Business Profiles, vCards, visual landing pages, mailing
            lists, and developer APIs.
          </p>
          <p>
            We wrote them in plain language so you always know how free 30-day feature windows,
            5-day extensions, annual billing, failed renewals, and permanent QR redirects work.
          </p>
        </>
      }
      sections={sections}
    />
  );
}
