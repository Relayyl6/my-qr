'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Sparkles, ArrowRight, Check, Copy, Lock } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { SiteModalPromoArt, SiteModalTryFreeArt } from '@/components/modals/SiteModalArt';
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
  ctaText: 'Claim Offer',
  frequencyDays: 7,
  requireEmail: false,
  emailPlaceholder: 'you@company.com',
  emailButtonText: 'Get code',
};

interface EntryPromoModalProps {
  forceOpen?: boolean;
  onClose?: () => void;
}

/**
 * Workstream O/D — Two-pane Desktop / Bottom-Sheet Mobile Promo Modal.
 * - Uses unified <Dialog bare mobileSheet size="xl">.
 * - Respects Save-Data, 5s typing suppression, account-scoped dismissal window, and never leaks internal schedule copy.
 */
export default function EntryPromoModal({ forceOpen = false, onClose }: EntryPromoModalProps = {}) {
  const [isOpen, setIsOpen] = useState(forceOpen);
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [config, setConfig] = useState<ModalConfig>(DEFAULT_MODAL);
  const [activeVariant, setActiveVariant] = useState<'promo' | 'try_free'>('promo');
  const [accountKey, setAccountKey] = useState('anon');
  const lastTypedRef = useRef<number>(0);
  const maxScrollPctRef = useRef<number>(0);
  const pathname = usePathname();

  const logModalEvent = (event: 'impression' | 'dismiss' | 'cta_click', variant: 'promo' | 'try_free', code?: string) => {
    if (forceOpen) return;
    fetch('/api/modals/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        modalId: code || variant,
        variant,
        event,
        pathname: pathname || '/',
        promoCode: code || undefined,
      }),
    }).catch(() => {});
  };

  useEffect(() => {
    const onInput = () => {
      lastTypedRef.current = Date.now();
    };
    const onScroll = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.round((window.scrollY / maxScroll) * 100));
      if (pct > maxScrollPctRef.current) maxScrollPctRef.current = pct;
    };
    window.addEventListener('keydown', onInput, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('keydown', onInput);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    let showTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    if (!forceOpen && typeof window !== 'undefined' && window.location.search.includes('noPromo=1')) {
      return;
    }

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
        const userScope = String(data?.userId || 'anon');
        setAccountKey(userScope);
        const hasCopy = Boolean(
          modalCfg?.headline?.trim() || modalCfg?.badgeText?.trim() || modalCfg?.bodyText?.trim()
        );

        let lastDismissedAtMs: number | null = null;
        if (modalCfg) {
          try {
            const sig = `${modalCfg.promoCode || 'none'}_${modalCfg.headline || 'promo'}_${modalCfg.updatedAt || '0'}`
              .replace(/[^a-zA-Z0-9_-]/g, '_');
            const raw = localStorage.getItem(`dqr_modal_dismissed:${userScope}:${sig}`);
            if (raw) lastDismissedAtMs = Number.parseInt(raw, 10) || null;
          } catch {
            // ignore storage errors
          }
        }

        const isAuth = Boolean(data?.user?.loggedIn ?? data?.isAuthenticated);
        const recentlyTyped = Date.now() - lastTypedRef.current < 5_000;
        const eligible = !data?.isPaidUser && shouldShowSiteModal(
          {
            id: modalCfg?.promoCode || 'entry_promo',
            variant: 'promo',
            trigger: { kind: 'delay', ms: 1200 },
            audience: 'all',
            routes: {
              include: [],
              exclude: ['/checkout', '/signup', '/login', '/domains', '/admin', '/pricing', '/newsletter', '/s/', '/page/', '/bio/', '/c/', '/m/', '/p/', '/wrapped/'],
            },
            frequency: { cooldownDays: modalCfg?.frequencyDays || 7, maxPerSession: 1 },
            status: modalCfg?.enabled && hasCopy ? 'active' : 'paused',
            promoActive: Boolean(modalCfg?.enabled),
          },
          {
            pathname: pathname || '/',
            isAuthenticated: isAuth,
            isFinePointer: typeof window !== 'undefined' ? window.matchMedia('(pointer: fine)').matches : true,
            timeOnPageMs: 1200,
            scrollDepthPct: maxScrollPctRef.current,
            inputFocusedOrRecentlyTyped: recentlyTyped,
            createdLinkThisSession: false,
            dismissedAnyModalThisSession: false,
            shownThisSessionCount: 0,
            lastDismissedAtMs,
            saveDataEnabled: Boolean((navigator as unknown as { connection?: { saveData?: boolean } })?.connection?.saveData),
            nowMs: Date.now(),
          }
        );

        if (eligible && modalCfg) {
          setActiveVariant('promo');
          setConfig(modalCfg);
          showTimer = setTimeout(() => {
            if (!cancelled) {
              setIsOpen(true);
              logModalEvent('impression', 'promo', modalCfg.promoCode);
            }
          }, 1200);
        } else if (!isAuth && data?.tryFreeModal?.enabled) {
          setActiveVariant('try_free');
          setConfig({
            ...DEFAULT_MODAL,
            enabled: true,
            badgeText: data.tryFreeModal.badgeText || 'No sign-up needed',
            headline: data.tryFreeModal.headline,
            bodyText: data.tryFreeModal.bodyText,
            ctaText: data.tryFreeModal.ctaText || 'Try it free',
            frequencyDays: data.tryFreeModal.cooldownDays || 7,
          });
          showTimer = setTimeout(() => {
            if (!cancelled) {
              setIsOpen(true);
              logModalEvent('impression', 'try_free');
            }
          }, 1800);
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
    logModalEvent('dismiss', activeVariant, config.promoCode);
    onClose?.();
    if (!forceOpen) {
      try {
        const sig = `${config.promoCode || 'none'}_${config.headline || 'promo'}_${config.updatedAt || '0'}`
          .replace(/[^a-zA-Z0-9_-]/g, '_');
        localStorage.setItem(`dqr_modal_dismissed:${accountKey}:${sig}`, Date.now().toString());
      } catch {
        // ignore storage errors
      }
    }
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/promo/claim-lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), promoCode: config.promoCode || undefined, source: 'promo_modal' }),
      });
      if (res.status === 429) {
        setFormError('Too many requests, try again in a few minutes.');
        return;
      }
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setFormError(d.error || 'Could not send your code right now. Please try again.');
        return;
      }
      logModalEvent('cta_click', activeVariant, config.promoCode);
      setSubmitted(true);
    } catch {
      setFormError('Could not send your code right now. Please try again.');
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
      size="xl"
      bare
      mobileSheet
      className="md:max-w-[880px]"
    >
      <div className="grid grid-cols-1 md:grid-cols-[60fr_40fr] md:min-h-[500px]">
        {/* Mobile banner strip */}
        <div className="md:hidden p-3 pb-0">
          {activeVariant === 'try_free' ? (
            <SiteModalTryFreeArt />
          ) : (
            <SiteModalPromoArt discountLabel={discountLabel} code={config.promoCode?.trim()} />
          )}
        </div>

        {/* Left Copy & CTA Pane */}
        <div className="p-5 sm:p-8 md:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            {config.badgeText?.trim() && (
              <div className="inline-flex items-center gap-2 font-mono text-[13px] font-semibold uppercase tracking-[0.08em] text-brand">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{config.badgeText.trim()}</span>
              </div>
            )}

            <h2 className="text-[26px] leading-[30px] md:text-[32px] md:leading-[38px] font-bold tracking-tight text-foreground">
              {config.headline.trim()}
            </h2>

            {config.bodyText?.trim() && (
              <p className="text-[15px] leading-[24px] md:text-[16px] md:leading-[26px] text-muted-foreground max-w-[42ch]">
                {config.bodyText.trim()}
              </p>
            )}
          </div>

          <div className="space-y-3 mt-auto pt-2">
            {submitted ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-brand/10 border border-brand/25 text-sm font-medium text-foreground flex items-center gap-2">
                  <Check className="w-4 h-4 text-brand shrink-0" />
                  <span>
                    Code sent to <strong>{email}</strong>
                  </span>
                </div>
                {config.promoCode?.trim() && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-2 border border-border px-3.5 py-2">
                    <code className="font-mono text-sm font-bold text-foreground tracking-wider select-all">
                      {config.promoCode.trim()}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(config.promoCode);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                      }}
                      className="min-h-[44px] px-3 rounded-lg bg-surface-3 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-brand" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Code copied' : 'Copy'}</span>
                    </button>
                  </div>
                )}
                <Link
                  href={pricingTargetUrl}
                  onClick={handleDismiss}
                  className="w-full h-12 px-6 rounded-full bg-brand text-brand-foreground font-semibold text-[15px] flex items-center justify-center gap-2 hover:opacity-95 transition-opacity"
                >
                  <span>Use code at checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            ) : config.requireEmail ? (
              <form onSubmit={handleSubscribe} className="space-y-2.5">
                <div className="flex flex-col sm:flex-row gap-3 sm:gap-0">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={config.emailPlaceholder?.trim() || 'you@company.com'}
                    required
                    className="w-full sm:w-auto sm:flex-1 h-[52px] min-h-[52px] py-3 bg-surface-2 border border-border rounded-xl sm:rounded-r-none px-4 text-sm text-foreground placeholder:text-muted-foreground"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="h-[52px] px-6 rounded-xl sm:rounded-l-none bg-brand text-brand-foreground font-semibold text-[15px] hover:opacity-95 transition-opacity flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50 cursor-pointer"
                  >
                    <span>{loading ? 'Sending…' : (config.emailButtonText?.trim() || 'Get code')}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
                {formError && (
                  <p role="alert" aria-live="polite" className="text-[13px] text-destructive">
                    {formError}
                  </p>
                )}
                <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>We&apos;ll email the code. No spam.</span>
                </p>
              </form>
            ) : (
              <Link
                href={pricingTargetUrl}
                onClick={handleDismiss}
                className="w-full sm:w-auto sm:min-w-[220px] h-12 px-6 rounded-full bg-brand text-brand-foreground font-semibold text-[15px] hover:opacity-95 transition-opacity inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{config.ctaText?.trim() || (discountLabel ? `Claim ${discountLabel}` : 'Claim Offer')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>

        {/* Right Art Pane (Desktop) */}
        <div className="hidden md:block p-3">
          <SiteModalPromoArt discountLabel={discountLabel} code={config.promoCode?.trim()} />
        </div>
      </div>
    </Dialog>
  );
}
