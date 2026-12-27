'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  Loader2,
  Search,
} from 'lucide-react';

interface SpecOperation {
  method: string;
  summary: string;
  operationId?: string;
  parameters?: Array<{
    name: string;
    in: string;
    required?: boolean;
    description?: string;
    schema?: any;
  }>;
  requestBody?: any;
  responses?: Record<string, { description?: string; content?: any }>;
}

interface SpecPathRow {
  path: string;
  operations: SpecOperation[];
}

const METHOD_STYLES: Record<string, string> = {
  GET: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25',
  POST: 'bg-[#007A52]/15 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] border-[#007A52]/25 dark:border-[#00E9A3]/30',
  PUT: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25',
  PATCH: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/25',
  DELETE: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25',
};

function renderJsonHighlighted(jsonText: string) {
  return jsonText.split('\n').map((line, idx) => {
    const keyMatch = line.match(/^(\s*)"([^"]+)":\s*(.*)$/);
    if (keyMatch) {
      const [, indent, key, rest] = keyMatch;
      const isStringVal = rest.startsWith('"');
      const isBoolOrNull = /^(true|false|null)/.test(rest);
      const isNumber = /^-?\d/.test(rest);
      const valClass = isStringVal
        ? 'text-[#007A52] dark:text-[#6EE7B7]'
        : isBoolOrNull
        ? 'text-purple-600 dark:text-purple-300'
        : isNumber
        ? 'text-amber-600 dark:text-amber-300'
        : 'text-foreground';
      return (
        <div key={idx} className="leading-5 hover:bg-white/[0.04] px-2 -mx-2 rounded">
          <span>{indent}</span>
          <span className="text-sky-700 dark:text-sky-300">&quot;{key}&quot;</span>
          <span className="text-muted-foreground">: </span>
          <span className={valClass}>{rest}</span>
        </div>
      );
    }
    return (
      <div key={idx} className="leading-5 hover:bg-white/[0.04] px-2 -mx-2 rounded text-muted-foreground">
        {line}
      </div>
    );
  });
}

export default function OpenApiSpecExplorerPage() {
  const [spec, setSpec] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'endpoints' | 'schemas' | 'json'>('endpoints');
  const [query, setQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadSpec = () => {
    setLoading(true);
    setError(null);
    fetch('/api/v1/openapi.json?raw=1', { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setSpec(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load OpenAPI spec');
        setLoading(false);
      });
  };

  useEffect(() => {
    loadSpec();
  }, []);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors gracefully
    }
  };

  const pathRows = useMemo<SpecPathRow[]>(() => {
    if (!spec?.paths) return [];
    const q = query.trim().toLowerCase();
    return Object.entries(spec.paths)
      .map(([path, ops]: [string, any]) => ({
        path,
        operations: Object.entries(ops)
          .map(([m, meta]: [string, any]) => ({
            method: m.toUpperCase(),
            summary: String(meta?.summary || ''),
            operationId: meta?.operationId,
            parameters: Array.isArray(meta?.parameters) ? meta.parameters : [],
            requestBody: meta?.requestBody,
            responses: meta?.responses,
          }))
          .filter((op) => methodFilter === 'ALL' || op.method === methodFilter),
      }))
      .filter(
        (row) =>
          row.operations.length > 0 &&
          (!q ||
            row.path.toLowerCase().includes(q) ||
            row.operations.some(
              (op) =>
                op.summary.toLowerCase().includes(q) ||
                (op.operationId || '').toLowerCase().includes(q)
            ))
      );
  }, [spec, query, methodFilter]);

  const schemas = useMemo(() => {
    const entries = Object.entries(spec?.components?.schemas || {});
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      ([name, schema]: [string, any]) =>
        name.toLowerCase().includes(q) ||
        JSON.stringify(schema?.properties || {}).toLowerCase().includes(q)
    );
  }, [spec, query]);

  const totalOps = useMemo(
    () =>
      Object.values(spec?.paths || {}).reduce<number>(
        (sum, ops: any) => sum + Object.keys(ops || {}).length,
        0
      ),
    [spec]
  );

  const formattedJson = useMemo(() => (spec ? JSON.stringify(spec, null, 2) : ''), [spec]);

  return (
    <div className="min-h-screen bg-[#F7F8F5] dark:bg-[#080907] text-[#11140F] dark:text-[#EEF0EA] font-sans">
      <header className="sticky top-0 z-30 border-b border-border bg-[#F7F8F5]/90 dark:bg-[#080907]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/docs#api-reference"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Docs</span>
            </Link>
            <span className="text-border">/</span>
            <div className="flex items-center gap-2 min-w-0">
              <FileJson className="w-4 h-4 text-[#007A52] dark:text-[#00E9A3] shrink-0" />
              <span className="text-xs sm:text-sm font-semibold truncate">
                OpenAPI Specification
              </span>
              {spec?.info?.version && (
                <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-surface-2 border border-border text-[10.5px] font-mono text-muted-foreground">
                  v{spec.info.version}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/api/v1/openapi.json?raw=1"
              target="_blank"
              rel="noreferrer"
              className="h-8 px-2.5 rounded-lg border border-border bg-surface-1 hover:bg-surface-2 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3 h-3" />
              <span className="hidden sm:inline">Raw JSON</span>
            </a>
            <a
              href="/api/v1/openapi.json?download=1"
              className="h-8 px-3 rounded-lg bg-[#007A52] dark:bg-[#00E9A3] text-white dark:text-[#05120C] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download</span>
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {loading ? (
          <div className="rounded-2xl border border-border bg-surface-1 p-12 flex flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
            <Loader2 className="w-5 h-5 animate-spin text-[#007A52] dark:text-[#00E9A3]" />
            <span>Loading OpenAPI 3.1.0 specification…</span>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-destructive">Failed to load specification ({error})</p>
            <button
              type="button"
              onClick={loadSpec}
              className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* Overview Hero */}
            <div className="rounded-2xl border border-border bg-white dark:bg-[#0D110E] p-5 sm:p-7 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#007A52]/10 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] font-mono text-[10.5px] font-bold">
                      OpenAPI {spec.openapi}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {Object.keys(spec.paths || {}).length} paths · {totalOps} operations · {Object.keys(spec.components?.schemas || {}).length} schemas
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                    {spec.info?.title}
                  </h1>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {spec.info?.description}
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-surface-2 px-3.5 py-2.5 flex items-center gap-2.5 shrink-0">
                  <div>
                    <p className="text-[10px] font-mono uppercase text-muted-foreground">Base URL</p>
                    <code className="text-xs font-mono font-semibold">{spec.servers?.[0]?.url}</code>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText('server', spec.servers?.[0]?.url || '')}
                    className="p-1.5 rounded-lg hover:bg-surface-1 text-muted-foreground cursor-pointer"
                    aria-label="Copy base URL"
                  >
                    {copiedKey === 'server' ? (
                      <Check className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Tabs + Search Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="inline-flex items-center p-1 rounded-xl bg-surface-2 border border-border w-fit">
                {[
                  { id: 'endpoints', label: `Endpoints (${totalOps})` },
                  { id: 'schemas', label: `Schemas (${Object.keys(spec.components?.schemas || {}).length})` },
                  { id: 'json', label: 'Formatted JSON' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id as 'endpoints' | 'schemas' | 'json')}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      tab === item.id
                        ? 'bg-[#11140F] dark:bg-[#00E9A3] text-white dark:text-[#05120C]'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {tab !== 'json' && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 md:max-w-lg">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={tab === 'endpoints' ? 'Search paths or summaries…' : 'Search schemas…'}
                      className="w-full h-9 rounded-lg border border-border bg-white dark:bg-[#0D110E] pl-8 pr-3 text-xs"
                    />
                  </div>
                  {tab === 'endpoints' && (
                    <div className="flex items-center gap-1 overflow-x-auto">
                      {['ALL', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMethodFilter(m)}
                          className={`h-8 px-2 rounded-lg text-[10.5px] font-mono font-bold border cursor-pointer shrink-0 ${
                            methodFilter === m
                              ? 'bg-[#007A52] dark:bg-[#00E9A3] text-white dark:text-[#05120C] border-transparent'
                              : 'bg-white dark:bg-[#0D110E] text-muted-foreground border-border'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Endpoints Tab */}
            {tab === 'endpoints' && (
              <div className="space-y-2.5">
                {pathRows.map((row) =>
                  row.operations.map((op) => {
                    const opKey = `${op.method}:${row.path}`;
                    const isOpen = expandedKey === opKey;
                    const curlCmd = `curl -X ${op.method} "${spec.servers?.[0]?.url}${row.path}" -H "Authorization: Bearer dqr_test_..."`;
                    return (
                      <div
                        key={opKey}
                        className="rounded-xl border border-border bg-white dark:bg-[#0D110E] overflow-hidden"
                      >
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setExpandedKey(isOpen ? null : opKey)}
                          className="w-full p-3.5 sm:p-4 flex items-center justify-between gap-3 text-left hover:bg-surface-2/60 transition-colors cursor-pointer"
                        >
                          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                            <span
                              className={`px-2 py-0.5 rounded border font-mono font-bold text-[10.5px] w-16 text-center shrink-0 ${
                                METHOD_STYLES[op.method] || 'bg-surface-2 text-foreground border-border'
                              }`}
                            >
                              {op.method}
                            </span>
                            <code className="text-xs sm:text-[13px] font-mono font-semibold text-foreground break-all">
                              /api/v1{row.path}
                            </code>
                            <span className="text-xs text-muted-foreground truncate hidden md:inline">
                              {op.summary}
                            </span>
                          </div>
                          <ChevronDown
                            className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {isOpen && (
                          <div className="border-t border-border bg-[#F7F8F5]/70 dark:bg-[#090C0A] p-4 sm:p-5 space-y-4 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-foreground/85 leading-relaxed">{op.summary}</p>
                              {op.operationId && (
                                <span className="font-mono text-[10.5px] px-2 py-0.5 rounded bg-surface-2 border border-border text-muted-foreground">
                                  operationId: {op.operationId}
                                </span>
                              )}
                            </div>

                            <div className="rounded-lg bg-[#11140F] text-[#EEF0EA] p-3 flex items-center justify-between gap-2">
                              <code className="font-mono text-[11.5px] overflow-x-auto whitespace-nowrap">
                                {curlCmd}
                              </code>
                              <button
                                type="button"
                                onClick={() => copyText(opKey, curlCmd)}
                                className="h-7 px-2.5 rounded bg-white/10 hover:bg-white/20 text-white text-[11px] font-medium shrink-0 inline-flex items-center gap-1 cursor-pointer"
                              >
                                {copiedKey === opKey ? <Check className="w-3 h-3 text-[#00E9A3]" /> : <Copy className="w-3 h-3" />}
                                <span>{copiedKey === opKey ? 'Copied' : 'cURL'}</span>
                              </button>
                            </div>

                            {op.parameters && op.parameters.length > 0 && (
                              <div className="space-y-1.5">
                                <h3 className="font-mono text-[10.5px] uppercase text-muted-foreground font-semibold">
                                  Parameters
                                </h3>
                                <div className="rounded-lg border border-border bg-white dark:bg-[#0D110E] divide-y divide-border">
                                  {op.parameters.map((param) => (
                                    <div key={`${param.in}:${param.name}`} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex items-center gap-2">
                                        <code className="font-mono font-semibold text-foreground">{param.name}</code>
                                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-surface-2 text-muted-foreground">
                                          {param.in}
                                        </span>
                                        {param.required && (
                                          <span className="text-[10px] font-mono uppercase text-rose-600 dark:text-rose-400 font-semibold">
                                            required
                                          </span>
                                        )}
                                      </div>
                                      <span className="text-muted-foreground">
                                        {param.description || param.schema?.type || 'string'}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {op.requestBody && (
                              <div className="space-y-1.5">
                                <h3 className="font-mono text-[10.5px] uppercase text-muted-foreground font-semibold">
                                  Request Body
                                </h3>
                                <pre className="rounded-lg border border-border bg-white dark:bg-[#0D110E] p-3 font-mono text-[11.5px] overflow-x-auto max-h-56">
                                  {JSON.stringify(op.requestBody, null, 2)}
                                </pre>
                              </div>
                            )}

                            {op.responses && (
                              <div className="space-y-1.5">
                                <h3 className="font-mono text-[10.5px] uppercase text-muted-foreground font-semibold">
                                  Responses
                                </h3>
                                <div className="flex flex-wrap gap-2">
                                  {Object.entries(op.responses).map(([code, r]) => (
                                    <span
                                      key={code}
                                      className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] ${
                                        Number(code) >= 400
                                          ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20'
                                          : 'bg-[#007A52]/10 dark:bg-[#00E9A3]/10 text-[#007A52] dark:text-[#00E9A3] border-[#007A52]/20 dark:border-[#00E9A3]/25'
                                      }`}
                                    >
                                      <strong>{code}</strong> · {r?.description || 'Response'}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
                {pathRows.length === 0 && (
                  <p className="rounded-xl border border-border bg-white dark:bg-[#0D110E] p-8 text-center text-xs text-muted-foreground">
                    No endpoints match your filter.
                  </p>
                )}
              </div>
            )}

            {/* Schemas Tab */}
            {tab === 'schemas' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {schemas.map(([name, schema]: [string, any]) => (
                  <div
                    key={name}
                    className="rounded-xl border border-border bg-white dark:bg-[#0D110E] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <code className="text-sm font-mono font-bold text-[#007A52] dark:text-[#00E9A3]">
                        {name}
                      </code>
                      <span className="text-[10.5px] font-mono uppercase text-muted-foreground">
                        {schema?.type || 'object'}
                      </span>
                    </div>
                    <div className="divide-y divide-border text-xs">
                      {Object.entries(schema?.properties || {}).map(([prop, meta]: [string, any]) => (
                        <div key={prop} className="py-1.5 flex items-baseline justify-between gap-3">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <code className="font-mono font-semibold text-foreground">{prop}</code>
                            {Array.isArray(schema?.required) && schema.required.includes(prop) && (
                              <span className="text-[9.5px] font-mono text-rose-500">*</span>
                            )}
                          </div>
                          <span className="font-mono text-[11px] text-muted-foreground shrink-0">
                            {meta?.type || (meta?.$ref ? meta.$ref.split('/').pop() : 'any')}
                            {meta?.format ? ` (${meta.format})` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Syntax-Highlighted Formatted JSON Tab */}
            {tab === 'json' && (
              <div className="rounded-2xl border border-border bg-white dark:bg-[#0D110E] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-border bg-surface-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-muted-foreground">
                    openapi.json · {(formattedJson.length / 1024).toFixed(1)} KB
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText('full-json', formattedJson)}
                    className="h-7 px-2.5 rounded-lg bg-white dark:bg-[#0D110E] border border-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedKey === 'full-json' ? (
                      <Check className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedKey === 'full-json' ? 'Copied JSON' : 'Copy all'}</span>
                  </button>
                </div>
                <pre className="p-4 sm:p-5 text-[12px] font-mono overflow-x-auto max-h-[72vh]">
                  {renderJsonHighlighted(formattedJson)}
                </pre>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
