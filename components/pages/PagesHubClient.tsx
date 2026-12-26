'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { HowItWorksButton } from '@/components/ToolWalkthroughOverlay';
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
  Clock,
  AlertCircle,
} from 'lucide-react';
import { PAGE_TEMPLATE_OUTLINES } from '@/lib/pages/templates';
import { LOOKS_CATALOG } from '@/lib/looks/catalog';
import { TemplateThumbnail } from '@/components/pages/TemplateThumbnail';
import { TemplateFieldsEditor } from '@/components/pages/TemplateFieldsEditor';
import {
  buildDefaultPageContent,
  type PageCustomContent,
} from '@/lib/pages/templateContent';
import { Dialog } from '@/components/ui/dialog';

export interface PageHubRow {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  templateId?: string | null;
  customContent?: PageCustomContent;
  kind: string;
  lookId: string;
  publicationState: string;
  freeEndsAt: string | null;
  extensionEndsAt?: string | null;
  extensionUsed?: boolean;
  updatedAt: string;
}

const KIND_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'storefront', label: 'Storefront' },
  { id: 'business_profile', label: 'Business Profile' },
  { id: 'digital_card', label: 'Digital Card' },
  { id: 'link_in_bio', label: 'Link-in-Bio' },
  { id: 'menu', label: 'Menu' },
  { id: 'booking', label: 'Booking' },
  { id: 'event', label: 'Event' },
  { id: 'landing', label: 'Landing' },
] as const;

export function PagesHubClient({ initialPages }: { initialPages: PageHubRow[] }) {
  const [pages, setPages] = useState<PageHubRow[]>(initialPages);
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [extendingId, setExtendingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingPage, setEditingPage] = useState<PageHubRow | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const showNotice = (text: string, kind: 'success' | 'error' = 'success') => {
    setToast({ kind, text });
    setTimeout(() => setToast((cur) => (cur?.text === text ? null : cur)), 3800);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const editSlug = params.get('edit');
    if (editSlug) {
      const found = initialPages.find((p) => p.slug === editSlug);
      if (found) {
        setEditError(null);
        const defaults = buildDefaultPageContent(found.templateId || undefined);
        setEditingPage({
          ...found,
          customContent: {
            ...defaults,
            ...(found.customContent || {}),
            items: found.customContent?.items ?? defaults.items,
            contactRows: found.customContent?.contactRows ?? defaults.contactRows,
            stats: found.customContent?.stats ?? defaults.stats,
            socials: { ...(defaults.socials || {}), ...(found.customContent?.socials || {}) },
          },
        });
      }
    }
    if (params.get('notice') === 'trial_used_draft') {
      showNotice(
        'Your free page trial was already used, so this page was saved as a draft. Upgrade to Pro to publish it live.',
        'error'
      );
      params.delete('notice');
      const nextSearch = params.toString();
      window.history.replaceState(null, '', nextSearch ? `${window.location.pathname}?${nextSearch}` : window.location.pathname);
    }
  }, [initialPages]);

  const closeEditDialog = () => {
    setEditingPage(null);
    setEditError(null);
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.has('edit')) {
        params.delete('edit');
        const nextSearch = params.toString();
        window.history.replaceState(null, '', nextSearch ? `${window.location.pathname}?${nextSearch}` : window.location.pathname);
      }
    }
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
        showNotice(data.error || 'Upgrade to publish this page.', 'error');
        return;
      }
      setPages((prev) =>
        prev.map((row) =>
          row.id === p.id
            ? {
                ...row,
                publicationState: data.page?.publicationState || 'live_paid',
                freeEndsAt: data.page?.freeEndsAt ?? row.freeEndsAt,
                extensionEndsAt: data.page?.extensionEndsAt ?? row.extensionEndsAt,
              }
            : row
        )
      );
      showNotice(`"${p.title}" is now live.`);
    } catch {
      showNotice('Network error while publishing page.', 'error');
    } finally {
      setPublishingId(null);
    }
  };

  const handleExtendTrial = async (p: PageHubRow) => {
    setExtendingId(p.id);
    try {
      const res = await fetch(`/api/pages/${encodeURIComponent(p.id)}/extend-trial`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice(data.error || 'Could not extend trial for this page.', 'error');
        return;
      }
      setPages((prev) =>
        prev.map((row) =>
          row.id === p.id
            ? {
                ...row,
                publicationState: data.page?.publicationState || 'live_extension',
                extensionEndsAt: data.page?.extensionEndsAt || data.extensionEndsAt || row.extensionEndsAt,
                extensionUsed: true,
              }
            : row
        )
      );
      showNotice(`Extended "${p.title}" by 5 extra days.`);
    } catch {
      showNotice('Network error while extending trial.', 'error');
    } finally {
      setExtendingId(null);
    }
  };

  const handleDeletePage = async (p: PageHubRow) => {
    setDeletingId(p.id);
    try {
      const res = await fetch(`/api/pages/${encodeURIComponent(p.id)}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showNotice(data.error || 'Could not delete page.', 'error');
        return;
      }
      setPages((prev) => prev.filter((x) => x.id !== p.id));
      setConfirmDeleteId(null);
      showNotice(`Deleted "${p.title}".`);
    } catch {
      showNotice('Network error while deleting page.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const formatStatusBadge = (p: PageHubRow) => {
    if (p.publicationState === 'live_paid') return 'Live';
    if (p.publicationState === 'live_extension') {
      const target = p.extensionEndsAt || p.freeEndsAt;
      if (target) {
        const days = Math.max(0, Math.ceil((new Date(target).getTime() - Date.now()) / 86_400_000));
        return `Extended · ${days}d left`;
      }
      return 'Extended';
    }
    if (p.publicationState === 'live_free') {
      // Quietly avoid upfront expiry badges until Day 20 (last 10 days)
      if (p.freeEndsAt) {
        const days = Math.max(0, Math.ceil((new Date(p.freeEndsAt).getTime() - Date.now()) / 86_400_000));
        if (days <= 10) return `Live · ${days}d left`;
      }
      return 'Live';
    }
    if (p.publicationState === 'paused_paywall') return 'Expired';
    if (p.publicationState === 'draft') return 'Draft';
    if (p.publicationState === 'archived') return 'Taken down';
    return p.publicationState.replace(/_/g, ' ');
  };

  const getLookName = (lookId: string) =>
    LOOKS_CATALOG.find((l) => l.id === lookId)?.name || lookId.replace(/^look_/, '').replace(/_/g, ' ');

  return (
    <div className="text-foreground px-4 py-4 sm:px-6 lg:px-8">
      <div className="w-full space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-border">
          <div className="flex items-center gap-2.5">
            <Link
              href="/#workspace"
              className="w-8 h-8 rounded-lg bg-surface-2 border border-border inline-flex items-center justify-center hover:bg-surface-3 shrink-0"
              aria-label="Back to workspace"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground leading-none mb-0.5">
                Workspace / Pages
              </p>
              <h1 className="text-lg font-bold tracking-tight leading-tight">Pages &amp; Storefronts</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <HowItWorksButton toolId="pages" />
            <Link
              href="/pages/new"
              data-tour="new-page-btn"
              className="h-8 px-3 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New page</span>
            </Link>
          </div>
        </header>

        {toast && (
          <div
            role="status"
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium flex items-center gap-2 ${
              toast.kind === 'error'
                ? 'bg-destructive/10 border-destructive/30 text-destructive'
                : 'bg-brand/10 border-brand/30 text-brand'
            }`}
          >
            {toast.kind === 'error' && <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
            <span>{toast.text}</span>
          </div>
        )}

        {/* Filters & Search */}
        {pages.length > 0 && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {KIND_FILTERS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setKindFilter(k.id)}
                  className={`h-8 px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap border cursor-pointer transition-colors ${
                    kindFilter === k.id
                      ? 'bg-brand text-brand-foreground border-brand'
                      : 'bg-surface-1 text-muted-foreground border-border hover:text-foreground'
                  }`}
                >
                  {k.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="relative flex-1 sm:w-52">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search pages…"
                  className="w-full h-8 rounded-lg bg-surface-1 border border-border pl-8 pr-2.5 text-xs"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                className="h-8 rounded-lg bg-surface-1 border border-border px-2.5 text-xs"
              >
                <option value="all">All statuses</option>
                <option value="live">Live</option>
                <option value="draft">Draft</option>
                <option value="paused_paywall">Paused</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>
        )}

        {pages.length === 0 ? (
          <div className="space-y-6 pt-1 pb-4">
            {/* Hero Split — compact onboarding layout */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 space-y-4">
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-[1.15] text-foreground">
                  Pages that turn visits into engagements
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-md">
                  Create a customized landing page, storefront, or digital card that makes it easy for your audience to engage and track performance.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Link
                    href="/pages/new"
                    className="h-9 px-4 rounded-lg bg-brand hover:opacity-95 text-brand-foreground text-xs font-bold inline-flex items-center gap-1.5 transition-opacity shadow-xs"
                  >
                    <span>Create your first page</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    href="/pages/new?scratch=1"
                    className="h-9 px-3.5 rounded-lg bg-surface-1 hover:bg-surface-2 border border-border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Start blank</span>
                  </Link>
                </div>
              </div>

              {/* Right visual collage illustration */}
              <div className="lg:col-span-7">
                <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#C4B5FD] via-[#B4A7F5] to-[#93C5FD] p-5 sm:p-6 min-h-[260px] sm:min-h-[290px] flex items-center justify-center shadow-xs">
                  <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-white/20 blur-2xl pointer-events-none" />
                  <div className="absolute -left-10 -bottom-10 w-44 h-44 rounded-full bg-indigo-900/15 blur-2xl pointer-events-none" />

                  {/* Center Phone Mockup */}
                  <div className="relative z-10 w-[180px] sm:w-[200px] rounded-[24px] bg-[#3B162C] text-white border-[3px] border-white/25 shadow-2xl p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[8px] font-mono uppercase tracking-wider text-white/60">Studio Page</span>
                      <span className="w-6 h-6 rounded-full border border-white/40 bg-white/10 flex items-center justify-center text-[8px] font-bold">
                        SF
                      </span>
                    </div>
                    <div className="space-y-1.5 pt-0.5">
                      <div className="h-2 w-3/4 mx-auto rounded-full bg-white/25" />
                      <div className="h-1.5 w-1/2 mx-auto rounded-full bg-white/15" />
                    </div>
                    <div className="flex items-center justify-center gap-2.5 py-0.5 opacity-80">
                      <Instagram className="w-3 h-3" />
                      <MessageCircle className="w-3 h-3" />
                      <Mail className="w-3 h-3" />
                    </div>
                    <div className="w-full py-1.5 rounded-lg border border-white/35 bg-white/10 text-[9px] font-semibold text-center">
                      Shop Products
                    </div>
                    <div className="rounded-xl bg-white text-[#141714] p-2 space-y-1.5 shadow-lg -mx-4 sm:-mx-6">
                      <p className="text-[8px] font-bold px-0.5">Latest collection</p>
                      <div className="grid grid-cols-3 gap-1.5">
                        <div className="h-9 rounded-md bg-gradient-to-br from-[#2C312D] to-[#11140F]" />
                        <div className="h-9 rounded-md bg-gradient-to-br from-[#F1DFD3] to-[#D9B8A5]" />
                        <div className="h-9 rounded-md bg-gradient-to-br from-[#D99B26] to-[#8C5B0E]" />
                      </div>
                    </div>
                    <div className="text-center text-[8px] text-white/75 pt-0.5">Contact us</div>
                  </div>

                  {/* Floating Engagements chart card (top-left) */}
                  <div className="hidden sm:block absolute left-4 top-4 z-20 w-32 rounded-xl bg-white/95 text-[#11140F] p-2.5 shadow-xl border border-white/70">
                    <p className="text-[9px] font-bold text-[#11140F]/70 mb-1.5">Engagements</p>
                    <div className="flex items-end gap-1 h-9">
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
                  <div className="hidden sm:block absolute right-4 top-5 z-20 w-28 rounded-xl bg-white/95 text-[#11140F] p-2 shadow-xl border border-white/70">
                    <div className="flex items-center gap-1 text-[8px] font-semibold text-[#11140F]/65 mb-1">
                      <ImageIcon className="w-2.5 h-2.5" />
                      <span>Image</span>
                    </div>
                    <div className="h-12 rounded-lg bg-gradient-to-br from-[#E26D4C] via-[#C65236] to-[#7D2B1B] relative overflow-hidden">
                      <div className="absolute right-1.5 bottom-1.5 w-6 h-6 rounded-md bg-[#F7D7C4]/90 rotate-12" />
                    </div>
                  </div>

                  {/* Floating Video card (bottom-left) */}
                  <div className="hidden sm:block absolute left-4 bottom-4 z-20 w-28 rounded-xl bg-white/95 text-[#11140F] p-2 shadow-xl border border-white/70">
                    <div className="flex items-center gap-1 text-[8px] font-semibold text-[#11140F]/65 mb-1">
                      <Play className="w-2.5 h-2.5 fill-current" />
                      <span>Video</span>
                    </div>
                    <div className="h-10 rounded-lg bg-gradient-to-br from-[#374151] to-[#111827] flex items-center justify-center">
                      <span className="w-5 h-5 rounded-full bg-white text-[#111827] flex items-center justify-center shadow">
                        <Play className="w-2 h-2 fill-current ml-0.5" />
                      </span>
                    </div>
                  </div>

                  {/* Floating Social icons pill cluster (bottom-right) */}
                  <div className="hidden sm:flex absolute right-5 bottom-5 z-20 rounded-xl bg-white/95 text-[#11140F] px-2.5 py-2 shadow-xl border border-white/70 items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-[#DCFCE7] text-[#15803D] flex items-center justify-center">
                      <MessageCircle className="w-2.5 h-2.5" />
                    </span>
                    <span className="w-5 h-5 rounded-full bg-[#FCE7F3] text-[#BE185D] flex items-center justify-center">
                      <Instagram className="w-2.5 h-2.5" />
                    </span>
                    <span className="w-5 h-5 rounded-full bg-[#DBEAFE] text-[#1D4ED8] flex items-center justify-center">
                      <Mail className="w-2.5 h-2.5" />
                    </span>
                  </div>

                  <MousePointer2 className="hidden sm:block absolute right-[24%] bottom-[29%] z-30 w-8 h-8 text-[#F97316] fill-[#F97316] drop-shadow-md -rotate-12" />
                </div>
              </div>
            </section>

            <hr className="border-border" />

            {/* Get inspired section — 2 starter cards */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold inline-flex items-center gap-1.5">
                  <span>Get inspired</span>
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                </h3>
                <Link
                  href="/pages/new"
                  className="text-xs font-semibold text-brand hover:underline inline-flex items-center gap-1"
                >
                  <span>Browse all 50 templates</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Link
                  href="/pages/new?category=digital_card"
                  className="group rounded-xl bg-surface-1 border border-border hover:border-brand/50 overflow-hidden grid grid-cols-12 transition-all hover:shadow-sm"
                >
                  <div className="col-span-7 p-4 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <h4 className="text-sm font-bold leading-snug text-foreground">
                        Share your contact info with ease
                      </h4>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Connect wherever you go with a digital business card.
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-brand inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                      <span>Get started</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div className="col-span-5 relative bg-gradient-to-br from-[#FBBF24] via-[#F59E0B] to-[#EA8C00] p-2.5 flex items-end justify-center overflow-hidden min-h-[168px]">
                    <div className="w-[112px] translate-y-4">
                      <TemplateThumbnail
                        template={PAGE_TEMPLATE_OUTLINES.find((t) => t.id === 'tpl_classic_card') || PAGE_TEMPLATE_OUTLINES[0]}
                        showCrown={false}
                      />
                    </div>
                    <span className="absolute bottom-2.5 left-2 right-2 mx-auto w-fit px-2.5 py-1 rounded-lg bg-[#0E1F2F] text-white text-[10px] font-bold shadow-lg whitespace-nowrap">
                      Save as contact
                    </span>
                  </div>
                </Link>

                <Link
                  href="/pages/new?category=link_in_bio"
                  className="group rounded-xl bg-surface-1 border border-border hover:border-brand/50 overflow-hidden grid grid-cols-12 transition-all hover:shadow-sm"
                >
                  <div className="col-span-7 p-4 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <h4 className="text-sm font-bold leading-snug text-foreground">
                        Increase traffic to your content
                      </h4>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Drive visitors to your social media, links, and more.
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-brand inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                      <span>Get started</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div className="col-span-5 relative bg-gradient-to-br from-[#FBBF24] via-[#F59E0B] to-[#EA8C00] p-2.5 flex items-end justify-center overflow-hidden min-h-[168px]">
                    <div className="w-[112px] translate-y-4">
                      <TemplateThumbnail
                        template={PAGE_TEMPLATE_OUTLINES.find((t) => t.id === 'tpl_musician_release') || PAGE_TEMPLATE_OUTLINES[0]}
                        showCrown={false}
                      />
                    </div>
                    <span className="absolute bottom-2.5 right-2 px-2 py-1 rounded-lg bg-[#FACC15] text-[#11131C] text-[10px] font-black shadow-lg">
                      New Release
                    </span>
                  </div>
                </Link>
              </div>
            </section>

            {/* Quick peek into diverse templates */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-foreground">Popular templates</h3>
                  <p className="text-xs text-muted-foreground">Each of our 50 templates has its own layout, typography, and colour system.</p>
                </div>
                <Link
                  href="/pages/new"
                  className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  <LayoutTemplate className="w-3.5 h-3.5" />
                  <span>See all 50</span>
                </Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                {['tpl_home_decor_store', 'tpl_cafe_bakery', 'tpl_pharmacy_wellness', 'tpl_real_estate_agent'].map((id) => {
                  const tpl = PAGE_TEMPLATE_OUTLINES.find((t) => t.id === id);
                  if (!tpl) return null;
                  return (
                    <Link key={tpl.id} href={`/pages/new?template=${encodeURIComponent(tpl.id)}`} className="space-y-1.5 group">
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
          <div className="rounded-xl bg-surface-1 border border-border p-6 text-center space-y-2">
            <p className="text-xs text-muted-foreground">No pages match your current filters.</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setKindFilter('all');
                setStatusFilter('all');
              }}
              className="h-8 px-3 rounded-lg bg-surface-2 border border-border text-xs font-semibold cursor-pointer hover:bg-surface-3"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filtered.map((p) => {
              const isDraft = p.publicationState === 'draft';
              const isLive =
                p.publicationState === 'live_paid' ||
                p.publicationState === 'live_free' ||
                p.publicationState === 'live_extension';
              const isExpired = p.publicationState === 'paused_paywall';
              const canPublish = isDraft || isExpired;
              const canExtend =
                (p.publicationState === 'live_free' || isExpired) &&
                !p.extensionUsed;
              return (
                <div
                  key={p.id}
                  className={`rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition-all shadow-xs ${
                    isDraft
                      ? 'border-2 border-dashed border-amber-400/75 dark:border-amber-400/45 bg-amber-50/40 dark:bg-amber-950/15'
                      : isExpired
                      ? 'border border-rose-400/45 bg-rose-50/30 dark:bg-rose-950/15'
                      : 'bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12] hover:border-[#007A52]/35 dark:hover:border-[#00E9A3]/35'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono uppercase text-brand font-semibold">
                        {p.kind.replace(/_/g, ' ')}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider font-semibold border ${
                          isLive
                            ? 'bg-[#007A52]/12 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] border-[#007A52]/25 dark:border-[#00E9A3]/30'
                            : isDraft
                            ? 'bg-amber-500/18 text-amber-800 dark:text-amber-300 border-amber-500/40 font-bold'
                            : isExpired
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35'
                            : 'bg-surface-2 border-border text-muted-foreground'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isLive
                              ? 'bg-[#007A52] dark:bg-[#00E9A3]'
                              : isDraft
                              ? 'border border-amber-600 dark:border-amber-300'
                              : isExpired
                              ? 'bg-rose-500'
                              : 'bg-muted-foreground'
                          }`}
                        />
                        {formatStatusBadge(p)}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold truncate">{p.title}</h3>
                    <p className="text-xs font-mono text-muted-foreground truncate">/p/{p.slug}</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
                    <span className="text-[11px] text-muted-foreground truncate max-w-[120px]">
                      Look: {getLookName(p.lookId)}
                    </span>

                    {confirmDeleteId === p.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingId === p.id}
                          onClick={() => handleDeletePage(p)}
                          className="h-8 px-2.5 rounded-lg bg-destructive text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === p.id ? 'Deleting…' : 'Delete'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-8 px-2.5 rounded-lg bg-surface-2 border border-border text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1">
                        {p.publicationState === 'paused_paywall' ? (
                          <>
                            <Link
                              href="/pricing?plan=pro"
                              className="h-8 px-2.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <span>Upgrade to Pro</span>
                            </Link>
                            {canExtend && (
                              <button
                                type="button"
                                disabled={extendingId === p.id}
                                onClick={() => handleExtendTrial(p)}
                                title="One-time 5-day extension"
                                className="h-8 px-2.5 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <Clock className="w-3 h-3 text-brand" />
                                <span>{extendingId === p.id ? 'Extending…' : 'Extend by 5 days'}</span>
                              </button>
                            )}
                          </>
                        ) : (
                          <>
                            {canPublish && (
                              <button
                                type="button"
                                disabled={publishingId === p.id}
                                onClick={() => handleQuickPublish(p)}
                                className="h-8 px-2.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <Send className="w-3 h-3" />
                                <span>{publishingId === p.id ? 'Publishing…' : 'Publish'}</span>
                              </button>
                            )}
                            {canExtend && (
                              <button
                                type="button"
                                disabled={extendingId === p.id}
                                onClick={() => handleExtendTrial(p)}
                                title="One-time 5-day extension"
                                className="h-8 px-2 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <Clock className="w-3 h-3 text-brand" />
                                <span>{extendingId === p.id ? '…' : 'Extend by 5 days'}</span>
                              </button>
                            )}
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditError(null);
                            const defaults = buildDefaultPageContent(p.templateId || undefined);
                            setEditingPage({
                              ...p,
                              customContent: {
                                ...defaults,
                                ...(p.customContent || {}),
                                items: p.customContent?.items ?? defaults.items,
                                contactRows: p.customContent?.contactRows ?? defaults.contactRows,
                                stats: p.customContent?.stats ?? defaults.stats,
                                socials: { ...(defaults.socials || {}), ...(p.customContent?.socials || {}) },
                              },
                            });
                          }}
                          aria-label={`Edit ${p.title}`}
                          className="h-8 w-8 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border inline-flex items-center justify-center cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(p)}
                          aria-label={`Copy link for ${p.title}`}
                          className="h-8 w-8 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border inline-flex items-center justify-center cursor-pointer"
                        >
                          {copiedId === p.id ? <Check className="w-3.5 h-3.5 text-brand" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        <Link
                          href={`/p/${p.slug}`}
                          title={p.publicationState === 'draft' ? 'Preview your draft page' : 'Open live page'}
                          className="h-8 px-2.5 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium inline-flex items-center gap-1"
                        >
                          <span>{p.publicationState === 'draft' ? 'View draft' : 'Open'}</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(p.id)}
                          aria-label={`Delete ${p.title}`}
                          className="h-8 w-8 rounded-lg text-destructive hover:bg-destructive/10 inline-flex items-center justify-center cursor-pointer"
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

      <Dialog
        open={Boolean(editingPage)}
        onClose={closeEditDialog}
        title="Edit page"
        size="lg"
      >
        {editingPage && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setEditSaving(true);
              setEditError(null);
              try {
                const cc = editingPage.customContent || {};
                const res = await fetch(`/api/pages/${encodeURIComponent(editingPage.id)}`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    title: editingPage.title.trim(),
                    subtitle: editingPage.subtitle || '',
                    ctaLabel: editingPage.ctaLabel || '',
                    ctaUrl: editingPage.ctaUrl || '',
                    lookId: editingPage.lookId,
                    monogram: cc.monogram || '',
                    badgeText: cc.badgeText || '',
                    secondaryCtaLabel: cc.secondaryCtaLabel || '',
                    secondaryCtaUrl: cc.secondaryCtaUrl || '',
                    contactRows: cc.contactRows,
                    stats: cc.stats,
                    items: cc.items,
                    socials: cc.socials,
                  }),
                });
                const d = await res.json().catch(() => ({}));
                if (!res.ok) {
                  setEditError(d.error || 'Could not save changes.');
                  return;
                }
                const savedPage = d.page || {};
                setPages((prev) =>
                  prev.map((row) =>
                    row.id === editingPage.id
                      ? {
                          ...row,
                          ...editingPage,
                          title: savedPage.title ?? editingPage.title.trim(),
                          lookId: savedPage.lookId ?? editingPage.lookId,
                          updatedAt: savedPage.updatedAt ?? new Date().toISOString(),
                        }
                      : row
                  )
                );
                const savedTitle = savedPage.title ?? editingPage.title.trim();
                closeEditDialog();
                showNotice(`Saved changes to "${savedTitle}".`);
              } catch {
                setEditError('Network error saving page changes.');
              } finally {
                setEditSaving(false);
              }
            }}
            className="space-y-3"
          >
            {editError && (
              <div role="alert" className="rounded-lg bg-destructive/10 border border-destructive/30 px-3 py-2 text-xs text-destructive flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{editError}</span>
              </div>
            )}
            <label className="block space-y-1 text-xs">
              <span className="font-medium">Page title</span>
              <input
                required
                value={editingPage.title}
                onChange={(e) => setEditingPage({ ...editingPage, title: e.target.value })}
                className="w-full h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-medium">Subtitle</span>
              <input
                value={editingPage.subtitle || ''}
                onChange={(e) => setEditingPage({ ...editingPage, subtitle: e.target.value })}
                placeholder="Short tagline"
                className="w-full h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs"
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="block space-y-1 text-xs">
                <span className="font-medium">Button text</span>
                <input
                  value={editingPage.ctaLabel || ''}
                  onChange={(e) => setEditingPage({ ...editingPage, ctaLabel: e.target.value })}
                  placeholder="Default CTA"
                  className="w-full h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="font-medium">Button URL</span>
                <input
                  type="url"
                  value={editingPage.ctaUrl || ''}
                  onChange={(e) => setEditingPage({ ...editingPage, ctaUrl: e.target.value })}
                  placeholder="https://…"
                  className="w-full h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs font-mono"
                />
              </label>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="font-medium">Look</span>
              <select
                value={editingPage.lookId}
                onChange={(e) => setEditingPage({ ...editingPage, lookId: e.target.value })}
                className="w-full h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs"
              >
                {LOOKS_CATALOG.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.minTier.toUpperCase()})
                  </option>
                ))}
              </select>
            </label>
            <TemplateFieldsEditor
              templateId={editingPage.templateId}
              value={editingPage.customContent || buildDefaultPageContent(editingPage.templateId || undefined)}
              onChange={(nextContent) => setEditingPage({ ...editingPage, customContent: nextContent })}
              compact
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeEditDialog}
                className="h-8 px-3 rounded-lg bg-surface-2 border border-border text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="h-8 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {editSaving ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
