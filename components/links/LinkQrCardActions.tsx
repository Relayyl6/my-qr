'use client';

import React, { useRef, useState } from 'react';
import { Check, Copy, Download, ExternalLink } from 'lucide-react';
import StyledQrCode from '@/components/StyledQrCode';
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
}

export default function LinkQrCardActions({
  shortUrl,
  shortCode,
  qrStyle,
}: {
  shortUrl: string;
  shortCode: string;
  qrStyle?: SavedQrStyle | null;
}) {
  const svgWrapRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  const size = 184;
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

  const logoSize = Math.round(size * Math.min(0.28, Math.max(0.16, qrStyle?.centerSizeFraction ?? 0.24)));
  const imageSettings = qrStyle?.centerLogoSrc
    ? {
        src: qrStyle.centerLogoSrc,
        width: logoSize,
        height: logoSize,
        excavate: true,
        crop: qrStyle.centerCrop || 'square',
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
        if (!qrStyle?.transparentBg) {
          ctx.fillStyle = qrStyle?.bgColor || '#FFFFFF';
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
        className="p-4 rounded-xl flex items-center justify-center border border-border"
        style={{ backgroundColor: qrStyle?.transparentBg ? '#F7F8F5' : bgColor }}
      >
        <StyledQrCode
          value={shortUrl}
          size={size}
          level={qrStyle?.errorCorrectionLevel || (imageSettings ? 'H' : 'M')}
          fgColor={fgColor}
          eyeFrameColor={qrStyle?.accentColor || fgColor}
          eyeBallColor={qrStyle?.cornerDotColor || fgColor}
          gradientColors={gradientColors}
          bgColor={bgColor}
          includeMargin
          shape={shape}
          imageSettings={imageSettings}
          backdropArt={qrStyle?.backdropArt || null}
        />
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={handleDownloadPng}
          className="h-8 rounded-lg bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#06110C] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>PNG (HD)</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadSvg}
          className="h-8 rounded-lg border border-border bg-surface-2 hover:bg-surface-3 text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>SVG Vector</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={handleCopy}
          className="h-7 rounded-lg border border-border bg-surface-1 hover:bg-surface-2 text-[11px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-brand" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Copied!' : 'Copy URL'}</span>
        </button>
        <a
          href={shortUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="h-7 rounded-lg border border-border bg-surface-1 hover:bg-surface-2 text-[11px] font-medium inline-flex items-center justify-center gap-1.5"
        >
          <ExternalLink className="w-3 h-3" />
          <span>Test link</span>
        </a>
      </div>
    </div>
  );
}
