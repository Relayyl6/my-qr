import Link from 'next/link';
import LegalPolicyLayout, { type LegalSection } from '@/components/LegalPolicyLayout';

export const metadata = {
  title: 'Cookies, Local Storage & Subprocessors — DynamicQR',
  description:
    'Transparent list of essential cookies, browser storage keys, and cloud subprocessors powering DynamicQR.',
};

const sections: LegalSection[] = [
  {
    id: 'cookie-free-redirects',
    number: '01',
    title: 'Cookie-free QR redirects',
    content: (
      <>
        <p>
          When someone scans a DynamicQR code or visits a short link, we do{' '}
          <strong>not</strong> place advertising cookies, fingerprinting trackers, or third-party
          analytics scripts on their device before redirecting them to your destination URL.
        </p>
      </>
    ),
  },
  {
    id: 'essential-cookies',
    number: '02',
    title: 'Essential session & security cookies',
    content: (
      <>
        <p>
          On the DynamicQR web app itself, we set only essential HTTP-only cookies required for
          login sessions, CSRF protection, and secure checkout routing. Disabling these cookies
          prevents signing in or saving workspace changes.
        </p>
      </>
    ),
  },
  {
    id: 'anonymous-persistence',
    number: '03',
    title: 'Anonymous link persistence',
    content: (
      <>
        <p>
          If you create a quick link before signing up, we store a signed device token in a cookie
          and <code>localStorage</code> so your links remain accessible on that device and can be
          claimed cleanly once you log in or register. Once claimed or discarded, the token is
          cleared.
        </p>
      </>
    ),
  },
  {
    id: 'preferences',
    number: '04',
    title: 'UI preferences & local state',
    content: (
      <>
        <p>
          We use lightweight browser storage solely to improve usability — never to track you across
          other websites:
        </p>
        <ul>
          <li>Theme mode (light, dark, or system) and optional click-sound preference.</li>
          <li>Active workspace section, sidebar scroll position, and table density.</li>
          <li>Daily dismissal flags for promotional or payment-reminder modals (<code>sessionStorage</code>).</li>
          <li>Completed walkthrough/tutorial flags so tips stay out of your way.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'analytics-telemetry',
    number: '05',
    title: 'Privacy-preserving diagnostics',
    content: (
      <>
        <p>
          We do not run third-party ad pixels inside your workspace dashboard. Internal telemetry
          captures anonymized page timings and route health so we can fix slow screens and broken
          requests without sharing data with ad networks.
        </p>
      </>
    ),
  },
  {
    id: 'subprocessors',
    number: '06',
    title: 'Subprocessors directory',
    content: (
      <>
        <p>The following infrastructure providers help deliver DynamicQR:</p>
        <ul>
          <li>
            <strong>Vercel:</strong> Web hosting, edge routing, and scheduled lifecycle crons.
          </li>
          <li>
            <strong>Neon PostgreSQL:</strong> Managed relational database for accounts, links,
            storefronts, pages, and analytics rollups.
          </li>
          <li>
            <strong>Stripe:</strong> USD subscription checkout, invoicing, and webhook events.
          </li>
          <li>
            <strong>Paystack:</strong> NGN subscription checkout, recurring authorizations, and
            domain payments.
          </li>
          <li>
            <strong>Transactional SMTP / Gmail:</strong> Verification, opt-in mailing-list
            broadcasts, trial reminders, and payment dunning emails.
          </li>
          <li>
            <strong>AI Gateway Providers:</strong> Isolated LLM inference for optional AI tools
            (never permitted to train on your private workspace data).
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'managing-storage',
    number: '07',
    title: 'Managing storage & contact',
    content: (
      <>
        <p>
          You can clear cookies and browser storage anytime in your browser settings. Note that
          clearing local storage will reset your theme preference and unlink unclaimed anonymous
          quick links on that browser.
        </p>
        <p>
          Questions? Email{' '}
          <a href="mailto:oseghaleleonard39@gmail.com">oseghaleleonard39@gmail.com</a> or return to
          our <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </>
    ),
  },
];

export default function CookiesPage() {
  return (
    <LegalPolicyLayout
      currentPath="/cookies"
      eyebrow="TRANSPARENCY"
      lastUpdated="24 December 2026"
      title="Cookies & Subprocessors"
      intro={
        <>
          <p>
            A plain-language breakdown of every cookie, local-storage preference, and third-party
            cloud provider that powers DynamicQR — zero ad-broker cookies involved.
          </p>
        </>
      }
      sections={sections}
    />
  );
}
