'use client';

import React from 'react';
import Link from 'next/link';
import PageEditor from './PageEditor';
import { migrateLegacySpec } from '@/lib/page/migrate';
import { LandingPageSpec } from '@/lib/landing/types';
import { Page } from '@/lib/page/schema';
import { Smartphone, Lock, ArrowRight, X } from 'lucide-react';

interface LandingPageEditorProps {
  linkId: string;
  shortCode: string;
  destinationUrl: string;
  initialSpec?: LandingPageSpec | Page | any | null;
  isCurrentlyActive?: boolean;
  userTier?: string;
  isAdmin?: boolean;
  onSaved?: () => void;
  onReverted?: () => void;
  onClose?: () => void;
}

export default function LandingPageEditor({
  linkId,
  shortCode,
  destinationUrl,
  initialSpec,
  isCurrentlyActive = false,
  userTier = 'free',
  isAdmin = false,
  onSaved,
  onReverted,
  onClose,
}: LandingPageEditorProps) {
  const isV3Doc = Boolean(initialSpec && typeof initialSpec === 'object' && initialSpec.schemaVersion === 3 && initialSpec.nodes);
  const initialPage = initialSpec && !isV3Doc ? migrateLegacySpec(initialSpec, destinationUrl) : null;

  return (
    <div className="space-y-3 w-full max-w-6xl mx-auto">
      {/* Warning when link currently uses a v3 Canvas Editor layout so users don't accidentally overwrite it */}
      {isV3Doc && (
        <div className="p-3 sm:p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-400/50 text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span>
            This QR link currently uses a <strong>Canvas Editor (v3)</strong> design. Publishing from Quick Page will replace it.
          </span>
          <Link
            href={`/builder/${linkId}`}
            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold whitespace-nowrap shrink-0"
          >
            Continue in Canvas Editor →
          </Link>
        </div>
      )}

      {/* Studio switcher banner — crisp contrast in both light and dark modes */}
      <div className="p-3 sm:p-4 rounded-2xl bg-emerald-50 dark:bg-[#0C1713] border border-[#007A52]/25 dark:border-[#00E9A3]/30 flex flex-wrap items-center justify-between gap-3 text-[#11140F] dark:text-[#EEF0EA] shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#007A52]/15 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] flex items-center justify-center shrink-0">
            <Smartphone className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-[13.5px] text-[#11140F] dark:text-white">Canvas Editor (v3)</span>
              <span className="px-2 py-0.5 rounded-full bg-[#007A52]/12 dark:bg-[#00E9A3]/18 text-[#007A52] dark:text-[#00E9A3] font-mono text-[10px] font-bold uppercase">
                Plus Canvas
              </span>
            </div>
            <p className="text-[11.5px] text-[#11140F]/70 dark:text-white/70">
              Drag-and-drop canvas, 3 exact breakpoints (390px, 820px, 1280px), device bezels, and auto-layout.
            </p>
          </div>
        </div>
        <Link
          href={`/builder/${linkId}`}
          className="px-3.5 py-2 rounded-xl bg-[#007A52] hover:bg-[#006644] dark:bg-[#00E9A3] dark:hover:bg-[#34D59A] text-white dark:text-[#05120C] font-semibold text-[12px] transition-all flex items-center gap-1.5 shadow-xs cursor-pointer ml-auto shrink-0"
        >
          <span>Open Canvas Editor</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <PageEditor
        linkId={linkId}
        shortCode={shortCode}
        destinationUrl={destinationUrl}
        initialPage={initialPage}
        isCurrentlyActive={isCurrentlyActive}
        userTier={userTier}
        isAdmin={isAdmin}
        onSaved={onSaved}
        onReverted={onReverted}
        onClose={onClose}
      />
    </div>
  );
}
