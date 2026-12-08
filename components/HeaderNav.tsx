'use client';

import { useState, useRef, useEffect } from 'react';
import { signOut, getUserProfileAvatar } from '@/app/auth-actions';
import AuthModal from './AuthModal';
import Link from 'next/link';
import { LayoutGrid, Sparkles, CreditCard, Shield, Settings, ChevronDown, LogOut, Search } from 'lucide-react';
import AccountSettingsModal from './AccountSettingsModal';
import SearchCommandModal from './SearchCommandModal';
import { getOptimizedStorageUrl } from '@/lib/media';

interface Props {
  user: {
    id: string;
    email: string;
    name: string | null;
    tier?: string;
    avatarUrl?: string | null;
  } | null;
  isAdmin?: boolean;
  activeTab?: 'workspace' | 'overview';
  onTabChange?: (tab: 'workspace' | 'overview') => void;
  announcementBanner?: string | null;
}

function QrMark({ className = 'w-5 h-5', fill = '#09090B' }: { className?: string; fill?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none">
      <rect x="1" y="1" width="9" height="9" rx="1.5" stroke={fill} strokeWidth="2" />
      <rect x="4" y="4" width="3" height="3" fill={fill} />
      <rect x="14" y="1" width="9" height="9" rx="1.5" stroke={fill} strokeWidth="2" />
      <rect x="17" y="4" width="3" height="3" fill={fill} />
      <rect x="1" y="14" width="9" height="9" rx="1.5" stroke={fill} strokeWidth="2" />
      <rect x="4" y="17" width="3" height="3" fill={fill} />
      <rect x="15" y="15" width="3" height="3" fill={fill} />
      <rect x="20" y="15" width="3" height="3" fill={fill} />
      <rect x="15" y="20" width="3" height="3" fill={fill} />
      <rect x="20" y="20" width="3" height="3" fill={fill} />
    </svg>
  );
}

export default function HeaderNav({
  user,
  isAdmin = false,
  activeTab = 'workspace',
  onTabChange,
  announcementBanner,
}: Props) {
  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login');
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Global keyboard shortcut for Search Spotlight (⌘K / Ctrl+K)
  useEffect(() => {
    function handleGlobalKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchModalOpen((prev) => !prev);
      }
    }
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Close dropdown on click outside or Escape
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setUserMenuOpen(false);
      }
    }
    if (userMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscape);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [userMenuOpen]);

  const displayName = user?.name || user?.email?.split('@')[0] || 'User';
  const userInitial = (displayName[0] || 'U').toUpperCase();
  const userTier = (user?.tier || 'free').toUpperCase();

  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatarUrl || null);
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    if (user?.avatarUrl) {
      setAvatarUrl(user.avatarUrl);
      setAvatarError(false);
    } else {
      try {
        const cached = typeof window !== 'undefined' ? localStorage.getItem('dynamicqr_user_avatar') : null;
        if (cached) {
          setAvatarUrl(cached);
          setAvatarError(false);
        }
      } catch (e) {}
    }

    if (user?.id) {
      getUserProfileAvatar()
        .then((serverUrl) => {
          if (serverUrl) {
            setAvatarUrl(serverUrl);
            setAvatarError(false);
            try {
              localStorage.setItem('dynamicqr_user_avatar', serverUrl);
            } catch (e) {}
          }
        })
        .catch(() => {});
    }

    const handleAvatarChange = (e: any) => {
      if (e.detail?.avatarUrl !== undefined) {
        setAvatarUrl(e.detail.avatarUrl || null);
        setAvatarError(false);
      }
    };
    window.addEventListener('dynamicqr-avatar-change', handleAvatarChange);
    return () => window.removeEventListener('dynamicqr-avatar-change', handleAvatarChange);
  }, [user?.id, user?.avatarUrl]);

  const openAuth = (tab: 'login' | 'signup') => {
    setAuthTab(tab);
    setAuthOpen(true);
  };

  const handleTabClick = (tab: 'workspace' | 'overview') => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.location.href = `/#${tab}`;
      return;
    }
    if (onTabChange) {
      onTabChange(tab);
      window.history.replaceState(null, '', `#${tab}`);
    } else {
      window.location.hash = tab;
    }
  };

  const isDark = activeTab === 'overview';

  return (
    <>
      <header
        className={`w-full transition-colors duration-200 backdrop-blur-xl ${
          isDark
            ? 'bg-[#09090B]/85 border-b border-white/[0.08] text-white'
            : 'bg-white/95 dark:bg-[#09090B]/90 border-b border-zinc-200 dark:border-white/[0.08] text-zinc-950 dark:text-white'
        }`}
      >
        {/* System Broadcast Announcement */}
        {announcementBanner && (
          <div className="bg-zinc-900 border-b border-white/10 text-white px-4 py-1.5 text-[12px] font-medium text-center flex items-center justify-center gap-2 shrink-0">
            <span className="px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 border border-orange-500/30 text-[9.5px] font-mono uppercase tracking-wider font-semibold">
              SYSTEM BROADCAST
            </span>
            <span className="truncate text-zinc-200">{announcementBanner}</span>
          </div>
        )}

        <nav className="max-w-[1240px] mx-auto px-3 sm:px-6 md:px-8">
          {/* Main Top Navigation Row */}
          <div className="h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-6">
            {/* Left: DynamicQR Brand Logo & Primary Nav Links */}
            <div className="flex items-center gap-2 sm:gap-5 shrink-0">
              <a
                href="#workspace"
                onClick={(e) => {
                  if (onTabChange) {
                    e.preventDefault();
                    handleTabClick(user ? 'workspace' : 'overview');
                  }
                }}
                className="flex items-center gap-2 group cursor-pointer"
              >
                <div
                  className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center transition-colors border ${
                    isDark
                      ? 'bg-white/[0.08] border-white/[0.12] text-white group-hover:bg-white/[0.14]'
                      : 'bg-zinc-950 dark:bg-white/[0.08] border-transparent dark:border-white/[0.12] text-white'
                  }`}
                >
                  <QrMark className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="#FFFFFF" />
                </div>
                <span
                  className={`font-semibold tracking-tight text-[15px] sm:text-[17px] transition-colors ${
                    isDark ? 'text-white' : 'text-zinc-950 dark:text-white'
                  }`}
                >
                  DynamicQR
                </span>
              </a>

              {/* Clean SaaS Navigation Links */}
              <div className="hidden lg:flex items-center gap-1">
                <a
                  href="#features"
                  className={`px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors ${
                    isDark
                      ? 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  Platform
                </a>
                <a
                  href="#microsaas"
                  className={`px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors ${
                    isDark
                      ? 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  Micro-Apps
                </a>
                <Link
                  href="/pricing"
                  className={`px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors ${
                    isDark
                      ? 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  Pricing
                </Link>
              </div>
              <Link
                href="/pricing"
                className={`hidden md:inline-flex lg:hidden items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium transition-colors ${
                  isDark
                    ? 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                <span>Pricing</span>
              </Link>
            </div>

            {/* Center: Clean Segmented View Switch (Workspace vs Overview) */}
            <div
              className={`flex items-center p-1 rounded-full border transition-colors shrink-0 ${
                isDark
                  ? 'bg-white/[0.04] border-white/[0.09]'
                  : 'bg-zinc-100 dark:bg-white/[0.04] border-zinc-200 dark:border-white/[0.09]'
              }`}
            >
              <button
                type="button"
                onClick={() => handleTabClick('workspace')}
                className={`px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-[12.5px] font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'workspace'
                    ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 shadow-sm font-semibold'
                    : isDark
                    ? 'text-zinc-400 hover:text-white'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
                title="Switch to Workspace"
              >
                <LayoutGrid className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden xs:inline">Workspace</span>
                <span className="xs:hidden">App</span>
                {user && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      activeTab === 'workspace' ? 'bg-orange-400' : 'bg-orange-500'
                    }`}
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleTabClick('overview')}
                className={`px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-[12.5px] font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'overview'
                    ? isDark
                      ? 'bg-white text-zinc-950 shadow-sm font-semibold'
                      : 'bg-zinc-950 text-white shadow-sm font-semibold'
                    : isDark
                    ? 'text-zinc-400 hover:text-white'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
                title="Switch to Product Overview"
              >
                <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden sm:inline">Overview</span>
                <span className="sm:hidden">Tour</span>
              </button>
            </div>

            {/* Right: Quick Search & Auth / Profile Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              {/* Quick Search Spotlight Button */}
              <button
                type="button"
                onClick={() => setSearchModalOpen(true)}
                className={`flex items-center justify-center w-9 h-9 lg:w-auto lg:h-9 lg:px-3 rounded-full border transition-all cursor-pointer group shrink-0 ${
                  isDark
                    ? 'bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.1] text-zinc-300 hover:text-white'
                    : 'bg-white dark:bg-white/[0.05] hover:bg-zinc-50 dark:hover:bg-white/[0.1] border-zinc-200 dark:border-white/[0.1] text-zinc-600 dark:text-zinc-300'
                }`}
                title="Quick Search & Command Palette (⌘K / Ctrl+K)"
              >
                <Search className="w-[17px] h-[17px] text-zinc-400 group-hover:text-white transition-colors shrink-0 stroke-[2]" />
                <span className="hidden lg:inline text-[12.5px] font-medium text-zinc-400 group-hover:text-white ml-2">
                  Search...
                </span>
                <kbd className="hidden xl:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-mono font-medium border bg-white/[0.06] border-white/[0.1] text-zinc-400 ml-2">
                  <span>⌘</span>K
                </kbd>
              </button>
              {user ? (
                <div className="relative" ref={userMenuRef}>
                  {/* Single Clean Profile Trigger Button */}
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((prev) => !prev)}
                    className={`flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 w-9 h-9 sm:w-auto sm:h-9 p-0 sm:pl-1 sm:pr-3 rounded-full border transition-all cursor-pointer group shrink-0 ${
                      isDark
                        ? 'bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.1] text-white'
                        : 'bg-white dark:bg-white/[0.05] hover:bg-zinc-50 dark:hover:bg-white/[0.1] border-zinc-200 dark:border-white/[0.1] text-zinc-950 dark:text-white'
                    }`}
                    aria-expanded={userMenuOpen}
                    aria-haspopup="true"
                    title={displayName}
                  >
                    {/* User Avatar Circle with Image or Initial Fallback */}
                    <div className="w-7 h-7 sm:w-7 sm:h-7 rounded-full overflow-hidden bg-gradient-to-tr from-zinc-700 via-zinc-600 to-orange-500 text-white font-semibold text-xs flex items-center justify-center ring-1 ring-white/15 shrink-0">
                      {avatarUrl && !avatarError ? (
                        <img
                          src={getOptimizedStorageUrl(avatarUrl)}
                          alt={displayName}
                          loading="eager"
                          decoding="async"
                          onError={() => setAvatarError(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span>{userInitial}</span>
                      )}
                    </div>

                    {/* Display Name - hidden on mobile so it never overflows */}
                    <span className="hidden sm:inline text-[12.5px] sm:text-[13px] font-medium tracking-tight max-w-[110px] sm:max-w-[140px] truncate">
                      {displayName}
                    </span>

                    {/* Subtle Dropdown Chevron - hidden on mobile */}
                    <ChevronDown
                      className={`hidden sm:inline w-3.5 h-3.5 transition-transform duration-200 ${
                        userMenuOpen
                          ? 'rotate-180 text-white'
                          : isDark
                          ? 'text-zinc-400 group-hover:text-white'
                          : 'text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-950 dark:group-hover:text-white'
                      }`}
                    />
                  </button>

                  {/* Clean shadcn Zinc Profile Dropdown */}
                  {userMenuOpen && (
                    <div
                      className={`absolute right-0 top-full mt-2 w-64 rounded-2xl border shadow-2xl p-2 z-50 backdrop-blur-xl ${
                        isDark
                          ? 'bg-[#111114]/95 border-white/[0.1] text-white shadow-black/80'
                          : 'bg-white/95 dark:bg-[#111114]/95 border-zinc-200 dark:border-white/[0.1] text-zinc-950 dark:text-white'
                      }`}
                    >
                      {/* Compact Identity Header */}
                      <div className="relative rounded-xl overflow-hidden mb-1.5 bg-zinc-950 border border-white/[0.08] p-3">
                        <div className="absolute inset-0 bg-gradient-to-br from-orange-500/15 via-zinc-900 to-zinc-950 pointer-events-none" />
                        <div className="relative z-10 flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-full overflow-hidden border border-white/20 bg-zinc-800 text-white font-semibold text-xs flex items-center justify-center shrink-0">
                            {avatarUrl && !avatarError ? (
                              <img
                                src={getOptimizedStorageUrl(avatarUrl)}
                                alt={displayName}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span>{userInitial}</span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-[13px] font-semibold text-white truncate">{displayName}</span>
                              <span className="text-[9.5px] font-mono font-semibold uppercase text-orange-400 shrink-0">
                                {isAdmin ? 'Admin' : userTier}
                              </span>
                            </div>
                            <p className="text-[11px] text-zinc-400 truncate font-mono">
                              {user.email}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Dropdown Actions */}
                      <div className="space-y-1">
                        {isAdmin && (
                          <Link
                            href="/admin"
                            onClick={() => setUserMenuOpen(false)}
                            className={`w-full flex items-center gap-2.5 p-2 rounded-xl border transition-all ${
                              isDark
                                ? 'bg-white/[0.02] hover:bg-white/[0.06] border-white/[0.06] text-white'
                                : 'bg-zinc-50 dark:bg-white/[0.02] hover:bg-zinc-100 dark:hover:bg-white/[0.06] border-zinc-200/70 dark:border-white/[0.06]'
                            }`}
                          >
                            <div className="w-7 h-7 rounded-lg bg-orange-500/15 flex items-center justify-center text-orange-400 shrink-0">
                              <Shield className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-[12.5px] font-medium">Admin Console</span>
                          </Link>
                        )}

                        <Link
                          href="/pricing"
                          onClick={() => setUserMenuOpen(false)}
                          className={`w-full flex items-center justify-between p-2 rounded-xl border transition-all ${
                            isDark
                              ? 'bg-white/[0.02] hover:bg-white/[0.06] border-white/[0.06] text-white'
                              : 'bg-zinc-50 dark:bg-white/[0.02] hover:bg-zinc-100 dark:hover:bg-white/[0.06] border-zinc-200/70 dark:border-white/[0.06]'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-white/[0.08] flex items-center justify-center text-zinc-200 shrink-0">
                              <CreditCard className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-[12.5px] font-medium">Plan &amp; Billing</span>
                          </span>
                          <span className="text-[10px] font-mono uppercase text-zinc-400 font-semibold">
                            {userTier}
                          </span>
                        </Link>

                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            setAccountModalOpen(true);
                          }}
                          className={`w-full flex items-center gap-2.5 p-2 rounded-xl border transition-all cursor-pointer text-left ${
                            isDark
                              ? 'bg-white/[0.02] hover:bg-white/[0.06] border-white/[0.06] text-white'
                              : 'bg-zinc-50 dark:bg-white/[0.02] hover:bg-zinc-100 dark:hover:bg-white/[0.06] border-zinc-200/70 dark:border-white/[0.06]'
                          }`}
                        >
                          <div className="w-7 h-7 rounded-lg bg-white/[0.08] flex items-center justify-center text-zinc-200 shrink-0">
                            <Settings className="w-3.5 h-3.5" />
                          </div>
                          <span className="text-[12.5px] font-medium">Settings</span>
                        </button>
                      </div>

                      <div className={`h-px my-1.5 ${isDark ? 'bg-white/[0.08]' : 'bg-zinc-200 dark:bg-white/[0.08]'}`} />

                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          signOut();
                        }}
                        className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-[12px] font-medium text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5 shrink-0" />
                        <span>Log out</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openAuth('login')}
                    className={`rounded-lg px-3.5 py-1.5 sm:py-2 text-[12.5px] sm:text-[13px] font-medium transition-colors cursor-pointer ${
                      isDark
                        ? 'border border-white/[0.12] bg-white/[0.05] text-zinc-200 hover:bg-white/[0.1] hover:text-white'
                        : 'border border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.1]'
                    }`}
                  >
                    Log in
                  </button>
                  <button
                    onClick={() => openAuth('signup')}
                    className={`hidden xs:inline-block rounded-lg px-3.5 sm:px-4 py-1.5 sm:py-2 text-[12.5px] sm:text-[13px] font-semibold transition-colors shadow-sm cursor-pointer ${
                      isDark
                        ? 'bg-white text-zinc-950 hover:bg-zinc-200'
                        : 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200'
                    }`}
                  >
                    Get started
                  </button>
                </div>
              )}
            </div>
          </div>

        </nav>
      </header>

      {/* Global Spotlight Search & Command Modal */}
      <SearchCommandModal
        isOpen={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        onSelectTab={handleTabClick}
        onOpenAccountSettings={() => setAccountModalOpen(true)}
        user={user}
        isAdmin={isAdmin}
      />

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        defaultTab={authTab}
      />

      {accountModalOpen && user && (
        <AccountSettingsModal
          user={user}
          onClose={() => setAccountModalOpen(false)}
        />
      )}
    </>
  );
}
