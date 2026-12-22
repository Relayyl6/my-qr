'use client';

import { useState, useEffect } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { signIn, signUp } from '@/app/auth-actions';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'login' | 'signup';
}

function SubmitBtn({ isLogin }: { isLogin: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-xl bg-[#11140F] dark:bg-[#34D399] px-4 py-3 text-[14px] font-semibold text-white dark:text-[#09110D] transition-colors hover:bg-[#2A2E25] dark:hover:bg-[#2EC28A] disabled:opacity-50"
    >
      {pending ? (isLogin ? 'Signing in…' : 'Creating account…') : isLogin ? 'Sign in' : 'Create account'}
    </button>
  );
}

export default function AuthModal({ isOpen, onClose, defaultTab = 'login' }: Props) {
  const [tab, setTab] = useState<'login' | 'signup'>(defaultTab);
  const [loginState, loginAction] = useFormState(signIn, {});
  const [signupState, signupAction] = useFormState(signUp, {});

  useEffect(() => {
    setTab(defaultTab);
  }, [defaultTab]);

  useEffect(() => {
    if (loginState.success || signupState.success) {
      fetch('/api/anon/claim', { method: 'POST' })
        .catch(() => {})
        .finally(() => {
          onClose();
        });
    }
  }, [loginState.success, signupState.success, onClose]);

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-3xl border border-[#11140F]/15 dark:border-white/12 bg-white dark:bg-[#101211] p-6 sm:p-7 shadow-2xl space-y-5 animate-in zoom-in-95 duration-200 text-[#11140F] dark:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Tab switcher */}
        <div className="flex rounded-2xl bg-[#11140F]/5 dark:bg-white/[0.05] p-1 border border-transparent dark:border-white/[0.06]">
          <button
            type="button"
            onClick={() => setTab('login')}
            className={`flex-1 rounded-xl py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'login' ? 'bg-white dark:bg-[#1A1E1C] text-[#11140F] dark:text-white shadow-sm' : 'text-[#11140F]/60 dark:text-white/55 hover:text-[#11140F] dark:hover:text-white'
            }`}
          >
            Log in
          </button>
          <button
            type="button"
            onClick={() => setTab('signup')}
            className={`flex-1 rounded-xl py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'signup' ? 'bg-white dark:bg-[#1A1E1C] text-[#11140F] dark:text-white shadow-sm' : 'text-[#11140F]/60 dark:text-white/55 hover:text-[#11140F] dark:hover:text-white'
            }`}
          >
            Create account
          </button>
        </div>

        <div>
          <h3 className="text-xl font-bold tracking-tight text-[#11140F] dark:text-white">
            {tab === 'login' ? 'Welcome back' : 'Start your DynamicQR workspace'}
          </h3>
          <p className="text-xs text-[#11140F]/55 dark:text-white/55 mt-1">
            {tab === 'login'
              ? 'Sign in to access your personal QR codes.'
              : 'Create a private account to manage your dynamic links.'}
          </p>
        </div>

        {activeState.message && (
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
              placeholder="alex@example.com"
              className="w-full rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-black/40 px-3.5 py-2.5 text-sm text-[#11140F] dark:text-white placeholder:text-[#11140F]/30 dark:placeholder:text-white/35 outline-none focus:border-[#34D399]"
            />
            {signupState.errors?.email && (
              <p className="mt-1 text-xs text-rose-500">{signupState.errors.email[0]}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#11140F]/70 dark:text-white/75 mb-1">Password</label>
            <input
              type="password"
              name="password"
              required
              placeholder="••••••••"
              className="w-full rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5] dark:bg-black/40 px-3.5 py-2.5 text-sm text-[#11140F] dark:text-white placeholder:text-[#11140F]/30 dark:placeholder:text-white/35 outline-none focus:border-[#34D399]"
            />
            {signupState.errors?.password && (
              <p className="mt-1 text-xs text-rose-500">{signupState.errors.password[0]}</p>
            )}
          </div>

          <div className="pt-1">
            <SubmitBtn isLogin={tab === 'login'} />
          </div>
        </form>

        <button
          onClick={onClose}
          className="w-full text-center text-xs text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white transition-colors cursor-pointer"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
