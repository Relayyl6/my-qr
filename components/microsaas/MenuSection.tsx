'use client';

import React from 'react';
import {
  BarChart3,
  Eye,
  Pencil,
  Plus,
  Printer,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { MenuToolSkeleton } from '@/components/WorkspaceSkeletons';
import { PremiumTag } from '@/components/PublishDraftBar';
import type { PlanEntitlements } from '@/lib/plans';
import type { MicroItem, OpenShareFn } from './types';

interface MenuSectionProps {
  menus: MicroItem[];
  loading: boolean;
  entitlements: PlanEntitlements;
  actionLoading: boolean;
  publishingItemId: string | null;
  extendingItemId: string | null;
  onCreate: () => void;
  onEdit: (menu: MicroItem) => void;
  onAnalytics: (menu: MicroItem) => void;
  onShare: OpenShareFn;
  onPublish: (menu: MicroItem) => void;
  onExtend: (menu: MicroItem) => void;
  onPrint: (menu: MicroItem) => void;
  onDelete: (target: { id: string; title: string }) => void;
}

export default function MenuSection({
  menus,
  loading,
  entitlements,
  actionLoading,
  publishingItemId,
  extendingItemId,
  onCreate,
  onEdit,
  onAnalytics,
  onShare,
  onPublish,
  onExtend,
  onPrint,
  onDelete,
}: MenuSectionProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F7F8F5] dark:bg-[#0E1017] p-4 rounded-xl border border-[#11140F]/5 dark:border-white/10">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-[#11140F] dark:text-white">Customizable Business Profiles</h3>
            {entitlements.microsaas.menu === null || entitlements.microsaas.menu > 0 ? (
              <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-md bg-surface-2 text-muted-foreground">
                {menus.filter((m) => m.active).length} / {entitlements.microsaas.menu === null ? 'Unlimited' : entitlements.microsaas.menu} published
              </span>
            ) : (
              <PremiumTag tier="pro" label="Business Profile" />
            )}
          </div>
          <p className="text-xs text-[#11140F]/60 dark:text-white/60 mt-0.5">
            Build customizable storefronts, jewelry lookbooks, product catalogs, or digital menus with live front-view editing.
          </p>
        </div>

        <button
          type="button"
          data-tour="menu-create-btn"
          onClick={onCreate}
          className="min-h-[44px] py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 transition-all inline-flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Business Profile</span>
        </button>
      </div>

      {loading ? (
        <MenuToolSkeleton />
      ) : menus.length === 0 ? (
        <div className="py-12 text-center border-2 border-dashed border-[#11140F]/10 dark:border-white/10 rounded-2xl p-6 space-y-3">
          <Sparkles className="w-8 h-8 mx-auto text-[#11140F]/30 dark:text-white/30" />
          <div className="text-sm font-semibold text-[#11140F] dark:text-white">No Business Profiles Created Yet</div>
          <p className="text-xs text-[#11140F]/60 dark:text-white/60 max-w-sm mx-auto">
            Create a customizable storefront profile, jewelry lookbook, product catalog, or digital menu with live front-view editing.
          </p>
          <button
            type="button"
            onClick={onCreate}
            className="py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Your First Business Profile</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {menus.map((menu) => {
            const spec = menu.spec || {};
            const sectionsCount = Array.isArray(spec.sections) ? spec.sections.length : 0;
            return (
              <div
                key={menu.id}
                className={`p-5 rounded-2xl transition-all flex flex-col justify-between gap-4 shadow-xs overflow-hidden ${
                  !menu.active
                    ? 'border-2 border-dashed border-amber-400/75 dark:border-amber-400/45 bg-amber-50/40 dark:bg-amber-950/15'
                    : 'border border-[#11140F]/12 dark:border-white/12 bg-white dark:bg-[#11140F] hover:border-[#007A52]/35 dark:hover:border-[#00E9A3]/35'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <h4 className="text-[14.5px] font-bold text-[#11140F] dark:text-white truncate">{menu.title}</h4>
                        {menu.active ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-[#007A52]/12 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] border border-[#007A52]/25 dark:border-[#00E9A3]/30 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#007A52] dark:bg-[#00E9A3]" />
                            Live
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-bold px-2 py-0.5 rounded-full bg-amber-500/18 text-amber-800 dark:text-amber-300 border border-amber-500/40 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full border border-amber-600 dark:border-amber-300" />
                            {spec.lifecycle?.state === 'paused_paywall'
                              ? 'Expired'
                              : spec.lifecycle?.state === 'archived'
                              ? 'Taken down'
                              : 'Draft'}
                          </span>
                        )}
                        {menu.active && spec.lifecycle?.freeEndsAt && !spec.lifecycle?.extensionUsed && (() => {
                          const daysLeft = Math.max(0, Math.ceil((Date.parse(spec.lifecycle.freeEndsAt) - Date.now()) / 86_400_000));
                          if (daysLeft > 10) return null;
                          return (
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
                              {daysLeft}d left
                            </span>
                          );
                        })()}
                      </div>
                      <p className="text-[12px] text-[#2F6B4F] dark:text-[#34D399] font-medium truncate">
                        {sectionsCount} {spec.catalogMode && spec.catalogMode !== 'restaurant' ? 'Collections' : 'Categories'} · {spec.currency || '$'}
                      </p>
                      {spec.subtitle && (
                        <p className="text-[11px] text-[#11140F]/55 dark:text-white/55 truncate mt-0.5">
                          {spec.subtitle}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAnalytics(menu)}
                        className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#EAECE6] dark:hover:bg-white/10 text-[#11140F]/80 dark:text-white/80 border border-[#11140F]/10 dark:border-white/10 cursor-pointer inline-flex items-center gap-1"
                        title="View scan & device analytics"
                      >
                        <BarChart3 className="w-3 h-3 text-[#2F6B4F] dark:text-[#34D399]" />
                        <span>{menu.scansCount === 1 ? '1 scan' : `${menu.scansCount} scans`}</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#11140F]/50 dark:text-white/50">
                    <span className="truncate">/m/{menu.slug}</span>
                    <span className="truncate shrink-0">
                      {spec.catalogMode === 'jewelry' ? 'Lookbook' : spec.catalogMode === 'retail' ? 'Catalog' : spec.catalogMode === 'custom' ? 'Showcase' : 'Menu'}
                      {` · ${spec.displayMode === 'list' ? 'List' : 'Cards'}`}
                      {spec.featuredShowcase?.enabled ? ' · Spotlight' : ''}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#11140F]/8 dark:border-white/10 space-y-2">
                  <div className="grid grid-cols-3 gap-1.5">
                    <a
                      href={`/m/${menu.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-[#11140F]/8 dark:border-white/10"
                      title={menu.active ? 'Open Live Page' : 'Preview Draft Page'}
                    >
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span>{menu.active ? 'View' : 'View draft'}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        onShare(
                          `/m/${menu.slug}`,
                          menu,
                          'Business Profile',
                          menu.spec?.subtitle || 'Menu & business catalog'
                        )
                      }
                      className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/8 dark:border-white/10"
                      title="Share page & QR"
                    >
                      <Share2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Share</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit(menu)}
                      className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/8 dark:border-white/10"
                      title="Edit Catalog & Collections"
                    >
                      <Pencil className="w-3.5 h-3.5 shrink-0" />
                      <span>Edit</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!menu.active && (() => {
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
                                disabled={extendingItemId === menu.id}
                                onClick={() => onExtend(menu)}
                                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] border border-[#11140F]/12 dark:border-white/15 text-[#11140F] dark:text-white text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
                              >
                                {extendingItemId === menu.id ? 'Extending…' : 'Extend by 5 days'}
                              </button>
                            )}
                          </>
                        );
                      }
                      return (
                        <button
                          type="button"
                          disabled={publishingItemId === menu.id}
                          onClick={() => onPublish(menu)}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#09110D] text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          {publishingItemId === menu.id ? 'Publishing…' : 'Publish'}
                        </button>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() => onAnalytics(menu)}
                      className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/12 dark:border-white/12"
                      title="View Scan Analytics"
                    >
                      <BarChart3 className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                      <span>Stats</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPrint(menu)}
                      className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/12 dark:border-white/12"
                      title="Print Stand / Table Tent QR"
                    >
                      <Printer className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                      <span>Print</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete({ id: menu.id, title: menu.title || 'Business Profile' })}
                      disabled={actionLoading}
                      className="min-w-[36px] min-h-[36px] p-2 rounded-xl text-[#11140F]/45 dark:text-white/45 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer border border-[#11140F]/10 dark:border-white/10 hover:border-red-500/25 shrink-0 flex items-center justify-center"
                      title="Delete Profile"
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
