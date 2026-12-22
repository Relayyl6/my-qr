'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Plus,
  ExternalLink,
  LayoutTemplate,
  ArrowLeft,
  Search,
  Copy,
  Check,
  Pencil,
  Send,
  Trash2,
} from 'lucide-react';

export interface PageHubRow {
  id: string;
  slug: string;
  title: string;
  kind: string;
  lookId: string;
  publicationState: string;
  freeEndsAt: string | null;
  updatedAt: string;
}

export function PagesHubClient({ initialPages }: { initialPages: PageHubRow[] }) {
  const [pages, setPages] = useState<PageHubRow[]>(initialPages);
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pages.filter((p) => {
      const matchQuery = !q || p.title.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q);
      const matchKind = kindFilter === 'all' || p.kind === kindFilter;
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'live' && ['live_paid', 'live_free', 'live_extension'].includes(p.publicationState)) ||
        p.publicationState === statusFilter;
      return matchQuery && matchKind && matchStatus;
    });
  }, [pages, search, kindFilter, statusFilter]);

  const handleCopyLink = (p: PageHubRow) => {
    const url = `${window.location.origin}/p/${p.slug}`;
    navigator.clipboard?.writeText(url);
    setCopiedId(p.id);
    setTimeout(() => setCopiedId((prev) => (prev === p.id ? null : prev)), 1800);
  };

  const handleQuickPublish = async (p: PageHubRow) => {
    setPublishingId(p.id);
    try {
      const res = await fetch(`/api/pages/${encodeURIComponent(p.id)}/publish`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice(data.error || 'Upgrade to publish this page.');
        return;
      }
      setPages((prev) =>
        prev.map((row) =>
          row.id === p.id
            ? { ...row, publicationState: data.page?.publicationState || 'live_paid' }
            : row
        )
      );
      showNotice(`"${p.title}" is now live.`);
    } finally {
      setPublishingId(null);
    }
  };

  const formatStatusBadge = (p: PageHubRow) => {
    if (p.publicationState === 'live_paid') return 'Live';
    if (p.publicationState === 'live_free' || p.publicationState === 'live_extension') {
      if (p.freeEndsAt) {
        const days = Math.max(0, Math.ceil((new Date(p.freeEndsAt).getTime() - Date.now()) / 86_400_000));
        return `Live free · ${days}d left`;
      }
      return 'Live free';
    }
    if (p.publicationState === 'paused_paywall') return 'Paused';
    return p.publicationState.replace(/_/g, ' ');
  };

  return (
    <div className="min-h-screen bg-background text-foreground px-4 py-6 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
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
              <p className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                Workspace / Pages
              </p>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Pages &amp; Storefronts</h1>
            </div>
          </div>

          <Link
            href="/pages/new"
            className="min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>New page</span>
          </Link>
        </header>

        {toast && (
          <div role="status" className="rounded-xl bg-brand/10 border border-brand/30 px-4 py-2.5 text-sm text-brand font-medium">
            {toast}
          </div>
        )}

        {/* Filters & Search */}
        {pages.length > 0 && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {[
                { id: 'all', label: 'All' },
                { id: 'storefront', label: 'Storefront' },
                { id: 'business_profile', label: 'Business Profile' },
                { id: 'digital_card', label: 'Digital Card' },
                { id: 'link_in_bio', label: 'Link-in-Bio' },
                { id: 'menu', label: 'Menu' },
              ].map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setKindFilter(k.id)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap border cursor-pointer ${
                    kindFilter === k.id
                      ? 'bg-brand text-brand-foreground border-brand'
                      : 'bg-surface-1 text-muted-foreground border-border hover:text-foreground'
                  }`}
                >
                  {k.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search pages…"
                  className="w-full min-h-[40px] rounded-xl bg-surface-1 border border-border pl-9 pr-3 text-xs"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                className="min-h-[40px] rounded-xl bg-surface-1 border border-border px-3 text-xs"
              >
                <option value="all">All statuses</option>
                <option value="live">Live</option>
                <option value="draft">Draft</option>
                <option value="paused_paywall">Paused</option>
              </select>
            </div>
          </div>
        )}

        {pages.length === 0 ? (
          <div className="rounded-3xl bg-surface-1 border border-border p-10 text-center space-y-4">
            <LayoutTemplate className="w-10 h-10 text-brand mx-auto" />
            <div className="space-y-1">
              <h2 className="text-lg font-bold">Start from 50 tailored templates</h2>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Build link-in-bio pages, digital cards, storefronts, menus, bookings, and event pages with publish-time Looks.
              </p>
            </div>
            <Link
              href="/pages/new"
              className="min-h-[44px] px-5 rounded-xl bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Pick a template</span>
            </Link>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl bg-surface-1 border border-border p-8 text-center text-sm text-muted-foreground">
            No pages match your current filters.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((p) => {
              const isDraft = p.publicationState === 'draft';
              return (
                <div
                  key={p.id}
                  className="rounded-2xl bg-surface-1 border border-border p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono uppercase text-brand">
                        {p.kind.replace(/_/g, ' ')}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono uppercase bg-surface-2 border border-border text-muted-foreground">
                        {formatStatusBadge(p)}
                      </span>
                    </div>
                    <h3 className="text-base font-bold truncate">{p.title}</h3>
                    <p className="text-xs font-mono text-muted-foreground truncate">/p/{p.slug}</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
                    <span className="text-xs text-muted-foreground">
                      Look: {p.lookId.replace(/^look_/, '')}
                    </span>

                    {confirmDeleteId === p.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`/api/pages/${encodeURIComponent(p.id)}`, { method: 'DELETE' }).catch(() => {});
                            setPages((prev) => prev.filter((x) => x.id !== p.id));
                            setConfirmDeleteId(null);
                            showNotice(`Deleted "${p.title}".`);
                          }}
                          className="min-h-[34px] px-2.5 rounded-lg bg-destructive text-white text-xs font-semibold cursor-pointer"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[34px] px-2.5 rounded-lg bg-surface-2 border border-border text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        {isDraft && (
                          <button
                            type="button"
                            disabled={publishingId === p.id}
                            onClick={() => handleQuickPublish(p)}
                            className="min-h-[36px] px-2.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                            <span>{publishingId === p.id ? 'Publishing…' : 'Publish'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopyLink(p)}
                          aria-label={`Copy link for ${p.title}`}
                          className="min-h-[36px] min-w-[36px] rounded-lg bg-surface-2 hover:bg-surface-3 border border-border inline-flex items-center justify-center cursor-pointer"
                        >
                          {copiedId === p.id ? <Check className="w-3.5 h-3.5 text-brand" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        <Link
                          href={`/p/${p.slug}`}
                          className="min-h-[36px] px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium inline-flex items-center gap-1"
                        >
                          <span>Open</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(p.id)}
                          aria-label={`Delete ${p.title}`}
                          className="min-h-[36px] min-w-[36px] rounded-lg text-destructive hover:bg-destructive/10 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
