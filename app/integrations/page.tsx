import Link from 'next/link';
import { ArrowLeft, Key, Webhook, Terminal, Bot, ExternalLink } from 'lucide-react';
import { APP_URL } from '@/lib/config';

export const dynamic = 'force-dynamic';

export default function IntegrationsPage() {
  const mcpUrl = `${APP_URL.replace(/\/$/, '')}/api/mcp`;
  const claudeSnippet = JSON.stringify(
    {
      mcpServers: {
        dynamicqr: {
          url: mcpUrl,
        },
      },
    },
    null,
    2
  );

  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-6 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <Link
              href="/#workspace"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3"
              aria-label="Back to workspace"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-brand">
                Integrations &amp; Developers
              </p>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                Connect MCP Assistants, API &amp; Webhooks
              </h1>
            </div>
          </div>

          <Link
            href="/docs"
            className="min-h-[44px] px-4 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-sm font-medium inline-flex items-center gap-1.5"
          >
            <span>API Docs</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            href="/settings"
            className="rounded-2xl bg-surface-1 border border-border hover:border-brand p-5 space-y-2 transition-colors"
          >
            <Key className="w-5 h-5 text-brand" />
            <h2 className="text-base font-bold">API Keys</h2>
            <p className="text-xs text-muted-foreground">
              Mint scoped <code className="font-mono">dqr_live_</code> and{' '}
              <code className="font-mono">dqr_test_</code> keys in Settings.
            </p>
          </Link>

          <Link
            href="/settings"
            className="rounded-2xl bg-surface-1 border border-border hover:border-brand p-5 space-y-2 transition-colors"
          >
            <Webhook className="w-5 h-5 text-brand" />
            <h2 className="text-base font-bold">Signed Webhooks</h2>
            <p className="text-xs text-muted-foreground">
              Receive HMAC-SHA256 signed events verified via{' '}
              <code className="font-mono">DynamicQR.webhooks.verify()</code>.
            </p>
          </Link>

          <a
            href="/docs/llms.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-2xl bg-surface-1 border border-border hover:border-brand p-5 space-y-2 transition-colors"
          >
            <Bot className="w-5 h-5 text-brand" />
            <h2 className="text-base font-bold">LLM Index (llms.txt)</h2>
            <p className="text-xs text-muted-foreground">
              Machine-readable documentation endpoint for coding agents and assistants.
            </p>
          </a>
        </div>

        <section className="rounded-2xl bg-surface-1 border border-border p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Terminal className="w-5 h-5 text-brand" />
            <h2 className="text-base font-bold">Remote MCP Server (Claude Desktop, Cursor, ChatGPT)</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Point any MCP-compatible assistant at <code className="font-mono text-foreground">{mcpUrl}</code>:
          </p>
          <pre className="rounded-xl bg-surface-2 border border-border p-4 text-xs font-mono overflow-x-auto text-foreground">
            {claudeSnippet}
          </pre>
        </section>
      </div>
    </div>
  );
}
