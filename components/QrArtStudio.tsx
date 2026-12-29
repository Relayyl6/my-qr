'use client';

import { useState, useRef, useId, useEffect } from 'react';
import Link from 'next/link';
import { generateQrArtSpecAction } from '@/lib/ai/features/qr-artist';
import { QrStyleSpec } from '@/lib/ai/prompts/qr-artist.v1';
import { ScannabilityResult } from '@/lib/qr/scannability';
import { MODAL_SIZES } from '@/lib/modalSizes';
import {
  Sparkles,
  Download,
  ShieldCheck,
  Palette,
  X,
  Check,
  FileCode,
  Shapes,
  Printer,
  ImagePlus,
  Trash2,
} from 'lucide-react';
import { APP_URL } from '@/lib/config';
import { formatShortUrl } from '@/lib/short-url';
import { evaluateQrScannability } from '@/lib/qr/scannability';
import AiProgressTracker from '@/components/AiProgressTracker';
import StyledQrCode from '@/components/StyledQrCode';
import QrShapeSelector from '@/components/QrShapeSelector';
import QrCanvasArtPanel, { type QrBackdropArtConfig } from '@/components/QrCanvasArtPanel';
import { QrCenterImageCrop } from '@/lib/qr/qrShapeEngine';
import { useQrShapePreference } from '@/lib/qr/qrShapePrefs';
import { calculateScannability } from '@/lib/qr/scannability';
import { compressImageDataUrl } from '@/lib/qr/compressImage';
import { downloadProtectedQr } from '@/lib/qr/downloadProtectedQr';
import { evaluatePublishRequirements, type GatedFeatureKey } from '@/lib/plans';
import { FeatureUpgradeModal, PremiumTag, PublishDraftBar } from '@/components/PublishDraftBar';
import { QrArtCanvasSkeleton } from '@/components/WorkspaceSkeletons';
import { publishQrLink } from '@/app/actions';

interface QrArtStudioProps {
  linkId: string;
  published?: boolean;
  shortCode: string;
  destinationUrl: string;
  label?: string | null;
  userTier?: string;
  isAdmin?: boolean;
  initialStyle?: Record<string, any> | null;
  onSaved?: (savedStyle?: Record<string, any>) => void;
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
    inner = `<path d="M18.6 4.8C12.1 4.8 6.4 8.2 5.4 14.8c-.2 1.3 0 2.5.4 3.6l1.7-1.7c2.8-2.8 5.6-4.7 8.4-6-2.3 2.1-4.8 4.4-7.1 7.2l-.7.8c1.1.4 2.4.6 3.7.4 6.5-.9 8.7-6.7 8.5-13.2 0-.6-.5-1.1-1.7-1.1z" fill="${color}"/><path d="M4.6 19.6c1.5-1.9 3.6-4 6.4-6" stroke="#FFFFFF" stroke-width="1.35" stroke-linecap="round"/>`;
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
  published = true,
  shortCode,
  destinationUrl,
  label,
  userTier = 'free',
  isAdmin = false,
  initialStyle = null,
  onSaved,
  onClose,
}: QrArtStudioProps) {
  const canPublishArt = isAdmin || ['plus', 'ultra'].includes(userTier.toLowerCase());
  const [localPublished, setLocalPublished] = useState(published);
  const isDraft = localPublished === false;

  const [upgradeModalFeatures, setUpgradeModalFeatures] = useState<GatedFeatureKey[] | null>(null);
  const [studioNotice, setStudioNotice] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const gradientId = useId().replace(/:/g, '');
  const [selectedPreset, setSelectedPreset] = useState<ArtPreset>(ART_PRESETS[0]);
  const [promptText, setPromptText] = useState(() =>
    typeof initialStyle?.promptText === 'string' && initialStyle.promptText.trim()
      ? initialStyle.promptText
      : ART_PRESETS[0].prompt
  );
  const [centerEmblem, setCenterEmblem] = useState<CenterEmblem>(() => {
    const validEmblems: CenterEmblem[] = ['leaf', 'star', 'sparkles', 'diamond', 'shield', 'initial', 'custom', 'none'];
    if (typeof initialStyle?.centerEmblem === 'string' && validEmblems.includes(initialStyle.centerEmblem as CenterEmblem)) {
      if (initialStyle.centerEmblem === 'custom' && !(typeof initialStyle?.centerLogoSrc === 'string' && initialStyle.centerLogoSrc.startsWith('data:'))) {
        return 'none';
      }
      return initialStyle.centerEmblem as CenterEmblem;
    }
    if (typeof initialStyle?.centerLogoSrc === 'string' && initialStyle.centerLogoSrc.startsWith('data:')) {
      return 'custom';
    }
    return 'leaf';
  });
  const [customCenterImage, setCustomCenterImage] = useState<string>(() =>
    typeof initialStyle?.centerLogoSrc === 'string' && initialStyle.centerLogoSrc.startsWith('data:')
      ? initialStyle.centerLogoSrc
      : ''
  );
  const [centerCrop, setCenterCrop] = useState<QrCenterImageCrop>(() =>
    initialStyle?.centerCrop === 'circle' || initialStyle?.centerCrop === 'rounded' ? initialStyle.centerCrop : 'square'
  );
  const [centerSizeFraction, setCenterSizeFraction] = useState<number>(() =>
    typeof initialStyle?.centerSizeFraction === 'number'
      ? Math.min(0.28, Math.max(0.16, initialStyle.centerSizeFraction))
      : 0.24
  );
  const [exportMode, setExportMode] = useState<'pure-qr' | 'poster'>(() =>
    initialStyle?.exportMode === 'poster' ? 'poster' : 'pure-qr'
  );
  const [transparentBg, setTransparentBg] = useState<boolean>(() => Boolean(initialStyle?.transparentBg));
  const [qrShape, setQrShape] = useQrShapePreference(shortCode);
  useEffect(() => {
    const s = initialStyle as Record<string, unknown> | null | undefined;
    if (!s) return;
    if (s.bodyShape || s.eyeFrameShape || s.eyeBallShape) {
      setQrShape({
        bodyShape: (typeof s.bodyShape === 'string' ? s.bodyShape : qrShape.bodyShape) as typeof qrShape.bodyShape,
        eyeFrameShape: (typeof s.eyeFrameShape === 'string' ? s.eyeFrameShape : qrShape.eyeFrameShape) as typeof qrShape.eyeFrameShape,
        eyeBallShape: (typeof s.eyeBallShape === 'string' ? s.eyeBallShape : qrShape.eyeBallShape) as typeof qrShape.eyeBallShape,
      });
    }
    // Hydrate once on mount from server-saved artwork
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [showShapeStudio, setShowShapeStudio] = useState(true);
  const [backdropArt, setBackdropArt] = useState<QrBackdropArtConfig | null>(() =>
    initialStyle?.backdropArt && typeof initialStyle.backdropArt === 'object'
      ? (initialStyle.backdropArt as QrBackdropArtConfig)
      : null
  );
  const [showCanvasStudio, setShowCanvasStudio] = useState(true);
  const customImageInputRef = useRef<HTMLInputElement>(null);
  const [styleSpec, setStyleSpec] = useState<QrStyleSpec>(() => {
    const base: QrStyleSpec = {
      fgColor: ART_PRESETS[0].fgColor,
      bgColor: ART_PRESETS[0].bgColor,
      accentColor: ART_PRESETS[0].accentColor,
      cornerDotColor: ART_PRESETS[0].cornerDotColor,
      gradientType: 'linear',
      gradientColors: [ART_PRESETS[0].gradientColors[0], ART_PRESETS[0].gradientColors[1]],
      artisticStyle: ART_PRESETS[0].name,
      errorCorrectionLevel: 'H',
    };
    if (!initialStyle) return base;
    return {
      fgColor: typeof initialStyle.fgColor === 'string' ? initialStyle.fgColor : base.fgColor,
      bgColor: typeof initialStyle.bgColor === 'string' ? initialStyle.bgColor : base.bgColor,
      accentColor: typeof initialStyle.accentColor === 'string' ? initialStyle.accentColor : base.accentColor,
      cornerDotColor:
        typeof initialStyle.cornerDotColor === 'string' ? initialStyle.cornerDotColor : base.cornerDotColor,
      gradientType:
        initialStyle.gradientType === 'none' || initialStyle.gradientType === 'radial' || initialStyle.gradientType === 'linear'
          ? initialStyle.gradientType
          : base.gradientType,
      gradientColors:
        Array.isArray(initialStyle.gradientColors) && initialStyle.gradientColors.length >= 2
          ? [String(initialStyle.gradientColors[0]), String(initialStyle.gradientColors[1])]
          : base.gradientColors,
      artisticStyle:
        typeof initialStyle.artisticStyle === 'string' ? initialStyle.artisticStyle : base.artisticStyle,
      errorCorrectionLevel:
        initialStyle.errorCorrectionLevel === 'L' ||
        initialStyle.errorCorrectionLevel === 'M' ||
        initialStyle.errorCorrectionLevel === 'Q' ||
        initialStyle.errorCorrectionLevel === 'H'
          ? initialStyle.errorCorrectionLevel
          : 'H',
    };
  });
  const computeScannability = (fgHex: string, bgHex: string, ecc: 'L' | 'M' | 'Q' | 'H' = 'H'): ScannabilityResult => {
    const ev = evaluateQrScannability({
      fgHex,
      bgHex,
      quietZoneModules: 4,
      logoCoveragePct: centerEmblem !== 'none' ? 14 : 0,
      errorCorrection: ecc,
    });
    return {
      score: ev.score,
      contrastRatio: ev.contrastRatio,
      isAcceptable: ev.grade !== 'risky',
      recommendations: ev.issues,
    };
  };

  const [scannability, setScannability] = useState<ScannabilityResult | null>(() =>
    computeScannability(
      typeof initialStyle?.fgColor === 'string' ? initialStyle.fgColor : ART_PRESETS[0].fgColor,
      typeof initialStyle?.bgColor === 'string' ? initialStyle.bgColor : ART_PRESETS[0].bgColor,
      'H'
    )
  );
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const lastGradientEndRef = useRef<string>(
    Array.isArray(initialStyle?.gradientColors) &&
      initialStyle.gradientColors[1] &&
      initialStyle.gradientColors[1] !== initialStyle.gradientColors[0]
      ? String(initialStyle.gradientColors[1])
      : ART_PRESETS[0].gradientColors[1] || '#00E9A3'
  );
  const qrRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const qrUrl = formatShortUrl(
    { code: shortCode },
    { domain: typeof window !== 'undefined' ? window.location.origin : APP_URL }
  );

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
    setScannability(computeScannability(preset.fgColor, preset.bgColor, 'H'));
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

  const handleSaveArtwork = async (opts?: { isPublished?: boolean; silentNotice?: boolean }): Promise<boolean> => {
    if (!styleSpec) return false;
    const isPublishingNow = Boolean(opts?.isPublished);
    if (!isPublishingNow) setSavingDraft(true);
    setStudioNotice(null);
    try {
      const compactCenterLogo =
        activeCenterUri && activeCenterUri.startsWith('data:image/') && !activeCenterUri.startsWith('data:image/svg+xml')
          ? await compressImageDataUrl(activeCenterUri, 256, 0.85)
          : activeCenterUri || null;

      const compactBackdrop =
        backdropArt?.src
          ? {
              ...backdropArt,
              src: await compressImageDataUrl(backdropArt.src, 480, 0.8),
            }
          : null;

      const payloadStyle: Record<string, any> = {
        ...styleSpec,
        promptText,
        centerEmblem,
        exportMode,
        bodyShape: qrShape.bodyShape,
        eyeFrameShape: qrShape.eyeFrameShape,
        eyeBallShape: qrShape.eyeBallShape,
        centerLogoSrc: compactCenterLogo,
        centerCrop,
        centerSizeFraction,
        transparentBg,
        backdropArt: compactBackdrop,
        isDraft: !isPublishingNow,
      };

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 15000);
      let res: Response;
      try {
        res = await fetch(`/api/links/${encodeURIComponent(linkId)}/artwork`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            promptText,
            styleSpec: payloadStyle,
            scannabilityScore: scannability?.score || 96,
            isPublished: isPublishingNow,
          }),
          signal: controller.signal,
        });
      } finally {
        window.clearTimeout(timeoutId);
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStudioNotice(data.detail || data.error || 'Could not save artwork right now.');
        return false;
      }

      if (compactBackdrop && compactBackdrop.src !== backdropArt?.src) {
        setBackdropArt(compactBackdrop);
      }
      if (compactCenterLogo && centerEmblem === 'custom' && compactCenterLogo !== customCenterImage) {
        setCustomCenterImage(compactCenterLogo);
      }
      if (isPublishingNow) {
        setSaved(false);
        setLocalPublished(true);
      } else {
        setSaved(true);
        setTimeout(() => setSaved(false), 2800);
      }
      if (!opts?.silentNotice) {
        setStudioNotice(
          isPublishingNow
            ? 'Artwork published live! Downloads are now unlocked.'
            : 'Artwork draft saved — preview updated.'
        );
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('dqr-qr-style-updated', {
            detail: {
              linkId,
              style: payloadStyle,
              isDraft: !isPublishingNow,
              published: isPublishingNow ? true : undefined,
            },
          })
        );
      }
      onSaved?.(payloadStyle);
      return true;
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setStudioNotice('Save timed out. Try a smaller image or retry.');
      } else {
        setStudioNotice(err?.message || 'Could not save artwork right now.');
      }
      return false;
    } finally {
      if (!isPublishingNow) setSavingDraft(false);
    }
  };

  const handleCustomColorChange = (startHex: string, endHex?: string, isGradient?: boolean) => {
    const currentlyGradient = styleSpec.gradientType !== 'none' && styleSpec.gradientColors[0] !== styleSpec.gradientColors[1];
    const nextIsGradient = isGradient ?? currentlyGradient;
    const nextStart = startHex;

    let nextEnd = nextStart;
    if (nextIsGradient) {
      const candidate = endHex ?? styleSpec.gradientColors[1] ?? lastGradientEndRef.current;
      if (candidate && candidate.toUpperCase() !== nextStart.toUpperCase()) {
        nextEnd = candidate;
      } else if (lastGradientEndRef.current && lastGradientEndRef.current.toUpperCase() !== nextStart.toUpperCase()) {
        nextEnd = lastGradientEndRef.current;
      } else {
        nextEnd = nextStart.toUpperCase() === '#007A52' ? '#0F172A' : '#00A876';
      }
      lastGradientEndRef.current = nextEnd;
    } else if (styleSpec.gradientColors[1] && styleSpec.gradientColors[1].toUpperCase() !== styleSpec.gradientColors[0]?.toUpperCase()) {
      lastGradientEndRef.current = styleSpec.gradientColors[1];
    }

    setStyleSpec((prev) => ({
      ...prev,
      fgColor: nextStart,
      accentColor: nextStart,
      cornerDotColor: nextEnd,
      gradientType: nextIsGradient ? 'linear' : 'none',
      gradientColors: nextIsGradient ? [nextStart, nextEnd] : [nextStart, nextStart],
      artisticStyle: 'Custom Brand Palette',
    }));
    setScannability(calculateScannability(nextStart, transparentBg ? '#FFFFFF' : styleSpec.bgColor));
  };

  const handleUploadCenterPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void compressImageDataUrl(reader.result, 256, 0.85).then((compact) => {
          setCustomCenterImage(compact);
          setCenterEmblem('custom');
        });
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

  const buildJpegPdfBlob = (jpegBytes: Uint8Array, w: number, h: number): Blob => {
    const encoder = new TextEncoder();
    const parts: BlobPart[] = [];
    const offsets: number[] = [0];
    let bytePos = 0;

    const pushBytes = (bytes: Uint8Array) => {
      parts.push(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
      bytePos += bytes.byteLength;
    };
    const pushStr = (s: string) => pushBytes(encoder.encode(s));

    // 8.5in x 8.5in print sheet with balanced quiet margin
    const pagePts = 612;
    const drawPts = 468;
    const offsetPts = (pagePts - drawPts) / 2;
    const contentStream = `q\n${drawPts} 0 0 ${drawPts} ${offsetPts} ${offsetPts} cm\n/Im1 Do\nQ\n`;

    pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

    offsets.push(bytePos);
    pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    offsets.push(bytePos);
    pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

    offsets.push(bytePos);
    pushStr(
      `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pagePts} ${pagePts}] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
    );

    offsets.push(bytePos);
    pushStr(
      `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
    );
    pushBytes(jpegBytes);
    pushStr('\nendstream\nendobj\n');

    offsets.push(bytePos);
    pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

    const xrefPos = bytePos;
    let xref = `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
    for (let i = 1; i < offsets.length; i++) {
      xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    pushStr(`${xref}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

    return new Blob(parts, { type: 'application/pdf' });
  };

  const exportLiveSvgWithBackdrop = async (format: 'png' | 'svg' | 'pdf', filename: string) => {
    const svgEl = svgRef.current;
    if (!svgEl) {
      setStudioNotice('QR preview not ready yet. Please try again.');
      return;
    }
    const serializer = new XMLSerializer();
    let svgString = serializer.serializeToString(svgEl);
    if (!svgString.includes('xmlns="http://www.w3.org/2000/svg"')) {
      svgString = svgString.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }

    if (format === 'svg') {
      const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }

    const outSize = 1080;
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Failed to render custom QR canvas'));
        el.src = svgUrl;
      });
      const canvas = document.createElement('canvas');
      canvas.width = outSize;
      canvas.height = outSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable');
      if (format === 'pdf' || !(transparentBg && exportMode === 'pure-qr')) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, outSize, outSize);
      }
      ctx.drawImage(img, 0, 0, outSize, outSize);

      if (format === 'pdf') {
        const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.96);
        const b64 = jpegDataUrl.split(',')[1] || '';
        const bin = atob(b64);
        const jpegBytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) {
          jpegBytes[i] = bin.charCodeAt(i);
        }
        const pdfBlob = buildJpegPdfBlob(jpegBytes, outSize, outSize);
        const pdfUrl = URL.createObjectURL(pdfBlob);
        const a = document.createElement('a');
        a.href = pdfUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(pdfUrl), 1500);
        return;
      }

      const pngUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      setStudioNotice(`Could not export custom artwork ${format.toUpperCase()}. Please try again.`);
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  };

  const isFreeBasicPng = exportMode === 'pure-qr' && !backdropArt?.src;
  const isPngGated = !canPublishArt && !isFreeBasicPng;
  const isPreviewProtected = isDraft || isPngGated;

  const runProtectedArtExport = async (format: 'png' | 'svg' | 'pdf', filename: string) => {
    setStudioNotice(null);
    const allowFreePurePng = format === 'png' && isFreeBasicPng;
    if (!canPublishArt && !allowFreePurePng) {
      const extra: GatedFeatureKey[] = ['ai_qr_art'];
      if (format === 'svg') extra.push('svg_export');
      if (format === 'pdf') extra.push('pdf_print_export');
      setUpgradeModalFeatures(extra);
      return;
    }
    if (isDraft) {
      setStudioNotice('Publish this draft first to export the live QR code.');
      return;
    }

    if (backdropArt?.src) {
      await exportLiveSvgWithBackdrop(format, filename);
      return;
    }

    if (allowFreePurePng) {
      await exportLiveSvgWithBackdrop('png', filename);
      return;
    }

    const res = await downloadProtectedQr({
      linkId,
      format,
      filename,
      shape: qrShape,
      size: 1080,
      margin: exportMode === 'pure-qr' ? 2 : 0,
      level: 'H',
      fgColor: styleSpec.fgColor,
      bgColor: transparentBg && format !== 'pdf' ? 'transparent' : '#FFFFFF',
      gradientColors: isGradientActive
        ? [styleSpec.gradientColors[0] || styleSpec.fgColor, styleSpec.gradientColors[1] || styleSpec.fgColor]
        : null,
      isQrArt: true,
    });
    if (!res.ok) {
      if (res.requiredPlan) {
        setUpgradeModalFeatures(['ai_qr_art']);
      } else {
        setStudioNotice(res.error || 'Publish required before exporting.');
      }
    }
  };

  // Protected Server PNG Download
  const handleDownloadPng = () => {
    const safeName = (label || shortCode).toLowerCase().replace(/[^a-z0-9]/g, '-');
    void runProtectedArtExport(
      'png',
      `${exportMode === 'pure-qr' ? 'pure-qr' : 'artistic-qr'}-${safeName}.png`
    );
  };

  // Protected Server Tight PDF Download
  const handlePrintQr = () => {
    const safeName = (label || shortCode).toLowerCase().replace(/[^a-z0-9]/g, '-');
    void runProtectedArtExport('pdf', `artistic-qr-${safeName}.pdf`);
  };

  // Protected Server Vector SVG Download
  const handleDownloadSvg = () => {
    const safeName = (label || shortCode).toLowerCase().replace(/[^a-z0-9]/g, '-');
    void runProtectedArtExport('svg', `artistic-qr-${safeName}.svg`);
  };

  return (
    <div className={`rounded-3xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#121610] p-3.5 sm:p-7 shadow-2xl space-y-4 sm:space-y-5 ${MODAL_SIZES.wide} max-h-[92vh] overflow-y-auto text-[#11140F] dark:text-white`}>
      {/* Header */}
      <div className="flex items-start sm:items-center justify-between gap-2 pb-3 border-b border-[#11140F]/10 dark:border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-purple-500/10 dark:bg-purple-500/20 flex items-center justify-center shrink-0">
            <Palette className="w-4.5 h-4.5 text-purple-600 dark:text-purple-400" />
          </div>
          <div className="min-w-0">
            <h3 className="text-[14.5px] sm:text-[16px] font-semibold text-[#11140F] dark:text-white flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug">
              <span>AI QR Art Studio</span>
              <span className="font-mono text-xs sm:text-sm text-purple-600 dark:text-purple-400">/id/{shortCode}</span>
            </h3>
            <p className="text-[12px] text-[#11140F]/55 dark:text-white/60">
              Generative scannable artwork with radiant multi-stop gradients & brand emblems
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR Art Studio"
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
              onClick={() => handleCustomColorChange(styleSpec.gradientColors[0] || styleSpec.fgColor, undefined, true)}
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

      {/* Draw Background & Full-Array Club Logo Painter */}
      <div className="p-3.5 rounded-2xl bg-[#11140F]/[0.02] dark:bg-white/[0.03] border border-[#11140F]/10 dark:border-white/10 space-y-3">
        <button
          type="button"
          onClick={() => setShowCanvasStudio((prev) => !prev)}
          className="w-full flex items-center justify-between text-left cursor-pointer"
        >
          <span className="text-[11px] uppercase tracking-wider font-bold text-[#11140F]/75 dark:text-white/80 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3]" />
            Draw Background &amp; Full-Array Club Logo
          </span>
          <span className="text-[11px] font-semibold text-[#007A52] dark:text-[#00E9A3]">
            {showCanvasStudio ? 'Hide Canvas' : 'Open Canvas'}
          </span>
        </button>

        {showCanvasStudio && (
          <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10">
            <QrCanvasArtPanel value={backdropArt} onChange={setBackdropArt} />
          </div>
        )}
      </div>

      {/* Canvas / Render Preview + Clean vs Poster Output Mode */}
      {loading && <QrArtCanvasSkeleton />}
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
                isPreviewProtected={isPreviewProtected}
                size={196}
                level="H"
                fgColor={styleSpec.fgColor}
                eyeFrameColor={styleSpec.accentColor || styleSpec.fgColor}
                eyeBallColor={styleSpec.cornerDotColor || styleSpec.fgColor}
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
                backdropArt={backdropArt}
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

          <div className="space-y-2.5 flex-1 min-w-0 w-full">
            {/* Compact Output Switcher + Transparent BG */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#11140F]/5 dark:bg-white/[0.06] text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setExportMode('pure-qr')}
                  className={`py-1 px-2.5 rounded-lg cursor-pointer transition-all whitespace-nowrap ${
                    exportMode === 'pure-qr'
                      ? 'bg-white dark:bg-white/15 text-[#11140F] dark:text-white shadow-xs'
                      : 'text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white'
                  }`}
                >
                  Pure QR
                </button>
                <button
                  type="button"
                  onClick={() => setExportMode('poster')}
                  className={`py-1 px-2.5 rounded-lg cursor-pointer transition-all whitespace-nowrap ${
                    exportMode === 'poster'
                      ? 'bg-white dark:bg-white/15 text-[#11140F] dark:text-white shadow-xs'
                      : 'text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white'
                  }`}
                >
                  Poster Card
                </button>
              </div>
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

            {/* Slim Scannability Bar */}
            {scannability && (
              <div className="px-3 py-2 rounded-xl bg-white dark:bg-white/[0.04] border border-[#11140F]/10 dark:border-white/10 space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11.5px]">
                  <span className="flex items-center gap-1.5 font-semibold text-[#11140F]/85 dark:text-white/85">
                    <ShieldCheck className={`w-3.5 h-3.5 ${scannability.isAcceptable ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`} />
                    <span>ISO Scannability</span>
                    <span className="font-mono font-normal text-[10.5px] text-[#11140F]/55 dark:text-white/55">
                      {scannability.contrastRatio}:1
                    </span>
                  </span>
                  <span className={`font-bold font-mono ${scannability.isAcceptable ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                    {scannability.score}/100
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#11140F]/10 dark:bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${scannability.isAcceptable ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-amber-500 dark:bg-amber-400'}`}
                    style={{ width: `${scannability.score}%` }}
                  />
                </div>
              </div>
            )}

            {/* Status Notice */}
            {studioNotice && (
              <div className="rounded-lg border border-[#007A52]/25 dark:border-[#00E9A3]/30 bg-[#007A52]/8 dark:bg-[#00E9A3]/10 px-2.5 py-1.5 text-[11.5px] text-[#007A52] dark:text-[#00E9A3] font-medium">
                {studioNotice}
              </div>
            )}

            {/* Primary Save / Publish Bar */}
            <PublishDraftBar
              evaluation={evaluatePublishRequirements({
                userTier,
                isAdmin,
                features: isFreeBasicPng ? [] : ['ai_qr_art'],
              })}
              onSaveDraft={() => {
                void handleSaveArtwork({ isPublished: false });
              }}
              onPublish={async () => {
                setPublishing(true);
                setStudioNotice(null);
                try {
                  const res = await publishQrLink(linkId);
                  if (!res.success) {
                    setStudioNotice(res.message || 'Could not publish QR link.');
                    return;
                  }
                  setLocalPublished(true);
                  const ok = await handleSaveArtwork({ isPublished: true });
                  if (!ok) {
                    setStudioNotice('Link is live, but saving artwork failed. Click Publish Artwork to retry saving your design.');
                  }
                } finally {
                  setPublishing(false);
                }
              }}
              isSavingDraft={savingDraft}
              isPublishing={publishing}
              draftLabel={saved ? 'Draft Saved' : 'Save to Draft'}
              publishLabel="Publish Artwork"
              returnTo="/#workspace?section=links"
            />

            {/* Single Clean Export Row — drafts can never be downloaded */}
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <button
                type="button"
                disabled={isDraft}
                onClick={handleDownloadPng}
                title={isDraft ? 'Publish this QR link first to download' : 'Download PNG'}
                className="h-9 px-3 rounded-xl bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] text-[11.5px] font-semibold hover:bg-[#2A2E25] dark:hover:bg-white/90 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{exportMode === 'pure-qr' ? (isFreeBasicPng && !isDraft ? 'PNG (Free)' : 'PNG') : 'Poster PNG'}</span>
                {!isDraft && isPngGated && <PremiumTag tier="plus" inverted />}
              </button>
              <button
                type="button"
                disabled={isDraft}
                onClick={handlePrintQr}
                title={isDraft ? 'Publish this QR link first to download PDF' : 'Download PDF'}
                className="h-9 px-2.5 rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.05] text-[#11140F] dark:text-white text-[11.5px] font-medium hover:bg-[#EEF0EA] dark:hover:bg-white/10 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Printer className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" />
                <span>PDF</span>
                {!isDraft && !canPublishArt && <PremiumTag tier="plus" />}
              </button>
              <button
                type="button"
                disabled={isDraft}
                onClick={handleDownloadSvg}
                title={isDraft ? 'Publish this QR link first to download SVG' : 'Download scalable SVG'}
                className="h-9 px-2.5 rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-white/[0.05] text-[#11140F] dark:text-white text-[11.5px] font-medium hover:bg-[#EEF0EA] dark:hover:bg-white/10 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <FileCode className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3]" />
                <span>SVG</span>
                {!isDraft && !canPublishArt && <PremiumTag tier="plus" />}
              </button>
            </div>
            <p className="text-[10.5px] text-[#11140F]/55 dark:text-white/50">
              {isDraft
                ? 'Draft preview only — publish this link to unlock downloads.'
                : 'Colors, shapes, gradients & Pure QR PNG are free. Poster PDF, SVG & full-array art unlock on Plus.'}
            </p>
          </div>
        </div>
      )}

      <FeatureUpgradeModal
        open={Boolean(upgradeModalFeatures)}
        onClose={() => setUpgradeModalFeatures(null)}
        evaluation={evaluatePublishRequirements({
          userTier,
          isAdmin,
          features: upgradeModalFeatures || [],
        })}
        onSaveDraft={() => {
          void handleSaveArtwork({ isPublished: false });
        }}
        returnTo="/#workspace?section=links"
      />
    </div>
  );
}
