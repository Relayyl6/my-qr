'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileJson,
  Globe,
  Loader2,
  Lock,
  LockOpen,
  Play,
  Search,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  buildCurlCommand,
  buildExampleFromSchema,
  buildPostmanCollection,
  formatSchemaType,
  getMediaExample,
  isOperationPublic,
} from '@/components/docs/openapiUtils';
import { SchemaViewer, renderJsonHighlighted } from '@/components/docs/SchemaViewer';
import { OperationTryItOut } from '@/components/docs/OperationTryItOut';

interface FlatOperation {
  key: string;
  tag: string;
  path: string;
  method: string;
  summary: string;
  description: string;
  operationId?: string;
  requiredScopes: string[];
  isPublic: boolean;
  parameters: any[];
  requestBody?: any;
  responses: Record<string, any>;
  raw: any;
}

const METHOD_STYLES: Record<string, string> = {
  GET: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/25',
  POST: 'bg-[#007A52]/15 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] border-[#007A52]/25 dark:border-[#00E9A3]/30',
  PUT: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25',
  PATCH: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/25',
  DELETE: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25',
};

const STORAGE_KEY = 'dqr_spec_bearer_token';

function CopyButton({
  copyKey,
  text,
  copiedKey,
  onCopy,
  label = 'Copy',
  copiedLabel = 'Copied',
  className = '',
}: {
  copyKey: string;
  text: string;
  copiedKey: string | null;
  onCopy: (k: string, t: string) => void;
  label?: string;
  copiedLabel?: string;
  className?: string;
}) {
  const isCopied = copiedKey === copyKey;
  return (
    <button
      type="button"
      onClick={() => onCopy(copyKey, text)}
      className={`h-7 px-2.5 rounded-md border border-border bg-white dark:bg-[#0D110E] hover:bg-surface-2 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0 ${className}`}
    >
      {isCopied ? <Check className="w-3 h-3 text-[#007A52] dark:text-[#00E9A3]" /> : <Copy className="w-3 h-3" />}
      <span>{isCopied ? copiedLabel : label}</span>
    </button>
  );
}

function PayloadBlock({
  spec,
  mediaMap,
  idPrefix,
  defaultView = 'example',
  copiedKey,
  onCopy,
  title,
  badge,
}: {
  spec: any;
  mediaMap: Record<string, any>;
  idPrefix: string;
  defaultView?: 'example' | 'schema';
  copiedKey: string | null;
  onCopy: (k: string, t: string) => void;
  title?: string;
  badge?: string;
}) {
  const mediaTypes = Object.keys(mediaMap || {});
  const [mediaType, setMediaType] = useState(mediaTypes[0] || 'application/json');
  const [view, setView] = useState<'example' | 'schema'>(defaultView);

  if (mediaTypes.length === 0) return null;
  const activeMedia = mediaMap[mediaType] || mediaMap[mediaTypes[0]];
  const exampleObj = getMediaExample(spec, activeMedia);
  const isJsonLike = mediaType.includes('json');
  const exampleText =
    exampleObj === undefined
      ? ''
      : typeof exampleObj === 'string'
      ? exampleObj
      : JSON.stringify(exampleObj, null, 2);

  return (
    <div className="rounded-lg border border-border bg-white dark:bg-[#0D110E] overflow-hidden">
      <div className="px-3 py-2 border-b border-border bg-surface-2/60 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {title && (
            <span className="font-mono text-[10.5px] font-semibold uppercase text-muted-foreground">
              {title}
            </span>
          )}
          {badge && (
            <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 font-mono text-[9.5px] font-semibold uppercase">
              {badge}
            </span>
          )}
          {mediaTypes.length > 1 ? (
            <select
              value={mediaType}
              onChange={(e) => setMediaType(e.target.value)}
              className="h-6 rounded border border-border bg-white dark:bg-[#080B09] px-1.5 font-mono text-[10.5px]"
              aria-label="Content type"
            >
              {mediaTypes.map((mt) => (
                <option key={mt} value={mt}>
                  {mt}
                </option>
              ))}
            </select>
          ) : (
            <code className="px-1.5 py-0.5 rounded bg-white dark:bg-[#080B09] border border-border font-mono text-[10.5px] text-foreground">
              {mediaType}
            </code>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex p-0.5 rounded-md bg-white dark:bg-[#080B09] border border-border text-[10.5px]">
            <button
              type="button"
              onClick={() => setView('example')}
              className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                view === 'example'
                  ? 'bg-[#11140F] dark:bg-[#00E9A3] text-white dark:text-[#05120C]'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Example
            </button>
            <button
              type="button"
              onClick={() => setView('schema')}
              className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                view === 'schema'
                  ? 'bg-[#11140F] dark:bg-[#00E9A3] text-white dark:text-[#05120C]'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Schema
            </button>
          </div>
          {view === 'example' && exampleText && (
            <CopyButton
              copyKey={`${idPrefix}:${mediaType}`}
              text={exampleText}
              copiedKey={copiedKey}
              onCopy={onCopy}
              label="Copy"
            />
          )}
        </div>
      </div>

      {view === 'example' ? (
        exampleText ? (
          <pre className="p-3 font-mono text-[11.5px] overflow-x-auto max-h-80 bg-white dark:bg-[#080B09]">
            {isJsonLike ? renderJsonHighlighted(exampleText) : exampleText}
          </pre>
        ) : (
          <p className="p-3 text-xs text-muted-foreground">No example payload provided.</p>
        )
      ) : (
        <div className="max-h-96 overflow-y-auto">
          <SchemaViewer spec={spec} schema={activeMedia?.schema} />
        </div>
      )}
    </div>
  );
}

function ResponseRow({
  code,
  response,
  spec,
  opKey,
  defaultOpen,
  copiedKey,
  onCopy,
}: {
  code: string;
  response: any;
  spec: any;
  opKey: string;
  defaultOpen: boolean;
  copiedKey: string | null;
  onCopy: (k: string, t: string) => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const statusNum = Number(code);
  const isError = statusNum >= 400;
  const hasContent = Boolean(response?.content && Object.keys(response.content).length > 0);
  const headerEntries = Object.entries<any>(response?.headers || {});

  return (
    <div
      className={`rounded-lg border overflow-hidden ${
        isError
          ? 'border-rose-500/20 bg-rose-500/[0.02]'
          : 'border-[#007A52]/20 dark:border-[#00E9A3]/20 bg-[#007A52]/[0.02] dark:bg-[#00E9A3]/[0.02]'
      }`}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.03] cursor-pointer"
        aria-expanded={open}
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span
            className={`px-2 py-0.5 rounded font-mono text-[11px] font-bold shrink-0 ${
              isError
                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                : 'bg-[#007A52]/15 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3]'
            }`}
          >
            {code}
          </span>
          <span className="text-xs text-foreground/90 font-medium">
            {response?.description || 'Response'}
          </span>
          {hasContent && (
            <span className="font-mono text-[10px] text-muted-foreground hidden sm:inline">
              {Object.keys(response.content).join(', ')}
            </span>
          )}
        </div>
        <ChevronDown
          className={`w-3.5 h-3.5 text-muted-foreground shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="border-t border-border/70 p-3 space-y-2.5 bg-[#F7F8F5]/60 dark:bg-[#090C0A]">
          {headerEntries.length > 0 && (
            <div className="rounded-lg border border-border bg-white dark:bg-[#0D110E] overflow-hidden">
              <div className="px-3 py-1.5 border-b border-border bg-surface-2/60 font-mono text-[10px] uppercase font-semibold text-muted-foreground">
                Response Headers
              </div>
              <div className="divide-y divide-border/70 text-[11.5px]">
                {headerEntries.map(([hName, hSpec]) => (
                  <div key={hName} className="px-3 py-1.5 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
                    <code className="font-mono font-semibold text-foreground sm:w-44 shrink-0">{hName}</code>
                    <span className="font-mono text-[10.5px] text-[#007A52] dark:text-[#00E9A3] shrink-0">
                      {formatSchemaType(hSpec?.schema)}
                    </span>
                    <span className="text-muted-foreground flex-1">{hSpec?.description}</span>
                    {hSpec?.schema?.example !== undefined && (
                      <code className="font-mono text-[10.5px] text-muted-foreground shrink-0">
                        e.g. {String(hSpec.schema.example)}
                      </code>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {hasContent ? (
            <PayloadBlock
              spec={spec}
              mediaMap={response.content}
              idPrefix={`${opKey}:res:${code}`}
              defaultView={isError ? 'example' : 'example'}
              copiedKey={copiedKey}
              onCopy={onCopy}
            />
          ) : (
            <p className="text-xs text-muted-foreground">No response body schema documented.</p>
          )}
        </div>
      )}
    </div>
  );
}

function SchemaCard({
  name,
  schema,
  spec,
  copiedKey,
  onCopy,
}: {
  name: string;
  schema: any;
  spec: any;
  copiedKey: string | null;
  onCopy: (k: string, t: string) => void;
}) {
  const [view, setView] = useState<'schema' | 'example'>('schema');
  const exampleText = useMemo(() => {
    const obj = buildExampleFromSchema(spec, schema);
    return JSON.stringify(obj, null, 2);
  }, [spec, schema]);

  return (
    <div className="rounded-xl border border-border bg-white dark:bg-[#0D110E] overflow-hidden flex flex-col">
      <div className="px-4 py-3 border-b border-border bg-surface-2/50 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <code className="text-sm font-mono font-bold text-[#007A52] dark:text-[#00E9A3]">
              {name}
            </code>
            <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-white dark:bg-[#080B09] border border-border text-muted-foreground">
              {formatSchemaType(schema)}
            </span>
          </div>
          {schema?.description && (
            <p className="text-[11.5px] text-muted-foreground mt-0.5 line-clamp-2">
              {schema.description}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="inline-flex p-0.5 rounded-md bg-white dark:bg-[#080B09] border border-border text-[10.5px]">
            <button
              type="button"
              onClick={() => setView('schema')}
              className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                view === 'schema'
                  ? 'bg-[#11140F] dark:bg-[#00E9A3] text-white dark:text-[#05120C]'
                  : 'text-muted-foreground'
              }`}
            >
              Schema
            </button>
            <button
              type="button"
              onClick={() => setView('example')}
              className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                view === 'example'
                  ? 'bg-[#11140F] dark:bg-[#00E9A3] text-white dark:text-[#05120C]'
                  : 'text-muted-foreground'
              }`}
            >
              Example
            </button>
          </div>
          <CopyButton
            copyKey={`schema:${name}`}
            text={exampleText}
            copiedKey={copiedKey}
            onCopy={onCopy}
            label="JSON"
          />
        </div>
      </div>

      {view === 'schema' ? (
        <div className="max-h-96 overflow-y-auto">
          <SchemaViewer spec={spec} schema={schema} />
        </div>
      ) : (
        <pre className="p-3 font-mono text-[11.5px] overflow-x-auto max-h-96 bg-white dark:bg-[#080B09]">
          {renderJsonHighlighted(exampleText)}
        </pre>
      )}
    </div>
  );
}

export default function OpenApiSpecExplorerPage() {
  const [spec, setSpec] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'endpoints' | 'schemas' | 'json'>('endpoints');
  const [query, setQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [expandedOps, setExpandedOps] = useState<Record<string, boolean>>({});
  const [tryOpenOps, setTryOpenOps] = useState<Record<string, boolean>>({});
  const [collapsedTags, setCollapsedTags] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [bearerToken, setBearerToken] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authDraft, setAuthDraft] = useState('');
  const [showToken, setShowToken] = useState(false);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(STORAGE_KEY) || '';
      if (saved) {
        setBearerToken(saved);
        setAuthDraft(saved);
      }
    } catch {}
  }, []);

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

  const downloadPostman = () => {
    if (!spec) return;
    const collection = buildPostmanCollection(spec);
    const blob = new Blob([JSON.stringify(collection, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dynamicqr-api-v${spec?.info?.version || '1.3.0'}.postman_collection.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const saveToken = () => {
    const clean = authDraft.trim();
    setBearerToken(clean);
    try {
      if (clean) window.sessionStorage.setItem(STORAGE_KEY, clean);
      else window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {}
    setAuthModalOpen(false);
  };

  const clearToken = () => {
    setBearerToken('');
    setAuthDraft('');
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {}
  };

  const allOperations = useMemo<FlatOperation[]>(() => {
    if (!spec?.paths) return [];
    const list: FlatOperation[] = [];
    for (const [path, ops] of Object.entries<any>(spec.paths)) {
      for (const [m, meta] of Object.entries<any>(ops || {})) {
        const method = m.toUpperCase();
        if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(method)) continue;
        list.push({
          key: `${method}:${path}`,
          tag: Array.isArray(meta?.tags) && meta.tags[0] ? String(meta.tags[0]) : 'General',
          path,
          method,
          summary: String(meta?.summary || ''),
          description: String(meta?.description || ''),
          operationId: meta?.operationId,
          requiredScopes: Array.isArray(meta?.['x-required-scopes']) ? meta['x-required-scopes'] : [],
          isPublic: isOperationPublic(spec, meta),
          parameters: Array.isArray(meta?.parameters) ? meta.parameters : [],
          requestBody: meta?.requestBody,
          responses: meta?.responses || {},
          raw: meta,
        });
      }
    }
    return list;
  }, [spec]);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = allOperations.filter((op) => {
      if (methodFilter !== 'ALL' && op.method !== methodFilter) return false;
      if (!q) return true;
      return (
        op.path.toLowerCase().includes(q) ||
        op.summary.toLowerCase().includes(q) ||
        op.description.toLowerCase().includes(q) ||
        op.tag.toLowerCase().includes(q) ||
        (op.operationId || '').toLowerCase().includes(q)
      );
    });

    const tagOrder: string[] = Array.isArray(spec?.tags)
      ? spec.tags.map((t: any) => String(t.name))
      : [];
    const tagDesc = new Map<string, string>();
    if (Array.isArray(spec?.tags)) {
      for (const t of spec.tags) {
        tagDesc.set(String(t.name), String(t.description || ''));
      }
    }

    const grouped = new Map<string, FlatOperation[]>();
    for (const op of matched) {
      if (!grouped.has(op.tag)) grouped.set(op.tag, []);
      grouped.get(op.tag)!.push(op);
    }

    const orderedNames = [
      ...tagOrder.filter((n) => grouped.has(n)),
      ...Array.from(grouped.keys()).filter((n) => !tagOrder.includes(n)),
    ];

    return orderedNames.map((name) => ({
      name,
      description: tagDesc.get(name) || '',
      operations: grouped.get(name) || [],
    }));
  }, [allOperations, spec, query, methodFilter]);

  const schemas = useMemo(() => {
    const entries = Object.entries<any>(spec?.components?.schemas || {});
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      ([name, schema]) =>
        name.toLowerCase().includes(q) ||
        String(schema?.description || '').toLowerCase().includes(q) ||
        JSON.stringify(schema?.properties || {}).toLowerCase().includes(q)
    );
  }, [spec, query]);

  const formattedJson = useMemo(() => (spec ? JSON.stringify(spec, null, 2) : ''), [spec]);

  const toggleAllOps = (expand: boolean) => {
    if (!expand) {
      setExpandedOps({});
      return;
    }
    const next: Record<string, boolean> = {};
    for (const g of filteredGroups) {
      for (const op of g.operations) next[op.key] = true;
    }
    setCollapsedTags({});
    setExpandedOps(next);
  };

  return (
    <div className="min-h-screen bg-[#F7F8F5] dark:bg-[#080907] text-[#11140F] dark:text-[#EEF0EA] font-sans">
      <header className="sticky top-0 z-30 border-b border-border bg-[#F7F8F5]/90 dark:bg-[#080907]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <Link
              href="/docs#api-reference"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Docs</span>
            </Link>
            <span className="text-border hidden sm:inline">/</span>
            <div className="flex items-center gap-2 min-w-0">
              <FileJson className="w-4 h-4 text-[#007A52] dark:text-[#00E9A3] shrink-0" />
              <span className="text-xs sm:text-sm font-semibold truncate">API Explorer</span>
              {spec?.info?.version && (
                <span className="hidden md:inline-flex px-2 py-0.5 rounded-full bg-surface-2 border border-border text-[10.5px] font-mono text-muted-foreground">
                  v{spec.info.version}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              disabled={!spec}
              onClick={downloadPostman}
              className="h-8 px-2.5 rounded-lg border border-border bg-white dark:bg-[#0D110E] hover:bg-surface-2 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="Export Postman Collection v2.1"
            >
              <Send className="w-3 h-3 text-orange-500" />
              <span className="hidden md:inline">Postman</span>
            </button>
            <a
              href="/api/v1/openapi.json?raw=1"
              target="_blank"
              rel="noreferrer"
              className="h-8 px-2.5 rounded-lg border border-border bg-white dark:bg-[#0D110E] hover:bg-surface-2 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3 h-3" />
              <span className="hidden sm:inline">Raw JSON</span>
            </a>
            <a
              href="/api/v1/openapi.json?download=1"
              className="h-8 px-3 rounded-lg bg-[#007A52] dark:bg-[#00E9A3] text-white dark:text-[#05120C] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">OpenAPI</span>
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {loading ? (
          <div className="rounded-2xl border border-border bg-white dark:bg-[#0D110E] p-12 flex flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
            <Loader2 className="w-5 h-5 animate-spin text-[#007A52] dark:text-[#00E9A3]" />
            <span>Loading OpenAPI 3.1.0 specification…</span>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-destructive">
              Failed to load specification ({error})
            </p>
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
            {/* Overview Hero + Authorize Bar */}
            <div className="rounded-2xl border border-border bg-white dark:bg-[#0D110E] p-5 sm:p-7 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-2 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#007A52]/10 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] font-mono text-[10.5px] font-bold">
                      OpenAPI {spec.openapi}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-surface-2 border border-border font-mono text-[10.5px] text-muted-foreground">
                      v{spec.info?.version}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {Object.keys(spec.paths || {}).length} paths · {allOperations.length} operations ·{' '}
                      {Object.keys(spec.components?.schemas || {}).length} schemas
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                    {spec.info?.title}
                  </h1>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {spec.info?.description}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
                  <div className="rounded-xl border border-border bg-surface-2 px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-mono uppercase text-muted-foreground">Base URL</p>
                      <code className="text-xs font-mono font-semibold break-all">
                        {spec.servers?.[0]?.url}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText('server', spec.servers?.[0]?.url || '')}
                      className="p-1.5 rounded-lg hover:bg-surface-1 text-muted-foreground cursor-pointer shrink-0"
                      aria-label="Copy base URL"
                    >
                      {copiedKey === 'server' ? (
                        <Check className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setAuthDraft(bearerToken);
                      setAuthModalOpen(true);
                    }}
                    className={`h-10 px-4 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      bearerToken
                        ? 'border-[#007A52]/40 dark:border-[#00E9A3]/40 bg-[#007A52]/10 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3]'
                        : 'border-border bg-white dark:bg-[#080B09] hover:bg-surface-2 text-foreground'
                    }`}
                  >
                    {bearerToken ? (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>Authorized ({bearerToken.slice(0, 9)}…)</span>
                      </>
                    ) : (
                      <>
                        <LockOpen className="w-3.5 h-3.5" />
                        <span>Authorize (Bearer Key)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-border/70 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-2 border border-border">
                  <ShieldCheck className="w-3 h-3 text-[#007A52] dark:text-[#00E9A3]" />
                  RFC 9457 Errors (<code className="font-mono">application/problem+json</code>)
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-2 border border-border">
                  <Globe className="w-3 h-3 text-sky-500" />
                  Public routes omit <code className="font-mono">Authorization</code>
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-2 border border-border">
                  <Send className="w-3 h-3 text-orange-500" />
                  1-click Postman v2.1 export with prefilled bodies
                </span>
              </div>
            </div>

            {/* Tabs + Search + Controls */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div role="tablist" aria-label="API Explorer views" className="inline-flex items-center p-1 rounded-xl bg-surface-2 border border-border w-fit">
                  {[
                    { id: 'endpoints', label: `Endpoints (${allOperations.length})` },
                    { id: 'schemas', label: `Schemas (${Object.keys(spec.components?.schemas || {}).length})` },
                    { id: 'json', label: 'Raw Spec JSON' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      role="tab"
                      aria-selected={tab === item.id}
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

                {tab === 'endpoints' && (
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => toggleAllOps(true)}
                      className="h-8 px-2.5 rounded-lg border border-border bg-white dark:bg-[#0D110E] hover:bg-surface-2 font-medium cursor-pointer"
                    >
                      Expand all
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleAllOps(false)}
                      className="h-8 px-2.5 rounded-lg border border-border bg-white dark:bg-[#0D110E] hover:bg-surface-2 font-medium cursor-pointer"
                    >
                      Collapse all
                    </button>
                  </div>
                )}
              </div>

              {tab !== 'json' && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 lg:max-w-xl">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={
                        tab === 'endpoints'
                          ? 'Search paths, tags, operationId, or descriptions…'
                          : 'Search schema names or fields…'
                      }
                      className="w-full h-9 rounded-lg border border-border bg-white dark:bg-[#0D110E] pl-8 pr-3 text-xs"
                    />
                  </div>
                  {tab === 'endpoints' && (
                    <div className="flex items-center gap-1 overflow-x-auto">
                      {['ALL', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
                        <button
                          key={m}
                          type="button"
                          aria-pressed={methodFilter === m}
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

            {/* Endpoints Tab (Grouped by Tag) */}
            {tab === 'endpoints' && (
              <div className="space-y-5">
                {filteredGroups.map((group) => {
                  const tagCollapsed = Boolean(collapsedTags[group.name]);
                  return (
                    <section key={group.name} className="space-y-2.5">
                      <button
                        type="button"
                        aria-expanded={!tagCollapsed}
                        onClick={() =>
                          setCollapsedTags((prev) => ({ ...prev, [group.name]: !prev[group.name] }))
                        }
                        className="w-full flex items-center justify-between gap-3 py-1.5 px-1 border-b border-border text-left cursor-pointer group"
                      >
                        <div className="flex flex-wrap items-baseline gap-2 min-w-0">
                          <ChevronRight
                            className={`w-4 h-4 text-muted-foreground transition-transform self-center ${
                              tagCollapsed ? '' : 'rotate-90'
                            }`}
                          />
                          <h2 className="text-sm sm:text-base font-bold tracking-tight group-hover:text-[#007A52] dark:group-hover:text-[#00E9A3]">
                            {group.name}
                          </h2>
                          <span className="font-mono text-[10.5px] text-muted-foreground">
                            ({group.operations.length})
                          </span>
                          {group.description && (
                            <span className="text-xs text-muted-foreground hidden md:inline truncate">
                              — {group.description}
                            </span>
                          )}
                        </div>
                      </button>

                      {!tagCollapsed && (
                        <div className="space-y-2.5">
                          {group.operations.map((op) => {
                            const isOpen = Boolean(expandedOps[op.key]);
                            const isTryOpen = Boolean(tryOpenOps[op.key]);
                            const curlCmd = isOpen
                              ? buildCurlCommand({
                                  spec,
                                  baseUrl: spec.servers?.[0]?.url || 'https://my-qr-sandy.vercel.app/api/v1',
                                  path: op.path,
                                  method: op.method,
                                  op: op.raw,
                                  bearerToken,
                                })
                              : '';
                            const responseEntries = Object.entries<any>(op.responses).sort(
                              (a, b) => Number(a[0]) - Number(b[0])
                            );
                            const firstSuccessCode = responseEntries.find(([c]) => Number(c) < 400)?.[0];

                            return (
                              <div
                                key={op.key}
                                className="rounded-xl border border-border bg-white dark:bg-[#0D110E] overflow-hidden"
                              >
                                <button
                                  type="button"
                                  aria-expanded={isOpen}
                                  onClick={() =>
                                    setExpandedOps((prev) => ({ ...prev, [op.key]: !prev[op.key] }))
                                  }
                                  className="w-full p-3.5 sm:p-4 flex items-center justify-between gap-3 text-left hover:bg-surface-2/60 transition-colors cursor-pointer"
                                >
                                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                                    <span
                                      className={`px-2 py-0.5 rounded border font-mono font-bold text-[10.5px] w-16 text-center shrink-0 ${
                                        METHOD_STYLES[op.method] ||
                                        'bg-surface-2 text-foreground border-border'
                                      }`}
                                    >
                                      {op.method}
                                    </span>
                                    <code className="text-xs sm:text-[13px] font-mono font-semibold text-foreground break-all">
                                      /api/v1{op.path}
                                    </code>
                                    <span className="text-xs text-muted-foreground truncate hidden md:inline">
                                      {op.summary}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    {op.isPublic ? (
                                      <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20 font-mono text-[10px] font-semibold">
                                        <Globe className="w-2.5 h-2.5" />
                                        Public
                                      </span>
                                    ) : (
                                      <Lock
                                        className={`w-3.5 h-3.5 ${
                                          bearerToken
                                            ? 'text-[#007A52] dark:text-[#00E9A3]'
                                            : 'text-muted-foreground/70'
                                        }`}
                                        aria-label="Bearer auth required"
                                      />
                                    )}
                                    <ChevronDown
                                      className={`w-4 h-4 text-muted-foreground transition-transform ${
                                        isOpen ? 'rotate-180' : ''
                                      }`}
                                    />
                                  </div>
                                </button>

                                {isOpen && (
                                  <div className="border-t border-border bg-[#F7F8F5]/70 dark:bg-[#090C0A] p-4 sm:p-5 space-y-5 text-xs">
                                    {/* Description + Meta + Try It Out */}
                                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                      <div className="space-y-2 max-w-3xl">
                                        <p className="text-foreground/90 leading-relaxed text-[12.5px]">
                                          {op.description || op.summary}
                                        </p>
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          {op.isPublic ? (
                                            <span className="px-2 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20 font-mono text-[10.5px] font-semibold">
                                              No Auth Required
                                            </span>
                                          ) : (
                                            <span className="px-2 py-0.5 rounded bg-surface-2 border border-border font-mono text-[10.5px] text-foreground">
                                              Auth: Bearer Token
                                            </span>
                                          )}
                                          {op.requiredScopes.map((scope) => (
                                            <code
                                              key={scope}
                                              className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 font-mono text-[10.5px]"
                                            >
                                              scope: {scope}
                                            </code>
                                          ))}
                                          {op.operationId && (
                                            <code className="px-2 py-0.5 rounded bg-surface-2 border border-border font-mono text-[10.5px] text-muted-foreground">
                                              operationId: {op.operationId}
                                            </code>
                                          )}
                                        </div>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          setTryOpenOps((prev) => ({
                                            ...prev,
                                            [op.key]: !prev[op.key],
                                          }))
                                        }
                                        className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors ${
                                          isTryOpen
                                            ? 'bg-surface-2 border border-border text-foreground'
                                            : 'bg-[#007A52] dark:bg-[#00E9A3] text-white dark:text-[#05120C] hover:opacity-90'
                                        }`}
                                      >
                                        <Play className="w-3 h-3 fill-current" />
                                        <span>{isTryOpen ? 'Close Console' : 'Try it out'}</span>
                                      </button>
                                    </div>

                                    {isTryOpen && (
                                      <OperationTryItOut
                                        spec={spec}
                                        path={op.path}
                                        method={op.method}
                                        op={op.raw}
                                        bearerToken={bearerToken}
                                      />
                                    )}

                                    {/* cURL Snippet */}
                                    <div className="rounded-xl bg-[#11140F] text-[#EEF0EA] p-3.5 flex items-start justify-between gap-3">
                                      <pre className="min-w-0 flex-1 font-mono text-[11.5px] leading-5 overflow-x-auto whitespace-pre">
                                        {curlCmd}
                                      </pre>
                                      <button
                                        type="button"
                                        onClick={() => copyText(`curl:${op.key}`, curlCmd)}
                                        className="h-7 px-2.5 rounded bg-white/10 hover:bg-white/20 text-white text-[11px] font-medium shrink-0 inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        {copiedKey === `curl:${op.key}` ? (
                                          <Check className="w-3 h-3 text-[#00E9A3]" />
                                        ) : (
                                          <Copy className="w-3 h-3" />
                                        )}
                                        <span>{copiedKey === `curl:${op.key}` ? 'Copied' : 'cURL'}</span>
                                      </button>
                                    </div>

                                    {/* Parameters Table */}
                                    {op.parameters.length > 0 && (
                                      <div className="space-y-2">
                                        <h3 className="font-mono text-[10.5px] uppercase text-muted-foreground font-semibold">
                                          Parameters ({op.parameters.length})
                                        </h3>
                                        <div className="rounded-lg border border-border bg-white dark:bg-[#0D110E] overflow-x-auto">
                                          <table className="w-full text-left border-collapse text-xs">
                                            <thead>
                                              <tr className="border-b border-border bg-surface-2/60 font-mono text-[10px] uppercase text-muted-foreground">
                                                <th className="px-3 py-2 font-semibold">Name</th>
                                                <th className="px-3 py-2 font-semibold">Type & Constraints</th>
                                                <th className="px-3 py-2 font-semibold">Description</th>
                                              </tr>
                                            </thead>
                                            <tbody className="divide-y divide-border/70">
                                              {op.parameters.map((param) => (
                                                <tr key={`${param.in}:${param.name}`}>
                                                  <td className="px-3 py-2.5 align-top whitespace-nowrap">
                                                    <div className="flex items-center gap-1.5">
                                                      <code className="font-mono font-semibold text-foreground">
                                                        {param.name}
                                                      </code>
                                                      {param.required && (
                                                        <span className="text-rose-500 font-bold">*</span>
                                                      )}
                                                    </div>
                                                    <span className="text-[10px] font-mono uppercase text-muted-foreground">
                                                      in {param.in}
                                                    </span>
                                                  </td>
                                                  <td className="px-3 py-2.5 align-top">
                                                    <code className="font-mono text-[11px] font-semibold text-[#007A52] dark:text-[#00E9A3]">
                                                      {formatSchemaType(param.schema)}
                                                    </code>
                                                    {param.schema?.default !== undefined && (
                                                      <div className="font-mono text-[10px] text-muted-foreground mt-0.5">
                                                        default: {JSON.stringify(param.schema.default)}
                                                      </div>
                                                    )}
                                                    {param.schema?.minimum !== undefined && (
                                                      <div className="font-mono text-[10px] text-muted-foreground">
                                                        range: {param.schema.minimum}..{param.schema.maximum ?? '∞'}
                                                      </div>
                                                    )}
                                                    {Array.isArray(param.schema?.enum) && (
                                                      <div className="flex flex-wrap gap-1 mt-1">
                                                        {param.schema.enum.map((ev: string) => (
                                                          <code
                                                            key={ev}
                                                            className="px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 font-mono text-[10px]"
                                                          >
                                                            {ev}
                                                          </code>
                                                        ))}
                                                      </div>
                                                    )}
                                                  </td>
                                                  <td className="px-3 py-2.5 align-top text-muted-foreground leading-relaxed min-w-[200px]">
                                                    <p>{param.description || '—'}</p>
                                                    {param.schema?.example !== undefined && (
                                                      <code className="inline-block mt-1 px-1.5 py-0.5 rounded bg-surface-2 font-mono text-[10px] text-foreground">
                                                        example: {String(param.schema.example)}
                                                      </code>
                                                    )}
                                                  </td>
                                                </tr>
                                              ))}
                                            </tbody>
                                          </table>
                                        </div>
                                      </div>
                                    )}

                                    {/* Request Body */}
                                    {op.requestBody?.content && (
                                      <div className="space-y-2">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <h3 className="font-mono text-[10.5px] uppercase text-muted-foreground font-semibold">
                                            Request Body
                                          </h3>
                                          {op.requestBody.description && (
                                            <span className="text-[11px] text-muted-foreground">
                                              {op.requestBody.description}
                                            </span>
                                          )}
                                        </div>
                                        <PayloadBlock
                                          spec={spec}
                                          mediaMap={op.requestBody.content}
                                          idPrefix={`${op.key}:req`}
                                          defaultView="example"
                                          copiedKey={copiedKey}
                                          onCopy={copyText}
                                          badge={op.requestBody.required ? 'required' : 'optional'}
                                        />
                                      </div>
                                    )}

                                    {/* Responses */}
                                    {responseEntries.length > 0 && (
                                      <div className="space-y-2">
                                        <h3 className="font-mono text-[10.5px] uppercase text-muted-foreground font-semibold">
                                          Responses ({responseEntries.length})
                                        </h3>
                                        <div className="space-y-2">
                                          {responseEntries.map(([code, resSpec]) => (
                                            <ResponseRow
                                              key={code}
                                              code={code}
                                              response={resSpec}
                                              spec={spec}
                                              opKey={op.key}
                                              defaultOpen={code === firstSuccessCode}
                                              copiedKey={copiedKey}
                                              onCopy={copyText}
                                            />
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
                {filteredGroups.length === 0 && (
                  <p className="rounded-xl border border-border bg-white dark:bg-[#0D110E] p-8 text-center text-xs text-muted-foreground">
                    No endpoints match your filter.
                  </p>
                )}
              </div>
            )}

            {/* Schemas Tab */}
            {tab === 'schemas' && (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {schemas.map(([name, schema]) => (
                  <SchemaCard
                    key={name}
                    name={name}
                    schema={schema}
                    spec={spec}
                    copiedKey={copiedKey}
                    onCopy={copyText}
                  />
                ))}
                {schemas.length === 0 && (
                  <p className="rounded-xl border border-border bg-white dark:bg-[#0D110E] p-8 text-center text-xs text-muted-foreground xl:col-span-2">
                    No schemas match your filter.
                  </p>
                )}
              </div>
            )}

            {/* Syntax-Highlighted Raw JSON Tab */}
            {tab === 'json' && (
              <div className="rounded-2xl border border-border bg-white dark:bg-[#0D110E] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-border bg-surface-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-muted-foreground">
                    openapi.json · {(formattedJson.length / 1024).toFixed(1)} KB
                  </span>
                  <CopyButton
                    copyKey="full-json"
                    text={formattedJson}
                    copiedKey={copiedKey}
                    onCopy={copyText}
                    label="Copy all"
                    copiedLabel="Copied JSON"
                  />
                </div>
                <pre className="p-4 sm:p-5 text-[12px] font-mono overflow-x-auto max-h-[72vh] bg-white dark:bg-[#080B09]">
                  {renderJsonHighlighted(formattedJson)}
                </pre>
              </div>
            )}
          </>
        )}
      </main>

      {/* Authorize Bearer Key Modal */}
      {authModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
          onClick={() => setAuthModalOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setAuthModalOpen(false);
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveToken();
            }}
            className="w-full max-w-md rounded-2xl border border-border bg-white dark:bg-[#0D110E] shadow-2xl p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="auth-modal-title" className="text-base font-bold">
                  Authorize API Explorer
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Paste a sandbox (<code className="font-mono">dqr_test_…</code>) or live (
                  <code className="font-mono">dqr_live_…</code>) key. Stored only in this browser tab’s
                  session storage.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-surface-2 text-muted-foreground cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="dqr-spec-bearer-input" className="text-[11px] font-mono uppercase text-muted-foreground font-semibold">
                Bearer Token
              </label>
              <div className="relative">
                <input
                  id="dqr-spec-bearer-input"
                  type={showToken ? 'text' : 'password'}
                  value={authDraft}
                  onChange={(e) => setAuthDraft(e.target.value)}
                  placeholder="dqr_test_..."
                  autoComplete="off"
                  autoFocus
                  className="w-full h-10 rounded-xl border border-border bg-[#F7F8F5] dark:bg-[#080B09] pl-3 pr-10 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((prev) => !prev)}
                  className="p-2 absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label={showToken ? 'Hide token' : 'Show token'}
                >
                  {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={clearToken}
                className="h-9 px-3 rounded-lg border border-border text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
              >
                Clear
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(false)}
                  className="h-9 px-3 rounded-lg border border-border text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-lg bg-[#007A52] dark:bg-[#00E9A3] text-white dark:text-[#05120C] text-xs font-semibold cursor-pointer hover:opacity-90"
                >
                  Save Token
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
