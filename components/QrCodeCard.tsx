'use client';

import { useRef, useState, useEffect } from 'react';
import { Download, ChevronDown, FileImage, FileCode, Printer, Sliders, Crop, Share2 } from 'lucide-react';
import PrintTemplateModal from '@/components/PrintTemplateModal';
import ExportCustomizerModal from '@/components/ExportCustomizerModal';
import ShareQrModal from '@/components/ShareQrModal';
import StyledQrCode from '@/components/StyledQrCode';
import { FeatureUpgradeModal, PremiumTag } from '@/components/PublishDraftBar';
import { useQrShapePreference } from '@/lib/qr/qrShapePrefs';
import { downloadProtectedQr } from '@/lib/qr/downloadProtectedQr';
import { evaluatePublishRequirements, type GatedFeatureKey } from '@/lib/plans';
import { APP_URL } from '@/lib/config';
import { formatShortUrl } from '@/lib/short-url';
import { getStoredPreferences, playAudioClick } from '@/lib/theme';

interface Props {
  linkId?: string;
  microSaasId?: string;
  shortCode: string;
  label?: string | null;
  customDomain?: string | null;
  userTier?: string;
  isAdmin?: boolean;
  published?: boolean;
}

export default function QrCodeCard({
  linkId,
  microSaasId,
  shortCode,
  label,
  customDomain,
  userTier = 'free',
  isAdmin = false,
  published = true,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [origin, setOrigin] = useState('');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [upgradeModalFeatures, setUpgradeModalFeatures] = useState<GatedFeatureKey[] | null>(null);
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

  const url = formatShortUrl(
    { shortCode, customDomain: customDomain || null },
    { domain: customDomain || origin || APP_URL }
  );
  const safeName = (label || shortCode).toLowerCase().replace(/[^a-z0-9]/g, '-');
  const isDraft = published === false;
  const canExportSvg = isAdmin || ['plus', 'ultra'].includes(userTier.toLowerCase());

  const runServerExport = async (
    format: 'png' | 'svg',
    filename: string,
    opts?: { margin?: number }
  ) => {
    setIsMenuOpen(false);
    playAudioClick();
    setExportNotice(null);

    if (format === 'svg' && !canExportSvg) {
      setUpgradeModalFeatures(['svg_export']);
      return;
    }

    if (isDraft) {
      setExportNotice('Publish this draft to download its live scannable QR code.');
      return;
    }

    const precision = getStoredPreferences().qrPrecision || 'H';
    const result = await downloadProtectedQr({
      linkId,
      microSaasId,
      value: linkId || microSaasId ? undefined : url,
      customDomain,
      format,
      filename,
      shape: qrShape,
      size: 1024,
      margin: opts?.margin ?? 2,
      level: precision,
      fgColor: '#11140F',
      bgColor: '#FFFFFF',
    });

    if (!result.ok) {
      if (result.requiredPlan) {
        setUpgradeModalFeatures(format === 'svg' ? ['svg_export'] : []);
      } else {
        setExportNotice(result.error || 'Publish this QR code before exporting.');
      }
    }
  };

  // 0. Quick Raw Zero-Margin PNG (server-enforced)
  const handleDownloadRawPng = () => {
    void runServerExport('png', `qr-${safeName}-zero-margin.png`, { margin: 0 });
  };

  // 1. High-Resolution PNG Export (server-enforced)
  const handleDownloadPng = () => {
    void runServerExport('png', `qr-${safeName}.png`, { margin: 3 });
  };

  // 2. Pure Vector SVG Export (server-enforced + plan-checked)
  const handleDownloadSvg = () => {
    void runServerExport('svg', `qr-${safeName}.svg`, { margin: 2 });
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
          title={`Scan for ${formatShortUrl({ shortCode, customDomain: customDomain || null }, { withProtocol: false, domain: customDomain || origin || APP_URL })}`}
        >
          <StyledQrCode value={url} size={68} level="H" shape={qrShape} isPreviewProtected={isDraft} />
        </div>

        <span
          className="text-[9px] text-[#11140F]/50 dark:text-white/50 font-mono tracking-tight text-center truncate max-w-[80px]"
          title={formatShortUrl({ shortCode, customDomain: customDomain || null }, { withProtocol: false, domain: customDomain || origin || APP_URL })}
        >
          /{shortCode}
        </span>

        <span
          className="text-[8.5px] font-mono text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/50 dark:border-emerald-700/50 px-1 py-0.5 rounded font-semibold tracking-tight"
          title="Level H Error Correction: 30% damage tolerance for physical print reliability"
        >
          300 DPI &middot; H
        </span>

        {/* Export Dropdown Trigger */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            aria-expanded={isMenuOpen}
            aria-haspopup="menu"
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
                {!canExportSvg && <PremiumTag tier="plus" label="Vector SVG" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen(false);
                  setIsShareModalOpen(true);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 text-[11px] font-medium text-[#11140F] dark:text-white rounded-xl hover:bg-[#EEF0EA] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-[#2F6B4F] shrink-0" />
                <div className="leading-tight text-left">
                  <div>Share Link &amp; QR</div>
                  <div className="text-[9px] text-[#11140F]/50 dark:text-white/50">Social channels &amp; QR image</div>
                </div>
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
        {exportNotice && (
          <p className="text-[10px] text-center text-[#11140F]/70 dark:text-white/70 max-w-[110px] leading-tight">
            {exportNotice}
          </p>
        )}
      </div>

      <ShareQrModal
        open={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        url={url}
        title={label || `/${shortCode}`}
        subtitle={`Scan or share /${shortCode}`}
        kindLabel="QR Code"
        shortCode={shortCode}
        isDraft={isDraft}
      />

      {/* Export & Print Customizer Modal */}
      <ExportCustomizerModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        linkId={linkId}
        microSaasId={microSaasId}
        published={!isDraft}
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
        linkId={linkId}
        microSaasId={microSaasId}
        published={!isDraft}
        shortCode={shortCode}
        label={label}
        url={url}
        userTier={userTier}
        isAdmin={isAdmin}
      />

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
    </>
  );
}
