import Link from 'next/link';
import LegalPolicyLayout, { type LegalSection } from '@/components/LegalPolicyLayout';

export const metadata = {
  title: 'Security, Architecture & SLA — DynamicQR',
  description:
    'Overview of DynamicQR encryption, HMAC webhook signing, RBAC/ABAC controls, redirect availability, backups, and responsible disclosure.',
};

const sections: LegalSection[] = [
  {
    id: 'infrastructure',
    number: '01',
    title: 'Infrastructure & isolation',
    content: (
      <>
        <p>
          DynamicQR runs on serverless edge compute paired with managed PostgreSQL (Neon). Production
          and sandbox API keys (<code>dqr_live_</code> vs <code>dqr_test_</code>) are logically
          isolated so integration tests never contaminate live analytics or production links.
        </p>
      </>
    ),
  },
  {
    id: 'encryption-and-auth',
    number: '02',
    title: 'Encryption & authentication',
    content: (
      <>
        <ul>
          <li>All public and API traffic is encrypted in transit using HTTPS / TLS.</li>
          <li>User passwords are stored using salted cryptographic hashing — never plaintext.</li>
          <li>Session cookies are signed with HMAC, HTTP-only, and scoped against tampering.</li>
          <li>API keys and webhook signing secrets are hashed or masked after one-time display.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'webhooks-and-api',
    number: '03',
    title: 'Webhook signing & API safety',
    content: (
      <>
        <p>
          Every outgoing webhook delivery carries a <code>DQR-Signature</code> HMAC-SHA256 header
          with rotation overlap support so your servers can verify authenticity and prevent replay
          attacks. Write endpoints support <code>Idempotency-Key</code> headers and optimistic
          concurrency via bare integer <code>ETag</code> / <code>If-Match</code>.
        </p>
        <p>
          API error responses follow standard RFC 9457 (<code>application/problem+json</code>) with
          traceable <code>request_id</code> values and zero internal stack-trace leaks.
        </p>
      </>
    ),
  },
  {
    id: 'rbac-abac',
    number: '04',
    title: 'Workspace roles & access control',
    content: (
      <>
        <p>
          Team workspaces enforce role-based and attribute-based access control (RBAC/ABAC) across{' '}
          <code>viewer</code>, <code>editor</code>, <code>billing_admin</code>, <code>admin</code>,
          and <code>owner</code> roles. API and MCP tokens fail closed on unknown scopes, and
          administrative endpoints require strict platform-admin verification with audit logging.
        </p>
      </>
    ),
  },
  {
    id: 'reliability-sla',
    number: '05',
    title: 'Redirect reliability & SLA targets',
    content: (
      <>
        <p>
          DynamicQR prioritizes redirect path availability above all else:
        </p>
        <ul>
          <li>
            <strong>Redirect uptime goal:</strong> 99.9% monthly target (99.99% architectural goal
            for Ultra workspaces).
          </li>
          <li>
            <strong>Fast fallbacks:</strong> Conditional routing rules fall back cleanly to the
            primary destination URL if an optional condition cannot evaluate.
          </li>
          <li>
            <strong>Scheduled lifecycle jobs:</strong> Reminder emails, grace-window transitions,
            and webhook retries run asynchronously with idempotency locks so redirects stay fast.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'backups-and-retention',
    number: '06',
    title: 'Backups & recovery',
    content: (
      <>
        <p>
          PostgreSQL state benefits from automated snapshots and point-in-time recovery. Account
          deactivation decouples personal ownership safely while permanent wipe actions remove
          records irreversibly. Over-limit resources after a downgrade or unpaid renewal are kept
          safe for 90 days before cleanup.
        </p>
      </>
    ),
  },
  {
    id: 'ai-guardrails',
    number: '07',
    title: 'AI guardrails & secret scrubbing',
    content: (
      <>
        <p>
          Inputs passed to AI features and workspace agents run through PII/secret redaction filters
          and strict monthly budget caps per tier ($0.25 Free, $1.50 Pro, $4.50 Plus, $9.00
          Ultra). Write-capable agents produce explicit, reversible proposals requiring human
          confirmation.
        </p>
      </>
    ),
  },
  {
    id: 'disclosure',
    number: '08',
    title: 'Responsible disclosure',
    content: (
      <>
        <p>
          If you discover a security vulnerability in DynamicQR, please email{' '}
          <a href="mailto:oseghaleleonard39@gmail.com">oseghaleleonard39@gmail.com</a> before
          public disclosure. Include steps to reproduce and the affected route or header; we aim to
          acknowledge reports within 48 hours.
        </p>
        <p>
          Review our <Link href="/privacy">Privacy Policy</Link> and{' '}
          <Link href="/cookies">Cookies &amp; Subprocessors</Link> for data handling details.
        </p>
      </>
    ),
  },
];

export default function SecurityPage() {
  return (
    <LegalPolicyLayout
      currentPath="/security"
      eyebrow="TRUST & INFRASTRUCTURE"
      lastUpdated="24 December 2026"
      title="Security & SLA"
      intro={
        <>
          <p>
            DynamicQR is built so printed codes stay trustworthy, workspace permissions fail closed,
            and every webhook, API call, and AI action stays auditable.
          </p>
        </>
      }
      sections={sections}
    />
  );
}
