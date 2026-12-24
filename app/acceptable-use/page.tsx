import Link from 'next/link';
import LegalPolicyLayout, { type LegalSection } from '@/components/LegalPolicyLayout';

export const metadata = {
  title: 'Acceptable Use Policy — DynamicQR',
  description:
    'Rules protecting DynamicQR scan visitors, mailing-list recipients, and platform reliability against phishing, malware, spam, and abuse.',
};

const sections: LegalSection[] = [
  {
    id: 'core-standard',
    number: '01',
    title: 'Core standard',
    content: (
      <>
        <p>
          Physical QR codes rely on trust — when someone points their phone camera at a code, they
          deserve to land somewhere safe and expected. This policy applies to every short link, QR
          destination, Business Profile, vCard, custom domain, landing page, API call, and mailing
          list hosted on DynamicQR.
        </p>
      </>
    ),
  },
  {
    id: 'prohibited-content',
    number: '02',
    title: 'Prohibited destinations & content',
    content: (
      <>
        <p>You may not use DynamicQR to link to, host, or distribute:</p>
        <ul>
          <li>Phishing pages, credential harvesters, spoofed bank or login portals, or fake promos.</li>
          <li>Malware, spyware, ransomware, deceptive downloads, or exploit kits.</li>
          <li>
            Fraudulent investments, illegal gambling, counterfeit goods, or content that violates
            applicable law.
          </li>
          <li>
            Bait-and-switch redirect cloaking that shows reviewers one safe page while sending
            visitors elsewhere.
          </li>
          <li>Harassment, hate speech, non-consensual intimate imagery, or child exploitation material.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'mailing-lists',
    number: '03',
    title: 'Mailing lists & anti-spam rules',
    content: (
      <>
        <p>
          DynamicQR&apos;s customer mailing lists require verifiable permission from recipients.
          You may not upload purchased, scraped, or rented email lists, remove unsubscribe links, or
          mislead subscribers about who is sending a broadcast.
        </p>
        <p>
          High bounce rates, spam complaints, or deceptive subject lines may result in immediate
          pause of broadcast privileges while we review the list.
        </p>
      </>
    ),
  },
  {
    id: 'api-and-abuse',
    number: '04',
    title: 'API, MCP & rate-limit etiquette',
    content: (
      <>
        <p>
          Automated integrations must respect documented rate limits, use sandbox tokens (
          <code>dqr_test_</code>) for testing, and verify webhook signatures instead of polling
          endpoints aggressively. Do not attempt to bypass free-tier caps, promo redemption limits,
          or daily MCP write quotas using multiple throwaway accounts.
        </p>
      </>
    ),
  },
  {
    id: 'domains-and-impersonation',
    number: '05',
    title: 'Domains & brand impersonation',
    content: (
      <>
        <p>
          Custom domains and back-half slugs may not impersonate another company, public figure,
          government agency, or DynamicQR itself. We reserve the right to reclaim reserved system
          paths and suspend deceptive slugs.
        </p>
      </>
    ),
  },
  {
    id: 'reporting-and-enforcement',
    number: '06',
    title: 'Abuse reporting & enforcement',
    content: (
      <>
        <p>
          Every public DynamicQR footer includes a <strong>Report</strong> button for instant abuse
          flagging. Our moderation queue reviews reported destinations and may:
        </p>
        <ul>
          <li>Place a warning interstitial or pause an offending link immediately.</li>
          <li>Freeze broadcast or API access pending investigation.</li>
          <li>Suspend or permanently terminate repeat or severe offenders without refund.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'appeals',
    number: '07',
    title: 'Appeals & contact',
    content: (
      <>
        <p>
          If you believe a link or account was flagged in error, email{' '}
          <a href="mailto:oseghaleleonard39@gmail.com">oseghaleleonard39@gmail.com</a> with the
          affected URL or short code and context. See also our{' '}
          <Link href="/terms">Terms of Service</Link> and <Link href="/security">Security &amp; SLA</Link>.
        </p>
      </>
    ),
  },
];

export default function AcceptableUsePage() {
  return (
    <LegalPolicyLayout
      currentPath="/acceptable-use"
      eyebrow="SAFETY"
      lastUpdated="24 December 2026"
      title="Acceptable Use Policy"
      intro={
        <>
          <p>
            Every scan represents real-world trust. These rules protect people scanning QR codes,
            receiving customer emails, and integrating with our APIs from phishing, malware, and
            platform abuse.
          </p>
        </>
      }
      sections={sections}
    />
  );
}
