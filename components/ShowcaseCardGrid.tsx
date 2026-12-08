'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Plus, Minus, Heart, ShoppingBag, ExternalLink, Star, Sparkles, Tag } from 'lucide-react';
import { getOptimizedStorageUrl } from '@/lib/media';

export interface ShowcaseTag {
  label: string;
  tone?: 'emerald' | 'amber' | 'rose' | 'neutral';
}

export interface ShowcaseItem {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  price?: string;
  badge?: string;
  imageUrl?: string;
  galleryUrls?: string[];
  actionLabel?: string;
  actionUrl?: string;
  isSoldOut?: boolean;
  tags?: ShowcaseTag[];
}

interface ShowcaseCardGridProps {
  items: ShowcaseItem[];
  currency?: string;
  theme?: 'light' | 'dark';
  accentColor?: string;
  columns?: 2 | 3 | 4;
  onActionClick?: (item: ShowcaseItem) => void;
  enableWishlist?: boolean;
  wishlistIds?: string[];
  onToggleWishlist?: (item: ShowcaseItem) => void;
  enableCart?: boolean;
  cartQuantities?: Record<string, number>;
  onAddToCart?: (item: ShowcaseItem, qty?: number) => void;
  onUpdateCartQty?: (itemId: string, qty: number) => void;
  onOpenCart?: () => void;
}

function formatPriceDisplay(price?: string, currency = '$'): string {
  if (!price) return '';
  const trimmed = price.trim();
  if (!trimmed) return '';
  // If user already included a currency symbol or non-numeric label like "Free" / "From $20", show verbatim
  if (/^[₦$€£¥]|^[A-Za-z]/.test(trimmed)) return trimmed;
  return `${currency}${trimmed}`;
}

export default function ShowcaseCardGrid({
  items,
  currency = '$',
  theme = 'light',
  accentColor,
  columns = 2,
  enableWishlist = false,
  wishlistIds = [],
  onToggleWishlist,
  enableCart = false,
  cartQuantities = {},
  onAddToCart,
  onUpdateCartQty,
  onOpenCart,
}: ShowcaseCardGridProps) {
  const [selectedItem, setSelectedItem] = useState<ShowcaseItem | null>(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setActivePhotoIndex(0);
  }, [selectedItem]);

  useEffect(() => {
    if (!selectedItem) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedItem(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [selectedItem]);

  if (!items || items.length === 0) return null;

  const isDark = theme === 'dark';

  const getTagStyle = (tone?: ShowcaseTag['tone']) => {
    if (tone === 'emerald') {
      return isDark
        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (tone === 'amber') {
      return isDark
        ? 'bg-amber-500/15 text-amber-300 border-amber-500/25'
        : 'bg-amber-50 text-amber-700 border-amber-200';
    }
    if (tone === 'rose') {
      return isDark
        ? 'bg-rose-500/15 text-rose-300 border-rose-500/25'
        : 'bg-rose-50 text-rose-700 border-rose-200';
    }
    return isDark
      ? 'bg-white/10 text-white/80 border-white/15'
      : 'bg-gray-100 text-gray-700 border-gray-200';
  };

  return (
    <>
      <div
        className={`grid ${
          columns === 4
            ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5'
            : columns === 3
            ? 'grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4'
            : 'grid-cols-2 gap-3.5'
        }`}
      >
        {items.map((item) => {
          const formattedPrice = formatPriceDisplay(item.price, currency);
          const isNumericRating = Boolean(item.badge && /^\d(\.\d)?$/.test(item.badge.trim()));
          const imgSrc = item.imageUrl ? getOptimizedStorageUrl(item.imageUrl) || item.imageUrl : '';
          const isWishlisted = wishlistIds.includes(item.id);
          const cartQty = cartQuantities[item.id] || 0;

          return (
            <div
              key={item.id}
              role="button"
              tabIndex={0}
              onClick={() => setSelectedItem(item)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedItem(item);
                }
              }}
              className={`group rounded-3xl p-2.5 sm:p-3.5 border flex flex-col justify-between transition-all cursor-pointer relative text-left ${
                item.isSoldOut ? 'opacity-60' : 'hover:-translate-y-0.5 hover:shadow-md'
              } ${
                isDark
                  ? 'bg-white/[0.04] border-white/[0.09] hover:border-white/20 text-white'
                  : 'bg-[#FFF9F6] border-[#11140F]/8 hover:border-[#11140F]/20 text-[#11140F] shadow-2xs'
              }`}
            >
              {/* Top Visual Image Box */}
              <div
                className={`relative w-full aspect-square rounded-2xl overflow-hidden mb-3 flex items-center justify-center ${
                  isDark ? 'bg-white/[0.05]' : 'bg-[#F3EEEA]'
                }`}
              >
                {imgSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imgSrc}
                    alt={item.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-1 opacity-35">
                    <Sparkles className="w-6 h-6" />
                  </div>
                )}

                {/* Top-Left Wishlist Heart Button */}
                {enableWishlist && onToggleWishlist && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleWishlist(item);
                    }}
                    aria-label={isWishlisted ? `Remove ${item.title} from wishlist` : `Save ${item.title} to wishlist`}
                    className={`absolute top-2 left-2 w-7 h-7 rounded-full flex items-center justify-center shadow-sm backdrop-blur-xs transition-transform active:scale-90 cursor-pointer z-10 ${
                      isWishlisted
                        ? 'bg-rose-500 text-white'
                        : 'bg-white/90 text-[#11140F]/75 hover:text-rose-500'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-current' : ''}`} />
                  </button>
                )}

                {/* Floating Optional Badge (Top-Right) */}
                {item.badge && (
                  <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-white/95 text-[#11140F] text-[10.5px] font-bold shadow-sm flex items-center gap-1 backdrop-blur-xs">
                    {isNumericRating && (
                      <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400 shrink-0" />
                    )}
                    <span className="truncate max-w-[78px]">{item.badge}</span>
                  </div>
                )}

                {item.isSoldOut && (
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                    <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-mono font-bold uppercase">
                      Sold Out
                    </span>
                  </div>
                )}

                {!item.isSoldOut && Array.isArray(item.galleryUrls) && item.galleryUrls.filter(Boolean).length > 0 && (
                  <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-mono font-semibold backdrop-blur-xs">
                    +{item.galleryUrls.filter(Boolean).length} photos
                  </div>
                )}
              </div>

              {/* Body Text */}
              <div className="space-y-0.5 min-w-0">
                <h3 className="font-bold text-[13.5px] sm:text-[14.5px] leading-snug line-clamp-2">
                  {item.title}
                </h3>
                {(item.subtitle || item.description) && (
                  <p
                    className={`text-[11px] leading-snug line-clamp-2 ${
                      isDark ? 'text-white/55' : 'text-[#11140F]/55'
                    }`}
                  >
                    {item.subtitle || item.description}
                  </p>
                )}
              </div>

              {/* Bottom Price / Cart Action Row */}
              <div className="flex items-center justify-between pt-2.5 mt-auto gap-1.5">
                <span className="font-extrabold text-[14px] sm:text-[15px] tracking-tight truncate">
                  {formattedPrice || (item.actionLabel ? item.actionLabel : 'Details')}
                </span>
                {enableCart && !item.isSoldOut && onAddToCart && onUpdateCartQty ? (
                  cartQty > 0 ? (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center rounded-full p-0.5 gap-0.5 shrink-0 shadow-xs"
                      style={{
                        backgroundColor: isDark ? accentColor || '#FFFFFF' : '#11140F',
                        color: isDark && !accentColor ? '#11140F' : '#FFFFFF',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => onUpdateCartQty(item.id, cartQty - 1)}
                        className="w-6 h-6 rounded-full flex items-center justify-center hover:opacity-80 cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-[11px] font-extrabold px-1 min-w-[16px] text-center">
                        {cartQty}
                      </span>
                      <button
                        type="button"
                        onClick={() => onAddToCart(item, 1)}
                        className="w-6 h-6 rounded-full flex items-center justify-center hover:opacity-80 cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddToCart(item, 1);
                      }}
                      aria-label={`Add ${item.title} to bag`}
                      className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shrink-0 transition-transform hover:scale-105 active:scale-95 shadow-xs cursor-pointer"
                      style={{
                        backgroundColor: isDark ? accentColor || '#FFFFFF' : '#11140F',
                        color: isDark && !accentColor ? '#11140F' : '#FFFFFF',
                      }}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  )
                ) : (
                  <span
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 shadow-xs"
                    style={{
                      backgroundColor: isDark ? accentColor || '#FFFFFF' : '#11140F',
                      color: isDark && !accentColor ? '#11140F' : '#FFFFFF',
                    }}
                  >
                    <Plus className="w-4 h-4" />
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Pop-Up Detail Card Modal (Portaled to document.body so parent transforms/backdrop-blur never trap fixed positioning) */}
      {mounted &&
        selectedItem &&
        createPortal(
          <div
            onClick={() => setSelectedItem(null)}
            role="dialog"
            aria-modal="true"
            style={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0 }}
            className="z-[9999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 overflow-y-auto overscroll-contain"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-[400px] sm:max-w-md md:max-w-lg my-auto rounded-3xl overflow-hidden shadow-2xl border max-h-[86dvh] sm:max-h-[88vh] flex flex-col animate-in zoom-in-95 fade-in duration-150 ${
                isDark
                  ? 'bg-[#12151C] border-white/15 text-white'
                  : 'bg-white border-[#11140F]/10 text-[#11140F]'
              }`}
            >
              {/* Hero Image + Lineup Gallery in Pop Card */}
              {(() => {
                const modalPhotos = [
                  ...(selectedItem.imageUrl ? [selectedItem.imageUrl] : []),
                  ...(Array.isArray(selectedItem.galleryUrls) ? selectedItem.galleryUrls.filter(Boolean) : []),
                ];
                const activePhoto = modalPhotos[activePhotoIndex] || modalPhotos[0] || '';
                const resolvedActive = activePhoto ? getOptimizedStorageUrl(activePhoto) || activePhoto : '';
                return resolvedActive ? (
                  <div className="shrink-0">
                    <div className="relative w-full h-52 sm:h-64 md:h-72 bg-black/15">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={resolvedActive}
                        alt={selectedItem.title}
                        className="w-full h-full object-cover"
                      />

                      {selectedItem.badge && (
                        <div className="absolute top-3.5 left-3.5 px-2.5 py-1 rounded-full bg-white/95 text-[#11140F] text-xs font-bold shadow-md flex items-center gap-1">
                          {/^\d(\.\d)?$/.test(selectedItem.badge.trim()) && (
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          )}
                          <span>{selectedItem.badge}</span>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedItem(null)}
                        className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center backdrop-blur-xs transition-colors cursor-pointer shadow-md"
                        aria-label="Close popup"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {modalPhotos.length > 1 && (
                      <div
                        className={`flex items-center gap-2 px-4 py-2.5 overflow-x-auto border-b ${
                          isDark ? 'bg-black/30 border-white/10' : 'bg-[#F7F6F3] border-[#11140F]/8'
                        }`}
                      >
                        {modalPhotos.map((photoUrl, pIdx) => {
                          const thumbSrc = getOptimizedStorageUrl(photoUrl) || photoUrl;
                          const isSelected = pIdx === activePhotoIndex;
                          return (
                            <button
                              key={`${photoUrl}-${pIdx}`}
                              type="button"
                              onClick={() => setActivePhotoIndex(pIdx)}
                              className={`w-12 h-12 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                                isSelected
                                  ? 'scale-105 shadow-xs'
                                  : 'opacity-60 hover:opacity-100 border-transparent'
                              }`}
                              style={
                                isSelected
                                  ? { borderColor: accentColor || (isDark ? '#FFFFFF' : '#11140F') }
                                  : undefined
                              }
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={thumbSrc} alt="" className="w-full h-full object-cover" />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-between px-5 pt-4 sm:pt-5 pb-2">
                    {selectedItem.badge ? (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-500 text-xs font-bold inline-flex items-center gap-1">
                        <Tag className="w-3 h-3" />
                        {selectedItem.badge}
                      </span>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedItem(null)}
                      className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                        isDark ? 'hover:bg-white/10 text-white/70' : 'hover:bg-black/5 text-black/60'
                      }`}
                      aria-label="Close popup"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                );
              })()}

              {/* Pop Card Details */}
              <div className="p-5 sm:p-6 pb-6 sm:pb-6 space-y-3 overflow-y-auto">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <h3 className="text-lg sm:text-xl font-extrabold leading-tight">
                      {selectedItem.title}
                    </h3>
                    {selectedItem.subtitle && (
                      <p className={`text-xs sm:text-[13px] font-medium ${isDark ? 'text-white/60' : 'text-[#11140F]/60'}`}>
                        {selectedItem.subtitle}
                      </p>
                    )}
                  </div>
                  {formatPriceDisplay(selectedItem.price, currency) && (
                    <span
                      className="px-3 py-1 rounded-xl font-extrabold text-sm sm:text-base shrink-0"
                      style={{
                        backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F3EEEA',
                        color: isDark ? accentColor || '#34D399' : accentColor || '#2F6B4F',
                      }}
                    >
                      {formatPriceDisplay(selectedItem.price, currency)}
                    </span>
                  )}
                </div>

                {selectedItem.tags && selectedItem.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedItem.tags.map((tag, i) => (
                      <span
                        key={i}
                        className={`text-[11px] px-2 py-0.5 rounded-md border font-semibold ${getTagStyle(tag.tone)}`}
                      >
                        {tag.label}
                      </span>
                    ))}
                  </div>
                )}

                {selectedItem.description && (
                  <p className={`text-xs sm:text-sm leading-relaxed ${isDark ? 'text-white/75' : 'text-[#11140F]/75'}`}>
                    {selectedItem.description}
                  </p>
                )}

                {/* Bottom CTA, Cart & Wishlist Bar */}
                <div className="pt-3 flex flex-wrap items-center gap-2">
                  {enableWishlist && onToggleWishlist && (
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(selectedItem)}
                      className={`py-3 px-3.5 rounded-full border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        wishlistIds.includes(selectedItem.id)
                          ? 'bg-rose-500 text-white border-rose-500'
                          : isDark
                          ? 'border-white/15 text-white/85 hover:bg-white/10'
                          : 'border-[#11140F]/15 text-[#11140F]/80 hover:bg-black/5'
                      }`}
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          wishlistIds.includes(selectedItem.id) ? 'fill-current' : ''
                        }`}
                      />
                      <span className="sr-only sm:not-sr-only">
                        {wishlistIds.includes(selectedItem.id) ? 'Saved' : 'Save'}
                      </span>
                    </button>
                  )}

                  {enableCart && !selectedItem.isSoldOut && onAddToCart && onUpdateCartQty ? (
                    (cartQuantities[selectedItem.id] || 0) > 0 ? (
                      <>
                        <div
                          className="flex items-center rounded-full border p-1 gap-1.5"
                          style={{
                            borderColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(17,20,15,0.15)',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateCartQty(
                                selectedItem.id,
                                (cartQuantities[selectedItem.id] || 1) - 1
                              )
                            }
                            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-sm font-extrabold px-1.5">
                            {cartQuantities[selectedItem.id]}
                          </span>
                          <button
                            type="button"
                            onClick={() => onAddToCart(selectedItem, 1)}
                            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {onOpenCart && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedItem(null);
                              onOpenCart();
                            }}
                            className="flex-1 py-3 px-4 rounded-full font-bold text-xs sm:text-sm text-white flex items-center justify-center gap-2 shadow-md cursor-pointer hover:opacity-90"
                            style={{ backgroundColor: accentColor || (isDark ? '#10B981' : '#11140F') }}
                          >
                            <ShoppingBag className="w-4 h-4" />
                            <span>View Bag &amp; Checkout</span>
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onAddToCart(selectedItem, 1)}
                        className="flex-1 py-3 px-5 rounded-full font-bold text-xs sm:text-sm text-white flex items-center justify-center gap-2 shadow-md cursor-pointer transition-opacity hover:opacity-90"
                        style={{
                          backgroundColor: accentColor || (isDark ? '#10B981' : '#11140F'),
                        }}
                      >
                        <ShoppingBag className="w-4 h-4" />
                        <span>Add to Bag</span>
                      </button>
                    )
                  ) : null}

                  {selectedItem.actionUrl && !selectedItem.isSoldOut ? (
                    <a
                      href={
                        /^https?:\/\//i.test(selectedItem.actionUrl)
                          ? selectedItem.actionUrl
                          : `https://${selectedItem.actionUrl}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${
                        enableCart ? 'px-4' : 'flex-1 px-5'
                      } py-3 rounded-full font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 border transition-opacity hover:opacity-90`}
                      style={{
                        borderColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(17,20,15,0.18)',
                      }}
                    >
                      <span>{selectedItem.actionLabel || 'Details'}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : !enableCart ? (
                    <button
                      type="button"
                      onClick={() => setSelectedItem(null)}
                      className={`flex-1 py-3 px-5 rounded-full font-bold text-xs sm:text-sm cursor-pointer transition-colors ${
                        selectedItem.isSoldOut
                          ? 'bg-red-500/15 text-red-500 border border-red-500/20'
                          : isDark
                          ? 'bg-white text-[#11140F] hover:bg-white/90'
                          : 'bg-[#11140F] text-white hover:bg-[#2A2E25]'
                      }`}
                    >
                      {selectedItem.isSoldOut ? 'Currently Sold Out' : 'Done'}
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
