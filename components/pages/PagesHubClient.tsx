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
  ArrowRight,
  Sparkles,
  Play,
  Image as ImageIcon,
  MessageCircle,
  Instagram,
  Mail,
  MousePointer2,
} from 'lucide-react';
import { PAGE_TEMPLATE_OUTLINES } from '@/lib/pages/templates';
import { TemplateThumbnail } from '@/components/pages/TemplateThumbnail';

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
          <div className="space-y-10 pt-2 pb-6">
            {/* Hero Split — inspired onboarding layout */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5 space-y-5">
                <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-[1.1] text-foreground">
                  Pages that turn visits into engagements
                </h2>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-md">
                  Create a customized landing page that makes it easy for your audience to engage. Gain valuable insights and track your performance.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href="/pages/new"
                    className="min-h-[46px] px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-bold inline-flex items-center gap-2 transition-colors shadow-sm"
                  >
                    <span>Create your first page</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    href="/pages/new?scratch=1"
                    className="min-h-[46px] px-4 rounded-xl bg-surface-1 hover:bg-surface-2 border border-border text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Start blank</span>
                  </Link>
                </div>
              </div>

              {/* Right visual collage illustration */}
              <div className="lg:col-span-7">
                <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#C4B5FD] via-[#B4A7F5] to-[#93C5FD] p-6 sm:p-8 min-h-[290px] sm:min-h-[330px] flex items-center justify-center shadow-sm">
                  {/* Subtle backdrop rings */}
                  <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-white/20 blur-2xl pointer-events-none" />
                  <div className="absolute -left-10 -bottom-10 w-44 h-44 rounded-full bg-indigo-900/15 blur-2xl pointer-events-none" />

                  {/* Center Phone Mockup */}
                  <div className="relative z-10 w-[188px] sm:w-[214px] rounded-[28px] bg-[#3B162C] text-white border-[3px] border-white/25 shadow-2xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[8px] font-mono uppercase tracking-wider text-white/60">Studio Page</span>
                      <span className="w-7 h-7 rounded-full border border-white/40 bg-white/10 flex items-center justify-center text-[9px] font-bold">
                        SF
                      </span>
                    </div>
                    <div className="space-y-1.5 pt-1">
                      <div className="h-2.5 w-3/4 mx-auto rounded-full bg-white/25" />
                      <div className="h-2 w-1/2 mx-auto rounded-full bg-white/15" />
                    </div>
                    <div className="flex items-center justify-center gap-2.5 py-1 opacity-80">
                      <Instagram className="w-3 h-3" />
                      <MessageCircle className="w-3 h-3" />
                      <Mail className="w-3 h-3" />
                    </div>
                    <div className="w-full py-1.5 rounded-lg border border-white/35 bg-white/10 text-[9px] font-semibold text-center">
                      Shop Products
                    </div>
                    <div className="rounded-xl bg-white text-[#141714] p-2 space-y-1.5 shadow-lg -mx-5 sm:-mx-7">
                      <p className="text-[8px] font-bold px-0.5">Latest collection</p>
                      <div className="grid grid-cols-3 gap-1.5">
                        <div className="h-10 rounded-md bg-gradient-to-br from-[#2C312D] to-[#11140F]" />
                        <div className="h-10 rounded-md bg-gradient-to-br from-[#F1DFD3] to-[#D9B8A5]" />
                        <div className="h-10 rounded-md bg-gradient-to-br from-[#D99B26] to-[#8C5B0E]" />
                      </div>
                    </div>
                    <div className="text-center text-[8px] text-white/75 pt-0.5">Contact us</div>
                  </div>

                  {/* Floating Engagements chart card (top-left) */}
                  <div className="hidden sm:block absolute left-5 top-5 z-20 w-36 rounded-2xl bg-white/95 text-[#11140F] p-3 shadow-xl border border-white/70">
                    <p className="text-[9px] font-bold text-[#11140F]/70 mb-2">Engagements</p>
                    <div className="flex items-end gap-1.5 h-10">
                      {[35, 58, 42, 76, 52, 92, 68].map((h, i) => (
                        <div
                          key={i}
                          className="flex-1 rounded-t-sm bg-[#0D9488]"
                          style={{ height: `${h}%` }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Floating Image card (top-right) */}
                  <div className="hidden sm:block absolute right-5 top-6 z-20 w-32 rounded-2xl bg-white/95 text-[#11140F] p-2 shadow-xl border border-white/70">
                    <div className="flex items-center gap-1 text-[8px] font-semibold text-[#11140F]/65 mb-1.5">
                      <ImageIcon className="w-2.5 h-2.5" />
                      <span>Image</span>
                    </div>
                    <div className="h-14 rounded-xl bg-gradient-to-br from-[#E26D4C] via-[#C65236] to-[#7D2B1B] relative overflow-hidden">
                      <div className="absolute right-2 bottom-2 w-7 h-7 rounded-md bg-[#F7D7C4]/90 rotate-12" />
                    </div>
                  </div>

                  {/* Floating Video card (bottom-left) */}
                  <div className="hidden sm:block absolute left-5 bottom-5 z-20 w-32 rounded-2xl bg-white/95 text-[#11140F] p-2 shadow-xl border border-white/70">
                    <div className="flex items-center gap-1 text-[8px] font-semibold text-[#11140F]/65 mb-1.5">
                      <Play className="w-2.5 h-2.5 fill-current" />
                      <span>Video</span>
                    </div>
                    <div className="h-12 rounded-xl bg-gradient-to-br from-[#374151] to-[#111827] flex items-center justify-center">
                      <span className="w-6 h-6 rounded-full bg-white text-[#111827] flex items-center justify-center shadow">
                        <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
                      </span>
                    </div>
                  </div>

                  {/* Floating Social icons pill cluster (bottom-right) */}
                  <div className="hidden sm:flex absolute right-6 bottom-6 z-20 rounded-2xl bg-white/95 text-[#11140F] px-3 py-2.5 shadow-xl border border-white/70 items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-[#DCFCE7] text-[#15803D] flex items-center justify-center">
                      <MessageCircle className="w-3 h-3" />
                    </span>
                    <span className="w-6 h-6 rounded-full bg-[#FCE7F3] text-[#BE185D] flex items-center justify-center">
                      <Instagram className="w-3 h-3" />
                    </span>
                    <span className="w-6 h-6 rounded-full bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center">
                      <Mail className="w-3 h-3" />
                    </span>
                  </div>

                  {/* Playful pointer accent */}
                  <MousePointer2 className="hidden sm:block absolute right-[24%] bottom-[29%] z-30 w-9 h-9 text-[#F97316] fill-[#F97316] drop-shadow-md -rotate-12" />
                </div>
              </div>
            </section>

            <hr className="border-border" />

            {/* Get inspired section — 2 starter cards */}
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base sm:text-lg font-bold inline-flex items-center gap-1.5">
                  <span>Get inspired</span>
                  <Sparkles className="w-4 h-4 text-amber-500" />
                </h3>
                <Link
                  href="/pages/new"
                  className="text-xs font-semibold text-brand hover:underline inline-flex items-center gap-1"
                >
                  <span>Browse all 50 templates</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Starter Card 1: Digital Business Card */}
                <Link
                  href="/pages/new?category=digital_card"
                  className="group rounded-3xl bg-surface-1 border border-border hover:border-[#2563EB]/50 overflow-hidden grid grid-cols-12 transition-all hover:shadow-md"
                >
                  <div className="col-span-7 p-6 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <h4 className="text-lg font-bold leading-snug text-foreground">
                        Share your contact info with ease
                      </h4>
                      <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                        Connect wherever you go with a digital business card.
                      </p>
                    </div>
                    <span className="text-sm font-semibold text-[#2563EB] inline-flex items-center gap-1.5 group-hover:translate-x-0.5 transition-transform">
                      <span>Get started</span>
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="col-span-5 relative bg-gradient-to-br from-[#FBBF24] via-[#F59E0B] to-[#EA8C00] p-3 flex items-end justify-center overflow-hidden min-h-[195px]">
                    <div className="w-[126px] translate-y-4">
                      <TemplateThumbnail
                        template={PAGE_TEMPLATE_OUTLINES.find((t) => t.id === 'tpl_classic_card') || PAGE_TEMPLATE_OUTLINES[0]}
                        showCrown={false}
                      />
                    </div>
                    <span className="absolute bottom-3 left-2 right-2 mx-auto w-fit px-3 py-1.5 rounded-lg bg-[#0E1F2F] text-white text-[10px] font-bold shadow-lg whitespace-nowrap">
                      Save as contact
                    </span>
                  </div>
                </Link>

                {/* Starter Card 2: Link-in-bio */}
                <Link
                  href="/pages/new?category=link_in_bio"
                  className="group rounded-3xl bg-surface-1 border border-border hover:border-[#2563EB]/50 overflow-hidden grid grid-cols-12 transition-all hover:shadow-md"
                >
                  <div className="col-span-7 p-6 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <h4 className="text-lg font-bold leading-snug text-foreground">
                        Increase traffic to your content
                      </h4>
                      <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                        Drive visitors to your social media, links, and more.
                      </p>
                    </div>
                    <span className="text-sm font-semibold text-[#2563EB] inline-flex items-center gap-1.5 group-hover:translate-x-0.5 transition-transform">
                      <span>Get started</span>
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>
                  <div className="col-span-5 relative bg-gradient-to-br from-[#FBBF24] via-[#F59E0B] to-[#EA8C00] p-3 flex items-end justify-center overflow-hidden min-h-[195px]">
                    <div className="w-[126px] translate-y-4">
                      <TemplateThumbnail
                        template={PAGE_TEMPLATE_OUTLINES.find((t) => t.id === 'tpl_musician_release') || PAGE_TEMPLATE_OUTLINES[0]}
                        showCrown={false}
                      />
                    </div>
                    <span className="absolute bottom-3 right-2.5 px-2.5 py-1 rounded-lg bg-[#FACC15] text-[#11131C] text-[10px] font-black shadow-lg">
                      New Release
                    </span>
                  </div>
                </Link>
              </div>
            </section>

            {/* Quick peek into diverse templates */}
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-foreground">Popular templates</h3>
                  <p className="text-xs text-muted-foreground">Each of our 50 templates has its own layout, typography, and colour system.</p>
                </div>
                <Link
                  href="/pages/new"
                  className="min-h-[38px] px-3.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  <LayoutTemplate className="w-3.5 h-3.5" />
                  <span>See all 50</span>
                </Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {['tpl_home_decor_store', 'tpl_cafe_bakery', 'tpl_pharmacy_wellness', 'tpl_real_estate_agent'].map((id) => {
                  const tpl = PAGE_TEMPLATE_OUTLINES.find((t) => t.id === id);
                  if (!tpl) return null;
                  return (
                    <Link key={tpl.id} href={`/pages/new?template=${encodeURIComponent(tpl.id)}`} className="space-y-2 group">
                      <TemplateThumbnail template={tpl} interactive />
                      <div className="flex items-center justify-between gap-2 px-0.5">
                        <span className="text-xs font-semibold truncate group-hover:text-brand">{tpl.name}</span>
                        <span className="text-[10px] font-mono uppercase text-muted-foreground">{tpl.minTier}</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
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
