'use client';

import React from 'react';
import {
  BarChart3,
  Check,
  Copy,
  ExternalLink,
  Eye,
  Link2,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Send,
  Share2,
  Trash2,
} from 'lucide-react';
import { ShortenerToolSkeleton } from '@/components/WorkspaceSkeletons';
import type { PlanEntitlements } from '@/lib/plans';
import type { MicroItem, OpenShareFn } from './types';

interface ShortenerSectionProps {
  shorteners: MicroItem[];
  loading: boolean;
  entitlements: PlanEntitlements;
  copiedId: string | null;
  publishingItemId: string | null;
  onCreate: () => void;
  onEdit: (link: MicroItem) => void;
  onAnalytics: (link: MicroItem) => void;
  onQuickQr: (link: MicroItem) => void;
  onShare: OpenShareFn;
  onCopyLink: (path: string, id: string) => void;
  onPublish: (link: MicroItem) => void;
  onPrint: (link: MicroItem) => void;
  onDelete: (target: { id: string; title: string }) => void;
}

export default function ShortenerSection({
  shorteners,
  loading,
  entitlements,
  copiedId,
  publishingItemId,
  onCreate,
  onEdit,
  onAnalytics,
  onQuickQr,
  onShare,
  onCopyLink,
  onPublish,
  onPrint,
  onDelete,
}: ShortenerSectionProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F7F8F5] dark:bg-[#0E1017] p-4 rounded-xl border border-[#11140F]/5 dark:border-white/10">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-[#11140F] dark:text-white">Branded Link Shortener (307 Engine)</h3>
            <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-md bg-[#11140F]/5 dark:bg-white/10 text-[#11140F]/70 dark:text-white/70">
              {shorteners.filter((s) => s.active).length} / {entitlements.microsaas.shortener === null ? 'Unlimited' : entitlements.microsaas.shortener} published
            </span>
            <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 flex items-center gap-1">
              <BarChart3 className="w-3 h-3" />
              {shorteners.reduce((sum, s) => sum + (s.scansCount || 0), 0)} total clicks
            </span>
          </div>
          <p className="text-xs text-[#11140F]/60 dark:text-white/60 mt-0.5">
            High-speed short links with UTM campaign auto-tagging and device OS routing (iOS vs Android).
          </p>
        </div>
        <button
          type="button"
          data-tour="shortener-create-btn"
          onClick={onCreate}
          className="min-h-[44px] py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 transition-all inline-flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create Short Link</span>
        </button>
      </div>

      {loading ? (
        <ShortenerToolSkeleton />
      ) : shorteners.length === 0 ? (
        <div className="py-12 text-center border-2 border-dashed border-[#11140F]/10 dark:border-white/10 rounded-2xl p-6 space-y-3">
          <Link2 className="w-8 h-8 mx-auto text-[#11140F]/30 dark:text-white/30" />
          <div className="text-sm font-semibold text-[#11140F] dark:text-white">No Short Links Created Yet</div>
          <p className="text-xs text-[#11140F]/60 dark:text-white/60 max-w-sm mx-auto">
            Shorten long URLs with custom vanity slugs, UTM analytics tags, and smart device OS routing.
          </p>
          <button
            type="button"
            onClick={onCreate}
            className="py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Short Link</span>
          </button>
        </div>
      ) : (
        <>
          {/* Mobile Cards View */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {shorteners.map((link) => {
              const spec = link.spec || {};
              const shortPath = spec.rootShortCode ? `/${spec.rootShortCode}` : `/s/${link.slug}`;
              return (
                <div
                  key={link.id}
                  className={`p-4 rounded-2xl space-y-3 overflow-hidden shadow-xs ${
                    !link.active
                      ? 'border-2 border-dashed border-amber-400/75 dark:border-amber-400/45 bg-amber-50/40 dark:bg-amber-950/15'
                      : 'border border-[#11140F]/12 dark:border-white/12 bg-white dark:bg-[#11140F]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-bold text-sm text-[#11140F] dark:text-white truncate">{link.title}</span>
                        {link.active ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-[#007A52]/12 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] border border-[#007A52]/25 dark:border-[#00E9A3]/30 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#007A52] dark:bg-[#00E9A3]" />
                            Live
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-bold px-2 py-0.5 rounded-full bg-amber-500/18 text-amber-800 dark:text-amber-300 border border-amber-500/40 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full border border-amber-600 dark:border-amber-300" />
                            Draft
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-xs text-[#2F6B4F] dark:text-[#34D399] font-semibold truncate">
                        {shortPath}
                      </div>
                      <div className="font-mono text-[11px] text-[#11140F]/50 dark:text-white/50 truncate mt-0.5">
                        {spec.destinationUrl}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAnalytics(link)}
                        className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full bg-[#F4F6F2] dark:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 border border-[#11140F]/10 dark:border-white/10 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <BarChart3 className="w-3 h-3 text-[#2F6B4F] dark:text-[#34D399]" />
                        <span>{link.scansCount} clicks</span>
                      </button>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#11140F]/8 dark:border-white/10 space-y-2">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      <a
                        href={shortPath}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[36px] px-2 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 border border-[#11140F]/8 dark:border-white/10"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span>Open</span>
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          onShare(shortPath, link, 'Short Link', link.spec?.destinationUrl || undefined)
                        }
                        className="min-h-[36px] px-2 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer border border-[#11140F]/8 dark:border-white/10"
                        title="Share link & QR"
                      >
                        <Share2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Share</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onCopyLink(shortPath, link.id)}
                        className="min-h-[36px] px-2 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer border border-[#11140F]/8 dark:border-white/10"
                      >
                        {copiedId === link.id ? <Check className="w-3.5 h-3.5 text-[#34D399] shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                        <span>{copiedId === link.id ? 'Copied' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(link)}
                        className="min-h-[36px] px-2 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer border border-[#11140F]/8 dark:border-white/10"
                      >
                        <Pencil className="w-3.5 h-3.5 shrink-0" />
                        <span>Edit</span>
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {!link.active && (
                        <>
                          <button
                            type="button"
                            disabled={publishingItemId === link.id}
                            onClick={() => onPublish(link)}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#09110D] text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            {publishingItemId === link.id ? 'Publishing…' : 'Publish'}
                          </button>
                          <a
                            href={shortPath}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1 border border-[#11140F]/12 dark:border-white/12 whitespace-nowrap"
                            title="Preview Draft Redirect"
                          >
                            <Eye className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                            <span>Draft</span>
                          </a>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => onQuickQr(link)}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer border border-[#11140F]/12 dark:border-white/12"
                      >
                        <QrCode className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                        <span>QR</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onAnalytics(link)}
                        className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer border border-[#11140F]/12 dark:border-white/12"
                      >
                        <BarChart3 className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                        <span>Stats</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onPrint(link)}
                        className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer border border-[#11140F]/12 dark:border-white/12"
                      >
                        <Printer className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                        <span>Print</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete({ id: link.id, title: link.title || 'Short Link' })}
                        className="min-w-[36px] min-h-[36px] p-2 rounded-xl text-[#11140F]/45 dark:text-white/45 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 border border-[#11140F]/10 dark:border-white/10 hover:border-red-500/25 cursor-pointer shrink-0 flex items-center justify-center"
                        title="Delete Link"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#11140F]/10 dark:border-white/10 text-[#11140F]/45 dark:text-white/40 text-[10.5px] uppercase tracking-wider font-mono">
                  <th className="pb-2.5 pr-4 font-medium">Link</th>
                  <th className="pb-2.5 pr-4 font-medium">Destination</th>
                  <th className="pb-2.5 pr-4 font-medium">Config</th>
                  <th className="pb-2.5 pr-6 font-medium text-right">Clicks</th>
                  <th className="pb-2.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#11140F]/[0.06] dark:divide-white/[0.06]">
                {shorteners.map((link) => {
                  const spec = link.spec || {};
                  const shortPath = spec.rootShortCode ? `/${spec.rootShortCode}` : `/s/${link.slug}`;
                  const metaTags: Array<{ label: string; warn?: boolean }> = [];
                  if (spec.utmCampaign) metaTags.push({ label: 'UTM' });
                  if (spec.iosUrl || spec.androidUrl) metaTags.push({ label: 'OS Route' });
                  if (spec.ogTitle || spec.ogImage) metaTags.push({ label: 'OG' });
                  if (spec.password) metaTags.push({ label: 'PIN' });
                  if (spec.maxClicks) metaTags.push({ label: `Cap ${spec.maxClicks}` });
                  if (spec.expiresAt) {
                    metaTags.push({
                      label: `Exp ${new Date(spec.expiresAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`,
                      warn: true,
                    });
                  }
                  const iconBtn =
                    'w-7 h-7 rounded-md inline-flex items-center justify-center text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/[0.06] dark:hover:bg-white/[0.08] transition-colors cursor-pointer';
                  return (
                    <tr
                      key={link.id}
                      className={`transition-colors ${
                        !link.active
                          ? 'bg-[#11140F]/[0.02] dark:bg-white/[0.02] hover:bg-[#11140F]/[0.035] dark:hover:bg-white/[0.04] border-l-2 border-l-[#11140F]/30 dark:border-l-white/30'
                          : 'hover:bg-[#11140F]/[0.02] dark:hover:bg-white/[0.03]'
                      }`}
                    >
                      <td className={`py-3.5 pr-4 max-w-[280px] ${!link.active ? 'pl-3' : ''}`}>
                        <div className="font-semibold text-[13.5px] leading-snug text-[#11140F] dark:text-white truncate">
                          {link.title}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="font-mono text-[11.5px] text-[#007A52] dark:text-[#00E9A3] font-medium">
                            {shortPath}
                          </span>
                          {link.active ? (
                            <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#11140F]/50 dark:text-white/50">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#007A52] dark:bg-[#00E9A3]" />
                              Live
                            </span>
                          ) : (
                            <span className="px-1.5 py-px rounded text-[10px] font-medium bg-amber-50 dark:bg-amber-500/12 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-500/25">
                              Draft
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 pr-4 max-w-[220px] truncate text-[#11140F]/55 dark:text-white/55 font-mono text-[11px]">
                        {spec.destinationUrl}
                      </td>
                      <td className="py-3.5 pr-4">
                        {metaTags.length === 0 ? (
                          <span className="text-[11px] text-[#11140F]/30 dark:text-white/30">—</span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1">
                            {metaTags.map((tag) => (
                              <span
                                key={tag.label}
                                className={`px-1.5 py-0.5 rounded text-[10.5px] font-medium whitespace-nowrap ${
                                  tag.warn
                                    ? 'bg-rose-500/[0.08] text-rose-700 dark:text-rose-300'
                                    : 'bg-[#11140F]/[0.045] dark:bg-white/[0.06] text-[#11140F]/65 dark:text-white/60'
                                }`}
                              >
                                {tag.label}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 pr-6 text-right font-mono font-semibold text-[13px] tabular-nums text-[#11140F] dark:text-white">
                        <button
                          type="button"
                          onClick={() => onAnalytics(link)}
                          className="px-1.5 py-0.5 rounded hover:bg-[#11140F]/[0.06] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
                          title="View click analytics"
                        >
                          {link.scansCount}
                        </button>
                      </td>
                      <td className="py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-0.5">
                          {!link.active && (
                            <button
                              type="button"
                              disabled={publishingItemId === link.id}
                              onClick={() => onPublish(link)}
                              className="h-7 px-2.5 mr-1.5 rounded-md bg-[#11140F] hover:bg-[#11140F]/85 dark:bg-[#00E9A3] dark:hover:bg-[#34D59A] text-white dark:text-[#05120C] text-[11px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
                              title="Publish this short link live"
                            >
                              <Send className="w-3 h-3" />
                              <span>{publishingItemId === link.id ? 'Publishing…' : 'Publish'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onAnalytics(link)}
                            className={iconBtn}
                            title="Analytics"
                          >
                            <BarChart3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onShare(shortPath, link, 'Short Link', link.spec?.destinationUrl || undefined)
                            }
                            className={iconBtn}
                            title="Share link & QR"
                            aria-label="Share link and QR"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onCopyLink(shortPath, link.id)}
                            className={iconBtn}
                            title="Copy short URL"
                          >
                            {copiedId === link.id ? (
                              <Check className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <a
                            href={shortPath}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={iconBtn}
                            title={link.active ? 'Open live link' : 'Preview draft'}
                          >
                            {link.active ? <ExternalLink className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </a>
                          <button
                            type="button"
                            onClick={() => onQuickQr(link)}
                            className={iconBtn}
                            title="QR code"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEdit(link)}
                            className={iconBtn}
                            title="Edit"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onPrint(link)}
                            className={iconBtn}
                            title="Print sign"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete({ id: link.id, title: link.title || 'Short Link' })}
                            className="w-7 h-7 rounded-md inline-flex items-center justify-center text-[#11140F]/40 dark:text-white/40 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
