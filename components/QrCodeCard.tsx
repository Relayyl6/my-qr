'use client';

import { useRef, useState, useEffect } from 'react';
import { Download, ChevronDown, FileImage, FileCode, Printer, Sliders, Crop } from 'lucide-react';
import { downloadSvgFile, generateCleanVectorSvg } from '@/lib/qr/exportVector';
import PrintTemplateModal from '@/components/PrintTemplateModal';
import ExportCustomizerModal from '@/components/ExportCustomizerModal';
import StyledQrCode from '@/components/StyledQrCode';
import { drawStyledQrOnCanvas } from '@/lib/qr/qrShapeEngine';
import { useQrShapePreference } from '@/lib/qr/qrShapePrefs';
import { APP_URL } from '@/lib/config';
import { getStoredPreferences, playAudioClick } from '@/lib/theme';

interface Props {
  shortCode: string;
  label?: string | null;
  customDomain?: string | null;
  userTier?: string;
  isAdmin?: boolean;
}

export default function QrCodeCard({
  shortCode,
  label,
  customDomain,
  userTier = 'free',
  isAdmin = false,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [origin, setOrigin] = useState('');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [qrShape] = useQrShapePreference(shortCode);

  useEffect(() => {
    setOrigin(window.location.origin);

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const url = customDomain
    ? `https://${customDomain}/id/${shortCode}`
    : (origin ? `${origin}/id/${shortCode}` : `${APP_URL}/id/${shortCode}`);
  const safeName = (label || shortCode).toLowerCase().replace(/[^a-z0-9]/g, '-');
  const canExportSvg = isAdmin || ['plus', 'ultra'].includes(userTier.toLowerCase());

  // 0. Quick Raw Zero-Margin PNG (pure die-cut QR code, zero padding, zero text)
  const handleDownloadRawPng = async () => {
    setIsMenuOpen(false);
    playAudioClick();
    const precision = getStoredPreferences().qrPrecision || 'H';
    try {
      const offscreen = document.createElement('canvas');
      offscreen.width = 1024;
      offscreen.height = 1024;
      const ctx = offscreen.getContext('2d');
      if (!ctx) return;
      drawStyledQrOnCanvas(ctx, url, 0, 0, 1024, {
        shape: qrShape,
        errorCorrectionLevel: precision,
        fgColor: '#11140F',
        bgColor: '#FFFFFF',
        margin: 0,
      });
      const link = document.createElement('a');
      link.href = offscreen.toDataURL('image/png');
      link.download = `qr-${safeName}-zero-margin.png`;
      link.click();
    } catch (err) {
      console.error('Failed to export raw QR PNG:', err);
    }
  };

  // 1. High-Resolution 300 DPI Poster PNG Export
  const handleDownloadPng = () => {
    setIsMenuOpen(false);
    const canvasWidth = 1080;
    const canvasHeight = 1350;

    const offscreen = document.createElement('canvas');
    offscreen.width = canvasWidth;
    offscreen.height = canvasHeight;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;

    // Fill clean background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    // Subtle border outline
    ctx.strokeStyle = 'rgba(17, 20, 15, 0.08)';
    ctx.lineWidth = 4;
    ctx.strokeRect(40, 40, canvasWidth - 80, canvasHeight - 80);

    // Header Label / Title
    const displayName = label?.trim() || `/${shortCode}`;
    ctx.fillStyle = '#11140F';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 48px system-ui, -apple-system, sans-serif';

    const maxChars = 32;
    const truncatedTitle = displayName.length > maxChars ? `${displayName.slice(0, maxChars)}…` : displayName;
    ctx.fillText(truncatedTitle, canvasWidth / 2, 130);

    if (label?.trim()) {
      ctx.fillStyle = 'rgba(17, 20, 15, 0.55)';
      ctx.font = '500 28px monospace';
      ctx.fillText(`/id/${shortCode}`, canvasWidth / 2, 185);
    }

    // QR Code in Center
    const qrSize = 740;
    const qrX = (canvasWidth - qrSize) / 2;
    const qrY = 240;

    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.06)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 10;
    ctx.fillRect(qrX - 20, qrY - 20, qrSize + 40, qrSize + 40);
    ctx.shadowColor = 'transparent';

    // Direct mathematical QR geometry rendering with selected shapes (Zero DOM dependency)
    const precision = getStoredPreferences().qrPrecision || 'H';
    drawStyledQrOnCanvas(ctx, url, qrX, qrY, qrSize, {
      shape: qrShape,
      errorCorrectionLevel: precision,
      fgColor: '#11140F',
      margin: 0,
    });

    // Pill URL Button
    const pillWidth = 580;
    const pillHeight = 70;
    const pillX = (canvasWidth - pillWidth) / 2;
    const pillY = 1060;

    ctx.fillStyle = '#11140F';
    const radius = 35;
    ctx.beginPath();
    ctx.moveTo(pillX + radius, pillY);
    ctx.lineTo(pillX + pillWidth - radius, pillY);
    ctx.quadraticCurveTo(pillX + pillWidth, pillY, pillX + pillWidth, pillY + radius);
    ctx.lineTo(pillX + pillWidth, pillY + pillHeight - radius);
    ctx.quadraticCurveTo(pillX + pillWidth, pillY + pillHeight, pillX + pillWidth - radius, pillY + pillHeight);
    ctx.lineTo(pillX + radius, pillY + pillHeight);
    ctx.quadraticCurveTo(pillX, pillY + pillHeight, pillX, pillY + pillHeight - radius);
    ctx.lineTo(pillX, pillY + radius);
    ctx.quadraticCurveTo(pillX, pillY, pillX + radius, pillY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 26px monospace';
    const cleanUrl = url.replace(/^https?:\/\//, '');
    ctx.fillText(cleanUrl, canvasWidth / 2, pillY + pillHeight / 2);

    ctx.fillStyle = 'rgba(17, 20, 15, 0.45)';
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.fillText('SCAN WITH CAMERA TO OPEN', canvasWidth / 2, 1190);

    ctx.fillStyle = 'rgba(17, 20, 15, 0.3)';
    ctx.font = '500 16px system-ui, -apple-system, sans-serif';
    ctx.fillText('DynamicQR • Intelligent Physical Redirects', canvasWidth / 2, 1235);

    const link = document.createElement('a');
    link.href = offscreen.toDataURL('image/png');
    link.download = `qr-${safeName}.png`;
    link.click();
  };

  // 2. Pure Vector SVG Export
  const handleDownloadSvg = async () => {
    setIsMenuOpen(false);
    if (!canExportSvg) {
      alert('Vector SVG lossless print export is a Plus & Ultra plan feature. Please upgrade to download infinite-scale SVG graphics for commercial print shops.');
      return;
    }
    try {
      playAudioClick();
      const precision = getStoredPreferences().qrPrecision || 'H';
      const svgString = await generateCleanVectorSvg(url, {
        errorCorrectionLevel: precision,
        margin: 2,
        fgColor: '#11140F',
        bgColor: '#FFFFFF',
        title: label || shortCode,
        shape: qrShape,
      });
      downloadSvgFile(`qr-${safeName}.svg`, svgString);
    } catch (err) {
      console.error('Failed to export vector SVG:', err);
    }
  };

  // 3. Print Templates Dialog
  const handleOpenPrintTemplates = () => {
    setIsMenuOpen(false);
    setIsPrintModalOpen(true);
  };

  return (
    <>
      <div className="flex shrink-0 flex-col items-center gap-1.5 min-w-0">
        <div
          ref={containerRef}
          className="shrink-0 rounded-lg border border-[#11140F]/10 bg-white p-1.5 sm:p-2 shadow-xs relative"
          title={`Scan for /id/${shortCode}`}
        >
          <StyledQrCode value={url} size={68} level="H" shape={qrShape} />
        </div>

        <span
          className="text-[9px] text-[#11140F]/50 dark:text-white/50 font-mono tracking-tight text-center truncate max-w-[80px]"
          title={`/id/${shortCode}`}
        >
          /{shortCode}
        </span>

        <span
          className="text-[8.5px] font-mono text-emerald-800 bg-emerald-50 border border-emerald-200/50 px-1 py-0.5 rounded font-semibold tracking-tight"
          title="Level H Error Correction: 30% damage tolerance for physical print reliability"
        >
          300 DPI &middot; H
        </span>

        {/* Export Dropdown Trigger */}
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="rounded-full border border-[#11140F]/15 dark:border-white/15 px-2.5 py-0.5 text-[10px] font-medium text-[#11140F]/75 dark:text-white/80 hover:border-[#11140F]/30 dark:hover:border-white/30 hover:text-[#11140F] dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1 bg-white dark:bg-white/[0.06]"
            title="Download PNG, vector SVG, or print physical templates"
          >
            <span>Export</span>
            <ChevronDown className={`w-3 h-3 transition-transform ${isMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Dropdown Menu */}
          {isMenuOpen && (
            <div className="absolute top-full mt-1.5 left-1/2 -translate-x-1/2 z-30 w-52 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-1.5 shadow-xl text-left">
              <button
                onClick={() => {
                  setIsMenuOpen(false);
                  setIsExportModalOpen(true);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 text-[11px] font-medium text-emerald-950 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-xl hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors border border-emerald-200/60 dark:border-emerald-700/50 mb-1 cursor-pointer"
              >
                <Sliders className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <div className="leading-tight text-left">
                  <div className="font-semibold text-emerald-900 dark:text-emerald-200">Customizer Studio</div>
                  <div className="text-[9px] text-emerald-700/80 dark:text-emerald-300/80">Shapes, eyes, text &amp; zero-margin</div>
                </div>
              </button>

              <button
                onClick={handleDownloadRawPng}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-[11px] font-medium text-[#11140F] dark:text-white rounded-xl hover:bg-[#EEF0EA] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <Crop className="w-3.5 h-3.5 text-[#2F6B4F] shrink-0" />
                <div className="leading-tight text-left">
                  <div>Zero-Margin PNG</div>
                  <div className="text-[9px] text-[#11140F]/50 dark:text-white/50">Pure QR (0 extra margins)</div>
                </div>
              </button>

              <button
                onClick={handleDownloadPng}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-[11px] font-medium text-[#11140F] dark:text-white rounded-xl hover:bg-[#EEF0EA] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <FileImage className="w-3.5 h-3.5 text-[#2F6B4F] shrink-0" />
                <div className="leading-tight text-left">
                  <div>Poster PNG</div>
                  <div className="text-[9px] text-[#11140F]/50 dark:text-white/50">300 DPI with card frame</div>
                </div>
              </button>

              <button
                onClick={handleDownloadSvg}
                className="w-full flex items-center justify-between px-2.5 py-1.5 text-[11px] font-medium text-[#11140F] dark:text-white rounded-xl hover:bg-[#EEF0EA] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <FileCode className="w-3.5 h-3.5 text-[#2F6B4F] shrink-0" />
                  <div className="leading-tight text-left">
                    <div>Vector SVG</div>
                    <div className="text-[9px] text-[#11140F]/50 dark:text-white/50">Infinite scale for print</div>
                  </div>
                </div>
                {!canExportSvg && (
                  <span className="text-[9.5px] font-mono px-1.5 py-0.2 rounded bg-purple-100 text-purple-800 font-bold uppercase">
                    Plus
                  </span>
                )}
              </button>

              <button
                onClick={handleOpenPrintTemplates}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-[11px] font-medium text-[#11140F] dark:text-white rounded-xl hover:bg-[#EEF0EA] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-[#2F6B4F] shrink-0" />
                <div className="leading-tight text-left">
                  <div>Print Templates</div>
                  <div className="text-[9px] text-[#11140F]/50 dark:text-white/50">Table tent, sign, PDF</div>
                </div>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Export & Print Customizer Modal (Remove details, zero margin, tight PDF) */}
      <ExportCustomizerModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        shortCode={shortCode}
        label={label}
        url={url}
        userTier={userTier}
        isAdmin={isAdmin}
      />

      {/* Physical Print Template Modal */}
      <PrintTemplateModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        shortCode={shortCode}
        label={label}
        url={url}
        userTier={userTier}
        isAdmin={isAdmin}
      />
    </>
  );
}
