'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Sparkles, ArrowRight, Check } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { shouldShowSiteModal } from '@/lib/modals/shouldShow';

interface ModalConfig {
  enabled: boolean;
  badgeText: string;
  headline: string;
  bodyText: string;
  discountPercent: number;
  discountType?: 'percent' | 'fixed';
  discountValue?: number;
  promoCode: string;
  ctaText: string;
  frequencyDays: number;
  requireEmail?: boolean;
  emailPlaceholder?: string;
  emailButtonText?: string;
  updatedAt?: number;
}

const DEFAULT_MODAL: ModalConfig = {
  enabled: false,
  badgeText: '',
  headline: '',
  bodyText: '',
  discountPercent: 0,
  promoCode: '',
  ctaText: 'Claim Discount',
  frequencyDays: 7,
  requireEmail: false,
  emailPlaceholder: '',
  emailButtonText: 'Get Code',
};

interface EntryPromoModalProps {
  forceOpen?: boolean;
  onClose?: () => void;
}

export default function EntryPromoModal({ forceOpen = false, onClose }: EntryPromoModalProps = {}) {
  const [isOpen, setIsOpen] = useState(forceOpen);
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [config, setConfig] = useState<ModalConfig>(DEFAULT_MODAL);
  const pathname = usePathname();

  useEffect(() => {
    let showTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    if (forceOpen) {
      setIsOpen(true);
      fetch('/api/promo/config', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!cancelled && data?.modal) {
            setConfig({ ...data.modal, enabled: true });
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }

    fetch('/api/promo/config', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const modalCfg: ModalConfig | undefined = data?.modal;
        const hasCopy = Boolean(
          modalCfg?.headline?.trim() || modalCfg?.badgeText?.trim() || modalCfg?.bodyText?.trim()
        );

        let lastDismissedAtMs: number | null = null;
        if (modalCfg) {
          try {
            const promoSignature = `${modalCfg.promoCode || 'none'}_${modalCfg.headline || 'promo'}_${modalCfg.updatedAt || '0'}`;
            const seenKey = `dynamicqr_promo_modal_seen_${promoSignature.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
            const raw = localStorage.getItem(seenKey);
            if (raw) lastDismissedAtMs = Number.parseInt(raw, 10) || null;
          } catch {
            // ignore storage errors
          }
        }

        const eligible = !data?.isPaidUser && shouldShowSiteModal(
          {
            id: modalCfg?.promoCode || 'entry_promo',
            variant: 'promo',
            trigger: { kind: 'delay', ms: 1200 },
            audience: 'all',
            routes: { include: [], exclude: ['/newsletter', '/pricing', '/s/', '/page/'] },
            frequency: { cooldownDays: modalCfg?.frequencyDays || 7, maxPerSession: 1 },
            status: modalCfg?.enabled && hasCopy ? 'active' : 'paused',
            promoActive: Boolean(modalCfg?.enabled),
          },
          {
            pathname: pathname || '/',
            isAuthenticated: Boolean(data?.isAuthenticated),
            isFinePointer: typeof window !== 'undefined' ? window.matchMedia('(pointer: fine)').matches : true,
            timeOnPageMs: 1200,
            scrollDepthPct: 0,
            inputFocusedOrRecentlyTyped: false,
            createdLinkThisSession: false,
            dismissedAnyModalThisSession: false,
            shownThisSessionCount: 0,
            lastDismissedAtMs,
            saveDataEnabled: Boolean((navigator as unknown as { connection?: { saveData?: boolean } })?.connection?.saveData),
            nowMs: Date.now(),
          }
        );

        if (eligible && modalCfg) {
          setConfig(modalCfg);
          showTimer = setTimeout(() => {
            if (!cancelled) setIsOpen(true);
          }, 1200);
        } else {
          setIsOpen(false);
        }
      })
      .catch(() => {
        if (!cancelled) setIsOpen(false);
      });

    return () => {
      cancelled = true;
      if (showTimer) clearTimeout(showTimer);
    };
  }, [pathname, forceOpen]);

  const handleDismiss = () => {
    setIsOpen(false);
    onClose?.();
    if (!forceOpen) {
      try {
        const promoSignature = `${config.promoCode || 'none'}_${config.headline || 'promo'}_${config.updatedAt || '0'}`;
        const seenKey = `dynamicqr_promo_modal_seen_${promoSignature.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
        localStorage.setItem(seenKey, Date.now().toString());
      } catch {
        // ignore storage errors
      }
    }
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setLoading(true);
    try {
      await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, source: 'promo_modal' }),
      });
      setSubmitted(true);
    } catch {
      setSubmitted(true);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !config.enabled || !config.headline?.trim()) return null;

  const pricingTargetUrl = config.promoCode
    ? `/pricing?promo=${encodeURIComponent(config.promoCode)}`
    : '/pricing';

  const discountLabel =
    config.discountType === 'fixed' && (config.discountValue || 0) > 0
      ? `$${config.discountValue} OFF`
      : config.discountPercent > 0
        ? `${config.discountPercent}% OFF`
        : null;

  return (
    <Dialog
      open={isOpen}
      onClose={handleDismiss}
      title={config.headline.trim()}
      size="md"
      mobileSheet
      showCloseButton
    >
      <div className="space-y-5">
        {config.badgeText?.trim() && (
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand/10 border border-brand/25 text-brand font-mono text-[11px] font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            {config.badgeText.trim()}
          </div>
        )}

        {config.bodyText?.trim() && (
          <p className="text-sm text-muted-foreground leading-relaxed">
            {config.bodyText.trim()}
          </p>
        )}

        {config.promoCode?.trim() && (
          <div className="p-3.5 rounded-2xl bg-surface-2 border border-border flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-xs text-muted-foreground block">Promo Code</span>
              <strong className="font-mono text-sm font-bold text-foreground tracking-wider select-all">
                {config.promoCode.trim()}
              </strong>
            </div>
            {discountLabel && (
              <span className="text-xs font-bold bg-brand text-brand-foreground px-2.5 py-1 rounded-lg shrink-0">
                {discountLabel}
              </span>
            )}
          </div>
        )}

        {submitted ? (
          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-brand/10 border border-brand/25 text-brand text-sm font-medium flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>
                Code unlocked! Enter <strong>{config.promoCode}</strong> at checkout.
              </span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              {config.promoCode?.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(config.promoCode);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1800);
                  }}
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-surface-2 hover:bg-surface-3 text-foreground font-semibold text-sm border border-border flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4 text-brand" />
                  <span>{copied ? 'Copied' : `Copy ${config.promoCode}`}</span>
                </button>
              )}
              <Link
                href={pricingTargetUrl}
                onClick={handleDismiss}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-brand text-brand-foreground font-semibold text-sm flex items-center justify-center gap-1.5 hover:opacity-95 transition-opacity"
              >
                <span>Apply at Pricing</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        ) : config.requireEmail ? (
          <form onSubmit={handleSubscribe} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={config.emailPlaceholder?.trim() || 'Enter your email'}
                required
                className="flex-1 min-h-[44px] bg-surface-2 border border-border rounded-xl px-4 text-sm text-foreground placeholder:text-muted-foreground"
              />
              <button
                type="submit"
                disabled={loading}
                className="min-h-[44px] px-5 rounded-xl bg-brand text-brand-foreground font-semibold text-sm hover:opacity-95 transition-opacity flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50 cursor-pointer"
              >
                {loading ? 'Sending...' : (config.emailButtonText?.trim() || 'Get Code')}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        ) : (
          <Link
            href={pricingTargetUrl}
            onClick={handleDismiss}
            className="w-full min-h-[44px] px-5 rounded-xl bg-brand text-brand-foreground font-semibold text-sm hover:opacity-95 transition-opacity flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{config.ctaText?.trim() || 'Claim Discount'}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        )}
      </div>
    </Dialog>
  );
}
