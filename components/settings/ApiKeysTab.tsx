'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Copy, ExternalLink, X } from 'lucide-react';
import { API_KEY_SCOPE_OPTIONS, type ApiKeyRow } from './types';

export function ApiKeysTab({
  apiKeys,
  setApiKeys,
  apiLocked,
  liveKeysAllowed,
  canManageApiKeys,
  saving,
  setSaving,
  setError,
  showToast,
  copySecretText,
}: {
  apiKeys: ApiKeyRow[];
  setApiKeys: React.Dispatch<React.SetStateAction<ApiKeyRow[]>>;
  apiLocked: boolean;
  liveKeysAllowed: boolean;
  canManageApiKeys: boolean;
  saving: boolean;
  setSaving: (v: boolean) => void;
  setError: (msg: string | null) => void;
  showToast: (msg: string) => void;
  copySecretText: (text: string, msg: string) => Promise<void>;
}) {
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyEnv, setNewKeyEnv] = useState<'sandbox' | 'live'>('sandbox');
  const [newKeyScopes, setNewKeyScopes] = useState<string[]>([...API_KEY_SCOPE_OPTIONS]);
  const [freshKeyPlaintext, setFreshKeyPlaintext] = useState<string | null>(null);

  return (
    <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold">API Keys</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {apiLocked
              ? 'API keys are linked to your account on every plan. Individual scopes and features are enforced by the API response (403 entitlement_required) based on your tier.'
              : 'Issue environment-isolated sandbox or live keys for REST v1 and remote MCP.'}
          </p>
        </div>
        <Link
          href="/docs"
          className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium inline-flex items-center gap-1.5"
        >
          REST &amp; SDK docs <ExternalLink className="w-3 h-3" />
        </Link>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!newKeyName.trim()) return;
          setSaving(true);
          setError(null);
          try {
            const res = await fetch('/api/settings/api-keys', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: newKeyName.trim(),
                environment: liveKeysAllowed ? newKeyEnv : 'sandbox',
                scopes: newKeyScopes,
              }),
            });
            const d = await res.json().catch(() => ({}));
            if (!res.ok) {
              setError(d.detail || d.error || 'Could not create API key.');
            } else {
              setFreshKeyPlaintext(d.key?.plaintext || null);
              setNewKeyName('');
              const list = await fetch('/api/settings/api-keys')
                .then((r) => (r.ok ? r.json() : null))
                .catch(() => null);
              if (list?.keys) setApiKeys(list.keys);
              showToast('API key created. Copy it now — it is shown once.');
            }
          } catch {
            setError('Network error while creating API key.');
          } finally {
            setSaving(false);
          }
        }}
        className="space-y-2.5"
      >
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={newKeyName}
            disabled={!canManageApiKeys}
            onChange={(e) => setNewKeyName(e.target.value)}
            placeholder="Key name (e.g. CI Deploy Bot)"
            className="flex-1 h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs disabled:opacity-50"
          />
          <select
            value={liveKeysAllowed ? newKeyEnv : 'sandbox'}
            disabled={!canManageApiKeys}
            onChange={(e) => {
              const nextEnv = e.target.value as 'sandbox' | 'live';
              setNewKeyEnv(nextEnv);
              setNewKeyScopes(
                nextEnv === 'sandbox'
                  ? [...API_KEY_SCOPE_OPTIONS]
                  : ['links:read', 'links:write', 'analytics:read', 'pages:read']
              );
            }}
            className="h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs disabled:opacity-50"
          >
            <option value="sandbox">Sandbox (dqr_test_)</option>
            <option value="live" disabled={!liveKeysAllowed}>
              Live (dqr_live_){!liveKeysAllowed ? ' — Ultra' : ''}
            </option>
          </select>
          <button
            type="submit"
            disabled={saving || !canManageApiKeys || !newKeyName.trim() || newKeyScopes.length === 0}
            className="h-9 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold disabled:opacity-50 cursor-pointer shrink-0"
          >
            Create key
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10.5px] font-mono uppercase text-muted-foreground mr-1">Scopes:</span>
          <button
            type="button"
            disabled={!canManageApiKeys}
            onClick={() => setNewKeyScopes(['links:read', 'analytics:read', 'pages:read'])}
            className="px-2 py-0.5 rounded border border-border bg-surface-1 hover:bg-surface-2 text-[10px] font-mono text-muted-foreground cursor-pointer disabled:opacity-50"
          >
            Read-only
          </button>
          <button
            type="button"
            disabled={!canManageApiKeys}
            onClick={() => setNewKeyScopes([...API_KEY_SCOPE_OPTIONS])}
            className="px-2 py-0.5 rounded border border-border bg-surface-1 hover:bg-surface-2 text-[10px] font-mono text-muted-foreground cursor-pointer mr-1 disabled:opacity-50"
          >
            All
          </button>
          {API_KEY_SCOPE_OPTIONS.map((scope) => {
            const checked = newKeyScopes.includes(scope);
            return (
              <label
                key={scope}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10.5px] font-mono cursor-pointer ${
                  checked
                    ? 'bg-brand/10 border-brand/30 text-brand'
                    : 'bg-surface-2 border-border text-muted-foreground'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={!canManageApiKeys}
                  onChange={(e) => {
                    setNewKeyScopes((prev) =>
                      e.target.checked ? [...prev, scope] : prev.filter((s) => s !== scope)
                    );
                  }}
                  className="sr-only"
                />
                <span>{scope}</span>
              </label>
            );
          })}
        </div>
      </form>

      {freshKeyPlaintext && (
        <div className="rounded-lg bg-brand/10 border border-brand/30 p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-brand">Copy your new key now (shown once):</p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void copySecretText(freshKeyPlaintext, 'API key copied to clipboard.')}
                className="h-7 px-2.5 rounded-md bg-brand text-brand-foreground text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" /> Copy
              </button>
              <button
                type="button"
                onClick={() => setFreshKeyPlaintext(null)}
                aria-label="Dismiss key"
                className="p-1 rounded hover:bg-surface-2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <code className="block font-mono text-xs break-all select-all text-foreground">{freshKeyPlaintext}</code>
        </div>
      )}

      <div className="divide-y divide-border">
        {apiKeys.length === 0 ? (
          <p className="text-xs text-muted-foreground py-2">No API keys created yet.</p>
        ) : (
          apiKeys.map((k) => (
            <div key={k.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-semibold">
                  {k.name}{' '}
                  <span className="text-[10.5px] font-mono px-1.5 py-0.5 rounded bg-surface-2 border border-border ml-1">
                    {k.environment}
                  </span>
                  {k.revokedAt && <span className="text-[11px] text-destructive ml-2">Revoked</span>}
                </p>
                <p className="text-[11px] font-mono text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>{k.prefix}…</span>
                  {Array.isArray(k.scopes) && k.scopes.length > 0 && (
                    <span className="font-sans text-muted-foreground/80">
                      · {k.scopes.join(', ')}
                    </span>
                  )}
                  {k.lastUsedAt && (
                    <span className="font-sans text-muted-foreground/70">
                      · Last used {new Date(k.lastUsedAt).toLocaleDateString()}
                    </span>
                  )}
                </p>
              </div>
              {!k.revokedAt && canManageApiKeys && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await fetch(`/api/settings/api-keys?id=${encodeURIComponent(k.id)}`, { method: 'DELETE' });
                      if (!res.ok) {
                        const d = await res.json().catch(() => ({}));
                        setError(d.detail || d.error || 'Could not revoke API key.');
                        return;
                      }
                      setApiKeys((prev) =>
                        prev.map((x) => (x.id === k.id ? { ...x, revokedAt: new Date().toISOString() } : x))
                      );
                      showToast('API key revoked.');
                    } catch {
                      setError('Network error while revoking API key.');
                    }
                  }}
                  className="h-7 px-2.5 rounded-lg text-[11px] font-semibold text-destructive hover:bg-destructive/10 cursor-pointer"
                >
                  Revoke
                </button>
              )}
            </div>
          ))
        )}
      </div>

      <div className="pt-3 border-t border-border space-y-1.5">
        <h3 className="text-xs font-semibold">OAuth 2.0 + PKCE Applications</h3>
        <p className="text-[11px] text-muted-foreground">
          Third-party integrations authenticate with bearer <code className="font-mono text-foreground">dqr_oat_</code> tokens scoped to workspace roles via OpenAPI 3.1.0 (
          <Link href="/docs/spec" className="text-brand underline">
            Interactive Spec
          </Link>
          {' · '}
          <a href="/api/v1/openapi.json?raw=1" className="text-brand underline">
            Raw JSON
          </a>
          ).
        </p>
      </div>
    </section>
  );
}
