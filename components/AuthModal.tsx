'use client';

import { useState, useEffect, useRef } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { signIn, signUp } from '@/app/auth-actions';
import { buildAnonHeaders, clearStoredAnonDevice } from '@/lib/anon/deviceStore';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'login' | 'signup';
  nextUrl?: string | null;
}

function SubmitBtn({ isLogin }: { isLogin: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-xl bg-[#11140F] dark:bg-[#34D399] px-4 py-3 text-[14px] font-semibold text-white dark:text-[#09110D] transition-colors hover:bg-[#2A2E25] dark:hover:bg-[#2EC28A] disabled:opacity-50 cursor-pointer"
    >
      {pending ? (isLogin ? 'Signing in…' : 'Creating account…') : isLogin ? 'Sign in' : 'Create account'}
    </button>
  );
}

export default function AuthModal({ isOpen, onClose, defaultTab = 'login', nextUrl = null }: Props) {
  const [tab, setTab] = useState<'login' | 'signup' | 'forgot'>(defaultTab);
  const [email, setEmail] = useState('');
  const [redirectBanner, setRedirectBanner] = useState<string | null>(null);
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotMsg, setForgotMsg] = useState<string | null>(null);
  const [forgotErr, setForgotErr] = useState<string | null>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  const [loginState, loginAction] = useFormState(signIn, {});
  const [signupState, signupAction] = useFormState(signUp, {});
  const [pendingClaimLinks, setPendingClaimLinks] = useState<
    Array<{ id: string; shortCode: string; destinationUrl: string; label: string | null }>
  >([]);
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  useEffect(() => {
    setTab(defaultTab);
    setRedirectBanner(null);
    setForgotMsg(null);
    setForgotErr(null);
  }, [defaultTab, isOpen]);

  // Auto-route duplicate email signups directly to the Login view with email prefilled & password focused
  useEffect(() => {
    if (
      (signupState.code === 'EMAIL_EXISTS' || signupState.code === 'ACCOUNT_DEACTIVATED') &&
      signupState.email
    ) {
      setEmail(signupState.email);
      setRedirectBanner(
        signupState.code === 'ACCOUNT_DEACTIVATED'
          ? 'This account exists and is currently deactivated. Enter your password to continue.'
          : 'Welcome back — an account with this email already exists. Enter your password to sign in.'
      );
      setTab('login');
      window.setTimeout(() => passwordInputRef.current?.focus(), 60);
    }
  }, [signupState]);

  // Workstream Q5: Explicit Claim Dialog instead of silent claim
  useEffect(() => {
    if (loginState.success || signupState.success) {
      fetch('/api/anon/claim', { cache: 'no-store', headers: buildAnonHeaders() })
        .then((res) => (res.ok ? res.json() : { count: 0, links: [] }))
        .then((data) => {
          if (Array.isArray(data.links) && data.links.length > 0) {
            setPendingClaimLinks(data.links);
          } else if (nextUrl && nextUrl.startsWith('/') && !nextUrl.startsWith('//') && !nextUrl.includes('\\')) {
            onClose();
            window.location.href = nextUrl;
          } else {
            try {
              sessionStorage.setItem('dqr_fresh_login', '1');
            } catch {}
            onClose();
            window.location.href = '/#workspace?section=overview';
          }
        })
        .catch(() => {
          if (nextUrl && nextUrl.startsWith('/') && !nextUrl.startsWith('//') && !nextUrl.includes('\\')) {
            onClose();
            window.location.href = nextUrl;
          } else {
            try {
              sessionStorage.setItem('dqr_fresh_login', '1');
            } catch {}
            onClose();
            window.location.href = '/#workspace?section=overview';
          }
        });
    }
  }, [loginState.success, signupState.success, onClose, nextUrl]);

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotErr(null);
    setForgotMsg(null);
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setForgotErr('Please enter your email address.');
      return;
    }
    setForgotBusy(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setForgotErr(json.detail || json.error || 'Could not send reset link right now.');
        return;
      }
      setForgotMsg(
        json.message || 'If an account matches that email, we have sent a password reset link.'
      );
    } catch {
      setForgotErr('Network error while sending reset link. Please try again.');
    } finally {
      setForgotBusy(false);
    }
  };

  const handleClaimAction = async (keep: boolean) => {
    setClaiming(true);
    setClaimError(null);
    try {
      const res = await fetch('/api/anon/claim', {
        method: keep ? 'POST' : 'DELETE',
        headers: buildAnonHeaders(),
      });
      const data = await res.json().catch(() => ({}));

      if (keep && (!res.ok || (data.claimedCount === 0 && data.remainingUnclaimed > 0))) {
        setClaimError(
          data.error ||
            'Could not save your quick links right now. Please try again or discard them.'
        );
        return;
      }

      clearStoredAnonDevice();
      setPendingClaimLinks([]);
      const safeNext =
        nextUrl && nextUrl.startsWith('/') && !nextUrl.startsWith('//') && !nextUrl.includes('\\')
          ? nextUrl
          : null;
      onClose();

      if (safeNext && typeof window !== 'undefined') {
        window.location.href = safeNext;
        return;
      }

      if (keep && data.claimedCount > 0 && typeof window !== 'undefined') {
        try {
          sessionStorage.setItem(
            'dqr_just_claimed_banner',
            `Saved ${data.claimedCount} quick link${data.claimedCount === 1 ? '' : 's'} to your Short Links.`
          );
          sessionStorage.setItem('dqr_post_claim_section', 'shortener');
        } catch {}
        window.location.href = '/?section=shortener#workspace?section=shortener';
      }
    } catch {
      setClaimError('Network error while saving your quick links. Please try again.');
    } finally {
      setClaiming(false);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeState = tab === 'login' ? loginState : signupState;

  if (pendingClaimLinks.length > 0) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={() => handleClaimAction(true)}
      >
        <div
          className="relative w-full max-w-md rounded-3xl border border-border bg-surface-1 p-6 shadow-2xl space-y-4 text-foreground"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="space-y-1">
            <h3 className="text-xl font-bold tracking-tight">
              Keep your {pendingClaimLinks.length} quick link{pendingClaimLinks.length === 1 ? '' : 's'}?
            </h3>
            <p className="text-xs text-muted-foreground">
              Move them into your account to keep them active permanently, edit destinations, and view analytics.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-surface-2 divide-y divide-border max-h-48 overflow-y-auto">
            {pendingClaimLinks.map((l) => (
              <div key={l.id} className="px-3.5 py-2.5 text-xs">
                <p className="font-mono font-semibold text-foreground truncate">/{l.shortCode}</p>
                <p className="text-muted-foreground truncate">{l.destinationUrl}</p>
              </div>
            ))}
          </div>
          {claimError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400 font-medium">
              {claimError}
            </div>
          )}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={claiming}
              onClick={() => handleClaimAction(false)}
              className="min-h-[44px] px-4 rounded-xl border border-border bg-surface-2 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer disabled:opacity-50"
            >
              Discard
            </button>
            <button
              type="button"
              disabled={claiming}
              onClick={() => handleClaimAction(true)}
              className="min-h-[44px] px-5 rounded-xl bg-brand text-brand-foreground text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              {claiming ? 'Saving…' : 'Keep them'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-3xl border border-[#11140F]/15 dark:border-white/12 bg-white dark:bg-[#101211] p-6 sm:p-7 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200 text-[#11140F] dark:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {tab !== 'forgot' && (
          <div className="flex rounded-2xl bg-[#11140F]/5 dark:bg-white/[0.05] p-1 border border-transparent dark:border-white/[0.06]">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setRedirectBanner(null);
              }}
              className={`flex-1 rounded-xl py-2 text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'login' ? 'bg-white dark:bg-[#1A1E1C] text-[#11140F] dark:text-white shadow-sm' : 'text-[#11140F]/60 dark:text-white/55 hover:text-[#11140F] dark:hover:text-white'
              }`}
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('signup');
                setRedirectBanner(null);
              }}
              className={`flex-1 rounded-xl py-2 text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'signup' ? 'bg-white dark:bg-[#1A1E1C] text-[#11140F] dark:text-white shadow-sm' : 'text-[#11140F]/60 dark:text-white/55 hover:text-[#11140F] dark:hover:text-white'
              }`}
            >
              Create account
            </button>
          </div>
        )}

        <div>
          <h3 className="text-xl font-bold tracking-tight text-[#11140F] dark:text-white">
            {tab === 'login'
              ? 'Welcome back'
              : tab === 'signup'
                ? 'Start your DynamicQR workspace'
                : 'Reset your password'}
          </h3>
          <p className="text-xs text-[#11140F]/55 dark:text-white/55 mt-1">
            {tab === 'login'
              ? 'Sign in to access your personal QR codes.'
              : tab === 'signup'
                ? 'Create a private account to manage your dynamic links.'
                : 'Enter your account email and we will send a single-use reset link.'}
          </p>
        </div>

        {tab === 'forgot' ? (
          <form onSubmit={handleForgotSubmit} className="space-y-3.5">
            {forgotErr && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400 font-medium">
                {forgotErr}
              </div>
            )}
            {forgotMsg && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                {forgotMsg}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-[#11140F]/70 dark:text-white/75 mb-1">
                Email address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@example.com"
                className="w-full rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-black/40 px-3.5 py-2.5 text-sm text-[#11140F] dark:text-white placeholder:text-[#11140F]/30 dark:placeholder:text-white/35 outline-none focus:border-[#34D399]"
              />
            </div>
            <button
              type="submit"
              disabled={forgotBusy}
              className="w-full rounded-xl bg-[#11140F] dark:bg-[#34D399] px-4 py-3 text-[14px] font-semibold text-white dark:text-[#09110D] transition-colors hover:bg-[#2A2E25] dark:hover:bg-[#2EC28A] disabled:opacity-50 cursor-pointer"
            >
              {forgotBusy ? 'Sending reset link…' : 'Send reset link'}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setForgotErr(null);
                setForgotMsg(null);
              }}
              className="w-full text-center text-xs font-medium text-[#2F6B4F] dark:text-[#34D399] hover:underline cursor-pointer"
            >
              ← Back to Log in
            </button>
          </form>
        ) : (
          <>
            {redirectBanner && tab === 'login' && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-300 font-medium">
                {redirectBanner}
              </div>
            )}

            {activeState.message && !(tab === 'login' && redirectBanner) && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400 font-medium">
                {activeState.message}
              </div>
            )}

            <form action={tab === 'login' ? loginAction : signupAction} className="space-y-3.5">
              {tab === 'signup' && (
                <div>
                  <label className="block text-xs font-medium text-[#11140F]/70 dark:text-white/75 mb-1">Name</label>
                  <input
                    type="text"
                    name="name"
                    placeholder="Alex Morgan"
                    className="w-full rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-black/40 px-3.5 py-2.5 text-sm text-[#11140F] dark:text-white placeholder:text-[#11140F]/30 dark:placeholder:text-white/35 outline-none focus:border-[#34D399]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#11140F]/70 dark:text-white/75 mb-1">Email address</label>
                <input
                  type="email"
                  name="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="w-full rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-black/40 px-3.5 py-2.5 text-sm text-[#11140F] dark:text-white placeholder:text-[#11140F]/30 dark:placeholder:text-white/35 outline-none focus:border-[#34D399]"
                />
                {tab === 'signup' && signupState.errors?.email && (
                  <p className="mt-1 text-xs text-rose-500">{signupState.errors.email[0]}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-[#11140F]/70 dark:text-white/75">Password</label>
                  {tab === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setTab('forgot');
                        setForgotErr(null);
                        setForgotMsg(null);
                      }}
                      className="text-[11px] font-medium text-[#2F6B4F] dark:text-[#34D399] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  ref={passwordInputRef}
                  type="password"
                  name="password"
                  required
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-black/40 px-3.5 py-2.5 text-sm text-[#11140F] dark:text-white placeholder:text-[#11140F]/30 dark:placeholder:text-white/35 outline-none focus:border-[#34D399]"
                />
                {tab === 'signup' && signupState.errors?.password && (
                  <p className="mt-1 text-xs text-rose-500">{signupState.errors.password[0]}</p>
                )}
              </div>

              <div className="pt-1">
                <SubmitBtn isLogin={tab === 'login'} />
              </div>
            </form>
          </>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full text-center text-xs text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white transition-colors cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
