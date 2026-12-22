'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Copy, Check, ExternalLink, Terminal, BookOpen } from 'lucide-react';

type LangTab = 'curl' | 'typescript' | 'python';

const SNIPPETS: Record<LangTab, string> = {
  curl: `curl -X POST https://my-qr-sandy.vercel.app/api/v1/links \\
  -H "Authorization: Bearer $DQR_API_KEY" \\
  -H "Idempotency-Key: 6f1c2b7e-0a54-4d57-9c1e-2f3a8b1d9a10" \\
  -H "Content-Type: application/json" \\
  -d '{
    "destination": "https://example.com/menu",
    "title": "Table tent menu",
    "back_half": "menu-ikoyi"
  }'`,
  typescript: `import { DynamicQR } from '@dynamicqr/sdk';

const dqr = new DynamicQR({ apiKey: process.env.DQR_API_KEY! });

const link = await dqr.links.create({
  destination: 'https://example.com/menu',
  title: 'Table tent menu',
  backHalf: 'menu-ikoyi',
});`,
  python: `import os, requests

res = requests.post(
    "https://my-qr-sandy.vercel.app/api/v1/links",
    headers={"Authorization": f"Bearer {os.environ['DQR_API_KEY']}"},
    json={"destination": "https://example.com/menu", "title": "Table tent menu"},
)
print(res.json())`,
};

const ERROR_CODES = [
  ['400', 'invalid_request', 'Request body failed schema validation'],
  ['401', 'unauthenticated', 'Missing, expired, or revoked API key / session'],
  ['402', 'limit_reached', 'Plan limit reached (returns resource, used, limit)'],
  ['403', 'entitlement_required', 'Feature requires a higher plan tier'],
  ['403', 'forbidden', 'Workspace role or OAuth scope does not allow action'],
  ['404', 'not_found', 'Resource not found in this workspace'],
  ['409', 'slug_unavailable', 'Back-half is reserved or conflicts case-insensitively'],
  ['412', 'stale_version', 'If-Match version does not match current record'],
  ['422', 'qr_not_scannable', 'QR style failed contrast, quiet-zone, or logo check'],
  ['429', 'rate_limited', 'Rate limit exceeded (includes Retry-After header)'],
];

export default function DeveloperDocsPage() {
  const [lang, setLang] = useState<LangTab>('curl');
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(SNIPPETS[lang]);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-6 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <Link
              href="/#workspace"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3"
              aria-label="Back to app"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-brand">
                DynamicQR Developers
              </p>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                API Reference &amp; MCP Server
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/api/v1/openapi.json"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-sm font-medium inline-flex items-center gap-1.5"
            >
              <BookOpen className="w-4 h-4 text-brand" />
              <span>OpenAPI 3.1</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href="/docs/llms.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-sm font-medium inline-flex items-center gap-1.5"
            >
              <span>llms.txt</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <Link
              href="/settings"
              className="min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-1.5"
            >
              <span>Get API key</span>
            </Link>
          </div>
        </header>

        {/* Quickstart with synchronized CodeTabs */}
        <section className="rounded-2xl bg-surface-1 border border-border p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Terminal className="w-4 h-4 text-brand" />
              <span>Quickstart — POST /api/v1/links</span>
            </h2>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 bg-surface-2 p-1 rounded-xl border border-border">
                {(['curl', 'typescript', 'python'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setLang(tab)}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                      lang === tab ? 'bg-brand text-brand-foreground' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy code snippet"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3 cursor-pointer shrink-0"
              >
                {copied ? <Check className="w-4 h-4 text-brand" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-surface-2 border border-border p-4 overflow-x-auto">
            <pre className="text-[13px] font-mono leading-relaxed">{SNIPPETS[lang]}</pre>
          </div>
        </section>

        {/* MCP Server */}
        <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-3">
          <h2 className="text-lg font-bold">Remote MCP Server (POST /api/mcp)</h2>
          <p className="text-sm text-muted-foreground">
            Connect AI assistants using JSON-RPC 2.0 (<code className="font-mono">initialize</code>,{' '}
            <code className="font-mono">tools/list</code>,{' '}
            <code className="font-mono">tools/call</code>). Tools validate destinations, evaluate QR
            scannability, and list publish-time Looks through the same service layer as the web app.
          </p>
        </section>

        {/* RFC 9457 Error Table */}
        <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-4">
          <h2 className="text-lg font-bold">RFC 9457 Error Codes (application/problem+json)</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-xs font-mono uppercase text-muted-foreground">
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Code</th>
                  <th className="py-2">Meaning</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {ERROR_CODES.map(([status, code, meaning]) => (
                  <tr key={`${status}-${code}`}>
                    <td className="py-2 pr-4 font-mono font-semibold">{status}</td>
                    <td className="py-2 pr-4 font-mono text-brand">{code}</td>
                    <td className="py-2 text-muted-foreground">{meaning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
