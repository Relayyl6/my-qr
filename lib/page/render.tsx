// lib/page/render.tsx
import React from "react";
import { Page } from "./schema";
import { PALETTES, PaletteKey } from "./config";
import {
  ExternalLink,
  Phone,
  Mail,
  MapPin,
  Instagram,
  MessageCircle,
  ArrowRight,
  Share2,
} from "lucide-react";

export interface RenderPageProps {
  page: Page;
  pageId?: string; // If provided, links route via /r/{pageId}/{linkIndex}
  isLivePreview?: boolean;
}

export function RenderPage({ page, pageId, isLivePreview = false }: RenderPageProps) {
  const { brand, cta, links, services, contact, boxStyle } = page;
  const palette = PALETTES[brand.palette as PaletteKey] || PALETTES.ink;
  const accent = boxStyle?.accentColor || palette.accent;
  const maxW =
    boxStyle?.contentWidth === "narrow"
      ? "360px"
      : boxStyle?.contentWidth === "wide"
      ? "600px"
      : "480px";
  const cardRadiusClass =
    boxStyle?.cardRadius === "sharp"
      ? "rounded-none"
      : boxStyle?.cardRadius === "pill"
      ? "rounded-3xl"
      : "rounded-xl";
  const cardPadClass =
    boxStyle?.cardPadding === "compact"
      ? "p-2.5"
      : boxStyle?.cardPadding === "spacious"
      ? "p-4 sm:p-5"
      : "p-3 sm:p-3.5";
  const cardBorderWidth =
    boxStyle?.cardBorder === "none" ? "0px" : boxStyle?.cardBorder === "strong" ? "2px" : "1px";
  const cardShadowClass =
    boxStyle?.cardShadow === "soft"
      ? "shadow-sm"
      : boxStyle?.cardShadow === "lifted"
      ? "shadow-md"
      : "shadow-none";
  const headerAlignClass = boxStyle?.headerAlign === "left" ? "text-left" : "text-center";
  const headlineScaleClass =
    boxStyle?.textScale === "compact"
      ? "text-xl sm:text-2xl"
      : boxStyle?.textScale === "large"
      ? "text-3xl sm:text-4xl"
      : "text-2xl sm:text-3xl";
  const bodyScaleClass =
    boxStyle?.textScale === "compact"
      ? "text-[13px]"
      : boxStyle?.textScale === "large"
      ? "text-[16px]"
      : "text-[14.5px]";

  // Trackable redirect URLs or direct fallback
  const ctaUrl = pageId && !isLivePreview ? `/r/${pageId}/cta` : cta.url;
  const getLinkUrl = (index: number, directUrl: string) =>
    pageId && !isLivePreview ? `/r/${pageId}/${index}` : directUrl;

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center justify-start px-4 py-8 sm:py-12 selection:bg-black/10 transition-colors"
      style={{
        backgroundColor: palette.bg,
        color: palette.fg,
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
      }}
    >
      {/* Centered Single-Column Container (configurable narrow/standard/wide) */}
      <main
        className="w-full space-y-6 animate-in fade-in duration-300 mx-auto"
        style={{ maxWidth: maxW }}
      >
        {/* 1. Brand Header */}
        <header className={`${headerAlignClass} space-y-2 pt-2 pb-1`}>
          {brand.logoUrl && (
            <div className={`flex mb-3 ${boxStyle?.headerAlign === "left" ? "justify-start" : "justify-center"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={brand.logoUrl}
                alt={brand.name}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover shadow-sm border border-black/10 dark:border-white/10"
              />
            </div>
          )}
          <p
            className="text-[12px] font-bold tracking-wider uppercase"
            style={{
              color: palette.bg === '#0F172A' && !boxStyle?.accentColor ? '#38BDF8' : accent,
            }}
          >
            {brand.name}
          </p>
          <h1 className={`${headlineScaleClass} font-extrabold tracking-normal leading-tight`}>
            {brand.headline}
          </h1>
          {brand.tagline && (
            <p className={`${bodyScaleClass} opacity-80 leading-relaxed max-w-[400px] ${boxStyle?.headerAlign === "left" ? "" : "mx-auto"}`}>
              {brand.tagline}
            </p>
          )}
        </header>

        {/* 2. Primary CTA Button */}
        {cta.label && cta.url && (
          <section className="pt-1">
            <a
              href={ctaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`group flex items-center justify-center gap-2.5 w-full py-4 px-6 font-bold text-[15px] sm:text-[16px] shadow-md hover:shadow-lg transition-all duration-200 active:scale-[0.99] text-center ${
                cta.style === "pill"
                  ? "rounded-full"
                  : cta.style === "outline"
                  ? `${cardRadiusClass} border-2 shadow-none`
                  : cardRadiusClass
              }`}
              style={
                cta.style === "outline"
                  ? {
                      backgroundColor: "transparent",
                      borderColor: accent,
                      color: palette.bg === "#0F172A" && !boxStyle?.accentColor ? "#F8FAFC" : accent,
                    }
                  : {
                      backgroundColor: accent,
                      color: "#FFFFFF",
                    }
              }
            >
              <span>{cta.label}</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </a>
          </section>
        )}

        {/* 3. Secondary Links (max 4) */}
        {links && links.length > 0 && (
          <nav aria-label="Secondary links" className="space-y-2.5">
            {links.map((link, idx) => (
              <a
                key={idx}
                href={getLinkUrl(idx, link.url)}
                target="_blank"
                rel="noopener noreferrer"
                className={`group flex items-center justify-between w-full ${cardPadClass} px-4 ${cardRadiusClass} ${cardShadowClass} transition-all duration-150 text-[14px] font-medium hover:shadow-md`}
                style={{
                  backgroundColor: palette.cardBg,
                  borderStyle: "solid",
                  borderWidth: cardBorderWidth,
                  borderColor: palette.border,
                  color: palette.fg,
                }}
              >
                <span className="truncate pr-3">{link.label}</span>
                <ExternalLink className="w-4 h-4 opacity-50 flex-shrink-0 transition-opacity group-hover:opacity-100" />
              </a>
            ))}
          </nav>
        )}

        {/* 4. Services or Menu Items (max 6) */}
        {services && services.length > 0 && (
          <section className="pt-2 space-y-2.5">
            <div className="flex items-center gap-2 pb-1">
              <span className="text-[12px] font-bold uppercase tracking-wider opacity-60">
                {page.template === "restaurant"
                  ? "Featured Menu"
                  : page.template === "event"
                  ? "Schedule & Passes"
                  : page.template === "product"
                  ? "Product Lineup"
                  : page.template === "portfolio"
                  ? "Selected Work"
                  : "Services & Offerings"}
              </span>
              <div
                className="h-[1px] flex-1 opacity-20"
                style={{ backgroundColor: palette.fg }}
              />
            </div>
            <div className={page.servicesLayout === "grid" ? "grid grid-cols-2 gap-2.5" : "space-y-2"}>
              {services.map((item, idx) => (
                <div
                  key={idx}
                  className={`${cardPadClass} ${cardRadiusClass} ${cardShadowClass} transition-all min-w-0 ${
                    page.servicesLayout === "grid" ? "flex flex-col justify-between gap-1.5" : ""
                  }`}
                  style={{
                    backgroundColor: palette.cardBg,
                    borderStyle: "solid",
                    borderWidth: cardBorderWidth,
                    borderColor: palette.border,
                  }}
                >
                  <div className={page.servicesLayout === "grid" ? "space-y-1" : "flex items-start justify-between gap-3"}>
                    <span className="font-semibold text-[13.5px] sm:text-[14px] leading-snug block break-words">
                      {item.name}
                    </span>
                    {item.price && (
                      <span
                        className="text-[11.5px] sm:text-[12.5px] font-bold px-2 py-0.5 rounded-md inline-flex flex-shrink-0 w-fit"
                        style={{
                          backgroundColor: `${accent}1A`,
                          color: accent,
                        }}
                      >
                        {item.price}
                      </span>
                    )}
                  </div>
                  {item.desc && (
                    <p className="text-[12px] sm:text-[12.5px] opacity-75 mt-1 leading-normal break-words">
                      {item.desc}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 5. Contact & Socials Footer */}
        {contact && (contact.phone || contact.email || contact.address || contact.instagram || contact.whatsapp) && (
          <footer
            className="pt-4 pb-2 border-t mt-8 space-y-3 text-[13px] opacity-85"
            style={{ borderColor: palette.border }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {contact.phone && (
                <a
                  href={`tel:${contact.phone}`}
                  className="flex items-center gap-2 hover:opacity-100 transition-opacity truncate"
                >
                  <Phone className="w-3.5 h-3.5 flex-shrink-0 opacity-70" />
                  <span className="truncate">{contact.phone}</span>
                </a>
              )}
              {contact.whatsapp && (
                <a
                  href={`https://wa.me/${contact.whatsapp.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 hover:opacity-100 transition-opacity truncate"
                >
                  <MessageCircle className="w-3.5 h-3.5 flex-shrink-0 opacity-70" />
                  <span className="truncate">{contact.whatsapp}</span>
                </a>
              )}
              {contact.email && (
                <a
                  href={`mailto:${contact.email}`}
                  className="flex items-center gap-2 hover:opacity-100 transition-opacity truncate"
                >
                  <Mail className="w-3.5 h-3.5 flex-shrink-0 opacity-70" />
                  <span className="truncate">{contact.email}</span>
                </a>
              )}
              {contact.instagram && (
                <a
                  href={`https://instagram.com/${contact.instagram.replace(/^@/, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 hover:opacity-100 transition-opacity truncate"
                >
                  <Instagram className="w-3.5 h-3.5 flex-shrink-0 opacity-70" />
                  <span className="truncate">@{contact.instagram.replace(/^@/, "")}</span>
                </a>
              )}
            </div>
            {contact.address && (
              <div className="flex items-start gap-2 pt-1 text-[12px] opacity-75 leading-relaxed">
                <MapPin className="w-3.5 h-3.5 flex-shrink-0 opacity-70 mt-0.5" />
                <span>{contact.address}</span>
              </div>
            )}
          </footer>
        )}

        {/* Minimal branding & share badge */}
        <div className="pt-4 text-center opacity-40 text-[11px] flex items-center justify-center gap-1.5">
          <span>Powered by DynamicQR</span>
        </div>
      </main>
    </div>
  );
}
