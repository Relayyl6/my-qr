'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Loader2, Play, RotateCcw } from 'lucide-react';
import { getMediaExample, isOperationPublic } from './openapiUtils';
import { renderJsonHighlighted } from './SchemaViewer';

interface TryItOutProps {
  spec: any;
  path: string;
  method: string;
  op: any;
  bearerToken: string;
}

const HTTP_STATUS_TEXT: Record<number, string> = {
  200: 'OK',
  201: 'Created',
  202: 'Accepted',
  204: 'No Content',
  400: 'Bad Request',
  401: 'Unauthorized',
  402: 'Payment Required',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  410: 'Gone',
  412: 'Precondition Failed',
  415: 'Unsupported Media Type',
  422: 'Unprocessable Entity',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
};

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
      if ((p.required || p.in === 'path') && p?.schema?.example !== undefined) {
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
  const [copiedRes, setCopiedRes] = useState<'idle' | 'ok' | 'fail'>('idle');
  const [svgPreviewUrl, setSvgPreviewUrl] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [result, setResult] = useState<{
    status: number;
    statusText: string;
    durationMs: number;
    contentType: string;
    headers: Array<[string, string]>;
    body: string;
    blob?: Blob;
    isJson: boolean;
    isBinary?: boolean;
    error?: string;
    requestUrl: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (result?.blob && result.contentType.startsWith('image/')) {
      const url = URL.createObjectURL(result.blob);
      setSvgPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    if (!result?.contentType?.includes('svg') || !result.body.trim().startsWith('<svg')) {
      setSvgPreviewUrl(null);
      return;
    }
    const blob = new Blob([result.body], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    setSvgPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [result]);

  const isPublic = isOperationPublic(spec, op);
  const bodyInputId = `try-body-${method}-${path.replace(/[^a-z0-9]/gi, '_')}`;

  const runRequest = async () => {
    abortRef.current?.abort();
    setResult(null);

    let resolvedPath = path;
    const query = new URLSearchParams();
    const headers: Record<string, string> = {};

    for (const p of parameters) {
      const val = (paramValues[`${p.in}:${p.name}`] || '').trim();
      if (p.in === 'path') {
        if (!val || val === '.' || val === '..') {
          setResult({
            status: 0,
            statusText: 'Missing Parameter',
            durationMs: 0,
            contentType: 'text/plain',
            headers: [],
            body: `Required path parameter "${p.name}" is empty or invalid.`,
            isJson: false,
            error: `Enter a valid value for path parameter "${p.name}" before sending.`,
            requestUrl: '',
          });
          return;
        }
        resolvedPath = resolvedPath.replace(`{${p.name}}`, encodeURIComponent(val));
      } else if (p.in === 'query' && val) {
        query.set(p.name, val);
      } else if (p.in === 'header' && val) {
        if (/[\r\n]/.test(val)) {
          setResult({
            status: 0,
            statusText: 'Invalid Header',
            durationMs: 0,
            contentType: 'text/plain',
            headers: [],
            body: `Header "${p.name}" cannot contain newline characters.`,
            isJson: false,
            error: `Remove line breaks from header "${p.name}".`,
            requestUrl: '',
          });
          return;
        }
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
    const controller = new AbortController();
    abortRef.current = controller;
    setSending(true);
    const started = performance.now();

    try {
      const res = await fetch(url, {
        method,
        headers,
        body: requestBody,
        cache: 'no-store',
        signal: controller.signal,
      });
      const durationMs = Math.round(performance.now() - started);
      const contentType = res.headers.get('content-type') || 'text/plain';
      const isBinary =
        (contentType.startsWith('image/') && !contentType.includes('svg')) ||
        contentType.includes('application/pdf') ||
        contentType.includes('application/postscript') ||
        contentType.includes('octet-stream');
      let blob: Blob | undefined;
      let formattedBody = '';
      let isJson = false;
      if (isBinary) {
        blob = await res.blob();
        formattedBody = `[Binary ${contentType} response — ${blob.size.toLocaleString()} bytes. Use Download${contentType.startsWith('image/') ? ' or preview above' : ''}.]`;
      } else {
        const rawText = await res.text();
        formattedBody = rawText;
        if (contentType.includes('json')) {
          try {
            formattedBody = JSON.stringify(JSON.parse(rawText), null, 2);
            isJson = true;
          } catch {
            formattedBody = rawText;
          }
        }
      }
      const interestingHeaders: Array<[string, string]> = [];
      for (const h of [
        'content-type',
        'content-disposition',
        'cache-control',
        'etag',
        'x-request-id',
        'x-dqr-payload',
        'x-dqr-scan-check',
        'retry-after',
      ]) {
        const val = res.headers.get(h);
        if (val) interestingHeaders.push([h, val]);
      }

      setResult({
        status: res.status,
        statusText: res.statusText || HTTP_STATUS_TEXT[res.status] || (res.ok ? 'OK' : 'Error'),
        durationMs,
        contentType,
        headers: interestingHeaders,
        body: formattedBody,
        blob,
        isJson,
        isBinary,
        requestUrl: url,
      });
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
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
      if (abortRef.current === controller) {
        abortRef.current = null;
        setSending(false);
      }
    }
  };

  const resetInputs = () => {
    const reset: Record<string, string> = {};
    for (const p of parameters) {
      const key = `${p.in}:${p.name}`;
      reset[key] =
        (p.required || p.in === 'path') && p?.schema?.example !== undefined
          ? String(p.schema.example)
          : p?.schema?.default !== undefined
          ? String(p.schema.default)
          : '';
    }
    setParamValues(reset);
    setBodyText(defaultBodyText);
    setResult(null);
  };

  const downloadResponse = () => {
    if (!result) return;
    const ext = result.contentType.includes('svg')
      ? 'svg'
      : result.contentType.includes('png')
      ? 'png'
      : result.contentType.includes('pdf')
      ? 'pdf'
      : result.contentType.includes('postscript')
      ? 'eps'
      : result.contentType.includes('vcard')
      ? 'vcf'
      : result.isJson
      ? 'json'
      : 'txt';
    const blob = result.blob || new Blob([result.body], { type: result.contentType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dynamicqr-response.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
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
            disabled={sending}
            onClick={resetInputs}
            className="h-7 px-2.5 rounded-lg border border-border bg-surface-2 hover:bg-surface-1 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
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
                    {(!p.required || !enums.includes(paramValues[key] ?? '')) && (
                      <option value="">{p.required ? 'Select…' : '(omit)'}</option>
                    )}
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
            <label htmlFor={bodyInputId} className="text-[11px] font-mono text-muted-foreground">
              Request JSON Body
            </label>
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
            id={bodyInputId}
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
            <div className="flex items-center gap-1.5">
              {(result.contentType.includes('svg') || result.contentType.includes('vcard') || result.isBinary) && (
                <button
                  type="button"
                  onClick={downloadResponse}
                  className="h-6 px-2 rounded border border-border bg-white dark:bg-[#0D110E] text-[10.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>Download</span>
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(result.body);
                    setCopiedRes('ok');
                  } catch {
                    setCopiedRes('fail');
                  }
                  window.setTimeout(() => setCopiedRes('idle'), 1600);
                }}
                className="h-6 px-2 rounded border border-border bg-white dark:bg-[#0D110E] text-[10.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedRes === 'ok' ? <Check className="w-3 h-3 text-[#007A52] dark:text-[#00E9A3]" /> : <Copy className="w-3 h-3" />}
                <span>{copiedRes === 'ok' ? 'Copied' : copiedRes === 'fail' ? 'Failed' : 'Copy'}</span>
              </button>
            </div>
          </div>

          {result.error && (
            <div className="px-3 py-2 border-b border-rose-500/20 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-[11.5px] font-medium">
              {result.error}
            </div>
          )}

          {result.headers.length > 0 && (
            <div className="px-3 py-1.5 border-b border-border/60 bg-white/60 dark:bg-[#0D110E]/60 flex flex-wrap gap-x-4 gap-y-1 text-[10.5px] font-mono">
              {result.headers.map(([k, v]) => (
                <span key={k} className="text-muted-foreground">
                  <strong className="text-foreground">{k}:</strong> {v}
                </span>
              ))}
            </div>
          )}

          {svgPreviewUrl && (
            <div className="p-4 border-b border-border/60 bg-white flex items-center justify-center">
              {/* Rendered via Blob URL inside <img> so arbitrary SVG script tags can never execute */}
              <img src={svgPreviewUrl} alt="Rendered QR code preview" className="w-40 h-40 object-contain" />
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
