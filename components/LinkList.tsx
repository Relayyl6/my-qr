'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { deleteLink, updateLink, toggleArchiveLink, checkDestinationHealth, publishQrLink } from '@/app/actions';
import QrCodeCard from './QrCodeCard';
import DeleteConfirmModal from './DeleteConfirmModal';
import ConfirmModal from './ConfirmModal';
import AiRoutingComposer from './AiRoutingComposer';
import QrArtStudio from './QrArtStudio';
import LandingPageEditor from './LandingPageEditor';
import ScanAnalyticsModal from './ScanAnalyticsModal';
import { FeatureUpgradeModal, PremiumTag } from './PublishDraftBar';
import { evaluatePublishRequirements, getRoutingFeatureKeys, type GatedFeatureKey } from '@/lib/plans';
import { Sparkles, Compass, Palette, Smartphone, Activity, CheckCircle2, AlertTriangle, Download, ExternalLink, Clock, RotateCcw, BarChart3, Send } from 'lucide-react';
import { revertLinkToDirectDestinationAction } from '@/lib/ai/features/route-resolver';
import { APP_URL } from '@/lib/config';
import { MODAL_SIZES } from '@/lib/modalSizes';
import { formatShortUrl } from '@/lib/short-url';
import { playAudioClick } from '@/lib/theme';

interface QrLink {
  id: string;
  shortCode: string;
  destinationUrl: string;
  label: string | null;
  type?: string;
  published?: boolean;
  isArchived: boolean;
  scanCount: number;
  lastScannedAt: Date | null;
  landingPage?: { id: string; spec: any; published: boolean } | null;
  customDomain?: { id: string; domain: string } | null;
  routingRules?: any[];
}

function timeAgo(date: Date | null) {
  if (!date) return 'Never scanned';
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return 'Scanned just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `Scanned ${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Scanned ${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `Scanned ${days}d ago`;
}

export default function LinkList({
  links,
  userTier = 'free',
  isAdmin = false,
}: {
  links: QrLink[];
  userTier?: string;
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'active' | 'archived'>('active');
  const [pendingDeleteLink, setPendingDeleteLink] = useState<QrLink | null>(null);
  const [origin, setOrigin] = useState('');
  const [healthMap, setHealthMap] = useState<Record<string, { ok: boolean; status?: number; error?: string }>>({});
  const [checkingHealthId, setCheckingHealthId] = useState<string | null>(null);
  const [revertingId, setRevertingId] = useState<string | null>(null);
  const [revertTargetId, setRevertTargetId] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [linkActionError, setLinkActionError] = useState<Record<string, string>>({});
  const [upgradePrompt, setUpgradePrompt] = useState<{
    features: GatedFeatureKey[];
    extraSlotNeeded?: number;
  } | null>(null);

  // AI Feature Modals state
  const [activeRouterLink, setActiveRouterLink] = useState<{ link: QrLink; tab: 'schedule' | 'ai' | 'rules' } | null>(null);
  const [activeArtLink, setActiveArtLink] = useState<QrLink | null>(null);
  const [activePageLink, setActivePageLink] = useState<QrLink | null>(null);
  const [activeAnalyticsLink, setActiveAnalyticsLink] = useState<QrLink | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setOrigin(window.location.origin);

    const onFocus = () => router.refresh();
    // Removed duplicate unthrottled focus/visibility router.refresh() listener — WorkspaceShell handles throttled focus refresh.
  }, [router]);

  const handleQuickRevert = (linkId: string) => {
    setRevertTargetId(linkId);
  };

  const executeQuickRevert = async () => {
    if (!revertTargetId) return;
    const linkId = revertTargetId;
    setRevertingId(linkId);
    try {
      await revertLinkToDirectDestinationAction(linkId);
      setRevertTargetId(null);
      router.refresh();
    } catch (err: any) {
      setLinkActionError((prev) => ({
        ...prev,
        [linkId]: 'Failed to revert: ' + (err?.message || 'Unexpected error'),
      }));
      setRevertTargetId(null);
    } finally {
      setRevertingId(null);
    }
  };

  const handleCheckHealth = async (id: string, url: string) => {
    setCheckingHealthId(id);
    const result = await checkDestinationHealth(url);
    setHealthMap((prev) => ({ ...prev, [id]: result }));
    setCheckingHealthId(null);
  };

  const handleCopy = (id: string, shortUrl: string) => {
    playAudioClick();
    navigator.clipboard.writeText(shortUrl);
    setCopiedId(id);
    setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 1800);
  };

  const activeLinks = useMemo(() => links.filter((l) => !l.isArchived), [links]);
  const archivedLinks = useMemo(() => links.filter((l) => l.isArchived), [links]);

  const currentTabLinks = tab === 'active' ? activeLinks : archivedLinks;

  const filteredLinks = useMemo(() => {
    if (!search.trim()) return currentTabLinks;
    const query = search.toLowerCase();
    return currentTabLinks.filter(
      (l) =>
        l.shortCode.toLowerCase().includes(query) ||
        (l.label && l.label.toLowerCase().includes(query)) ||
        l.destinationUrl.toLowerCase().includes(query)
    );
  }, [currentTabLinks, search]);

  if (links.length === 0) {
    return (
      <div className="w-full min-w-0 rounded-xl border border-dashed border-[#11140F]/20 p-8 sm:p-10 text-center">
        <p className="text-[14px] text-[#11140F]/55">No links yet.</p>
        <p className="mt-1 text-[13px] text-[#11140F]/40">Create one on the left to see it here.</p>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-4">
      {/* Tab Switcher: Active vs Archived */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-b border-[#11140F]/10 dark:border-white/10 pb-3">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setTab('active')}
            className={`rounded-full px-3.5 py-1.5 sm:py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'active'
                ? 'bg-[#11140F] text-[#EEF0EA] dark:bg-white dark:text-[#11140F]'
                : 'text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/5'
            }`}
          >
            Active ({activeLinks.length})
          </button>
          <button
            onClick={() => setTab('archived')}
            className={`rounded-full px-3.5 py-1.5 sm:py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'archived'
                ? 'bg-[#11140F] text-[#EEF0EA] dark:bg-white dark:text-[#11140F]'
                : 'text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/5'
            }`}
          >
            Archived ({archivedLinks.length})
          </button>
        </div>

        {links.length > 2 && (
          <div className="w-full sm:w-56">
            <input
              type="text"
              placeholder="Search links…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-full border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.06] px-3 py-1.5 sm:py-1 text-xs text-[#11140F] dark:text-white placeholder:text-[#11140F]/35 dark:placeholder:text-white/35 outline-none focus:border-[#11140F] dark:focus:border-white transition-colors"
            />
          </div>
        )}
      </div>

      <div className="space-y-3 w-full min-w-0">
        {filteredLinks.length === 0 ? (
          <div className="w-full min-w-0 rounded-xl border border-dashed border-[#11140F]/15 dark:border-white/15 p-6 text-center text-xs text-[#11140F]/40 dark:text-white/40">
            No {tab} links match your search.
          </div>
        ) : (
          filteredLinks.map((link) => {
            const shortUrl = formatShortUrl(
              { shortCode: link.shortCode, customDomain: link.customDomain?.domain || null },
              { domain: link.customDomain?.domain || origin || APP_URL }
            );

            const isDraft = !link.isArchived && link.published === false;
            return (
              <div
                key={link.id}
                className={`w-full min-w-0 rounded-2xl p-4 sm:p-5 transition-all shadow-xs ${
                  link.isArchived
                    ? 'border border-[#11140F]/10 dark:border-white/10 bg-[#11140F]/[0.02] dark:bg-white/[0.02] opacity-75'
                    : isDraft
                    ? 'border-2 border-dashed border-amber-400/75 dark:border-amber-400/45 bg-amber-50/40 dark:bg-amber-950/15 text-[#11140F] dark:text-white'
                    : 'border border-[#11140F]/12 dark:border-white/[0.12] bg-white dark:bg-[#0D110E] hover:border-[#007A52]/35 dark:hover:border-[#00E9A3]/35 text-[#11140F] dark:text-white'
                }`}
              >
                {/* Header row: Label & primary actions */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <Link
                      href={`/links/${link.id}`}
                      className="text-[14px] font-semibold text-[#11140F] dark:text-white hover:text-[#007A52] dark:hover:text-[#00E9A3] truncate transition-colors"
                      title={link.label || 'Untitled link'}
                    >
                      {link.label || 'Untitled link'}
                    </Link>
                    {link.isArchived ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-slate-600 dark:text-slate-300 bg-slate-500/12 border border-slate-500/25 rounded-full px-2 py-0.5 shrink-0 font-semibold">
                        Paused
                      </span>
                    ) : isDraft ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-bold text-amber-800 dark:text-amber-300 bg-amber-500/18 border border-amber-500/40 rounded-full px-2 py-0.5 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full border border-amber-600 dark:border-amber-300" />
                        Draft · Not public
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-semibold text-[#007A52] dark:text-[#00E9A3] bg-[#007A52]/12 dark:bg-[#00E9A3]/15 border border-[#007A52]/25 dark:border-[#00E9A3]/30 rounded-full px-2 py-0.5 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#007A52] dark:bg-[#00E9A3]" />
                        Live
                      </span>
                    )}
                    {link.type === 'landing-page' && (
                      <span className="text-[10px] text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-900/40 rounded-full px-2 py-0.5 shrink-0 font-medium">
                        Mobile Page
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 text-[12px] flex-wrap sm:justify-end">
                    {link.published === false && !link.isArchived && (
                      <button
                        type="button"
                        disabled={publishingId === link.id}
                        onClick={async () => {
                          setPublishingId(link.id);
                          setLinkActionError((prev) => ({ ...prev, [link.id]: '' }));
                          const res = await publishQrLink(link.id);
                          setPublishingId(null);
                          if (!res.success) {
                            if (res.requiredPlan) {
                              const featuresUsed: GatedFeatureKey[] = [
                                ...getRoutingFeatureKeys(link.routingRules),
                              ];
                              if (link.customDomain?.id) featuresUsed.push('custom_domain');
                              if (link.type === 'landing-page' || link.landingPage?.published) {
                                featuresUsed.push('landing_page');
                              }
                              const publishedCount = links.filter(
                                (l) => !l.isArchived && l.published !== false && l.id !== link.id
                              ).length;
                              setUpgradePrompt({
                                features: featuresUsed,
                                extraSlotNeeded: publishedCount + 1,
                              });
                            } else {
                              setLinkActionError((prev) => ({
                                ...prev,
                                [link.id]: res.message || 'Could not publish link right now.',
                              }));
                            }
                          } else {
                            router.refresh();
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-[#2F6B4F] dark:bg-[#34D399] px-2.5 py-1 text-[11px] font-semibold text-white dark:text-[#09110D] hover:opacity-90 transition-opacity cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        <span>{publishingId === link.id ? 'Publishing…' : 'Publish'}</span>
                      </button>
                    )}
                    {editingId !== link.id && !link.isArchived && (
                      <button
                        onClick={() => setEditingId(link.id)}
                        className="font-medium text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white transition-colors cursor-pointer"
                      >
                        Edit
                      </button>
                    )}
                    <button
                      onClick={() => toggleArchiveLink(link.id)}
                      className="font-medium text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white transition-colors cursor-pointer"
                      title={link.isArchived ? 'Restore link redirect' : 'Pause link redirect'}
                    >
                      {link.isArchived ? 'Restore' : 'Pause'}
                    </button>
                    <button
                      onClick={() => setPendingDeleteLink(link)}
                      className="font-medium text-[#B8842E] hover:text-[#8A631F] transition-colors cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {linkActionError[link.id] && (
                  <div className="mb-3 rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-[#11140F]/[0.03] dark:bg-white/[0.04] px-3 py-2 text-[12px] text-[#11140F]/80 dark:text-white/80">
                    {linkActionError[link.id]}
                  </div>
                )}

                {/* Content: QR code stacked cleanly on mobile, left-aligned on sm+ */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-start gap-3 sm:gap-4 min-w-0">
                  <QrCodeCard
                    linkId={link.id}
                    published={link.published !== false}
                    shortCode={link.shortCode}
                    label={link.label}
                    customDomain={link.customDomain?.domain}
                    userTier={userTier}
                    isAdmin={isAdmin}
                  />

                  <div className="flex-1 min-w-0 space-y-2">
                    {/* Short URL + Copy Button */}
                    <div className="flex items-center gap-1.5 min-w-0">
                      <a
                        href={shortUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] sm:text-[13px] text-[#11140F]/80 dark:text-emerald-400 font-medium hover:underline transition-colors truncate font-mono min-w-0 flex-1"
                        style={{ fontFamily: 'var(--font-mono)' }}
                      >
                        {shortUrl.replace(/^https?:\/\//, '')}
                      </a>
                      <button
                        onClick={() => handleCopy(link.id, shortUrl)}
                        className="shrink-0 rounded-full border border-[#11140F]/15 dark:border-white/15 px-2 py-0.5 text-[10px] sm:text-[11px] text-[#11140F]/60 dark:text-white/60 hover:border-[#11140F]/30 dark:hover:border-white/30 hover:text-[#11140F] dark:hover:text-white bg-white dark:bg-white/[0.05] transition-colors"
                      >
                        {copiedId === link.id ? 'Copied' : 'Copy'}
                      </button>
                    </div>

                    {/* Destination URL */}
                    {editingId === link.id ? (
                      <form
                        action={async (formData) => {
                          const res = await updateLink(link.id, formData);
                          if (!res.success && res.message) {
                            setLinkActionError((prev) => ({ ...prev, [link.id]: res.message! }));
                          } else {
                            setEditingId(null);
                            router.refresh();
                          }
                        }}
                        className="space-y-2 w-full min-w-0"
                      >
                        <input
                          type="url"
                          name="destinationUrl"
                          defaultValue={link.destinationUrl}
                          required
                          className="w-full min-w-0 rounded-lg border border-[#11140F]/15 p-2 text-[12px] sm:text-[13px] outline-none focus:border-[#11140F]"
                        />
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            className="rounded-full bg-[#11140F] px-3.5 py-1 text-[11px] sm:text-[12px] font-medium text-white"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-full border border-[#11140F]/15 px-3.5 py-1 text-[11px] sm:text-[12px] text-[#11140F]/70"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (link.type === 'landing-page' || Boolean(link.landingPage?.published) || (link.routingRules && link.routingRules.length > 0)) ? (
                      <div className="rounded-xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/70 dark:bg-blue-950/30 p-3 min-w-0 w-full space-y-1.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-blue-900 dark:text-blue-200 flex-wrap">
                            <span className="w-2 h-2 rounded-full bg-blue-600 dark:bg-blue-400 animate-pulse shrink-0" />
                            {(link.type === 'landing-page' || Boolean(link.landingPage?.published)) ? (
                              <>
                                <span>Mobile Page Live</span>
                                <a
                                  href={`/page/${link.shortCode}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[10.5px] font-mono bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-200 hover:text-blue-950 px-1.5 py-0.5 rounded underline flex items-center gap-0.5"
                                >
                                  /page/{link.shortCode}
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              </>
                            ) : (
                              <span>Smart Routing Active ({link.routingRules?.length} {link.routingRules?.length === 1 ? 'rule' : 'rules'})</span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleQuickRevert(link.id)}
                            disabled={revertingId === link.id}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:text-red-700 underline cursor-pointer"
                            title="Clear active overrides and route scans directly to Target Address"
                          >
                            <RotateCcw className="w-3 h-3" />
                            {revertingId === link.id ? 'Reverting…' : 'Revert to Direct URL'}
                          </button>
                        </div>
                        <p className="text-[11px] text-blue-800/80 dark:text-blue-200/80 truncate">
                          Target address: <span className="font-mono text-blue-950 dark:text-white font-medium">{link.destinationUrl}</span>
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-lg bg-[#EEF0EA] dark:bg-white/[0.04] border border-[#11140F]/10 dark:border-white/10 p-2 min-w-0 w-full overflow-hidden">
                        <p className="text-[9px] text-[#11140F]/60 dark:text-white/40 uppercase tracking-wider font-semibold">
                          Destination
                        </p>
                        <p className="truncate text-[11px] sm:text-[12px] font-medium text-[#11140F]/90 dark:text-white/90 mt-0.5" title={link.destinationUrl}>
                          {link.destinationUrl}
                        </p>
                      </div>
                    )}

                    {/* Destination Health Sentinel */}
                    <div className="flex items-center gap-2 text-[11px]">
                      {healthMap[link.id] ? (
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-medium ${
                            healthMap[link.id].ok
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-red-50 text-red-800 border border-red-200'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              healthMap[link.id].ok ? 'bg-emerald-600' : 'bg-red-600'
                            }`}
                          />
                          {healthMap[link.id].ok
                            ? `Live (${healthMap[link.id].status || 200} OK)`
                            : `Offline / Error (${healthMap[link.id].error || `HTTP ${healthMap[link.id].status}`})`}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCheckHealth(link.id, link.destinationUrl)}
                          disabled={checkingHealthId === link.id}
                          className="inline-flex items-center gap-1 text-[11px] text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white transition-colors"
                        >
                          <Activity className={`w-3 h-3 ${checkingHealthId === link.id ? 'animate-spin' : ''}`} />
                          {checkingHealthId === link.id ? 'Pinging URL…' : 'Ping link health'}
                        </button>
                      )}
                    </div>


                    {/* Scan count & relative time (click to view full analytics) */}
                    <div className="text-[11px] text-[#11140F]/45 dark:text-white/50 truncate flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setActiveAnalyticsLink(link)}
                        className="inline-flex items-center gap-1 hover:text-emerald-700 dark:hover:text-[#34D399] transition-colors cursor-pointer"
                        title="View detailed scan & device analytics"
                      >
                        <BarChart3 className="w-3 h-3 text-emerald-600 dark:text-[#34D399]" />
                        <strong className="text-[#11140F] dark:text-white font-semibold underline decoration-dotted">
                          {link.scanCount}
                        </strong>{' '}
                        scans
                      </button>
                      <span>&middot;</span>
                      <span>{timeAgo(link.lastScannedAt)}</span>
                    </div>

                    {/* Decompressed Primary Actions — full routing/studio/export live on /links/[id] */}
                    {!link.isArchived && (
                      <div className="pt-2.5 flex items-center gap-2 flex-wrap">
                        <Link
                          href={`/links/${link.id}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#06110C] text-[12px] font-semibold hover:opacity-90 transition-opacity"
                        >
                          <span>Manage &amp; Route</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setActiveAnalyticsLink(link)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.06] hover:bg-[#EEF0EA] dark:hover:bg-white/12 text-[#11140F] dark:text-white text-[12px] font-medium transition-colors cursor-pointer"
                          title="Inspect device, geo, referrer & daily scan velocity"
                        >
                          <BarChart3 className="w-3.5 h-3.5 text-emerald-600 dark:text-[#34D399] shrink-0" />
                          <span>Analytics</span>
                        </button>
                        {link.routingRules && link.routingRules.length > 0 && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 text-[11px] font-mono font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            {link.routingRules.length} {link.routingRules.length === 1 ? 'rule' : 'rules'}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* AI Smart Destination Router Modal */}
      {mounted && activeRouterLink && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveRouterLink(null);
          }}
        >
          <div className={`${MODAL_SIZES.studio} my-auto`}>
            <AiRoutingComposer
              linkId={activeRouterLink.link.id}
              shortCode={activeRouterLink.link.shortCode}
              defaultDestination={activeRouterLink.link.destinationUrl}
              userTier={userTier}
              isAdmin={isAdmin}
              initialTab={activeRouterLink.tab}
              onRulesUpdated={() => {
                setActiveRouterLink(null);
                router.refresh();
              }}
              onClose={() => setActiveRouterLink(null)}
            />
          </div>
        </div>,
        document.body
      )}

      {/* AI QR Art Studio Modal */}
      {mounted && activeArtLink && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveArtLink(null);
          }}
        >
          <div className={`${MODAL_SIZES.wide} my-auto`}>
            <QrArtStudio
              linkId={activeArtLink.id}
              published={activeArtLink.published !== false}
              shortCode={activeArtLink.shortCode}
              destinationUrl={activeArtLink.destinationUrl}
              label={activeArtLink.label}
              userTier={userTier}
              isAdmin={isAdmin}
              onClose={() => setActiveArtLink(null)}
            />
          </div>
        </div>,
        document.body
      )}

      {/* AI Instant Mobile Landing Page Modal */}
      {mounted && activePageLink && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-xl flex items-start justify-center p-4 sm:p-6 pt-8 sm:pt-12 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActivePageLink(null);
          }}
        >
          <div className={`${MODAL_SIZES.studio} mb-12`}>
            <LandingPageEditor
              linkId={activePageLink.id}
              shortCode={activePageLink.shortCode}
              destinationUrl={activePageLink.destinationUrl}
              initialSpec={activePageLink.landingPage?.spec}
              isCurrentlyActive={activePageLink.type === 'landing-page' && Boolean(activePageLink.landingPage?.published)}
              userTier={userTier}
              isAdmin={isAdmin}
              onSaved={() => {
                setActivePageLink(null);
                router.refresh();
              }}
              onReverted={() => {
                setActivePageLink(null);
                router.refresh();
              }}
              onClose={() => setActivePageLink(null)}
            />
          </div>
        </div>,
        document.body
      )}

      {/* Custom Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={Boolean(pendingDeleteLink)}
        onClose={() => setPendingDeleteLink(null)}
        title={pendingDeleteLink?.label || pendingDeleteLink?.shortCode || ''}
        isArchived={pendingDeleteLink?.isArchived}
        onConfirmArchive={
          pendingDeleteLink && !pendingDeleteLink.isArchived
            ? () => toggleArchiveLink(pendingDeleteLink.id)
            : undefined
        }
        onConfirmDelete={
          pendingDeleteLink ? () => deleteLink(pendingDeleteLink.id) : () => {}
        }
      />

      <ScanAnalyticsModal
        isOpen={Boolean(activeAnalyticsLink)}
        kind="qrlink"
        itemId={activeAnalyticsLink?.id || ''}
        initialTitle={activeAnalyticsLink?.label || activeAnalyticsLink?.shortCode}
        onClose={() => {
          setActiveAnalyticsLink(null);
          router.refresh();
        }}
      />

      <ConfirmModal
        isOpen={!!revertTargetId}
        onClose={() => setRevertTargetId(null)}
        onConfirm={executeQuickRevert}
        title="Revert Link Destination"
        description="Revert this link back to direct URL redirection? Any active Smart Routing rules or Mobile Page overrides will be cleared so scans go straight to the target address."
        confirmLabel="Revert to Direct URL"
        isDestructive={false}
        loading={!!revertingId}
      />

      <FeatureUpgradeModal
        open={Boolean(upgradePrompt)}
        onClose={() => setUpgradePrompt(null)}
        evaluation={evaluatePublishRequirements({
          userTier,
          isAdmin,
          features: upgradePrompt?.features || [],
          quotas: upgradePrompt?.extraSlotNeeded
            ? [
                {
                  key: 'link_slots',
                  neededTotal: upgradePrompt.extraSlotNeeded,
                  selector: (e) => e.link_slots,
                },
              ]
            : [],
        })}
        returnTo="/#workspace?section=links"
      />
    </div>
  );
}
