'use client';

import React, { useState } from 'react';
import { Check, Copy, ShieldCheck, Trash2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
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

  const [totpSetup, setTotpSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [totpBusy, setTotpBusy] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedRecovery, setCopiedRecovery] = useState(false);
  const [disableOpen, setDisableOpen] = useState(false);
  const [disablePassword, setDisablePassword] = useState('');
  const [disableCode, setDisableCode] = useState('');

  const handleStartTotp = async () => {
    setTotpBusy(true);
    setError(null);
    setRecoveryCodes(null);
    try {
      const res = await fetch('/api/settings/security/totp', { method: 'POST' });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(d.detail || d.error || 'Could not start 2FA setup.');
        return;
      }
      setTotpSetup({ secret: d.secret, otpauthUri: d.otpauthUri });
      setTotpCode('');
    } catch {
      setError('Network error while starting 2FA setup.');
    } finally {
      setTotpBusy(false);
    }
  };

  const handleVerifyTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    setTotpBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/settings/security/totp', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: totpCode.trim() }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(d.detail || d.error || 'Invalid verification code.');
        return;
      }
      setTotpSetup(null);
      setTotpCode('');
      setRecoveryCodes(Array.isArray(d.recoveryCodes) ? d.recoveryCodes : null);
      setSecurityOverview((prev) =>
        prev
          ? {
              ...prev,
              totpEnabled: true,
              recoveryCodesRemaining: d.recoveryCodesRemaining ?? 8,
            }
          : {
              totpEnabled: true,
              recoveryCodesRemaining: d.recoveryCodesRemaining ?? 8,
              activeSessions: sessionsCount || 1,
              activeApiKeys: activeApiKeysCount,
              activeWebhooks: activeWebhooksCount,
              lastLoginAt: null,
              accountCreatedAt: null,
            }
      );
      showToast('Two-factor authentication enabled. Save your recovery codes.');
    } catch {
      setError('Network error while verifying 2FA code.');
    } finally {
      setTotpBusy(false);
    }
  };

  const handleDisableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    setTotpBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/settings/security/totp', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(disablePassword ? { password: disablePassword } : {}),
          ...(disableCode.trim() ? { code: disableCode.trim() } : {}),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(d.detail || d.error || 'Could not disable 2FA.');
        return;
      }
      setDisableOpen(false);
      setDisablePassword('');
      setDisableCode('');
      setRecoveryCodes(null);
      setSecurityOverview((prev) => (prev ? { ...prev, totpEnabled: false, recoveryCodesRemaining: 0 } : prev));
      showToast('Two-factor authentication disabled.');
    } catch {
      setError('Network error while disabling 2FA.');
    } finally {
      setTotpBusy(false);
    }
  };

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
            {securityOverview?.totpEnabled
              ? `${securityOverview.recoveryCodesRemaining ?? 0} recovery code(s) left`
              : 'Ready to configure'}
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

      <div className="rounded-lg bg-surface-2 border border-border p-3.5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-brand" />
              <span>Two-Factor Authentication (TOTP)</span>
            </h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Protect your account with an authenticator app (Google Authenticator, 1Password, Authy) and 8 single-use recovery codes.
            </p>
          </div>
          {securityOverview?.totpEnabled ? (
            <button
              type="button"
              disabled={totpBusy}
              onClick={() => setDisableOpen((v) => !v)}
              className="h-8 px-3 rounded-lg border border-destructive/30 bg-destructive/10 text-destructive text-xs font-semibold hover:bg-destructive/15 cursor-pointer disabled:opacity-50"
            >
              {disableOpen ? 'Cancel' : 'Disable 2FA'}
            </button>
          ) : !totpSetup ? (
            <button
              type="button"
              disabled={totpBusy}
              onClick={handleStartTotp}
              className="h-8 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              {totpBusy ? 'Preparing…' : 'Enable 2FA'}
            </button>
          ) : null}
        </div>

        {totpSetup && !securityOverview?.totpEnabled && (
          <form onSubmit={handleVerifyTotp} className="rounded-lg bg-surface-1 border border-border p-3.5 grid sm:grid-cols-[auto_minmax(0,1fr)] gap-4 items-center">
            <div className="bg-white p-2.5 rounded-lg border border-border inline-flex items-center justify-center mx-auto sm:mx-0">
              <QRCodeSVG value={totpSetup.otpauthUri} size={132} level="M" />
            </div>
            <div className="space-y-2.5 min-w-0">
              <p className="text-xs font-semibold text-foreground">
                1. Scan this QR code in your authenticator app
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 min-w-0 truncate rounded-md bg-surface-2 border border-border px-2.5 py-1.5 font-mono text-[11px] select-all">
                  {totpSetup.secret}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(totpSetup.secret).then(() => {
                      setCopiedSecret(true);
                      window.setTimeout(() => setCopiedSecret(false), 1800);
                    }).catch(() => {});
                  }}
                  className="h-7 px-2.5 rounded-md border border-border bg-surface-2 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {copiedSecret ? <Check className="w-3 h-3 text-brand" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedSecret ? 'Copied' : 'Key'}</span>
                </button>
              </div>
              <p className="text-xs font-semibold text-foreground pt-1">
                2. Enter the 6-digit code to activate
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="w-32 h-9 rounded-lg bg-surface-2 border border-border px-3 font-mono text-sm tracking-widest text-center"
                />
                <button
                  type="submit"
                  disabled={totpBusy || totpCode.length !== 6}
                  className="h-9 px-3.5 rounded-lg bg-brand text-brand-foreground text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {totpBusy ? 'Verifying…' : 'Verify & Enable'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTotpSetup(null);
                    setTotpCode('');
                  }}
                  className="h-9 px-3 rounded-lg border border-border bg-surface-2 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </form>
        )}

        {recoveryCodes && recoveryCodes.length > 0 && (
          <div className="rounded-lg bg-brand/10 border border-brand/30 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-brand">Save your recovery codes (shown once)</p>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(recoveryCodes.join('\n')).then(() => {
                    setCopiedRecovery(true);
                    window.setTimeout(() => setCopiedRecovery(false), 1800);
                  }).catch(() => {});
                }}
                className="h-7 px-2.5 rounded-md bg-brand text-brand-foreground text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedRecovery ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedRecovery ? 'Copied' : 'Copy all'}</span>
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {recoveryCodes.map((rc) => (
                <code key={rc} className="rounded bg-surface-1 border border-border px-2 py-1 text-center font-mono text-[11px] select-all">
                  {rc}
                </code>
              ))}
            </div>
          </div>
        )}

        {disableOpen && securityOverview?.totpEnabled && (
          <form onSubmit={handleDisableTotp} className="rounded-lg bg-surface-1 border border-destructive/25 p-3.5 space-y-2.5">
            <p className="text-xs text-muted-foreground">
              Confirm with your account password or a current 6-digit authenticator / recovery code.
            </p>
            <div className="grid sm:grid-cols-2 gap-2">
              <input
                type="password"
                autoComplete="current-password"
                value={disablePassword}
                onChange={(e) => setDisablePassword(e.target.value)}
                placeholder="Account password"
                className="h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs"
              />
              <input
                type="text"
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value)}
                placeholder="Or 6-digit / recovery code"
                className="h-9 rounded-lg bg-surface-2 border border-border px-2.5 text-xs font-mono"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={totpBusy || (!disablePassword && !disableCode.trim())}
                className="h-8 px-3.5 rounded-lg bg-destructive text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {totpBusy ? 'Disabling…' : 'Confirm disable'}
              </button>
            </div>
          </form>
        )}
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
