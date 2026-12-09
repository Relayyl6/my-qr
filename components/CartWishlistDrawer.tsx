'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ShoppingBag,
  Heart,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  ArrowLeft,
  MessageCircle,
  CheckCircle2,
  Copy,
  Check,
  Loader2,
  MapPin,
  Store,
  Sparkles,
  Mail,
} from 'lucide-react';
import { getOptimizedStorageUrl } from '@/lib/media';
import type { ShowcaseItem } from './ShowcaseCardGrid';
import type { StoreOrderRecord } from '@/lib/catalog/orders';

export interface CartEntry {
  item: ShowcaseItem;
  qty: number;
}

export function parsePriceNumber(priceStr?: string): number | null {
  if (!priceStr) return null;
  const trimmed = priceStr.trim();
  if (!trimmed) return null;
  const match = trimmed.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) ? num : null;
}

export function formatCurrencyAmount(amount: number, currency = '$'): string {
  const hasFraction = Math.abs(amount - Math.round(amount)) > 0.001;
  const formatted = amount.toLocaleString(undefined, {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return `${currency}${formatted}`;
}

export function sanitizeWhatsappDigits(raw?: string): string {
  const cleaned = (raw || '').trim();
  if (!cleaned) return '';
  if (/wa\.me\/(\d+)/i.test(cleaned)) {
    return cleaned.match(/wa\.me\/(\d+)/i)?.[1] || '';
  }
  return cleaned.replace(/[^\d]/g, '');
}

interface CartWishlistDrawerProps {
  isOpen: boolean;
  initialTab?: 'cart' | 'wishlist';
  onClose: () => void;
  itemId?: string;
  slug?: string;
  businessTitle: string;
  currency: string;
  isDark: boolean;
  surfaceBg: string;
  surfaceBorder: string;
  pageText: string;
  accentColor: string;
  enableCart: boolean;
  enableWishlist: boolean;
  whatsappNumber: string;
  orderEmailEnabled: boolean;
  cart: CartEntry[];
  wishlist: ShowcaseItem[];
  onUpdateQty: (itemId: string, qty: number) => void;
  onRemoveCart: (itemId: string) => void;
  onClearCart: () => void;
  onMoveWishlistToCart: (item: ShowcaseItem) => void;
  onRemoveWishlist: (itemId: string) => void;
  onMoveAllWishlistToCart: () => void;
  onOrderCreated?: (order: StoreOrderRecord) => void;
}

export default function CartWishlistDrawer({
  isOpen,
  initialTab = 'cart',
  onClose,
  itemId,
  slug,
  businessTitle,
  currency,
  isDark,
  surfaceBg,
  surfaceBorder,
  pageText,
  accentColor,
  enableCart,
  enableWishlist,
  whatsappNumber,
  orderEmailEnabled,
  cart,
  wishlist,
  onUpdateQty,
  onRemoveCart,
  onClearCart,
  onMoveWishlistToCart,
  onRemoveWishlist,
  onMoveAllWishlistToCart,
  onOrderCreated,
}: CartWishlistDrawerProps) {
  const [mounted, setMounted] = useState(false);
  const [rendered, setRendered] = useState(false);
  const [entered, setEntered] = useState(false);
  const [activeTab, setActiveTab] = useState<'cart' | 'wishlist'>(initialTab);
  const [step, setStep] = useState<'bag' | 'checkout' | 'success'>('bag');
  const onCloseRef = useRef(onClose);
  const prevOpenRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [fulfillmentType, setFulfillmentType] = useState<'delivery' | 'pickup'>('delivery');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    orderId: string;
    itineraryText: string;
    whatsappUrl: string | null;
    emailSent: boolean;
  } | null>(null);
  const [copiedItinerary, setCopiedItinerary] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = isOpen;

    if (isOpen) {
      if (!wasOpen) {
        setActiveTab(initialTab);
        setStep((prev) => (prev === 'success' ? 'bag' : prev));
        setError(null);
      }
      setRendered(true);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setEntered(true));
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
      };
    } else {
      setEntered(false);
      const timer = setTimeout(() => setRendered(false), 280);
      return () => clearTimeout(timer);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    const prevPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  const totals = useMemo(() => {
    let numericSum = 0;
    let totalUnits = 0;
    let hasUnpriced = false;

    cart.forEach((entry) => {
      totalUnits += entry.qty;
      const unit = parsePriceNumber(entry.item.price);
      if (unit === null) {
        hasUnpriced = true;
      } else {
        numericSum += unit * entry.qty;
      }
    });

    const formattedTotal =
      numericSum > 0
        ? formatCurrencyAmount(numericSum, currency) + (hasUnpriced ? ' + custom quote' : '')
        : hasUnpriced
        ? 'Quote on Request'
        : formatCurrencyAmount(0, currency);

    return { numericSum, totalUnits, hasUnpriced, formattedTotal };
  }, [cart, currency]);

  if (!mounted || !rendered) return null;

  const waDigits = sanitizeWhatsappDigits(whatsappNumber);

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;

    if (!customerName.trim() || !customerPhone.trim()) {
      setError('Please enter your name and WhatsApp / phone number.');
      return;
    }
    if (fulfillmentType === 'delivery' && !deliveryAddress.trim()) {
      setError('Please provide your delivery address (or switch to Store Pickup).');
      return;
    }

    setSubmitting(true);
    setError(null);

    const itemizedPayload = cart.map((entry) => {
      const unit = parsePriceNumber(entry.item.price);
      const lineTotalFormatted =
        unit !== null
          ? formatCurrencyAmount(unit * entry.qty, currency)
          : entry.item.price || 'Quote';
      return {
        id: entry.item.id,
        title: entry.item.title,
        subtitle: entry.item.subtitle || '',
        description: entry.item.description || '',
        price: entry.item.price || '',
        imageUrl: entry.item.imageUrl || '',
        qty: entry.qty,
        lineTotalFormatted,
      };
    });

    let orderId = `ORD-${Date.now().toString(36).toUpperCase()}`;
    let serverOrderUrl = '';
    let emailSent = false;

    try {
      if (itemId) {
        const res = await fetch(`/api/menu/${itemId}/order`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerName: customerName.trim(),
            customerPhone: customerPhone.trim(),
            customerEmail: customerEmail.trim(),
            fulfillmentType,
            deliveryAddress: deliveryAddress.trim(),
            notes: notes.trim(),
            currency,
            formattedTotal: totals.formattedTotal,
            items: itemizedPayload,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json.error || 'Could not submit order');
        }
        if (json.orderId) orderId = json.orderId;
        if (typeof json.orderUrl === 'string') serverOrderUrl = json.orderUrl;
        if (json.order && onOrderCreated) onOrderCreated(json.order);
        emailSent = Boolean(json.emailSent);
      }
    } catch (err: any) {
      setError(err?.message || 'Could not process checkout. Please try again.');
      setSubmitting(false);
      return;
    }

    const storeLink =
      typeof window !== 'undefined'
        ? `${window.location.origin}/m/${slug || ''}`
        : '';
    const directOrderLink =
      serverOrderUrl ||
      (storeLink && slug ? `${storeLink}/${orderId}` : storeLink);

    const itemLines = itemizedPayload
      .map((it, idx) => {
        const detail = [it.subtitle, it.description && it.description !== it.subtitle ? it.description : '']
          .filter(Boolean)
          .join(' — ');
        return `${idx + 1}. *${it.title}* ×${it.qty} (${it.lineTotalFormatted})${
          detail ? `\n   _${detail}_` : ''
        }`;
      })
      .join('\n\n');

    const itineraryText = [
      `*NEW ORDER — ${businessTitle}*`,
      `Order Ref: ${orderId}`,
      ``,
      `*ITEMS (${totals.totalUnits}):*`,
      itemLines,
      ``,
      `*TOTAL: ${totals.formattedTotal}*`,
      ``,
      `*CUSTOMER DETAILS:*`,
      `• Name: ${customerName.trim()}`,
      `• Phone: ${customerPhone.trim()}`,
      customerEmail.trim() ? `• Email: ${customerEmail.trim()}` : '',
      `• Fulfillment: ${fulfillmentType === 'pickup' ? 'Store Pickup' : 'Delivery'}`,
      fulfillmentType === 'delivery' && deliveryAddress.trim()
        ? `• Delivery Address: ${deliveryAddress.trim()}`
        : '',
      notes.trim() ? `• Notes / Specs: ${notes.trim()}` : '',
      directOrderLink ? `\nOrder Link: ${directOrderLink}` : '',
    ]
      .filter((line) => line !== undefined)
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n');

    const whatsappUrl = waDigits
      ? `https://wa.me/${waDigits}?text=${encodeURIComponent(itineraryText)}`
      : null;

    setReceipt({
      orderId,
      itineraryText,
      whatsappUrl,
      emailSent,
    });
    setStep('success');
    onClearCart();
    setSubmitting(false);

    if (whatsappUrl && typeof window !== 'undefined') {
      window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return createPortal(
    <div
      onClick={() => onCloseRef.current()}
      role="dialog"
      aria-modal="true"
      aria-label="Wishlist and Shopping Bag"
      style={{
        position: 'fixed',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        transition: 'background-color 260ms ease, opacity 260ms ease',
      }}
      className={`z-[9999] flex justify-start backdrop-blur-xs ${
        entered ? 'bg-black/65 opacity-100' : 'bg-black/0 opacity-0 pointer-events-none'
      }`}
    >
      {/* Left-Sliding Drawer (GPU-accelerated smooth cubic-bezier slide) */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: surfaceBg,
          color: pageText,
          borderColor: surfaceBorder,
          transform: entered ? 'translate3d(0, 0, 0)' : 'translate3d(-104%, 0, 0)',
          transition: 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="w-[92vw] max-w-md h-full border-r shadow-2xl flex flex-col rounded-r-3xl overflow-hidden will-change-transform"
      >
        {/* Top Header */}
        <div
          className="px-5 pt-5 pb-3.5 border-b flex items-center justify-between gap-3 shrink-0"
          style={{ borderColor: surfaceBorder }}
        >
          <div className="min-w-0">
            <h3 className="text-base font-extrabold tracking-tight truncate">{businessTitle}</h3>
            <p className="text-[11px] opacity-60 truncate">
              {step === 'checkout'
                ? 'Complete Order & Send Itinerary'
                : step === 'success'
                ? 'Order Itinerary Ready'
                : 'Wishlist & Order Bag'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onCloseRef.current()}
            className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
              isDark ? 'bg-white/10 hover:bg-white/20' : 'bg-black/5 hover:bg-black/10'
            }`}
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs (only in main browsing step) */}
        {step === 'bag' && enableCart && enableWishlist && (
          <div className="px-5 pt-3 pb-1 shrink-0">
            <div
              className="grid grid-cols-2 gap-1 p-1 rounded-full border text-xs font-semibold"
              style={{ borderColor: surfaceBorder }}
            >
              <button
                type="button"
                onClick={() => setActiveTab('cart')}
                className="py-1.5 px-3 rounded-full flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                style={
                  activeTab === 'cart'
                    ? { backgroundColor: accentColor, color: '#FFFFFF' }
                    : { opacity: 0.7 }
                }
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Order Bag ({totals.totalUnits})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('wishlist')}
                className="py-1.5 px-3 rounded-full flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                style={
                  activeTab === 'wishlist'
                    ? { backgroundColor: accentColor, color: '#FFFFFF' }
                    : { opacity: 0.7 }
                }
              >
                <Heart className="w-3.5 h-3.5" />
                <span>Wishlist ({wishlist.length})</span>
              </button>
            </div>
          </div>
        )}

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
          {/* SUCCESS SCREEN */}
          {step === 'success' && receipt ? (
            <div className="space-y-4 py-2">
              <div
                className="p-4 rounded-3xl border space-y-2 text-center"
                style={{ borderColor: surfaceBorder }}
              >
                <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-base font-extrabold">Order Logged ({receipt.orderId})</h4>
                <p className="text-xs opacity-70 leading-relaxed">
                  {receipt.whatsappUrl
                    ? 'Your itemized order has been prepared for WhatsApp. Tap below if WhatsApp did not open automatically.'
                    : 'Your itemized order has been submitted cleanly.'}
                </p>
                {receipt.emailSent && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-500 text-[11px] font-semibold">
                    <Mail className="w-3.5 h-3.5" />
                    <span>Email notification dispatched</span>
                  </div>
                )}
              </div>

              {receipt.whatsappUrl && (
                <a
                  href={receipt.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-4 rounded-full bg-[#25D366] hover:opacity-95 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Open in WhatsApp</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(receipt.itineraryText).catch(() => {});
                  setCopiedItinerary(true);
                  setTimeout(() => setCopiedItinerary(false), 2000);
                }}
                className="w-full py-2.5 px-4 rounded-full border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ borderColor: surfaceBorder }}
              >
                {copiedItinerary ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedItinerary ? 'Itinerary Copied' : 'Copy Full Order Itinerary'}</span>
              </button>

              <pre
                className="p-3.5 rounded-2xl border text-[11px] font-mono whitespace-pre-wrap leading-relaxed opacity-80"
                style={{ borderColor: surfaceBorder }}
              >
                {receipt.itineraryText}
              </pre>
            </div>
          ) : activeTab === 'wishlist' && enableWishlist && step === 'bag' ? (
            /* WISHLIST TAB */
            wishlist.length === 0 ? (
              <div className="py-14 text-center space-y-3">
                <Heart className="w-9 h-9 mx-auto opacity-25" />
                <div className="text-sm font-bold">Your Wishlist is Empty</div>
                <p className="text-xs opacity-60 max-w-xs mx-auto">
                  Tap the heart icon on any piece or item to save your favorites here while browsing.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {wishlist.length > 1 && enableCart && (
                  <button
                    type="button"
                    onClick={() => {
                      onMoveAllWishlistToCart();
                      setActiveTab('cart');
                    }}
                    className="w-full py-2 px-3 rounded-full border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
                    style={{ borderColor: surfaceBorder }}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Move All ({wishlist.length}) to Order Bag</span>
                  </button>
                )}

                {wishlist.map((item) => {
                  const thumb = item.imageUrl ? getOptimizedStorageUrl(item.imageUrl) || item.imageUrl : '';
                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-2xl border flex items-start gap-3"
                      style={{ borderColor: surfaceBorder }}
                    >
                      <div
                        className={`w-16 h-16 rounded-xl overflow-hidden shrink-0 flex items-center justify-center ${
                          isDark ? 'bg-white/5' : 'bg-black/5'
                        }`}
                      >
                        {thumb ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={thumb} alt={item.title} className="w-full h-full object-cover" />
                        ) : (
                          <Sparkles className="w-4 h-4 opacity-30" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-xs font-bold leading-snug">{item.title}</h4>
                          {item.price && (
                            <span className="text-xs font-extrabold font-mono shrink-0" style={{ color: accentColor }}>
                              {item.price}
                            </span>
                          )}
                        </div>
                        {(item.subtitle || item.description) && (
                          <p className="text-[11px] opacity-65 line-clamp-2">
                            {item.subtitle || item.description}
                          </p>
                        )}
                        <div className="pt-1 flex items-center gap-2">
                          {enableCart && !item.isSoldOut && (
                            <button
                              type="button"
                              onClick={() => {
                                onMoveWishlistToCart(item);
                                setActiveTab('cart');
                              }}
                              className="px-3 py-1 rounded-full text-[11px] font-bold text-white cursor-pointer"
                              style={{ backgroundColor: accentColor }}
                            >
                              + Move to Bag
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onRemoveWishlist(item.id)}
                            className="p-1 rounded-full opacity-50 hover:opacity-100 hover:text-rose-500 cursor-pointer"
                            title="Remove from wishlist"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : step === 'checkout' ? (
            /* CHECKOUT FORM */
            <form id="catalog-checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  setStep('bag');
                  setError(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold opacity-70 hover:opacity-100 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Bag ({totals.totalUnits} items • {totals.formattedTotal})</span>
              </button>

              <div
                className="p-3.5 rounded-2xl border space-y-2"
                style={{ borderColor: surfaceBorder }}
              >
                <span className="text-[10.5px] font-mono uppercase tracking-wider opacity-60 block">
                  Order Summary ({totals.totalUnits} {totals.totalUnits === 1 ? 'item' : 'items'})
                </span>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {cart.map((entry) => {
                    const unit = parsePriceNumber(entry.item.price);
                    const sub = unit !== null ? formatCurrencyAmount(unit * entry.qty, currency) : entry.item.price || 'Quote';
                    return (
                      <div key={entry.item.id} className="text-xs flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-semibold">{entry.qty}× {entry.item.title}</span>
                          {entry.item.subtitle && (
                            <p className="text-[10.5px] opacity-60 truncate">{entry.item.subtitle}</p>
                          )}
                        </div>
                        <span className="font-mono font-bold shrink-0">{sub}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="pt-2 border-t flex items-center justify-between text-xs font-extrabold" style={{ borderColor: surfaceBorder }}>
                  <span>Order Total</span>
                  <span style={{ color: accentColor }}>{totals.formattedTotal}</span>
                </div>
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold opacity-80 block">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Tunde Adebayo"
                    className="w-full px-3.5 py-2.5 text-xs rounded-2xl border bg-transparent outline-none"
                    style={{ borderColor: surfaceBorder }}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold opacity-80 block">Phone / WhatsApp Number *</label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="e.g. +234 801 234 5678"
                    className="w-full px-3.5 py-2.5 text-xs rounded-2xl border bg-transparent outline-none"
                    style={{ borderColor: surfaceBorder }}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold opacity-80 block">Email Address (optional)</label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 text-xs rounded-2xl border bg-transparent outline-none"
                    style={{ borderColor: surfaceBorder }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold opacity-80 block">Fulfillment</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFulfillmentType('delivery')}
                      className="py-2 px-3 rounded-full border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      style={
                        fulfillmentType === 'delivery'
                          ? { backgroundColor: accentColor, color: '#FFFFFF', borderColor: accentColor }
                          : { borderColor: surfaceBorder, opacity: 0.75 }
                      }
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>Delivery</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFulfillmentType('pickup')}
                      className="py-2 px-3 rounded-full border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      style={
                        fulfillmentType === 'pickup'
                          ? { backgroundColor: accentColor, color: '#FFFFFF', borderColor: accentColor }
                          : { borderColor: surfaceBorder, opacity: 0.75 }
                      }
                    >
                      <Store className="w-3.5 h-3.5" />
                      <span>Pickup</span>
                    </button>
                  </div>
                </div>

                {fulfillmentType === 'delivery' && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold opacity-80 block">Delivery Address *</label>
                    <input
                      type="text"
                      required
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Street address, city, landmark"
                      className="w-full px-3.5 py-2.5 text-xs rounded-2xl border bg-transparent outline-none"
                      style={{ borderColor: surfaceBorder }}
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold opacity-80 block">
                    Order Notes / Custom Specs (size, engraving, instructions)
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Any size preferences, customizations, or delivery timing..."
                    className="w-full px-3.5 py-2 text-xs rounded-2xl border bg-transparent outline-none resize-none"
                    style={{ borderColor: surfaceBorder }}
                  />
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-500 text-xs font-medium">
                  {error}
                </div>
              )}

              {!waDigits && (
                <p className="text-[11px] opacity-65 bg-amber-500/10 border border-amber-500/20 rounded-2xl p-2.5">
                  Tip for store owner: Add your WhatsApp number in Customize &rarr; Cart &amp; Order so checkout opens directly in your WhatsApp chat.
                </p>
              )}
            </form>
          ) : (
            /* CART BAG TAB */
            cart.length === 0 ? (
              <div className="py-14 text-center space-y-3">
                <ShoppingBag className="w-9 h-9 mx-auto opacity-25" />
                <div className="text-sm font-bold">Your Order Bag is Empty</div>
                <p className="text-xs opacity-60 max-w-xs mx-auto">
                  Tap the + button on any item or product card to build your order itinerary and total.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {cart.map(({ item, qty }) => {
                  const thumb = item.imageUrl ? getOptimizedStorageUrl(item.imageUrl) || item.imageUrl : '';
                  const unitPrice = parsePriceNumber(item.price);
                  const lineTotal =
                    unitPrice !== null
                      ? formatCurrencyAmount(unitPrice * qty, currency)
                      : item.price || 'Quote';

                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-3xl border flex items-start gap-3"
                      style={{ borderColor: surfaceBorder }}
                    >
                      <div
                        className={`w-16 h-16 rounded-2xl overflow-hidden shrink-0 flex items-center justify-center ${
                          isDark ? 'bg-white/5' : 'bg-black/5'
                        }`}
                      >
                        {thumb ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={thumb} alt={item.title} className="w-full h-full object-cover" />
                        ) : (
                          <Sparkles className="w-4 h-4 opacity-30" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-xs sm:text-[13px] font-bold leading-snug">{item.title}</h4>
                          <span className="text-xs font-extrabold font-mono shrink-0" style={{ color: accentColor }}>
                            {lineTotal}
                          </span>
                        </div>

                        {item.subtitle && (
                          <p className="text-[11px] font-medium opacity-75">{item.subtitle}</p>
                        )}
                        {item.description && item.description !== item.subtitle && (
                          <p className="text-[11px] opacity-60 leading-snug line-clamp-2">
                            {item.description}
                          </p>
                        )}

                        <div className="pt-1.5 flex items-center justify-between gap-2">
                          <div
                            className="inline-flex items-center rounded-full border p-0.5 gap-1"
                            style={{ borderColor: surfaceBorder }}
                          >
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.id, qty - 1)}
                              className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-bold px-1.5 min-w-[20px] text-center">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.id, qty + 1)}
                              className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemoveCart(item.id)}
                            className="p-1.5 rounded-full opacity-50 hover:opacity-100 hover:text-rose-500 cursor-pointer"
                            title="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}
        </div>

        {/* Sticky Drawer Footer (Cart Totals + Checkout Button) */}
        {step !== 'success' && activeTab === 'cart' && cart.length > 0 && (
          <div
            className="px-5 py-4 border-t space-y-3 shrink-0"
            style={{ borderColor: surfaceBorder }}
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] opacity-60 block">
                  Estimated Total ({totals.totalUnits} {totals.totalUnits === 1 ? 'item' : 'items'})
                </span>
                {orderEmailEnabled && (
                  <span className="text-[10px] opacity-55 inline-flex items-center gap-1">
                    <Mail className="w-3 h-3" />
                    <span>Also notifies via Email</span>
                  </span>
                )}
              </div>
              <span className="text-lg font-extrabold tracking-tight" style={{ color: accentColor }}>
                {totals.formattedTotal}
              </span>
            </div>

            {step === 'bag' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full py-3 px-5 rounded-full font-bold text-xs sm:text-sm text-white flex items-center justify-center gap-2 shadow-md cursor-pointer hover:opacity-95 transition-opacity"
                style={{ backgroundColor: accentColor }}
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                form="catalog-checkout-form"
                disabled={submitting}
                className="w-full py-3 px-5 rounded-full font-bold text-xs sm:text-sm text-white flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-60 hover:opacity-95 transition-opacity"
                style={{ backgroundColor: waDigits ? '#16A34A' : accentColor }}
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Preparing Order...</span>
                  </>
                ) : (
                  <>
                    <MessageCircle className="w-4 h-4" />
                    <span>
                      {waDigits
                        ? 'Send Order via WhatsApp'
                        : 'Place Order & Get Itinerary'}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
