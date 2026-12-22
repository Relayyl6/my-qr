'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Copy,
  Check,
  ExternalLink,
  Terminal,
  BookOpen,
  Play,
  X,
  Menu,
  Sparkles,
  ShieldCheck,
  Info,
  ThumbsUp,
  ThumbsDown,
} from 'lucide-react';

type LangTab = 'curl' | 'typescript' | 'python';
type DocSection =
  | 'introduction'
  | 'authentication'
  | 'quickstart'
  | 'api-reference'
  | 'webhooks'
  | 'mcp'
  | 'errors'
  | 'changelog';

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

const WEBHOOK_SNIPPET = `import { DynamicQR } from '@dynamicqr/sdk';

const event = DynamicQR.webhooks.verifyAndParse(
  rawBody,
  request.headers['dqr-signature'],
  [process.env.DQR_WEBHOOK_SECRET!],
  { toleranceSec: 300 },
);
if (event.type === 'lead.created') {
  console.log('New lead received:', event.data);
}`;

const ERROR_CODES = [
  ['400', 'invalid_request', 'Request body failed schema validation'],
  ['401', 'unauthenticated', 'Missing, expired, or revoked API key or OAuth token'],
  ['402', 'limit_reached', 'Plan limit reached (returns resource, used, limit)'],
  ['403', 'entitlement_required', 'Feature requires a higher plan tier'],
  ['403', 'forbidden', 'Workspace role or OAuth scope does not allow action'],
  ['404', 'not_found', 'Resource not found in this workspace'],
  ['409', 'slug_unavailable', 'Back-half is reserved or conflicts case-insensitively'],
  ['412', 'stale_version', 'If-Match version does not match current record'],
  ['422', 'qr_not_scannable', 'QR style failed contrast, quiet-zone, or logo coverage check'],
  ['422', 'reputation_blocked', 'Destination failed URL safety validation'],
  ['429', 'rate_limited', 'Rate limit exceeded (includes Retry-After header)'],
];

const NAV_GROUPS: Array<{ title: string; items: Array<{ id: DocSection; label: string }> }> = [
  {
    title: 'Getting Started',
    items: [
      { id: 'introduction', label: 'Introduction' },
      { id: 'authentication', label: 'Authentication & Sandbox' },
      { id: 'quickstart', label: 'Quickstart & SDK' },
    ],
  },
  {
    title: 'Reference & Guides',
    items: [
      { id: 'api-reference', label: 'API Reference (Live OpenAPI)' },
      { id: 'webhooks', label: 'Signed Webhooks' },
      { id: 'mcp', label: 'Remote MCP Server' },
      { id: 'errors', label: 'Errors & Rate Limits' },
      { id: 'changelog', label: 'Changelog' },
    ],
  },
];

interface OpenApiPathItem {
  path: string;
  methods: Array<{ method: string; summary: string }>;
}

export default function DeveloperDocsPage() {
  const [section, setSection] = useState<DocSection>('introduction');
  const [lang, setLang] = useState<LangTab>('curl');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [helpfulVote, setHelpfulVote] = useState<'yes' | 'no' | null>(null);

  // Live OpenAPI paths + Sandbox Try-It Console (sandbox keys in memory only)
  const [apiPaths, setApiPaths] = useState<OpenApiPathItem[]>([]);
  const [sandboxKey, setSandboxKey] = useState('');
  const [tryEndpoint, setTryEndpoint] = useState('/api/v1/me');
  const [tryLoading, setTryLoading] = useState(false);
  const [tryOutput, setTryOutput] = useState<{ status: number; body: string } | null>(null);
  const [tryError, setTryError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('dqr_docs_lang') as LangTab | null;
      if (saved && ['curl', 'typescript', 'python'].includes(saved)) setLang(saved);
    } catch {}

    fetch('/api/v1/openapi.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((spec) => {
        if (!spec?.paths) return;
        const rows: OpenApiPathItem[] = Object.entries(spec.paths).map(([path, ops]: [string, any]) => ({
          path,
          methods: Object.entries(ops).map(([m, meta]: [string, any]) => ({
            method: m.toUpperCase(),
            summary: String(meta?.summary || ''),
          })),
        }));
        setApiPaths(rows);
      })
      .catch(() => {});
  }, []);

  const selectLang = (next: LangTab) => {
    setLang(next);
    try {
      localStorage.setItem('dqr_docs_lang', next);
    } catch {}
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const handleRunSandbox = async (e: React.FormEvent) => {
    e.preventDefault();
    setTryError(null);
    setTryOutput(null);
    const trimmed = sandboxKey.trim();
    if (!trimmed.startsWith('dqr_test_')) {
      setTryError('For safety, the in-browser console accepts sandbox keys only (dqr_test_…). Live keys are never run here.');
      return;
    }
    setTryLoading(true);
    try {
      const res = await fetch(tryEndpoint, {
        headers: { Authorization: `Bearer ${trimmed}` },
      });
      const text = await res.text();
      let pretty = text;
      try {
        pretty = JSON.stringify(JSON.parse(text), null, 2);
      } catch {}
      setTryOutput({ status: res.status, body: pretty });
    } catch {
      setTryError('Network error reaching the sandbox endpoint.');
    } finally {
      setTryLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Dismissible MCP Announcement Banner */}
      {!bannerDismissed && (
        <div className="bg-brand/15 border-b border-brand/25 px-4 py-2.5 text-xs flex flex-wrap items-center justify-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
            <Sparkles className="w-3.5 h-3.5 text-brand" />
            Introducing the DynamicQR Remote MCP Server for Claude, ChatGPT, and Cursor.
          </span>
          <button
            type="button"
            onClick={() => setSection('mcp')}
            className="font-semibold text-brand underline cursor-pointer"
          >
            Take me there
          </button>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="p-1 rounded hover:bg-surface-2 text-muted-foreground cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Sticky Docs Header */}
      <header className="sticky top-0 z-30 bg-background/95 backdrop-blur-md border-b border-border px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="Toggle docs navigation"
              className="lg:hidden min-w-[44px] min-h-[44px] rounded-xl bg-surface-2 border border-border inline-flex items-center justify-center cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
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
              <h1 className="text-base sm:text-lg font-bold tracking-tight">
                Documentation &amp; API Reference
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/api/v1/openapi.json"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium inline-flex items-center gap-1.5"
            >
              <BookOpen className="w-3.5 h-3.5 text-brand" />
              <span>OpenAPI 3.1</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href="/docs/llms.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium inline-flex items-center gap-1.5"
            >
              <span>llms.txt</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <Link
              href="/settings"
              className="min-h-[40px] px-4 rounded-xl bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center"
            >
              Get API key
            </Link>
          </div>
        </div>
      </header>

      {/* 3-Column Docs Body */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Navigation Tree */}
        <aside className={`${mobileNavOpen ? 'block' : 'hidden'} lg:block lg:col-span-3 space-y-5`}>
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1.5">
              <p className="px-3 text-[11px] font-mono uppercase tracking-wider font-bold text-muted-foreground">
                {group.title}
              </p>
              {group.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full min-h-[40px] px-3 rounded-xl text-left text-sm font-medium transition-colors cursor-pointer ${
                    section === item.id
                      ? 'bg-brand/15 text-brand font-semibold'
                      : 'text-muted-foreground hover:text-foreground hover:bg-surface-2'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          ))}
        </aside>

        {/* Main Content Column */}
        <main className="lg:col-span-9 space-y-8 min-w-0">
          {section === 'introduction' && (
            <section className="space-y-5">
              <div className="space-y-2">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">The DynamicQR API</h2>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                  Create permanent root-level short links and print-safe QR codes, change destinations anytime without reprinting, manage conditional routing rules, publish mobile storefronts and vCards, and inspect scan rollups from code.
                </p>
              </div>
              <div className="rounded-2xl border-l-4 border-brand bg-surface-1 border-y border-r border-border p-4 flex items-start gap-3">
                <Info className="w-4 h-4 text-brand shrink-0 mt-0.5" />
                <p className="text-sm text-muted-foreground">
                  Ready to explore every endpoint? Jump to the{' '}
                  <button type="button" onClick={() => setSection('api-reference')} className="text-brand font-semibold underline cursor-pointer">
                    Live API Reference
                  </button>{' '}
                  or test calls directly in the Sandbox Console.
                </p>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-surface-1 border border-border p-4 space-y-1">
                  <p className="text-xs font-mono uppercase text-brand font-bold">Base URL</p>
                  <code className="text-xs font-mono break-all">https://my-qr-sandy.vercel.app/api/v1</code>
                </div>
                <div className="rounded-2xl bg-surface-1 border border-border p-4 space-y-1">
                  <p className="text-xs font-mono uppercase text-brand font-bold">Concurrency</p>
                  <p className="text-xs text-muted-foreground">Bare integer <code className="font-mono">ETag: &quot;1&quot;</code> &amp; <code className="font-mono">If-Match</code></p>
                </div>
                <div className="rounded-2xl bg-surface-1 border border-border p-4 space-y-1">
                  <p className="text-xs font-mono uppercase text-brand font-bold">Error Format</p>
                  <p className="text-xs text-muted-foreground">RFC 9457 <code className="font-mono">application/problem+json</code></p>
                </div>
              </div>
            </section>
          )}

          {section === 'authentication' && (
            <section className="space-y-4">
              <h2 className="text-2xl font-bold tracking-tight">Authentication &amp; Sandbox Isolation</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Authenticate requests using a workspace API key (<code className="font-mono text-foreground">dqr_live_…</code> for production or <code className="font-mono text-foreground">dqr_test_…</code> for isolated sandbox data) or an OAuth 2.0 + PKCE bearer token (<code className="font-mono text-foreground">dqr_oat_…</code>).
              </p>
              <div className="rounded-2xl bg-surface-1 border border-border p-5 space-y-2 text-sm">
                <p className="font-semibold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-brand" />
                  <span>Sandbox guarantees</span>
                </p>
                <ul className="list-disc pl-5 text-xs text-muted-foreground space-y-1">
                  <li>Sandbox keys operate in an isolated environment and never read or mutate live links.</li>
                  <li>Webhook test pings in sandbox mode are simulated without hitting external hosts.</li>
                  <li>Every key inherits its creator&apos;s workspace RBAC role ceiling and plan entitlements.</li>
                </ul>
              </div>
            </section>
          )}

          {section === 'quickstart' && (
            <section className="rounded-2xl bg-surface-1 border border-border p-5 sm:p-6 space-y-4">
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
                        onClick={() => selectLang(tab)}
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
                    onClick={() => handleCopy('qs', SNIPPETS[lang])}
                    aria-label="Copy code snippet"
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3 cursor-pointer"
                  >
                    {copiedId === 'qs' ? <Check className="w-4 h-4 text-brand" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="rounded-xl bg-surface-2 border border-border p-4 overflow-x-auto">
                <pre className="text-[13px] font-mono leading-relaxed">{SNIPPETS[lang]}</pre>
              </div>
            </section>
          )}

          {section === 'api-reference' && (
            <section className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold tracking-tight">Live API Reference ({apiPaths.length} endpoints)</h2>
                <p className="text-sm text-muted-foreground">Generated directly from <code className="font-mono">/api/v1/openapi.json</code>.</p>
              </div>

              {/* Sandbox Try-It Console */}
              <form onSubmit={handleRunSandbox} className="rounded-2xl bg-surface-1 border border-brand/30 p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <Play className="w-4 h-4 text-brand" />
                    <span>Sandbox Console (in-memory only)</span>
                  </h3>
                  <span className="text-[11px] font-mono text-muted-foreground">Accepts dqr_test_ keys only</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={tryEndpoint}
                    onChange={(e) => setTryEndpoint(e.target.value)}
                    className="min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-xs font-mono"
                  >
                    <option value="/api/v1/me">GET /api/v1/me</option>
                    <option value="/api/v1/links">GET /api/v1/links</option>
                    <option value="/api/v1/templates">GET /api/v1/templates</option>
                    <option value="/api/v1/looks">GET /api/v1/looks</option>
                    <option value="/api/v1/usage">GET /api/v1/usage</option>
                    <option value="/api/v1/domains">GET /api/v1/domains</option>
                  </select>
                  <input
                    type="password"
                    value={sandboxKey}
                    onChange={(e) => setSandboxKey(e.target.value)}
                    placeholder="dqr_test_..."
                    className="min-h-[44px] rounded-xl bg-surface-2 border border-border px-3 text-xs font-mono"
                  />
                  <button
                    type="submit"
                    disabled={tryLoading}
                    className="min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {tryLoading ? 'Running…' : 'Run in Sandbox'}
                  </button>
                </div>
                {tryError && <p className="text-xs text-destructive font-medium">{tryError}</p>}
                {tryOutput && (
                  <div className="rounded-xl bg-surface-2 border border-border p-3 space-y-1.5">
                    <span className="text-[11px] font-mono font-bold text-brand">HTTP {tryOutput.status}</span>
                    <pre className="text-xs font-mono overflow-x-auto max-h-64">{tryOutput.body}</pre>
                  </div>
                )}
              </form>

              <div className="rounded-2xl bg-surface-1 border border-border divide-y divide-border">
                {apiPaths.map((row) => (
                  <div key={row.path} className="p-4 space-y-2">
                    <code className="text-sm font-mono font-bold text-foreground">/api/v1{row.path}</code>
                    <div className="space-y-1">
                      {row.methods.map((m) => (
                        <div key={`${row.path}-${m.method}`} className="flex items-center gap-2.5 text-xs">
                          <span className="px-2 py-0.5 rounded bg-brand/15 text-brand font-mono font-bold w-16 text-center shrink-0">
                            {m.method}
                          </span>
                          <span className="text-muted-foreground">{m.summary}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {section === 'webhooks' && (
            <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-bold">Signed Webhooks (DQR-Signature)</h2>
                <button
                  type="button"
                  onClick={() => handleCopy('wh', WEBHOOK_SNIPPET)}
                  className="min-h-[40px] px-3 rounded-xl bg-surface-2 border border-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedId === 'wh' ? <Check className="w-3.5 h-3.5 text-brand" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedId === 'wh' ? 'Copied' : 'Copy verify helper'}</span>
                </button>
              </div>
              <p className="text-sm text-muted-foreground">
                Every webhook delivery includes <code className="font-mono text-foreground">DQR-Signature: t=&lt;unix&gt;,v1=&lt;hmac_sha256&gt;</code> computed over <code className="font-mono">{'${timestamp}.${rawBody}'}</code> with 24-hour key-rotation overlap support.
              </p>
              <pre className="rounded-xl bg-surface-2 border border-border p-4 text-xs font-mono overflow-x-auto">
                {WEBHOOK_SNIPPET}
              </pre>
            </section>
          )}

          {section === 'mcp' && (
            <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-4">
              <h2 className="text-xl font-bold">Remote MCP Server (POST /api/mcp)</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Connect Claude Desktop, Cursor, ChatGPT, or custom agents over JSON-RPC 2.0 (<code className="font-mono">initialize</code>, <code className="font-mono">tools/list</code>, <code className="font-mono">tools/call</code>). Daily write quotas follow your plan tier (Free 20, Pro 100, Plus 500, Ultra 2,000 writes/day).
              </p>
              <Link
                href="/integrations"
                className="min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <span>Open Guided MCP Connect Sheet</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </section>
          )}

          {section === 'errors' && (
            <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-4">
              <h2 className="text-xl font-bold">RFC 9457 Error Codes (application/problem+json)</h2>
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
          )}

          {section === 'changelog' && (
            <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-3">
              <h2 className="text-xl font-bold">API Changelog</h2>
              <div className="space-y-2 text-sm">
                <p className="font-mono text-xs text-brand font-bold">2026-12-22 · v1.2.0</p>
                <p className="text-muted-foreground">
                  Added QR style updates with scannability checks, page publication &amp; trial extensions, write-only Wi-Fi QR creation, bulk import dry-run/apply/undo, signed webhook test pings &amp; delivery logs, and 8-tool remote MCP support.
                </p>
              </div>
            </section>
          )}

          {/* Feedback footer */}
          <footer className="pt-6 border-t border-border flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
            <span>Was this page helpful?</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setHelpfulVote('yes')}
                className={`min-h-[38px] px-3 rounded-xl border inline-flex items-center gap-1.5 cursor-pointer ${
                  helpfulVote === 'yes' ? 'bg-brand/15 border-brand text-brand font-semibold' : 'bg-surface-1 border-border'
                }`}
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                <span>Yes</span>
              </button>
              <button
                type="button"
                onClick={() => setHelpfulVote('no')}
                className={`min-h-[38px] px-3 rounded-xl border inline-flex items-center gap-1.5 cursor-pointer ${
                  helpfulVote === 'no' ? 'bg-destructive/15 border-destructive text-destructive font-semibold' : 'bg-surface-1 border-border'
                }`}
              >
                <ThumbsDown className="w-3.5 h-3.5" />
                <span>No</span>
              </button>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
