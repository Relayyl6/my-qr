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

interface LinkToolsGridProps {
  linkId: string;
  shortCode: string;
  label: string;
  destinationUrl: string;
  published: boolean;
  linkType: string;
  landingPageSpec?: unknown;
  landingPagePublished?: boolean;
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
  userTier,
  isAdmin,
  canExportCsv,
}: LinkToolsGridProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [activeRouterTab, setActiveRouterTab] = useState<'schedule' | 'rules' | null>(null);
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

  const tileBase =
    'p-2.5 rounded-lg border border-border bg-surface-2/70 hover:bg-surface-3 hover:border-brand/30 transition-colors text-left flex flex-col gap-1 cursor-pointer min-w-0';

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <a href="#inline-analytics" className={tileBase}>
          <BarChart3 className="w-3.5 h-3.5 text-brand shrink-0" />
          <span className="text-[11.5px] font-semibold truncate">Analytics &amp; Map</span>
          <span className="text-[10px] text-muted-foreground truncate">Scans, geo &amp; devices</span>
        </a>

        <button type="button" onClick={() => setActiveRouterTab('schedule')} className={tileBase}>
          <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-[#34D399] shrink-0" />
          <span className="text-[11.5px] font-semibold truncate">Schedule Matrix</span>
          <span className="text-[10px] text-muted-foreground truncate">Time &amp; day routing</span>
        </button>

        <button type="button" onClick={() => setActiveRouterTab('rules')} className={tileBase}>
          <Compass className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
          <span className="text-[11.5px] font-semibold truncate">Smart Router</span>
          <span className="text-[10px] text-muted-foreground truncate">OS, geo &amp; AI rules</span>
        </button>

        <button type="button" onClick={() => setArtOpen(true)} className={tileBase}>
          <Palette className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
          <span className="text-[11.5px] font-semibold truncate">QR Art Studio</span>
          <span className="text-[10px] text-muted-foreground truncate">Colors, logo &amp; style</span>
        </button>

        <button type="button" onClick={() => setPageOpen(true)} className={tileBase}>
          <Smartphone className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
          <span className="text-[11.5px] font-semibold truncate">Prompt-to-Page</span>
          <span className="text-[10px] text-muted-foreground truncate">Instant mobile page</span>
        </button>

        <Link href={`/builder/${linkId}`} className={tileBase}>
          <Sparkles className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0" />
          <span className="text-[11.5px] font-semibold truncate">Visual Studio</span>
          <span className="text-[10px] text-muted-foreground truncate">Block page builder</span>
        </Link>

        {canExportCsv ? (
          <a href={`/api/links/${encodeURIComponent(linkId)}/export`} download className={tileBase}>
            <Download className="w-3.5 h-3.5 text-foreground shrink-0" />
            <span className="text-[11.5px] font-semibold truncate">Export CSV</span>
            <span className="text-[10px] text-muted-foreground truncate">Raw scan logs</span>
          </a>
        ) : (
          <Link href="/pricing" className={tileBase}>
            <Download className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <span className="text-[11.5px] font-semibold truncate">Export CSV (Pro)</span>
            <span className="text-[10px] text-muted-foreground truncate">Upgrade to unlock</span>
          </Link>
        )}

        <button
          type="button"
          onClick={handlePingHealth}
          disabled={checkingHealth}
          className={`${tileBase} disabled:opacity-60`}
        >
          {health ? (
            health.ok ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-[#34D399] shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            )
          ) : (
            <Activity
              className={`w-3.5 h-3.5 text-muted-foreground shrink-0 ${checkingHealth ? 'animate-spin' : ''}`}
            />
          )}
          <span className="text-[11.5px] font-semibold truncate">
            {checkingHealth ? 'Pinging…' : 'Ping Health'}
          </span>
          <span className="text-[10px] text-muted-foreground truncate">
            {health
              ? `${health.ok ? 'Online' : 'Issue'}${health.status ? ` · HTTP ${health.status}` : ''}`
              : 'Check live target'}
          </span>
        </button>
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
            <div className="w-full max-w-xl my-auto">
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
            <div className="w-full max-w-2xl my-auto">
              <QrArtStudio
                linkId={linkId}
                published={published}
                shortCode={shortCode}
                destinationUrl={destinationUrl}
                label={label}
                userTier={userTier}
                isAdmin={isAdmin}
                onClose={() => setArtOpen(false)}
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
            <div className="w-full max-w-6xl mb-12">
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
