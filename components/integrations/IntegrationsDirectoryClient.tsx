'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Key,
  Bot,
  ExternalLink,
  Search,
  Copy,
  Check,
  Sparkles,
  Code2,
  CheckCircle2,
  Loader2,
  Plug,
} from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';

type IntegrationCategory =
  | 'ai'
  | 'automation'
  | 'analytics'
  | 'messaging'
  | 'developer'
  | 'crm'
  | 'storage'
  | 'creative';

interface IntegrationDefinition {
  id: string;
  name: string;
  category: IntegrationCategory;
  summary: string;
  minTier: 'free' | 'pro' | 'plus' | 'ultra';
  auth: 'oauth' | 'api_key' | 'webhook' | 'mcp' | 'none';
  status: 'available' | 'coming_soon';
  recommended?: boolean;
  href?: string;
}

const INTEGRATIONS: IntegrationDefinition[] = [
  {
    id: 'mcp-assistants',
    name: 'AI Assistants (MCP)',
    category: 'ai',
    summary: 'Create short links, validate QR scannability, list Looks, and check workspace usage from Claude, ChatGPT, Cursor, or Copilot.',
    minTier: 'free',
    auth: 'mcp',
    status: 'available',
    recommended: true,
  },
  {
    id: 'rest-api-sdk',
    name: 'REST API & TypeScript SDK',
    category: 'developer',
    summary: 'Manage links, styles, routing rules, pages, and rollups programmatically with @dynamicqr/sdk.',
    minTier: 'plus',
    auth: 'api_key',
    status: 'available',
    recommended: true,
    href: '/docs',
  },
  {
    id: 'webhooks',
    name: 'Signed Webhooks',
    category: 'automation',
    summary: 'Push real-time HMAC-SHA256 signed events (DQR-Signature) for scans, leads, and page updates.',
    minTier: 'plus',
    auth: 'webhook',
    status: 'available',
    recommended: true,
    href: '/settings?tab=webhooks',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp Checkout & Handoff',
    category: 'messaging',
    summary: 'Built-in order bag handoff and click-to-chat inquiry links on storefronts, menus, and vCards.',
    minTier: 'free',
    auth: 'none',
    status: 'available',
    recommended: true,
    href: '/#workspace?section=menu',
  },
  {
    id: 'ga4',
    name: 'Google Analytics 4 & UTM',
    category: 'analytics',
    summary: 'Structured UTM campaign tagging and redirect attribution across every short link and QR code.',
    minTier: 'free',
    auth: 'none',
    status: 'available',
    href: '/#workspace?section=shortener',
  },
  {
    id: 'slack',
    name: 'Slack Alerts',
    category: 'messaging',
    summary: 'Route lead captures and milestone notifications to your team channel via signed webhooks.',
    minTier: 'plus',
    auth: 'webhook',
    status: 'available',
    href: '/settings?tab=webhooks',
  },
  // Bounded Coming Soon row (max 6)
  {
    id: 'zapier',
    name: 'Zapier',
    category: 'automation',
    summary: 'Automate thousands of workflows on new leads, scan milestones, and link creation.',
    minTier: 'plus',
    auth: 'oauth',
    status: 'coming_soon',
  },
  {
    id: 'make',
    name: 'Make',
    category: 'automation',
    summary: 'Visual scenario triggers and actions over DynamicQR OAuth 2.0 + PKCE.',
    minTier: 'plus',
    auth: 'oauth',
    status: 'coming_soon',
  },
  {
    id: 'google-sheets',
    name: 'Google Sheets',
    category: 'storage',
    summary: 'Scheduled export of leads and scan rollups plus direct bulk link import from sheets.',
    minTier: 'pro',
    auth: 'oauth',
    status: 'coming_soon',
  },
  {
    id: 'hubspot',
    name: 'HubSpot CRM',
    category: 'crm',
    summary: 'Sync captured digital business card leads and form inquiries directly into CRM contacts.',
    minTier: 'plus',
    auth: 'oauth',
    status: 'coming_soon',
  },
  {
    id: 'meta-pixel',
    name: 'Meta & TikTok Pixels',
    category: 'analytics',
    summary: 'Build retargeting audiences from physical print scans with consent-aware event tracking.',
    minTier: 'plus',
    auth: 'none',
    status: 'coming_soon',
  },
  {
    id: 'canva',
    name: 'Canva',
    category: 'creative',
    summary: 'Drop editable dynamic QR codes directly into flyers, menus, and packaging layouts.',
    minTier: 'pro',
    auth: 'oauth',
    status: 'coming_soon',
  },
];

const ASSISTANTS = ['Claude', 'ChatGPT', 'Cursor', 'Copilot', 'Perplexity'] as const;

const REAL_MCP_TOOLS = [
  'validate_url',
  'evaluate_qr_scannability',
  'list_looks',
  'list_links',
  'get_link',
  'create_link',
  'update_link',
  'get_usage',
] as const;

export function IntegrationsDirectoryClient({
  mcpUrl,
  ownerTier = 'free',
}: {
  mcpUrl: string;
  ownerTier?: string;
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | 'recommended' | IntegrationCategory>('all');
  const [sortBy, setSortBy] = useState<'recommended' | 'az'>('recommended');
  const [connectAssistant, setConnectAssistant] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [testingMcp, setTestingMcp] = useState(false);
  const [mcpTestResult, setMcpTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const apiKeysUnlocked = ownerTier === 'plus' || ownerTier === 'ultra';
  const recommendedKeyPrefix = ownerTier === 'ultra' ? 'dqr_live_' : 'dqr_test_';

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const connect = new URLSearchParams(window.location.search).get('connect');
    if (connect === 'mcp') {
      setMcpTestResult(null);
      setConnectAssistant('Claude');
    }
  }, []);

  const claudeSnippet = JSON.stringify(
    {
      mcpServers: {
        dynamicqr: {
          url: mcpUrl,
          headers: {
            Authorization: `Bearer ${recommendedKeyPrefix}YOUR_API_KEY`,
          },
        },
      },
    },
    null,
    2
  );
  const samplePrompt = 'Create a dynamic short link for https://example.com/spring-menu titled Spring Menu';

  const openConnectSheet = (assistantName: string) => {
    setMcpTestResult(null);
    setConnectAssistant(assistantName);
  };

  const handleCopy = async (key: string, value: string) => {
    setCopyError(null);
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      setCopyError('Could not copy automatically. Please select and copy the text manually.');
      setTimeout(() => setCopyError(null), 3500);
    }
  };

  const handleTestMcp = async () => {
    setTestingMcp(true);
    setMcpTestResult(null);
    try {
      const initRes = await fetch('/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
      });
      const initData = await initRes.json().catch(() => ({}));
      if (!initRes.ok || !initData?.result?.serverInfo?.name) {
        setMcpTestResult({
          ok: false,
          message:
            initData?.detail ||
            initData?.error?.message ||
            (typeof initData?.error === 'string' ? initData.error : null) ||
            'MCP endpoint did not respond to initialize.',
        });
        return;
      }

      // Verify authenticated workspace tool execution as well
      const usageRes = await fetch('/api/mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/call',
          params: { name: 'get_usage', arguments: {} },
        }),
      });
      const usageData = await usageRes.json().catch(() => ({}));
      const serverLabel = `${initData.result.serverInfo.name} v${initData.result.serverInfo.version || '1.1.0'}`;

      if (usageRes.ok && usageData?.result?.content?.[0]?.text) {
        let extra = '';
        try {
          const parsed = JSON.parse(usageData.result.content[0].text);
          if (parsed?.tier) {
            extra = ` · Authenticated (${String(parsed.tier).toUpperCase()} plan, ${parsed.links_used ?? 0} links).`;
          }
        } catch {}
        setMcpTestResult({
          ok: true,
          message: `Connected to ${serverLabel}${extra || ' · Workspace authenticated.'}`,
        });
      } else {
        setMcpTestResult({
          ok: false,
          message: `${serverLabel} is online, but authenticated tools require a signed-in session or Bearer API key (${
            usageData?.detail ||
            usageData?.error?.message ||
            (typeof usageData?.error === 'string' ? usageData.error : null) ||
            'Unauthorized'
          }).`,
        });
      }
    } catch {
      setMcpTestResult({ ok: false, message: 'Could not reach /api/mcp.' });
    } finally {
      setTestingMcp(false);
    }
  };

  const { available, comingSoon } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matches = INTEGRATIONS.filter((item) => {
      const matchSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      const matchCat =
        category === 'all' ||
        (category === 'recommended' ? Boolean(item.recommended) : item.category === category);
      return matchSearch && matchCat;
    });

    const sorter = (a: IntegrationDefinition, b: IntegrationDefinition) => {
      if (sortBy === 'az') return a.name.localeCompare(b.name);
      return Number(Boolean(b.recommended)) - Number(Boolean(a.recommended)) || a.name.localeCompare(b.name);
    };

    return {
      available: matches.filter((m) => m.status === 'available').sort(sorter),
      comingSoon: matches.filter((m) => m.status === 'coming_soon').sort(sorter).slice(0, 6),
    };
  }, [search, category, sortBy]);

  return (
    <div className="text-foreground px-4 py-4 sm:px-6 lg:px-8">
      <div className="w-full space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-border">
          <div className="flex items-center gap-2.5">
            <Link
              href="/#workspace"
              className="w-8 h-8 rounded-lg bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3 shrink-0"
              aria-label="Back to workspace"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-brand leading-none mb-0.5">
                Workspace / Integrations
              </p>
              <h1 className="text-lg font-bold tracking-tight leading-tight">
                Connect AI assistants, apps &amp; workflows
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <Link
              href="/settings?tab=api"
              className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Plug className="w-3.5 h-3.5 text-brand" />
              <span>Manage API &amp; Webhooks</span>
            </Link>
            <Link
              href="/docs"
              className="h-8 px-3 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <span>API Docs</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        </header>

        {/* AI Assistants Hero Card */}
        <section className="rounded-xl bg-surface-1 border border-brand/30 p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-7 space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/15 text-brand px-2.5 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider">
              <Sparkles className="w-3 h-3" />
              AI Assistants · Remote MCP Server
            </span>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight">
              Use DynamicQR directly from your AI assistant
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed max-w-xl">
              Create short links, update destinations, validate QR scannability, inspect Looks, and check workspace usage through our authenticated MCP endpoint.
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {ASSISTANTS.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => openConnectSheet(name)}
                  className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Bot className="w-3.5 h-3.5 text-brand" />
                  <span>{name}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => openConnectSheet('Another MCP tool')}
                className="h-8 px-2.5 text-xs font-semibold text-brand hover:underline cursor-pointer"
              >
                Connect another tool →
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl bg-surface-2 border border-border p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground">
              <span>MCP Endpoint</span>
              <button
                type="button"
                onClick={() => handleCopy('hero-url', mcpUrl)}
                className="inline-flex items-center gap-1 text-brand font-semibold cursor-pointer"
              >
                {copiedKey === 'hero-url' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'hero-url' ? 'Copied' : 'Copy URL'}</span>
              </button>
            </div>
            <code className="block rounded-lg bg-surface-1 border border-border px-2.5 py-2 text-[11px] font-mono break-all text-foreground">
              {mcpUrl}
            </code>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              8 scoped tools:{' '}
              {REAL_MCP_TOOLS.map((tool, idx) => (
                <React.Fragment key={tool}>
                  <code className="font-mono">{tool}</code>
                  {idx < REAL_MCP_TOOLS.length - 1 ? ', ' : '.'}
                </React.Fragment>
              ))}
            </p>
            {copyError && (
              <p role="alert" className="text-[11px] text-destructive font-medium">
                {copyError}
              </p>
            )}
          </div>
        </section>

        {/* Search, Categories & Sort */}
        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            <div className="relative flex-1 max-w-md">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search integrations by name or category…"
                className="w-full h-9 rounded-lg bg-surface-1 border border-border pl-8 pr-3 text-xs"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'recommended' | 'az')}
              aria-label="Sort integrations"
              className="h-9 rounded-lg bg-surface-1 border border-border px-3 text-xs"
            >
              <option value="recommended">Sort: Recommended</option>
              <option value="az">Sort: A–Z</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'recommended', label: 'Recommended' },
                { id: 'ai', label: 'AI' },
                { id: 'automation', label: 'Automation' },
                { id: 'analytics', label: 'Analytics' },
                { id: 'messaging', label: 'Messaging' },
                { id: 'developer', label: 'Developer' },
                { id: 'crm', label: 'CRM & Sales' },
                { id: 'storage', label: 'Storage' },
                { id: 'creative', label: 'Creative' },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap border cursor-pointer transition-colors ${
                  category === cat.id
                    ? 'bg-brand text-brand-foreground border-brand'
                    : 'bg-surface-1 text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Empty State */}
        {available.length === 0 && comingSoon.length === 0 ? (
          <div className="rounded-xl bg-surface-1 border border-border p-6 text-center space-y-2">
            <p className="text-xs text-muted-foreground">No integrations match your current search or category.</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('all');
              }}
              className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <>
            {/* Available Integrations Grid */}
            {available.length > 0 && (
              <section className="space-y-2.5">
                <h2 className="text-sm font-bold">Available Now ({available.length})</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {available.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl bg-surface-1 border border-border p-4 flex flex-col justify-between gap-3 hover:border-brand/50 transition-colors"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono uppercase text-muted-foreground">
                            {item.category}
                          </span>
                          <div className="flex items-center gap-1">
                            {item.recommended && (
                              <span className="px-2 py-0.5 rounded-full bg-brand/15 text-brand text-[10px] font-mono font-bold uppercase">
                                Recommended
                              </span>
                            )}
                            {item.minTier !== 'free' && (
                              <span className="px-2 py-0.5 rounded-full bg-surface-2 border border-border text-[10px] font-mono uppercase text-muted-foreground">
                                {item.minTier}+
                              </span>
                            )}
                          </div>
                        </div>
                        <h3 className="text-sm font-bold">{item.name}</h3>
                        <p className="text-xs text-muted-foreground leading-relaxed">{item.summary}</p>
                      </div>

                      {item.id === 'mcp-assistants' ? (
                        <button
                          type="button"
                          onClick={() => openConnectSheet('Claude')}
                          className="w-full h-8 rounded-lg bg-brand text-brand-foreground text-xs font-semibold cursor-pointer"
                        >
                          Connect via MCP
                        </button>
                      ) : (
                        <Link
                          href={item.href || '/settings?tab=api'}
                          className="w-full h-8 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                        >
                          <span>Configure</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Coming Soon Row (bounded <= 6) */}
            {comingSoon.length > 0 && (
              <section className="space-y-2.5 pt-1">
                <h2 className="text-sm font-bold text-muted-foreground">Coming Soon</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {comingSoon.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl bg-surface-1/60 border border-border/80 p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono uppercase text-muted-foreground">{item.category}</span>
                        <span className="px-2 py-0.5 rounded-full bg-surface-2 text-[10px] font-mono uppercase text-muted-foreground">
                          Planned · {item.minTier}+
                        </span>
                      </div>
                      <h3 className="text-sm font-bold">{item.name}</h3>
                      <p className="text-xs text-muted-foreground leading-relaxed">{item.summary}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {/* Build Your Own Card */}
        <section className="rounded-xl bg-surface-1 border border-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-brand font-mono text-[10px] font-bold uppercase">
              <Code2 className="w-3.5 h-3.5" />
              <span>Build your own integration</span>
            </div>
            <h2 className="text-sm font-bold">OpenAPI 3.1.0, TypeScript SDK &amp; Signed Webhooks</h2>
            <p className="text-xs text-muted-foreground">
              Explore live endpoints, generate sandbox keys, or inspect our machine-readable <code className="font-mono">/docs/llms.txt</code> index.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/docs"
              className="h-8 px-3 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <span>Read API Docs</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
            <Link
              href="/settings?tab=api"
              className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Key className="w-3 h-3 text-brand" />
              <span>API Settings</span>
            </Link>
          </div>
        </section>
      </div>

      {/* Guided 4-Step MCP Connect Sheet */}
      <Dialog
        open={Boolean(connectAssistant)}
        onClose={() => setConnectAssistant(null)}
        mobileSheet={true}
        size="lg"
        title={`Connect ${connectAssistant || 'AI Assistant'} via MCP`}
        description="Follow these 4 steps to connect your assistant to your DynamicQR workspace."
      >
        <div className="space-y-3 text-xs">
          <div className="rounded-xl bg-surface-2 border border-border p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-foreground">1. Copy your MCP Server URL</span>
              <button
                type="button"
                onClick={() => handleCopy('sheet-url', mcpUrl)}
                className="h-7 px-2.5 rounded-lg bg-surface-1 border border-border font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedKey === 'sheet-url' ? <Check className="w-3 h-3 text-brand" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'sheet-url' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <code className="block font-mono break-all text-muted-foreground">{mcpUrl}</code>
          </div>

          <div className="rounded-xl bg-surface-2 border border-border p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-foreground">2. Add to your assistant config</span>
              <button
                type="button"
                onClick={() => handleCopy('sheet-json', claudeSnippet)}
                className="h-7 px-2.5 rounded-lg bg-surface-1 border border-border font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedKey === 'sheet-json' ? <Check className="w-3 h-3 text-brand" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'sheet-json' ? 'Copied' : 'Copy JSON'}</span>
              </button>
            </div>
            <pre className="rounded-lg bg-surface-1 border border-border p-2.5 font-mono text-[11px] overflow-x-auto">
              {claudeSnippet}
            </pre>
          </div>

          <div className="rounded-xl bg-surface-2 border border-border p-3.5 space-y-1.5">
            <span className="font-bold text-foreground block">3. Authorize with an API key</span>
            <p className="text-muted-foreground leading-relaxed">
              {apiKeysUnlocked ? (
                <>
                  Generate a key (<code className="font-mono">{recommendedKeyPrefix}</code>) in{' '}
                  <Link href="/settings?tab=api" className="text-brand underline font-medium">
                    Settings → API &amp; OAuth Apps
                  </Link>{' '}
                  and paste it into the <code className="font-mono">Authorization</code> header. Recommended scopes:{' '}
                  <code className="font-mono">links:read</code>, <code className="font-mono">links:write</code>,{' '}
                  <code className="font-mono">analytics:read</code>, <code className="font-mono">pages:read</code>.
                </>
              ) : (
                <>
                  API keys (<code className="font-mono">dqr_test_</code> on Plus, <code className="font-mono">dqr_live_</code> on Ultra) unlock on{' '}
                  <Link href="/pricing" className="text-brand underline font-medium">
                    Plus &amp; Ultra plans
                  </Link>
                  .
                </>
              )}
            </p>
          </div>

          <div className="rounded-xl bg-surface-2 border border-border p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-foreground">4. Try a sample prompt</span>
              <button
                type="button"
                onClick={() => handleCopy('sheet-prompt', samplePrompt)}
                className="h-7 px-2.5 rounded-lg bg-surface-1 border border-border font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedKey === 'sheet-prompt' ? <Check className="w-3 h-3 text-brand" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'sheet-prompt' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <p className="italic text-muted-foreground">&ldquo;{samplePrompt}&rdquo;</p>
          </div>

          {mcpTestResult && (
            <div
              role="status"
              className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                mcpTestResult.ok
                  ? 'bg-brand/10 border-brand/30 text-brand'
                  : 'bg-destructive/10 border-destructive/30 text-destructive'
              }`}
            >
              {mcpTestResult.message}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              disabled={testingMcp}
              onClick={handleTestMcp}
              className="h-9 px-3.5 rounded-lg bg-brand text-brand-foreground font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              {testingMcp ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              <span>Test connection</span>
            </button>
            <button
              type="button"
              onClick={() => setConnectAssistant(null)}
              className="h-9 px-3.5 rounded-lg bg-surface-2 border border-border font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
