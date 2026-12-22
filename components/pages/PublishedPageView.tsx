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
  ArrowRight,
  QrCode,
  ArrowLeft,
  Pencil,
  Copy,
  Sparkles,
  Play,
  Star,
  Instagram,
  MessageCircle,
} from 'lucide-react';
import type { PageTemplateOutline } from '@/lib/pages/templates';
import {
  applyLookToPreviewSpec,
  getTemplatePreview,
  type TemplatePreviewItem,
} from '@/lib/pages/templatePreviews';
import {
  contrastTextFor,
  isSurfaceDark,
  mergePageContentIntoSpec,
  normalizePageUrl,
  type PageContactRow,
  type PageCustomContent,
  type PageSocialLinks,
} from '@/lib/pages/templateContent';
import { TemplateMotifIcon } from '@/components/pages/TemplateThumbnail';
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
  customContent?: PageCustomContent;
  blocks?: Array<{ id: string; type: string; props?: Record<string, unknown> }>;
  isOwner?: boolean;
}

function ContactIcon({ icon }: { icon: PageContactRow['icon'] }) {
  switch (icon) {
    case 'phone': return <Phone className="w-4 h-4 shrink-0" />;
    case 'mail': return <Mail className="w-4 h-4 shrink-0" />;
    case 'pin': return <MapPin className="w-4 h-4 shrink-0" />;
    case 'clock': return <Clock className="w-4 h-4 shrink-0" />;
    default: return <Globe className="w-4 h-4 shrink-0" />;
  }
}

function contactRowHref(row: PageContactRow): string | undefined {
  if (row.icon === 'mail') return `mailto:${row.value}`;
  if (row.icon === 'phone') return `tel:${row.value.replace(/[^+\d]/g, '')}`;
  if (row.icon === 'globe') return normalizePageUrl(row.value) || undefined;
  if (row.icon === 'pin') return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(row.value)}`;
  return undefined;
}

function buildSocialLinks(socials?: PageSocialLinks) {
  const list: Array<{ label: string; href: string; icon: 'instagram' | 'whatsapp' | 'email' | 'website' }> = [];
  if (socials?.instagram) {
    const clean = socials.instagram.replace(/^@/, '').trim();
    const href = /^https?:\/\//i.test(clean) ? clean : `https://instagram.com/${encodeURIComponent(clean)}`;
    list.push({ label: 'Instagram', href, icon: 'instagram' });
  }
  if (socials?.whatsapp) {
    const digits = socials.whatsapp.replace(/[^\d]/g, '');
    if (digits) list.push({ label: 'WhatsApp', href: `https://wa.me/${digits}`, icon: 'whatsapp' });
  }
  if (socials?.email) {
    list.push({ label: 'Email', href: `mailto:${socials.email}`, icon: 'email' });
  }
  if (socials?.website) {
    const url = normalizePageUrl(socials.website);
    if (url) list.push({ label: 'Website', href: url, icon: 'website' });
  }
  return list;
}

export function PublishedPageView({
  slug,
  title,
  subtitle,
  lookId,
  template,
  ctaLabel,
  ctaUrl,
  customContent,
  isOwner = false,
}: PublishedPageViewProps) {
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [activeMenuTab, setActiveMenuTab] = useState<'All' | 'Popular' | 'Specials'>('All');
  const [waitlistEmail, setWaitlistEmail] = useState('');
  const [waitlistJoined, setWaitlistJoined] = useState(false);

  const baseSpec = getTemplatePreview(template?.id || 'tpl_clean_links');
  const themedSpec = applyLookToPreviewSpec(baseSpec, lookId, template?.defaultLookId);
  const spec = mergePageContentIntoSpec(themedSpec, {
    ...customContent,
    title,
    subtitle,
    ctaLabel,
  });
  const look = LOOKS_CATALOG.find((l) => l.id === lookId) || LOOKS_CATALOG[0];

  const headerIsDark = isSurfaceDark(spec.headerBg);
  const headerTone = contrastTextFor(spec.headerBg);
  const surfaceTone = contrastTextFor(spec.surface);
  const secondaryTone = contrastTextFor(spec.secondary);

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

  const safePrimaryHref = normalizePageUrl(ctaUrl) || null;
  const safeSecondaryHref = normalizePageUrl(customContent?.secondaryCtaUrl) || null;
  const isGlassLook = look.id === 'look_glass' || look.id === 'look_glass_lux';
  const socialLinks = buildSocialLinks(customContent?.socials);
  const needsQrCode = showQr || spec.layout === 'event_badge';

  useEffect(() => {
    if (!needsQrCode || qrDataUrl) return;
    const shareUrl =
      typeof window !== 'undefined' ? window.location.href : `https://my-qr-sandy.vercel.app/p/${slug}`;
    QRCode.toDataURL(shareUrl, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#11140F', light: '#FFFFFF' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => {});
  }, [needsQrCode, qrDataUrl, slug]);

  const handleShare = async () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.href : `/p/${slug}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: spec.brand, text: spec.tagline, url: shareUrl });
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

  const renderFloatingActions = (darkBackdrop: boolean) => (
    <div className="absolute top-3.5 right-3.5 z-20 flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => setShowQr((v) => !v)}
        aria-label="Show page QR code"
        className={`w-8 h-8 rounded-full backdrop-blur-sm inline-flex items-center justify-center cursor-pointer border ${
          darkBackdrop
            ? 'bg-black/35 hover:bg-black/55 text-white border-white/25'
            : 'bg-white/85 hover:bg-white text-[#141714] border-black/15'
        }`}
      >
        <QrCode className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={handleShare}
        aria-label="Share page link"
        className={`w-8 h-8 rounded-full backdrop-blur-sm inline-flex items-center justify-center cursor-pointer border ${
          darkBackdrop
            ? 'bg-black/35 hover:bg-black/55 text-white border-white/25'
            : 'bg-white/85 hover:bg-white text-[#141714] border-black/15'
        }`}
      >
        {copied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
      </button>
    </div>
  );

  const renderSocialBar = (inkColor: string) => {
    if (socialLinks.length === 0) {
      return (
        <div className="flex items-center justify-center gap-3 opacity-75" style={{ color: inkColor }}>
          <button type="button" onClick={handleShare} aria-label="Share page" className="hover:opacity-100 cursor-pointer">
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      );
    }
    return (
      <div className="flex items-center justify-center gap-2.5" style={{ color: inkColor }}>
        {socialLinks.map((s) => (
          <a
            key={s.label}
            href={s.href}
            target={s.icon === 'email' ? undefined : '_blank'}
            rel="noopener noreferrer"
            aria-label={s.label}
            className="w-8 h-8 rounded-full flex items-center justify-center border transition-opacity hover:opacity-80"
            style={{ borderColor: `${inkColor}25`, color: inkColor }}
          >
            {s.icon === 'instagram' && <Instagram className="w-3.5 h-3.5" />}
            {s.icon === 'whatsapp' && <MessageCircle className="w-3.5 h-3.5" />}
            {s.icon === 'email' && <Mail className="w-3.5 h-3.5" />}
            {s.icon === 'website' && <Globe className="w-3.5 h-3.5" />}
          </a>
        ))}
        <button
          type="button"
          onClick={handleShare}
          aria-label="Share page"
          className="w-8 h-8 rounded-full flex items-center justify-center border transition-opacity hover:opacity-80 cursor-pointer"
          style={{ borderColor: `${inkColor}25`, color: inkColor }}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
        </button>
      </div>
    );
  };

  const renderPrimaryCta = () =>
    safePrimaryHref ? (
      <a
        href={safePrimaryHref}
        target="_blank"
        rel="noopener noreferrer"
        className={`w-full py-3 px-4 text-sm font-bold text-center flex items-center justify-center gap-2 shadow-sm hover:opacity-90 transition-opacity ${radiusCls}`}
        style={{ background: spec.accent, color: spec.accentInk }}
      >
        <span>{spec.cta}</span>
        <ExternalLink className="w-4 h-4" />
      </a>
    ) : (
      <button
        type="button"
        onClick={handleShare}
        className={`w-full py-3 px-4 text-sm font-bold text-center flex items-center justify-center gap-2 shadow-sm hover:opacity-90 transition-opacity cursor-pointer ${radiusCls}`}
        style={{ background: spec.accent, color: spec.accentInk }}
      >
        <span>{copied ? 'Link copied!' : spec.cta}</span>
        <Sparkles className="w-4 h-4" />
      </button>
    );

  const renderSecondaryCta = (variant: 'filled' | 'outline' = 'filled') => {
    if (!spec.secondaryCta) return null;
    const style =
      variant === 'filled'
        ? { background: spec.secondary, color: secondaryTone.ink }
        : { borderColor: `${spec.ink}28`, color: spec.ink };
    const cls = `w-full py-2.5 px-4 text-xs font-semibold text-center flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity ${
      variant === 'outline' ? 'border' : ''
    } ${radiusCls}`;

    return safeSecondaryHref ? (
      <a href={safeSecondaryHref} target="_blank" rel="noopener noreferrer" className={cls} style={style}>
        <span>{spec.secondaryCta}</span>
        <ExternalLink className="w-3.5 h-3.5" />
      </a>
    ) : (
      <button type="button" onClick={handleShare} className={`${cls} cursor-pointer`} style={style}>
        <span>{spec.secondaryCta}</span>
      </button>
    );
  };

  const wrapItem = (item: TemplatePreviewItem, idx: number, children: React.ReactNode) => {
    const href = normalizePageUrl(item.url);
    if (href) {
      return (
        <a key={idx} href={href} target="_blank" rel="noopener noreferrer" className="block hover:opacity-90 transition-opacity">
          {children}
        </a>
      );
    }
    return <div key={idx}>{children}</div>;
  };

  const renderContactList = () =>
    spec.contactRows && spec.contactRows.length > 0 ? (
      <div className="space-y-2.5">
        {spec.contactRows.map((row, idx) => {
          const href = contactRowHref(row);
          const inner = (
            <div
              className="rounded-xl px-3.5 py-2.5 border flex items-center gap-3 text-xs font-medium"
              style={{ background: spec.surface, color: surfaceTone.ink, borderColor: `${spec.ink}14` }}
            >
              <span
                className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                style={{ background: spec.secondary, color: spec.accent }}
              >
                <ContactIcon icon={row.icon} />
              </span>
              <span className="truncate flex-1">{row.value}</span>
              {href && <ChevronRight className="w-4 h-4 opacity-50 shrink-0" />}
            </div>
          );
          return href ? (
            <a
              key={idx}
              href={href}
              target={row.icon === 'globe' || row.icon === 'pin' ? '_blank' : undefined}
              rel="noopener noreferrer"
              className="block hover:opacity-90 transition-opacity"
            >
              {inner}
            </a>
          ) : (
            <div key={idx}>{inner}</div>
          );
        })}
      </div>
    ) : null;

  const renderQrDrawer = () =>
    showQr ? (
      <div
        className="px-5 py-4 border-y flex flex-col sm:flex-row items-center justify-between gap-3 text-xs"
        style={{ background: spec.surface, color: surfaceTone.ink, borderColor: `${spec.ink}15` }}
      >
        <div className="flex items-center gap-3 min-w-0">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR code for ${spec.brand}`}
              className="w-20 h-20 rounded-lg border border-black/10 bg-white p-1 shrink-0"
            />
          ) : (
            <div className="w-20 h-20 rounded-lg bg-white/10 animate-pulse shrink-0" />
          )}
          <div className="min-w-0">
            <p className="font-semibold">Scan to open page</p>
            <p className="font-mono text-[11px] truncate" style={{ color: surfaceTone.muted }}>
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
    ) : null;

  const renderArchetypeCard = () => {
    switch (spec.layout) {
      /* ─── 1. Arched Digital Card ─── */
      case 'arch_card':
        return (
          <div style={{ background: spec.bg, color: spec.ink }}>
            <div className="relative h-36 w-full" style={{ background: spec.headerBg }}>
              {renderFloatingActions(headerIsDark)}
              <div
                className="absolute -bottom-px inset-x-0 h-12"
                style={{
                  background: spec.bg,
                  borderTopLeftRadius: '100% 100%',
                  borderTopRightRadius: '100% 100%',
                }}
              />
              <div
                className="absolute left-1/2 -translate-x-1/2 bottom-0 w-20 h-20 rounded-full border-4 flex items-center justify-center shadow-lg font-black text-lg"
                style={{ borderColor: spec.bg, background: spec.avatarTone || spec.accent, color: '#FFFFFF' }}
              >
                {customContent?.monogram?.trim() ? (
                  spec.monogram
                ) : (
                  <TemplateMotifIcon motif={spec.motif} className="w-8 h-8" />
                )}
              </div>
            </div>
            {renderQrDrawer()}
            <div className="px-6 pt-3 pb-7 space-y-5">
              <div className="text-center space-y-2">
                {renderSocialBar(spec.ink)}
                <h1 className={`text-2xl font-extrabold leading-tight pt-1 ${fontCls}`}>{spec.brand}</h1>
                <p className="text-xs leading-relaxed" style={{ color: spec.muted }}>{spec.tagline}</p>
              </div>
              {renderContactList()}
              <div className="space-y-2">
                {renderPrimaryCta()}
                {renderSecondaryCta('outline')}
              </div>
            </div>
          </div>
        );

      /* ─── 2. Banner + Overlapping Bold Circle Emblem ─── */
      case 'banner_logo':
        return (
          <div style={{ background: spec.bg, color: spec.ink }}>
            <div className="relative h-32 w-full" style={{ background: spec.headerBg }}>
              {renderFloatingActions(headerIsDark)}
              <div
                className="absolute left-1/2 -translate-x-1/2 -bottom-9 w-20 h-20 rounded-full border-4 flex items-center justify-center shadow-lg font-black text-base"
                style={{ background: spec.accent, borderColor: spec.bg, color: spec.accentInk }}
              >
                {spec.monogram}
              </div>
            </div>
            {renderQrDrawer()}
            <div className="px-6 pt-12 pb-7 space-y-5">
              <div className="text-center space-y-1">
                <h1 className={`text-2xl font-extrabold leading-tight ${fontCls}`}>{spec.brand}</h1>
                <p className="text-xs leading-relaxed" style={{ color: spec.muted }}>{spec.tagline}</p>
              </div>
              <div className="space-y-2">
                {renderPrimaryCta()}
                {renderSecondaryCta('outline')}
              </div>
              {spec.items.length > 0 && (
                <div className="space-y-2.5">
                  {spec.items.map((it, idx) =>
                    wrapItem(
                      it,
                      idx,
                      <div
                        className="rounded-xl p-3 flex items-center gap-3 border"
                        style={{ background: spec.surface, color: surfaceTone.ink, borderColor: `${spec.ink}12` }}
                      >
                        <div
                          className="w-11 h-11 rounded-lg flex items-center justify-center shrink-0"
                          style={{ background: spec.secondary, color: spec.accent }}
                        >
                          <TemplateMotifIcon motif={spec.motif} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold truncate">{it.label}</p>
                          {it.meta && (
                            <p className="text-[11px] truncate mt-0.5" style={{ color: surfaceTone.muted }}>
                              {it.meta}
                            </p>
                          )}
                        </div>
                        {it.price && (
                          <span className="text-xs font-mono font-bold shrink-0" style={{ color: spec.accent }}>
                            {it.price}
                          </span>
                        )}
                      </div>
                    )
                  )}
                </div>
              )}
              {socialLinks.length > 0 && <div className="pt-1">{renderSocialBar(spec.ink)}</div>}
            </div>
          </div>
        );

      /* ─── 3. Editorial Grid (Hearth & Home / Adorned / Oakridge) ─── */
      case 'editorial_grid': {
        const leftPanelDark = isSurfaceDark(spec.headerBg);
        return (
          <div className="relative" style={{ background: spec.bg, color: spec.ink }}>
            {renderFloatingActions(isSurfaceDark(spec.bg))}
            {renderQrDrawer()}
            <div className="px-6 pt-10 pb-7 space-y-5">
              <div className="flex flex-col items-center text-center gap-2">
                <div
                  className="w-14 h-14 rounded-full border-2 flex items-center justify-center text-sm font-black tracking-tight"
                  style={{ borderColor: spec.ink, color: spec.ink }}
                >
                  {spec.monogram}
                </div>
                <h1 className={`text-2xl font-extrabold leading-tight pt-1 ${fontCls}`}>{spec.brand}</h1>
                <p className="text-xs leading-relaxed" style={{ color: spec.muted }}>{spec.tagline}</p>
                <div className="pt-1">{renderSocialBar(spec.ink)}</div>
              </div>

              <div className="space-y-2">
                {renderPrimaryCta()}
                {renderSecondaryCta('filled')}
              </div>

              <div
                className="rounded-xl overflow-hidden border grid grid-cols-12"
                style={{ background: spec.surface, color: surfaceTone.ink, borderColor: `${spec.ink}14` }}
              >
                <div
                  className="col-span-4 flex flex-col items-center justify-center p-4"
                  style={{ background: spec.headerBg, color: leftPanelDark ? '#FFFFFF' : spec.accent }}
                >
                  <TemplateMotifIcon motif={spec.motif} className="w-9 h-9 opacity-90" />
                </div>
                <div className="col-span-8 p-4 space-y-3">
                  <p className={`text-base font-bold leading-tight ${fClsOrDefault(fontCls)}`}>
                    {spec.badgeText || 'Featured'}
                  </p>
                  <div className="space-y-2">
                    {spec.items.map((it, idx) =>
                      wrapItem(
                        it,
                        idx,
                        <div className="flex items-center justify-between gap-2 text-xs pb-1.5 border-b last:border-0 last:pb-0" style={{ borderColor: `${surfaceTone.ink}12` }}>
                          <span className="font-semibold truncate">{it.label}</span>
                          <span className="font-mono text-[11px] shrink-0" style={{ color: spec.accent }}>
                            {it.price || it.meta || '→'}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      }

      /* ─── 4. Split Dark Card ─── */
      case 'split_dark_card':
        return (
          <div style={{ background: spec.bg, color: spec.ink }}>
            <div className="relative h-40 w-full overflow-hidden" style={{ background: spec.headerBg }}>
              {renderFloatingActions(true)}
              <div className="absolute right-5 top-6 opacity-25 text-white">
                <TemplateMotifIcon motif={spec.motif} className="w-20 h-20" />
              </div>
              <div
                className="absolute left-6 bottom-4 w-16 h-16 rounded-full flex items-center justify-center text-sm font-black shadow-lg border-2"
                style={{ background: spec.accent, color: spec.accentInk, borderColor: spec.bg }}
              >
                {spec.monogram}
              </div>
            </div>
            {renderQrDrawer()}
            <div className="px-6 py-6 space-y-5">
              <div className="space-y-1">
                <h1 className={`text-2xl font-extrabold leading-tight ${fontCls}`}>{spec.brand}</h1>
                <p className="text-xs leading-relaxed" style={{ color: spec.muted }}>{spec.tagline}</p>
              </div>
              {renderContactList()}
              <div className="space-y-2">
                {renderPrimaryCta()}
                {renderSecondaryCta('outline')}
              </div>
              {socialLinks.length > 0 && <div className="pt-1">{renderSocialBar(spec.ink)}</div>}
            </div>
          </div>
        );

      /* ─── 5. Dramatic Poster Hero ─── */
      case 'poster_hero':
        return (
          <div className="relative overflow-hidden" style={{ background: spec.headerBg, color: headerTone.ink }}>
            {renderFloatingActions(headerIsDark)}
            <div className="absolute -right-10 -bottom-10 opacity-12 pointer-events-none">
              <TemplateMotifIcon motif={spec.motif} className="w-44 h-44" />
            </div>
            {renderQrDrawer()}
            <div className="relative z-10 px-6 pt-12 pb-7 space-y-6">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono uppercase tracking-[0.2em] opacity-85">
                  {spec.badgeText || 'FEATURED'}
                </span>
                <Star className="w-3.5 h-3.5" style={{ color: spec.accent }} />
              </div>
              <div className="space-y-2">
                <h1 className={`text-3xl font-extrabold leading-[1.08] tracking-tight ${fontCls}`}>{spec.brand}</h1>
                <p className="text-sm leading-relaxed" style={{ color: headerTone.muted }}>{spec.tagline}</p>
              </div>
              {spec.items.length > 0 && (
                <div className="space-y-2">
                  {spec.items.map((it, idx) =>
                    wrapItem(
                      it,
                      idx,
                      <div
                        className="px-4 py-3 rounded-xl flex items-center justify-between gap-2 text-xs border backdrop-blur-sm"
                        style={{ background: spec.surface, color: surfaceTone.ink, borderColor: `${headerTone.ink}18` }}
                      >
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{it.label}</p>
                          {it.meta && it.price && (
                            <p className="text-[11px] truncate" style={{ color: surfaceTone.muted }}>{it.meta}</p>
                          )}
                        </div>
                        <span className="font-mono text-xs font-bold shrink-0" style={{ color: spec.accent }}>
                          {it.price || it.meta}
                        </span>
                      </div>
                    )
                  )}
                </div>
              )}
              <div className="space-y-2">
                {renderPrimaryCta()}
                {renderSecondaryCta('outline')}
              </div>
            </div>
          </div>
        );

      /* ─── 6. Visual Catalog Shelves ─── */
      case 'catalog_shelves':
        return (
          <div className="relative" style={{ background: spec.bg, color: spec.ink }}>
            {renderFloatingActions(isSurfaceDark(spec.bg))}
            {renderQrDrawer()}
            <div className="px-5 pt-8 pb-7 space-y-5">
              <div className="flex items-center gap-3 pr-16">
                <div
                  className="w-11 h-11 rounded-full flex items-center justify-center text-xs font-black shrink-0"
                  style={{ background: spec.accent, color: spec.accentInk }}
                >
                  {spec.monogram}
                </div>
                <div className="min-w-0">
                  <h1 className={`text-xl font-extrabold leading-tight truncate ${fontCls}`}>{spec.brand}</h1>
                  <p className="text-xs truncate" style={{ color: spec.muted }}>{spec.tagline}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {spec.items.map((it, idx) => {
                  const tileBg = it.meta?.startsWith('#') ? it.meta : spec.secondary;
                  const tileIconColor = isSurfaceDark(tileBg) ? '#FFFFFF' : '#141714';
                  return wrapItem(
                    it,
                    idx,
                    <div
                      className="rounded-xl overflow-hidden border flex flex-col"
                      style={{ background: spec.surface, color: surfaceTone.ink, borderColor: `${spec.ink}12` }}
                    >
                      <div
                        className="h-24 flex items-center justify-center"
                        style={{ background: tileBg, color: tileIconColor }}
                      >
                        <TemplateMotifIcon motif={spec.motif} className="w-7 h-7 opacity-90" />
                      </div>
                      <div className="p-3">
                        <p className="text-xs font-bold truncate">{it.label}</p>
                        {it.meta && !it.meta.startsWith('#') && (
                          <p className="text-[11px] truncate mt-0.5" style={{ color: surfaceTone.muted }}>{it.meta}</p>
                        )}
                        {it.price && (
                          <p className="text-xs font-mono font-bold mt-1" style={{ color: spec.accent }}>
                            {it.price}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {renderPrimaryCta()}
            </div>
          </div>
        );

      /* ─── 7. Classic Link Stack ─── */
      case 'link_stack':
        return (
          <div className="relative" style={{ background: spec.headerBg, color: headerTone.ink }}>
            {renderFloatingActions(headerIsDark)}
            {renderQrDrawer()}
            <div className="px-6 pt-10 pb-7 space-y-5 text-center">
              <div className="flex flex-col items-center gap-2">
                <div
                  className="w-16 h-16 rounded-full flex items-center justify-center shadow-md border-2 font-black text-base"
                  style={{ background: spec.avatarTone || spec.accent, borderColor: '#FFFFFF', color: '#FFFFFF' }}
                >
                  {customContent?.monogram?.trim() ? (
                    spec.monogram
                  ) : (
                    <TemplateMotifIcon motif={spec.motif} className="w-7 h-7" />
                  )}
                </div>
                <h1 className={`text-2xl font-extrabold leading-tight pt-1 ${fontCls}`}>{spec.brand}</h1>
                <p className="text-xs leading-relaxed" style={{ color: headerTone.muted }}>{spec.tagline}</p>
                <div className="pt-1">{renderSocialBar(headerTone.ink)}</div>
              </div>
              <div className="space-y-2.5 text-left">
                {spec.items.map((it, idx) =>
                  wrapItem(
                    it,
                    idx,
                    <div
                      className={`w-full py-3 px-4 text-xs font-semibold flex items-center justify-between gap-2 border shadow-xs ${radiusCls}`}
                      style={{ background: spec.surface, color: surfaceTone.ink, borderColor: `${surfaceTone.ink}15` }}
                    >
                      <div className="min-w-0">
                        <p className="truncate">{it.label}</p>
                        {it.meta && <p className="text-[11px] font-normal truncate" style={{ color: surfaceTone.muted }}>{it.meta}</p>}
                      </div>
                      <ChevronRight className="w-4 h-4 opacity-50 shrink-0" />
                    </div>
                  )
                )}
              </div>
              {renderPrimaryCta()}
            </div>
          </div>
        );

      /* ─── 8. Countdown Launch ─── */
      case 'countdown_launch':
        return (
          <div className="relative text-center" style={{ background: spec.headerBg, color: headerTone.ink }}>
            {renderFloatingActions(headerIsDark)}
            {renderQrDrawer()}
            <div className="px-6 pt-12 pb-7 space-y-6">
              <div className="space-y-2">
                <span
                  className="inline-block px-3 py-1 rounded-full text-[10px] font-mono uppercase tracking-widest border"
                  style={{ borderColor: `${spec.accent}70`, color: spec.accent }}
                >
                  {spec.badgeText || 'COMING SOON'}
                </span>
                <h1 className={`text-3xl font-extrabold tracking-tight ${fontCls}`}>{spec.brand}</h1>
                <p className="text-xs leading-relaxed" style={{ color: headerTone.muted }}>{spec.tagline}</p>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {(spec.stats && spec.stats.length > 0
                  ? spec.stats
                  : [{ value: '04', label: 'Days' }, { value: '18', label: 'Hrs' }, { value: '52', label: 'Min' }]
                ).map((s, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl py-4 border"
                    style={{ background: spec.surface, color: surfaceTone.ink, borderColor: `${headerTone.ink}18` }}
                  >
                    <p className="text-2xl font-mono font-black leading-none" style={{ color: spec.accent }}>
                      {s.value}
                    </p>
                    <p className="text-[10px] font-mono uppercase mt-1.5 opacity-75">{s.label}</p>
                  </div>
                ))}
              </div>
              {safePrimaryHref ? (
                renderPrimaryCta()
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (waitlistEmail.trim()) setWaitlistJoined(true);
                  }}
                  className="space-y-2.5"
                >
                  {waitlistJoined ? (
                    <div className="rounded-xl px-4 py-3 text-xs font-semibold border" style={{ borderColor: spec.accent, color: spec.accent }}>
                      You&apos;re on the early-access list!
                    </div>
                  ) : (
                    <>
                      <input
                        type="email"
                        required
                        value={waitlistEmail}
                        onChange={(e) => setWaitlistEmail(e.target.value)}
                        placeholder={spec.items[0]?.label || 'you@email.com'}
                        className="w-full h-10 px-3.5 rounded-xl bg-black/20 border text-xs"
                        style={{ borderColor: `${headerTone.ink}28`, color: headerTone.ink }}
                      />
                      <button
                        type="submit"
                        className={`w-full py-3 px-4 text-sm font-bold text-center cursor-pointer ${radiusCls}`}
                        style={{ background: spec.accent, color: spec.accentInk }}
                      >
                        {spec.cta}
                      </button>
                    </>
                  )}
                </form>
              )}
            </div>
          </div>
        );

      /* ─── 9. Media Kit / Impact Stats ─── */
      case 'media_kit':
        return (
          <div className="relative" style={{ background: spec.headerBg, color: headerTone.ink }}>
            {renderFloatingActions(headerIsDark)}
            {renderQrDrawer()}
            <div className="px-6 pt-10 pb-7 space-y-5">
              <div className="flex items-center gap-3.5 pr-16">
                <div
                  className="w-14 h-14 rounded-full flex items-center justify-center text-sm font-black border-2 shrink-0"
                  style={{ background: spec.accent, color: spec.accentInk, borderColor: `${headerTone.ink}35` }}
                >
                  {spec.monogram}
                </div>
                <div className="min-w-0">
                  <h1 className={`text-xl font-extrabold leading-tight truncate ${fontCls}`}>{spec.brand}</h1>
                  <p className="text-xs leading-snug" style={{ color: headerTone.muted }}>{spec.tagline}</p>
                </div>
              </div>
              {spec.stats && spec.stats.length > 0 && (
                <div className="grid grid-cols-3 gap-2.5">
                  {spec.stats.map((s, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl p-3 text-center border backdrop-blur-sm"
                      style={{ background: spec.surface, color: surfaceTone.ink, borderColor: `${surfaceTone.ink}18` }}
                    >
                      <p className="text-lg font-extrabold leading-none">{s.value}</p>
                      <p className="text-[10.5px] mt-1 truncate" style={{ color: surfaceTone.muted }}>{s.label}</p>
                    </div>
                  ))}
                </div>
              )}
              <div className="space-y-2">
                {spec.items.map((it, idx) =>
                  wrapItem(
                    it,
                    idx,
                    <div
                      className="rounded-xl px-4 py-3 flex items-center justify-between gap-2 text-xs border"
                      style={{ background: spec.surface, color: surfaceTone.ink, borderColor: `${surfaceTone.ink}18` }}
                    >
                      <span className="font-semibold truncate">{it.label}</span>
                      <span className="font-mono font-bold shrink-0" style={{ color: spec.accent }}>
                        {it.price || it.meta}
                      </span>
                    </div>
                  )
                )}
              </div>
              {renderPrimaryCta()}
            </div>
          </div>
        );

      /* ─── 10. Menu Board / Price List ─── */
      case 'menu_board': {
        const filteredItems =
          activeMenuTab === 'All'
            ? spec.items
            : activeMenuTab === 'Popular'
              ? spec.items.slice(0, Math.max(1, Math.ceil(spec.items.length / 2)))
              : spec.items.slice(-Math.max(1, Math.ceil(spec.items.length / 2)));

        return (
          <div style={{ background: spec.bg, color: spec.ink }}>
            <div className="relative px-5 pt-7 pb-5" style={{ background: spec.headerBg, color: headerTone.ink }}>
              {renderFloatingActions(headerIsDark)}
              <div className="flex items-center gap-3 pr-16">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: spec.accent, color: spec.accentInk }}
                >
                  <TemplateMotifIcon motif={spec.motif} className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h1 className={`text-xl font-extrabold leading-tight truncate ${fontCls}`}>{spec.brand}</h1>
                  <p className="text-xs truncate" style={{ color: headerTone.muted }}>{spec.tagline}</p>
                </div>
              </div>
            </div>
            {renderQrDrawer()}
            <div className="px-5 py-5 space-y-4">
              <div className="flex items-center gap-1.5">
                {(['All', 'Popular', 'Specials'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setActiveMenuTab(t)}
                    className="px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-opacity"
                    style={{
                      background: activeMenuTab === t ? spec.accent : spec.secondary,
                      color: activeMenuTab === t ? spec.accentInk : secondaryTone.ink,
                    }}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="space-y-3">
                {filteredItems.map((it, idx) =>
                  wrapItem(
                    it,
                    idx,
                    <div
                      className="flex items-baseline justify-between gap-3 pb-2.5 border-b border-dashed"
                      style={{ borderColor: `${spec.ink}22` }}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold">{it.label}</p>
                        {it.meta && (
                          <p className="text-[11px] mt-0.5" style={{ color: spec.muted }}>
                            {it.meta}
                          </p>
                        )}
                      </div>
                      {it.price && (
                        <span className="text-xs font-mono font-bold shrink-0" style={{ color: spec.accent }}>
                          {it.price}
                        </span>
                      )}
                    </div>
                  )
                )}
              </div>
              {renderPrimaryCta()}
            </div>
          </div>
        );
      }

      /* ─── 11. Event / Conference Badge ─── */
      case 'event_badge':
        return (
          <div className="relative text-center" style={{ background: spec.headerBg, color: headerTone.ink }}>
            {renderFloatingActions(headerIsDark)}
            <div className="px-6 pt-6 pb-7 space-y-5">
              <div className="flex flex-col items-center gap-2">
                <div className="w-14 h-2.5 rounded-full bg-black/40 border border-white/25" />
                <span
                  className="text-[10.5px] font-mono uppercase tracking-[0.2em] px-3 py-1 rounded-full font-bold"
                  style={{ background: spec.accent, color: spec.accentInk }}
                >
                  {spec.badgeText || 'PASS'}
                </span>
              </div>
              <div className="space-y-1">
                <h1 className={`text-2xl font-extrabold leading-tight ${fontCls}`}>{spec.brand}</h1>
                <p className="text-xs" style={{ color: headerTone.muted }}>{spec.tagline}</p>
              </div>
              <div className="mx-auto w-fit p-3 rounded-2xl bg-white text-[#11140F] shadow-xl">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt={`Pass QR for ${spec.brand}`} className="w-40 h-40" />
                ) : (
                  <div className="w-40 h-40 bg-black/5 animate-pulse rounded-lg" />
                )}
              </div>
              {spec.items.length > 0 && (
                <div className="space-y-2 text-left">
                  {spec.items.map((it, idx) =>
                    wrapItem(
                      it,
                      idx,
                      <div
                        className="rounded-xl px-3.5 py-2.5 border flex items-center justify-between gap-2 text-xs"
                        style={{ background: spec.surface, color: surfaceTone.ink, borderColor: `${headerTone.ink}18` }}
                      >
                        <span className="font-semibold truncate">{it.label}</span>
                        {it.meta && <span className="font-mono text-[11px] opacity-80 shrink-0">{it.meta}</span>}
                      </div>
                    )
                  )}
                </div>
              )}
              {renderPrimaryCta()}
            </div>
          </div>
        );

      /* ─── 12. Audio / Podcast Release ─── */
      case 'audio_podcast':
        return (
          <div style={{ background: spec.bg, color: spec.ink }}>
            <div className="p-5 pb-7 space-y-5">
              <div className="relative rounded-2xl p-5 h-44 flex items-end justify-between" style={{ background: spec.headerBg }}>
                {renderFloatingActions(true)}
                <span className="px-2.5 py-1 rounded-md text-[10px] font-mono font-bold bg-black/55 text-white">
                  {spec.badgeText || 'OUT NOW'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (safePrimaryHref) window.open(safePrimaryHref, '_blank', 'noopener,noreferrer');
                    else void handleShare();
                  }}
                  aria-label={spec.cta}
                  className="w-12 h-12 rounded-full flex items-center justify-center shadow-lg cursor-pointer hover:scale-105 transition-transform"
                  style={{ background: spec.accent, color: spec.accentInk }}
                >
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                </button>
              </div>
              {renderQrDrawer()}
              <div>
                <h1 className={`text-2xl font-extrabold leading-tight ${fontCls}`}>{spec.brand}</h1>
                <p className="text-xs mt-1" style={{ color: spec.muted }}>{spec.tagline}</p>
              </div>
              <div className="space-y-2">
                {spec.items.map((it, idx) =>
                  wrapItem(
                    it,
                    idx,
                    <div
                      className="rounded-xl px-3.5 py-3 flex items-center justify-between gap-2 text-xs border"
                      style={{ background: spec.surface, color: surfaceTone.ink, borderColor: `${spec.ink}14` }}
                    >
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{it.label}</p>
                        {it.meta && it.price && (
                          <p className="text-[11px]" style={{ color: surfaceTone.muted }}>{it.meta}</p>
                        )}
                      </div>
                      <span className="font-mono text-xs font-bold shrink-0" style={{ color: spec.accent }}>
                        {it.price || it.meta}
                      </span>
                    </div>
                  )
                )}
              </div>
              {renderPrimaryCta()}
            </div>
          </div>
        );

      /* ─── 13. Photo Gallery Masonry ─── */
      case 'gallery_masonry':
        return (
          <div className="relative" style={{ background: spec.bg, color: spec.ink }}>
            {renderFloatingActions(isSurfaceDark(spec.bg))}
            {renderQrDrawer()}
            <div className="px-5 pt-10 pb-7 space-y-5">
              <div className="text-center space-y-1">
                <h1 className={`text-2xl font-extrabold leading-tight ${fontCls}`}>{spec.brand}</h1>
                <p className="text-xs" style={{ color: spec.muted }}>{spec.tagline}</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {spec.items.map((it, idx) => {
                  const tileBg = it.meta?.startsWith('#') ? it.meta : spec.secondary;
                  const darkTile = isSurfaceDark(tileBg);
                  return wrapItem(
                    it,
                    idx,
                    <div
                      className="aspect-square rounded-xl p-3 flex flex-col justify-between overflow-hidden"
                      style={{ background: tileBg, color: darkTile ? '#FFFFFF' : '#141714' }}
                    >
                      <TemplateMotifIcon motif={spec.motif} className="w-5 h-5 opacity-70" />
                      <span className="text-xs font-bold leading-tight">{it.label}</span>
                    </div>
                  );
                })}
              </div>
              {renderPrimaryCta()}
            </div>
          </div>
        );

      /* ─── 14. Directory List ─── */
      case 'directory_list':
      default:
        return (
          <div style={{ background: spec.bg, color: spec.ink }}>
            <div className="relative px-5 pt-7 pb-5" style={{ background: spec.headerBg, color: headerTone.ink }}>
              {renderFloatingActions(headerIsDark)}
              <div className="flex items-center gap-3 pr-16">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center text-sm font-black shrink-0"
                  style={{ background: spec.accent, color: spec.accentInk }}
                >
                  {spec.monogram}
                </div>
                <div className="min-w-0">
                  <h1 className={`text-xl font-extrabold leading-tight truncate ${fontCls}`}>{spec.brand}</h1>
                  <p className="text-xs truncate" style={{ color: headerTone.muted }}>{spec.tagline}</p>
                </div>
              </div>
            </div>
            {renderQrDrawer()}
            <div className="px-5 py-5 space-y-4">
              <div className="space-y-2.5">
                {spec.items.map((it, idx) =>
                  wrapItem(
                    it,
                    idx,
                    <div
                      className="rounded-xl px-4 py-3 border flex items-center justify-between gap-2"
                      style={{ background: spec.surface, color: surfaceTone.ink, borderColor: `${spec.ink}12` }}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{it.label}</p>
                        {it.meta && (
                          <p className="text-[11px] truncate mt-0.5" style={{ color: surfaceTone.muted }}>
                            {it.meta}
                          </p>
                        )}
                      </div>
                      <ArrowRight className="w-4 h-4 opacity-50 shrink-0" />
                    </div>
                  )
                )}
              </div>
              {renderPrimaryCta()}
            </div>
          </div>
        );
    }
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center px-3 py-5 sm:py-8"
      style={{ background: spec.bg, color: spec.ink }}
      data-look-id={look.id}
      data-layout-archetype={spec.layout}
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

      {/* Main Mobile-First Page Card matching the exact advertised template layout */}
      <article
        className={`w-full max-w-[460px] rounded-2xl overflow-hidden shadow-2xl border ${isGlassLook ? 'backdrop-blur-xl' : ''}`}
        style={{
          background: spec.bg,
          borderColor: `${spec.ink}18`,
        }}
      >
        {renderArchetypeCard()}
      </article>

      <footer className="mt-5 text-[11px] font-mono opacity-65 text-center">
        Powered by DynamicQR &middot; {look.name} Look
      </footer>
    </div>
  );
}

function fClsOrDefault(cls: string) {
  return cls || 'font-sans';
}
