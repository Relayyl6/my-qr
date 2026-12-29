'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Compass,
  Download,
  Palette,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { checkDestinationHealth } from '@/app/actions';
import AiRoutingComposer from '@/components/AiRoutingComposer';
import QrArtStudio from '@/components/QrArtStudio';
import LandingPageEditor from '@/components/LandingPageEditor';
import { MODAL_SIZES } from '@/lib/modalSizes';

interface LinkToolsGridProps {
  linkId: string;
  shortCode: string;
  label: string;
  destinationUrl: string;
  published: boolean;
  linkType: string;
  landingPageSpec?: unknown;
  landingPagePublished?: boolean;
  initialQrStyle?: Record<string, any> | null;
  userTier: string;
  isAdmin: boolean;
  canExportCsv: boolean;
}

export default function LinkToolsGrid({
  linkId,
  shortCode,
  label,
  destinationUrl,
  published,
  linkType,
  landingPageSpec,
  landingPagePublished,
  initialQrStyle = null,
  userTier,
  isAdmin,
  canExportCsv,
}: LinkToolsGridProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [savedQrStyle, setSavedQrStyle] = useState<Record<string, any> | null>(initialQrStyle);
  const [activeRouterTab, setActiveRouterTab] = useState<'schedule' | 'rules' | null>(null);

  useEffect(() => {
    setSavedQrStyle(initialQrStyle);
  }, [initialQrStyle]);
  const [artOpen, setArtOpen] = useState(false);
  const [pageOpen, setPageOpen] = useState(false);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [health, setHealth] = useState<{
    ok: boolean;
    status?: number;
    message?: string;
    latencyMs?: number;
  } | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStyleUpdate = (e: Event) => {
      const ce = e as CustomEvent<{
        linkId?: string;
        style?: Record<string, any>;
        isDraft?: boolean;
        published?: boolean;
      }>;
      if (ce.detail?.linkId === linkId && ce.detail?.style) {
        const isDraftFlag =
          ce.detail.published === true || ce.detail.isDraft === false
            ? false
            : true;
        setSavedQrStyle({ ...ce.detail.style, isDraft: isDraftFlag });
      }
    };
    window.addEventListener('dqr-qr-style-updated', onStyleUpdate);
    return () => window.removeEventListener('dqr-qr-style-updated', onStyleUpdate);
  }, [linkId]);

  const hasSavedDraftArt = Boolean(savedQrStyle && savedQrStyle.isDraft === true);
  const hasPublishedArt = Boolean(savedQrStyle && savedQrStyle.isDraft === false);

  const handlePingHealth = async () => {
    setCheckingHealth(true);
    try {
      const res = await checkDestinationHealth(destinationUrl);
      setHealth(res as any);
    } catch {
      setHealth({ ok: false, message: 'Health check failed' });
    } finally {
      setCheckingHealth(false);
    }
  };

  const primaryTile =
    'group p-3.5 rounded-xl border border-[#11140F]/10 dark:border-white/[0.1] bg-[#F7F8F5] dark:bg-white/[0.03] hover:bg-white dark:hover:bg-white/[0.06] hover:border-[#007A52]/40 dark:hover:border-[#00E9A3]/40 transition-all text-left flex items-start gap-3 cursor-pointer min-w-0';

  const utilityPill =
    'px-3 py-2 rounded-xl border border-[#11140F]/10 dark:border-white/[0.1] bg-transparent hover:bg-[#F7F8F5] dark:hover:bg-white/[0.05] hover:border-[#007A52]/35 dark:hover:border-[#00E9A3]/35 transition-colors text-left inline-flex items-center gap-2 cursor-pointer min-w-0';

  return (
    <>
      <div className="space-y-4">
        {/* Primary Studio Tools (4 balanced cards) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button type="button" onClick={() => setActiveRouterTab('rules')} className={primaryTile}>
            <span className="w-8 h-8 rounded-lg bg-sky-500/12 text-sky-600 dark:text-sky-400 inline-flex items-center justify-center shrink-0">
              <Compass className="w-4 h-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-foreground truncate">Smart Router</span>
              <span className="block text-[11px] text-muted-foreground truncate mt-0.5">OS, geo &amp; AI routing rules</span>
            </span>
          </button>

          <button type="button" onClick={() => setActiveRouterTab('schedule')} className={primaryTile}>
            <span className="w-8 h-8 rounded-lg bg-[#007A52]/12 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] inline-flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-foreground truncate">Schedule Matrix</span>
              <span className="block text-[11px] text-muted-foreground truncate mt-0.5">Time-of-day &amp; weekday swaps</span>
            </span>
          </button>

          <button type="button" onClick={() => setArtOpen(true)} className={primaryTile}>
            <span className="w-8 h-8 rounded-lg bg-purple-500/12 text-purple-600 dark:text-purple-400 inline-flex items-center justify-center shrink-0">
              <Palette className="w-4 h-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground truncate">QR Art Studio</span>
                {hasSavedDraftArt ? (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[9.5px] font-mono font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                    Draft
                  </span>
                ) : hasPublishedArt ? (
                  <span className="px-1.5 py-0.5 rounded bg-[#007A52]/12 dark:bg-[#00E9A3]/15 border border-[#007A52]/25 dark:border-[#00E9A3]/30 text-[9.5px] font-mono font-semibold text-[#007A52] dark:text-[#00E9A3] shrink-0">
                    Styled
                  </span>
                ) : null}
              </span>
              <span className="block text-[11px] text-muted-foreground truncate mt-0.5">
                {hasSavedDraftArt
                  ? 'Open saved artwork draft'
                  : hasPublishedArt
                  ? 'Edit live artwork & styles'
                  : 'Shapes, canvas art & club logos'}
              </span>
            </span>
          </button>

          <a href="#inline-analytics" className={primaryTile}>
            <span className="w-8 h-8 rounded-lg bg-[#007A52]/12 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] inline-flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-semibold text-foreground truncate">Analytics &amp; Map</span>
              <span className="block text-[11px] text-muted-foreground truncate mt-0.5">Live scans, cities &amp; devices</span>
            </span>
          </a>
        </div>

        {/* Secondary Pages & Utilities Row */}
        <div className="pt-3 border-t border-[#11140F]/8 dark:border-white/[0.08] space-y-2">
          <span className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground block">
            Pages &amp; Diagnostics
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => setPageOpen(true)}
              className={utilityPill}
              title="Template-first mobile page builder (Free)"
            >
              <Smartphone className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span className="text-[11.5px] font-medium truncate">Quick Page</span>
              {Boolean(landingPageSpec) && !landingPagePublished && (
                <span className="px-1 py-0.5 rounded bg-amber-500/15 text-[9px] font-mono font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                  Draft
                </span>
              )}
            </button>

            <Link
              href={`/builder/${linkId}`}
              className={utilityPill}
              title="Drag-and-drop responsive visual page editor (Plus)"
            >
              <Sparkles className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0" />
              <span className="text-[11.5px] font-medium truncate">Canvas Editor</span>
            </Link>

            <button
              type="button"
              onClick={handlePingHealth}
              disabled={checkingHealth}
              className={`${utilityPill} disabled:opacity-60`}
            >
              {health ? (
                health.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3] shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                )
              ) : (
                <Activity
                  className={`w-3.5 h-3.5 text-muted-foreground shrink-0 ${checkingHealth ? 'animate-spin' : ''}`}
                />
              )}
              <span className="text-[11.5px] font-medium truncate">
                {checkingHealth
                  ? 'Pinging…'
                  : health
                  ? `${health.ok ? 'Online' : 'Issue'}${health.status ? ` ${health.status}` : ''}`
                  : 'Ping Health'}
              </span>
            </button>

            {canExportCsv ? (
              <a href={`/api/links/${encodeURIComponent(linkId)}/export`} download className={utilityPill}>
                <Download className="w-3.5 h-3.5 text-foreground shrink-0" />
                <span className="text-[11.5px] font-medium truncate">Export CSV</span>
              </a>
            ) : (
              <Link href="/pricing" className={utilityPill}>
                <Download className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <span className="text-[11.5px] font-medium truncate">CSV (Pro)</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Schedule Matrix / Smart Router Modal */}
      {mounted && activeRouterTab &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
            onClick={(e) => {
              if (e.target === e.currentTarget) setActiveRouterTab(null);
            }}
          >
            <div className={`${MODAL_SIZES.studio} my-auto`}>
              <AiRoutingComposer
                linkId={linkId}
                shortCode={shortCode}
                defaultDestination={destinationUrl}
                userTier={userTier}
                isAdmin={isAdmin}
                initialTab={activeRouterTab}
                onRulesUpdated={() => {
                  setActiveRouterTab(null);
                  router.refresh();
                }}
                onClose={() => setActiveRouterTab(null)}
              />
            </div>
          </div>,
          document.body
        )}

      {/* QR Art Studio Modal */}
      {mounted && artOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
            onClick={(e) => {
              if (e.target === e.currentTarget) setArtOpen(false);
            }}
          >
            <div className={`${MODAL_SIZES.wide} my-auto`}>
              <QrArtStudio
                linkId={linkId}
                published={published}
                shortCode={shortCode}
                destinationUrl={destinationUrl}
                label={label}
                userTier={userTier}
                isAdmin={isAdmin}
                initialStyle={savedQrStyle}
                onSaved={(nextStyle) => {
                  if (nextStyle) {
                    setSavedQrStyle(nextStyle);
                  }
                  router.refresh();
                }}
                onClose={() => {
                  setArtOpen(false);
                }}
              />
            </div>
          </div>,
          document.body
        )}

      {/* Prompt-to-Page Modal */}
      {mounted && pageOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/90 backdrop-blur-xl flex items-start justify-center p-4 sm:p-6 pt-8 overflow-y-auto"
            onClick={(e) => {
              if (e.target === e.currentTarget) setPageOpen(false);
            }}
          >
            <div className={`${MODAL_SIZES.studio} mb-12`}>
              <LandingPageEditor
                linkId={linkId}
                shortCode={shortCode}
                destinationUrl={destinationUrl}
                initialSpec={landingPageSpec as any}
                isCurrentlyActive={linkType === 'landing-page' && Boolean(landingPagePublished)}
                userTier={userTier}
                isAdmin={isAdmin}
                onSaved={() => {
                  setPageOpen(false);
                  router.refresh();
                }}
                onReverted={() => {
                  setPageOpen(false);
                  router.refresh();
                }}
                onClose={() => setPageOpen(false)}
              />
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
