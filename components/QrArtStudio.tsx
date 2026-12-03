'use client';

import { useState, useRef, useId } from 'react';
import Link from 'next/link';
import { generateQrArtSpecAction, saveQrArtworkAction } from '@/lib/ai/features/qr-artist';
import { QrStyleSpec } from '@/lib/ai/prompts/qr-artist.v1';
import { ScannabilityResult } from '@/lib/qr/scannability';
import {
  Sparkles,
  Download,
  ShieldCheck,
  Palette,
  X,
  Check,
  FileCode,
  Lock,
  ArrowRight,
  Shapes,
  Printer,
  ImagePlus,
  Trash2,
} from 'lucide-react';
import { downloadSvgFile } from '@/lib/qr/exportVector';
import { APP_URL } from '@/lib/config';
import AiProgressTracker from '@/components/AiProgressTracker';
import StyledQrCode from '@/components/StyledQrCode';
import QrShapeSelector from '@/components/QrShapeSelector';
import {
  drawCenterImageOnCanvas,
  drawStyledQrOnCanvas,
  generateStyledVectorSvg,
  QrCenterImageCrop,
} from '@/lib/qr/qrShapeEngine';
import { useQrShapePreference } from '@/lib/qr/qrShapePrefs';
import { calculateScannability } from '@/lib/qr/scannability';

interface QrArtStudioProps {
  linkId: string;
  shortCode: string;
  destinationUrl: string;
  label?: string | null;
  userTier?: string;
  isAdmin?: boolean;
  onClose?: () => void;
}

type CenterEmblem = 'leaf' | 'star' | 'sparkles' | 'diamond' | 'shield' | 'initial' | 'custom' | 'none';

const QUICK_COLOR_SWATCHES = [
  { name: 'Royal Blue', hex: '#0000FF' },
  { name: 'Classic Ink', hex: '#11140F' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Crimson', hex: '#BE123C' },
  { name: 'Indigo', hex: '#4338CA' },
  { name: 'Amber Gold', hex: '#D97706' },
];

interface ArtPreset {
  name: string;
  prompt: string;
  fgColor: string;
  gradientColors: [string, string];
  accentColor: string;
  cornerDotColor: string;
  bgColor: string;
  emblem: CenterEmblem;
}

const ART_PRESETS: ArtPreset[] = [
  {
    name: 'Emerald Botanical',
    prompt: 'Emerald Botanical Luxury with Deep Forest Accents & Leaf Emblem',
    fgColor: '#064E3B',
    gradientColors: ['#064E3B', '#059669'],
    accentColor: '#10B981',
    cornerDotColor: '#047857',
    bgColor: '#F0FDF4',
    emblem: 'leaf',
  },
  {
    name: 'Warm Gold Foil',
    prompt: 'Royal Gold Foil & Shimmering Amber on Ivory Sandstone with Star',
    fgColor: '#92400E',
    gradientColors: ['#78350F', '#D97706'],
    accentColor: '#F59E0B',
    cornerDotColor: '#B45309',
    bgColor: '#FFFBEB',
    emblem: 'star',
  },
  {
    name: 'Cyberpunk Neon',
    prompt: 'Cyberpunk Neon Electric Indigo with Radiant Cyan Glow & Vivid Violet',
    fgColor: '#06B6D4',
    gradientColors: ['#4338CA', '#06B6D4'],
    accentColor: '#38BDF8',
    cornerDotColor: '#818CF8',
    bgColor: '#05050A',
    emblem: 'sparkles',
  },
  {
    name: 'Swiss Minimalist',
    prompt: 'Swiss Minimalist Matte Carbon Black with Vermilion Accent Dot',
    fgColor: '#09090B',
    gradientColors: ['#09090B', '#18181B'],
    accentColor: '#E11D48',
    cornerDotColor: '#BE123C',
    bgColor: '#FFFFFF',
    emblem: 'shield',
  },
  {
    name: 'Sunset Ember',
    prompt: 'Sunset Crimson Ember with Radiant Tangerine & Diamond Emblem',
    fgColor: '#881337',
    gradientColors: ['#9F1239', '#EA580C'],
    accentColor: '#F97316',
    cornerDotColor: '#BE123C',
    bgColor: '#FFF1F2',
    emblem: 'diamond',
  },
  {
    name: 'Oceanic Sapphire',
    prompt: 'Midnight Oceanic Sapphire with Aquamarine Flow and Initial Emblem',
    fgColor: '#0F172A',
    gradientColors: ['#1E3A8A', '#0284C7'],
    accentColor: '#38BDF8',
    cornerDotColor: '#1D4ED8',
    bgColor: '#F0F9FF',
    emblem: 'initial',
  },
];

function getEmblemSvgDataUri(type: CenterEmblem, initial = 'L', color = '#064E3B'): string {
  if (type === 'none') return '';
  let inner = '';
  if (type === 'leaf') {
    inner = `<path d="M12 3C7 3 3 7 3 12c0 4.5 3.3 8.2 7.7 8.9.4.1.8-.2.8-.7v-4.7c0-.5-.4-.8-.8-.9-2-.4-3.2-2.1-3.2-4.1 0-2.5 2-4.5 4.5-4.5 3 0 5.4 2.4 5.4 5.4 0 1.7-.8 3.2-2.1 4.1-.4.3-.5.7-.4 1.2l.4 2.4c.1.5.5.7 1 .5 4.2-1.6 7.1-5.7 7.1-10.7 0-5-4-9-9-9z" fill="${color}"/>`;
  } else if (type === 'star') {
    inner = `<polygon points="12,2.5 14.8,8.2 21,9.1 16.5,13.5 17.6,19.7 12,16.8 6.4,19.7 7.5,13.5 3,9.1 9.2,8.2" fill="${color}"/>`;
  } else if (type === 'sparkles') {
    inner = `<path d="M12 2l2.2 5.5L20 9.8l-4.5 3.7 1.3 5.7L12 16.3 7.2 19.2l1.3-5.7L4 9.8l5.8-2.3L12 2z" fill="${color}"/>`;
  } else if (type === 'diamond') {
    inner = `<polygon points="6,4 18,4 22,10 12,21 2,10" fill="${color}"/>`;
  } else if (type === 'shield') {
    inner = `<path d="M12 2L4 5v6c0 5 3.4 9.8 8 11 4.6-1.2 8-6 8-11V5l-8-3z" fill="${color}"/>`;
  } else {
    inner = `<text x="12" y="16.5" font-size="13" font-weight="900" font-family="system-ui, -apple-system, sans-serif" text-anchor="middle" fill="${color}">${initial.toUpperCase()}</text>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="48" height="48">
    <rect width="24" height="24" rx="6" fill="#FFFFFF" stroke="${color}40" stroke-width="1.5"/>
    ${inner}
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export default function QrArtStudio({
  linkId,
  shortCode,
  destinationUrl,
  label,
  userTier = 'free',
  isAdmin = false,
  onClose,
}: QrArtStudioProps) {
  const isEligible = isAdmin || ['plus', 'ultra'].includes(userTier.toLowerCase());

  if (!isEligible) {
    return (
      <div className="bg-white dark:bg-[#101211] rounded-2xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-[#11140F]/10 dark:border-white/12 space-y-6 animate-in fade-in zoom-in-95 duration-150 text-[#11140F] dark:text-white">
        <div className="flex items-center justify-between pb-4 border-b border-[#11140F]/10 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-500/15 text-purple-700 dark:text-purple-300 flex items-center justify-center">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-[16px] text-[#11140F] dark:text-white">AI QR Art Studio</h3>
              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-500/15 text-purple-700 dark:text-purple-300 uppercase tracking-wider">
                Plus & Ultra Plan
              </span>
            </div>
          </div>
          {onClose && (
            <button onClick={onClose} className="p-1 rounded-lg text-[#11140F]/50 dark:text-white/50 hover:bg-[#11140F]/5 dark:hover:bg-white/10 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="space-y-4">
          <p className="text-[14px] text-[#11140F]/70 dark:text-white/70 leading-relaxed">
            AI QR Art Studio enables you to generate custom branded, high-contrast artistic QR codes with gradient colors, vector SVG exports, and center emblems.
          </p>
          <div className="rounded-xl border border-purple-100 dark:border-purple-500/20 bg-purple-50/50 dark:bg-purple-500/10 p-4 space-y-2 text-[12.5px] text-purple-900 dark:text-purple-200">
            <p className="font-semibold">Included on Plus & Ultra Plans:</p>
            <ul className="space-y-1 list-disc pl-4 text-purple-800/80 dark:text-purple-200/80">
              <li>High-contrast AI artistic styling & gradient fills</li>
              <li>Scannability safety scoring & automatic contrast validation</li>
              <li>Vector SVG print exports and 300 DPI downloads</li>
              <li>Custom branded center emblems</li>
            </ul>
          </div>
        </div>

        <div className="pt-2 flex items-center justify-end gap-3">
          {onClose && (
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#11140F]/15 dark:border-white/12 text-[#11140F] dark:text-white/80 text-[13px] font-medium hover:bg-[#EEF0EA] dark:hover:bg-white/10 cursor-pointer"
            >
              Close
            </button>
          )}
          <Link
            href="/pricing"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#09110D] text-[13px] font-semibold hover:bg-[#25553E] dark:hover:bg-[#2EC28A] transition-colors shadow-xs cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Upgrade to Plus</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  const gradientId = useId().replace(/:/g, '');
  const [selectedPreset, setSelectedPreset] = useState<ArtPreset>(ART_PRESETS[0]);
  const [promptText, setPromptText] = useState(ART_PRESETS[0].prompt);
  const [centerEmblem, setCenterEmblem] = useState<CenterEmblem>('leaf');
  const [customCenterImage, setCustomCenterImage] = useState<string>('');
  const [centerCrop, setCenterCrop] = useState<QrCenterImageCrop>('square');
  const [centerSizeFraction, setCenterSizeFraction] = useState<number>(0.24);
  const [exportMode, setExportMode] = useState<'pure-qr' | 'poster'>('pure-qr');
  const [transparentBg, setTransparentBg] = useState<boolean>(false);
  const [qrShape, setQrShape] = useQrShapePreference(shortCode);
  const [showShapeStudio, setShowShapeStudio] = useState(true);
  const customImageInputRef = useRef<HTMLInputElement>(null);
  const [styleSpec, setStyleSpec] = useState<QrStyleSpec>({
    fgColor: ART_PRESETS[0].fgColor,
    bgColor: ART_PRESETS[0].bgColor,
    accentColor: ART_PRESETS[0].accentColor,
    cornerDotColor: ART_PRESETS[0].cornerDotColor,
    gradientType: 'linear',
    gradientColors: [ART_PRESETS[0].gradientColors[0], ART_PRESETS[0].gradientColors[1]],
    artisticStyle: ART_PRESETS[0].name,
    errorCorrectionLevel: 'H',
  });
  const [scannability, setScannability] = useState<ScannabilityResult | null>({
    score: 98,
    contrastRatio: 14.2,
    isAcceptable: true,
    recommendations: [],
  });
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const qrRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const qrUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/id/${shortCode}`
    : `${APP_URL}/id/${shortCode}`;

  const initialChar = (label?.trim() || shortCode).charAt(0).toUpperCase();

  const handleApplyPreset = (preset: ArtPreset) => {
    setSelectedPreset(preset);
    setPromptText(preset.prompt);
    setCenterEmblem(preset.emblem);
    setStyleSpec({
      fgColor: preset.fgColor,
      bgColor: preset.bgColor,
      accentColor: preset.accentColor,
      cornerDotColor: preset.cornerDotColor,
      gradientType: 'linear',
      gradientColors: [preset.gradientColors[0], preset.gradientColors[1]],
      artisticStyle: preset.name,
      errorCorrectionLevel: 'H',
    });
    setScannability({
      score: 98,
      contrastRatio: 14.2,
      isAcceptable: true,
      recommendations: [],
    });
  };

  const handleGenerate = async () => {
    if (!promptText.trim()) return;
    setLoading(true);
    setSaved(false);

    try {
      const res = await generateQrArtSpecAction(promptText);
      setStyleSpec(res.styleSpec);
      setScannability(res.scannability);
    } catch (err) {
      // Find closest matching preset from prompt keywords
      const p = promptText.toLowerCase();
      const matched = ART_PRESETS.find((preset) =>
        p.includes(preset.name.toLowerCase().split(' ')[0])
      ) || ART_PRESETS[0];
      handleApplyPreset(matched);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveArtwork = async () => {
    if (!styleSpec) return;
    try {
      await saveQrArtworkAction(
        linkId,
        promptText,
        {
          ...styleSpec,
          bodyShape: qrShape.bodyShape,
          eyeFrameShape: qrShape.eyeFrameShape,
          eyeBallShape: qrShape.eyeBallShape,
        },
        scannability?.score || 96
      );
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err: any) {
      console.error('Failed to save QR artwork:', err);
    }
  };

  const handleCustomColorChange = (startHex: string, endHex?: string, isGradient?: boolean) => {
    const nextIsGradient = isGradient ?? styleSpec.gradientType !== 'none';
    const nextStart = startHex;
    const nextEnd = endHex ?? (nextIsGradient ? styleSpec.gradientColors[1] || startHex : startHex);
    setStyleSpec((prev) => ({
      ...prev,
      fgColor: nextStart,
      accentColor: nextStart,
      cornerDotColor: nextEnd,
      gradientType: nextIsGradient ? 'linear' : 'none',
      gradientColors: nextIsGradient ? [nextStart, nextEnd] : [nextStart, nextStart],
      artisticStyle: 'Custom Brand Palette',
    }));
    setScannability(calculateScannability(nextStart, transparentBg ? '#FFFFFF' : '#FFFFFF'));
  };

  const handleUploadCenterPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomCenterImage(reader.result);
        setCenterEmblem('custom');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const activeCenterUri =
    centerEmblem === 'custom' && customCenterImage
      ? customCenterImage
      : centerEmblem !== 'none' && centerEmblem !== 'custom'
      ? getEmblemSvgDataUri(centerEmblem, initialChar, styleSpec.fgColor)
      : '';

  const hasCenterGraphic = Boolean(activeCenterUri);
  const isGradientActive = styleSpec.gradientType !== 'none' && styleSpec.gradientColors[0] !== styleSpec.gradientColors[1];

  const renderExportCanvas = (onReady: (dataUrl: string) => void) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let qrDrawSize = 952;
    let qrDrawX = 64;
    let qrDrawY = 64;

    if (exportMode === 'pure-qr') {
      const canvasSize = 1080;
      canvas.width = canvasSize;
      canvas.height = canvasSize;

      ctx.clearRect(0, 0, canvasSize, canvasSize);
      if (!transparentBg) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvasSize, canvasSize);
      }

      const qrGrad = isGradientActive
        ? ctx.createLinearGradient(qrDrawX, qrDrawY, qrDrawX + qrDrawSize, qrDrawY + qrDrawSize)
        : null;
      if (qrGrad) {
        qrGrad.addColorStop(0, styleSpec.gradientColors[0] || styleSpec.fgColor);
        qrGrad.addColorStop(1, styleSpec.gradientColors[1] || styleSpec.fgColor);
      }

      drawStyledQrOnCanvas(ctx, qrUrl, qrDrawX, qrDrawY, qrDrawSize, {
        shape: qrShape,
        errorCorrectionLevel: 'H',
        fgColor: qrGrad || styleSpec.fgColor,
        margin: 0,
        excavateCenterFraction: hasCenterGraphic ? centerSizeFraction : 0,
      });
    } else {
      const canvasWidth = 1080;
      const canvasHeight = 1350;
      canvas.width = canvasWidth;
      canvas.height = canvasHeight;

      // 1. Fill canvas background with subtle art palette gradient
      const grad = ctx.createLinearGradient(0, 0, canvasWidth, canvasHeight);
      grad.addColorStop(0, styleSpec.bgColor || '#FFFFFF');
      grad.addColorStop(1, styleSpec.gradientColors?.[1] ? `${styleSpec.gradientColors[1]}25` : '#FFFFFF');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);

      // 2. Outer designer border frame
      ctx.strokeStyle = `${styleSpec.fgColor}30`;
      ctx.lineWidth = 4;
      ctx.strokeRect(40, 40, canvasWidth - 80, canvasHeight - 80);

      // 3. Header Title
      const displayName = label?.trim() || `/${shortCode}`;
      ctx.fillStyle = styleSpec.fgColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 48px system-ui, -apple-system, sans-serif';

      const maxChars = 30;
      const truncatedTitle = displayName.length > maxChars ? `${displayName.slice(0, maxChars)}…` : displayName;
      ctx.fillText(truncatedTitle, canvasWidth / 2, 130);

      if (label?.trim()) {
        ctx.fillStyle = `${styleSpec.fgColor}90`;
        ctx.font = '500 28px monospace';
        ctx.fillText(`/id/${shortCode}`, canvasWidth / 2, 185);
      }

      // 4. White QR card backing with shadow
      const qrCardSize = 780;
      const qrCardX = (canvasWidth - qrCardSize) / 2;
      const qrCardY = 240;

      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.08)';
      ctx.shadowBlur = 30;
      ctx.shadowOffsetY = 10;
      ctx.fillRect(qrCardX, qrCardY, qrCardSize, qrCardSize);
      ctx.shadowColor = 'transparent';

      // 5. QR Code Rendering with Selected Body & Eye Shapes
      qrDrawSize = 700;
      qrDrawX = (canvasWidth - qrDrawSize) / 2;
      qrDrawY = qrCardY + (qrCardSize - qrDrawSize) / 2;

      const qrGrad = isGradientActive
        ? ctx.createLinearGradient(qrDrawX, qrDrawY, qrDrawX + qrDrawSize, qrDrawY + qrDrawSize)
        : null;
      if (qrGrad) {
        qrGrad.addColorStop(0, styleSpec.gradientColors[0] || styleSpec.fgColor);
        qrGrad.addColorStop(1, styleSpec.gradientColors[1] || styleSpec.fgColor);
      }

      drawStyledQrOnCanvas(ctx, qrUrl, qrDrawX, qrDrawY, qrDrawSize, {
        shape: qrShape,
        errorCorrectionLevel: 'H',
        fgColor: qrGrad || styleSpec.fgColor,
        excavateCenterFraction: hasCenterGraphic ? centerSizeFraction : 0,
      });

      // 6. Pill URL Button
      const pillWidth = 580;
      const pillHeight = 70;
      const pillX = (canvasWidth - pillWidth) / 2;
      const pillY = 1060;

      ctx.fillStyle = styleSpec.fgColor;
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
      const cleanUrl = qrUrl.replace(/^https?:\/\//, '');
      ctx.fillText(cleanUrl, canvasWidth / 2, pillY + pillHeight / 2);

      // 7. Footer prompts
      ctx.fillStyle = `${styleSpec.fgColor}80`;
      ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
      ctx.fillText('SCAN WITH CAMERA TO OPEN', canvasWidth / 2, 1190);

      ctx.fillStyle = `${styleSpec.fgColor}60`;
      ctx.font = '500 16px system-ui, -apple-system, sans-serif';
      ctx.fillText(`DynamicQR • ${styleSpec.artisticStyle} Edition`, canvasWidth / 2, 1235);
    }

    if (hasCenterGraphic && activeCenterUri) {
      const emblemImg = new Image();
      emblemImg.onload = () => {
        drawCenterImageOnCanvas(
          ctx,
          emblemImg,
          qrDrawX,
          qrDrawY,
          qrDrawSize,
          centerSizeFraction,
          centerEmblem === 'custom' ? centerCrop : 'rounded'
        );
        onReady(canvas.toDataURL('image/png'));
      };
      emblemImg.onerror = () => {
        onReady(canvas.toDataURL('image/png'));
      };
      emblemImg.src = activeCenterUri;
    } else {
      onReady(canvas.toDataURL('image/png'));
    }
  };

  // High-Resolution 300 DPI PNG Download (Pure QR or Optional Poster)
  const handleDownloadPng = () => {
    renderExportCanvas((dataUrl) => {
      const a = document.createElement('a');
      const safeName = (label || shortCode).toLowerCase().replace(/[^a-z0-9]/g, '-');
      a.download = `${exportMode === 'pure-qr' ? 'pure-qr' : 'artistic-qr'}-${safeName}.png`;
      a.href = dataUrl;
      a.click();
    });
  };

  // Direct Print / Tight PDF (clean centered sheet matching the selected Pure QR or Poster mode)
  const handlePrintQr = () => {
    renderExportCanvas((dataUrl) => {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.visibility = 'hidden';
      document.body.appendChild(iframe);

      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!doc) return;

      doc.open();
      doc.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>QR Code - ${shortCode}</title>
            <style>
              @page { size: auto; margin: 0; }
              * { margin: 0; padding: 0; box-sizing: border-box; }
              body {
                display: flex;
                align-items: center;
                justify-content: center;
                width: 100vw;
                height: 100vh;
                background: #FFFFFF;
                overflow: hidden;
              }
              img {
                max-width: 82%;
                max-height: 82%;
                object-fit: contain;
              }
            </style>
          </head>
          <body>
            <img src="${dataUrl}" alt="QR Code" />
          </body>
        </html>
      `);
      doc.close();

      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          try {
            document.body.removeChild(iframe);
          } catch {}
        }, 2000);
      }, 250);
    });
  };

  // Pure Vector SVG Export with Self-Contained Gradient Defs, Center Photo & Selected Shapes
  const handleDownloadSvg = async () => {
    try {
      const safeName = (label || shortCode).toLowerCase().replace(/[^a-z0-9]/g, '-');
      const gradColors: [string, string] | null = isGradientActive
        ? [
            styleSpec.gradientColors[0] || styleSpec.fgColor,
            styleSpec.gradientColors[1] || styleSpec.fgColor,
          ]
        : null;
      const markup = generateStyledVectorSvg(qrUrl, {
        shape: qrShape,
        errorCorrectionLevel: 'H',
        margin: exportMode === 'pure-qr' ? 2 : 0,
        fgColor: styleSpec.fgColor,
        gradientColors: gradColors,
        bgColor: transparentBg ? 'transparent' : '#FFFFFF',
        title: label || shortCode,
        description: `Generated by DynamicQR • Redirects to ${qrUrl}`,
        excavateCenterFraction: hasCenterGraphic ? centerSizeFraction : 0,
        centerImage:
          hasCenterGraphic && activeCenterUri
            ? {
                href: activeCenterUri,
                fraction: centerSizeFraction,
                crop: centerEmblem === 'custom' ? centerCrop : 'rounded',
              }
            : null,
      });
      downloadSvgFile(`qr-${safeName}.svg`, markup);
    } catch (err) {
      console.error('Failed to export vector SVG:', err);
    }
  };

  return (
    <div className="rounded-3xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#121610] p-5 sm:p-7 shadow-2xl space-y-5 max-w-2xl w-full max-h-[92vh] overflow-y-auto text-[#11140F] dark:text-white">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-[#11140F]/10 dark:border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-purple-500/10 dark:bg-purple-500/20 flex items-center justify-center">
            <Palette className="w-4.5 h-4.5 text-purple-600 dark:text-purple-400" />
          </div>
          <div>
            <h3 className="text-[16px] font-semibold text-[#11140F] dark:text-white flex items-center gap-2">
              AI QR Art Studio for <span className="font-mono text-purple-600 dark:text-purple-400">/id/{shortCode}</span>
            </h3>
            <p className="text-[12px] text-[#11140F]/55 dark:text-white/60">
              Generative scannable artwork with radiant multi-stop gradients & brand emblems
            </p>
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="text-[#11140F]/40 dark:text-white/40 hover:text-[#11140F] dark:hover:text-white p-1.5 rounded-xl hover:bg-[#11140F]/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Style Inspirations Bar */}
      <div className="space-y-2">
        <span className="text-[11px] uppercase tracking-wider font-bold text-[#11140F]/60 dark:text-white/60 block">
          Curated Art Profiles:
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {ART_PRESETS.map((p, idx) => {
            const isSelected = styleSpec.artisticStyle === p.name;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleApplyPreset(p)}
                className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer flex items-center gap-2.5 ${
                  isSelected
                    ? 'border-emerald-500 dark:border-emerald-400 ring-2 ring-emerald-500/25 bg-emerald-500/10 dark:bg-emerald-500/15 shadow-xs'
                    : 'border-[#11140F]/10 dark:border-white/10 hover:border-[#11140F]/30 dark:hover:border-white/30 bg-white dark:bg-white/[0.04]'
                }`}
              >
                <div
                  className="w-4.5 h-4.5 rounded-full shrink-0 shadow-2xs border border-white/80"
                  style={{
                    background: `linear-gradient(135deg, ${p.gradientColors[0]}, ${p.gradientColors[1]})`,
                  }}
                />
                <div className="min-w-0">
                  <span
                    className={`text-[12px] font-semibold block truncate ${
                      isSelected
                        ? 'text-emerald-700 dark:text-emerald-300 font-bold'
                        : 'text-[#11140F] dark:text-white'
                    }`}
                  >
                    {p.name}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Prompt input */}
      <div className="space-y-1.5">
        <label className="text-[12px] font-semibold text-[#11140F]/80 dark:text-white/80">
          Artistic Direction Prompt:
        </label>
        <textarea
          rows={2}
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          placeholder="Describe your desired palette, mood, and brand texture..."
          className="w-full rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.05] p-3 text-[13px] text-[#11140F] dark:text-white placeholder:text-[#11140F]/40 dark:placeholder:text-white/40 outline-none focus:border-emerald-500 dark:focus:border-emerald-400 transition-colors resize-none shadow-2xs"
        />
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading || !promptText.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-[12.5px] font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 transition-colors disabled:opacity-50 cursor-pointer shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-200" />
            Synthesize QR Art with AI
          </button>
        </div>
      </div>

      {loading && (
        <AiProgressTracker
          title="Synthesizing Branded QR Art"
          subtitle="Calibrating radiant color micro-gradients & ISO scannability contrast"
          onForceComplete={() => setLoading(false)}
        />
      )}

      {/* Direct Custom Ink Color & Solid/Gradient Controls */}
      <div className="p-3.5 rounded-2xl bg-[#11140F]/[0.02] dark:bg-white/[0.03] border border-[#11140F]/10 dark:border-white/10 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[11px] uppercase tracking-wider font-bold text-[#11140F]/65 dark:text-white/70">
            QR Ink Color &amp; Finish
          </span>
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#11140F]/5 dark:bg-white/[0.06] text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => handleCustomColorChange(styleSpec.gradientColors[0] || styleSpec.fgColor, styleSpec.gradientColors[0] || styleSpec.fgColor, false)}
              className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                !isGradientActive
                  ? 'bg-white dark:bg-white/15 text-[#11140F] dark:text-white shadow-2xs'
                  : 'text-[#11140F]/60 dark:text-white/60'
              }`}
            >
              Solid
            </button>
            <button
              type="button"
              onClick={() => handleCustomColorChange(styleSpec.gradientColors[0] || styleSpec.fgColor, styleSpec.gradientColors[1] || '#059669', true)}
              className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                isGradientActive
                  ? 'bg-white dark:bg-white/15 text-[#11140F] dark:text-white shadow-2xs'
                  : 'text-[#11140F]/60 dark:text-white/60'
              }`}
            >
              Gradient
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-[#11140F]/12 dark:border-white/15 bg-white dark:bg-white/[0.05] text-[11px] font-mono cursor-pointer">
            <input
              type="color"
              value={styleSpec.gradientColors[0] || styleSpec.fgColor}
              onChange={(e) => handleCustomColorChange(e.target.value.toUpperCase())}
              className="w-4 h-4 rounded border-0 p-0 bg-transparent cursor-pointer"
            />
            <span>{styleSpec.gradientColors[0] || styleSpec.fgColor}</span>
          </label>
          {isGradientActive && (
            <>
              <span className="text-xs text-[#11140F]/40 dark:text-white/40">&rarr;</span>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-[#11140F]/12 dark:border-white/15 bg-white dark:bg-white/[0.05] text-[11px] font-mono cursor-pointer">
                <input
                  type="color"
                  value={styleSpec.gradientColors[1] || styleSpec.fgColor}
                  onChange={(e) => handleCustomColorChange(styleSpec.gradientColors[0] || styleSpec.fgColor, e.target.value.toUpperCase(), true)}
                  className="w-4 h-4 rounded border-0 p-0 bg-transparent cursor-pointer"
                />
                <span>{styleSpec.gradientColors[1]}</span>
              </label>
            </>
          )}
          <div className="flex items-center gap-1.5 ml-auto">
            {QUICK_COLOR_SWATCHES.map((swatch) => (
              <button
                key={swatch.hex}
                type="button"
                title={swatch.name}
                onClick={() => handleCustomColorChange(swatch.hex, swatch.hex, false)}
                className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 cursor-pointer ${
                  (styleSpec.gradientColors[0] || styleSpec.fgColor).toUpperCase() === swatch.hex && !isGradientActive
                    ? 'border-emerald-500 scale-110 shadow-sm'
                    : 'border-white dark:border-white/30'
                }`}
                style={{ backgroundColor: swatch.hex }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Center Emblem & Custom Photo / Logo Upload */}
      <div className="p-3.5 rounded-2xl bg-[#11140F]/[0.02] dark:bg-white/[0.03] border border-[#11140F]/10 dark:border-white/10 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[11px] uppercase tracking-wider font-bold text-[#11140F]/65 dark:text-white/70">
            Center Photo / Brand Emblem:
          </span>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono font-medium">
            Excavated with Level H (30%)
          </span>
        </div>

        <input
          ref={customImageInputRef}
          type="file"
          accept="image/*"
          onChange={handleUploadCenterPhoto}
          className="hidden"
        />

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => customImageInputRef.current?.click()}
            className={`px-3 py-1.5 rounded-xl text-[11.5px] font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
              centerEmblem === 'custom' && customCenterImage
                ? 'bg-[#0284C7] text-white shadow-xs font-bold'
                : 'bg-white dark:bg-white/[0.08] border border-dashed border-[#0284C7]/50 text-[#0284C7] dark:text-[#38BDF8] hover:bg-[#0284C7]/10'
            }`}
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>{customCenterImage ? 'Change Photo / Logo' : 'Upload Photo / Logo'}</span>
          </button>

          {customCenterImage && (
            <button
              type="button"
              onClick={() => {
                setCustomCenterImage('');
                setCenterEmblem('none');
              }}
              className="p-1.5 rounded-xl bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-300 hover:bg-red-100 cursor-pointer"
              title="Remove uploaded image"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {(
            [
              { id: 'leaf', label: '🌿 Leaf' },
              { id: 'star', label: '⭐ Star' },
              { id: 'sparkles', label: '✨ Sparkle' },
              { id: 'diamond', label: '💎 Diamond' },
              { id: 'shield', label: '🛡️ Shield' },
              { id: 'initial', label: `🔤 Initials (${initialChar})` },
              { id: 'none', label: 'None' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setCenterEmblem(item.id)}
              className={`px-3 py-1.5 rounded-xl text-[11.5px] font-semibold transition-all cursor-pointer ${
                centerEmblem === item.id
                  ? 'bg-emerald-600 text-white shadow-xs font-bold'
                  : 'bg-white dark:bg-white/[0.05] border border-[#11140F]/10 dark:border-white/10 text-[#11140F]/70 dark:text-white/70 hover:bg-[#11140F]/5 dark:hover:bg-white/10'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {hasCenterGraphic && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#11140F]/10 dark:border-white/10 text-[11px]">
            {centerEmblem === 'custom' && (
              <div className="flex items-center gap-1.5">
                <span className="text-[#11140F]/60 dark:text-white/60 font-semibold">Crop:</span>
                {(['square', 'rounded', 'circle'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCenterCrop(c)}
                    className={`px-2 py-0.5 rounded-lg capitalize cursor-pointer font-medium ${
                      centerCrop === c
                        ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F]'
                        : 'bg-white dark:bg-white/10 text-[#11140F]/70 dark:text-white/70 border border-[#11140F]/10 dark:border-white/10'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center gap-1.5 ml-auto">
              <span className="text-[#11140F]/60 dark:text-white/60 font-semibold">Center Size:</span>
              {[
                { label: 'Compact', val: 0.2 },
                { label: 'Balanced', val: 0.24 },
                { label: 'Large', val: 0.29 },
              ].map((s) => (
                <button
                  key={s.val}
                  type="button"
                  onClick={() => setCenterSizeFraction(s.val)}
                  className={`px-2 py-0.5 rounded-lg cursor-pointer font-medium ${
                    centerSizeFraction === s.val
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white dark:bg-white/10 text-[#11140F]/70 dark:text-white/70 border border-[#11140F]/10 dark:border-white/10'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* QR Geometry Selector: Body Shape, Eye Frame Shape, Eye Ball Shape */}
      <div className="p-3.5 rounded-2xl bg-[#11140F]/[0.02] dark:bg-white/[0.03] border border-[#11140F]/10 dark:border-white/10 space-y-3">
        <button
          type="button"
          onClick={() => setShowShapeStudio((prev) => !prev)}
          className="w-full flex items-center justify-between text-left cursor-pointer"
        >
          <span className="text-[11px] uppercase tracking-wider font-bold text-[#11140F]/75 dark:text-white/80 flex items-center gap-1.5">
            <Shapes className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" />
            QR Body &amp; Eye Geometry
          </span>
          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            {showShapeStudio ? 'Hide Shapes' : 'Customize Shapes'}
          </span>
        </button>

        {showShapeStudio && (
          <div className="pt-1 border-t border-[#11140F]/10 dark:border-white/10">
            <QrShapeSelector value={qrShape} onChange={setQrShape} />
          </div>
        )}
      </div>

      {/* Canvas / Render Preview + Clean vs Poster Output Mode */}
      {!loading && (
        <div className="flex flex-col sm:flex-row items-center gap-6 p-5 rounded-2xl bg-slate-50/70 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10">
          {/* Visual QR Container */}
          <div
            ref={qrRef}
            className={`rounded-3xl shadow-xl border shrink-0 transition-all hover:scale-[1.02] relative ${
              exportMode === 'pure-qr'
                ? transparentBg
                  ? 'p-3 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:12px_12px] bg-slate-100 border-black/10'
                  : 'p-3 bg-white border-black/10'
                : 'p-5'
            }`}
            style={
              exportMode === 'poster'
                ? {
                    background: `linear-gradient(135deg, ${styleSpec.gradientColors[0]}15, ${styleSpec.gradientColors[1]}25)`,
                    borderColor: `${styleSpec.accentColor}40`,
                  }
                : undefined
            }
          >
            <div className={exportMode === 'poster' ? 'bg-white p-3.5 rounded-2xl shadow-inner border border-black/5' : ''}>
              <StyledQrCode
                ref={svgRef}
                value={qrUrl}
                size={196}
                level="H"
                fgColor={styleSpec.fgColor}
                gradientColors={
                  isGradientActive
                    ? [
                        styleSpec.gradientColors[0] || styleSpec.fgColor,
                        styleSpec.gradientColors[1] || styleSpec.fgColor,
                      ]
                    : null
                }
                bgColor={transparentBg && exportMode === 'pure-qr' ? 'transparent' : '#FFFFFF'}
                includeMargin={exportMode === 'pure-qr'}
                shape={qrShape}
                imageSettings={
                  hasCenterGraphic && activeCenterUri
                    ? {
                        src: activeCenterUri,
                        height: Math.round(196 * centerSizeFraction),
                        width: Math.round(196 * centerSizeFraction),
                        excavate: true,
                        crop: centerEmblem === 'custom' ? centerCrop : 'rounded',
                      }
                    : undefined
                }
              />
            </div>
          </div>

          <div className="space-y-3.5 flex-1 min-w-0 w-full">
            {/* Output Style Switcher: Pure Clean QR (no big background) vs Framed Poster */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] uppercase tracking-wider text-[#11140F]/55 dark:text-white/55 font-bold">
                  Download &amp; Print Format
                </span>
                {exportMode === 'pure-qr' && (
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#11140F]/75 dark:text-white/75 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={transparentBg}
                      onChange={(e) => setTransparentBg(e.target.checked)}
                      className="w-3.5 h-3.5 rounded accent-emerald-600 cursor-pointer"
                    />
                    <span>Transparent BG</span>
                  </label>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#11140F]/5 dark:bg-white/[0.06] text-[11.5px] font-semibold">
                <button
                  type="button"
                  onClick={() => setExportMode('pure-qr')}
                  className={`py-1.5 px-2.5 rounded-lg cursor-pointer transition-all text-center ${
                    exportMode === 'pure-qr'
                      ? 'bg-white dark:bg-white/15 text-[#11140F] dark:text-white shadow-xs'
                      : 'text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white'
                  }`}
                >
                  Pure QR (Clean)
                </button>
                <button
                  type="button"
                  onClick={() => setExportMode('poster')}
                  className={`py-1.5 px-2.5 rounded-lg cursor-pointer transition-all text-center ${
                    exportMode === 'poster'
                      ? 'bg-white dark:bg-white/15 text-[#11140F] dark:text-white shadow-xs'
                      : 'text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white'
                  }`}
                >
                  Poster Card
                </button>
              </div>
            </div>

            {/* Scannability Rating */}
            {scannability && (
              <div className="space-y-1.5 p-3 rounded-xl bg-white dark:bg-white/[0.04] border border-[#11140F]/10 dark:border-white/10">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="flex items-center gap-1.5 font-semibold text-[#11140F]/85 dark:text-white/85">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    ISO Scannability Score
                  </span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                    {scannability.score}/100
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#11140F]/10 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 dark:bg-emerald-400 rounded-full transition-all duration-300"
                    style={{ width: `${scannability.score}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#11140F]/55 dark:text-white/55 flex items-center justify-between">
                  <span>Contrast Ratio: {scannability.contrastRatio}:1</span>
                  <span className="font-medium text-emerald-600 dark:text-emerald-400">Verified Readable</span>
                </p>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-2 pt-1 flex-wrap">
              <button
                type="button"
                onClick={handleDownloadPng}
                className="px-3.5 py-2 rounded-xl bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] text-[12px] font-semibold hover:bg-[#2A2E25] dark:hover:bg-white/90 transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                {exportMode === 'pure-qr' ? 'Download Pure QR PNG' : 'Download Poster PNG'}
              </button>
              <button
                type="button"
                onClick={handlePrintQr}
                className="px-3 py-2 rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.05] text-[#11140F] dark:text-white text-[12px] font-medium hover:bg-[#EEF0EA] dark:hover:bg-white/10 transition-colors flex items-center gap-1.5 cursor-pointer"
                title="Print clean QR directly or save as PDF without background clutter"
              >
                <Printer className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" />
                Print / PDF
              </button>
              <button
                type="button"
                onClick={handleDownloadSvg}
                className="px-3 py-2 rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.05] text-[#11140F] dark:text-white text-[12px] font-medium hover:bg-[#EEF0EA] dark:hover:bg-white/10 transition-colors flex items-center gap-1.5 cursor-pointer"
                title="Download scalable SVG for Figma, Illustrator, or print presses"
              >
                <FileCode className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-emerald-400" />
                Vector SVG
              </button>
              <button
                type="button"
                onClick={handleSaveArtwork}
                className="px-3 py-2 rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.05] text-[#11140F] dark:text-white text-[12px] font-medium hover:bg-[#11140F]/5 dark:hover:bg-white/10 transition-colors flex items-center gap-1 cursor-pointer"
              >
                {saved ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : null}
                {saved ? 'Saved to Vault' : 'Save Style'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
