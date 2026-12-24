import Link from 'next/link';
import LegalPolicyLayout, { type LegalSection } from '@/components/LegalPolicyLayout';

export const metadata = {
  title: 'Privacy Policy — DynamicQR',
  description:
    'How DynamicQR collects, uses, shares, and protects account data, QR scan telemetry, storefronts, vCards, and AI processing.',
};

const sections: LegalSection[] = [
  {
    id: 'information-we-collect',
    number: '01',
    title: 'Information we collect',
    content: (
      <>
        <p>
          <strong>Information you provide directly.</strong> When you create a DynamicQR account,
          publish a Business Profile, build a digital vCard, configure a mailing list, or subscribe
          to a paid plan, we collect:
        </p>
        <ul>
          <li>Account details such as your full name, email address, and encrypted password hash.</li>
          <li>
            Content you intentionally publish, including destination URLs, storefront catalogs,
            business descriptions, social links, custom domains, and landing page copy.
          </li>
          <li>
            Subscriber contact lists you import or collect through double-opt-in mailing forms.
          </li>
          <li>
            Support inquiries, abuse reports, and billing contact metadata returned by our payment
            processors.
          </li>
        </ul>
        <p>
          <strong>Information collected automatically.</strong> When you browse our web application,
          we collect standard technical logs such as browser type, device OS, viewport dimensions,
          referring URL, pages visited, and timestamps. When someone scans a physical QR code, we
          process lightweight redirect telemetry including approximate country and city derived from
          edge headers, device OS (for smart iOS/Android routing), referrer, and scan timestamp.
        </p>
        <p>
          <strong>Information from third parties.</strong> We never buy or receive personal profiles
          from data brokers. Our payment partners (Stripe and Paystack) share limited transaction
          metadata such as payment confirmation status, subscription interval, and invoice state.
        </p>
      </>
    ),
  },
  {
    id: 'scan-telemetry',
    number: '02',
    title: 'QR scan telemetry & cookie-free redirects',
    content: (
      <>
        <p>
          Redirecting a printed QR code should be fast and private. We do <strong>not</strong> set
          advertising or cross-site tracking cookies on people who scan your QR codes, and we do{' '}
          <strong>not</strong> request browser GPS location permission from scan
          visitors.
        </p>
        <p>
          Aggregate scan metrics (daily totals, device family, approximate country/city, and rule
          matches) are rolled up to power your analytics dashboard, Campaign Analyst, and annual
          Wrapped stories. Raw IP addresses are never exposed in customer analytics tables.
        </p>
      </>
    ),
  },
  {
    id: 'how-we-use-information',
    number: '03',
    title: 'How we use your information',
    content: (
      <>
        <p>We use the information we collect to:</p>
        <ul>
          <li>Route dynamic QR scans and short links reliably to their configured destinations.</li>
          <li>Operate published Business Profiles, vCards, menus, Wi-Fi cards, and landing pages.</li>
          <li>Process subscriptions, apply promo discounts, and prevent duplicate or abusive claims.</li>
          <li>
            Send transactional emails including account verification, mailing-list confirmations,
            publication lifecycle reminders (including 30-day window and 5-day extension notices),
            and billing reminders during payment retries.
          </li>
          <li>Detect phishing, malware, spam, and unauthorized access across the platform.</li>
          <li>Maintain, debug, and improve application speed and reliability.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'ai-processing',
    number: '04',
    title: 'AI processing & training guarantee',
    content: (
      <>
        <p>
          DynamicQR includes optional AI features such as URL enrichment, smart routing suggestions,
          QR Art Studio, email drafting assistance, and in-app workspace agents. Prompts and page
          metadata are scrubbed for obvious secrets before processing through isolated LLM gateways.
        </p>
        <p>
          We do <strong>not</strong> sell your prompts or use your private link destinations, scan
          logs, subscriber lists, or published storefront content to train public foundation models.
          In-app write agents only create reviewable proposals — they never silently modify your
          live links without explicit approval.
        </p>
      </>
    ),
  },
  {
    id: 'how-we-share',
    number: '05',
    title: 'How we share your information',
    content: (
      <>
        <p>
          We share limited data strictly with vetted service providers needed to run DynamicQR:
        </p>
        <ul>
          <li>
            <strong>Payment processors (Stripe &amp; Paystack):</strong> Card and bank details are
            collected directly by Stripe or Paystack. DynamicQR never sees or stores raw card numbers.
          </li>
          <li>
            <strong>Cloud &amp; database hosting (Vercel &amp; Neon PostgreSQL):</strong> Hosts our
            edge redirect network, API routes, and encrypted relational database.
          </li>
          <li>
            <strong>Email delivery (SMTP / transactional mail):</strong> Delivers opt-in
            confirmations, broadcasts you initiate, and billing or lifecycle notifications.
          </li>
          <li>
            <strong>Legal compliance:</strong> We may disclose account records when required by a
            valid court order, subpoena, or to prevent imminent harm, fraud, or cyber abuse.
          </li>
        </ul>
        <p>
          Public pages you explicitly publish (such as a vCard, Business Profile, or directory
          listing you opt into) are visible to anyone with the URL.
        </p>
      </>
    ),
  },
  {
    id: 'diagnostics-masking',
    number: '06',
    title: 'Diagnostics & field masking',
    content: (
      <>
        <p>
          Inside the authenticated web application, anonymized interaction diagnostics (page
          navigation, clicks, viewport size, and latency) help us catch broken flows and verify
          usability across mobile and desktop devices.
        </p>
        <p>
          <strong>Strict masking:</strong> Password inputs, authentication tokens, API keys, webhook
          secrets, and Wi-Fi credentials are masked prior to capture and are never stored in session
          diagnostics.
        </p>
      </>
    ),
  },
  {
    id: 'data-retention',
    number: '07',
    title: 'Data retention & account deletion',
    content: (
      <>
        <p>
          We retain your account data while your account remains active so your printed QR codes
          continue to resolve seamlessly.
        </p>
        <ul>
          <li>
            <strong>Expired free gated pages:</strong> When a Free-tier Business Profile, vCard, or
            Landing Page reaches the end of its active window, public access pauses cleanly while
            your underlying draft and catalog data remain preserved in the database for approximately
            90 days before permanent takedown if unrenewed.
          </li>
          <li>
            <strong>Downgrades &amp; failed payments:</strong> Over-limit secondary resources (such
            as extra custom domains or workspace seats) are retained for 90 days after a grace window
            ends so upgrading restores them cleanly.
          </li>
          <li>
            <strong>Deleted accounts:</strong> You may request soft deactivation (preserving
            anonymous scan counts) or permanent deletion of your account and linked records at any
            time from Settings or by emailing us.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'your-rights',
    number: '08',
    title: 'Your rights & choices',
    content: (
      <>
        <p>
          Depending on your region (including the GDPR, UK GDPR, CCPA/CPRA, and Nigeria Data
          Protection Act), you have the right to:
        </p>
        <ul>
          <li>Access a copy of the personal data we hold about your account.</li>
          <li>Correct inaccurate profile, billing, or published page information.</li>
          <li>Export your links, analytics rollups, and subscriber records in CSV or JSON.</li>
          <li>Request permanent deletion of your account and personal records.</li>
          <li>Withdraw publicity or mailing-list consent at any time.</li>
        </ul>
        <p>
          To exercise any right, email{' '}
          <a href="mailto:oseghaleleonard39@gmail.com">oseghaleleonard39@gmail.com</a>. We respond
          within 30 days.
        </p>
      </>
    ),
  },
  {
    id: 'transfers-and-changes',
    number: '09',
    title: 'Security, transfers & policy updates',
    content: (
      <>
        <p>
          DynamicQR uses HTTPS/TLS in transit, hashed passwords, environment-isolated API keys, and
          signed webhooks (<code>DQR-Signature</code>). Read more on our{' '}
          <Link href="/security">Security &amp; SLA</Link> page. Because cloud infrastructure spans
          global edge regions, data may be processed outside your home country under standard
          contractual safeguards.
        </p>
        <p>
          This service is not directed at children under 13 (or 16 where required by local law). If
          we make material changes to this Privacy Policy, we will update the date above and notify
          active account holders by email or in-app banner.
        </p>
        <p>
          Review our <Link href="/cookies">Cookies &amp; Subprocessors</Link> notice for exact
          storage keys and infrastructure providers.
        </p>
      </>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPolicyLayout
      currentPath="/privacy"
      eyebrow="POLICIES"
      lastUpdated="24 December 2026"
      title="Privacy Policy"
      intro={
        <>
          <p>
            This Privacy Policy explains how DynamicQR (&ldquo;we&rdquo;, &ldquo;the Service&rdquo;)
            collects, uses, shares, and protects information when you create dynamic QR codes,
            publish Business Profiles or digital vCards, send mailing-list campaigns, or visit a
            short link.
          </p>
          <p>
            By using DynamicQR, you agree to the practices described below. We keep our redirects
            cookie-free and never sell your personal data.
          </p>
        </>
      }
      sections={sections}
    />
  );
}
