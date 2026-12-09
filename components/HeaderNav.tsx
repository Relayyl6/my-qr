'use client';

import { useState, useRef, useEffect } from 'react';
import { signOut, getUserProfileAvatar } from '@/app/auth-actions';
import AuthModal from './AuthModal';
import Link from 'next/link';
import {
  LayoutGrid,
  Sparkles,
  CreditCard,
  Shield,
  Settings,
  ChevronDown,
  LogOut,
  Search,
  Volume2,
  VolumeX,
} from 'lucide-react';
import AccountSettingsModal from './AccountSettingsModal';
import SearchCommandModal from './SearchCommandModal';
import ThemeSoundControls from './ThemeSoundControls';
import { getOptimizedStorageUrl } from '@/lib/media';
import { getStoredPreferences, saveStoredPreferences, playAudioClick } from '@/lib/theme';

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
  const [soundEnabled, setSoundEnabled] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefs = getStoredPreferences();
    setSoundEnabled(prefs.soundEffects);
    const onPrefChange = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (typeof detail?.soundEffects === 'boolean') {
        setSoundEnabled(detail.soundEffects);
      }
    };
    window.addEventListener('dynamicqr-preferences-change', onPrefChange);
    return () => window.removeEventListener('dynamicqr-preferences-change', onPrefChange);
  }, []);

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

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    saveStoredPreferences({ soundEffects: next });
    if (next) playAudioClick(true);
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
      <header className="relative z-50 w-full transition-colors duration-200 backdrop-blur-xl bg-white/90 dark:bg-[#0A0C09]/92 border-b border-[#11140F]/10 dark:border-white/10 text-[#11140F] dark:text-white font-sans">
        {/* System Broadcast Announcement */}
        {announcementBanner && (
          <div className="bg-gradient-to-r from-[#11140F] via-[#1B2B20] to-[#11140F] text-white px-4 py-1.5 text-[12px] font-medium text-center flex items-center justify-center gap-2 shrink-0">
            <span className="px-1.5 py-0.5 rounded bg-[#34D399]/20 border border-[#34D399]/30 text-[#34D399] text-[9.5px] font-mono uppercase tracking-wider font-bold">
              SYSTEM BROADCAST
            </span>
            <span className="truncate">{announcementBanner}</span>
          </div>
        )}

        <nav className="max-w-[1160px] mx-auto px-3 sm:px-6 md:px-8">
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

              <div className="hidden lg:flex items-center gap-0.5">
                <a
                  href="#routing"
                  className="px-2.5 py-1.5 rounded-lg text-[13px] font-medium text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/5 transition-colors"
                >
                  Routing
                </a>
                <a
                  href="#tools"
                  className="px-2.5 py-1.5 rounded-lg text-[13px] font-medium text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/5 transition-colors"
                >
                  Tools
                </a>
                <a
                  href="#studio"
                  className="px-2.5 py-1.5 rounded-lg text-[13px] font-medium text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/5 transition-colors"
                >
                  Studio
                </a>
                <Link
                  href="/pricing"
                  className="px-2.5 py-1.5 rounded-lg text-[13px] font-medium text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/5 transition-colors"
                >
                  Pricing
                </Link>
              </div>
            </div>

            {/* Center: Segmented View Switch (App / Overview) */}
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

            {/* Right: Icon-Only Theme Switcher, Wider Search Bar, and Profile / Auth */}
            <div className="flex items-center gap-2 shrink-0">
              {/* When user is logged in, Sound Toggle lives cleanly inside the Profile dropdown */}
              <ThemeSoundControls showSound={!user} />

              {/* Wider Quick Search Spotlight Pill */}
              <button
                type="button"
                onClick={() => {
                  playAudioClick();
                  setSearchModalOpen(true);
                }}
                className="flex items-center justify-center lg:justify-between w-9 h-9 lg:w-[195px] xl:w-[225px] lg:px-3.5 rounded-full border border-[#11140F]/12 dark:border-white/12 bg-white dark:bg-[#11140F] hover:bg-[#F4F6F2] dark:hover:bg-[#171C14] text-[#11140F] dark:text-white transition-all cursor-pointer group shrink-0 shadow-2xs"
                title="Quick Search & Command Palette (⌘K / Ctrl+K)"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Search className="w-4 h-4 text-[#2F6B4F] dark:text-[#34D399] group-hover:scale-105 transition-transform shrink-0 stroke-[2.2]" />
                  <span className="hidden lg:inline text-[12.5px] font-medium text-[#11140F]/55 dark:text-white/55 group-hover:text-[#11140F] dark:group-hover:text-white truncate">
                    Search platform...
                  </span>
                </span>
                <kbd className="hidden lg:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-mono font-medium border border-[#11140F]/12 dark:border-white/15 bg-[#F4F6F2] dark:bg-white/10 text-[#11140F]/55 dark:text-white/60 shrink-0">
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
                    className="flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 w-9 h-9 sm:w-auto sm:h-9 p-0 sm:pl-1 sm:pr-3 rounded-full border border-[#11140F]/12 dark:border-white/12 bg-white dark:bg-[#11140F] hover:bg-[#F4F6F2] dark:hover:bg-[#171C14] text-[#11140F] dark:text-white transition-all cursor-pointer group shrink-0 shadow-2xs"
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

                  {/* Solid, Opaque High-Z-Index Profile Dropdown with Sound Toggle Inside */}
                  {userMenuOpen && (
                    <div className="absolute right-0 top-full mt-2 w-68 min-w-[264px] rounded-2xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#10130E] text-[#11140F] dark:text-white shadow-[0_24px_60px_-10px_rgba(0,0,0,0.45)] p-2 z-[100]">
                      <div className="relative rounded-xl overflow-hidden mb-1.5 bg-[#11140F] border border-white/10 p-3 text-white">
                        <div className="absolute inset-0 bg-gradient-to-br from-[#2F6B4F]/45 via-[#11140F] to-[#080907] pointer-events-none" />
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
                            className="w-full flex items-center gap-2.5 p-2 rounded-xl border border-[#11140F]/8 dark:border-white/10 bg-[#F4F6F2] dark:bg-[#161B13] hover:bg-[#EAECE6] dark:hover:bg-[#1D2419] transition-all"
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
                          className="w-full flex items-center justify-between p-2 rounded-xl border border-[#11140F]/8 dark:border-white/10 bg-[#F4F6F2] dark:bg-[#161B13] hover:bg-[#EAECE6] dark:hover:bg-[#1D2419] transition-all"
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

                        {/* Sound Effects Toggle Inside Profile Dropdown */}
                        <button
                          type="button"
                          onClick={handleToggleSound}
                          className="w-full flex items-center justify-between p-2 rounded-xl border border-[#11140F]/8 dark:border-white/10 bg-[#F4F6F2] dark:bg-[#161B13] hover:bg-[#EAECE6] dark:hover:bg-[#1D2419] transition-all cursor-pointer text-left"
                        >
                          <span className="flex items-center gap-2.5">
                            <div
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                soundEnabled
                                  ? 'bg-[#2F6B4F]/15 dark:bg-[#34D399]/20 text-[#2F6B4F] dark:text-[#34D399]'
                                  : 'bg-[#11140F]/8 dark:bg-white/10 text-[#11140F]/55 dark:text-white/55'
                              }`}
                            >
                              {soundEnabled ? (
                                <Volume2 className="w-3.5 h-3.5" />
                              ) : (
                                <VolumeX className="w-3.5 h-3.5" />
                              )}
                            </div>
                            <span className="text-[12.5px] font-semibold">UI Sound Effects</span>
                          </span>
                          <span
                            className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-full ${
                              soundEnabled
                                ? 'bg-[#34D399]/20 text-[#1F563C] dark:text-[#34D399]'
                                : 'bg-[#11140F]/10 dark:bg-white/10 text-[#11140F]/55 dark:text-white/55'
                            }`}
                          >
                            {soundEnabled ? 'ON' : 'OFF'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            setAccountModalOpen(true);
                          }}
                          className="w-full flex items-center gap-2.5 p-2 rounded-xl border border-[#11140F]/8 dark:border-white/10 bg-[#F4F6F2] dark:bg-[#161B13] hover:bg-[#EAECE6] dark:hover:bg-[#1D2419] transition-all cursor-pointer text-left"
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
                    className="hidden sm:inline-flex rounded-full px-3.5 py-2 text-[12.5px] font-medium border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#11140F] text-[#11140F] dark:text-white hover:bg-[#EEF0EA] dark:hover:bg-[#1A1F17] transition-colors cursor-pointer"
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
