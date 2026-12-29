'use client';

import React from 'react';
import {
  BarChart3,
  Contact,
  Eye,
  Mail,
  Pencil,
  Phone,
  Plus,
  Printer,
  Share2,
  Trash2,
  Users,
} from 'lucide-react';
import { VCardToolSkeleton } from '@/components/WorkspaceSkeletons';
import type { PlanEntitlements } from '@/lib/plans';
import { getOptimizedStorageUrl } from '@/lib/media';
import type { MicroItem, OpenShareFn } from './types';

interface VCardSectionProps {
  vcards: MicroItem[];
  loading: boolean;
  entitlements: PlanEntitlements;
  actionLoading: boolean;
  publishingItemId: string | null;
  extendingItemId: string | null;
  onCreate: () => void;
  onEdit: (card: MicroItem) => void;
  onAnalytics: (card: MicroItem) => void;
  onLeads: (card: MicroItem) => void;
  onShare: OpenShareFn;
  onPublish: (card: MicroItem) => void;
  onExtend: (card: MicroItem) => void;
  onPrint: (card: MicroItem) => void;
  onDelete: (target: { id: string; title: string }) => void;
}

export default function VCardSection({
  vcards,
  loading,
  entitlements,
  actionLoading,
  publishingItemId,
  extendingItemId,
  onCreate,
  onEdit,
  onAnalytics,
  onLeads,
  onShare,
  onPublish,
  onExtend,
  onPrint,
  onDelete,
}: VCardSectionProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F7F8F5] dark:bg-[#0E1017] p-4 rounded-xl border border-[#11140F]/5 dark:border-white/10">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-[#11140F] dark:text-white">Digital Business Cards (vCard 3.0)</h3>
            <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-md bg-[#11140F]/5 dark:bg-white/10 text-[#11140F]/70 dark:text-white/70">
              {vcards.filter((v) => v.active).length} / {entitlements.microsaas.vcard === null ? 'Unlimited' : entitlements.microsaas.vcard} published
            </span>
          </div>
          <p className="text-xs text-[#11140F]/60 dark:text-white/60 mt-1">
            Modern scannable networking card. Supports one-tap RFC 6350 phone contact save and contact exchange leads.
          </p>
        </div>
        <button
          type="button"
          data-tour="vcard-create-btn"
          onClick={onCreate}
          className="min-h-[44px] py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 transition-all inline-flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create vCard</span>
        </button>
      </div>

      {loading ? (
        <VCardToolSkeleton />
      ) : vcards.length === 0 ? (
        <div className="py-12 text-center border-2 border-dashed border-[#11140F]/10 dark:border-white/10 rounded-2xl p-6 space-y-3">
          <Contact className="w-8 h-8 mx-auto text-[#11140F]/30 dark:text-white/30" />
          <div className="text-sm font-semibold text-[#11140F] dark:text-white">No Digital vCards Created Yet</div>
          <p className="text-xs text-[#11140F]/60 dark:text-white/60 max-w-sm mx-auto">
            Create your first digital business card. Share your contact info, social profiles, and allow people to exchange contacts with you.
          </p>
          <button
            type="button"
            data-tour="vcard-create-btn"
            onClick={onCreate}
            className="py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Your First vCard</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {vcards.map((card) => {
            const spec = card.spec || {};
            return (
              <div
                key={card.id}
                className={`p-5 rounded-2xl transition-all flex flex-col justify-between gap-4 shadow-xs ${
                  !card.active
                    ? 'border-2 border-dashed border-amber-400/75 dark:border-amber-400/45 bg-amber-50/40 dark:bg-amber-950/15'
                    : 'border border-[#11140F]/12 dark:border-white/12 bg-white dark:bg-[#11140F] hover:border-[#007A52]/35 dark:hover:border-[#00E9A3]/35'
                }`}
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {spec.avatarUrl ? (
                        <img
                          src={getOptimizedStorageUrl(spec.avatarUrl)}
                          alt={card.title}
                          loading="lazy"
                          decoding="async"
                          className="w-11 h-11 rounded-full object-cover ring-2 ring-[#34D399]/25 shrink-0 bg-black/10"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#2F6B4F] to-[#11140F] text-white flex items-center justify-center font-bold text-sm shrink-0">
                          {card.title.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <h4 className="text-[14.5px] font-bold text-[#11140F] dark:text-white truncate">{card.title}</h4>
                          {card.active ? (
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
                        <p className="text-[12px] text-[#2F6B4F] dark:text-[#34D399] font-medium truncate">
                          {spec.title || 'Professional'}{spec.company ? ` · ${spec.company}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAnalytics(card)}
                        className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#EAECE6] dark:hover:bg-white/10 text-[#11140F]/80 dark:text-white/80 border border-[#11140F]/10 dark:border-white/10 cursor-pointer inline-flex items-center gap-1"
                        title="View visits & device analytics"
                      >
                        <BarChart3 className="w-3 h-3 text-[#2F6B4F] dark:text-[#34D399]" />
                        <span>{card.scansCount === 1 ? '1 visit' : `${card.scansCount} visits`}</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-[12px] text-[#11140F]/70 dark:text-white/70">
                    {spec.email && (
                      <div className="flex items-center gap-2 min-w-0">
                        <Mail className="w-3.5 h-3.5 text-[#11140F]/40 dark:text-white/40 shrink-0" />
                        <span className="truncate">{spec.email}</span>
                      </div>
                    )}
                    {spec.phone && (
                      <div className="flex items-center gap-2 min-w-0">
                        <Phone className="w-3.5 h-3.5 text-[#11140F]/40 dark:text-white/40 shrink-0" />
                        <span className="truncate">{spec.phone}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] font-mono text-[#11140F]/50 dark:text-white/50">
                      <span className="truncate">/c/{card.slug}</span>
                      <span className="shrink-0">
                        {entitlements.branded_footer ? 'Watermarked' : 'White-Label Clean'}
                        {entitlements.custom_domains === null || entitlements.custom_domains > 0 ? ' · Custom Domain' : ''}
                      </span>
                    </div>
                  </div>

                  {Array.isArray(spec.leads) && spec.leads.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => onLeads(card)}
                      className="w-full py-2 px-3 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.04] hover:bg-[#EAECE6] dark:hover:bg-white/[0.08] text-[#11140F] dark:text-white text-xs font-semibold border border-[#11140F]/10 dark:border-white/10 transition-colors flex items-center justify-between cursor-pointer group"
                    >
                      <span className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#34D399]" />
                        <span>{spec.leads.length} Contact{spec.leads.length === 1 ? '' : 's'} Exchanged</span>
                      </span>
                      <span className="text-[11px] font-mono text-[#2F6B4F] dark:text-[#34D399] group-hover:translate-x-0.5 transition-transform">
                        Manage Leads →
                      </span>
                    </button>
                  ) : (
                    <div className="py-1.5 px-3 rounded-xl border border-dashed border-[#11140F]/10 dark:border-white/10 flex items-center gap-2 text-[11px] text-[#11140F]/45 dark:text-white/45">
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      <span>No contacts exchanged yet</span>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#11140F]/8 dark:border-white/10 space-y-2">
                  <div className="grid grid-cols-3 gap-1.5">
                    <a
                      href={`/c/${card.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-[#11140F]/8 dark:border-white/10"
                      title={card.active ? 'Open Live Card' : 'Preview Draft Card'}
                    >
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span>{card.active ? 'View' : 'View draft'}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        onShare(
                          `/c/${card.slug}${
                            card.updatedAt ? `?v=${new Date(card.updatedAt).getTime()}` : ''
                          }`,
                          card,
                          'Digital Card',
                          card.spec?.role || card.spec?.company || 'Digital contact card'
                        )
                      }
                      className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/8 dark:border-white/10"
                      title="Share card & QR"
                    >
                      <Share2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Share</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit(card)}
                      className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/8 dark:border-white/10"
                      title="Edit vCard"
                    >
                      <Pencil className="w-3.5 h-3.5 shrink-0" />
                      <span>Edit</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {!card.active && (() => {
                      const lc = spec.lifecycle;
                      const isExpired = lc?.state === 'paused_paywall' || lc?.state === 'archived';
                      const canExtend = lc?.state === 'paused_paywall' && !lc?.extensionUsed;
                      if (isExpired) {
                        return (
                          <>
                            <a
                              href="/pricing?plan=pro"
                              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#09110D] text-xs font-semibold inline-flex items-center whitespace-nowrap"
                            >
                              Upgrade to Pro
                            </a>
                            {canExtend && (
                              <button
                                type="button"
                                disabled={extendingItemId === card.id}
                                onClick={() => onExtend(card)}
                                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] border border-[#11140F]/12 dark:border-white/15 text-[#11140F] dark:text-white text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
                              >
                                {extendingItemId === card.id ? 'Extending…' : 'Extend by 5 days'}
                              </button>
                            )}
                          </>
                        );
                      }
                      return (
                        <button
                          type="button"
                          disabled={publishingItemId === card.id}
                          onClick={() => onPublish(card)}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#09110D] text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          {publishingItemId === card.id ? 'Publishing…' : 'Publish'}
                        </button>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() => onAnalytics(card)}
                      className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/12 dark:border-white/12"
                      title="View Scan & Visit Analytics"
                    >
                      <BarChart3 className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                      <span>Stats</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPrint(card)}
                      className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/12 dark:border-white/12"
                      title="Print QR Card"
                    >
                      <Printer className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                      <span>Print</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete({ id: card.id, title: card.title || 'Digital Card' })}
                      disabled={actionLoading}
                      className="min-w-[36px] min-h-[36px] p-2 text-[#11140F]/45 dark:text-white/45 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition-colors cursor-pointer border border-[#11140F]/10 dark:border-white/10 hover:border-red-500/25 shrink-0 flex items-center justify-center"
                      title="Delete Card"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
