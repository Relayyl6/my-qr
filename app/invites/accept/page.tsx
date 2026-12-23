'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, Loader2, ShieldAlert, Users, ArrowRight, LogIn } from 'lucide-react';

type InviteState = 'idle' | 'accepting' | 'accepted' | 'auth_required' | 'error';

function AcceptInviteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = (searchParams.get('token') || '').trim();

  const [state, setState] = useState<InviteState>(token ? 'idle' : 'error');
  const [message, setMessage] = useState<string>(
    token
      ? 'Confirm below to join this DynamicQR workspace.'
      : 'This invite link is missing a valid token.'
  );
  const [workspaceName, setWorkspaceName] = useState<string | null>(null);
  const [assignedRole, setAssignedRole] = useState<string | null>(null);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  const acceptInvite = async () => {
    if (!token) return;
    setState('accepting');
    setMessage('Verifying your invitation…');
    try {
      const res = await fetch('/api/settings/members/invites/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setState('auth_required');
        setMessage('Please sign in with the invited email address to accept this workspace invitation.');
        return;
      }
      if (!res.ok) {
        setState('error');
        setMessage(data.detail || data.error || 'This invitation is invalid, expired, or has already been used.');
        return;
      }
      setWorkspaceName(data.workspace?.name || data.workspaceName || 'the workspace');
      setAssignedRole(data.role || null);
      setState('accepted');
      setMessage('You have joined the workspace.');
      redirectTimerRef.current = setTimeout(() => {
        router.push('/settings?tab=members');
      }, 1800);
    } catch {
      setState('error');
      setMessage('Network error while accepting your invitation. Please try again.');
    }
  };

  useEffect(() => {
    if (!token) {
      setState('error');
      setMessage('This invite link is missing a valid token.');
    }
  }, [token]);

  const signInHref = `/?auth=signin&next=${encodeURIComponent(`/invites/accept?token=${encodeURIComponent(token)}`)}`;

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-surface-1 border border-border p-6 space-y-5 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand/15 border border-brand/25 text-brand flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-mono uppercase tracking-wider text-brand">Workspace Invitation</p>
            <h1 className="text-lg font-bold tracking-tight">Join DynamicQR Workspace</h1>
          </div>
        </div>

        {state === 'accepted' ? (
          <div className="rounded-xl bg-brand/10 border border-brand/30 p-4 space-y-2 text-xs">
            <div className="flex items-center gap-2 text-brand font-semibold text-sm">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Welcome aboard!</span>
            </div>
            <p className="text-foreground leading-relaxed">
              You now have access to <strong>{workspaceName}</strong>
              {assignedRole ? (
                <>
                  {' '}
                  as <span className="font-mono uppercase text-brand font-semibold">{assignedRole}</span>
                </>
              ) : null}
              . Redirecting to workspace members…
            </p>
            <Link
              href="/settings?tab=members"
              className="mt-2 inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-brand text-brand-foreground text-xs font-semibold"
            >
              <span>Go to Members</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : state === 'error' ? (
          <div className="rounded-xl bg-destructive/10 border border-destructive/30 p-4 space-y-2 text-xs">
            <div className="flex items-center gap-2 text-destructive font-semibold text-sm">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Invitation unavailable</span>
            </div>
            <p className="text-foreground leading-relaxed">{message}</p>
            <div className="pt-2 flex flex-wrap gap-2">
              <Link
                href="/settings"
                className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold inline-flex items-center"
              >
                Open Settings
              </Link>
              <Link
                href="/"
                className="h-8 px-3 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center"
              >
                Return Home
              </Link>
            </div>
          </div>
        ) : state === 'auth_required' ? (
          <div className="rounded-xl bg-surface-2 border border-border p-4 space-y-3 text-xs">
            <p className="text-foreground leading-relaxed">{message}</p>
            <Link
              href={signInHref}
              className="w-full h-9 rounded-lg bg-brand text-brand-foreground font-semibold inline-flex items-center justify-center gap-2"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign in to accept</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground leading-relaxed">{message}</p>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={acceptInvite}
                disabled={state === 'accepting' || !token}
                className="flex-1 h-9 px-4 rounded-lg bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {state === 'accepting' ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Joining…</span>
                  </>
                ) : (
                  <>
                    <span>Accept invitation</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
              <Link
                href="/"
                className="h-9 px-4 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-semibold inline-flex items-center justify-center"
              >
                Cancel
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center text-xs text-muted-foreground gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading invitation…</span>
        </div>
      }
    >
      <AcceptInviteContent />
    </Suspense>
  );
}
