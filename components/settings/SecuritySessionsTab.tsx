'use client';

import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { SecurityOverview, SessionEntry, SettingsSection } from './types';

export function SessionsTab({
  sessions,
  setSessions,
  handleRevokeSession,
  setError,
  showToast,
}: {
  sessions: SessionEntry[];
  setSessions: React.Dispatch<React.SetStateAction<SessionEntry[]>>;
  handleRevokeSession: (id: string) => void | Promise<void>;
  setError: (msg: string | null) => void;
  showToast: (msg: string) => void;
}) {
  return (
    <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold">Active Sessions ({sessions.length || 1})</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Every browser or device sign-in is retained separately for 30 days. Signing in on another device keeps this session active.
          </p>
        </div>
        {sessions.some((s) => !s.isCurrent) && (
          <button
            type="button"
            onClick={async () => {
              setError(null);
              try {
                const res = await fetch('/api/settings/sessions', {
                  method: 'DELETE',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ revokeAllOthers: true }),
                });
                const d = await res.json().catch(() => ({}));
                if (!res.ok) {
                  setError(d.detail || d.error || 'Could not revoke other sessions.');
                  return;
                }
                setSessions((prev) => prev.filter((s) => s.isCurrent));
                showToast('All other sessions revoked.');
              } catch {
                setError('Network error while revoking sessions.');
              }
            }}
            className="h-8 px-3 rounded-lg bg-destructive/10 text-destructive border border-destructive/25 text-xs font-semibold cursor-pointer"
          >
            Revoke other sessions
          </button>
        )}
      </div>

      {sessions.length === 0 ? (
        <div className="rounded-lg bg-surface-2 border border-border px-3.5 py-3 text-xs text-muted-foreground">
          Current browser session is active. New sign-ins are recorded automatically with device and timestamp.
        </div>
      ) : (
        <div className="space-y-2">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-2 border border-border px-3.5 py-2.5 text-xs"
            >
              <div>
                <p className="font-semibold text-foreground inline-flex items-center gap-2">
                  <span>{s.deviceLabel}</span>
                  {s.isCurrent && (
                    <span className="px-1.5 py-0.5 rounded bg-brand/15 text-brand text-[9.5px] font-mono uppercase">
                      Current
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Last active {new Date(s.lastActiveAt).toLocaleString()}
                  {s.createdAt ? ` · Signed in ${new Date(s.createdAt).toLocaleDateString()}` : ''}
                  {s.expiresAt ? ` · Expires ${new Date(s.expiresAt).toLocaleDateString()}` : ''}
                  {s.ipHash ? ` · Net ${String(s.ipHash).slice(0, 6)}` : ''}
                </p>
              </div>
              {!s.isCurrent && (
                <button
                  type="button"
                  onClick={() => void handleRevokeSession(s.id)}
                  className="h-7 px-2.5 rounded-lg text-destructive hover:bg-destructive/10 inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function SecurityTab({
  securityOverview,
  setSecurityOverview,
  sessionsCount,
  activeApiKeysCount,
  activeWebhooksCount,
  setSessions,
  selectSection,
  setError,
  showToast,
}: {
  securityOverview: SecurityOverview | null;
  setSecurityOverview: React.Dispatch<React.SetStateAction<SecurityOverview | null>>;
  sessionsCount: number;
  activeApiKeysCount: number;
  activeWebhooksCount: number;
  setSessions: React.Dispatch<React.SetStateAction<SessionEntry[]>>;
  selectSection: (s: SettingsSection) => void;
  setError: (msg: string | null) => void;
  showToast: (msg: string) => void;
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [revokeOthersOnPwChange, setRevokeOthersOnPwChange] = useState(true);
  const [changingPassword, setChangingPassword] = useState(false);

  return (
    <section className="rounded-xl bg-surface-1 border border-border p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold">Security</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Password management, session posture, API keys, and active account protections.
          </p>
        </div>
        <button
          type="button"
          onClick={() => selectSection('sessions')}
          className="h-8 px-3 rounded-lg bg-surface-2 hover:bg-surface-3 border border-border text-xs font-medium cursor-pointer"
        >
          Manage sessions
        </button>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="rounded-lg bg-surface-2 border border-border p-3 space-y-1">
          <p className="text-[10px] font-mono uppercase text-muted-foreground">Password Auth</p>
          <p className="text-xs font-semibold text-brand">Protected (bcrypt)</p>
          <p className="text-[10.5px] text-muted-foreground">HMAC HTTP-only cookies</p>
        </div>
        <div className="rounded-lg bg-surface-2 border border-border p-3 space-y-1">
          <p className="text-[10px] font-mono uppercase text-muted-foreground">2FA / TOTP</p>
          <p className="text-xs font-semibold">
            {securityOverview?.totpEnabled ? (
              <span className="text-brand">Enabled</span>
            ) : (
              <span className="text-muted-foreground">Not enabled</span>
            )}
          </p>
          <p className="text-[10.5px] text-muted-foreground">
            {securityOverview?.totpEnabled ? 'Authenticator verified' : 'Self-serve rollout soon'}
          </p>
        </div>
        <div className="rounded-lg bg-surface-2 border border-border p-3 space-y-1">
          <p className="text-[10px] font-mono uppercase text-muted-foreground">Active Devices</p>
          <p className="text-xs font-semibold tabular-nums">
            {securityOverview?.activeSessions ?? (sessionsCount || 1)} session(s)
          </p>
          <p className="text-[10.5px] text-muted-foreground">
            {securityOverview?.lastLoginAt
              ? `Last login ${new Date(securityOverview.lastLoginAt).toLocaleDateString()}`
              : 'Multi-device retention on'}
          </p>
        </div>
        <div className="rounded-lg bg-surface-2 border border-border p-3 space-y-1">
          <p className="text-[10px] font-mono uppercase text-muted-foreground">Keys &amp; Webhooks</p>
          <p className="text-xs font-semibold tabular-nums">
            {securityOverview?.activeApiKeys ?? activeApiKeysCount} keys ·{' '}
            {securityOverview?.activeWebhooks ?? activeWebhooksCount} hooks
          </p>
          <button
            type="button"
            onClick={() => selectSection('api')}
            className="text-[10.5px] text-brand hover:underline cursor-pointer"
          >
            Review access →
          </button>
        </div>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          if (newPassword.length < 8) {
            setError('New password must be at least 8 characters.');
            return;
          }
          if (newPassword !== confirmPassword) {
            setError('New password and confirmation do not match.');
            return;
          }
          setChangingPassword(true);
          try {
            const res = await fetch('/api/settings/security/password', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                currentPassword,
                newPassword,
                revokeOtherSessions: revokeOthersOnPwChange,
              }),
            });
            const d = await res.json().catch(() => ({}));
            if (!res.ok) {
              setError(d.detail || d.error || 'Could not change password.');
              return;
            }
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
            if (revokeOthersOnPwChange) {
              setSessions((prev) => prev.filter((s) => s.isCurrent));
              setSecurityOverview((prev) => (prev ? { ...prev, activeSessions: 1 } : prev));
            }
            showToast(
              d.revokedSessions
                ? `Password updated and ${d.revokedSessions} other session(s) signed out.`
                : 'Password updated successfully.'
            );
          } catch {
            setError('Network error while changing password.');
          } finally {
            setChangingPassword(false);
          }
        }}
        className="rounded-lg bg-surface-2 border border-border p-3.5 space-y-3"
      >
        <div>
          <h3 className="text-xs font-bold">Change Password</h3>
          <p className="text-[11px] text-muted-foreground">
            Use at least 8 characters with a mix of letters, numbers, or symbols.
          </p>
        </div>
        <div className="grid sm:grid-cols-3 gap-2.5">
          <input
            type="password"
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            className="h-9 rounded-lg bg-surface-1 border border-border px-2.5 text-xs"
          />
          <input
            type="password"
            required
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
            className="h-9 rounded-lg bg-surface-1 border border-border px-2.5 text-xs"
          />
          <input
            type="password"
            required
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm new password"
            className="h-9 rounded-lg bg-surface-1 border border-border px-2.5 text-xs"
          />
        </div>
        {newPassword.length > 0 && (
          <div className="flex items-center gap-2 text-[10.5px] font-mono">
            <div className="flex-1 h-1.5 rounded-full bg-surface-3 overflow-hidden max-w-[180px]">
              <div
                className={`h-full rounded-full transition-all ${
                  newPassword.length >= 12 && /[^A-Za-z0-9]/.test(newPassword)
                    ? 'bg-brand w-full'
                    : newPassword.length >= 8
                      ? 'bg-amber-500 w-2/3'
                      : 'bg-destructive w-1/3'
                }`}
              />
            </div>
            <span className="text-muted-foreground">
              {newPassword.length >= 12 && /[^A-Za-z0-9]/.test(newPassword)
                ? 'Strong'
                : newPassword.length >= 8
                  ? 'Good'
                  : 'Too short'}
            </span>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={revokeOthersOnPwChange}
              onChange={(e) => setRevokeOthersOnPwChange(e.target.checked)}
              className="w-3.5 h-3.5 accent-brand rounded"
            />
            <span>Sign out all other devices after changing password</span>
          </label>
          <button
            type="submit"
            disabled={changingPassword || !currentPassword || !newPassword || !confirmPassword}
            className="h-8 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {changingPassword ? 'Updating…' : 'Update password'}
          </button>
        </div>
      </form>
    </section>
  );
}
