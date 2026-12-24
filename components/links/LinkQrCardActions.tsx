'use client';

import React, { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Download, ExternalLink } from 'lucide-react';

export default function LinkQrCardActions({
  shortUrl,
  shortCode,
}: {
  shortUrl: string;
  shortCode: string;
}) {
  const svgWrapRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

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
      const size = 1024;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, 0, 0, size, size);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `dynamicqr-${shortCode}.png`;
        a.click();
      }
      URL.revokeObjectURL(blobUrl);
    };
    img.src = blobUrl;
  };

  return (
    <div className="space-y-4">
      <div
        ref={svgWrapRef}
        className="p-6 rounded-2xl bg-white flex items-center justify-center border border-border"
      >
        <QRCodeSVG value={shortUrl} size={220} level="M" includeMargin />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleDownloadPng}
          className="h-9 rounded-xl bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#06110C] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>PNG (HD)</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadSvg}
          className="h-9 rounded-xl border border-border bg-surface-2 hover:bg-surface-3 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>SVG Vector</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="h-8 rounded-xl border border-border bg-surface-1 hover:bg-surface-2 text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-brand" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied!' : 'Copy URL'}</span>
        </button>
        <a
          href={shortUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="h-8 rounded-xl border border-border bg-surface-1 hover:bg-surface-2 text-[11.5px] font-medium inline-flex items-center justify-center gap-1.5"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>Test link</span>
        </a>
      </div>
    </div>
  );
}
