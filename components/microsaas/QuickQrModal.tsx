'use client';

import React from 'react';
import { Check, Copy, Download, Shapes, Share2 } from 'lucide-react';
import StyledQrCode from '@/components/StyledQrCode';
import QrShapeSelector from '@/components/QrShapeSelector';
import { downloadProtectedQr } from '@/lib/qr/downloadProtectedQr';
import type { QrShapeConfig } from '@/lib/qr/qrShapeEngine';
import { APP_URL } from '@/lib/config';
import type { MicroItem } from './types';

interface QuickQrModalProps {
  item: MicroItem | null;
  onClose: () => void;
  showShapes: boolean;
  onToggleShapes: () => void;
  qrShape: QrShapeConfig;
  onChangeShape: (shape: QrShapeConfig) => void;
  copiedId: string | null;
  onCopyLink: (path: string, id: string) => void;
  onShare: (
    path: string,
    item: { title?: string | null; slug: string; active?: boolean },
    kindLabel: string,
    subtitle?: string
  ) => void;
  onError: (msg: string) => void;
}

export default function QuickQrModal({
  item,
  onClose,
  showShapes,
  onToggleShapes,
  qrShape,
  onChangeShape,
  copiedId,
  onCopyLink,
  onShare,
  onError,
}: QuickQrModalProps) {
  if (!item) return null;

  const shortPath =
    item.type === 'vcard'
      ? `/c/${item.slug}`
      : item.type === 'menu'
      ? `/m/${item.slug}`
      : item.type === 'wifi'
      ? `/w/${item.slug}`
      : item.spec?.rootShortCode
      ? `/${item.spec.rootShortCode}`
      : `/s/${item.slug}`;

  const kindLabel =
    item.type === 'menu'
      ? 'Business Profile'
      : item.type === 'wifi'
      ? 'Wi-Fi QR'
      : item.type === 'vcard'
      ? 'Digital Card'
      : 'Short Link';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#11140F]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`bg-white dark:bg-[#0E1017] rounded-3xl border border-[#11140F]/10 dark:border-white/10 shadow-2xl w-full p-6 text-center space-y-4 text-[#11140F] dark:text-white my-auto max-h-[90vh] overflow-y-auto transition-all ${
          showShapes ? 'max-w-lg' : 'max-w-sm'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[#11140F]/10 dark:border-white/10 pb-3">
          <div className="text-left">
            <h3 className="text-sm font-bold text-[#11140F] dark:text-white truncate max-w-[220px]">
              {item.title}
            </h3>
            <p className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
              {shortPath}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close QR preview"
            onClick={onClose}
            className="text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white text-sm font-bold p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="bg-white p-4 rounded-2xl shadow-inner border border-gray-100 flex items-center justify-center mx-auto w-fit">
          <StyledQrCode
            id={`quick-qr-svg-${item.id}`}
            value={`${APP_URL}${shortPath}`}
            isPreviewProtected={!item.active}
            size={200}
            level="H"
            includeMargin={true}
            shape={qrShape}
          />
        </div>

        <p className="text-[11px] text-[#11140F]/60 dark:text-white/60 truncate max-w-full px-2 font-mono">
          {item.active
            ? `→ ${item.spec?.destinationUrl || `${APP_URL}${shortPath}`}`
            : 'Publish this draft to activate its live scan destination'}
        </p>

        <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#11140F]/[0.02] dark:bg-white/[0.03] p-3 text-left space-y-3">
          <button
            type="button"
            onClick={onToggleShapes}
            className="w-full flex items-center justify-between text-xs font-semibold cursor-pointer"
          >
            <span className="flex items-center gap-1.5 text-[#11140F] dark:text-white">
              <Shapes className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" />
              Body &amp; Eye Shapes
            </span>
            <span className="text-emerald-600 dark:text-emerald-400 text-[11px]">
              {showShapes ? 'Hide' : 'Customize'}
            </span>
          </button>
          {showShapes && (
            <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10">
              <QrShapeSelector value={qrShape} onChange={onChangeShape} compact />
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2">
          <button
            type="button"
            onClick={async () => {
              const res = await downloadProtectedQr({
                microSaasId: item.id,
                format: 'png',
                filename: `qr-${item.slug}.png`,
                shape: qrShape,
                size: 1000,
                margin: 2,
                level: 'H',
              });
              if (!res.ok) {
                onError(res.error || 'Publish this draft before exporting PNG.');
                onClose();
              }
            }}
            className="col-span-2 min-h-[44px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download PNG</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onShare(
                shortPath,
                item,
                kindLabel,
                item.spec?.destinationUrl || item.spec?.ssid || undefined
              )
            }
            className="min-h-[44px] px-3 py-2 rounded-xl bg-[#007A52]/10 dark:bg-[#00E9A3]/15 hover:bg-[#007A52]/18 dark:hover:bg-[#00E9A3]/25 text-[#007A52] dark:text-[#00E9A3] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share</span>
          </button>
          <button
            type="button"
            onClick={() => onCopyLink(shortPath, item.id)}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/20 text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedId === item.id ? 'Copied' : 'Copy URL'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
