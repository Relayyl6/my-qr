'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, CheckCircle2, X } from 'lucide-react';

interface GraceStatusPayload {
  active: boolean;
  id?: string;
  fromPlan?: string;
  toPlan?: string;
  reason?: string;
  graceEndsAt?: string | null;
  daysRemaining?: number;
  hoursRemaining?: number;
  interval?: string;
  isPastDue?: boolean;
}

export default function BillingGraceNoticeModal({ userId }: { userId: string }) {
  const [status, setStatus] = useState<GraceStatusPayload | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const todayKey = new Date().toISOString().slice(0, 10);

    fetch('/api/billing/grace-status')
      .then((res) => (res.ok ? res.json() : { active: false }))
      .then((data: GraceStatusPayload) => {
        if (cancelled || !data?.active) return;
        setStatus(data);
        const dismissKey = `dqr_grace_dismissed_${userId}_${data.id}_${todayKey}`;
        let dismissed = false;
        try {
          dismissed = sessionStorage.getItem(dismissKey) === '1';
        } catch {}
        if (!dismissed) {
          setModalOpen(true);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (!status?.active) return null;

  const planId = (status.fromPlan || 'pro').toLowerCase();
  const planName = planId.charAt(0).toUpperCase() + planId.slice(1);
  const days = typeof status.daysRemaining === 'number' ? status.daysRemaining : 0;
  const endDateLabel = status.graceEndsAt
    ? new Date(status.graceEndsAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  const payHref = `/pricing?plan=${encodeURIComponent(planId)}`;
  const annualHref = `/pricing?plan=${encodeURIComponent(planId)}&interval=year`;

  const handleDismiss = () => {
    setModalOpen(false);
    const todayKey = new Date().toISOString().slice(0, 10);
    try {
      sessionStorage.setItem(`dqr_grace_dismissed_${userId}_${status.id}_${todayKey}`, '1');
    } catch {}
  };

  return (
    <>
      {/* Slim persistent reminder strip while modal is closed */}
      {!modalOpen && (
        <div className="bg-amber-500/12 border-b border-amber-500/25 text-amber-950 dark:text-amber-200">
          <div className="max-w-7xl mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="truncate">
                <strong>Payment due:</strong>{' '}
                {days > 0
                  ? `${days} day${days === 1 ? '' : 's'} left before your ${planName} plan moves to Free.`
                  : `Your ${planName} renewal failed — pay now to keep your features.`}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="underline font-medium hover:opacity-80 cursor-pointer"
              >
                Details
              </button>
              <Link
                href={payHref}
                className="rounded-lg bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#09110D] px-2.5 py-1 font-semibold hover:opacity-90"
              >
                Pay &amp; Keep {planName}
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Daily session reminder modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="grace-modal-title"
          className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#11140F]/12 dark:border-white/12 bg-white dark:bg-[#101211] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                </div>
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-amber-700 dark:text-amber-300 font-semibold">
                    Payment Reminder
                  </p>
                  <h2 id="grace-modal-title" className="text-[16px] font-semibold text-[#11140F] dark:text-white leading-snug">
                    {days > 0
                      ? `${days} day${days === 1 ? '' : 's'} left to keep ${planName}`
                      : `Keep your ${planName} plan active`}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Remind me later"
                className="p-1 rounded-lg text-[#11140F]/45 dark:text-white/45 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[13px] leading-relaxed text-[#11140F]/75 dark:text-white/75">
              We couldn&apos;t process your latest {planName} payment
              {endDateLabel ? (
                <>
                  . Please renew before <strong className="text-[#11140F] dark:text-white">{endDateLabel}</strong> to avoid an automatic downgrade to Free.
                </>
              ) : (
                '. Please renew now to keep all your features active.'
              )}
            </p>

            <div className="rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03] p-3.5 space-y-1.5 text-[12px] text-[#11140F]/80 dark:text-white/80">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>Your printed QR codes will <strong>keep redirecting</strong> either way.</span>
              </div>
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>After 10 days unpaid, your account moves to <strong>Free</strong> and extra custom domains, seats, and AI credits freeze.</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>Switch to <strong>Annual billing</strong> to save 20% and lock in your plan for 12 full months.</span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <Link
                href={payHref}
                onClick={handleDismiss}
                className="w-full rounded-xl bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#09110D] py-2.5 px-4 text-[13px] font-semibold hover:opacity-90 transition-opacity inline-flex items-center justify-center gap-1.5"
              >
                <span>Pay &amp; Keep {planName}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href={annualHref}
                onClick={handleDismiss}
                className="w-full rounded-xl border border-[#2F6B4F]/25 dark:border-[#34D399]/30 bg-[#2F6B4F]/8 dark:bg-[#34D399]/10 text-[#2F6B4F] dark:text-[#34D399] py-2.5 px-4 text-[13px] font-semibold hover:opacity-90 transition-opacity inline-flex items-center justify-center"
              >
                Pay Annual &amp; Save 20% (12 months guaranteed)
              </Link>
              <button
                type="button"
                onClick={handleDismiss}
                className="w-full py-1.5 text-[12px] text-[#11140F]/55 dark:text-white/55 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
              >
                Remind me later
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
