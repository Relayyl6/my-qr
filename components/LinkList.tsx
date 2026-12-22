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
    const onVisibility = () => {
      if (document.visibilityState === 'visible') router.refresh();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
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
      window.location.reload();
    } catch (err: any) {
      alert('Failed to revert: ' + err.message);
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
      <div className="flex items-center justify-between gap-2 border-b border-[#11140F]/10 dark:border-white/10 pb-3">
        <div className="flex gap-2">
          <button
            onClick={() => setTab('active')}
            className={`rounded-full px-3.5 py-1 text-xs font-medium transition-colors ${
              tab === 'active'
                ? 'bg-[#11140F] text-[#EEF0EA] dark:bg-white dark:text-[#11140F]'
                : 'text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/5'
            }`}
          >
            Active ({activeLinks.length})
          </button>
          <button
            onClick={() => setTab('archived')}
            className={`rounded-full px-3.5 py-1 text-xs font-medium transition-colors ${
              tab === 'archived'
                ? 'bg-[#11140F] text-[#EEF0EA] dark:bg-white dark:text-[#11140F]'
                : 'text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/5'
            }`}
          >
            Archived ({archivedLinks.length})
          </button>
        </div>

        {links.length > 2 && (
          <div className="w-48 sm:w-60">
            <input
              type="text"
              placeholder="Search links…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-full border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.06] px-3 py-1 text-xs text-[#11140F] dark:text-white placeholder:text-[#11140F]/35 dark:placeholder:text-white/35 outline-none focus:border-[#11140F] dark:focus:border-white transition-colors"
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

            return (
              <div
                key={link.id}
                className={`w-full min-w-0 rounded-lg border p-4 sm:p-5 transition-all shadow-xs ${
                  link.isArchived
                    ? 'border-[#11140F]/10 dark:border-white/10 bg-[#11140F]/[0.02] dark:bg-white/[0.02] opacity-80'
                    : 'border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#161A13] hover:border-[#11140F]/30 dark:hover:border-white/30 text-[#11140F] dark:text-white'
                }`}
              >
                {/* Header row: Label & primary actions */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <Link
                      href={`/links/${link.id}`}
                      className="text-[14px] font-semibold text-[#11140F] dark:text-white hover:text-[#2F6B4F] dark:hover:text-[#34D399] truncate transition-colors"
                      title={link.label || 'Untitled link'}
                    >
                      {link.label || 'Untitled link'}
                    </Link>
                    {link.isArchived ? (
                      <span className="text-[10px] text-[#B8842E] bg-[#B8842E]/10 rounded-full px-2 py-0.5 shrink-0 font-medium">
                        Paused
                      </span>
                    ) : link.published === false ? (
                      <span className="text-[10px] text-[#11140F]/70 dark:text-white/75 bg-[#11140F]/[0.07] dark:bg-white/[0.1] rounded-full px-2 py-0.5 shrink-0 font-mono font-medium">
                        Draft
                      </span>
                    ) : (
                      <span className="text-[10px] text-[#2F6B4F] dark:text-emerald-400 bg-[#2F6B4F]/10 dark:bg-emerald-500/20 rounded-full px-2 py-0.5 shrink-0 font-medium">
                        Live
                      </span>
                    )}
                    {link.type === 'landing-page' && (
                      <span className="text-[10px] text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-900/40 rounded-full px-2 py-0.5 shrink-0 font-medium">
                        Mobile Page
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 text-[12px] flex-wrap justify-end">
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

                {/* Content: QR code on left, URL and details on right */}
                <div className="flex items-start gap-3 sm:gap-4 min-w-0">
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

                    {/* AI Feature Action Pills */}
                    {!link.isArchived && (
                      <div className="pt-2 flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setActiveAnalyticsLink(link)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-sky-500/25 bg-sky-50/70 dark:bg-sky-950/30 hover:bg-sky-100/90 dark:hover:bg-sky-900/40 text-sky-900 dark:text-sky-300 text-[11px] font-semibold transition-colors cursor-pointer"
                          title="Inspect device, geo, referrer & daily scan velocity"
                        >
                          <BarChart3 className="w-3 h-3 text-sky-600 dark:text-sky-400 shrink-0" />
                          <span>Analytics</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveRouterLink({ link, tab: 'schedule' })}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                            link.routingRules?.some((r) => (r.conditions as any[]).some((c) => c.type === 'schedule'))
                              ? 'border-emerald-500 bg-emerald-100/90 dark:bg-emerald-950/40 hover:bg-emerald-200/90 dark:hover:bg-emerald-900/50 text-emerald-950 dark:text-emerald-300 font-semibold shadow-xs'
                              : 'border-emerald-600/30 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/20 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/30 text-emerald-900 dark:text-emerald-300'
                          }`}
                        >
                          <Clock className="w-3 h-3 text-emerald-700 shrink-0" />
                          <span>Schedule Matrix</span>
                          {!isAdmin && userTier.toLowerCase() === 'free' && (
                            <PremiumTag tier="pro" label="Schedule Matrix" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveRouterLink({ link, tab: 'ai' })}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                            link.routingRules && link.routingRules.length > 0
                              ? 'border-[#11140F]/30 dark:border-white/20 bg-slate-100/90 dark:bg-white/10 hover:bg-slate-200/90 dark:hover:bg-white/15 text-slate-900 dark:text-white font-semibold shadow-xs'
                              : 'border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.06] hover:bg-slate-50 dark:hover:bg-white/[0.1] text-[#11140F]/80 dark:text-white/80'
                          }`}
                        >
                          {link.routingRules && link.routingRules.length > 0 ? (
                            <>
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse shrink-0" />
                              <Compass className="w-3 h-3 text-slate-800 shrink-0" />
                              <span>Smart Router ({link.routingRules.length})</span>
                            </>
                          ) : (
                            <>
                              <Compass className="w-3 h-3 text-[#11140F]/60 dark:text-white/60 shrink-0" />
                              <span>Smart Router</span>
                            </>
                          )}
                          {!isAdmin && userTier.toLowerCase() === 'free' && (
                            <PremiumTag tier="pro" label="Smart Router" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveArtLink(link)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-purple-500/20 dark:border-purple-500/30 bg-purple-50/60 dark:bg-purple-950/30 hover:bg-purple-100/80 dark:hover:bg-purple-900/40 text-[11px] font-medium text-purple-800 dark:text-purple-300 transition-colors cursor-pointer"
                        >
                          <Palette className="w-3 h-3 text-purple-600" />
                          <span>QR Art Studio</span>
                          {!isAdmin && !['plus', 'ultra'].includes(userTier.toLowerCase()) && (
                            <PremiumTag tier="plus" label="AI QR Art Studio" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActivePageLink(link)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                            link.type === 'landing-page' && link.landingPage?.published
                              ? 'border-blue-400 bg-blue-100/80 text-blue-900 font-semibold'
                              : 'border-blue-500/20 dark:border-blue-500/30 bg-blue-50/60 dark:bg-blue-950/30 hover:bg-blue-100/80 dark:hover:bg-blue-900/40 text-blue-800 dark:text-blue-300'
                          }`}
                        >
                          <Smartphone className="w-3 h-3 text-blue-600" />
                          <span>
                            {link.type === 'landing-page' && link.landingPage?.published
                              ? 'Edit Mobile Page'
                              : 'Prompt-to-Page'}
                          </span>
                          {!isAdmin && !['plus', 'ultra'].includes(userTier.toLowerCase()) && (
                            <PremiumTag tier="plus" label="Mobile Landing Page Builder" />
                          )}
                        </button>
                        <Link
                          href={`/builder/${link.id}`}
                          title="Open in Page Studio visual canvas (3 breakpoints, drag & drop, AI commands)"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-purple-500/30 bg-purple-50/60 dark:bg-purple-950/30 hover:bg-purple-100/80 dark:hover:bg-purple-900/40 text-purple-800 dark:text-purple-300 text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                          <span>Visual Studio (v3)</span>
                        </Link>
                        {isAdmin || ['pro', 'plus', 'ultra'].includes(userTier.toLowerCase()) ? (
                          <a
                            href={`/api/links/${link.id}/export`}
                            download
                            title="Download complete scan history as CSV"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/10 hover:bg-[#EEF0EA] dark:hover:bg-white/15 text-[11px] font-medium text-[#11140F]/75 dark:text-white/80 transition-colors"
                          >
                            <Download className="w-3 h-3 text-[#11140F]/60 dark:text-white/60" />
                            Export CSV
                          </a>
                        ) : (
                          <a
                            href="/pricing"
                            title="Unlock CSV scan history downloads on Pro, Plus, or Ultra"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#11140F]/10 dark:border-white/10 bg-[#11140F]/[0.03] dark:bg-white/5 text-[11px] font-medium text-[#11140F]/45 dark:text-white/45 hover:text-[#11140F] dark:hover:text-white transition-colors"
                          >
                            <Download className="w-3 h-3 opacity-40" />
                            CSV (Pro)
                          </a>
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
          <div className="w-full max-w-xl my-auto">
            <AiRoutingComposer
              linkId={activeRouterLink.link.id}
              shortCode={activeRouterLink.link.shortCode}
              defaultDestination={activeRouterLink.link.destinationUrl}
              userTier={userTier}
              isAdmin={isAdmin}
              initialTab={activeRouterLink.tab}
              onRulesUpdated={() => window.location.reload()}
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
          <div className="w-full max-w-2xl my-auto">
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
          <div className="w-full max-w-6xl mb-12">
            <LandingPageEditor
              linkId={activePageLink.id}
              shortCode={activePageLink.shortCode}
              destinationUrl={activePageLink.destinationUrl}
              initialSpec={activePageLink.landingPage?.spec}
              isCurrentlyActive={activePageLink.type === 'landing-page' && Boolean(activePageLink.landingPage?.published)}
              userTier={userTier}
              isAdmin={isAdmin}
              onSaved={() => {
                window.location.reload();
              }}
              onReverted={() => {
                window.location.reload();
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
