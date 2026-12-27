'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Copy, X } from 'lucide-react';
import { WEBHOOK_EVENT_OPTIONS, type WebhookDeliveryRow, type WebhookRow } from './types';

export function WebhooksTab({
  webhooks,
  setWebhooks,
  canManageWebhooks,
  saving,
  setSaving,
  setError,
  showToast,
  copySecretText,
}: {
  webhooks: WebhookRow[];
  setWebhooks: React.Dispatch<React.SetStateAction<WebhookRow[]>>;
  canManageWebhooks: boolean;
  saving: boolean;
  setSaving: (v: boolean) => void;
  setError: (msg: string | null) => void;
  showToast: (msg: string) => void;
  copySecretText: (text: string, msg: string) => Promise<void>;
}) {
  const [newWebhookUrl, setNewWebhookUrl] = useState('');
  const [newWebhookDesc, setNewWebhookDesc] = useState('');
  const [newWebhookEvents, setNewWebhookEvents] = useState<string[]>(['link.created', 'link.updated', 'lead.captured']);
  const [freshWebhookSecret, setFreshWebhookSecret] = useState<string | null>(null);
  const [testingWebhookId, setTestingWebhookId] = useState<string | null>(null);
  const [busyWebhookId, setBusyWebhookId] = useState<string | null>(null);
  const [editingWebhookId, setEditingWebhookId] = useState<string | null>(null);
  const [editingWebhookEvents, setEditingWebhookEvents] = useState<string[]>([]);
  const [webhookDeliveries, setWebhookDeliveries] = useState<Record<string, WebhookDeliveryRow[]>>({});
  const [showWebhookVerifyHelp, setShowWebhookVerifyHelp] = useState(false);

  return (
    <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-3">
      <div>
        <h2 className="text-sm font-bold">Webhooks</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Signed HMAC-SHA256 webhooks (<code className="font-mono text-foreground">DQR-Signature</code>, 24h overlap rotation) unlocked on Plus and Ultra.
        </p>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!newWebhookUrl.trim()) return;
          setSaving(true);
          setError(null);
          try {
            const res = await fetch('/api/v1/webhooks', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                url: newWebhookUrl.trim(),
                description: newWebhookDesc.trim() || undefined,
                events: newWebhookEvents,
              }),
            });
            const d = await res.json().catch(() => ({}));
            if (!res.ok) {
              setError(d.detail || d.error || 'Could not create webhook endpoint.');
            } else {
              setFreshWebhookSecret(d.data?.signing_secret || null);
              setNewWebhookUrl('');
              setNewWebhookDesc('');
              const list = await fetch('/api/v1/webhooks')
                .then((r) => (r.ok ? r.json() : null))
                .catch(() => null);
              if (Array.isArray(list?.data)) setWebhooks(list.data);
              showToast('Webhook endpoint created.');
            }
          } catch {
            setError('Network error while creating webhook.');
          } finally {
            setSaving(false);
          }
        }}
        className="space-y-2.5"
      >
        <div className="grid sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] gap-2">
          <input
            type="url"
            required
            disabled={!canManageWebhooks}
            value={newWebhookUrl}
            onChange={(e) => setNewWebhookUrl(e.target.value)}
            placeholder="https://your-app.com/webhooks/dynamicqr"
            className="h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs font-mono disabled:opacity-50"
          />
          <input
            type="text"
            disabled={!canManageWebhooks}
            value={newWebhookDesc}
            onChange={(e) => setNewWebhookDesc(e.target.value)}
            placeholder="Label (optional, e.g. Production CRM)"
            className="h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={saving || !canManageWebhooks || !newWebhookUrl.trim() || newWebhookEvents.length === 0}
            className="h-9 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold disabled:opacity-50 cursor-pointer shrink-0"
          >
            Add endpoint
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10.5px] font-mono uppercase text-muted-foreground mr-0.5">Events:</span>
          <button
            type="button"
            disabled={!canManageWebhooks}
            onClick={() => setNewWebhookEvents([...WEBHOOK_EVENT_OPTIONS])}
            className="px-2 py-0.5 rounded border border-border bg-surface-1 hover:bg-surface-2 text-[10px] font-mono text-muted-foreground cursor-pointer disabled:opacity-50"
          >
            All
          </button>
          <button
            type="button"
            disabled={!canManageWebhooks}
            onClick={() => setNewWebhookEvents([])}
            className="px-2 py-0.5 rounded border border-border bg-surface-1 hover:bg-surface-2 text-[10px] font-mono text-muted-foreground cursor-pointer mr-1 disabled:opacity-50"
          >
            Clear
          </button>
          {WEBHOOK_EVENT_OPTIONS.map((evt) => {
            const checked = newWebhookEvents.includes(evt);
            return (
              <label
                key={evt}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[10.5px] font-mono cursor-pointer ${
                  checked
                    ? 'bg-brand/10 border-brand/30 text-brand'
                    : 'bg-surface-2 border-border text-muted-foreground'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={!canManageWebhooks}
                  onChange={(e) => {
                    setNewWebhookEvents((prev) =>
                      e.target.checked ? [...prev, evt] : prev.filter((x) => x !== evt)
                    );
                  }}
                  className="sr-only"
                />
                <span>{evt}</span>
              </label>
            );
          })}
        </div>
      </form>

      {freshWebhookSecret && (
        <div className="rounded-lg bg-brand/10 border border-brand/30 p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-brand">Signing secret (shown once, verify via DQR-Signature):</p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void copySecretText(freshWebhookSecret, 'Signing secret copied.')}
                className="h-7 px-2.5 rounded-md bg-brand text-brand-foreground text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" /> Copy
              </button>
              <button
                type="button"
                onClick={() => setFreshWebhookSecret(null)}
                aria-label="Dismiss secret"
                className="p-1 rounded hover:bg-surface-2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <code className="block font-mono text-xs break-all select-all">{freshWebhookSecret}</code>
        </div>
      )}

      <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <button
          type="button"
          onClick={() => setShowWebhookVerifyHelp((v) => !v)}
          className="text-brand font-medium hover:underline cursor-pointer"
        >
          {showWebhookVerifyHelp ? 'Hide signature verify snippet' : 'How to verify DQR-Signature (npm install @dynamicqr/sdk)'}
        </button>
        <Link href="/docs#webhooks" className="text-muted-foreground hover:text-foreground underline">
          Webhook docs →
        </Link>
      </div>
      {showWebhookVerifyHelp && (
        <pre className="rounded-lg bg-surface-2 border border-border p-3 text-[11px] font-mono overflow-x-auto">{`// npm install @dynamicqr/sdk
import { DynamicQR } from '@dynamicqr/sdk';
const event = DynamicQR.webhooks.verifyAndParse(rawBody, req.headers.get('dqr-signature') || '', process.env.DQR_WEBHOOK_SECRET!, 300);`}</pre>
      )}

      <div className="divide-y divide-border">
        {webhooks.length === 0 ? (
          <p className="text-xs text-muted-foreground py-2">No webhook endpoints configured yet.</p>
        ) : (
          webhooks.map((w) => (
            <div key={w.id} className="py-3 space-y-2 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {w.description && <span className="text-xs font-semibold text-foreground">{w.description}</span>}
                    {w.secret_overlap_ends_at && new Date(w.secret_overlap_ends_at).getTime() > Date.now() && (
                      <span className="px-1.5 py-0.5 rounded bg-brand/15 text-brand font-mono text-[9.5px] font-semibold">
                        24h rotation overlap
                      </span>
                    )}
                    {Boolean(w.consecutive_failures && w.consecutive_failures > 0) && (
                      <span className="px-1.5 py-0.5 rounded bg-destructive/15 text-destructive font-mono text-[9.5px] font-semibold">
                        {w.consecutive_failures} failed
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-xs text-foreground/90 truncate">{w.url}</p>
                  {w.disabled_reason && (
                    <p className="text-[11px] text-destructive font-medium">
                      Disabled: {w.disabled_reason}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-1">
                    {w.events.map((ev) => (
                      <span key={ev} className="px-1.5 py-0.5 rounded bg-surface-2 border border-border font-mono text-[10px] text-muted-foreground">
                        {ev}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!canManageWebhooks || testingWebhookId === w.id}
                    onClick={async () => {
                      setTestingWebhookId(w.id);
                      setError(null);
                      try {
                        const res = await fetch(`/api/v1/webhooks/${encodeURIComponent(w.id)}/test`, { method: 'POST' });
                        const d = await res.json().catch(() => ({}));
                        const payload = d.data || d;
                        if (res.ok) {
                          showToast(
                            payload.delivered
                              ? `Test ping delivered (HTTP ${payload.http_status}).`
                              : `Test ping failed (${payload.error || (payload.http_status ? `HTTP ${payload.http_status}` : 'no response')}).`
                          );
                          const logRes = await fetch(`/api/v1/webhooks/${encodeURIComponent(w.id)}/deliveries`);
                          const logJson = await logRes.json().catch(() => ({}));
                          if (logRes.ok && Array.isArray(logJson.data)) {
                            setWebhookDeliveries((prev) => ({ ...prev, [w.id]: logJson.data }));
                          }
                        } else {
                          setError(d.detail || d.error || 'Could not send test ping.');
                        }
                      } catch {
                        setError('Network error while sending test ping.');
                      } finally {
                        setTestingWebhookId(null);
                      }
                    }}
                    className="h-7 px-2.5 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {testingWebhookId === w.id ? 'Pinging…' : 'Test ping'}
                  </button>
                  <button
                    type="button"
                    disabled={!canManageWebhooks}
                    onClick={async () => {
                      setError(null);
                      try {
                        const res = await fetch(`/api/v1/webhooks/${encodeURIComponent(w.id)}`, {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ enabled: !w.enabled }),
                        });
                        const d = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          setError(d.detail || d.error || 'Could not update webhook status.');
                          return;
                        }
                        const nextEnabled = typeof d.data?.enabled === 'boolean' ? d.data.enabled : !w.enabled;
                        setWebhooks((prev) => prev.map((x) => (x.id === w.id ? { ...x, enabled: nextEnabled } : x)));
                        showToast(nextEnabled ? 'Webhook enabled.' : 'Webhook paused.');
                      } catch {
                        setError('Network error while updating webhook.');
                      }
                    }}
                    className={`h-7 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer disabled:opacity-50 ${
                      w.enabled === false
                        ? 'bg-surface-2 border-border text-muted-foreground'
                        : 'bg-brand/10 border-brand/30 text-brand'
                    }`}
                  >
                    {w.enabled === false ? 'Paused' : 'Active'}
                  </button>
                  <button
                    type="button"
                    disabled={!canManageWebhooks || busyWebhookId === w.id}
                    onClick={async () => {
                      setBusyWebhookId(w.id);
                      setError(null);
                      try {
                        const res = await fetch(`/api/v1/webhooks/${encodeURIComponent(w.id)}`, {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ rotateSecret: true }),
                        });
                        const d = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          setError(d.detail || d.error || 'Could not rotate signing secret.');
                          return;
                        }
                        if (d.data?.signing_secret) {
                          setFreshWebhookSecret(d.data.signing_secret);
                          showToast('Secret rotated! Old secret remains valid for 24h overlap.');
                        }
                      } catch {
                        setError('Network error while rotating signing secret.');
                      } finally {
                        setBusyWebhookId(null);
                      }
                    }}
                    className="h-7 px-2.5 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {busyWebhookId === w.id ? 'Rotating…' : 'Rotate secret'}
                  </button>
                  <button
                    type="button"
                    disabled={!canManageWebhooks}
                    onClick={() => {
                      if (editingWebhookId === w.id) {
                        setEditingWebhookId(null);
                      } else {
                        setEditingWebhookId(w.id);
                        setEditingWebhookEvents([...w.events]);
                      }
                    }}
                    className="h-7 px-2.5 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {editingWebhookId === w.id ? 'Close' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (webhookDeliveries[w.id]) {
                        setWebhookDeliveries((prev) => {
                          const next = { ...prev };
                          delete next[w.id];
                          return next;
                        });
                        return;
                      }
                      setError(null);
                      try {
                        const res = await fetch(`/api/v1/webhooks/${encodeURIComponent(w.id)}/deliveries`);
                        const d = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          setError(d.detail || d.error || 'Could not load delivery logs.');
                          return;
                        }
                        if (Array.isArray(d.data)) {
                          setWebhookDeliveries((prev) => ({ ...prev, [w.id]: d.data }));
                          showToast(`Loaded ${d.data.length} recent delivery log(s).`);
                        }
                      } catch {
                        setError('Network error while loading delivery logs.');
                      }
                    }}
                    className="h-7 px-2.5 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-[11px] font-semibold cursor-pointer"
                  >
                    {webhookDeliveries[w.id] ? 'Hide logs' : 'Logs'}
                  </button>
                  {canManageWebhooks && (
                    <button
                      type="button"
                      onClick={async () => {
                        setError(null);
                        try {
                          const res = await fetch(`/api/v1/webhooks/${encodeURIComponent(w.id)}`, { method: 'DELETE' });
                          const d = await res.json().catch(() => ({}));
                          if (!res.ok) {
                            setError(d.detail || d.error || 'Could not delete webhook.');
                            return;
                          }
                          setWebhooks((prev) => prev.filter((x) => x.id !== w.id));
                          showToast('Webhook deleted.');
                        } catch {
                          setError('Network error while deleting webhook.');
                        }
                      }}
                      className="h-7 px-2.5 rounded-lg text-[11px] font-semibold text-destructive hover:bg-destructive/10 cursor-pointer"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>

              {editingWebhookId === w.id && (
                <div className="rounded-lg bg-surface-2 border border-border p-3 space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {WEBHOOK_EVENT_OPTIONS.map((evt) => {
                      const active = editingWebhookEvents.includes(evt);
                      return (
                        <button
                          key={evt}
                          type="button"
                          onClick={() =>
                            setEditingWebhookEvents((prev) =>
                              active ? prev.filter((x) => x !== evt) : [...prev, evt]
                            )
                          }
                          className={`px-2 py-1 rounded-md border text-[10.5px] font-mono cursor-pointer ${
                            active
                              ? 'bg-brand/10 border-brand/30 text-brand'
                              : 'bg-surface-1 border-border text-muted-foreground'
                          }`}
                        >
                          {evt}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    disabled={editingWebhookEvents.length === 0 || busyWebhookId === w.id}
                    onClick={async () => {
                      setBusyWebhookId(w.id);
                      setError(null);
                      try {
                        const res = await fetch(`/api/v1/webhooks/${encodeURIComponent(w.id)}`, {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ events: editingWebhookEvents }),
                        });
                        const d = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          setError(d.detail || d.error || 'Could not update events.');
                          return;
                        }
                        setWebhooks((prev) =>
                          prev.map((x) => (x.id === w.id ? { ...x, events: editingWebhookEvents } : x))
                        );
                        setEditingWebhookId(null);
                        showToast('Webhook events updated.');
                      } catch {
                        setError('Network error while updating events.');
                      } finally {
                        setBusyWebhookId(null);
                      }
                    }}
                    className="h-7 px-3 rounded-md bg-brand text-brand-foreground text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Save events
                  </button>
                </div>
              )}

              {webhookDeliveries[w.id] && (
                <div className="w-full mt-1 rounded-lg bg-surface-2 border border-border p-2.5 text-[11px] space-y-1">
                  {webhookDeliveries[w.id].length === 0 ? (
                    <p className="text-muted-foreground">No deliveries logged yet.</p>
                  ) : (
                    webhookDeliveries[w.id].slice(0, 8).map((del) => (
                      <div key={del.id} className="flex flex-wrap items-center justify-between gap-2 font-mono">
                        <span className="truncate">
                          {del.event_type || del.eventType || 'webhook.event'}
                          {(del.created_at || del.createdAt) && (
                            <span className="ml-2 text-muted-foreground font-sans text-[10px]">
                              {new Date((del.created_at || del.createdAt)!).toLocaleString()}
                            </span>
                          )}
                        </span>
                        <span className={del.status === 'delivered' ? 'text-brand' : 'text-destructive'}>
                          {del.status} · {del.last_status_code ?? del.httpStatus ?? '—'}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
