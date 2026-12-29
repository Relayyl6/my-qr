'use client';

import { useState } from 'react';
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

  // Sovereign / revocable live unlock state (credentials never embedded in SSR HTML)
  const [accessCodeInput, setAccessCodeInput] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [blockedState, setBlockedState] = useState<{ code: string; message: string } | null>(
    sovereignBlocked
  );
  const [unlockedData, setUnlockedData] = useState<{
    password: string;
    wifiQrString: string;
    profileUrl: string;
    authType: string;
  } | null>(null);

  const activePassword = sovereignMode ? unlockedData?.password || '' : password;
  const activeQr = sovereignMode ? unlockedData?.wifiQrString || '' : wifiQrString;
  const activeAuth = sovereignMode ? unlockedData?.authType || authType : authType;
  const activeProfileUrl = sovereignMode
    ? unlockedData?.profileUrl || ''
    : slug
    ? `/api/wifi/${encodeURIComponent(slug)}/profile`
    : '';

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
          setBlockedState({
            code: data.code || 'wifi_revoked',
            message: data.error || 'Access to this Wi-Fi network has been revoked.',
          });
          setUnlockedData(null);
        }
        return;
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

  const showCredentials = !blockedState && (!sovereignMode || Boolean(unlockedData));

  return (
    <div className="min-h-screen bg-[#F0F2EB] text-[#11140F] flex flex-col justify-between items-center p-4 sm:p-6 selection:bg-[#2F6B4F] selection:text-white">
      <div className="w-full max-w-md my-auto space-y-6">
        {/* Main Wi-Fi Card */}
        <div className="bg-white rounded-2xl border border-[#11140F]/10 p-6 sm:p-8 shadow-md space-y-6 relative overflow-hidden">
          {bannerUrl ? (
            <div className="-mx-6 -mt-6 sm:-mx-8 sm:-mt-8 mb-4 h-36 w-[calc(100%+3rem)] sm:w-[calc(100%+4rem)] overflow-hidden relative bg-black/20">
              <img
                src={getOptimizedStorageUrl(bannerUrl)}
                alt={ssid}
                loading="eager"
                decoding="async"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
            </div>
          ) : (
            <div
              className={`absolute top-0 left-0 right-0 h-1.5 ${
                blockedState ? 'bg-rose-600' : 'bg-[#2F6B4F]'
              }`}
            />
          )}

          {/* Header */}
          <div className="text-center space-y-2 pt-2">
            {logoUrl ? (
              <div className="w-14 h-14 mx-auto rounded-xl bg-white p-1.5 shadow-sm border border-[#11140F]/10 flex items-center justify-center">
                <img
                  src={getOptimizedStorageUrl(logoUrl)}
                  alt={ssid}
                  loading="eager"
                  decoding="async"
                  className="w-full h-full object-contain"
                />
              </div>
            ) : (
              <div
                className={`w-12 h-12 mx-auto rounded-xl flex items-center justify-center shadow-xs ${
                  blockedState
                    ? 'bg-rose-500/15 text-rose-600 border border-rose-500/25'
                    : 'bg-[#11140F] text-[#34D399]'
                }`}
              >
                {blockedState ? <ShieldOff className="w-6 h-6" /> : <Wifi className="w-6 h-6" />}
              </div>
            )}

            <div>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-mono uppercase tracking-wider font-bold ${
                  blockedState ? 'text-rose-600' : 'text-[#2F6B4F]'
                }`}
              >
                {sovereignMode && !blockedState && <ShieldCheck className="w-3.5 h-3.5" />}
                {blockedState
                  ? 'Access Unavailable'
                  : sovereignMode
                  ? 'Protected Sovereign Wi-Fi'
                  : 'Guest Wi-Fi Network'}
              </span>
              <h1 className="text-2xl font-black text-[#11140F] tracking-tight">{ssid}</h1>
              {location && (
                <p className="text-xs text-[#11140F]/50 font-medium mt-0.5">📍 {location}</p>
              )}
              {expiresAt && !blockedState && (
                <p className="text-[11px] font-mono text-[#11140F]/45 mt-1">
                  Valid until {new Date(expiresAt).toLocaleString()}
                </p>
              )}
            </div>

            {welcomeMessage && !blockedState && (
              <p className="text-xs text-[#11140F]/70 leading-relaxed max-w-xs mx-auto">
                {welcomeMessage}
              </p>
            )}
          </div>

          {/* 1. Revoked / Expired / Removed Credentials State */}
          {blockedState && (
            <div className="rounded-xl border border-rose-500/25 bg-rose-50 p-4 text-center space-y-2">
              <p className="text-sm font-bold text-rose-800">{blockedState.message}</p>
              <p className="text-xs text-rose-700/80">
                The network owner controls this QR code live. Ask them to restore access or issue a new card.
              </p>
              {sovereignMode && slug && (
                <button
                  type="button"
                  onClick={() => void handleUnlock()}
                  className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-100/50 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Check again</span>
                </button>
              )}
            </div>
          )}

          {/* 2. Sovereign Gate (before credentials are released by server) */}
          {!blockedState && sovereignMode && !unlockedData && (
            <form onSubmit={handleUnlock} className="space-y-3 rounded-xl border border-[#11140F]/10 bg-[#F7F8F5] p-4">
              <div className="flex items-start gap-2.5 text-xs text-[#11140F]/75">
                <Lock className="w-4 h-4 text-[#2F6B4F] shrink-0 mt-0.5" />
                <p>
                  {requiresAccessCode
                    ? 'Enter the guest access code to verify your permission and reveal the live Wi-Fi QR code.'
                    : 'Tap below to verify live access with the owner and unlock the current Wi-Fi credentials.'}
                </p>
              </div>

              {requiresAccessCode && (
                <input
                  type="password"
                  value={accessCodeInput}
                  onChange={(e) => setAccessCodeInput(e.target.value)}
                  placeholder="Enter guest access code"
                  required
                  className="w-full h-11 px-3 rounded-xl border border-[#11140F]/15 bg-white text-sm text-center font-mono tracking-wider outline-none focus:ring-2 focus:ring-[#2F6B4F]"
                />
              )}

              {unlockError && (
                <p className="text-xs text-rose-600 font-medium text-center">{unlockError}</p>
              )}

              <button
                type="submit"
                disabled={unlocking}
                className="w-full min-h-[44px] rounded-xl bg-[#11140F] text-white text-sm font-semibold hover:bg-[#2A2E25] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {unlocking ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4 text-[#34D399]" />}
                <span>{unlocking ? 'Verifying live access...' : 'Unlock Wi-Fi Access'}</span>
              </button>
            </form>
          )}

          {/* 3. Unlocked Live QR + Password + iOS Profile */}
          {showCredentials && (
            <>
              <div className="text-center space-y-2">
                <div className="p-4 bg-gray-50 rounded-md inline-block border border-gray-100 shadow-inner">
                  <QRCodeSVG value={activeQr} size={200} level="M" />
                </div>
                <p className="text-[11.5px] text-[#11140F]/50 font-mono">
                  {activeAuth === 'nopass'
                    ? 'Open network — scan to join'
                    : 'Scan with your phone’s Camera app to auto-join'}
                </p>
              </div>

              {activeProfileUrl && (
                <a
                  href={activeProfileUrl}
                  className="w-full min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#265841] text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-xs transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Install Wi-Fi Profile (iOS / macOS)</span>
                </a>
              )}

              {activePassword && (
                <div className="p-4 rounded-md bg-[#F7F8F5] border border-[#11140F]/8 space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#11140F]/60">
                    <span>Network Password:</span>
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-[11px] text-[#2F6B4F] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {showPassword ? 'Hide' : 'Reveal'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm sm:text-base font-bold text-[#11140F] tracking-wider select-all">
                      {showPassword ? activePassword : '••••••••••••'}
                    </span>

                    <button
                      type="button"
                      onClick={handleCopyPassword}
                      className="px-3.5 py-1.5 rounded-xl bg-[#11140F] text-white text-xs font-semibold hover:bg-[#2A2E25] transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-[#34D399]" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied!' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
              )}

              {sovereignMode && (
                <div className="flex items-center justify-between text-[11px] font-mono text-[#11140F]/55 bg-[#2F6B4F]/6 border border-[#2F6B4F]/15 rounded-lg px-3 py-1.5">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#2F6B4F]" />
                    <span>Live sovereign check verified</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleUnlock()}
                    className="text-[#2F6B4F] font-semibold hover:underline cursor-pointer"
                  >
                    Refresh
                  </button>
                </div>
              )}

              <div className="pt-2 border-t border-[#11140F]/8 space-y-2 text-xs text-[#11140F]/70">
                <div className="flex items-start gap-2">
                  <Smartphone className="w-4 h-4 text-[#2F6B4F] shrink-0 mt-0.5" />
                  <div>
                    <strong>iPhone (iOS):</strong> Tap <em>&quot;Install Wi-Fi Profile&quot;</em> or point your Camera at the QR code and tap <em>&quot;Join {ssid}&quot;</em>.
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Smartphone className="w-4 h-4 text-[#2F6B4F] shrink-0 mt-0.5" />
                  <div>
                    <strong>Android:</strong> Point your Camera or Google Lens at the QR code and tap <em>&quot;Connect to Network&quot;</em>.
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Powered by DynamicQR Footer */}
        {showBranding && (
          <div className="text-center">
            <a
              href={APP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/70 border border-[#11140F]/8 text-[11px] text-[#11140F]/60 hover:text-[#11140F] transition-colors"
            >
              <span>Powered by</span>
              <strong className="text-[#11140F] underline">Dynamic QR</strong>
              <span>• Dynamic Wi-Fi Sharing</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
