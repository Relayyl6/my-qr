'use client';

import { useState } from 'react';
import { Check, Copy, Loader2, Play, RotateCcw } from 'lucide-react';
import { getMediaExample, isOperationPublic } from './openapiUtils';
import { renderJsonHighlighted } from './SchemaViewer';

interface TryItOutProps {
  spec: any;
  path: string;
  method: string;
  op: any;
  bearerToken: string;
}

export function OperationTryItOut({ spec, path, method, op, bearerToken }: TryItOutProps) {
  const parameters: any[] = Array.isArray(op?.parameters) ? op.parameters : [];
  const jsonMedia = op?.requestBody?.content?.['application/json'];
  const defaultBodyObj = jsonMedia ? getMediaExample(spec, jsonMedia) : undefined;
  const defaultBodyText =
    defaultBodyObj !== undefined && ['POST', 'PUT', 'PATCH'].includes(method)
      ? JSON.stringify(defaultBodyObj, null, 2)
      : '';

  const [paramValues, setParamValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const p of parameters) {
      const key = `${p.in}:${p.name}`;
      if (p?.schema?.example !== undefined) {
        initial[key] = String(p.schema.example);
      } else if (p?.schema?.default !== undefined) {
        initial[key] = String(p.schema.default);
      } else {
        initial[key] = '';
      }
    }
    return initial;
  });

  const [bodyText, setBodyText] = useState(defaultBodyText);
  const [sending, setSending] = useState(false);
  const [copiedRes, setCopiedRes] = useState(false);
  const [result, setResult] = useState<{
    status: number;
    statusText: string;
    durationMs: number;
    contentType: string;
    headers: Array<[string, string]>;
    body: string;
    isJson: boolean;
    error?: string;
    requestUrl: string;
  } | null>(null);

  const isPublic = isOperationPublic(spec, op);

  const runRequest = async () => {
    setSending(true);
    setResult(null);

    let resolvedPath = path;
    const query = new URLSearchParams();
    const headers: Record<string, string> = {};

    for (const p of parameters) {
      const val = (paramValues[`${p.in}:${p.name}`] || '').trim();
      if (p.in === 'path') {
        resolvedPath = resolvedPath.replace(`{${p.name}}`, encodeURIComponent(val || p.name));
      } else if (p.in === 'query' && val) {
        query.set(p.name, val);
      } else if (p.in === 'header' && val) {
        headers[p.name] = val;
      }
    }

    if (!isPublic && bearerToken.trim()) {
      headers.Authorization = `Bearer ${bearerToken.trim()}`;
    }

    let requestBody: string | undefined;
    if (['POST', 'PUT', 'PATCH'].includes(method) && bodyText.trim()) {
      try {
        JSON.parse(bodyText);
      } catch (err) {
        setSending(false);
        setResult({
          status: 0,
          statusText: 'Client JSON Error',
          durationMs: 0,
          contentType: 'text/plain',
          headers: [],
          body: err instanceof Error ? err.message : 'Request body is not valid JSON.',
          isJson: false,
          error: 'Fix the JSON syntax before sending.',
          requestUrl: '',
        });
        return;
      }
      headers['Content-Type'] = 'application/json';
      requestBody = bodyText;
    }

    const qs = query.toString();
    const url = `/api/v1${resolvedPath}${qs ? `?${qs}` : ''}`;
    const started = performance.now();

    try {
      const res = await fetch(url, {
        method,
        headers,
        body: requestBody,
        cache: 'no-store',
      });
      const durationMs = Math.round(performance.now() - started);
      const contentType = res.headers.get('content-type') || 'text/plain';
      const rawText = await res.text();
      let formattedBody = rawText;
      let isJson = false;
      if (contentType.includes('json')) {
        try {
          formattedBody = JSON.stringify(JSON.parse(rawText), null, 2);
          isJson = true;
        } catch {
          formattedBody = rawText;
        }
      }
      const interestingHeaders: Array<[string, string]> = [];
      for (const h of ['content-type', 'etag', 'x-request-id', 'x-dqr-payload', 'x-dqr-scan-check', 'retry-after']) {
        const val = res.headers.get(h);
        if (val) interestingHeaders.push([h, val]);
      }

      setResult({
        status: res.status,
        statusText: res.statusText || (res.ok ? 'OK' : 'Error'),
        durationMs,
        contentType,
        headers: interestingHeaders,
        body: formattedBody,
        isJson,
        requestUrl: url,
      });
    } catch (err) {
      setResult({
        status: 0,
        statusText: 'Network Error',
        durationMs: Math.round(performance.now() - started),
        contentType: 'text/plain',
        headers: [],
        body: err instanceof Error ? err.message : 'Request failed.',
        isJson: false,
        error: 'Could not reach the API endpoint.',
        requestUrl: url,
      });
    } finally {
      setSending(false);
    }
  };

  const resetInputs = () => {
    const reset: Record<string, string> = {};
    for (const p of parameters) {
      const key = `${p.in}:${p.name}`;
      reset[key] =
        p?.schema?.example !== undefined
          ? String(p.schema.example)
          : p?.schema?.default !== undefined
          ? String(p.schema.default)
          : '';
    }
    setParamValues(reset);
    setBodyText(defaultBodyText);
    setResult(null);
  };

  return (
    <div className="rounded-xl border border-[#007A52]/25 dark:border-[#00E9A3]/25 bg-white dark:bg-[#0D110E] p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10.5px] font-bold uppercase text-[#007A52] dark:text-[#00E9A3]">
            Live Request Console
          </span>
          {!isPublic && !bearerToken.trim() && (
            <span className="text-[10.5px] text-amber-600 dark:text-amber-400">
              No Bearer key set (uses active session cookie if signed in)
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={resetInputs}
            className="h-7 px-2.5 rounded-lg border border-border bg-surface-2 hover:bg-surface-1 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={runRequest}
            className="h-7 px-3 rounded-lg bg-[#007A52] dark:bg-[#00E9A3] text-white dark:text-[#05120C] text-[11px] font-semibold inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-60 cursor-pointer"
          >
            {sending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3 fill-current" />}
            <span>{sending ? 'Sending…' : 'Send Request'}</span>
          </button>
        </div>
      </div>

      {parameters.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {parameters.map((p) => {
            const key = `${p.in}:${p.name}`;
            const enums: string[] | undefined = Array.isArray(p?.schema?.enum) ? p.schema.enum : undefined;
            return (
              <label key={key} className="space-y-1 block">
                <div className="flex items-center gap-1.5 text-[11px]">
                  <code className="font-mono font-semibold text-foreground">{p.name}</code>
                  <span className="font-mono text-[9.5px] uppercase px-1 py-0.5 rounded bg-surface-2 text-muted-foreground">
                    {p.in}
                  </span>
                  {p.required && <span className="text-rose-500 font-bold">*</span>}
                </div>
                {enums ? (
                  <select
                    value={paramValues[key] ?? ''}
                    onChange={(e) => setParamValues((prev) => ({ ...prev, [key]: e.target.value }))}
                    className="w-full h-8 rounded-lg border border-border bg-[#F7F8F5] dark:bg-[#080B09] px-2.5 text-xs font-mono"
                  >
                    {!p.required && <option value="">(omit)</option>}
                    {enums.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={paramValues[key] ?? ''}
                    onChange={(e) => setParamValues((prev) => ({ ...prev, [key]: e.target.value }))}
                    placeholder={p?.schema?.example !== undefined ? String(p.schema.example) : p.description || p.name}
                    className="w-full h-8 rounded-lg border border-border bg-[#F7F8F5] dark:bg-[#080B09] px-2.5 text-xs font-mono"
                  />
                )}
              </label>
            );
          })}
        </div>
      )}

      {jsonMedia && ['POST', 'PUT', 'PATCH'].includes(method) && (
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-muted-foreground">Request JSON Body</span>
            <button
              type="button"
              onClick={() => {
                try {
                  setBodyText(JSON.stringify(JSON.parse(bodyText), null, 2));
                } catch {
                  // leave as is if invalid JSON
                }
              }}
              className="text-[10.5px] font-mono text-[#007A52] dark:text-[#00E9A3] hover:underline cursor-pointer"
            >
              Prettify JSON
            </button>
          </div>
          <textarea
            value={bodyText}
            onChange={(e) => setBodyText(e.target.value)}
            rows={Math.min(12, Math.max(5, bodyText.split('\n').length + 1))}
            spellCheck={false}
            className="w-full rounded-lg border border-border bg-[#F7F8F5] dark:bg-[#080B09] p-2.5 font-mono text-[11.5px] leading-5 resize-y"
          />
        </div>
      )}

      {result && (
        <div className="rounded-lg border border-border overflow-hidden">
          <div className="px-3 py-2 bg-surface-2 border-b border-border flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded font-mono font-bold ${
                  result.status >= 200 && result.status < 300
                    ? 'bg-[#007A52]/15 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3]'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                }`}
              >
                {result.status || 'ERR'} {result.statusText}
              </span>
              <span className="font-mono text-muted-foreground">{result.durationMs} ms</span>
              {result.requestUrl && (
                <code className="font-mono text-[10.5px] text-muted-foreground truncate max-w-[260px] sm:max-w-md">
                  {method} {result.requestUrl}
                </code>
              )}
            </div>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(result.body);
                  setCopiedRes(true);
                  window.setTimeout(() => setCopiedRes(false), 1600);
                } catch {}
              }}
              className="h-6 px-2 rounded border border-border bg-white dark:bg-[#0D110E] text-[10.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedRes ? <Check className="w-3 h-3 text-[#007A52] dark:text-[#00E9A3]" /> : <Copy className="w-3 h-3" />}
              <span>{copiedRes ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          {result.headers.length > 0 && (
            <div className="px-3 py-1.5 border-b border-border/60 bg-white/60 dark:bg-[#0D110E]/60 flex flex-wrap gap-x-4 gap-y-1 text-[10.5px] font-mono">
              {result.headers.map(([k, v]) => (
                <span key={k} className="text-muted-foreground">
                  <strong className="text-foreground">{k}:</strong> {v}
                </span>
              ))}
            </div>
          )}

          <pre className="p-3 bg-white dark:bg-[#080B09] font-mono text-[11.5px] overflow-x-auto max-h-80">
            {result.isJson ? renderJsonHighlighted(result.body) : result.body || '(empty response body)'}
          </pre>
        </div>
      )}
    </div>
  );
}
