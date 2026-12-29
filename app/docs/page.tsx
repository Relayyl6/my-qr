'use client';

import React, { useEffect, useMemo, useState } from 'react';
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
  Search,
  QrCode,
  Layers,
  Contact,
  Store,
  Mail,
  Wifi,
  Globe,
  BarChart3,
  Webhook,
  Bot,
  Key,
  Code2,
  FlaskConical,
  Download,
} from 'lucide-react';
import { APP_URL } from '@/lib/config';

type LangTab = 'curl' | 'typescript' | 'python' | 'go' | 'java';
type McpClientTab = 'antigravity' | 'claude' | 'chatgpt' | 'cursor';
type DocSection =
  | 'introduction'
  | 'authentication'
  | 'sandbox'
  | 'quickstart'
  | 'sdks'
  | 'metrics'
  | 'api-reference'
  | 'webhooks'
  | 'mcp'
  | 'errors'
  | 'changelog';

const VALID_DOC_SECTIONS: readonly DocSection[] = [
  'introduction',
  'authentication',
  'sandbox',
  'quickstart',
  'sdks',
  'metrics',
  'api-reference',
  'webhooks',
  'mcp',
  'errors',
  'changelog',
] as const;

const BASE_ORIGIN = APP_URL.replace(/\/$/, '');

const LANG_LABELS: Record<LangTab, string> = {
  curl: 'cURL',
  typescript: 'TypeScript (@dynamicqr/sdk)',
  python: 'Python',
  go: 'Go',
  java: 'Java',
};

const SNIPPETS: Record<LangTab, string> = {
  curl: `curl -X POST ${BASE_ORIGIN}/api/v1/links \\
  -H "Authorization: Bearer $DQR_API_KEY" \\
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
});

// Update destination later with optimistic concurrency
await dqr.links.update(String(link.id), {
  destination: 'https://example.com/evening-menu',
  ifMatch: String(link.version),
});`,
  python: `import os, requests

res = requests.post(
    "${BASE_ORIGIN}/api/v1/links",
    headers={
        "Authorization": f"Bearer {os.environ['DQR_API_KEY']}",
    },
    json={
        "destination": "https://example.com/menu",
        "title": "Table tent menu",
        "back_half": "menu-ikoyi",
    },
)
print(res.json())`,
  go: `package main

import (
	"bytes"
	"fmt"
	"io"
	"net/http"
	"os"
)

func main() {
	body := []byte(\`{"destination":"https://example.com/menu","title":"Table tent menu","back_half":"menu-ikoyi"}\`)
	req, _ := http.NewRequest("POST", "${BASE_ORIGIN}/api/v1/links", bytes.NewReader(body))
	req.Header.Set("Authorization", "Bearer "+os.Getenv("DQR_API_KEY"))
	req.Header.Set("Content-Type", "application/json")

	resp, err := http.DefaultClient.Do(req)
	if err != nil { panic(err) }
	defer resp.Body.Close()
	out, _ := io.ReadAll(resp.Body)
	fmt.Println(string(out))
}`,
  java: `import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

var client = HttpClient.newHttpClient();
var payload = """
  {"destination":"https://example.com/menu","title":"Table tent menu","back_half":"menu-ikoyi"}
  """;
var req = HttpRequest.newBuilder()
    .uri(URI.create("${BASE_ORIGIN}/api/v1/links"))
    .header("Authorization", "Bearer " + System.getenv("DQR_API_KEY"))
    .header("Content-Type", "application/json")
    .POST(HttpRequest.BodyPublishers.ofString(payload))
    .build();

var res = client.send(req, HttpResponse.BodyHandlers.ofString());
System.out.println(res.body());`,
};

const OPENAPI_CODEGEN_COMMANDS = `# TypeScript (Fetch client)
npx @openapitools/openapi-generator-cli generate \\
  -i ${BASE_ORIGIN}/api/v1/openapi.json \\
  -g typescript-fetch \\
  -o ./sdks/dynamicqr-ts

# Python
npx @openapitools/openapi-generator-cli generate \\
  -i ${BASE_ORIGIN}/api/v1/openapi.json \\
  -g python \\
  -o ./sdks/dynamicqr-python

# Go
npx @openapitools/openapi-generator-cli generate \\
  -i ${BASE_ORIGIN}/api/v1/openapi.json \\
  -g go \\
  -o ./sdks/dynamicqr-go

# Java
npx @openapitools/openapi-generator-cli generate \\
  -i ${BASE_ORIGIN}/api/v1/openapi.json \\
  -g java \\
  -o ./sdks/dynamicqr-java`;

const METRICS_CURL_SNIPPET = `curl -s "${BASE_ORIGIN}/api/v1/links/lnk_abc123/metrics/cities?days=30&limit=25" \\
  -H "Authorization: Bearer $DQR_API_KEY" | jq`;

const METRICS_RESPONSE_SAMPLE = `{
  "data": {
    "link_id": "lnk_abc123",
    "code": "menu-ikoyi",
    "dimension": "cities",
    "range_days": 30,
    "limit": 25,
    "environment": "live",
    "since": "2026-11-25T13:30:00.000Z",
    "until": "2026-12-25T13:30:00.000Z",
    "total_scans": 412,
    "buckets": [
      { "value": "Lagos", "count": 218, "share": 52.91 },
      { "value": "Benin City", "count": 104, "share": 25.24 },
      { "value": "Abuja", "count": 62, "share": 15.05 },
      { "value": "Port Harcourt", "count": 28, "share": 6.8 }
    ]
  },
  "request_id": "req_9a1f2c4e"
}`;

const SANDBOX_COMPARE_ROWS: Array<[string, string, string]> = [
  ['Key prefix', 'dqr_test_...', 'dqr_live_...'],
  ['Data isolation', 'Separate sandbox namespace — never reads or writes live links', 'Production workspace links, pages, and analytics'],
  ['Live metrics & scans', 'Zero pollution of live analytics or scan counters', 'Counts live QR scans and rollups'],
  ['Plan quotas & billing', 'Does not consume live quotas or trigger live charges', 'Subject to active workspace plan limits'],
  ['Live page & Wi-Fi writes', 'Blocked with 403 sandbox_restricted', 'Allowed according to role and scopes'],
  ['Webhook test pings', 'Simulated cleanly without calling external hosts', 'Signed DQR-Signature HTTPS deliveries'],
];

const METRIC_DIMENSIONS_DOC: Array<[string, string]> = [
  ['summary', 'Totals, active links, lifetime scans, top country/city/device/OS/browser/referring domain, and peak hour'],
  ['daily', 'Chronological daily scan series in Africa/Lagos timezone'],
  ['countries', 'Ranked ISO-2 country code breakdown with counts and percentage share'],
  ['cities', 'Decoded city labels (for example "Benin City") with counts and share'],
  ['devices', 'Device class breakdown (ios, android, mobile, tablet, desktop)'],
  ['os', 'Operating system parsed from user agent (ios, android, macos, windows, linux, other)'],
  ['browsers', 'Browser parsed from user agent (chrome, safari, edge, firefox, opera, other)'],
  ['referrers', 'Full cleaned referrer URLs (fragments stripped, empty values grouped as Direct)'],
  ['referring_domains', 'Normalized referrer hostnames without www. prefix (Direct when absent)'],
  ['hours', '24-bucket hourly scan distribution ("00" through "23", Africa/Lagos)'],
];

const SANDBOX_VERIFY_SNIPPET = `curl -s "${BASE_ORIGIN}/api/v1/workspace/metrics/summary?days=30" \\
  -H "Authorization: Bearer dqr_test_your_sandbox_key" | jq`;

const QR_SDK_SNIPPET = `import { renderQr } from '@dynamicqr/qr';

// matrix is a 2D boolean grid of QR modules (true = dark module)
const result = renderQr(matrix, {
  fgHex: '#11140F',
  bgHex: '#FFFFFF',
  quietZoneModules: 4, // Enforced print-safe minimum
  logoCoveragePct: 0,
  errorCorrection: 'H',
});

if (result.ok) {
  console.log(result.svg);
}`;

const AUTH_CHECK_SNIPPET = `curl -s ${BASE_ORIGIN}/api/v1/me \\
  -H "Authorization: Bearer dqr_test_your_sandbox_key" | jq`;

const WEBHOOK_RAW_CRYPTO_SNIPPET = `import crypto from 'node:crypto';

export async function POST(req: Request) {
  const rawBody = await req.text();
  const header = req.headers.get('dqr-signature') || '';
  const pairs = header.split(',').map((p) => p.trim().split('='));
  const ts = Number(pairs.find(([k]) => k === 't')?.[1]);
  const v1Sigs = pairs.filter(([k]) => k === 'v1').map(([, v]) => v);

  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) {
    return new Response('stale timestamp', { status: 400 });
  }

  const expected = crypto
    .createHmac('sha256', process.env.DQR_WEBHOOK_SECRET!)
    .update(\`\${ts}.\${rawBody}\`)
    .digest('hex');

  const valid = v1Sigs.some((sig) => {
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
  if (!valid) return new Response('invalid signature', { status: 401 });

  const event = JSON.parse(rawBody);
  if (event.type === 'lead.captured') console.log('New lead:', event.data);
  return new Response('ok', { status: 200 });
}`;

const WEBHOOK_SNIPPET = `import { DynamicQR } from '@dynamicqr/sdk';

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get('dqr-signature') || '';

  const event = DynamicQR.webhooks.verifyAndParse(
    rawBody,
    signature,
    process.env.DQR_WEBHOOK_SECRET!,
    300, // replay tolerance in seconds
  );

  if (event.type === 'lead.captured') {
    console.log('New vCard lead:', event.data);
  }
  return new Response('ok', { status: 200 });
}`;

const MCP_CONFIG_SNIPPET = `{
  "mcpServers": {
    "dynamicqr": {
      "url": "${BASE_ORIGIN}/api/mcp",
      "headers": {
        "Authorization": "Bearer dqr_live_YOUR_API_KEY"
      }
    }
  }
}`;

const MCP_CURL_SNIPPET = `curl -X POST ${BASE_ORIGIN}/api/mcp \\
  -H "Authorization: Bearer $DQR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "list_links",
      "arguments": { "limit": 10 }
    }
  }'`;

const SAMPLE_PROBLEM_JSON = `{
  "type": "${BASE_ORIGIN}/docs#errors",
  "title": "Custom back-half unavailable or reserved",
  "status": 409,
  "code": "slug_unavailable",
  "detail": "The back-half 'menu' is reserved or already assigned in this workspace.",
  "request_id": "req_7f3c91a4b20e61d8"
}`;

const PLATFORM_PILLARS = [
  {
    icon: QrCode,
    title: 'Dynamic QR & Root Short Links',
    desc: 'Permanent Base62 shortcodes backed by HTTP 307 redirects. Update destinations anytime without reprinting, attach dayparting/OS/country rules, and validate print scannability before export.',
  },
  {
    icon: Layers,
    title: 'Pages, Storefronts & 50 Templates',
    desc: 'Mobile-first landing pages, link-in-bio hubs, digital business cards, and menus built from 50 unique layouts and 18 publish-time Looks.',
  },
  {
    icon: Store,
    title: 'Catalog, Bag & WhatsApp Checkout',
    desc: 'Built-in wishlist, slide-out order bag, shareable receipt links (/m/[slug]/[orderRef]), and owner order tracking with instant WhatsApp handoff.',
  },
  {
    icon: Contact,
    title: 'Digital vCards & Lead Exchange',
    desc: 'RFC 6350 .vcf contact downloads, light/dark card surfaces, two-way lead exchange forms, and CSV export with full ownership controls.',
  },
  {
    icon: Mail,
    title: 'Mailing Lists & Broadcasts',
    desc: 'Double opt-in subscriber lists, HTML/plain-text broadcasts, frozen SHA-256 send snapshots, and unsubscribe compliance.',
  },
  {
    icon: Wifi,
    title: 'Guest Wi-Fi QR Codes',
    desc: 'Print-ready hospitality and office Wi-Fi cards created with write-only credential handling so secrets are never exposed in logs.',
  },
  {
    icon: Globe,
    title: 'Branded Domains & DNS',
    desc: 'Search, register, and manage custom domains, DNS records, custom-host short links, and Bio Hub landing pages in one dashboard.',
  },
  {
    icon: BarChart3,
    title: 'Analytics & Wrapped Stories',
    desc: 'Daily Lagos-time scan rollups, device/location breakdowns, CSV export, multi-slide Wrapped story recaps, and AI anomaly insights.',
  },
];

const OAUTH_SCOPES = [
  ['links:read', 'Read dynamic links, aliases, rules, QR configs, templates, Looks, imports, and proposals'],
  ['links:write', 'Create or update links, QR styles, aliases, rules, imports, proposals, and Wi-Fi QR codes'],
  ['links:delete', 'Delete or archive links and undo bulk import jobs'],
  ['analytics:read', 'Query scan rollups, summaries, breakdowns, and workspace plan usage'],
  ['pages:read', 'List pages, publication state, and downloadable contact vCards (.vcf)'],
  ['pages:write', 'Create, publish, and extend pages'],
  ['domains:manage', 'List and manage workspace custom domains'],
  ['webhooks:manage', 'Configure webhook endpoints, test pings, and inspect delivery logs'],
];

const WEBHOOK_EVENTS = [
  ['link.created', 'Fired when a new dynamic QR link or short link is created'],
  ['link.updated', 'Fired when a link destination, alias, or routing rule is updated'],
  ['link.deleted', 'Fired when a dynamic link is archived or deleted'],
  ['link.scan_batch', 'Fired with batched scan rollup telemetry events'],
  ['page.published', 'Fired when a page transitions to live_paid or live_free'],
  ['lead.captured', 'Fired when a visitor submits a Digital vCard lead exchange form'],
  ['domain.verified', 'Fired once DNS verification and TLS provisioning complete'],
];

const MCP_TOOLS_DOC = [
  ['validate_url', 'Read', 'Validate and normalize a destination URL against safety checks'],
  ['evaluate_qr_scannability', 'Read', 'Score contrast ratio, quiet zone, and logo coverage for a QR design'],
  ['list_looks', 'Read', 'List all 18 publish-time Looks for storefronts and vCards'],
  ['list_links', 'Read', 'List active dynamic QR links in the authenticated workspace'],
  ['get_link', 'Read', 'Fetch a single QR link by ID with metadata and counts'],
  ['get_usage', 'Read', 'Check current plan limits and active workspace resource usage'],
  ['create_link', 'Write', 'Create a new dynamic short link (counts against daily write cap)'],
  ['update_link', 'Write', 'Update an existing link destination or title (counts against daily cap)'],
];

const ERROR_CODES = [
  ['400', 'invalid_request', 'Request parameters or body failed validation'],
  ['401', 'unauthenticated', 'Missing, expired, or revoked API key or OAuth token'],
  ['402', 'limit_reached', 'Plan limit reached (returns resource, used, limit)'],
  ['402', 'ai_budget_exceeded', 'Monthly workspace AI budget reached'],
  ['403', 'entitlement_required', 'Feature requires a higher plan tier'],
  ['403', 'forbidden', 'Workspace role or API key scope does not allow action'],
  ['403', 'ip_not_allowed', 'Request IP address is outside the API key allowlist'],
  ['403', 'sandbox_restricted', 'Sandbox keys (dqr_test_) cannot read or mutate live resources'],
  ['403', 'challenge_failed', 'Security or captcha verification check failed'],
  ['404', 'not_found', 'Resource not found in this workspace'],
  ['409', 'conflict', 'Resource state conflict'],
  ['409', 'slug_unavailable', 'Back-half is reserved or conflicts case-insensitively'],
  ['409', 'idempotency_conflict', 'Idempotency-Key reused with a different request payload'],
  ['412', 'stale_version', 'If-Match version does not match current record'],
  ['422', 'validation_error', 'Structured field validation failed'],
  ['422', 'qr_not_scannable', 'QR style failed contrast, quiet-zone, or logo coverage check'],
  ['422', 'reputation_blocked', 'Destination failed URL safety validation'],
  ['429', 'rate_limited', 'Rate limit exceeded (includes Retry-After header)'],
  ['500', 'internal_error', 'Unexpected server error (quote request_id when reporting)'],
];

const NAV_GROUPS: Array<{ title: string; items: Array<{ id: DocSection; label: string }> }> = [
  {
    title: 'Getting Started',
    items: [
      { id: 'introduction', label: 'Introduction' },
      { id: 'authentication', label: 'Authentication & Scopes' },
      { id: 'sandbox', label: 'Sandbox & Test Keys' },
      { id: 'quickstart', label: 'Quickstart' },
      { id: 'sdks', label: 'SDKs & OpenAPI Codegen' },
    ],
  },
  {
    title: 'Reference & Guides',
    items: [
      { id: 'metrics', label: 'Granular Metrics API' },
      { id: 'api-reference', label: 'API Reference (Live OpenAPI)' },
      { id: 'webhooks', label: 'Signed Webhooks' },
      { id: 'mcp', label: 'Remote MCP Quickstart' },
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
  const [mcpClient, setMcpClient] = useState<McpClientTab>('antigravity');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [helpfulVote, setHelpfulVote] = useState<'yes' | 'no' | null>(null);

  // Live OpenAPI paths + filter + Sandbox Console (in-memory only)
  const [apiPaths, setApiPaths] = useState<OpenApiPathItem[]>([]);
  const [apiLoading, setApiLoading] = useState(true);
  const [apiError, setApiError] = useState(false);
  const [specVersion, setSpecVersion] = useState('1.3.0');
  const [apiFilter, setApiFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState<string>('ALL');
  const [sandboxKey, setSandboxKey] = useState('');
  const [tryEndpoint, setTryEndpoint] = useState('/api/v1/me');
  const [tryLoading, setTryLoading] = useState(false);
  const [tryOutput, setTryOutput] = useState<{
    status: number;
    body: string;
    requestId?: string | null;
    contentType?: string | null;
    retryAfter?: string | null;
  } | null>(null);
  const [tryError, setTryError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('dqr_docs_lang') as LangTab | null;
      if (saved && ['curl', 'typescript', 'python', 'go', 'java'].includes(saved)) setLang(saved);
    } catch {}

    const syncHash = () => {
      const hash = window.location.hash.replace(/^#/, '').toLowerCase() as DocSection;
      if (VALID_DOC_SECTIONS.includes(hash)) {
        setSection(hash);
      }
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);

    setApiLoading(true);
    setApiError(false);
    fetch('/api/v1/openapi.json?raw=1')
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((spec) => {
        if (!spec?.paths) {
          setApiError(true);
          return;
        }
        if (spec?.info?.version) setSpecVersion(String(spec.info.version));
        const rows: OpenApiPathItem[] = Object.entries(spec.paths).map(([path, ops]: [string, any]) => ({
          path,
          methods: Object.entries(ops).map(([m, meta]: [string, any]) => ({
            method: m.toUpperCase(),
            summary: String(meta?.summary || ''),
          })),
        }));
        setApiPaths(rows);
      })
      .catch(() => setApiError(true))
      .finally(() => setApiLoading(false));

    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  const filteredPaths = useMemo(() => {
    const q = apiFilter.trim().toLowerCase();
    return apiPaths
      .map((row) => ({
        ...row,
        methods: row.methods.filter((m) => methodFilter === 'ALL' || m.method === methodFilter),
      }))
      .filter(
        (row) =>
          row.methods.length > 0 &&
          (!q ||
            row.path.toLowerCase().includes(q) ||
            row.methods.some((m) => m.summary.toLowerCase().includes(q)))
      );
  }, [apiPaths, apiFilter, methodFilter]);

  const selectLang = (next: LangTab) => {
    setLang(next);
    try {
      localStorage.setItem('dqr_docs_lang', next);
    } catch {}
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard unavailable (e.g. insecure context / denied permission)
    }
  };

  const selectSection = (next: DocSection) => {
    setSection(next);
    setHelpfulVote(null);
    setMobileNavOpen(false);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `/docs#${next}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleRunSandbox = async (e: React.FormEvent) => {
    e.preventDefault();
    setTryError(null);
    setTryOutput(null);
    const trimmed = sandboxKey.trim();
    if (!trimmed) {
      setTryError('Paste a sandbox API key (dqr_test_...) generated in Settings -> API & OAuth Apps.');
      return;
    }
    if (!trimmed.startsWith('dqr_test_')) {
      setTryError('For safety, the in-browser console accepts sandbox keys only (dqr_test_...). Live keys are never run here.');
      return;
    }
    if (!/^dqr_test_[A-Za-z0-9_-]+$/.test(trimmed)) {
      setTryError('API key contains invalid characters or whitespace. Copy the full plaintext dqr_test_ key with no spaces or ellipsis.');
      return;
    }
    setTryLoading(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(tryEndpoint, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${trimmed}`,
          Accept: 'application/json',
        },
        credentials: 'omit',
        cache: 'no-store',
        signal: controller.signal,
      });
      const text = await res.text();
      let pretty = text;
      try {
        pretty = JSON.stringify(JSON.parse(text), null, 2);
      } catch {}
      setTryOutput({
        status: res.status,
        body: pretty,
        requestId: res.headers.get('x-request-id'),
        contentType: res.headers.get('content-type'),
        retryAfter: res.headers.get('retry-after'),
      });
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setTryError('Request timed out after 12s while contacting the sandbox endpoint.');
      } else if (err?.name === 'TypeError' && /header|ByteString/i.test(String(err?.message || ''))) {
        setTryError('Invalid Authorization header character detected. Re-copy your dqr_test_ key without hidden characters.');
      } else {
        setTryError(`Network error reaching ${tryEndpoint}: ${err?.message || 'connection failed (check network, VPN, or ad blocker).'}`);
      }
    } finally {
      window.clearTimeout(timeoutId);
      setTryLoading(false);
    }
  };

  const renderNavItems = () => (
    <div className="space-y-4">
      {NAV_GROUPS.map((group) => (
        <div key={group.title} className="space-y-1">
          <p className="px-2.5 text-[10px] font-mono uppercase tracking-wider font-bold text-muted-foreground">
            {group.title}
          </p>
          {group.items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => selectSection(item.id)}
              className={`w-full h-8 px-2.5 rounded-lg text-left text-xs font-medium transition-colors cursor-pointer ${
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
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Dismissible MCP Announcement Banner */}
      {!bannerDismissed && (
        <div className="bg-brand/15 border-b border-brand/25 px-4 py-2 text-xs flex flex-wrap items-center justify-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
            <Sparkles className="w-3.5 h-3.5 text-brand" />
            Introducing the DynamicQR Remote MCP Server for Claude, ChatGPT, and Cursor.
          </span>
          <button
            type="button"
            onClick={() => selectSection('mcp')}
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
      <header className="sticky top-0 z-30 bg-background/95 backdrop-blur-md border-b border-border px-4 sm:px-6 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open docs navigation"
              className="md:hidden w-8 h-8 rounded-lg bg-surface-2 border border-border inline-flex items-center justify-center cursor-pointer"
            >
              <Menu className="w-3.5 h-3.5" />
            </button>
            <Link
              href="/#workspace"
              className="w-8 h-8 rounded-lg bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3"
              aria-label="Back to app"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-brand leading-none mb-0.5">
                DynamicQR Developers
              </p>
              <h1 className="text-base sm:text-lg font-bold tracking-tight leading-tight">
                Documentation &amp; API Reference
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <a
              href="/api/v1/openapi.json"
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium inline-flex items-center gap-1.5"
            >
              <BookOpen className="w-3 h-3 text-brand" />
              <span>OpenAPI 3.1</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
            <a
              href="/docs/llms.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium inline-flex items-center gap-1.5"
            >
              <span>llms.txt</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
            <Link
              href="/settings?tab=api"
              className="h-8 px-3 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center"
            >
              Get API key
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full bg-background border-r border-border p-4 overflow-y-auto space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <span className="text-xs font-bold">Documentation</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close docs navigation"
                className="w-7 h-7 rounded-lg bg-surface-2 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {renderNavItems()}
          </aside>
        </div>
      )}

      {/* Body with sticky left navigation */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        <aside className="hidden md:block md:col-span-3 md:sticky md:top-[64px] md:self-start md:max-h-[calc(100vh-80px)] md:overflow-y-auto md:pr-2">
          {renderNavItems()}
        </aside>

        {/* Main Content Column */}
        <main className="md:col-span-9 space-y-6 min-w-0">
          {section === 'introduction' && (
            <section className="space-y-4">
              <div className="space-y-2">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight">DynamicQR Platform &amp; API</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  DynamicQR is an all-in-one routing, QR design, mobile storefront, and digital identity platform. Create permanent short links and print-safe QR codes, swap destinations anytime without reprinting, publish mobile pages across 50 templates and 18 Looks, collect leads or WhatsApp orders, and automate every workflow over REST, webhooks, or MCP.
                </p>
              </div>

              <div className="rounded-xl border-l-4 border-brand bg-surface-1 border-y border-r border-border p-3.5 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-brand shrink-0 mt-0.5" />
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Jump straight into the{' '}
                  <button type="button" onClick={() => selectSection('api-reference')} className="text-brand font-semibold underline cursor-pointer">
                    Live API Reference
                  </button>{' '}
                  to inspect all {apiPaths.length > 0 ? apiPaths.length : 37} paths, or test calls directly in the in-browser Sandbox Console.
                </p>
              </div>

              <div className="grid sm:grid-cols-3 gap-3.5">
                <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-1">
                  <p className="text-[10px] font-mono uppercase text-brand font-bold">Base URL</p>
                  <code className="text-xs font-mono break-all">{BASE_ORIGIN}/api/v1</code>
                </div>
                <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-1">
                  <p className="text-[10px] font-mono uppercase text-brand font-bold">Concurrency</p>
                  <p className="text-xs text-muted-foreground">Bare integer <code className="font-mono">ETag: &quot;1&quot;</code> &amp; <code className="font-mono">If-Match</code></p>
                </div>
                <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-1">
                  <p className="text-[10px] font-mono uppercase text-brand font-bold">Error Format</p>
                  <p className="text-xs text-muted-foreground">RFC 9457 <code className="font-mono">application/problem+json</code></p>
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <h3 className="text-sm font-bold">Platform Capabilities</h3>
                <div className="grid sm:grid-cols-2 gap-3.5">
                  {PLATFORM_PILLARS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.title} className="rounded-xl bg-surface-1 border border-border p-4 space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span className="w-7 h-7 rounded-lg bg-brand/12 text-brand flex items-center justify-center shrink-0">
                            <Icon className="w-3.5 h-3.5" />
                          </span>
                          <h4 className="text-sm font-bold">{item.title}</h4>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3 pt-1">
                <button type="button" onClick={() => selectSection('authentication')} className="text-left rounded-xl bg-surface-1 hover:border-brand border border-border p-4 space-y-1 cursor-pointer transition-colors">
                  <Key className="w-4 h-4 text-brand" />
                  <p className="text-sm font-bold">Authentication →</p>
                  <p className="text-xs text-muted-foreground">API keys, OAuth 2.0 + PKCE, and isolated sandboxes.</p>
                </button>
                <button type="button" onClick={() => selectSection('webhooks')} className="text-left rounded-xl bg-surface-1 hover:border-brand border border-border p-4 space-y-1 cursor-pointer transition-colors">
                  <Webhook className="w-4 h-4 text-brand" />
                  <p className="text-sm font-bold">Signed Webhooks →</p>
                  <p className="text-xs text-muted-foreground">HMAC-SHA256 delivery events with key rotation.</p>
                </button>
                <button type="button" onClick={() => selectSection('mcp')} className="text-left rounded-xl bg-surface-1 hover:border-brand border border-border p-4 space-y-1 cursor-pointer transition-colors">
                  <Bot className="w-4 h-4 text-brand" />
                  <p className="text-sm font-bold">Remote MCP →</p>
                  <p className="text-xs text-muted-foreground">8 JSON-RPC tools for Claude, Cursor, and agents.</p>
                </button>
              </div>
            </section>
          )}

          {section === 'authentication' && (
            <section className="space-y-4">
              <div className="space-y-1.5">
                <h2 className="text-xl font-bold tracking-tight">Authentication &amp; Sandbox Isolation</h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Every API request authenticates using a Bearer token from your workspace Settings. Production keys start with <code className="font-mono text-foreground">dqr_live_</code>, sandbox keys start with <code className="font-mono text-foreground">dqr_test_</code>, and OAuth 2.0 + PKCE access tokens start with <code className="font-mono text-foreground">dqr_oat_</code>.
                </p>
              </div>

              <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5 text-xs">
                <p className="text-sm font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-brand" />
                  <span>Sandbox guarantees</span>
                </p>
                <ul className="list-disc pl-5 text-muted-foreground space-y-1">
                  <li>Sandbox keys operate in an isolated environment and never read or mutate live links, pages, or billing records.</li>
                  <li>Webhook test pings in sandbox mode are simulated cleanly without contacting external hosts.</li>
                  <li>Keys inherit the workspace role permissions and active plan entitlements of their creator.</li>
                  <li>Secrets are shown once at creation time and stored hashed server-side.</li>
                </ul>
              </div>

              <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">Verify your key with GET /api/v1/me</h3>
                  <button
                    type="button"
                    onClick={() => handleCopy('auth-curl', AUTH_CHECK_SNIPPET)}
                    className="h-8 px-2.5 rounded-lg bg-surface-2 border border-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === 'auth-curl' ? <Check className="w-3.5 h-3.5 text-brand" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === 'auth-curl' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="rounded-lg bg-surface-2 border border-border p-3 text-xs font-mono overflow-x-auto">{AUTH_CHECK_SNIPPET}</pre>
              </div>

              <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                <h3 className="text-sm font-bold">OAuth 2.0 + PKCE Scopes</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border font-mono uppercase text-muted-foreground">
                        <th className="py-2 pr-4">Scope</th>
                        <th className="py-2">Grants</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {OAUTH_SCOPES.map(([scope, desc]) => (
                        <tr key={scope}>
                          <td className="py-2 pr-4 font-mono text-brand font-semibold whitespace-nowrap">{scope}</td>
                          <td className="py-2 text-muted-foreground">{desc}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {section === 'sandbox' && (
            <section id="sandbox" className="space-y-4">
              <div className="space-y-1.5">
                <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
                  <FlaskConical className="w-5 h-5 text-brand" />
                  <span>Sandbox &amp; Test Keys</span>
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Test integrations safely using isolated <code className="font-mono text-foreground">dqr_test_</code> keys without ever polluting live short links, engagement metrics, webhook endpoints, or monthly workspace quotas.
                </p>
              </div>

              <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                <h3 className="text-sm font-bold">Sandbox vs Production Keys</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border font-mono uppercase text-muted-foreground">
                        <th className="py-2 pr-4">Capability</th>
                        <th className="py-2 pr-4 text-brand">Sandbox (dqr_test_)</th>
                        <th className="py-2">Production (dqr_live_)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {SANDBOX_COMPARE_ROWS.map(([label, testVal, liveVal]) => (
                        <tr key={label}>
                          <td className="py-2.5 pr-4 font-semibold text-foreground whitespace-nowrap">{label}</td>
                          <td className="py-2.5 pr-4 text-muted-foreground">{testVal}</td>
                          <td className="py-2.5 text-muted-foreground">{liveVal}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">Smoke-test your sandbox key</h3>
                  <button
                    type="button"
                    onClick={() => handleCopy('sbx-curl', SANDBOX_VERIFY_SNIPPET)}
                    className="h-8 px-2.5 rounded-lg bg-surface-2 border border-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === 'sbx-curl' ? <Check className="w-3.5 h-3.5 text-brand" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === 'sbx-curl' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="rounded-lg bg-surface-2 border border-border p-3 text-xs font-mono overflow-x-auto">{SANDBOX_VERIFY_SNIPPET}</pre>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => selectSection('api-reference')}
                    className="h-8 px-3 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3 h-3" />
                    <span>Open In-Browser Sandbox Console</span>
                  </button>
                  <Link
                    href="/settings?tab=api"
                    className="h-8 px-3 rounded-lg bg-surface-2 border border-border text-xs font-semibold inline-flex items-center"
                  >
                    Manage API keys
                  </Link>
                </div>
              </div>
            </section>
          )}

          {section === 'quickstart' && (
            <section id="quickstart" className="space-y-4">
              <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold flex items-center gap-1.5">
                    <Terminal className="w-4 h-4 text-brand" />
                    <span>Quickstart — Create &amp; Update a Dynamic Link</span>
                  </h2>
                  <div className="flex items-center gap-1.5">
                    <div className="flex flex-wrap items-center gap-0.5 bg-surface-2 p-0.5 rounded-lg border border-border">
                      {(['curl', 'typescript', 'python', 'go', 'java'] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => selectLang(tab)}
                          className={`h-7 px-2.5 rounded-md text-xs font-semibold cursor-pointer ${
                            lang === tab ? 'bg-brand text-brand-foreground' : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {tab === 'typescript' ? 'TS' : tab === 'curl' ? 'cURL' : tab.charAt(0).toUpperCase() + tab.slice(1)}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('qs', SNIPPETS[lang])}
                      aria-label="Copy code snippet"
                      className="w-8 h-8 rounded-lg bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3 cursor-pointer"
                    >
                      {copiedId === 'qs' ? <Check className="w-3.5 h-3.5 text-brand" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                <div className="rounded-lg bg-surface-2 border border-border p-3.5 overflow-x-auto">
                  <pre className="text-xs font-mono leading-relaxed">{SNIPPETS[lang]}</pre>
                </div>
                <p className="text-xs text-muted-foreground">
                  <code className="font-mono">POST /api/v1/links</code> and <code className="font-mono">POST /api/v1/imports</code> support <code className="font-mono">Idempotency-Key</code> so safe retries never duplicate records (reusing a key with a different payload returns <code className="font-mono">409 idempotency_conflict</code>). Pass <code className="font-mono">If-Match: &quot;1&quot;</code> on link <code className="font-mono">PATCH</code> requests to guard against concurrent edits.
                </p>
              </div>

              <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">Render print-safe QR SVG (@dynamicqr/qr)</h3>
                  <button
                    type="button"
                    onClick={() => handleCopy('qr-sdk', QR_SDK_SNIPPET)}
                    className="h-8 px-2.5 rounded-lg bg-surface-2 border border-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === 'qr-sdk' ? <Check className="w-3.5 h-3.5 text-brand" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === 'qr-sdk' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="rounded-lg bg-surface-2 border border-border p-3.5 text-xs font-mono overflow-x-auto">{QR_SDK_SNIPPET}</pre>
                <p className="text-xs text-muted-foreground">
                  Enforces a minimum 4-module quiet zone, ≤ 20% logo coverage with Level H error correction, and contrast validation before saving or printing.
                </p>
              </div>
            </section>
          )}

          {section === 'sdks' && (
            <section id="sdks" className="space-y-4">
              <div className="space-y-1.5">
                <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
                  <Code2 className="w-5 h-5 text-brand" />
                  <span>SDKs &amp; OpenAPI Codegen</span>
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Use the official zero-dependency TypeScript SDK on npm, or generate strongly typed clients for Go, Python, Java, and TypeScript directly from our live OpenAPI 3.1.0 schema.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5">
                <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold">@dynamicqr/sdk</h3>
                    <span className="px-2 py-0.5 rounded-full bg-brand/15 text-brand text-[10px] font-mono font-bold uppercase">Live on npm</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Typed Node.js client with built-in RFC 9457 error parsing, <code className="font-mono">If-Match</code> concurrency, and dual-secret webhook verification.
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 rounded-lg bg-surface-2 border border-border px-3 py-2 text-xs font-mono truncate">npm install @dynamicqr/sdk</code>
                    <button
                      type="button"
                      onClick={() => handleCopy('npm-sdk', 'npm install @dynamicqr/sdk')}
                      className="h-8 px-2.5 rounded-lg bg-surface-2 border border-border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      {copiedId === 'npm-sdk' ? <Check className="w-3.5 h-3.5 text-brand" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedId === 'npm-sdk' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold">OpenAPI 3.1.0 Specification</h3>
                    <span className="px-2 py-0.5 rounded-full bg-surface-2 border border-border text-[10px] font-mono font-bold text-muted-foreground">v{specVersion}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Public machine-readable contract covering every REST v1 link, granular metrics, page, import, webhook, and usage endpoint.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href="/docs/spec"
                      className="h-8 px-3 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <span>Interactive Spec Explorer</span>
                    </Link>
                    <a
                      href="/api/v1/openapi.json?download=1"
                      download="dynamicqr-openapi.json"
                      className="h-8 px-3 rounded-lg bg-surface-2 border border-border text-foreground text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download openapi.json</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopy('openapi-url', `${BASE_ORIGIN}/api/v1/openapi.json`)}
                      className="h-8 px-2.5 rounded-lg bg-surface-2 border border-border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === 'openapi-url' ? <Check className="w-3.5 h-3.5 text-brand" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>Copy URL</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">Multi-language Request Examples</h3>
                  <div className="flex flex-wrap items-center gap-0.5 bg-surface-2 p-0.5 rounded-lg border border-border">
                    {(['curl', 'typescript', 'python', 'go', 'java'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => selectLang(tab)}
                        className={`h-7 px-2.5 rounded-md text-xs font-semibold cursor-pointer ${
                          lang === tab ? 'bg-brand text-brand-foreground' : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {LANG_LABELS[tab]}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="relative">
                  <pre className="rounded-lg bg-surface-2 border border-border p-3.5 text-xs font-mono overflow-x-auto leading-relaxed pr-16">{SNIPPETS[lang]}</pre>
                  <button
                    type="button"
                    onClick={() => handleCopy('sdk-lang-snippet', SNIPPETS[lang])}
                    className="absolute top-2 right-2 h-7 px-2 rounded-md bg-surface-1 border border-border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedId === 'sdk-lang-snippet' ? <Check className="w-3 h-3 text-brand" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedId === 'sdk-lang-snippet' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">Generate Typed Clients with openapi-generator-cli</h3>
                  <button
                    type="button"
                    onClick={() => handleCopy('codegen-cli', OPENAPI_CODEGEN_COMMANDS)}
                    className="h-8 px-2.5 rounded-lg bg-surface-2 border border-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === 'codegen-cli' ? <Check className="w-3.5 h-3.5 text-brand" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === 'codegen-cli' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="rounded-lg bg-surface-2 border border-border p-3.5 text-xs font-mono overflow-x-auto">{OPENAPI_CODEGEN_COMMANDS}</pre>
              </div>
            </section>
          )}

          {section === 'metrics' && (
            <section id="metrics" className="space-y-4">
              <div className="space-y-1.5">
                <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-brand" />
                  <span>Granular Engagement Metrics</span>
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Pull real-time engagement rollups for an individual dynamic link/QR code or aggregated across the entire workspace. Requires the <code className="font-mono text-foreground">analytics:read</code> scope. Results are strictly isolated to the key&apos;s environment (<code className="font-mono">live</code> or <code className="font-mono">sandbox</code>), and encoded city labels are automatically decoded (e.g. <code className="font-mono">Benin%20City</code> → <code className="font-mono">Benin City</code>).
                </p>
              </div>

              <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                <h3 className="text-sm font-bold">Endpoints</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border font-mono uppercase text-muted-foreground">
                        <th className="py-2 pr-3">Method</th>
                        <th className="py-2 pr-4">Path</th>
                        <th className="py-2">Description</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      <tr>
                        <td className="py-2 pr-3"><span className="px-2 py-0.5 rounded bg-brand/15 text-brand font-mono font-bold text-[10px]">GET</span></td>
                        <td className="py-2 pr-4 font-mono text-foreground whitespace-nowrap">/api/v1/links/{'{id}'}/metrics</td>
                        <td className="py-2 text-muted-foreground">Link overview bundle: summary, daily series, top countries, cities, and devices</td>
                      </tr>
                      <tr>
                        <td className="py-2 pr-3"><span className="px-2 py-0.5 rounded bg-brand/15 text-brand font-mono font-bold text-[10px]">GET</span></td>
                        <td className="py-2 pr-4 font-mono text-foreground whitespace-nowrap">/api/v1/links/{'{id}'}/metrics/{'{dimension}'}</td>
                        <td className="py-2 text-muted-foreground">Single-link breakdown for any dimension below (<code className="font-mono">400</code> on unknown dimension, <code className="font-mono">404</code> on missing/wrong-env link)</td>
                      </tr>
                      <tr>
                        <td className="py-2 pr-3"><span className="px-2 py-0.5 rounded bg-brand/15 text-brand font-mono font-bold text-[10px]">GET</span></td>
                        <td className="py-2 pr-4 font-mono text-foreground whitespace-nowrap">/api/v1/workspace/metrics/{'{dimension}'}</td>
                        <td className="py-2 text-muted-foreground">Same dimensional metrics aggregated across all active links in the workspace</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-muted-foreground pt-1">
                  Query parameters: <code className="font-mono text-foreground">?days=30</code> (clamped <code className="font-mono">1..365</code>, bounded by plan history) and <code className="font-mono text-foreground">&amp;limit=25</code> (clamped <code className="font-mono">1..100</code>, applies to categorical rankings).
                </p>
              </div>

              <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                <h3 className="text-sm font-bold">Supported Dimensions ({METRIC_DIMENSIONS_DOC.length})</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border font-mono uppercase text-muted-foreground">
                        <th className="py-2 pr-4">Dimension</th>
                        <th className="py-2">Returned Breakdown</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {METRIC_DIMENSIONS_DOC.map(([dim, desc]) => (
                        <tr key={dim}>
                          <td className="py-2 pr-4 font-mono text-brand font-semibold whitespace-nowrap">{dim}</td>
                          <td className="py-2 text-muted-foreground">{desc}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-3.5">
                <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold">Example Request</h3>
                    <button
                      type="button"
                      onClick={() => handleCopy('metrics-curl', METRICS_CURL_SNIPPET)}
                      className="text-xs font-semibold text-brand cursor-pointer"
                    >
                      {copiedId === 'metrics-curl' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="rounded-lg bg-surface-2 border border-border p-3 text-[11px] font-mono overflow-x-auto">{METRICS_CURL_SNIPPET}</pre>
                </div>
                <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold">Sample JSON Response</h3>
                    <button
                      type="button"
                      onClick={() => handleCopy('metrics-json', METRICS_RESPONSE_SAMPLE)}
                      className="text-xs font-semibold text-brand cursor-pointer"
                    >
                      {copiedId === 'metrics-json' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="rounded-lg bg-surface-2 border border-border p-3 text-[11px] font-mono overflow-x-auto max-h-64">{METRICS_RESPONSE_SAMPLE}</pre>
                </div>
              </div>
            </section>
          )}

          {section === 'api-reference' && (
            <section className="space-y-4">
              <div>
                <h2 className="text-xl font-bold tracking-tight">Live API Reference ({apiPaths.length} paths)</h2>
                <p className="text-xs text-muted-foreground">
                  Generated live from <code className="font-mono">/api/v1/openapi.json</code>. Filter by keyword or HTTP method below.
                </p>
              </div>

              {/* Sandbox Try-It Console */}
              <form onSubmit={handleRunSandbox} className="rounded-xl bg-surface-1 border border-brand/30 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold flex items-center gap-1.5">
                    <Play className="w-3.5 h-3.5 text-brand" />
                    <span>Sandbox Console (in-memory only)</span>
                  </h3>
                  <span className="text-[11px] font-mono text-muted-foreground">Accepts dqr_test_ keys only</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] gap-2">
                  <select
                    value={tryEndpoint}
                    onChange={(e) => {
                      setTryEndpoint(e.target.value);
                      setTryError(null);
                      setTryOutput(null);
                    }}
                    className="h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs font-mono"
                  >
                    <option value="/api/v1/me">GET /api/v1/me (any key)</option>
                    <option value="/api/v1/links">GET /api/v1/links (links:read)</option>
                    <option value="/api/v1/templates">GET /api/v1/templates (links:read)</option>
                    <option value="/api/v1/looks">GET /api/v1/looks (links:read)</option>
                    <option value="/api/v1/analytics/summary">GET /api/v1/analytics/summary (analytics:read)</option>
                    <option value="/api/v1/workspace/metrics/summary">GET /api/v1/workspace/metrics/summary (analytics:read)</option>
                    <option value="/api/v1/workspace/metrics/countries">GET /api/v1/workspace/metrics/countries (analytics:read)</option>
                    <option value="/api/v1/workspace/metrics/cities">GET /api/v1/workspace/metrics/cities (analytics:read)</option>
                    <option value="/api/v1/usage">GET /api/v1/usage (analytics:read)</option>
                    <option value="/api/v1/imports">GET /api/v1/imports (links:read)</option>
                    <option value="/api/v1/proposals">GET /api/v1/proposals (links:read)</option>
                    <option value="/api/v1/pages">GET /api/v1/pages (pages:read)</option>
                    <option value="/api/v1/domains">GET /api/v1/domains (domains:manage)</option>
                    <option value="/api/v1/webhooks">GET /api/v1/webhooks (webhooks:manage)</option>
                  </select>
                  <input
                    type="password"
                    autoComplete="off"
                    value={sandboxKey}
                    onChange={(e) => setSandboxKey(e.target.value)}
                    placeholder="dqr_test_..."
                    className="h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs font-mono"
                  />
                  <button
                    type="submit"
                    disabled={tryLoading}
                    className="h-9 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {tryLoading ? 'Running…' : 'Run in Sandbox'}
                  </button>
                </div>
                {tryError && <p className="text-xs text-destructive font-medium">{tryError}</p>}
                {tryOutput && (
                  <div className="rounded-lg bg-surface-2 border border-border p-3 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono">
                      <span
                        className={`font-bold ${
                          tryOutput.status >= 400 ? 'text-destructive' : 'text-brand'
                        }`}
                      >
                        HTTP {tryOutput.status}
                      </span>
                      {tryOutput.requestId && (
                        <span className="text-muted-foreground">x-request-id: {tryOutput.requestId}</span>
                      )}
                      {tryOutput.retryAfter && (
                        <span className="text-amber-600 dark:text-amber-400">retry-after: {tryOutput.retryAfter}s</span>
                      )}
                    </div>
                    <pre className="text-xs font-mono overflow-x-auto max-h-64">{tryOutput.body}</pre>
                    {tryOutput.status === 403 && tryOutput.body.includes('API key lacks required scope') && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-400 pt-1">
                        This sandbox key is missing that endpoint&apos;s scope. Create a sandbox key with{' '}
                        <strong className="font-semibold">All</strong> scopes in{' '}
                        <Link href="/settings?tab=api" className="underline font-semibold">
                          Settings → API &amp; OAuth Apps
                        </Link>
                        .
                      </p>
                    )}
                  </div>
                )}
              </form>

              {/* Filter Bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={apiFilter}
                    onChange={(e) => setApiFilter(e.target.value)}
                    placeholder="Filter endpoints (e.g. links, qr, webhooks, analytics)…"
                    className="w-full h-9 rounded-lg bg-surface-1 border border-border pl-8 pr-3 text-xs"
                  />
                </div>
                <div className="flex items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0">
                  {['ALL', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMethodFilter(m)}
                      className={`h-8 px-2.5 rounded-lg text-[11px] font-mono font-bold border cursor-pointer shrink-0 ${
                        methodFilter === m
                          ? 'bg-brand text-brand-foreground border-brand'
                          : 'bg-surface-1 text-muted-foreground border-border'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-surface-1 border border-border divide-y divide-border">
                {filteredPaths.map((row) => (
                  <div key={row.path} className="p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <code className="text-xs font-mono font-bold text-foreground">/api/v1{row.path}</code>
                      <button
                        type="button"
                        onClick={() => handleCopy(`ep-${row.path}`, `/api/v1${row.path}`)}
                        aria-label={`Copy /api/v1${row.path}`}
                        className="p-1.5 rounded-lg hover:bg-surface-2 text-muted-foreground cursor-pointer"
                      >
                        {copiedId === `ep-${row.path}` ? <Check className="w-3.5 h-3.5 text-brand" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <div className="space-y-1">
                      {row.methods.map((m) => (
                        <div key={`${row.path}-${m.method}`} className="flex items-center gap-2 text-xs">
                          <span className="px-2 py-0.5 rounded bg-brand/15 text-brand font-mono font-bold w-14 text-center shrink-0 text-[10px]">
                            {m.method}
                          </span>
                          <span className="text-muted-foreground">{m.summary}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                {apiLoading ? (
                  <p className="p-6 text-center text-xs text-muted-foreground">Loading live OpenAPI specification…</p>
                ) : apiError ? (
                  <p className="p-6 text-center text-xs text-destructive">
                    Could not load live OpenAPI specification.{' '}
                    <Link href="/docs/spec" className="underline font-semibold">Open Spec Explorer</Link>
                  </p>
                ) : filteredPaths.length === 0 ? (
                  <p className="p-6 text-center text-xs text-muted-foreground">No endpoints match your filter.</p>
                ) : null}
              </div>
            </section>
          )}

          {section === 'webhooks' && (
            <section className="space-y-4">
              <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold">Signed Webhooks (DQR-Signature)</h2>
                  <button
                    type="button"
                    onClick={() => handleCopy('wh', WEBHOOK_SNIPPET)}
                    className="h-8 px-2.5 rounded-lg bg-surface-2 border border-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === 'wh' ? <Check className="w-3.5 h-3.5 text-brand" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === 'wh' ? 'Copied' : 'Copy verify helper'}</span>
                  </button>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Every webhook delivery includes <code className="font-mono text-foreground">DQR-Signature: t={'{unix}'},v1={'{hex}'}</code> computed over <code className="font-mono">{'${timestamp}.${rawBody}'}</code>. Rotating a signing secret keeps the previous secret valid for 24 hours so deployments never drop events.
                </p>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono uppercase text-muted-foreground font-semibold">
                      Zero-dependency Node.js (works everywhere)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('wh-raw', WEBHOOK_RAW_CRYPTO_SNIPPET)}
                      className="h-7 px-2 rounded-md bg-surface-2 border border-border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === 'wh-raw' ? <Check className="w-3 h-3 text-brand" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedId === 'wh-raw' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <pre className="rounded-lg bg-surface-2 border border-border p-3.5 text-xs font-mono overflow-x-auto">
                    {WEBHOOK_RAW_CRYPTO_SNIPPET}
                  </pre>
                </div>
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono uppercase text-muted-foreground font-semibold">
                      Using @dynamicqr/sdk (npm install @dynamicqr/sdk)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('wh-sdk', WEBHOOK_SNIPPET)}
                      className="h-7 px-2 rounded-md bg-surface-2 border border-border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === 'wh-sdk' ? <Check className="w-3 h-3 text-brand" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedId === 'wh-sdk' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <pre className="rounded-lg bg-surface-2 border border-border p-3.5 text-xs font-mono overflow-x-auto">
                    {WEBHOOK_SNIPPET}
                  </pre>
                </div>
              </div>

              <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                <h3 className="text-sm font-bold">Event Catalog</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border font-mono uppercase text-muted-foreground">
                        <th className="py-2 pr-4">Event</th>
                        <th className="py-2">Triggered When</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {WEBHOOK_EVENTS.map(([ev, desc]) => (
                        <tr key={ev}>
                          <td className="py-2 pr-4 font-mono text-brand font-semibold whitespace-nowrap">{ev}</td>
                          <td className="py-2 text-muted-foreground">{desc}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {section === 'mcp' && (
            <section id="mcp" className="space-y-4">
              <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-3">
                <h2 className="text-base font-bold">Remote MCP Quickstart (POST /api/mcp)</h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Connect <strong>Antigravity</strong>, <strong>ChatGPT</strong>, <strong>Claude</strong>, or <strong>Cursor</strong> directly to DynamicQR over Streamable HTTP JSON-RPC 2.0 (<code className="font-mono">initialize</code>, <code className="font-mono">notifications/initialized</code>, <code className="font-mono">tools/list</code>, <code className="font-mono">tools/call</code>). Endpoint URL: <code className="font-mono text-foreground">{BASE_ORIGIN}/api/mcp</code>. Authenticate with a Bearer API key (<code className="font-mono">dqr_live_</code> / <code className="font-mono">dqr_test_</code>) or OAuth 2.0 token (<code className="font-mono">dqr_oat_</code>).
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[
                    ['Free', '20 / day'],
                    ['Pro', '100 / day'],
                    ['Plus', '500 / day'],
                    ['Ultra', '2,000 / day'],
                  ].map(([plan, cap]) => (
                    <div key={plan} className="rounded-lg bg-surface-2 border border-border p-2.5 text-center">
                      <p className="text-[10px] font-mono uppercase text-muted-foreground">{plan}</p>
                      <p className="text-sm font-bold text-brand">{cap}</p>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href="/integrations?connect=mcp"
                    className="h-8 px-3 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <span>Open Guided MCP Connect Sheet</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                  <a
                    href="/docs/skill.md?download=1"
                    className="h-8 px-3 rounded-lg bg-surface-2 border border-border text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <span>Download SKILL.md</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopy('mcp-url', `${BASE_ORIGIN}/api/mcp`)}
                    className="h-8 px-3 rounded-lg bg-surface-2 border border-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedId === 'mcp-url' ? <Check className="w-3.5 h-3.5 text-brand" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === 'mcp-url' ? 'Copied MCP URL' : 'Copy MCP URL'}</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">Client Setup Guides</h3>
                  <div
                    role="tablist"
                    aria-label="MCP client setup guides"
                    className="flex flex-wrap items-center gap-0.5 bg-surface-2 p-0.5 rounded-lg border border-border"
                  >
                    {([['antigravity', 'Antigravity'], ['claude', 'Claude'], ['chatgpt', 'ChatGPT'], ['cursor', 'Cursor']] as const).map(([id, label]) => (
                      <button
                        key={id}
                        id={`mcp-tab-${id}`}
                        type="button"
                        role="tab"
                        aria-selected={mcpClient === id}
                        aria-pressed={mcpClient === id}
                        aria-controls={`mcp-panel-${id}`}
                        onClick={() => setMcpClient(id)}
                        className={`h-7 px-2.5 rounded-md text-xs font-semibold cursor-pointer ${
                          mcpClient === id ? 'bg-brand text-brand-foreground' : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div
                  id={`mcp-panel-${mcpClient}`}
                  role="tabpanel"
                  aria-labelledby={`mcp-tab-${mcpClient}`}
                >
                {mcpClient === 'antigravity' && (
                  <ol className="list-decimal pl-5 space-y-1.5 text-xs text-muted-foreground leading-relaxed">
                    <li>Open <code className="font-mono text-foreground">~/.gemini/config/mcp_config.json</code> and add <code className="font-mono text-foreground">&quot;dynamicqr&quot;: &#123; &quot;url&quot;: &quot;{BASE_ORIGIN}/api/mcp&quot;, &quot;headers&quot;: &#123; &quot;Authorization&quot;: &quot;Bearer $&#123;DYNAMICQR_API_KEY&#125;&quot; &#125; &#125;</code>.</li>
                    <li>Save <a href="/docs/skill.md?download=1" className="underline text-foreground font-mono">SKILL.md</a> into <code className="font-mono text-foreground">.agents/skills/dynamicqr/SKILL.md</code> (workspace) or <code className="font-mono text-foreground">~/.gemini/config/skills/dynamicqr/SKILL.md</code> (global).</li>
                    <li>Reload the session and verify all 8 tools under <strong>Additional Options (...) → MCP Servers</strong>.</li>
                    <li>Start with a <code className="font-mono">dqr_test_</code> sandbox key and call <code className="font-mono">get_usage</code> or <code className="font-mono">validate_url</code>.</li>
                  </ol>
                )}
                {mcpClient === 'claude' && (
                  <ol className="list-decimal pl-5 space-y-1.5 text-xs text-muted-foreground leading-relaxed">
                    <li>Open <strong>Claude Desktop → Settings → Connectors</strong> (or edit <code className="font-mono text-foreground">claude_desktop_config.json</code>).</li>
                    <li>Add the remote MCP server URL <code className="font-mono text-foreground">{BASE_ORIGIN}/api/mcp</code>.</li>
                    <li>Pass your Bearer API key (<code className="font-mono">dqr_live_...</code> or <code className="font-mono">dqr_test_...</code>) in the <code className="font-mono">Authorization</code> header or complete OAuth 2.0 consent.</li>
                    <li>Restart Claude and ask: <em>&quot;List my active DynamicQR links and evaluate QR scannability.&quot;</em></li>
                  </ol>
                )}
                {mcpClient === 'chatgpt' && (
                  <ol className="list-decimal pl-5 space-y-1.5 text-xs text-muted-foreground leading-relaxed">
                    <li>Open <strong>ChatGPT → Settings → Connected Apps / MCP Connectors</strong> (Developer Mode).</li>
                    <li>Click <strong>Add Server</strong> and paste <code className="font-mono text-foreground">{BASE_ORIGIN}/api/mcp</code> as the MCP endpoint URL.</li>
                    <li>Select <strong>OAuth 2.0</strong> or provide a Bearer token header (<code className="font-mono">Authorization: Bearer dqr_live_...</code>) scoped to your workspace.</li>
                    <li>Verify the 8 discovered DynamicQR tools, then run read or write tool calls within your plan&apos;s daily quota.</li>
                  </ol>
                )}
                {mcpClient === 'cursor' && (
                  <ol className="list-decimal pl-5 space-y-1.5 text-xs text-muted-foreground leading-relaxed">
                    <li>Create or edit <code className="font-mono text-foreground">.cursor/mcp.json</code> in your project root (or global Cursor MCP settings).</li>
                    <li>Paste the JSON snippet below pointing to <code className="font-mono text-foreground">{BASE_ORIGIN}/api/mcp</code>.</li>
                    <li>Use a <code className="font-mono">dqr_test_</code> sandbox key while developing locally to keep production metrics untouched.</li>
                    <li>Reload Cursor MCP tools and invoke <code className="font-mono">list_links</code> or <code className="font-mono">validate_url</code> directly in Agent chat.</li>
                  </ol>
                )}
                </div>
              </div>

              <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                <h3 className="text-sm font-bold">Available MCP Tools ({MCP_TOOLS_DOC.length})</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border font-mono uppercase text-muted-foreground">
                        <th className="py-2 pr-4">Tool</th>
                        <th className="py-2 pr-4">Access</th>
                        <th className="py-2">Description</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {MCP_TOOLS_DOC.map(([name, mode, desc]) => (
                        <tr key={name}>
                          <td className="py-2 pr-4 font-mono text-brand font-semibold whitespace-nowrap">{name}</td>
                          <td className="py-2 pr-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase font-semibold ${
                                mode === 'Write'
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                                  : 'bg-brand/15 text-brand'
                              }`}
                            >
                              {mode}
                            </span>
                          </td>
                          <td className="py-2 text-muted-foreground">{desc}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-3.5">
                <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold">Claude Desktop / Cursor config</h3>
                    <button
                      type="button"
                      onClick={() => handleCopy('mcp-json', MCP_CONFIG_SNIPPET)}
                      className="text-xs font-semibold text-brand cursor-pointer"
                    >
                      {copiedId === 'mcp-json' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="rounded-lg bg-surface-2 border border-border p-3 text-[11px] font-mono overflow-x-auto">{MCP_CONFIG_SNIPPET}</pre>
                </div>
                <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold">Raw JSON-RPC 2.0 call</h3>
                    <button
                      type="button"
                      onClick={() => handleCopy('mcp-curl', MCP_CURL_SNIPPET)}
                      className="text-xs font-semibold text-brand cursor-pointer"
                    >
                      {copiedId === 'mcp-curl' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="rounded-lg bg-surface-2 border border-border p-3 text-[11px] font-mono overflow-x-auto">{MCP_CURL_SNIPPET}</pre>
                </div>
              </div>
            </section>
          )}

          {section === 'errors' && (
            <section className="space-y-4">
              <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-3">
                <h2 className="text-base font-bold">RFC 9457 Error Codes (application/problem+json)</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border font-mono uppercase text-muted-foreground">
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
              </div>

              <div className="rounded-xl bg-surface-1 border border-border p-4 space-y-2.5">
                <h3 className="text-sm font-bold">Sample Error Payload</h3>
                <pre className="rounded-lg bg-surface-2 border border-border p-3.5 text-xs font-mono overflow-x-auto">{SAMPLE_PROBLEM_JSON}</pre>
                <p className="text-xs text-muted-foreground">
                  Rate-limited (<code className="font-mono">429</code>) responses include a <code className="font-mono">Retry-After</code> header indicating seconds to wait before retrying.
                </p>
              </div>
            </section>
          )}

          {section === 'changelog' && (
            <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-4">
              <h2 className="text-base font-bold">Platform &amp; API Changelog</h2>
              <div className="space-y-1.5 border-b border-border pb-3.5">
                <p className="font-mono text-xs text-brand font-bold">2026-12-25 · v1.3.0</p>
                <p className="text-xs font-semibold">Granular Engagement Metrics, Full Page CRUD Lifecycle &amp; Developer Portal Overhaul</p>
                <ul className="list-disc pl-5 text-xs text-muted-foreground space-y-1">
                  <li>Added 10-dimension engagement metrics APIs for individual links and whole workspaces (<code className="font-mono">summary</code>, <code className="font-mono">daily</code>, <code className="font-mono">countries</code>, <code className="font-mono">cities</code>, <code className="font-mono">devices</code>, <code className="font-mono">os</code>, <code className="font-mono">browsers</code>, <code className="font-mono">referrers</code>, <code className="font-mono">referring_domains</code>, <code className="font-mono">hours</code>) with automatic geo-label decoding.</li>
                  <li>Shipped single-page REST v1 lifecycle (<code className="font-mono">GET / PATCH / DELETE /api/v1/pages/{'{id}'}</code>) with reserved-slug enforcement and draft/live <code className="font-mono">is_edited</code> tracking.</li>
                  <li>Expanded developer portal with SDKs &amp; OpenAPI codegen commands (Go, Python, Java, TypeScript), Sandbox vs Production comparison guide, and ChatGPT/Claude/Cursor MCP quickstarts.</li>
                </ul>
              </div>
              <div className="space-y-1.5 border-b border-border pb-3.5">
                <p className="font-mono text-xs text-brand font-bold">2026-12-22 · v1.2.0</p>
                <p className="text-xs font-semibold">50 Visual Page Templates, Unified Workspace Shell &amp; Expanded API</p>
                <ul className="list-disc pl-5 text-xs text-muted-foreground space-y-1">
                  <li>Visual template gallery with 50 distinct page layouts, 18 live Looks, and redesigned Pages onboarding.</li>
                  <li>Persistent Workspace sidebar across Analytics, Pages, Integrations, and Settings with preserved scroll state.</li>
                  <li>Analytics Hub now defaults to 30 days, shows lifetime engagement counts, and merges live raw scans cleanly.</li>
                  <li>Added QR style validation, page publication &amp; trial extensions, write-only Wi-Fi creation, bulk import apply/undo, and webhook delivery logs.</li>
                </ul>
              </div>
              <div className="space-y-1.5 border-b border-border pb-3.5">
                <p className="font-mono text-xs text-brand font-bold">2026-12-18 · v1.1.0</p>
                <p className="text-xs font-semibold">Remote MCP Server, Signed Webhooks &amp; 18 Publish-Time Looks</p>
                <ul className="list-disc pl-5 text-xs text-muted-foreground space-y-1">
                  <li>Launched authenticated <code className="font-mono">POST /api/mcp</code> with 8 tools and per-plan daily write limits.</li>
                  <li>Added <code className="font-mono">DQR-Signature</code> HMAC-SHA256 webhooks with 24-hour secret rotation overlap.</li>
                  <li>Shipped 18 publish-time Looks across digital cards, business profiles, menus, and storefronts.</li>
                </ul>
              </div>
              <div className="space-y-1.5">
                <p className="font-mono text-xs text-brand font-bold">2026-12-10 · v1.0.0</p>
                <p className="text-xs font-semibold">Initial REST v1 API Release</p>
                <ul className="list-disc pl-5 text-xs text-muted-foreground space-y-1">
                  <li>Core dynamic link CRUD, root-level Base62 shortcodes, conditional routing rules, and daily scan rollups.</li>
                  <li>RFC 9457 error formatting, bare integer ETag optimistic concurrency, and isolated sandbox API keys.</li>
                </ul>
              </div>
            </section>
          )}

          {/* Feedback footer */}
          <footer className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-2.5 text-xs text-muted-foreground">
            <span>{helpfulVote ? 'Thanks for your feedback.' : 'Was this page helpful?'}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setHelpfulVote('yes')}
                className={`h-8 px-2.5 rounded-lg border inline-flex items-center gap-1.5 cursor-pointer ${
                  helpfulVote === 'yes' ? 'bg-brand/15 border-brand text-brand font-semibold' : 'bg-surface-1 border-border'
                }`}
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                <span>Yes</span>
              </button>
              <button
                type="button"
                onClick={() => setHelpfulVote('no')}
                className={`h-8 px-2.5 rounded-lg border inline-flex items-center gap-1.5 cursor-pointer ${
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
