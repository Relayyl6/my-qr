'use client';

import React from 'react';
import {
  Phone,
  Mail,
  MapPin,
  Globe,
  Clock,
  Play,
  Instagram,
  Share2,
  MessageCircle,
  Crown,
  QrCode,
  Sparkles,
  Camera,
  Coffee,
  Gem,
  Leaf,
  Mic,
  Music,
  Flame,
  Dumbbell,
  Heart,
  Building2,
  Car,
  BookOpen,
  Wrench,
  Ticket,
  Shirt,
  Pill,
  Laptop,
  Wine,
  Truck,
  Scissors,
  GraduationCap,
  Home,
  Calendar,
  Gift,
  Utensils,
  Sun,
  Briefcase,
  User,
  TrendingUp,
  Armchair,
  Disc3,
  BadgeCheck,
  Star,
  ArrowRight,
  ChevronRight,
} from 'lucide-react';
import type { PageTemplateOutline } from '@/lib/pages/templates';
import {
  applyLookToPreviewSpec,
  getTemplatePreview,
  type TemplateArtMotif,
  type TemplatePreviewSpec,
} from '@/lib/pages/templatePreviews';

function MotifIcon({ motif, className = 'w-5 h-5' }: { motif: TemplateArtMotif; className?: string }) {
  switch (motif) {
    case 'sofa': return <Armchair className={className} />;
    case 'coffee': return <Coffee className={className} />;
    case 'gem': return <Gem className={className} />;
    case 'leaf': return <Leaf className={className} />;
    case 'camera': return <Camera className={className} />;
    case 'mic': return <Mic className={className} />;
    case 'vinyl': return <Disc3 className={className} />;
    case 'plate':
    case 'utensils': return <Utensils className={className} />;
    case 'flame': return <Flame className={className} />;
    case 'dumbbell': return <Dumbbell className={className} />;
    case 'ring':
    case 'heart': return <Heart className={className} />;
    case 'building': return <Building2 className={className} />;
    case 'car': return <Car className={className} />;
    case 'book': return <BookOpen className={className} />;
    case 'wrench': return <Wrench className={className} />;
    case 'chart': return <TrendingUp className={className} />;
    case 'ticket': return <Ticket className={className} />;
    case 'shirt': return <Shirt className={className} />;
    case 'pill': return <Pill className={className} />;
    case 'laptop': return <Laptop className={className} />;
    case 'cocktail': return <Wine className={className} />;
    case 'truck': return <Truck className={className} />;
    case 'scissors': return <Scissors className={className} />;
    case 'graduation': return <GraduationCap className={className} />;
    case 'church': return <Sun className={className} />;
    case 'globe': return <Globe className={className} />;
    case 'home': return <Home className={className} />;
    case 'calendar':
    case 'clock': return <Clock className={className} />;
    case 'gift': return <Gift className={className} />;
    case 'music': return <Music className={className} />;
    case 'badge': return <BadgeCheck className={className} />;
    case 'briefcase': return <Briefcase className={className} />;
    case 'person': return <User className={className} />;
    default: return <Sparkles className={className} />;
  }
}

function ContactRowIcon({ icon }: { icon: 'phone' | 'mail' | 'pin' | 'globe' | 'clock' }) {
  switch (icon) {
    case 'phone': return <Phone className="w-2.5 h-2.5 shrink-0" />;
    case 'mail': return <Mail className="w-2.5 h-2.5 shrink-0" />;
    case 'pin': return <MapPin className="w-2.5 h-2.5 shrink-0" />;
    case 'clock': return <Clock className="w-2.5 h-2.5 shrink-0" />;
    default: return <Globe className="w-2.5 h-2.5 shrink-0" />;
  }
}

function fontClass(font: TemplatePreviewSpec['font']) {
  if (font === 'serif') return 'font-serif';
  if (font === 'mono') return 'font-mono';
  if (font === 'display') return 'font-sans tracking-tight font-black';
  return 'font-sans';
}

function radiusClass(radius: TemplatePreviewSpec['radius']) {
  if (radius === 'full') return 'rounded-full';
  if (radius === 'xl') return 'rounded-xl';
  if (radius === 'md') return 'rounded-md';
  return 'rounded-none';
}

function MiniSocialRow({ color }: { color: string }) {
  return (
    <div className="flex items-center justify-center gap-2 opacity-80" style={{ color }}>
      <Instagram className="w-2.5 h-2.5" />
      <MessageCircle className="w-2.5 h-2.5" />
      <Mail className="w-2.5 h-2.5" />
      <Share2 className="w-2.5 h-2.5" />
    </div>
  );
}

/**
 * High-craft miniature visual preview for each of the 50 page templates.
 * Renders 14 distinct layout archetypes with bespoke palettes, typography,
 * geometric art bands, overlapping emblems, and realistic sample content.
 */
export function TemplateThumbnail({
  template,
  lookId,
  titleOverride,
  subtitleOverride,
  ctaOverride,
  showCrown = true,
  className = '',
  interactive = false,
  onSelect,
}: {
  template: PageTemplateOutline;
  lookId?: string;
  titleOverride?: string;
  subtitleOverride?: string;
  ctaOverride?: string;
  showCrown?: boolean;
  className?: string;
  interactive?: boolean;
  onSelect?: () => void;
}) {
  const baseSpec = getTemplatePreview(template.id);
  const themedSpec = applyLookToPreviewSpec(baseSpec, lookId, template.defaultLookId);
  const spec = ctaOverride?.trim() ? { ...themedSpec, cta: ctaOverride.trim() } : themedSpec;
  const brand = titleOverride?.trim() || spec.brand;
  const tagline = subtitleOverride?.trim() || spec.tagline;
  const fClass = fontClass(spec.font);
  const rClass = radiusClass(spec.radius);
  const isPaid = template.minTier !== 'free';

  const renderInner = () => {
    switch (spec.layout) {
      /* ─── 1. Arched Digital Card (Jordan Davis / Sasha Fields) ─── */
      case 'arch_card':
        return (
          <div className="w-full h-full flex flex-col overflow-hidden" style={{ background: spec.bg, color: spec.ink }}>
            <div className="relative h-[28%] w-full shrink-0" style={{ background: spec.headerBg }}>
              <div
                className="absolute -bottom-px inset-x-0 h-8"
                style={{
                  background: spec.bg,
                  borderTopLeftRadius: '100% 100%',
                  borderTopRightRadius: '100% 100%',
                }}
              />
              <div
                className="absolute left-1/2 -translate-x-1/2 bottom-0 w-12 h-12 rounded-full border-[3px] flex items-center justify-center shadow-md"
                style={{
                  borderColor: spec.bg,
                  background: spec.avatarTone || spec.accent,
                  color: '#FFFFFF',
                }}
              >
                <MotifIcon motif={spec.motif} className="w-5 h-5" />
              </div>
            </div>
            <div className="flex-1 px-3.5 pt-2 pb-3 flex flex-col justify-between gap-2 text-center">
              <div className="space-y-1">
                <MiniSocialRow color={spec.ink} />
                <p className={`text-[13px] font-bold leading-tight pt-1 truncate ${fClass}`}>{brand}</p>
                <p className="text-[8.5px] leading-snug truncate" style={{ color: spec.muted }}>{tagline}</p>
              </div>
              <div className="space-y-1.5 text-left px-1">
                {(spec.contactRows || []).slice(0, 3).map((row, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span
                      className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
                      style={{ background: spec.secondary, color: spec.accent }}
                    >
                      <ContactRowIcon icon={row.icon} />
                    </span>
                    <span className="text-[8px] font-medium truncate opacity-90">{row.value}</span>
                  </div>
                ))}
              </div>
              <div
                className={`w-full py-1.5 text-[9px] font-semibold text-center ${rClass}`}
                style={{ background: spec.accent, color: spec.accentInk }}
              >
                {spec.cta}
              </div>
            </div>
          </div>
        );

      /* ─── 2. Banner + Overlapping Bold Circle Emblem (The Brew / Oasis) ─── */
      case 'banner_logo':
        return (
          <div className="w-full h-full flex flex-col overflow-hidden" style={{ background: spec.bg, color: spec.ink }}>
            <div className="relative h-[22%] shrink-0" style={{ background: spec.headerBg }}>
              <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black/20" />
              <div
                className="absolute left-1/2 -translate-x-1/2 -bottom-6 w-12 h-12 rounded-full border-[3px] flex flex-col items-center justify-center shadow-md font-black text-[10px] leading-none"
                style={{ background: spec.accent, borderColor: spec.bg, color: spec.accentInk }}
              >
                {spec.monogram}
              </div>
            </div>
            <div className="flex-1 px-3.5 pt-8 pb-3 flex flex-col justify-between gap-2 text-center">
              <div className="space-y-0.5">
                <p className={`text-[12.5px] font-bold leading-tight truncate ${fClass}`}>{brand}</p>
                <p className="text-[8px] truncate" style={{ color: spec.muted }}>{tagline}</p>
              </div>
              <div className="space-y-1.5">
                <div
                  className={`w-full py-1.5 text-[9px] font-semibold text-center shadow-xs ${rClass}`}
                  style={{ background: spec.accent, color: spec.accentInk }}
                >
                  {spec.cta}
                </div>
                {spec.secondaryCta && (
                  <div
                    className={`w-full py-1 text-[8.5px] font-medium text-center border ${rClass}`}
                    style={{ borderColor: `${spec.ink}25`, color: spec.ink }}
                  >
                    {spec.secondaryCta}
                  </div>
                )}
              </div>
              <div
                className="rounded-xl p-2 flex items-center gap-2 text-left border"
                style={{ background: spec.surface, borderColor: `${spec.ink}10` }}
              >
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                  style={{ background: spec.secondary, color: spec.accent }}
                >
                  <MotifIcon motif={spec.motif} className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[8.5px] font-bold truncate">{spec.items[0]?.label || 'Featured'}</p>
                  <p className="text-[7.5px] truncate" style={{ color: spec.muted }}>
                    {spec.items[0]?.meta || spec.items[0]?.price || 'Tap to view'}
                  </p>
                </div>
                {spec.items[0]?.price && (
                  <span className="text-[7.5px] font-mono font-bold shrink-0" style={{ color: spec.accent }}>
                    {spec.items[0].price}
                  </span>
                )}
              </div>
            </div>
          </div>
        );

      /* ─── 3. Editorial Grid (Hearth & Home / Adorned) ─── */
      case 'editorial_grid':
        return (
          <div className="w-full h-full flex flex-col justify-between p-3.5 overflow-hidden gap-2" style={{ background: spec.bg, color: spec.ink }}>
            <div className="flex flex-col items-center text-center gap-1 pt-0.5">
              <div
                className="w-9 h-9 rounded-full border-2 flex items-center justify-center text-[10px] font-black tracking-tight"
                style={{ borderColor: spec.ink, color: spec.ink }}
              >
                {spec.monogram}
              </div>
              <p className={`text-[13px] font-bold leading-tight truncate max-w-full ${fClass}`}>{brand}</p>
              <p className="text-[8px] truncate max-w-full" style={{ color: spec.muted }}>{tagline}</p>
              <div className="pt-0.5"><MiniSocialRow color={spec.ink} /></div>
            </div>
            <div className="space-y-1.5">
              <div
                className={`w-full py-1.5 text-[8.5px] font-semibold text-center ${rClass}`}
                style={{ background: spec.accent, color: spec.accentInk }}
              >
                {spec.cta}
              </div>
              {spec.secondaryCta && (
                <div
                  className={`w-full py-1.5 text-[8.5px] font-semibold text-center ${rClass}`}
                  style={{ background: spec.secondary, color: spec.ink }}
                >
                  {spec.secondaryCta}
                </div>
              )}
            </div>
            <div
              className="rounded-lg overflow-hidden border grid grid-cols-12 h-[34%]"
              style={{ background: spec.surface, borderColor: `${spec.ink}12` }}
            >
              <div className="col-span-5 flex items-center justify-center" style={{ background: spec.headerBg, color: spec.accent }}>
                <MotifIcon motif={spec.motif} className="w-6 h-6 opacity-80" />
              </div>
              <div className="col-span-7 p-2 flex flex-col justify-between">
                <p className={`text-[10px] font-bold leading-tight ${fClass}`}>{spec.badgeText || 'Featured'}</p>
                <div className="h-3 w-full" style={{ background: spec.accent }} />
              </div>
            </div>
          </div>
        );

      /* ─── 4. Split Dark Card (The Brew Coffee Dark / Executive) ─── */
      case 'split_dark_card':
        return (
          <div className="w-full h-full flex flex-col overflow-hidden" style={{ background: spec.bg, color: spec.ink }}>
            <div className="relative h-[34%] w-full shrink-0 overflow-hidden" style={{ background: spec.headerBg }}>
              <div className="absolute right-3 top-3 opacity-30 text-white">
                <MotifIcon motif={spec.motif} className="w-12 h-12" />
              </div>
              <div
                className="absolute left-3 bottom-2 w-11 h-11 rounded-full flex items-center justify-center text-[9.5px] font-black shadow-lg border-2"
                style={{ background: spec.accent, color: spec.accentInk, borderColor: spec.bg }}
              >
                {spec.monogram}
              </div>
            </div>
            <div className="flex-1 px-3.5 py-2.5 flex flex-col justify-between gap-2">
              <div className="space-y-1">
                <p className={`text-[12.5px] font-bold leading-tight truncate ${fClass}`}>{brand}</p>
                <p className="text-[8px] truncate" style={{ color: spec.muted }}>{tagline}</p>
              </div>
              <div className="space-y-1.5">
                {(spec.contactRows || []).slice(0, 3).map((row, i) => (
                  <div key={i} className="flex items-center gap-2 text-[8px]">
                    <span className="opacity-75" style={{ color: spec.accent }}>
                      <ContactRowIcon icon={row.icon} />
                    </span>
                    <span className="truncate opacity-90">{row.value}</span>
                  </div>
                ))}
              </div>
              <div
                className={`w-full py-1.5 text-[8.5px] font-bold text-center ${rClass}`}
                style={{ background: spec.accent, color: spec.accentInk }}
              >
                {spec.cta}
              </div>
            </div>
          </div>
        );

      /* ─── 5. Dramatic Poster Hero (Grand Summit / Wedding / DJ) ─── */
      case 'poster_hero':
        return (
          <div className="w-full h-full flex flex-col justify-between p-4 overflow-hidden relative" style={{ background: spec.headerBg, color: spec.ink }}>
            <div className="absolute -right-6 -bottom-6 opacity-15 pointer-events-none">
              <MotifIcon motif={spec.motif} className="w-28 h-28" />
            </div>
            <div className="relative z-10 flex items-center justify-between gap-2">
              <span className="text-[7.5px] font-mono uppercase tracking-[0.18em] opacity-80 truncate">
                {spec.badgeText || 'FEATURED'}
              </span>
              <Star className="w-3 h-3 opacity-70" style={{ color: spec.accent }} />
            </div>
            <div className="relative z-10 space-y-1.5 my-auto py-2">
              <p className={`text-[17px] leading-[1.05] font-extrabold tracking-tight ${fClass}`}>{brand}</p>
              <p className="text-[8.5px] leading-snug" style={{ color: spec.muted }}>{tagline}</p>
            </div>
            <div className="relative z-10 space-y-1.5">
              {spec.items.slice(0, 2).map((it, i) => (
                <div
                  key={i}
                  className="px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-[8px] border"
                  style={{ background: `${spec.surface}CC`, borderColor: `${spec.ink}18` }}
                >
                  <span className="font-semibold truncate">{it.label}</span>
                  <span className="font-mono opacity-75 shrink-0">{it.price || it.meta}</span>
                </div>
              ))}
              <div
                className={`w-full py-1.5 text-[9px] font-bold text-center ${rClass}`}
                style={{ background: spec.accent, color: spec.accentInk }}
              >
                {spec.cta}
              </div>
            </div>
          </div>
        );

      /* ─── 6. Visual Catalog Shelves (Mini Shop / Electronics / Decor) ─── */
      case 'catalog_shelves':
        return (
          <div className="w-full h-full flex flex-col justify-between p-3 overflow-hidden gap-2" style={{ background: spec.bg, color: spec.ink }}>
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="min-w-0">
                <p className={`text-[11.5px] font-bold leading-tight truncate ${fClass}`}>{brand}</p>
                <p className="text-[7.5px] truncate" style={{ color: spec.muted }}>{tagline}</p>
              </div>
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center text-[8px] font-black shrink-0"
                style={{ background: spec.accent, color: spec.accentInk }}
              >
                {spec.monogram}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5 flex-1">
              {spec.items.slice(0, 4).map((it, i) => (
                <div
                  key={i}
                  className="rounded-lg overflow-hidden border flex flex-col"
                  style={{ background: spec.surface, borderColor: `${spec.ink}10` }}
                >
                  <div
                    className="flex-1 min-h-[38px] flex items-center justify-center"
                    style={{ background: it.meta?.startsWith('#') ? it.meta : spec.secondary, color: '#FFFFFF' }}
                  >
                    <MotifIcon motif={spec.motif} className="w-4 h-4 opacity-85 drop-shadow-xs" />
                  </div>
                  <div className="p-1.5">
                    <p className="text-[7.5px] font-semibold truncate leading-tight">{it.label}</p>
                    {it.price && (
                      <p className="text-[7px] font-mono font-bold mt-0.5" style={{ color: spec.accent }}>
                        {it.price}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div
              className={`w-full py-1.5 text-[8.5px] font-semibold text-center ${rClass}`}
              style={{ background: spec.accent, color: spec.accentInk }}
            >
              {spec.cta}
            </div>
          </div>
        );

      /* ─── 7. Classic Link Stack (Clean Links / Birthday / Multi-Branch) ─── */
      case 'link_stack':
        return (
          <div className="w-full h-full flex flex-col justify-between p-3.5 overflow-hidden text-center" style={{ background: spec.headerBg, color: spec.ink }}>
            <div className="flex flex-col items-center gap-1 pt-1">
              <div
                className="w-11 h-11 rounded-full flex items-center justify-center shadow-sm border-2"
                style={{ background: spec.avatarTone || spec.accent, borderColor: '#FFFFFF', color: '#FFFFFF' }}
              >
                <MotifIcon motif={spec.motif} className="w-4 h-4" />
              </div>
              <p className={`text-[12.5px] font-bold leading-tight pt-1 truncate max-w-full ${fClass}`}>{brand}</p>
              <p className="text-[8px] truncate max-w-full" style={{ color: spec.muted }}>{tagline}</p>
              <div className="pt-0.5"><MiniSocialRow color={spec.ink} /></div>
            </div>
            <div className="space-y-1.5 my-1">
              {spec.items.slice(0, 3).map((it, i) => (
                <div
                  key={i}
                  className={`w-full py-1.5 px-2.5 text-[8.5px] font-medium flex items-center justify-between border shadow-xs ${rClass}`}
                  style={{ background: spec.surface, color: spec.ink === '#FFFFFF' && spec.surface.startsWith('#F') ? '#1A1C19' : spec.ink, borderColor: `${spec.ink}15` }}
                >
                  <span className="truncate">{it.label}</span>
                  <ChevronRight className="w-2.5 h-2.5 opacity-45 shrink-0" />
                </div>
              ))}
            </div>
            <div
              className={`w-full py-1.5 text-[8.5px] font-bold text-center ${rClass}`}
              style={{ background: spec.accent, color: spec.accentInk }}
            >
              {spec.cta}
            </div>
          </div>
        );

      /* ─── 8. Countdown Launch (Drop / Product Launch) ─── */
      case 'countdown_launch':
        return (
          <div className="w-full h-full flex flex-col justify-between p-4 overflow-hidden text-center" style={{ background: spec.headerBg, color: spec.ink }}>
            <div className="space-y-1 pt-2">
              <span className="inline-block px-2 py-0.5 rounded-full text-[7px] font-mono uppercase tracking-widest border" style={{ borderColor: `${spec.accent}60`, color: spec.accent }}>
                {spec.badgeText || 'COMING SOON'}
              </span>
              <p className={`text-[15px] font-extrabold tracking-tight pt-1 ${fClass}`}>{brand}</p>
              <p className="text-[8px]" style={{ color: spec.muted }}>{tagline}</p>
            </div>
            <div className="grid grid-cols-3 gap-1.5 my-auto">
              {(spec.stats || [{ value: '04', label: 'Days' }, { value: '18', label: 'Hrs' }, { value: '52', label: 'Min' }]).map((s, i) => (
                <div key={i} className="rounded-xl py-2.5 border" style={{ background: spec.surface, borderColor: `${spec.ink}15` }}>
                  <p className="text-[15px] font-mono font-black leading-none" style={{ color: spec.accent }}>{s.value}</p>
                  <p className="text-[6.5px] font-mono uppercase mt-1 opacity-65">{s.label}</p>
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              <div className="w-full py-1.5 px-2.5 rounded-lg text-[8px] text-left border opacity-75" style={{ borderColor: `${spec.ink}25` }}>
                you@email.com
              </div>
              <div
                className={`w-full py-1.5 text-[8.5px] font-bold text-center ${rClass}`}
                style={{ background: spec.accent, color: spec.accentInk }}
              >
                {spec.cta}
              </div>
            </div>
          </div>
        );

      /* ─── 9. Media Kit / Impact Stats (Influencer / NGO) ─── */
      case 'media_kit':
        return (
          <div className="w-full h-full flex flex-col justify-between p-3.5 overflow-hidden" style={{ background: spec.headerBg, color: spec.ink }}>
            <div className="flex items-center gap-2 pt-1">
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center text-[10px] font-black border-2 shrink-0"
                style={{ background: spec.accent, color: spec.accentInk, borderColor: `${spec.ink}35` }}
              >
                {spec.monogram}
              </div>
              <div className="min-w-0">
                <p className={`text-[12px] font-bold leading-tight truncate ${fClass}`}>{brand}</p>
                <p className="text-[7.5px] truncate opacity-80">{tagline}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(spec.stats || []).map((s, i) => (
                <div
                  key={i}
                  className="rounded-xl p-2 text-center border backdrop-blur-sm"
                  style={{ background: spec.surface, borderColor: `${spec.ink}20` }}
                >
                  <p className="text-[11px] font-extrabold leading-none">{s.value}</p>
                  <p className="text-[6.5px] opacity-75 mt-0.5 truncate">{s.label}</p>
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              {spec.items.slice(0, 2).map((it, i) => (
                <div
                  key={i}
                  className="rounded-lg px-2.5 py-1.5 flex items-center justify-between text-[8px] border"
                  style={{ background: spec.surface, borderColor: `${spec.ink}18` }}
                >
                  <span className="font-semibold truncate">{it.label}</span>
                  <span className="font-mono text-[7px] opacity-80 shrink-0">{it.meta}</span>
                </div>
              ))}
            </div>
            <div
              className={`w-full py-1.5 text-[8.5px] font-bold text-center ${rClass}`}
              style={{ background: spec.accent, color: spec.accentInk }}
            >
              {spec.cta}
            </div>
          </div>
        );

      /* ─── 10. Menu Board / Price List (Table Menu / Barber / Auto) ─── */
      case 'menu_board':
        return (
          <div className="w-full h-full flex flex-col justify-between p-3.5 overflow-hidden gap-2" style={{ background: spec.bg, color: spec.ink }}>
            <div className="rounded-xl p-2.5 flex items-center justify-between" style={{ background: spec.headerBg }}>
              <div className="min-w-0">
                <p className={`text-[12px] font-bold leading-tight truncate ${fClass}`}>{brand}</p>
                <p className="text-[7.5px] truncate opacity-80">{tagline}</p>
              </div>
              <MotifIcon motif={spec.motif} className="w-4 h-4 shrink-0 opacity-80" />
            </div>
            <div className="flex items-center gap-1">
              {['All', 'Popular', 'Specials'].map((t, i) => (
                <span
                  key={t}
                  className="px-2 py-0.5 rounded-full text-[7px] font-semibold"
                  style={{
                    background: i === 0 ? spec.accent : spec.secondary,
                    color: i === 0 ? spec.accentInk : spec.ink,
                  }}
                >
                  {t}
                </span>
              ))}
            </div>
            <div className="space-y-1.5 flex-1">
              {spec.items.slice(0, 4).map((it, i) => (
                <div key={i} className="flex items-baseline justify-between gap-1.5 pb-1 border-b border-dashed" style={{ borderColor: `${spec.ink}20` }}>
                  <div className="min-w-0">
                    <p className="text-[8.5px] font-semibold truncate">{it.label}</p>
                    {it.meta && <p className="text-[7px]" style={{ color: spec.muted }}>{it.meta}</p>}
                  </div>
                  {it.price && <span className="text-[8px] font-mono font-bold shrink-0" style={{ color: spec.accent }}>{it.price}</span>}
                </div>
              ))}
            </div>
            <div
              className={`w-full py-1.5 text-[8.5px] font-semibold text-center ${rClass}`}
              style={{ background: spec.accent, color: spec.accentInk }}
            >
              {spec.cta}
            </div>
          </div>
        );

      /* ─── 11. Event / Conference Badge (Badge / Concert) ─── */
      case 'event_badge':
        return (
          <div className="w-full h-full flex flex-col justify-between p-3.5 overflow-hidden relative" style={{ background: spec.headerBg, color: spec.ink }}>
            <div className="flex flex-col items-center gap-1">
              <div className="w-9 h-1.5 rounded-full bg-black/40 border border-white/20" />
              <span className="text-[7px] font-mono uppercase tracking-[0.2em] mt-1 px-2 py-0.5 rounded-full" style={{ background: spec.accent, color: spec.accentInk }}>
                {spec.badgeText || 'PASS'}
              </span>
            </div>
            <div className="text-center space-y-0.5">
              <p className={`text-[14px] font-extrabold leading-tight ${fClass}`}>{brand}</p>
              <p className="text-[8px]" style={{ color: spec.muted }}>{tagline}</p>
            </div>
            <div className="mx-auto p-2 rounded-xl bg-white text-[#11140F] shadow-md">
              <QrCode className="w-14 h-14" strokeWidth={1.6} />
            </div>
            <div
              className={`w-full py-1.5 text-[8.5px] font-bold text-center ${rClass}`}
              style={{ background: spec.accent, color: spec.accentInk }}
            >
              {spec.cta}
            </div>
          </div>
        );

      /* ─── 12. Audio / Podcast Release (Musician / Podcast) ─── */
      case 'audio_podcast':
        return (
          <div className="w-full h-full flex flex-col justify-between p-3.5 overflow-hidden gap-2" style={{ background: spec.bg, color: spec.ink }}>
            <div className="relative rounded-xl p-3 flex items-end justify-between h-[42%]" style={{ background: spec.headerBg }}>
              <span className="px-1.5 py-0.5 rounded text-[6.5px] font-mono font-bold bg-black/50 text-white">
                {spec.badgeText || 'OUT NOW'}
              </span>
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center shadow-lg"
                style={{ background: spec.accent, color: spec.accentInk }}
              >
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              </div>
            </div>
            <div>
              <p className={`text-[12.5px] font-extrabold leading-tight truncate ${fClass}`}>{brand}</p>
              <p className="text-[8px] truncate" style={{ color: spec.muted }}>{tagline}</p>
            </div>
            <div className="space-y-1">
              {spec.items.slice(0, 3).map((it, i) => (
                <div
                  key={i}
                  className="rounded-lg px-2 py-1 flex items-center justify-between text-[7.5px] border"
                  style={{ background: spec.surface, borderColor: `${spec.ink}12` }}
                >
                  <span className="font-medium truncate">{it.label}</span>
                  <span className="font-mono text-[6.5px] shrink-0" style={{ color: spec.accent }}>{it.price || it.meta}</span>
                </div>
              ))}
            </div>
            <div
              className={`w-full py-1.5 text-[8.5px] font-bold text-center ${rClass}`}
              style={{ background: spec.accent, color: spec.accentInk }}
            >
              {spec.cta}
            </div>
          </div>
        );

      /* ─── 13. Photo Gallery Masonry (Photographer) ─── */
      case 'gallery_masonry':
        return (
          <div className="w-full h-full flex flex-col justify-between p-3 overflow-hidden gap-2" style={{ background: spec.bg, color: spec.ink }}>
            <div className="text-center pt-0.5">
              <p className={`text-[12.5px] font-bold leading-tight truncate ${fClass}`}>{brand}</p>
              <p className="text-[7.5px] truncate" style={{ color: spec.muted }}>{tagline}</p>
            </div>
            <div className="grid grid-cols-3 gap-1 flex-1">
              {spec.items.slice(0, 6).map((it, i) => (
                <div
                  key={i}
                  className="rounded-md relative overflow-hidden flex items-end p-1"
                  style={{ background: it.meta?.startsWith('#') ? it.meta : spec.secondary }}
                >
                  <span className="text-[6px] font-semibold text-white/95 drop-shadow-xs truncate">
                    {it.label}
                  </span>
                </div>
              ))}
            </div>
            <div
              className={`w-full py-1.5 text-[8.5px] font-semibold text-center ${rClass}`}
              style={{ background: spec.accent, color: spec.accentInk }}
            >
              {spec.cta}
            </div>
          </div>
        );

      /* ─── 14. Directory List (Team / Church / School / Estate) ─── */
      case 'directory_list':
      default:
        return (
          <div className="w-full h-full flex flex-col justify-between p-3.5 overflow-hidden gap-2" style={{ background: spec.bg, color: spec.ink }}>
            <div className="rounded-xl p-2.5 flex items-center gap-2" style={{ background: spec.headerBg }}>
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[9px] font-black shrink-0"
                style={{ background: spec.accent, color: spec.accentInk }}
              >
                {spec.monogram}
              </div>
              <div className="min-w-0">
                <p className={`text-[11px] font-bold leading-tight truncate ${fClass}`}>{brand}</p>
                <p className="text-[7px] truncate opacity-80">{tagline}</p>
              </div>
            </div>
            <div className="space-y-1.5 flex-1">
              {spec.items.slice(0, 4).map((it, i) => (
                <div
                  key={i}
                  className="rounded-lg px-2.5 py-1.5 border flex items-center justify-between gap-2"
                  style={{ background: spec.surface, borderColor: `${spec.ink}10` }}
                >
                  <div className="min-w-0">
                    <p className="text-[8px] font-semibold truncate">{it.label}</p>
                    {it.meta && <p className="text-[6.5px] truncate" style={{ color: spec.muted }}>{it.meta}</p>}
                  </div>
                  <ArrowRight className="w-2.5 h-2.5 shrink-0 opacity-45" />
                </div>
              ))}
            </div>
            <div
              className={`w-full py-1.5 text-[8.5px] font-semibold text-center ${rClass}`}
              style={{ background: spec.accent, color: spec.accentInk }}
            >
              {spec.cta}
            </div>
          </div>
        );
    }
  };

  return (
    <div
      onClick={onSelect}
      className={`group relative aspect-[9/14] w-full rounded-2xl overflow-hidden border border-black/10 dark:border-white/10 shadow-sm transition-all duration-200 ${
        interactive ? 'cursor-pointer hover:-translate-y-1 hover:shadow-xl hover:border-brand/60' : ''
      } ${className}`}
    >
      {renderInner()}

      {/* Paid tier crown badge matching visual specimen style */}
      {showCrown && isPaid && (
        <span
          title={`${template.minTier.toUpperCase()} template`}
          className="absolute top-2 right-2 z-20 w-6 h-6 rounded-full bg-[#1C2331]/90 text-white border border-white/25 flex items-center justify-center shadow-md"
        >
          <Crown className="w-3 h-3" />
        </span>
      )}

      {/* Hover Use Template Overlay */}
      {interactive && (
        <div className="absolute inset-0 z-10 bg-black/0 group-hover:bg-black/30 transition-colors flex items-end justify-center p-3 pointer-events-none">
          <span className="opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all duration-200 w-full py-2 px-3 rounded-lg bg-brand text-brand-foreground text-xs font-bold text-center shadow-lg">
            Use template
          </span>
        </div>
      )}
    </div>
  );
}
