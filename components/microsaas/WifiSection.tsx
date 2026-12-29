'use client';

import React from 'react';
import {
  BarChart3,
  Eye,
  Key,
  MapPin,
  Pencil,
  Plus,
  Printer,
  Share2,
  Trash2,
  Wifi,
} from 'lucide-react';
import { WifiToolSkeleton } from '@/components/WorkspaceSkeletons';
import type { PlanEntitlements } from '@/lib/plans';
import type { MicroItem, OpenShareFn } from './types';

interface WifiSectionProps {
  wifis: MicroItem[];
  loading: boolean;
  entitlements: PlanEntitlements;
  actionLoading: boolean;
  publishingItemId: string | null;
  onCreate: () => void;
  onEdit: (wifi: MicroItem) => void;
  onAnalytics: (wifi: MicroItem) => void;
  onShare: OpenShareFn;
  onPublish: (wifi: MicroItem) => void;
  onPrint: (wifi: MicroItem) => void;
  onDelete: (target: { id: string; title: string }) => void;
}

export default function WifiSection({
  wifis,
  loading,
  entitlements,
  actionLoading,
  publishingItemId,
  onCreate,
  onEdit,
  onAnalytics,
  onShare,
  onPublish,
  onPrint,
  onDelete,
}: WifiSectionProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F7F8F5] dark:bg-[#0E1017] p-4 rounded-xl border border-[#11140F]/5 dark:border-white/10">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-[#11140F] dark:text-white">Dynamic Guest Wi-Fi Sharing</h3>
            <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-md bg-[#11140F]/5 dark:bg-white/10 text-[#11140F]/70 dark:text-white/70">
              {wifis.filter((w) => w.active).length} / {entitlements.microsaas.wifi === null ? 'Unlimited' : entitlements.microsaas.wifi} published
            </span>
          </div>
          <p className="text-xs text-[#11140F]/60 dark:text-white/60 mt-0.5">
            Camera auto-connect QR codes for cafes, hotels, and offices. Update network passwords without reprinting physical flyers.
          </p>
        </div>
        <button
          type="button"
          data-tour="wifi-create-btn"
          onClick={onCreate}
          className="min-h-[44px] py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 transition-all inline-flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create Wi-Fi QR</span>
        </button>
      </div>

      {loading ? (
        <WifiToolSkeleton />
      ) : wifis.length === 0 ? (
        <div className="py-12 text-center border-2 border-dashed border-[#11140F]/10 dark:border-white/10 rounded-2xl p-6 space-y-3">
          <Wifi className="w-8 h-8 mx-auto text-[#11140F]/30 dark:text-white/30" />
          <div className="text-sm font-semibold text-[#11140F] dark:text-white">No Wi-Fi Cards Created Yet</div>
          <p className="text-xs text-[#11140F]/60 dark:text-white/60 max-w-sm mx-auto">
            Generate an instant-join QR code for guests and customers. Phones connect directly with one tap from the Camera app.
          </p>
          <button
            type="button"
            onClick={onCreate}
            className="py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Wi-Fi QR</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {wifis.map((wifi) => {
            const spec = wifi.spec || {};
            return (
              <div
                key={wifi.id}
                className={`p-5 rounded-2xl transition-all flex flex-col justify-between gap-4 shadow-xs overflow-hidden ${
                  !wifi.active
                    ? 'border-2 border-dashed border-amber-400/75 dark:border-amber-400/45 bg-amber-50/40 dark:bg-amber-950/15'
                    : 'border border-[#11140F]/12 dark:border-white/12 bg-white dark:bg-[#11140F] hover:border-[#007A52]/35 dark:hover:border-[#00E9A3]/35'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-[#34D399]/12 text-[#2F6B4F] dark:text-[#34D399] flex items-center justify-center shrink-0">
                          <Wifi className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <h4 className="text-[14.5px] font-bold text-[#11140F] dark:text-white truncate">{spec.ssid || wifi.title}</h4>
                            {wifi.active ? (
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
                          {spec.location ? (
                            <p className="text-xs text-[#11140F]/55 dark:text-white/55 truncate flex items-center gap-1">
                              <MapPin className="w-3 h-3 shrink-0" />
                              <span className="truncate">{spec.location}</span>
                            </p>
                          ) : (
                            <p className="text-xs text-[#2F6B4F] dark:text-[#34D399] font-mono">
                              {spec.authType || 'WPA'} Network
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAnalytics(wifi)}
                        className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full bg-[#F4F6F2] dark:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 border border-[#11140F]/10 dark:border-white/10 cursor-pointer inline-flex items-center gap-1"
                        title="View Wi-Fi scan analytics"
                      >
                        <BarChart3 className="w-3 h-3 text-[#2F6B4F] dark:text-[#34D399]" />
                        <span>{wifi.scansCount || 0} scans</span>
                      </button>
                    </div>
                  </div>

                  <div className="px-3 py-2 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.04] border border-[#11140F]/8 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 text-[#11140F]/60 dark:text-white/60">
                      <Key className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-mono font-semibold text-[#11140F] dark:text-white select-all">
                        {spec.password ? '••••••••••••' : 'Open Network'}
                      </span>
                    </span>
                    <span className="text-[10px] font-mono text-[#11140F]/50 dark:text-white/50">
                      {spec.authType || 'WPA'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#11140F]/50 dark:text-white/50">
                    <span className="truncate">/w/{wifi.slug}</span>
                    <span className="shrink-0">{entitlements.branded_footer ? 'Watermarked' : 'White-Label Clean'}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#11140F]/8 dark:border-white/10 space-y-2">
                  <div className="grid grid-cols-3 gap-1.5">
                    <a
                      href={`/w/${wifi.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-[#11140F]/8 dark:border-white/10"
                      title={wifi.active ? 'Open Wi-Fi Page' : 'Preview Draft Wi-Fi Page'}
                    >
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span>{wifi.active ? 'View' : 'View draft'}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        onShare(
                          `/w/${wifi.slug}`,
                          wifi,
                          'Wi-Fi QR',
                          wifi.spec?.ssid ? `Network: ${wifi.spec.ssid}` : 'Guest Wi-Fi access'
                        )
                      }
                      className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/8 dark:border-white/10"
                      title="Share Wi-Fi QR"
                    >
                      <Share2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Share</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit(wifi)}
                      className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/8 dark:border-white/10"
                      title="Edit Wi-Fi Network"
                    >
                      <Pencil className="w-3.5 h-3.5 shrink-0" />
                      <span>Edit</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!wifi.active && (
                      <button
                        type="button"
                        disabled={publishingItemId === wifi.id}
                        onClick={() => onPublish(wifi)}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#09110D] text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        {publishingItemId === wifi.id ? 'Publishing…' : 'Publish'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onAnalytics(wifi)}
                      className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/12 dark:border-white/12"
                      title="View Wi-Fi Scan Analytics"
                    >
                      <BarChart3 className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                      <span>Stats</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPrint(wifi)}
                      className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/12 dark:border-white/12"
                      title="Print Wi-Fi QR Card"
                    >
                      <Printer className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                      <span>Print</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete({ id: wifi.id, title: wifi.title || 'Wi-Fi Network' })}
                      disabled={actionLoading}
                      className="min-w-[36px] min-h-[36px] p-2 rounded-xl text-[#11140F]/45 dark:text-white/45 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer border border-[#11140F]/10 dark:border-white/10 hover:border-red-500/25 shrink-0 flex items-center justify-center"
                      title="Delete Network"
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
