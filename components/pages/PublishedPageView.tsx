'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  Share2,
  Check,
  ExternalLink,
  Phone,
  Mail,
  MapPin,
  Globe,
  Clock,
  ChevronRight,
  QrCode,
  ArrowLeft,
  Pencil,
  Copy,
  Sparkles,
} from 'lucide-react';
import type { PageTemplateOutline } from '@/lib/pages/templates';
import {
  applyLookToPreviewSpec,
  getTemplatePreview,
} from '@/lib/pages/templatePreviews';
import { LOOKS_CATALOG } from '@/lib/looks/catalog';

export interface PublishedPageViewProps {
  pageId: string;
  slug: string;
  title: string;
  subtitle?: string;
  kind: string;
  lookId: string;
  template?: PageTemplateOutline;
  ctaLabel?: string;
  ctaUrl?: string;
  blocks?: Array<{ id: string; type: string; props?: Record<string, unknown> }>;
  isOwner?: boolean;
}

function isDarkHex(hex: string): boolean {
  const m = hex.match(/#([0-9a-f]{6})/i);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.55;
}

function isSurfaceDark(cssBg: string): boolean {
  if (cssBg.includes('rgba(')) return true;
  const hexes = cssBg.match(/#[0-9a-f]{6}/gi);
  if (!hexes || hexes.length === 0) return false;
  return isDarkHex(hexes[0]);
}

function ContactIcon({ icon }: { icon: 'phone' | 'mail' | 'pin' | 'globe' | 'clock' }) {
  switch (icon) {
    case 'phone': return <Phone className="w-4 h-4 shrink-0" />;
    case 'mail': return <Mail className="w-4 h-4 shrink-0" />;
    case 'pin': return <MapPin className="w-4 h-4 shrink-0" />;
    case 'clock': return <Clock className="w-4 h-4 shrink-0" />;
    default: return <Globe className="w-4 h-4 shrink-0" />;
  }
}

export function PublishedPageView({
  slug,
  title,
  subtitle,
  kind,
  lookId,
  template,
  ctaLabel,
  ctaUrl,
  blocks = [],
  isOwner = false,
}: PublishedPageViewProps) {
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const baseSpec = getTemplatePreview(template?.id || 'tpl_clean_links');
  const spec = applyLookToPreviewSpec(baseSpec, lookId, template?.defaultLookId);
  const look = LOOKS_CATALOG.find((l) => l.id === lookId) || LOOKS_CATALOG[0];

  const headerIsDark = isSurfaceDark(spec.headerBg);
  const headerInk = headerIsDark ? '#FFFFFF' : '#141714';
  const headerMuted = headerIsDark ? 'rgba(255,255,255,0.78)' : 'rgba(20,23,20,0.68)';
  const cardIsDark = isSurfaceDark(spec.surface);
  const cardInk = cardIsDark ? '#F8FAFC' : '#141714';
  const cardMuted = cardIsDark ? 'rgba(248,250,252,0.68)' : 'rgba(20,23,20,0.62)';

  const fontCls =
    spec.font === 'serif'
      ? 'font-serif'
      : spec.font === 'mono'
        ? 'font-mono'
        : spec.font === 'display'
          ? 'font-sans tracking-tight font-black'
          : 'font-sans';

  const radiusCls =
    spec.radius === 'full'
      ? 'rounded-full'
      : spec.radius === 'xl'
        ? 'rounded-xl'
        : spec.radius === 'md'
          ? 'rounded-lg'
          : 'rounded-none';

  const primaryCtaText = ctaLabel?.trim() || spec.cta;
  const safeHref = ctaUrl?.trim() && /^https?:\/\//i.test(ctaUrl.trim()) ? ctaUrl.trim() : null;
  const isGlassLook = look.id === 'look_glass' || look.id === 'look_glass_lux';

  useEffect(() => {
    if (!showQr || qrDataUrl) return;
    const shareUrl = typeof window !== 'undefined' ? window.location.href : `https://my-qr-sandy.vercel.app/p/${slug}`;
    QRCode.toDataURL(shareUrl, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#11140F', light: '#FFFFFF' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => {});
  }, [showQr, qrDataUrl, slug]);

  const handleShare = async () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.href : `/p/${slug}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, text: subtitle || spec.tagline, url: shareUrl });
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {}
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center px-3 py-5 sm:py-8"
      style={{ background: spec.bg, color: spec.ink }}
      data-look-id={look.id}
    >
      {/* Owner quick bar */}
      {isOwner && (
        <div className="w-full max-w-[460px] mb-3 px-3 py-2 rounded-xl bg-black/80 text-white backdrop-blur-md border border-white/15 flex items-center justify-between gap-2 text-xs">
          <Link href="/pages" className="inline-flex items-center gap-1.5 hover:opacity-80">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Pages</span>
          </Link>
          <span className="font-mono text-[10.5px] opacity-75 truncate">
            {look.name} &middot; /p/{slug}
          </span>
          <Link
            href={`/pages?edit=${encodeURIComponent(slug)}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-black font-semibold text-[11px] hover:opacity-90"
          >
            <Pencil className="w-3 h-3" />
            <span>Edit</span>
          </Link>
        </div>
      )}

      {/* Main Mobile-First Page Card */}
      <article
        className={`w-full max-w-[460px] rounded-2xl overflow-hidden shadow-2xl border ${isGlassLook ? 'backdrop-blur-xl' : ''}`}
        style={{
          background: spec.bg,
          borderColor: `${spec.ink}18`,
        }}
      >
        {/* Hero Band */}
        <header
          className="relative px-6 pt-8 pb-7 text-center"
          style={{ background: spec.headerBg, color: headerInk }}
        >
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowQr((v) => !v)}
              aria-label="Show page QR code"
              className={`w-8 h-8 rounded-full backdrop-blur-sm inline-flex items-center justify-center cursor-pointer border ${
                headerIsDark
                  ? 'bg-black/35 hover:bg-black/50 text-white border-white/20'
                  : 'bg-white/80 hover:bg-white text-[#141714] border-black/15'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleShare}
              aria-label="Share page link"
              className={`w-8 h-8 rounded-full backdrop-blur-sm inline-flex items-center justify-center cursor-pointer border ${
                headerIsDark
                  ? 'bg-black/35 hover:bg-black/50 text-white border-white/20'
                  : 'bg-white/80 hover:bg-white text-[#141714] border-black/15'
              }`}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div
            className="w-16 h-16 mx-auto rounded-full flex items-center justify-center text-lg font-black shadow-lg border-2 mb-3"
            style={{
              background: spec.avatarTone || spec.accent,
              color: spec.accentInk,
              borderColor: headerIsDark ? 'rgba(255,255,255,0.35)' : spec.bg,
            }}
          >
            {(title.trim().slice(0, 2) || spec.monogram).toUpperCase()}
          </div>

          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider mb-2"
            style={{
              background: headerIsDark ? 'rgba(255,255,255,0.16)' : 'rgba(20,23,20,0.08)',
              color: headerInk,
            }}
          >
            {spec.badgeText || kind.replace(/_/g, ' ')}
          </span>

          <h1 className={`text-2xl sm:text-3xl font-extrabold leading-tight ${fontCls}`}>
            {title}
          </h1>
          <p className="text-sm mt-1.5 leading-relaxed" style={{ color: headerMuted }}>
            {subtitle?.trim() || spec.tagline}
          </p>
        </header>

        {/* Scannable QR Code Drawer */}
        {showQr && (
          <div
            className="px-6 py-4 border-y flex flex-col sm:flex-row items-center justify-between gap-3 text-xs"
            style={{ background: spec.surface, color: cardInk, borderColor: `${spec.ink}15` }}
          >
            <div className="flex items-center gap-3 min-w-0">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR code for ${title}`}
                  className="w-20 h-20 rounded-lg border border-black/10 bg-white p-1 shrink-0"
                />
              ) : (
                <div className="w-20 h-20 rounded-lg bg-white/10 animate-pulse shrink-0" />
              )}
              <div className="min-w-0">
                <p className="font-semibold">Scan to open page</p>
                <p className="font-mono text-[11px] truncate" style={{ color: cardMuted }}>
                  /p/{slug}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleShare}
              className="h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              style={{ background: spec.accent, color: spec.accentInk }}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied!' : 'Copy link'}</span>
            </button>
          </div>
        )}

        {/* Body Content */}
        <div className="p-5 sm:p-6 space-y-5">
          {/* Primary CTA */}
          {safeHref ? (
            <a
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              className={`w-full py-3 px-4 text-sm font-bold text-center flex items-center justify-center gap-2 shadow-sm hover:opacity-90 transition-opacity ${radiusCls}`}
              style={{ background: spec.accent, color: spec.accentInk }}
            >
              <span>{primaryCtaText}</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          ) : (
            <button
              type="button"
              onClick={handleShare}
              className={`w-full py-3 px-4 text-sm font-bold text-center flex items-center justify-center gap-2 shadow-sm hover:opacity-90 transition-opacity cursor-pointer ${radiusCls}`}
              style={{ background: spec.accent, color: spec.accentInk }}
            >
              <span>{copied ? 'Link copied to clipboard!' : primaryCtaText}</span>
              <Sparkles className="w-4 h-4" />
            </button>
          )}

          {/* Stats row if template has stats */}
          {spec.stats && spec.stats.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {spec.stats.map((st, idx) => (
                <div
                  key={idx}
                  className="rounded-xl p-3 text-center border"
                  style={{ background: spec.surface, color: cardInk, borderColor: `${spec.ink}15` }}
                >
                  <p className="text-lg font-extrabold leading-none" style={{ color: spec.accent }}>
                    {st.value}
                  </p>
                  <p className="text-[11px] mt-1" style={{ color: cardMuted }}>
                    {st.label}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Contact rows if template has contact info */}
          {spec.contactRows && spec.contactRows.length > 0 && (
            <div className="space-y-2">
              {spec.contactRows.map((row, idx) => {
                const href =
                  row.icon === 'mail'
                    ? `mailto:${row.value}`
                    : row.icon === 'phone'
                      ? `tel:${row.value.replace(/[^+\d]/g, '')}`
                      : row.icon === 'globe'
                        ? `https://${row.value.replace(/^https?:\/\//i, '')}`
                        : undefined;
                const inner = (
                  <div
                    className="rounded-xl px-3.5 py-2.5 border flex items-center gap-3 text-xs font-medium"
                    style={{ background: spec.surface, color: cardInk, borderColor: `${spec.ink}14` }}
                  >
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{ background: spec.secondary, color: spec.accent }}
                    >
                      <ContactIcon icon={row.icon} />
                    </span>
                    <span className="truncate flex-1">{row.value}</span>
                    {href && <ChevronRight className="w-4 h-4 opacity-50 shrink-0" />}
                  </div>
                );
                return href ? (
                  <a key={idx} href={href} target={row.icon === 'globe' ? '_blank' : undefined} rel="noopener noreferrer" className="block hover:opacity-90">
                    {inner}
                  </a>
                ) : (
                  <div key={idx}>{inner}</div>
                );
              })}
            </div>
          )}

          {/* Featured Items / Menu / Catalog */}
          {spec.items.length > 0 && (
            <div
              className={
                spec.layout === 'catalog_shelves' || spec.layout === 'gallery_masonry'
                  ? 'grid grid-cols-2 gap-2.5'
                  : 'space-y-2'
              }
            >
              {spec.items.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-xl px-3.5 py-3 border flex items-center justify-between gap-2"
                  style={{ background: spec.surface, color: cardInk, borderColor: `${spec.ink}14` }}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{item.label}</p>
                    {item.meta && !item.meta.startsWith('#') && (
                      <p className="text-[11px] truncate mt-0.5" style={{ color: cardMuted }}>
                        {item.meta}
                      </p>
                    )}
                  </div>
                  {item.price && (
                    <span className="text-xs font-mono font-bold shrink-0" style={{ color: spec.accent }}>
                      {item.price}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Custom page sections fallback */}
          {blocks.length > 0 && spec.items.length === 0 && (!spec.contactRows || spec.contactRows.length === 0) && (
            <div className="space-y-2">
              {blocks.map((block) => (
                <div
                  key={block.id}
                  className="rounded-xl px-3.5 py-3 border flex items-center justify-between gap-2"
                  style={{ background: spec.surface, color: cardInk, borderColor: `${spec.ink}14` }}
                >
                  <span className="text-xs font-semibold capitalize">
                    {String(block.props?.heading || block.type.replace(/_/g, ' '))}
                  </span>
                  <ChevronRight className="w-4 h-4 opacity-50 shrink-0" />
                </div>
              ))}
            </div>
          )}
        </div>
      </article>

      <footer className="mt-5 text-[11px] font-mono opacity-65 text-center">
        Powered by DynamicQR &middot; {look.name} Look
      </footer>
    </div>
  );
}
