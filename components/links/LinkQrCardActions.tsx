'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Copy, Download, ExternalLink, Lock, Share2 } from 'lucide-react';
import StyledQrCode from '@/components/StyledQrCode';
import ShareQrModal from '@/components/ShareQrModal';
import type { QrCenterImageCrop, QrShapeConfig } from '@/lib/qr/qrShapeEngine';

export interface SavedQrStyle {
  fgColor?: string;
  bgColor?: string;
  accentColor?: string;
  cornerDotColor?: string;
  gradientType?: 'none' | 'linear' | 'radial';
  gradientColors?: [string, string];
  errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
  bodyShape?: QrShapeConfig['bodyShape'];
  eyeFrameShape?: QrShapeConfig['eyeFrameShape'];
  eyeBallShape?: QrShapeConfig['eyeBallShape'];
  centerLogoSrc?: string | null;
  centerCrop?: QrCenterImageCrop;
  centerSizeFraction?: number;
  transparentBg?: boolean;
  backdropArt?: any;
  isDraft?: boolean;
}

export default function LinkQrCardActions({
  linkId,
  shortUrl,
  shortCode,
  qrStyle,
  published = true,
  userTier = 'free',
  isAdmin = false,
}: {
  linkId?: string;
  shortUrl: string;
  shortCode: string;
  qrStyle?: SavedQrStyle | null;
  published?: boolean;
  userTier?: string;
  isAdmin?: boolean;
}) {
  const svgWrapRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [liveStyle, setLiveStyle] = useState<SavedQrStyle | null | undefined>(qrStyle);
  const [livePublished, setLivePublished] = useState<boolean>(published);
  const [isFreshDraft, setIsFreshDraft] = useState(false);

  useEffect(() => {
    setLiveStyle(qrStyle);
  }, [qrStyle]);

  useEffect(() => {
    setLivePublished(published);
  }, [published]);

  useEffect(() => {
    if (!linkId || typeof window === 'undefined') return;
    const onStyleUpdate = (e: Event) => {
      const ce = e as CustomEvent<{ linkId?: string; style?: SavedQrStyle; isDraft?: boolean; published?: boolean }>;
      if (ce.detail?.linkId === linkId && ce.detail?.style) {
        setLiveStyle(ce.detail.style);
        const publishedNow = ce.detail.published === true || ce.detail.isDraft === false;
        if (publishedNow) {
          setLivePublished(true);
          setIsFreshDraft(false);
        } else {
          setIsFreshDraft(true);
        }
      }
    };
    window.addEventListener('dqr-qr-style-updated', onStyleUpdate);
    return () => window.removeEventListener('dqr-qr-style-updated', onStyleUpdate);
  }, [linkId]);

  const activeStyle = liveStyle;
  const hasSavedDraftArt = Boolean(isFreshDraft || activeStyle?.isDraft === true);
  const downloadsLocked = !livePublished || hasSavedDraftArt;
  const canExportSvg = isAdmin || ['plus', 'ultra'].includes(userTier.toLowerCase());
  const size = 184;
  const fgColor = activeStyle?.fgColor || '#11140F';
  const rawBg = activeStyle?.transparentBg ? 'transparent' : activeStyle?.bgColor || '#FFFFFF';
  // Keep readable preview canvas when dark theme preset is saved as a draft
  const bgColor = rawBg;
  const gradientColors =
    activeStyle?.gradientType &&
    activeStyle.gradientType !== 'none' &&
    Array.isArray(activeStyle.gradientColors) &&
    activeStyle.gradientColors.length >= 2 &&
    activeStyle.gradientColors[0] !== activeStyle.gradientColors[1]
      ? ([activeStyle.gradientColors[0], activeStyle.gradientColors[1]] as [string, string])
      : null;

  const shape: Partial<QrShapeConfig> | undefined =
    activeStyle?.bodyShape || activeStyle?.eyeFrameShape || activeStyle?.eyeBallShape
      ? {
          ...(activeStyle.bodyShape ? { bodyShape: activeStyle.bodyShape } : {}),
          ...(activeStyle.eyeFrameShape ? { eyeFrameShape: activeStyle.eyeFrameShape } : {}),
          ...(activeStyle.eyeBallShape ? { eyeBallShape: activeStyle.eyeBallShape } : {}),
        }
      : undefined;

  const logoSize = Math.round(size * Math.min(0.28, Math.max(0.16, activeStyle?.centerSizeFraction ?? 0.24)));
  const imageSettings = activeStyle?.centerLogoSrc
    ? {
        src: activeStyle.centerLogoSrc,
        width: logoSize,
        height: logoSize,
        excavate: true,
        crop: activeStyle.centerCrop || 'square',
      }
    : undefined;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shortUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const handleDownloadSvg = () => {
    if (downloadsLocked || !canExportSvg) return;
    const svg = svgWrapRef.current?.querySelector('svg');
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dynamicqr-${shortCode}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPng = () => {
    if (downloadsLocked) return;
    const svg = svgWrapRef.current?.querySelector('svg');
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const blobUrl = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const outSize = 1024;
      const canvas = document.createElement('canvas');
      canvas.width = outSize;
      canvas.height = outSize;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (!activeStyle?.transparentBg) {
          ctx.fillStyle = activeStyle?.bgColor || '#FFFFFF';
          ctx.fillRect(0, 0, outSize, outSize);
        }
        ctx.drawImage(img, 0, 0, outSize, outSize);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `dynamicqr-${shortCode}.png`;
        a.click();
      }
      URL.revokeObjectURL(blobUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(blobUrl);
    };
    img.src = blobUrl;
  };

  return (
    <div className="space-y-3">
      <div
        ref={svgWrapRef}
        className="relative p-4 rounded-xl flex items-center justify-center border border-border overflow-hidden"
        style={{ backgroundColor: activeStyle?.transparentBg ? '#F7F8F5' : bgColor }}
      >
        {hasSavedDraftArt && (
          <span className="absolute top-2 left-2 z-10 px-1.5 py-0.5 rounded bg-amber-500/90 text-[#11140F] text-[9.5px] font-mono font-bold shadow-xs">
            {isFreshDraft ? 'Draft saved' : 'Saved draft'}
          </span>
        )}
        <StyledQrCode
          value={shortUrl}
          isPreviewProtected={downloadsLocked}
          size={size}
          level={activeStyle?.errorCorrectionLevel || (imageSettings ? 'H' : 'M')}
          fgColor={fgColor}
          eyeFrameColor={activeStyle?.accentColor || fgColor}
          eyeBallColor={activeStyle?.cornerDotColor || fgColor}
          gradientColors={gradientColors}
          bgColor={bgColor}
          includeMargin
          shape={shape}
          imageSettings={imageSettings}
          backdropArt={activeStyle?.backdropArt || null}
        />
      </div>

      {downloadsLocked ? (
        <div className="rounded-lg border border-dashed border-amber-500/45 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200 flex items-center justify-center gap-1.5 font-medium text-center">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>{!livePublished ? 'Publish this link to unlock downloads' : 'Draft preview only — publish to download'}</span>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="h-8 rounded-lg bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#06110C] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PNG (HD)</span>
          </button>
          {canExportSvg ? (
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="h-8 rounded-lg border border-border bg-surface-2 hover:bg-surface-3 text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>SVG Vector</span>
            </button>
          ) : (
            <Link
              href={`/pricing?plan=plus&returnTo=${encodeURIComponent(linkId ? `/links/${linkId}` : '/#workspace?section=links')}`}
              className="h-8 rounded-lg border border-border bg-surface-2 hover:bg-surface-3 text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors"
              title="SVG Vector export requires Plus"
            >
              <Lock className="w-3 h-3" />
              <span>SVG (Plus)</span>
            </Link>
          )}
        </div>
      )}

      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => setShareOpen(true)}
          className="h-7 rounded-lg border border-[#007A52]/25 dark:border-[#00E9A3]/30 bg-[#007A52]/8 dark:bg-[#00E9A3]/10 hover:bg-[#007A52]/15 dark:hover:bg-[#00E9A3]/20 text-[#007A52] dark:text-[#00E9A3] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
        >
          <Share2 className="w-3 h-3" />
          <span>Share</span>
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="h-7 rounded-lg border border-border bg-surface-1 hover:bg-surface-2 text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-brand" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Copied!' : 'Copy URL'}</span>
        </button>
        <a
          href={shortUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="h-7 rounded-lg border border-border bg-surface-1 hover:bg-surface-2 text-[11px] font-medium inline-flex items-center justify-center gap-1"
        >
          <ExternalLink className="w-3 h-3" />
          <span>Test link</span>
        </a>
      </div>

      <ShareQrModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        url={shortUrl}
        title={`/${shortCode}`}
        subtitle="Dynamic QR code — updates never alter printed code"
        kindLabel="QR Code"
        shortCode={shortCode}
        qrStyle={activeStyle}
        isDraft={downloadsLocked}
      />
    </div>
  );
}
