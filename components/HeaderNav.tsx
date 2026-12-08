'use client';

import { useState, useRef, useEffect } from 'react';
import { signOut, getUserProfileAvatar } from '@/app/auth-actions';
import AuthModal from './AuthModal';
import Link from 'next/link';
import { LayoutGrid, Sparkles, CreditCard, Shield, Settings, ChevronDown, LogOut, Search } from 'lucide-react';
import AccountSettingsModal from './AccountSettingsModal';
import SearchCommandModal from './SearchCommandModal';
import ThemeSoundControls from './ThemeSoundControls';
import { getOptimizedStorageUrl } from '@/lib/media';
import { playAudioClick } from '@/lib/theme';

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

function QrMark({ className = 'w-5 h-5', fill = 'currentColor' }: { className?: string; fill?: string }) {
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
    playAudioClick();
    setAuthTab(tab);
    setAuthOpen(true);
  };

  const handleTabClick = (tab: 'workspace' | 'overview') => {
    playAudioClick();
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

  return (
    <>
      <header className="w-full transition-colors duration-200 backdrop-blur-xl bg-white/85 dark:bg-[#0A0C09]/85 border-b border-[#11140F]/10 dark:border-white/10 text-[#11140F] dark:text-white">
        {/* System Broadcast Announcement */}
        {announcementBanner && (
          <div className="bg-gradient-to-r from-[#11140F] via-[#1B2B20] to-[#11140F] text-white px-4 py-1.5 text-[12px] font-medium text-center flex items-center justify-center gap-2 shrink-0">
            <span className="px-1.5 py-0.5 rounded bg-[#34D399]/20 border border-[#34D399]/30 text-[#34D399] text-[9.5px] font-mono uppercase tracking-wider font-bold">
              SYSTEM BROADCAST
            </span>
            <span className="truncate">{announcementBanner}</span>
          </div>
        )}

        <nav className="max-w-[1280px] mx-auto px-3 sm:px-6 md:px-8">
          <div className="h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
            {/* Left: Brand Logo & Editorial SaaS Navigation Links */}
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
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center bg-[#11140F] dark:bg-white/10 text-white group-hover:bg-[#2F6B4F] dark:group-hover:bg-[#34D399]/20 transition-colors shadow-2xs">
                  <QrMark className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="#FFFFFF" />
                </div>
                <span className="font-bold tracking-tight text-[15px] sm:text-[17px] text-[#11140F] dark:text-white">
                  DynamicQR
                </span>
              </a>

              {/* Clean Desktop Navigation Links */}
              <div className="hidden lg:flex items-center gap-0.5">
                <a
                  href="#routing"
                  className="px-3 py-1.5 rounded-lg text-[13px] font-medium text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/5 transition-colors"
                >
                  Routing
                </a>
                <a
                  href="#tools"
                  className="px-3 py-1.5 rounded-lg text-[13px] font-medium text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/5 transition-colors"
                >
                  Tools
                </a>
                <a
                  href="#studio"
                  className="px-3 py-1.5 rounded-lg text-[13px] font-medium text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/5 transition-colors"
                >
                  Studio
                </a>
                <Link
                  href="/pricing"
                  className="px-3 py-1.5 rounded-lg text-[13px] font-medium text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/5 transition-colors"
                >
                  Pricing
                </Link>
              </div>
            </div>

            {/* Center: Clean Segmented View Switch (Workspace vs Overview) */}
            <div className="flex items-center p-0.5 sm:p-1 rounded-full border border-[#11140F]/10 dark:border-white/12 bg-[#EEF0EA]/80 dark:bg-white/[0.06] shrink-0">
              <button
                type="button"
                onClick={() => handleTabClick('workspace')}
                className={`px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-[12.5px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'workspace'
                    ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] shadow-xs'
                    : 'text-[#11140F]/65 dark:text-white/65 hover:text-[#11140F] dark:hover:text-white'
                }`}
                title="Switch to Workspace"
              >
                <LayoutGrid className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden xs:inline">Workspace</span>
                <span className="xs:hidden">App</span>
                {user && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      activeTab === 'workspace' ? 'bg-[#34D399]' : 'bg-[#2F6B4F] dark:bg-[#34D399]'
                    }`}
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleTabClick('overview')}
                className={`px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-[12.5px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'overview'
                    ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] shadow-xs'
                    : 'text-[#11140F]/65 dark:text-white/65 hover:text-[#11140F] dark:hover:text-white'
                }`}
                title="Switch to Product Overview"
              >
                <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="hidden sm:inline">Overview</span>
                <span className="sm:hidden">Tour</span>
              </button>
            </div>

            {/* Right: Theme (Light/Dark/Auto) + Sound, Search, and Profile / Auth */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <ThemeSoundControls />

              {/* Quick Search Spotlight Button */}
              <button
                type="button"
                onClick={() => {
                  playAudioClick();
                  setSearchModalOpen(true);
                }}
                className="flex items-center justify-center w-9 h-9 xl:w-auto xl:h-9 xl:px-3 rounded-full border border-[#11140F]/12 dark:border-white/12 bg-white/80 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/12 text-[#11140F] dark:text-white transition-all cursor-pointer group shrink-0"
                title="Quick Search & Command Palette (⌘K / Ctrl+K)"
              >
                <Search className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] group-hover:scale-105 transition-transform shrink-0 stroke-[2.2]" />
                <span className="hidden xl:inline text-[12px] font-medium text-[#11140F]/65 dark:text-white/70 group-hover:text-[#11140F] dark:group-hover:text-white ml-2">
                  Search
                </span>
                <kbd className="hidden 2xl:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-mono font-medium border border-[#11140F]/12 dark:border-white/15 bg-[#11140F]/5 dark:bg-white/10 text-[#11140F]/55 dark:text-white/60 ml-2">
                  <span>⌘</span>K
                </kbd>
              </button>

              {user ? (
                <div className="relative" ref={userMenuRef}>
                  <button
                    type="button"
                    onClick={() => {
                      playAudioClick();
                      setUserMenuOpen((prev) => !prev);
                    }}
                    className="flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 w-9 h-9 sm:w-auto sm:h-9 p-0 sm:pl-1 sm:pr-3 rounded-full border border-[#11140F]/12 dark:border-white/12 bg-white/80 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/12 text-[#11140F] dark:text-white transition-all cursor-pointer group shrink-0"
                    aria-expanded={userMenuOpen}
                    aria-haspopup="true"
                    title={displayName}
                  >
                    <div className="w-7 h-7 rounded-full overflow-hidden bg-gradient-to-tr from-[#2F6B4F] via-emerald-500 to-[#34D399] text-white font-bold text-xs flex items-center justify-center ring-1 ring-[#11140F]/10 dark:ring-white/20 shrink-0">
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

                    <span className="hidden md:inline text-[12.5px] font-semibold tracking-tight max-w-[110px] truncate">
                      {displayName}
                    </span>

                    <ChevronDown
                      className={`hidden md:inline w-3.5 h-3.5 transition-transform duration-200 ${
                        userMenuOpen
                          ? 'rotate-180 text-[#2F6B4F] dark:text-[#34D399]'
                          : 'text-[#11140F]/50 dark:text-white/50'
                      }`}
                    />
                  </button>

                  {userMenuOpen && (
                    <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl border border-[#11140F]/12 dark:border-white/10 bg-white/98 dark:bg-[#101211]/98 text-[#11140F] dark:text-white shadow-2xl p-2 z-50 backdrop-blur-xl">
                      <div className="relative rounded-xl overflow-hidden mb-1.5 bg-[#11140F] border border-white/10 p-3 text-white">
                        <div className="absolute inset-0 bg-gradient-to-br from-[#2F6B4F]/40 via-[#11140F] to-[#080907] pointer-events-none" />
                        <div className="relative z-10 flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-[#34D399] bg-[#161B13] text-white font-bold text-xs flex items-center justify-center shrink-0">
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
                              <span className="text-[13px] font-bold text-white truncate">{displayName}</span>
                              <span className="text-[9.5px] font-mono font-bold uppercase text-[#34D399] shrink-0">
                                {isAdmin ? 'Admin' : userTier}
                              </span>
                            </div>
                            <p className="text-[11px] text-white/60 truncate font-mono">
                              {user.email}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1">
                        {isAdmin && (
                          <Link
                            href="/admin"
                            onClick={() => setUserMenuOpen(false)}
                            className="w-full flex items-center gap-2.5 p-2 rounded-xl border border-[#11140F]/6 dark:border-white/[0.06] bg-[#F7F8F5] dark:bg-white/[0.03] hover:bg-[#EEF0EA] dark:hover:bg-white/[0.07] transition-all"
                          >
                            <div className="w-7 h-7 rounded-lg bg-amber-500/15 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                              <Shield className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-[12.5px] font-semibold">Admin Console</span>
                          </Link>
                        )}

                        <Link
                          href="/pricing"
                          onClick={() => setUserMenuOpen(false)}
                          className="w-full flex items-center justify-between p-2 rounded-xl border border-[#11140F]/6 dark:border-white/[0.06] bg-[#F7F8F5] dark:bg-white/[0.03] hover:bg-[#EEF0EA] dark:hover:bg-white/[0.07] transition-all"
                        >
                          <span className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-[#2F6B4F]/12 dark:bg-[#34D399]/15 flex items-center justify-center text-[#2F6B4F] dark:text-[#34D399] shrink-0">
                              <CreditCard className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-[12.5px] font-semibold">Plan &amp; Billing</span>
                          </span>
                          <span className="text-[10px] font-mono uppercase text-[#2F6B4F] dark:text-[#34D399] font-semibold">
                            {userTier}
                          </span>
                        </Link>

                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            setAccountModalOpen(true);
                          }}
                          className="w-full flex items-center gap-2.5 p-2 rounded-xl border border-[#11140F]/6 dark:border-white/[0.06] bg-[#F7F8F5] dark:bg-white/[0.03] hover:bg-[#EEF0EA] dark:hover:bg-white/[0.07] transition-all cursor-pointer text-left"
                        >
                          <div className="w-7 h-7 rounded-lg bg-[#2F6B4F]/12 dark:bg-[#34D399]/15 flex items-center justify-center text-[#2F6B4F] dark:text-[#34D399] shrink-0">
                            <Settings className="w-3.5 h-3.5" />
                          </div>
                          <span className="text-[12.5px] font-semibold">Settings</span>
                        </button>
                      </div>

                      <div className="h-px my-1.5 bg-[#11140F]/10 dark:bg-white/10" />

                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          signOut();
                        }}
                        className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-[12px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5 shrink-0" />
                        <span>Log out</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    onClick={() => openAuth('login')}
                    className="hidden sm:inline-flex rounded-full px-3.5 py-2 text-[12.5px] font-medium border border-[#11140F]/15 dark:border-white/15 bg-white/80 dark:bg-white/[0.06] text-[#11140F] dark:text-white hover:bg-[#EEF0EA] dark:hover:bg-white/12 transition-colors cursor-pointer"
                  >
                    Log in
                  </button>
                  <button
                    onClick={() => openAuth('signup')}
                    className="rounded-full px-4 py-2 text-[12.5px] font-semibold bg-[#34D399] text-[#080907] hover:bg-[#2EC48D] transition-colors shadow-xs cursor-pointer"
                  >
                    Get started
                  </button>
                </div>
              )}
            </div>
          </div>
        </nav>
      </header>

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
