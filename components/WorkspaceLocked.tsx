'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Link2,
  Loader2,
  Plus,
  QrCode,
  Tag,
  Trash2,
} from 'lucide-react';
import AuthModal from './AuthModal';
import StyledQrCode from './StyledQrCode';
import { TrackingDialog } from './TrackingDialog';
import { playAudioClick } from '@/lib/theme';
import { applyTracking, type LinkRecordTracking } from '@/lib/url/validateAndTrack';
import { buildAnonHeaders, saveStoredAnonToken } from '@/lib/anon/deviceStore';

interface AnonLinkRow {
  id: string;
  shortCode: string;
  shortUrl: string;
  destinationUrl: string;
  label: string | null;
  scanCount: number;
  createdAt: string;
  unclaimedExpiresAt?: string | null;
}

const QR_PALETTES = [
  { color: '#11140F', label: 'Onyx' },
  { color: '#2F6B4F', label: 'Emerald' },
  { color: '#1E3A8A', label: 'Navy' },
  { color: '#7C2D12', label: 'Umber' },
];

/**
 * Workstream Q — Real Anonymous Quick-Create (replaces fake localStorage draft wall).
 * - Creates up to 5 real, scannable root-level short links via `/api/anon/links` (HttpOnly HMAC cookie).
 * - Wires the shared `<TrackingDialog />` (Workstream P) directly into creation.
 * - Shows honest quota counter, result focus state, delete confirm, and claim-on-signup path.
 */
export default function WorkspaceLocked() {
  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('signup');
  const [mode, setMode] = useState<'short_link' | 'qr_code'>('short_link');
  const [destinationUrl, setDestinationUrl] = useState('');
  const [label, setLabel] = useState('');
  const [qrColor, setQrColor] = useState('#11140F');
  const [tracking, setTracking] = useState<LinkRecordTracking | null>(null);
  const [trackingOpen, setTrackingOpen] = useState(false);

  const [links, setLinks] = useState<AnonLinkRow[]>([]);
  const [limit, setLimit] = useState(5);
  const [loadingList, setLoadingList] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latest, setLatest] = useState<AnonLinkRow | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadLinks = useCallback(async () => {
    try {
      const res = await fetch('/api/anon/links', {
        cache: 'no-store',
        headers: buildAnonHeaders(),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.anonToken) saveStoredAnonToken(data.anonToken);
      setLinks(Array.isArray(data.links) ? data.links : []);
      if (typeof data.limit === 'number') setLimit(data.limit);
    } catch {
      // Non-fatal on offline load
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    loadLinks();
  }, [loadLinks]);

  const used = links.length;
  const atLimit = used >= limit;
  const nearLimit = !atLimit && used === limit - 1;
  const trackingParamCount = tracking
    ? Object.values(tracking.params).filter((v) => Boolean(v && v.trim())).length
    : 0;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destinationUrl.trim() || creating || atLimit) return;
    playAudioClick();
    setCreating(true);
    setError(null);

    let normalized = destinationUrl.trim();
    if (!/^https?:\/\//i.test(normalized) && /^[a-z0-9.-]+\.[a-z]{2,}/i.test(normalized)) {
      normalized = `https://${normalized}`;
    }
    const finalDestination = tracking ? applyTracking(normalized, tracking) : normalized;

    try {
      const res = await fetch('/api/anon/links', {
        method: 'POST',
        headers: buildAnonHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          destinationUrl: finalDestination,
          label: label.trim() || undefined,
          tracking: tracking ?? undefined,
          qrStyle: { fgColor: qrColor, bgColor: '#FFFFFF' },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not create link. Please check the URL and try again.');
        return;
      }
      if (data.anonToken) saveStoredAnonToken(data.anonToken);
      const item = data.link || data;
      const createdRow: AnonLinkRow = {
        id: item.id,
        shortCode: item.shortCode,
        shortUrl: item.shortUrl,
        destinationUrl: item.destinationUrl,
        label: item.label ?? null,
        scanCount: 0,
        createdAt: item.createdAt ?? new Date().toISOString(),
      };
      setLatest(createdRow);
      setLinks((prev) => [createdRow, ...prev]);
      setDestinationUrl('');
      setLabel('');
      setTracking(null);
    } catch {
      setError('Network error while creating your link. Please try again.');
    } finally {
      setCreating(false);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/anon/links/${id}`, {
        method: 'DELETE',
        headers: buildAnonHeaders(),
      });
      if (res.ok) {
        setLinks((prev) => prev.filter((l) => l.id !== id));
        if (latest?.id === id) setLatest(null);
        setConfirmDeleteId(null);
      }
    } catch {
      // ignore
    } finally {
      setDeletingId(null);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  const openAuth = (tab: 'login' | 'signup') => {
    playAudioClick();
    setAuthTab(tab);
    setAuthOpen(true);
  };

  const previewUrl = latest?.shortUrl || (destinationUrl.trim() ? destinationUrl.trim() : 'https://dynamicqr.co');

  return (
    <>
      <section id="quick-create" className={`w-full max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-10 py-6 space-y-6 ${links.length > 0 ? 'pb-24 sm:pb-6' : ''}`}>
        <div className="rounded-3xl border border-border bg-surface-1 overflow-hidden">
          {/* Tabs + Counter Pill */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 pt-4 border-b border-border bg-surface-2/60">
            <div role="tablist" aria-label="Create mode" className="flex items-center gap-1">
              {(
                [
                  { id: 'short_link', label: 'Short link', icon: Link2 },
                  { id: 'qr_code', label: 'QR code', icon: QrCode },
                ] as const
              ).map((tab, idx) => {
                const Icon = tab.icon;
                const active = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMode(tab.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                        setMode(idx === 0 ? 'qr_code' : 'short_link');
                      }
                    }}
                    className={`h-12 px-4 rounded-t-xl text-sm font-semibold inline-flex items-center gap-2 border border-b-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-surface-1 text-foreground border-border -mb-px'
                        : 'bg-transparent text-muted-foreground border-transparent hover:text-foreground'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div
              className={`mb-2 inline-flex items-center gap-2 rounded-full px-3 h-8 text-xs font-mono font-medium border ${
                atLimit
                  ? 'bg-destructive/10 text-destructive border-destructive/25'
                  : nearLimit
                  ? 'bg-warning/10 text-warning border-warning/25'
                  : 'bg-surface-1 text-muted-foreground border-border'
              }`}
              aria-label={`${used} of ${limit} free links used`}
            >
              <span className="inline-flex items-center gap-1" aria-hidden="true">
                {Array.from({ length: limit }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`w-1.5 h-1.5 rounded-full transition-colors ${
                      idx < used
                        ? atLimit
                          ? 'bg-destructive'
                          : nearLimit
                          ? 'bg-warning'
                          : 'bg-brand'
                        : 'bg-border'
                    }`}
                  />
                ))}
              </span>
              <span>{atLimit ? `${limit} of ${limit} used` : `${used} of ${limit} free links`}</span>
            </div>
          </div>

          <div className="p-5 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-[58fr_42fr] gap-8 items-start">
            {/* Left column: Form OR Limit Replacement */}
            <div className="space-y-5">
              {atLimit ? (
                <div className="space-y-4 py-4">
                  <div className="w-12 h-12 rounded-2xl bg-brand/15 text-brand flex items-center justify-center">
                    <QrCode className="w-6 h-6" />
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                    You&apos;ve used your {limit} free links
                  </h2>
                  <p className="text-sm sm:text-base text-muted-foreground max-w-[44ch]">
                    Create a free account to keep them, edit them anytime, and create more.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => openAuth('signup')}
                      className="h-[52px] px-6 rounded-full bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-2 hover:opacity-90 cursor-pointer"
                    >
                      <span>Sign up and keep my links</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openAuth('login')}
                      className="min-h-[44px] px-4 text-sm font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      Log in
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground leading-tight">
                      {mode === 'short_link'
                        ? 'Shorten a long link. No sign-up needed.'
                        : 'Create a QR code you can edit anytime.'}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      Make up to {limit} free links and keep them when you sign up. Active for 30 days unclaimed.
                    </p>
                  </div>

                  <form onSubmit={handleCreate} className="space-y-4">
                    <div className="space-y-1.5">
                      <label htmlFor="quick-create-url" className="text-xs font-medium text-muted-foreground">
                        Destination URL
                      </label>
                      <input
                        id="quick-create-url"
                        type="text"
                        inputMode="url"
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        required
                        readOnly={creating}
                        value={destinationUrl}
                        onChange={(e) => setDestinationUrl(e.target.value)}
                        placeholder="Paste your long link here"
                        className="w-full h-[52px] lg:h-14 rounded-xl bg-surface-2 border border-border px-4 text-sm text-foreground placeholder:text-muted-foreground"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="submit"
                        disabled={creating}
                        aria-busy={creating}
                        className="h-[52px] lg:h-14 min-w-[168px] px-6 rounded-full bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-60 cursor-pointer"
                      >
                        {creating ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Creating…</span>
                          </>
                        ) : (
                          <>
                            <span>{mode === 'short_link' ? 'Shorten link' : 'Create QR code'}</span>
                            <ArrowRight className="w-4 h-4" />
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setTrackingOpen(true)}
                        className="min-h-[44px] px-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
                      >
                        <span className="w-6 h-6 rounded-md bg-surface-3 inline-flex items-center justify-center">
                          {trackingParamCount > 0 ? (
                            <Check className="w-3.5 h-3.5 text-brand" />
                          ) : (
                            <Plus className="w-3.5 h-3.5" />
                          )}
                        </span>
                        <span>
                          {trackingParamCount > 0 ? `Tracking · ${trackingParamCount}` : 'Add tracking'}
                        </span>
                      </button>
                    </div>

                    {/* More options disclosure (Q2) */}
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowMoreOptions((v) => !v)}
                        aria-expanded={showMoreOptions}
                        className="min-h-[44px] text-xs font-semibold text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${showMoreOptions ? 'rotate-180' : ''}`}
                        />
                        <span>More options (title &amp; QR colour)</span>
                      </button>

                      {showMoreOptions && (
                        <div className="mt-2 p-4 rounded-2xl bg-surface-2/70 border border-border space-y-3">
                          <div className="space-y-1">
                            <label htmlFor="quick-create-label" className="text-xs font-medium text-muted-foreground">
                              Title (optional)
                            </label>
                            <input
                              id="quick-create-label"
                              type="text"
                              maxLength={80}
                              value={label}
                              onChange={(e) => setLabel(e.target.value)}
                              placeholder="e.g. Summer Menu Poster"
                              className="w-full h-11 rounded-xl bg-surface-1 border border-border px-3.5 text-sm text-foreground placeholder:text-muted-foreground"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <span className="text-xs font-medium text-muted-foreground block">
                              Preset QR color (all 4.5:1+ print safe)
                            </span>
                            <div role="radiogroup" aria-label="Preset QR color" className="flex items-center gap-2">
                              {QR_PALETTES.map((p) => {
                                const selected = qrColor === p.color;
                                return (
                                  <button
                                    key={p.color}
                                    type="button"
                                    role="radio"
                                    aria-checked={selected}
                                    aria-label={p.label}
                                    onClick={() => setQrColor(p.color)}
                                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <span
                                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform ${
                                        selected ? 'ring-2 ring-brand ring-offset-2 ring-offset-surface-1 scale-105' : 'border border-border'
                                      }`}
                                      style={{ backgroundColor: p.color }}
                                    >
                                      {selected && <Check className="w-3.5 h-3.5 text-white" />}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {error && (
                      <div role="alert" className="rounded-xl bg-destructive/10 border border-destructive/30 px-3.5 py-2.5 text-xs text-foreground">
                        {error}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[12px] text-muted-foreground">
                      <span>By creating a link you agree to the Terms and Privacy Policy.</span>
                      <button
                        type="button"
                        onClick={() => openAuth('login')}
                        className="font-semibold text-brand hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Sign in to manage links →
                      </button>
                    </div>
                  </form>

                  {/* Live Result Card */}
                  {latest && (
                    <div className="rounded-2xl bg-brand/10 border border-brand/25 p-4 space-y-3">
                      <p tabIndex={-1} className="text-sm font-semibold text-foreground">
                        Your link is live
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-1 border border-border px-3.5 py-2.5">
                        <span className="font-mono text-sm font-semibold text-foreground truncate">
                          {latest.shortUrl}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(latest.id, latest.shortUrl)}
                          className="min-h-[44px] px-3.5 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedId === latest.id ? <Check className="w-3.5 h-3.5 text-brand" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedId === latest.id ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>Live now. Sign up to keep, edit and track it.</span>
                        <button
                          type="button"
                          onClick={() => openAuth('signup')}
                          className="font-semibold text-brand hover:underline cursor-pointer"
                        >
                          Sign up free →
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Right column: Live QR Preview */}
            <div className="rounded-2xl bg-surface-2 border border-border p-6 flex flex-col items-center justify-center gap-4 text-center">
              <div className="p-4 rounded-2xl bg-white border border-border shadow-sm">
                <StyledQrCode value={previewUrl} size={172} fgColor={qrColor} bgColor="#FFFFFF" level="M" />
              </div>
              <p className="text-xs text-muted-foreground max-w-[26ch]">
                {latest
                  ? 'Scan to test your live short link right now.'
                  : 'Live preview. Click Create to get your live link.'}
              </p>
              <div className="w-full pt-2 border-t border-border text-[11px] text-muted-foreground flex items-center justify-between">
                <span className="inline-flex items-center gap-1">
                  <Tag className="w-3 h-3" /> 300 DPI PNG, SVG &amp; PDF
                </span>
                <span>Sign up to unlock</span>
              </div>
            </div>
          </div>
        </div>

        {/* Anonymous Saved Links List (Q2) */}
        {!loadingList && links.length > 0 && (
          <div className="rounded-2xl border border-border bg-surface-1 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-foreground">Your links ({links.length})</h3>
              <button
                type="button"
                onClick={() => openAuth('signup')}
                className="text-xs font-semibold text-brand hover:underline cursor-pointer"
              >
                Sign up to keep them →
              </button>
            </div>
            <div className="divide-y divide-border">
              {links.map((l) => (
                <div key={l.id} className="min-h-[68px] py-2.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-sm font-semibold text-foreground truncate">{l.shortUrl}</p>
                    <p className="text-xs text-muted-foreground truncate">{l.destinationUrl}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {confirmDeleteId === l.id ? (
                      <div className="flex items-center gap-1.5 rounded-xl border border-destructive/30 bg-destructive/10 px-2.5 py-1">
                        <span className="text-xs font-medium text-destructive">Delete?</span>
                        <button
                          type="button"
                          disabled={deletingId === l.id}
                          onClick={() => handleConfirmDelete(l.id)}
                          className="min-h-[36px] px-2.5 rounded-lg bg-destructive text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === l.id ? 'Deleting…' : 'Delete'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[36px] px-2.5 rounded-lg bg-surface-1 border border-border text-xs font-medium cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="hidden xs:inline-flex rounded-full bg-surface-2 border border-border px-2.5 py-0.5 text-[11px] font-mono text-muted-foreground">
                          {l.scanCount} scans
                        </span>
                        {(() => {
                          const exp = l.unclaimedExpiresAt
                            ? new Date(l.unclaimedExpiresAt).getTime()
                            : new Date(l.createdAt).getTime() + 30 * 86_400_000;
                          const daysLeft = Math.max(0, Math.ceil((exp - Date.now()) / 86_400_000));
                          if (daysLeft <= 7) {
                            return (
                              <span className="inline-flex rounded-full bg-warning/15 text-warning border border-warning/30 px-2 py-0.5 text-[10.5px] font-mono font-semibold">
                                Expires in {daysLeft}d
                              </span>
                            );
                          }
                          return null;
                        })()}
                        <button
                          type="button"
                          onClick={() => handleCopy(l.id, l.shortUrl)}
                          aria-label={`Copy ${l.shortUrl}`}
                          className="min-h-[44px] min-w-[44px] rounded-xl bg-surface-2 hover:bg-surface-3 border border-border inline-flex items-center justify-center cursor-pointer"
                        >
                          {copiedId === l.id ? <Check className="w-4 h-4 text-brand" /> : <Copy className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(l.id)}
                          aria-label={`Delete ${l.shortUrl}`}
                          className="min-h-[44px] min-w-[44px] rounded-xl text-destructive hover:bg-destructive/10 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Mobile-only sticky bottom save bar (Workstream Q2) */}
      {!loadingList && links.length > 0 && (
        <div className="sm:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-surface-1/95 backdrop-blur-md px-4 py-3 flex items-center justify-between gap-3 shadow-lg">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-foreground truncate">
              {links.length} {links.length === 1 ? 'link' : 'links'} saved to this browser
            </p>
            <p className="text-[11px] text-muted-foreground">Active 30 days unclaimed</p>
          </div>
          <button
            type="button"
            onClick={() => openAuth('signup')}
            className="min-h-[44px] px-4 rounded-full bg-brand text-brand-foreground text-xs font-semibold shrink-0 cursor-pointer"
          >
            Save to account
          </button>
        </div>
      )}

      <TrackingDialog
        open={trackingOpen}
        onClose={() => setTrackingOpen(false)}
        destinationUrl={destinationUrl || 'https://example.com'}
        initialTracking={tracking}
        onSave={setTracking}
      />

      <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} defaultTab={authTab} />
    </>
  );
}
