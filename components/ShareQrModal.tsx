'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Image as ImageIcon, Lock, Mail, Share2, X } from 'lucide-react';
import StyledQrCode from '@/components/StyledQrCode';
import type { SavedQrStyle } from '@/components/links/LinkQrCardActions';
import type { QrShapeConfig } from '@/lib/qr/qrShapeEngine';
import { MODAL_SIZES } from '@/lib/modalSizes';

function XGlyph({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function WhatsAppGlyph({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.82 14.08c-.24.68-1.42 1.3-1.95 1.38-.5.08-1.12.11-1.81-.11-.42-.13-.95-.31-1.64-.61-2.88-1.24-4.76-4.14-4.9-4.33-.14-.19-1.17-1.56-1.17-2.97s.74-2.1 1-2.39c.26-.29.57-.36.76-.36h.55c.18 0 .41-.07.64.49.24.57.81 1.97.88 2.11.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.29-.12.57.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.41.29.14.45.12.62-.07.17-.19.71-.83.9-1.12.19-.29.38-.24.64-.14.26.1 1.66.78 1.95.92.29.14.48.21.55.33.07.12.07.68-.17 1.36z" />
    </svg>
  );
}

function FacebookGlyph({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.99 3.66 9.13 8.44 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.77l-.44 2.89h-2.33v6.99C18.34 21.13 22 16.99 22 12z" />
    </svg>
  );
}

function LinkedInGlyph({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
    </svg>
  );
}

export interface ShareQrModalProps {
  open: boolean;
  onClose: () => void;
  url: string;
  title: string;
  subtitle?: string;
  kindLabel?: string;
  shortCode?: string;
  qrStyle?: SavedQrStyle | null;
  isDraft?: boolean;
  initialMode?: 'preview' | 'qr';
}

export default function ShareQrModal({
  open,
  onClose,
  url,
  title,
  subtitle,
  kindLabel = 'DynamicQR Link',
  shortCode = 'qr',
  qrStyle,
  isDraft = false,
  initialMode = 'preview',
}: ShareQrModalProps) {
  const [mode, setMode] = useState<'preview' | 'qr'>(initialMode);
  const [copied, setCopied] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const qrWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setShareStatus(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, initialMode, onClose]);

  if (!open) return null;

  const displayUrl = url.replace(/^https?:\/\//, '');
  const shareText = subtitle ? `${title} — ${subtitle}` : `Check out ${title} on DynamicQR`;

  const fgColor = qrStyle?.fgColor || '#11140F';
  const bgColor = qrStyle?.transparentBg ? 'transparent' : qrStyle?.bgColor || '#FFFFFF';
  const gradientColors =
    qrStyle?.gradientType &&
    qrStyle.gradientType !== 'none' &&
    Array.isArray(qrStyle.gradientColors) &&
    qrStyle.gradientColors.length >= 2 &&
    qrStyle.gradientColors[0] !== qrStyle.gradientColors[1]
      ? ([qrStyle.gradientColors[0], qrStyle.gradientColors[1]] as [string, string])
      : null;

  const shape: Partial<QrShapeConfig> | undefined =
    qrStyle?.bodyShape || qrStyle?.eyeFrameShape || qrStyle?.eyeBallShape
      ? {
          ...(qrStyle.bodyShape ? { bodyShape: qrStyle.bodyShape } : {}),
          ...(qrStyle.eyeFrameShape ? { eyeFrameShape: qrStyle.eyeFrameShape } : {}),
          ...(qrStyle.eyeBallShape ? { eyeBallShape: qrStyle.eyeBallShape } : {}),
        }
      : undefined;

  const renderQrPngBlob = async (): Promise<Blob | null> => {
    if (isDraft) return null;
    const svg = qrWrapRef.current?.querySelector('svg');
    if (!svg) return null;
    const serialized = new XMLSerializer().serializeToString(svg);
    const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const blobUrl = URL.createObjectURL(svgBlob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('QR rasterize failed'));
        el.src = blobUrl;
      });
      const outSize = 1024;
      const canvas = document.createElement('canvas');
      canvas.width = outSize;
      canvas.height = outSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      if (!qrStyle?.transparentBg) {
        ctx.fillStyle = qrStyle?.bgColor || '#FFFFFF';
        ctx.fillRect(0, 0, outSize, outSize);
      }
      ctx.drawImage(img, 0, 0, outSize, outSize);
      return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    } catch {
      return null;
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setShareStatus('Link copied to clipboard.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setShareStatus('Could not copy automatically — copy the URL below.');
    }
  };

  const handleCopyQrImage = async () => {
    if (isDraft) return;
    const blob = await renderQrPngBlob();
    if (!blob) {
      setShareStatus('Switch to Scannable QR and try again.');
      return;
    }
    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopiedImage(true);
        setShareStatus('QR image copied! Paste it into any chat or doc.');
        window.setTimeout(() => setCopiedImage(false), 2000);
        return;
      }
      setShareStatus('Image copy is not supported in this browser — use Share or Copy Link.');
    } catch {
      setShareStatus('Could not copy QR image in this browser.');
    }
  };

  const handleNativeShare = async (includeQrImage = false) => {
    setShareStatus(null);
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      await handleCopyLink();
      return;
    }
    try {
      if (includeQrImage && !isDraft) {
        const blob = await renderQrPngBlob();
        if (blob) {
          const safeCode = (shortCode || 'qr').replace(/[^a-zA-Z0-9-_]/g, '_');
          const file = new File([blob], `dynamicqr-${safeCode}.png`, { type: 'image/png' });
          if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
            await navigator.share({ title, text: shareText, url, files: [file] });
            return;
          }
        }
      }
      await navigator.share({ title, text: shareText, url });
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      await handleCopyLink();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Share ${title}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className={`w-full ${MODAL_SIZES.compact} bg-white dark:bg-[#131518] text-[#11140F] dark:text-white rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 border border-[#11140F]/10 dark:border-white/10 relative max-h-[90vh] overflow-y-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-[#11140F]/10 dark:border-white/10">
          <div className="min-w-0">
            <h3 className="text-base font-bold truncate">Share {kindLabel}</h3>
            {isDraft && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                Draft preview — publish to share downloadable QR image
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close share dialog"
            onClick={onClose}
            className="p-1.5 rounded-full text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#11140F]/5 dark:bg-white/[0.04] rounded-xl border border-[#11140F]/8 dark:border-white/5 text-xs">
          <button
            type="button"
            onClick={() => setMode('preview')}
            className={`py-1.5 px-3 rounded-lg font-medium transition-all cursor-pointer text-center ${
              mode === 'preview'
                ? 'bg-[#11140F] text-white dark:bg-white dark:text-black font-semibold shadow-xs'
                : 'text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white'
            }`}
          >
            Social &amp; Preview
          </button>
          <button
            type="button"
            onClick={() => setMode('qr')}
            className={`py-1.5 px-3 rounded-lg font-medium transition-all cursor-pointer text-center ${
              mode === 'qr'
                ? 'bg-[#11140F] text-white dark:bg-white dark:text-black font-semibold shadow-xs'
                : 'text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white'
            }`}
          >
            Scannable QR
          </button>
        </div>

        {mode === 'preview' ? (
          <div className="space-y-4">
            {/* Open Graph / Social Link Preview Card */}
            <div className="p-3.5 rounded-2xl bg-[#F7F8F5] dark:bg-white/[0.04] border border-[#11140F]/10 dark:border-white/10 flex items-center gap-3.5 text-left overflow-hidden">
              <div className="w-12 h-12 rounded-xl overflow-hidden border border-[#11140F]/10 dark:border-white/15 shrink-0 bg-white flex items-center justify-center p-1">
                <StyledQrCode
                  value={url}
                  isPreviewProtected={isDraft}
                  size={40}
                  level={qrStyle?.errorCorrectionLevel || 'M'}
                  fgColor={fgColor}
                  eyeFrameColor={qrStyle?.accentColor || fgColor}
                  eyeBallColor={qrStyle?.cornerDotColor || fgColor}
                  gradientColors={gradientColors}
                  bgColor="#FFFFFF"
                  includeMargin={false}
                  shape={shape}
                />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-sm font-bold truncate">{title}</p>
                <p className="text-[11px] text-[#007A52] dark:text-[#00E9A3] font-mono truncate">
                  {displayUrl}
                </p>
                <p className="text-[11px] text-[#11140F]/60 dark:text-white/60 truncate">
                  {subtitle || kindLabel}
                </p>
              </div>
            </div>

            {/* Circular Share Buttons Row */}
            <div className="pt-1">
              <p className="text-[11px] font-semibold text-[#11140F]/50 dark:text-white/50 uppercase tracking-wider text-center mb-3">
                Share directly to channels
              </p>
              <div className="flex items-center justify-center gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer"
                  title="Copy link"
                >
                  <div
                    className={`w-11 h-11 rounded-full border flex items-center justify-center transition-all ${
                      copied
                        ? 'bg-emerald-500/15 border-emerald-500 text-emerald-600 dark:text-emerald-400'
                        : 'bg-[#11140F]/5 dark:bg-white/10 hover:bg-[#11140F]/10 dark:hover:bg-white/20 border-[#11140F]/12 dark:border-white/15'
                    }`}
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </div>
                  <span className="text-[10px] text-[#11140F]/70 dark:text-white/70">
                    {copied ? 'Copied!' : 'Copy link'}
                  </span>
                </button>

                <a
                  href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(shareText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1.5 group"
                  title="Share to X"
                >
                  <div className="w-11 h-11 rounded-full bg-[#11140F]/5 dark:bg-white/10 hover:bg-[#11140F]/10 dark:hover:bg-white/20 border border-[#11140F]/12 dark:border-white/15 flex items-center justify-center transition-transform group-hover:scale-105">
                    <XGlyph className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] text-[#11140F]/70 dark:text-white/70">X</span>
                </a>

                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`${shareText}: ${url}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1.5 group"
                  title="Share via WhatsApp"
                >
                  <div className="w-11 h-11 rounded-full bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/35 flex items-center justify-center text-[#1DA851] dark:text-[#25D366] transition-transform group-hover:scale-105">
                    <WhatsAppGlyph className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] text-[#11140F]/70 dark:text-white/70">WhatsApp</span>
                </a>

                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1.5 group"
                  title="Share to Facebook"
                >
                  <div className="w-11 h-11 rounded-full bg-[#1877F2]/12 hover:bg-[#1877F2]/22 border border-[#1877F2]/30 flex items-center justify-center text-[#1877F2] transition-transform group-hover:scale-105">
                    <FacebookGlyph className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] text-[#11140F]/70 dark:text-white/70">Facebook</span>
                </a>

                <a
                  href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center gap-1.5 group"
                  title="Share to LinkedIn"
                >
                  <div className="w-11 h-11 rounded-full bg-[#0A66C2]/12 hover:bg-[#0A66C2]/22 border border-[#0A66C2]/30 flex items-center justify-center text-[#0A66C2] dark:text-[#58A6FF] transition-transform group-hover:scale-105">
                    <LinkedInGlyph className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] text-[#11140F]/70 dark:text-white/70">LinkedIn</span>
                </a>

                <a
                  href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${shareText}\n\n${url}`)}`}
                  className="flex flex-col items-center gap-1.5 group"
                  title="Share via Email"
                >
                  <div className="w-11 h-11 rounded-full bg-[#11140F]/5 dark:bg-white/10 hover:bg-[#11140F]/10 dark:hover:bg-white/20 border border-[#11140F]/12 dark:border-white/15 flex items-center justify-center transition-transform group-hover:scale-105">
                    <Mail className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] text-[#11140F]/70 dark:text-white/70">Email</span>
                </a>

                <button
                  type="button"
                  onClick={() => void handleNativeShare(false)}
                  className="flex flex-col items-center gap-1.5 group cursor-pointer"
                  title="More share options"
                >
                  <div className="w-11 h-11 rounded-full bg-[#11140F]/5 dark:bg-white/10 hover:bg-[#11140F]/10 dark:hover:bg-white/20 border border-[#11140F]/12 dark:border-white/15 flex items-center justify-center transition-transform group-hover:scale-105">
                    <Share2 className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] text-[#11140F]/70 dark:text-white/70">More</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-center">
            <div
              ref={qrWrapRef}
              className="p-4 rounded-2xl inline-flex items-center justify-center shadow-inner mx-auto border border-[#11140F]/10 dark:border-white/15"
              style={{ backgroundColor: qrStyle?.transparentBg ? '#F7F8F5' : bgColor }}
            >
              <StyledQrCode
                value={url}
                isPreviewProtected={isDraft}
                size={210}
                level={qrStyle?.errorCorrectionLevel || 'M'}
                fgColor={fgColor}
                eyeFrameColor={qrStyle?.accentColor || fgColor}
                eyeBallColor={qrStyle?.cornerDotColor || fgColor}
                gradientColors={gradientColors}
                bgColor={bgColor}
                includeMargin
                shape={shape}
                backdropArt={qrStyle?.backdropArt || null}
              />
            </div>

            <div className="space-y-1">
              <p className="text-xs font-medium text-[#11140F]/80 dark:text-white/80">
                Scan or share this QR code directly
              </p>
              <p className="text-[11px] text-[#11140F]/50 dark:text-white/45 font-mono break-all">
                {url}
              </p>
            </div>

            {isDraft ? (
              <div className="rounded-xl border border-dashed border-amber-500/45 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200 inline-flex items-center gap-1.5 font-medium">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Publish first to share or copy the QR image</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleNativeShare(true)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#06110C] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share QR Image</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyQrImage()}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#11140F]/5 dark:bg-white/10 hover:bg-[#11140F]/10 dark:hover:bg-white/20 text-[#11140F] dark:text-white text-xs font-semibold border border-[#11140F]/10 dark:border-white/15 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedImage ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <ImageIcon className="w-3.5 h-3.5" />}
                  <span>{copiedImage ? 'Image Copied!' : 'Copy QR Image'}</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleCopyLink}
              className="w-full min-h-[38px] px-4 py-2 rounded-xl border border-[#11140F]/10 dark:border-white/15 bg-transparent hover:bg-[#11140F]/5 dark:hover:bg-white/10 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Link Copied to Clipboard' : 'Copy Link'}</span>
            </button>
          </div>
        )}

        {shareStatus && (
          <p className="text-[11px] text-center text-[#007A52] dark:text-[#00E9A3] font-medium">
            {shareStatus}
          </p>
        )}
      </div>
    </div>
  );
}
