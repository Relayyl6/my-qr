'use client';

import { useState, useRef, useEffect } from 'react';
import {
  Download,
  X,
  Printer,
  FileImage,
  FileCode,
  Sliders,
  Check,
  Maximize2,
  Crop,
  Layers,
  Sparkles,
  Shapes,
  ImagePlus,
  Trash2,
} from 'lucide-react';
import { downloadSvgFile } from '@/lib/qr/exportVector';
import { MODAL_SIZES } from '@/lib/modalSizes';
import QrShapeSelector from '@/components/QrShapeSelector';
import {
  drawCenterImageOnCanvas,
  drawStyledQrOnCanvas,
  generateStyledVectorSvg,
  QrCenterImageCrop,
} from '@/lib/qr/qrShapeEngine';
import { useQrShapePreference } from '@/lib/qr/qrShapePrefs';

import { downloadProtectedQr } from '@/lib/qr/downloadProtectedQr';
import { FeatureUpgradeModal, PremiumTag } from '@/components/PublishDraftBar';
import { evaluatePublishRequirements, type GatedFeatureKey } from '@/lib/plans';

interface ExportCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  linkId?: string;
  microSaasId?: string;
  published?: boolean;
  shortCode: string;
  label?: string | null;
  url: string;
  userTier?: string;
  isAdmin?: boolean;
}

export type LayoutMode = 'zero-margin' | 'minimal' | 'compact-card' | 'poster';

export default function ExportCustomizerModal({
  isOpen,
  onClose,
  linkId,
  microSaasId,
  published = true,
  shortCode,
  label,
  url,
  userTier = 'free',
  isAdmin = false,
}: ExportCustomizerModalProps) {
  const tier = userTier.toLowerCase();
  const canWhiteLabel = isAdmin || ['pro', 'plus', 'ultra'].includes(tier);
  const canExportSvg = isAdmin || ['plus', 'ultra'].includes(tier);
  const canPrintPdf = isAdmin || ['plus', 'ultra'].includes(tier);
  const isDraft = published === false;
  const previewValue = isDraft
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/preview-required`
    : url;
  const [upgradeModalFeatures, setUpgradeModalFeatures] = useState<GatedFeatureKey[] | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const [layoutMode, setLayoutMode] = useState<LayoutMode>('minimal');
  const [showTitle, setShowTitle] = useState(true);
  const [showShortCode, setShowShortCode] = useState(true);
  const [showUrlBadge, setShowUrlBadge] = useState(true);
  const [showCameraText, setShowCameraText] = useState(false);
  const [showWatermark, setShowWatermark] = useState(!canWhiteLabel);
  const [showBorder, setShowBorder] = useState(false);
  const [isTransparent, setIsTransparent] = useState(false);
  const [customTitle, setCustomTitle] = useState(label || 'Scan to Open');
  const [fgColor, setFgColor] = useState('#11140F');
  const [centerImage, setCenterImage] = useState<string>('');
  const [centerCrop, setCenterCrop] = useState<QrCenterImageCrop>('square');
  const [qrShape, setQrShape] = useQrShapePreference(shortCode);
  const [showShapePanel, setShowShapePanel] = useState(true);

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const centerFileRef = useRef<HTMLInputElement>(null);

  const safeName = (label || shortCode).toLowerCase().replace(/[^a-z0-9]/g, '-');
  const cleanUrl = url.replace(/^https?:\/\//, '');

  const handleUploadCenterImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCenterImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Render canvas whenever toggles, colors, center photo, or QR shapes change
  useEffect(() => {
    if (!isOpen) return;
    renderCanvas();
  }, [
    isOpen,
    layoutMode,
    showTitle,
    showShortCode,
    showUrlBadge,
    showCameraText,
    showWatermark,
    showBorder,
    isTransparent,
    customTitle,
    fgColor,
    centerImage,
    centerCrop,
    qrShape,
  ]);

  const renderCanvas = () => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Dimensions based on layout mode
    let width = 1080;
    let height = 1080;
    let qrSize = 900;
    let qrX = 90;
    let qrY = 90;

    if (layoutMode === 'zero-margin') {
      width = 1024;
      height = 1024;
      qrSize = 1024;
      qrX = 0;
      qrY = 0;
    } else if (layoutMode === 'minimal') {
      width = 1024;
      height = 1024;
      qrSize = 920;
      qrX = 52;
      qrY = 52;
    } else if (layoutMode === 'compact-card') {
      width = 960;
      height = 1180;
      qrSize = 740;
      qrX = 110;
      qrY = 180;
    } else if (layoutMode === 'poster') {
      width = 1080;
      height = 1350;
      qrSize = 740;
      qrX = 170;
      qrY = 240;
    }

    canvas.width = width;
    canvas.height = height;

    // Clear or fill background
    ctx.clearRect(0, 0, width, height);
    if (!isTransparent) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
    }

    // Draw border if enabled and not zero-margin
    if (showBorder && layoutMode !== 'zero-margin') {
      ctx.strokeStyle = 'rgba(17, 20, 15, 0.12)';
      ctx.lineWidth = 4;
      ctx.strokeRect(30, 30, width - 60, height - 60);
    }

    // In-memory mathematical QR code geometry rendering with selected shapes & center photo
    const centerFraction = centerImage ? 0.24 : 0;
    const drawMatrix = (destX: number, destY: number, destSize: number) => {
      drawStyledQrOnCanvas(ctx, previewValue, destX, destY, destSize, {
        shape: qrShape,
        errorCorrectionLevel: 'H',
        fgColor,
        margin: 0,
        excavateCenterFraction: centerFraction,
      });

      if (isDraft) {
        ctx.save();
        ctx.translate(destX + destSize / 2, destY + destSize / 2);
        ctx.rotate(-0.42);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.fillRect(-destSize * 0.34, -26, destSize * 0.68, 52);
        ctx.strokeStyle = 'rgba(17, 20, 15, 0.25)';
        ctx.lineWidth = 2;
        ctx.strokeRect(-destSize * 0.34, -26, destSize * 0.68, 52);
        ctx.fillStyle = '#11140F';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 28px monospace';
        ctx.fillText('PREVIEW', 0, 0);
        ctx.restore();
      }

      if (centerImage && !isDraft) {
        const img = new Image();
        img.onload = () => {
          drawCenterImageOnCanvas(ctx, img, destX, destY, destSize, centerFraction, centerCrop);
        };
        img.src = centerImage;
      }
    };

    // If Zero Margin, just draw pure QR code and exit!
    if (layoutMode === 'zero-margin') {
      drawMatrix(0, 0, width);
      return;
    }

    // Minimal mode: pure QR code with clean margin
    if (layoutMode === 'minimal') {
      drawMatrix(qrX, qrY, qrSize);
      return;
    }

    // Compact Card or Poster
    let currentY = 100;

    // 1. Header Title
    if (showTitle) {
      ctx.fillStyle = '#11140F';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 46px system-ui, -apple-system, sans-serif';
      ctx.fillText(customTitle, width / 2, currentY);
      currentY += 50;
    }

    // 2. Shortcode
    if (showShortCode) {
      ctx.fillStyle = 'rgba(17, 20, 15, 0.55)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '500 26px monospace';
      ctx.fillText(`/id/${shortCode}`, width / 2, currentY);
      currentY += 40;
    }

    // Adjust QR position based on top elements
    qrY = Math.max(qrY, currentY + 20);

    // Draw QR Code
    drawMatrix(qrX, qrY, qrSize);

    let bottomY = qrY + qrSize + 40;

    // 3. URL Pill
    if (showUrlBadge) {
      const pillWidth = Math.min(620, width - 120);
      const pillHeight = 64;
      const pillX = (width - pillWidth) / 2;

      ctx.fillStyle = '#11140F';
      const radius = 32;
      ctx.beginPath();
      ctx.moveTo(pillX + radius, bottomY);
      ctx.lineTo(pillX + pillWidth - radius, bottomY);
      ctx.quadraticCurveTo(pillX + pillWidth, bottomY, pillX + pillWidth, bottomY + radius);
      ctx.lineTo(pillX + pillWidth, bottomY + pillHeight - radius);
      ctx.quadraticCurveTo(pillX + pillWidth, bottomY + pillHeight, pillX + pillWidth - radius, bottomY + pillHeight);
      ctx.lineTo(pillX + radius, bottomY + pillHeight);
      ctx.quadraticCurveTo(pillX, bottomY + pillHeight, pillX, bottomY + pillHeight - radius);
      ctx.lineTo(pillX, bottomY + radius);
      ctx.quadraticCurveTo(pillX, bottomY, pillX + radius, bottomY);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 24px monospace';
      ctx.fillText(cleanUrl, width / 2, bottomY + pillHeight / 2);

      bottomY += pillHeight + 30;
    }

    // 4. "SCAN WITH CAMERA"
    if (showCameraText) {
      ctx.fillStyle = 'rgba(17, 20, 15, 0.5)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
      ctx.fillText('SCAN WITH CAMERA TO OPEN', width / 2, bottomY);
      bottomY += 35;
    }

    // 5. Watermark
    if (showWatermark) {
      ctx.fillStyle = 'rgba(17, 20, 15, 0.35)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '500 16px system-ui, -apple-system, sans-serif';
      ctx.fillText('DynamicQR • Intelligent Physical Redirects', width / 2, bottomY);
    }
  };

  const handleDownloadPng = async () => {
    setExportNotice(null);
    if (isDraft) {
      setExportNotice('Publish this draft first to download its live scannable PNG.');
      return;
    }
    if (!showWatermark && !canWhiteLabel) {
      setUpgradeModalFeatures(['white_label']);
      return;
    }

    const res = await downloadProtectedQr({
      linkId,
      microSaasId,
      value: linkId || microSaasId ? undefined : url,
      format: 'png',
      filename: `qr-${safeName}-${layoutMode}${isTransparent ? '-transparent' : ''}.png`,
      shape: qrShape,
      size: 1080,
      margin: layoutMode === 'zero-margin' ? 0 : 2,
      level: 'H',
      fgColor,
      bgColor: isTransparent ? 'transparent' : '#FFFFFF',
      isWhiteLabel: !showWatermark,
    });
    if (!res.ok) {
      if (res.requiredPlan) setUpgradeModalFeatures(['white_label']);
      else setExportNotice(res.error || 'Publish required before exporting.');
    }
  };

  const handleDownloadSvg = async () => {
    setExportNotice(null);
    if (!canExportSvg) {
      setUpgradeModalFeatures(['svg_export']);
      return;
    }
    if (isDraft) {
      setExportNotice('Publish this draft first to download Vector SVG.');
      return;
    }
    const res = await downloadProtectedQr({
      linkId,
      microSaasId,
      value: linkId || microSaasId ? undefined : url,
      format: 'svg',
      filename: `qr-${safeName}.svg`,
      shape: qrShape,
      margin: layoutMode === 'zero-margin' ? 0 : 2,
      level: 'H',
      fgColor,
      bgColor: isTransparent ? 'transparent' : '#FFFFFF',
      isWhiteLabel: !showWatermark,
    });
    if (!res.ok) {
      if (res.requiredPlan) setUpgradeModalFeatures(['svg_export']);
      else setExportNotice(res.error || 'Publish required before exporting.');
    }
  };

  // Tight PDF Export via protected server generator
  const handlePrintTightPdf = async () => {
    setExportNotice(null);
    if (!canPrintPdf) {
      setUpgradeModalFeatures(['pdf_print_export']);
      return;
    }
    if (isDraft) {
      setExportNotice('Publish this draft first to download Commercial PDF.');
      return;
    }
    const res = await downloadProtectedQr({
      linkId,
      microSaasId,
      value: linkId || microSaasId ? undefined : url,
      format: 'pdf',
      filename: `qr-${safeName}-print.pdf`,
      shape: qrShape,
      size: 1080,
      margin: layoutMode === 'zero-margin' ? 0 : 2,
      level: 'H',
      fgColor,
      bgColor: '#FFFFFF',
      isWhiteLabel: !showWatermark,
    });
    if (!res.ok) {
      if (res.requiredPlan) setUpgradeModalFeatures(['pdf_print_export']);
      else setExportNotice(res.error || 'Publish required before exporting.');
    }
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#11140F]/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`rounded-3xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#0E1017] p-5 sm:p-7 shadow-2xl ${MODAL_SIZES.wide} max-h-[94vh] flex flex-col space-y-5 my-auto text-[#11140F] dark:text-white`}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#11140F]/10 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 flex items-center justify-center">
              <Sliders className="w-4.5 h-4.5 text-emerald-600" />
            </div>
            <div>
              <h3 className="text-[16px] font-semibold text-[#11140F] dark:text-white flex items-center gap-2">
                Customizable Export Studio for <span className="font-mono text-emerald-700">/{shortCode}</span>
              </h3>
              <p className="text-[12px] text-[#11140F]/55 dark:text-white/50">
                Edit out unneeded details, remove extra white space, and export die-cut assets
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-[#11140F]/40 dark:text-white/40 hover:text-[#11140F] dark:hover:text-white p-1.5 rounded-xl hover:bg-[#11140F]/5 dark:hover:bg-white/5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {/* Studio Layout: Controls on Left, Live Canvas Preview on Right */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 flex-1 min-h-0 overflow-y-auto pr-1">
          {/* Left Column: Toggles & Layout Options */}
          <div className="md:col-span-6 space-y-4">
            {/* 1. Layout & Padding Presets */}
            <div className="space-y-2">
              <span className="text-[11.5px] uppercase font-bold tracking-wider text-[#11140F]/60 dark:text-white/60 block">
                1. Crop & White Space Control:
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLayoutMode('zero-margin');
                    setShowTitle(false);
                    setShowShortCode(false);
                    setShowUrlBadge(false);
                    setShowCameraText(false);
                    setShowWatermark(false);
                    setShowBorder(false);
                  }}
                  className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                    layoutMode === 'zero-margin'
                      ? 'border-emerald-600 bg-emerald-50/50 shadow-xs'
                      : 'border-[#11140F]/10 dark:border-white/10 hover:border-[#11140F]/30 dark:hover:border-white/30 bg-white dark:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold text-[12.5px] text-[#11140F] dark:text-white">
                    <Crop className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Zero Margin</span>
                  </div>
                  <p className="text-[10.5px] text-[#11140F]/55 dark:text-white/50 mt-0.5">
                    100% pure QR code. 0 white space, no extra text.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setLayoutMode('minimal')}
                  className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                    layoutMode === 'minimal'
                      ? 'border-emerald-600 bg-emerald-50/50 shadow-xs'
                      : 'border-[#11140F]/10 dark:border-white/10 hover:border-[#11140F]/30 dark:hover:border-white/30 bg-white dark:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold text-[12.5px] text-[#11140F] dark:text-white">
                    <Maximize2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Minimal Quiet Zone</span>
                  </div>
                  <p className="text-[10.5px] text-[#11140F]/55 dark:text-white/50 mt-0.5">
                    Compliant 10% white margin buffer only.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setLayoutMode('compact-card')}
                  className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                    layoutMode === 'compact-card'
                      ? 'border-emerald-600 bg-emerald-50/50 shadow-xs'
                      : 'border-[#11140F]/10 dark:border-white/10 hover:border-[#11140F]/30 dark:hover:border-white/30 bg-white dark:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold text-[12.5px] text-[#11140F] dark:text-white">
                    <Layers className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Compact Card</span>
                  </div>
                  <p className="text-[10.5px] text-[#11140F]/55 dark:text-white/50 mt-0.5">
                    Balanced card format with selectable details.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setLayoutMode('poster')}
                  className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                    layoutMode === 'poster'
                      ? 'border-emerald-600 bg-emerald-50/50 shadow-xs'
                      : 'border-[#11140F]/10 dark:border-white/10 hover:border-[#11140F]/30 dark:hover:border-white/30 bg-white dark:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold text-[12.5px] text-[#11140F] dark:text-white">
                    <FileImage className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Poster Standard</span>
                  </div>
                  <p className="text-[10.5px] text-[#11140F]/55 dark:text-white/50 mt-0.5">
                    Classic 1080×1350px print poster layout.
                  </p>
                </button>
              </div>
            </div>

            {/* 2. Detail Toggles */}
            <div className="space-y-2.5 p-4 rounded-2xl bg-[#11140F]/[0.02] dark:bg-white/[0.03] border border-[#11140F]/10 dark:border-white/10">
              <span className="text-[11.5px] uppercase font-bold tracking-wider text-[#11140F]/60 dark:text-white/60 block">
                2. Edit Out Unneeded Details:
              </span>

              <div className="space-y-2">
                <label className="flex items-center justify-between text-[12.5px] font-medium text-[#11140F] dark:text-white cursor-pointer">
                  <span>Display Title / Label</span>
                  <input
                    type="checkbox"
                    checked={showTitle}
                    onChange={(e) => setShowTitle(e.target.checked)}
                    disabled={layoutMode === 'zero-margin' || layoutMode === 'minimal'}
                    className="w-4 h-4 rounded text-emerald-600 cursor-pointer disabled:opacity-40"
                  />
                </label>

                {showTitle && layoutMode !== 'zero-margin' && layoutMode !== 'minimal' && (
                  <input
                    type="text"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="Enter custom title"
                    className="w-full text-[12px] p-2 rounded-lg border border-[#11140F]/15 dark:border-white/12 bg-white dark:bg-black/40 text-[#11140F] dark:text-white placeholder:text-[#11140F]/40 dark:placeholder:text-white/30 outline-none focus:border-emerald-600 dark:focus:border-[#34D399] font-medium"
                  />
                )}

                <label className="flex items-center justify-between text-[12.5px] font-medium text-[#11140F] dark:text-white cursor-pointer">
                  <span>Display Short Code (<code>/{shortCode}</code>)</span>
                  <input
                    type="checkbox"
                    checked={showShortCode}
                    onChange={(e) => setShowShortCode(e.target.checked)}
                    disabled={layoutMode === 'zero-margin' || layoutMode === 'minimal'}
                    className="w-4 h-4 rounded text-emerald-600 cursor-pointer disabled:opacity-40"
                  />
                </label>

                <label className="flex items-center justify-between text-[12.5px] font-medium text-[#11140F] dark:text-white cursor-pointer">
                  <span>Display Destination URL Pill</span>
                  <input
                    type="checkbox"
                    checked={showUrlBadge}
                    onChange={(e) => setShowUrlBadge(e.target.checked)}
                    disabled={layoutMode === 'zero-margin' || layoutMode === 'minimal'}
                    className="w-4 h-4 rounded text-emerald-600 cursor-pointer disabled:opacity-40"
                  />
                </label>

                <label className="flex items-center justify-between text-[12.5px] font-medium text-[#11140F] dark:text-white cursor-pointer">
                  <span>Display "SCAN WITH CAMERA" Helper</span>
                  <input
                    type="checkbox"
                    checked={showCameraText}
                    onChange={(e) => setShowCameraText(e.target.checked)}
                    disabled={layoutMode === 'zero-margin' || layoutMode === 'minimal'}
                    className="w-4 h-4 rounded text-emerald-600 cursor-pointer disabled:opacity-40"
                  />
                </label>

                <label className="flex items-center justify-between text-[12.5px] font-medium text-[#11140F] dark:text-white cursor-pointer">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span>Display "DynamicQR" Watermark Branding</span>
                    {!canWhiteLabel && <PremiumTag tier="pro" label="White-label" />}
                  </div>
                  <input
                    type="checkbox"
                    checked={showWatermark}
                    onChange={(e) => {
                      if (!canWhiteLabel) {
                        setUpgradeModalFeatures(['white_label']);
                        return;
                      }
                      setShowWatermark(e.target.checked);
                    }}
                    disabled={layoutMode === 'zero-margin' || layoutMode === 'minimal'}
                    className="w-4 h-4 rounded text-emerald-600 cursor-pointer disabled:opacity-40"
                  />
                </label>

                <label className="flex items-center justify-between text-[12.5px] font-medium text-[#11140F] dark:text-white cursor-pointer">
                  <span>Display Outer Frame / Card Border</span>
                  <input
                    type="checkbox"
                    checked={showBorder}
                    onChange={(e) => setShowBorder(e.target.checked)}
                    disabled={layoutMode === 'zero-margin' || layoutMode === 'minimal'}
                    className="w-4 h-4 rounded text-emerald-600 cursor-pointer disabled:opacity-40"
                  />
                </label>
              </div>
            </div>

            {/* 3. Color & Center Photo/Logo */}
            <div className="p-3.5 rounded-2xl bg-[#11140F]/[0.02] dark:bg-white/[0.03] border border-[#11140F]/10 dark:border-white/10 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[12px] font-bold text-[#11140F] dark:text-white">
                  QR Ink Color
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value.toUpperCase())}
                    className="w-6 h-6 rounded-lg border border-black/15 cursor-pointer bg-transparent p-0"
                    title="Pick custom QR color"
                  />
                  {['#11140F', '#0000FF', '#059669', '#BE123C', '#4338CA'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setFgColor(hex)}
                      className={`w-5 h-5 rounded-full border-2 cursor-pointer transition-transform hover:scale-110 ${
                        fgColor.toUpperCase() === hex ? 'border-emerald-500 scale-110' : 'border-white'
                      }`}
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-2">
                <input
                  ref={centerFileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadCenterImage}
                  className="hidden"
                />
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => centerFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-dashed border-[#0284C7]/50 bg-white dark:bg-white/[0.05] text-[#0284C7] dark:text-[#38BDF8] text-[11.5px] font-semibold hover:bg-[#0284C7]/10 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{centerImage ? 'Change Center Photo' : 'Add Center Photo / Logo'}</span>
                  </button>
                  {centerImage && (
                    <div className="flex items-center gap-1">
                      {(['square', 'rounded', 'circle'] as const).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCenterCrop(c)}
                          className={`px-2 py-0.5 rounded-lg text-[10.5px] font-semibold capitalize cursor-pointer ${
                            centerCrop === c
                              ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F]'
                              : 'bg-white dark:bg-white/10 text-[#11140F]/70 dark:text-white/70 border border-[#11140F]/10'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setCenterImage('')}
                        className="p-1 rounded-lg bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-300 cursor-pointer"
                        title="Remove center photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 flex items-center justify-between">
                <div>
                  <span className="text-[12.5px] font-bold text-[#11140F] dark:text-white block">
                    Transparent Background (PNG)
                  </span>
                  <span className="text-[11px] text-[#11140F]/55 dark:text-white/55">
                    Ideal for Canva, Photoshop, packaging &amp; flyer overlays
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={isTransparent}
                  onChange={(e) => setIsTransparent(e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-600 cursor-pointer"
                />
              </div>
            </div>

            {/* 4. QR Body, Eye Frame & Eye Ball Shape Selector */}
            <div className="p-4 rounded-2xl bg-[#11140F]/[0.02] dark:bg-white/[0.03] border border-[#11140F]/10 dark:border-white/10 space-y-3">
              <button
                type="button"
                onClick={() => setShowShapePanel((prev) => !prev)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <span className="text-[11.5px] uppercase font-bold tracking-wider text-[#11140F]/75 dark:text-white/80 flex items-center gap-1.5">
                  <Shapes className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" />
                  3. QR Shape &amp; Eyes:
                </span>
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  {showShapePanel ? 'Collapse' : 'Select Shapes'}
                </span>
              </button>
              {showShapePanel && (
                <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10">
                  <QrShapeSelector value={qrShape} onChange={setQrShape} compact />
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Live Real-Time Canvas Preview */}
          <div className="md:col-span-6 flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-100 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-white/50 mb-2">
              Live Export Preview ({layoutMode}):
            </span>

            <div
              className={`max-w-full rounded-2xl shadow-lg overflow-hidden border border-slate-300 dark:border-white/15 p-2 ${
                isTransparent ? 'bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:12px_12px] bg-slate-50' : 'bg-white'
              }`}
            >
              <canvas
                ref={previewCanvasRef}
                className="max-h-[380px] max-w-full object-contain mx-auto"
              />
            </div>

            <div className="mt-3 text-center text-[11px] text-slate-500 dark:text-white/50 font-mono">
              300 DPI &middot; Level H (30% error correction active)
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-[#11140F]/10 dark:border-white/10 space-y-2 shrink-0">
          {exportNotice && (
            <div className="rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#11140F]/[0.03] dark:bg-white/[0.04] px-3 py-2 text-[12px] text-[#11140F]/80 dark:text-white/80">
              {exportNotice}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-[12px] text-[#11140F]/60 dark:text-white/55">
            <span>{isDraft ? 'Draft preview protected.' : 'Tight die-cut asset ready for download.'}</span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handlePrintTightPdf}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.05] text-[#11140F] dark:text-white text-[12.5px] font-semibold hover:bg-[#EEF0EA] dark:hover:bg-white/10 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-2xs"
            >
              <Printer className="w-3.5 h-3.5 text-[#34D399]" />
              <span>Save Tight PDF</span>
              {!canPrintPdf && <PremiumTag tier="plus" label="Commercial PDF" />}
            </button>

            <button
              type="button"
              onClick={handleDownloadSvg}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.05] text-[#11140F] dark:text-white text-[12.5px] font-semibold hover:bg-[#EEF0EA] dark:hover:bg-white/10 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-2xs"
            >
              <FileCode className="w-3.5 h-3.5 text-[#34D399]" />
              <span>Vector SVG</span>
              {!canExportSvg && <PremiumTag tier="plus" label="Vector SVG" />}
            </button>

            <button
              type="button"
              onClick={handleDownloadPng}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#34D399] hover:bg-[#34D399]/90 text-[#09110D] text-[12.5px] font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PNG</span>
            </button>
          </div>
          </div>
        </div>
      </div>

      <FeatureUpgradeModal
        open={Boolean(upgradeModalFeatures)}
        onClose={() => setUpgradeModalFeatures(null)}
        evaluation={evaluatePublishRequirements({
          userTier,
          isAdmin,
          features: upgradeModalFeatures || [],
        })}
        returnTo="/#workspace?section=links"
      />
    </div>
  );
}
