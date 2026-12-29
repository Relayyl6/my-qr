'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Wifi,
  Copy,
  Check,
  Smartphone,
  Eye,
  EyeOff,
  ShieldCheck,
  ShieldOff,
  Lock,
  Download,
  Loader2,
  RefreshCw,
  MapPin,
  Clock,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { APP_URL } from '@/lib/config';
import { getOptimizedStorageUrl } from '@/lib/media';

export interface WifiProps {
  slug?: string;
  ssid: string;
  password?: string;
  authType: string;
  welcomeMessage?: string;
  location?: string;
  bannerUrl?: string;
  logoUrl?: string;
  wifiQrString: string;
  showBranding: boolean;
  sovereignMode?: boolean;
  requiresAccessCode?: boolean;
  sovereignBlocked?: { code: string; message: string } | null;
  expiresAt?: string | null;
}

const MAX_TIMEOUT_MS = 2_147_483_647;

function formatRemainingCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins > 0) return `${mins}m ${secs.toString().padStart(2, '0')}s`;
  return `${secs}s`;
}

function formatExpiry(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatAuthLabel(authType: string): string {
  const upper = (authType || 'WPA').toUpperCase();
  if (upper === 'NOPASS') return 'Open';
  if (upper === 'WEP') return 'WEP';
  return 'WPA2/WPA3';
}

export default function WifiInteractiveView({
  slug,
  ssid,
  password = '',
  authType = 'WPA',
  welcomeMessage,
  location,
  bannerUrl,
  logoUrl,
  wifiQrString,
  showBranding = true,
  sovereignMode = false,
  requiresAccessCode = false,
  sovereignBlocked = null,
  expiresAt = null,
}: WifiProps) {
  const [copied, setCopied] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showAccessCode, setShowAccessCode] = useState(false);

  // Sovereign / revocable live unlock state (credentials never embedded in SSR HTML)
  const [accessCodeInput, setAccessCodeInput] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [blockedState, setBlockedState] = useState<{ code: string; message: string } | null>(
    sovereignBlocked
  );
  const [liveExpiresAt, setLiveExpiresAt] = useState<string | null>(expiresAt);
  const [liveRequiresCode, setLiveRequiresCode] = useState<boolean>(requiresAccessCode);
  const [nowMs, setNowMs] = useState<number>(0);
  const [unlockedData, setUnlockedData] = useState<{
    password: string;
    wifiQrString: string;
    profileUrl: string;
    authType: string;
  } | null>(null);

  useEffect(() => {
    setLiveExpiresAt(expiresAt);
  }, [expiresAt]);

  useEffect(() => {
    setLiveRequiresCode(requiresAccessCode);
  }, [requiresAccessCode]);

  const lockOut = useCallback((code: string, message: string) => {
    setBlockedState({ code, message });
    setUnlockedData(null);
    setShowPassword(false);
    setUnlockError(null);
  }, []);

  const checkLiveStatus = useCallback(async () => {
    if (!slug) return;
    try {
      const res = await fetch(`/api/wifi/${encodeURIComponent(slug)}/status`, {
        method: 'GET',
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      if (!data) return;

      if (typeof data.expiresAt === 'string' || data.expiresAt === null) {
        setLiveExpiresAt(data.expiresAt ?? null);
      }
      if (typeof data.requiresAccessCode === 'boolean') {
        setLiveRequiresCode(data.requiresAccessCode);
      }

      if (!res.ok || data.allowed === false) {
        lockOut(
          String(data.code || 'wifi_revoked'),
          String(data.message || data.error || 'Access to this Wi-Fi network has been revoked.')
        );
        return;
      }

      // If owner restored access or extended expiry while the tab was blocked, recover cleanly
      setBlockedState((prev) => (prev ? null : prev));
    } catch {
      // Transient offline hiccup: local expiry timer still enforces time limits immediately
    }
  }, [slug, lockOut]);

  // Exact-millisecond client-side expiry enforcement (no refresh required)
  useEffect(() => {
    if (!liveExpiresAt) return;
    const expMs = Date.parse(liveExpiresAt);
    if (!Number.isFinite(expMs)) return;

    let timer: ReturnType<typeof setTimeout> | null = null;

    const enforceOrSchedule = () => {
      const remaining = expMs - Date.now();
      if (remaining <= 0) {
        lockOut('wifi_expired', 'This Wi-Fi access card has expired.');
        void checkLiveStatus();
        return;
      }
      timer = setTimeout(enforceOrSchedule, Math.min(remaining, MAX_TIMEOUT_MS));
    };

    enforceOrSchedule();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [liveExpiresAt, lockOut, checkLiveStatus]);

  // Live countdown tick only during the final 5 minutes before expiry
  useEffect(() => {
    if (!liveExpiresAt || blockedState) return;
    const expMs = Date.parse(liveExpiresAt);
    if (!Number.isFinite(expMs)) return;

    const remaining = expMs - Date.now();
    if (remaining <= 0) return;

    const FIVE_MIN_MS = 5 * 60 * 1000;
    let interval: ReturnType<typeof setInterval> | null = null;
    let armTimeout: ReturnType<typeof setTimeout> | null = null;

    const startTick = () => {
      setNowMs(Date.now());
      interval = setInterval(() => {
        const now = Date.now();
        setNowMs(now);
        if (now >= expMs && interval) {
          clearInterval(interval);
          interval = null;
        }
      }, 1000);
    };

    if (remaining <= FIVE_MIN_MS) {
      startTick();
    } else {
      armTimeout = setTimeout(startTick, Math.min(remaining - FIVE_MIN_MS, MAX_TIMEOUT_MS));
    }

    return () => {
      if (armTimeout) clearTimeout(armTimeout);
      if (interval) clearInterval(interval);
    };
  }, [liveExpiresAt, blockedState]);

  // Live server rule check every 15s (visible tabs only) + on tab focus/foreground
  useEffect(() => {
    if (!slug) return;
    const runIfVisible = () => {
      if (document.visibilityState === 'visible') {
        void checkLiveStatus();
      }
    };

    const poll = setInterval(runIfVisible, 15_000);
    window.addEventListener('focus', runIfVisible);
    document.addEventListener('visibilitychange', runIfVisible);

    return () => {
      clearInterval(poll);
      window.removeEventListener('focus', runIfVisible);
      document.removeEventListener('visibilitychange', runIfVisible);
    };
  }, [slug, checkLiveStatus]);

  const activePassword = sovereignMode ? unlockedData?.password || '' : password;
  const activeQr = sovereignMode ? unlockedData?.wifiQrString || '' : wifiQrString;
  const activeAuth = sovereignMode ? unlockedData?.authType || authType : authType;
  const activeProfileUrl = sovereignMode
    ? unlockedData?.profileUrl || ''
    : slug
    ? `/api/wifi/${encodeURIComponent(slug)}/profile`
    : '';

  const isLockedGate = !blockedState && sovereignMode && !unlockedData;
  const showCredentials = !blockedState && (!sovereignMode || Boolean(unlockedData));

  // Avoid showing default "scan or copy password below" copy while the QR/password is locked
  const isDefaultScanCopy = Boolean(
    welcomeMessage && /scan or copy password below/i.test(welcomeMessage)
  );
  const displayWelcome =
    welcomeMessage && !blockedState && !(isLockedGate && isDefaultScanCopy)
      ? welcomeMessage
      : null;

  const handleCopyPassword = () => {
    if (!activePassword) return;
    navigator.clipboard.writeText(activePassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleUnlock = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!slug) return;
    setUnlocking(true);
    setUnlockError(null);
    try {
      const res = await fetch(`/api/wifi/${encodeURIComponent(slug)}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ accessCode: accessCodeInput.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.code === 'invalid_access_code') {
          setUnlockError(data.error || 'Incorrect access code.');
        } else {
          lockOut(
            data.code || 'wifi_revoked',
            data.error || 'Access to this Wi-Fi network has been revoked.'
          );
        }
        return;
      }
      if (typeof data.expiresAt === 'string' || data.expiresAt === null) {
        setLiveExpiresAt(data.expiresAt ?? null);
      }
      setBlockedState(null);
      setUnlockedData({
        password: String(data.password || ''),
        wifiQrString: String(data.wifiQrString || ''),
        profileUrl: String(data.profileUrl || ''),
        authType: String(data.authType || authType),
      });
    } catch {
      setUnlockError('Could not verify access right now. Check your connection and try again.');
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#F2F4EF] text-[#11140F] flex flex-col justify-between items-center px-4 py-8 sm:p-6 selection:bg-[#1F5E43] selection:text-white"
      style={{
        backgroundImage: blockedState
          ? 'radial-gradient(600px circle at 50% 0%, rgba(225, 29, 72, 0.06), transparent 65%)'
          : 'radial-gradient(680px circle at 50% 0%, rgba(31, 94, 67, 0.09), transparent 65%)',
      }}
    >
      <div className="w-full max-w-[420px] my-auto space-y-5">
        {/* Main Wi-Fi Card */}
        <div className="bg-white rounded-[28px] border border-[#11140F]/[0.08] shadow-[0_24px_56px_-28px_rgba(17,20,15,0.22)] overflow-hidden">
          {/* Top Hero Zone */}
          {bannerUrl ? (
            <div className="h-36 w-full relative overflow-hidden bg-[#11140F]/10">
              <img
                src={getOptimizedStorageUrl(bannerUrl)}
                alt={ssid}
                loading="eager"
                decoding="async"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />
            </div>
          ) : (
            <div
              className={`h-20 w-full relative overflow-hidden ${
                blockedState
                  ? 'bg-gradient-to-b from-rose-500/[0.08] to-transparent'
                  : 'bg-gradient-to-b from-[#1F5E43]/[0.09] to-transparent'
              }`}
            >
              <div
                className="absolute inset-0 opacity-[0.35]"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 1px 1px, rgba(17,20,15,0.08) 1px, transparent 0)',
                  backgroundSize: '18px 18px',
                }}
              />
            </div>
          )}

          {/* Card Body */}
          <div className="px-6 sm:px-8 pb-7 sm:pb-8 space-y-6">
            {/* Emblem + Title */}
            <div className={`text-center space-y-3 ${bannerUrl ? '-mt-9' : '-mt-10'} relative z-10`}>
              <div className="relative inline-flex">
                {logoUrl ? (
                  <div className="w-[72px] h-[72px] rounded-2xl bg-white ring-4 ring-white shadow-[0_10px_24px_-12px_rgba(17,20,15,0.28)] border border-[#11140F]/[0.08] overflow-hidden">
                    <img
                      src={getOptimizedStorageUrl(logoUrl)}
                      alt={ssid}
                      loading="eager"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div
                    className={`w-[64px] h-[64px] rounded-2xl ring-4 ring-white shadow-[0_10px_24px_-12px_rgba(17,20,15,0.25)] flex items-center justify-center ${
                      blockedState
                        ? 'bg-rose-50 text-rose-600 border border-rose-200/80'
                        : 'bg-[#11140F] text-[#34D399]'
                    }`}
                  >
                    {blockedState ? <ShieldOff className="w-7 h-7" /> : <Wifi className="w-7 h-7" />}
                  </div>
                )}

                {logoUrl && (
                  <span
                    className={`absolute -bottom-1 -right-1 w-6 h-6 rounded-full ring-2 ring-white flex items-center justify-center shadow-xs ${
                      blockedState
                        ? 'bg-rose-600 text-white'
                        : 'bg-[#11140F] text-[#34D399]'
                    }`}
                    title={blockedState ? 'Unavailable' : sovereignMode ? 'Protected Wi-Fi' : 'Guest Wi-Fi'}
                  >
                    {blockedState ? (
                      <ShieldOff className="w-3 h-3" />
                    ) : sovereignMode ? (
                      <ShieldCheck className="w-3 h-3" />
                    ) : (
                      <Wifi className="w-3 h-3" />
                    )}
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-semibold tracking-[0.06em] uppercase ${
                      blockedState
                        ? 'bg-rose-50 text-rose-700 border border-rose-200/70'
                        : sovereignMode
                        ? 'bg-[#1F5E43]/[0.08] text-[#1B533B] border border-[#1F5E43]/15'
                        : 'bg-[#11140F]/[0.04] text-[#11140F]/65 border border-[#11140F]/[0.08]'
                    }`}
                  >
                    {sovereignMode && !blockedState && <ShieldCheck className="w-3 h-3" />}
                    {blockedState
                      ? 'Access Unavailable'
                      : sovereignMode
                      ? 'Protected Wi-Fi'
                      : 'Guest Wi-Fi'}
                  </span>
                </div>

                <h1 className="text-xl sm:text-[22px] font-bold text-[#11140F] tracking-[-0.025em] leading-snug break-words px-1">
                  {ssid}
                </h1>

                {(location || (liveExpiresAt && !blockedState) || activeAuth) && (
                  <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 pt-1 text-[12px] text-[#11140F]/55">
                    {location && (
                      <span className="inline-flex items-center gap-1 font-medium text-[#11140F]/65">
                        <MapPin className="w-3.5 h-3.5 text-[#1F5E43]/80 shrink-0" />
                        <span>{location}</span>
                      </span>
                    )}
                    {!blockedState && (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#11140F]/50">
                        <Lock className="w-3 h-3 shrink-0" />
                        <span>{formatAuthLabel(activeAuth)}</span>
                      </span>
                    )}
                    {liveExpiresAt && !blockedState && (() => {
                      const remainingMs = nowMs > 0 ? Date.parse(liveExpiresAt) - nowMs : Infinity;
                      const showCountdown = nowMs > 0 && Number.isFinite(remainingMs) && remainingMs > 0 && remainingMs <= 5 * 60 * 1000;
                      return (
                        <span
                          className={`inline-flex items-center gap-1 text-[11.5px] ${
                            showCountdown ? 'font-mono font-semibold text-amber-700' : 'text-[#11140F]/55'
                          }`}
                        >
                          <Clock className={`w-3.5 h-3.5 shrink-0 ${showCountdown ? 'text-amber-600' : 'text-[#11140F]/40'}`} />
                          <span>
                            {showCountdown
                              ? `Expires in ${formatRemainingCountdown(remainingMs)}`
                              : `Until ${formatExpiry(liveExpiresAt)}`}
                          </span>
                        </span>
                      );
                    })()}
                  </div>
                )}
              </div>

              {displayWelcome && (
                <p className="text-[13px] text-[#11140F]/65 leading-relaxed max-w-[300px] mx-auto pt-0.5">
                  {displayWelcome}
                </p>
              )}
            </div>

            {/* Subtle Divider */}
            <div className="h-px w-full bg-[#11140F]/[0.07]" />

            {/* 1. Revoked / Expired / Removed Credentials State */}
            {blockedState && (
              <div className="rounded-2xl border border-rose-200/80 bg-rose-50/70 p-4 text-center space-y-2.5">
                <p className="text-[13.5px] font-semibold text-rose-900">{blockedState.message}</p>
                <p className="text-xs text-rose-700/80 leading-relaxed">
                  The owner manages this QR code live. Ask them to restore access or share a fresh pass.
                </p>
                {sovereignMode && slug && (
                  <button
                    type="button"
                    onClick={() => void handleUnlock()}
                    className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-100/60 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Check again</span>
                  </button>
                )}
              </div>
            )}

            {/* 2. Sovereign Gate (clean, calm, zero double-box clutter) */}
            {isLockedGate && (
              <form onSubmit={handleUnlock} className="space-y-3.5">
                <p className="text-[12.5px] text-[#11140F]/60 text-center leading-relaxed">
                  {liveRequiresCode
                    ? 'Enter the guest access code to unlock this network.'
                    : 'Verify live access with the host to reveal Wi-Fi credentials.'}
                </p>

                {liveRequiresCode && (
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#11140F]/35 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showAccessCode ? 'text' : 'password'}
                      value={accessCodeInput}
                      onChange={(e) => {
                        setAccessCodeInput(e.target.value);
                        if (unlockError) setUnlockError(null);
                      }}
                      placeholder="Guest access code"
                      autoComplete="off"
                      required
                      className="w-full h-12 pl-10 pr-11 rounded-xl border border-[#11140F]/15 bg-[#F8F9F6] text-[14px] text-[#11140F] font-mono tracking-[0.08em] placeholder:font-sans placeholder:tracking-normal placeholder:text-[#11140F]/38 outline-none transition-all focus:bg-white focus:border-[#1F5E43] focus:ring-4 focus:ring-[#1F5E43]/10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAccessCode((prev) => !prev)}
                      aria-label={showAccessCode ? 'Hide access code' : 'Show access code'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#11140F]/40 hover:text-[#11140F]/75 hover:bg-[#11140F]/[0.05] transition-colors cursor-pointer"
                    >
                      {showAccessCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                )}

                {unlockError && (
                  <p className="text-xs text-rose-600 font-medium text-center">{unlockError}</p>
                )}

                <button
                  type="submit"
                  disabled={unlocking}
                  className="w-full h-12 rounded-xl bg-[#11140F] text-white text-[13.5px] font-semibold hover:bg-[#21271D] active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2 shadow-[0_8px_20px_-10px_rgba(17,20,15,0.55)] cursor-pointer disabled:opacity-60"
                >
                  {unlocking ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-[#34D399]" />
                  )}
                  <span>{unlocking ? 'Verifying…' : 'Unlock Wi-Fi Access'}</span>
                </button>
              </form>
            )}

            {/* 3. Unlocked Live QR + Password + iOS Profile */}
            {showCredentials && (
              <div className="space-y-4">
                <div className="text-center space-y-2.5">
                  <div className="p-4 bg-[#F8F9F6] rounded-2xl inline-block border border-[#11140F]/[0.06]">
                    <QRCodeSVG value={activeQr} size={196} level="M" bgColor="#F8F9F6" />
                  </div>
                  <p className="text-[11.5px] text-[#11140F]/50">
                    {activeAuth === 'nopass'
                      ? 'Open network — scan to join'
                      : 'Scan with your phone Camera to auto-join'}
                  </p>
                </div>

                {activeProfileUrl && (
                  <a
                    href={activeProfileUrl}
                    className="w-full h-11 px-4 rounded-xl bg-[#1F5E43] hover:bg-[#194C36] text-white text-[13px] font-semibold flex items-center justify-center gap-2 shadow-xs transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Install Wi-Fi Profile (iOS / macOS)</span>
                  </a>
                )}

                {activePassword && (
                  <div className="p-3.5 rounded-xl bg-[#F8F9F6] border border-[#11140F]/[0.07] space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-medium text-[#11140F]/50">
                      <span>Password</span>
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="text-[#1F5E43] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        {showPassword ? 'Hide' : 'Reveal'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-[#11140F] tracking-wider select-all truncate">
                        {showPassword ? activePassword : '••••••••••••'}
                      </span>

                      <button
                        type="button"
                        onClick={handleCopyPassword}
                        className="px-3 py-1.5 rounded-lg bg-[#11140F] text-white text-xs font-semibold hover:bg-[#232820] transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-[#34D399]" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copied ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {sovereignMode && (
                  <div className="flex items-center justify-between text-[11px] text-[#1B533B] bg-[#1F5E43]/[0.06] border border-[#1F5E43]/15 rounded-xl px-3 py-2">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Verified live access</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleUnlock()}
                      className="font-semibold hover:underline cursor-pointer"
                    >
                      Refresh
                    </button>
                  </div>
                )}

                <div className="pt-2 border-t border-[#11140F]/[0.07] space-y-2 text-[11.5px] text-[#11140F]/60">
                  <div className="flex items-start gap-2">
                    <Smartphone className="w-3.5 h-3.5 text-[#1F5E43] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#11140F]/85">iOS:</strong> Tap Install Profile or scan the QR in Camera.
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Smartphone className="w-3.5 h-3.5 text-[#1F5E43] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#11140F]/85">Android:</strong> Scan with Camera or Google Lens to connect.
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Powered by DynamicQR Footer */}
        {showBranding && (
          <div className="text-center">
            <a
              href={APP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] text-[#11140F]/45 hover:text-[#11140F]/75 transition-colors"
            >
              <span>Powered by</span>
              <strong className="font-semibold text-[#11140F]/70">Dynamic QR</strong>
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
