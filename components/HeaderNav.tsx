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
  SlidersHorizontal,
  ChevronDown,
  LogOut,
  Search,
  Volume2,
  VolumeX,
  Sun,
  Moon,
  Laptop,
} from 'lucide-react';
import AccountSettingsModal from './AccountSettingsModal';
import BillingGraceNoticeModal from './BillingGraceNoticeModal';
import SearchCommandModal from './SearchCommandModal';
import ThemeSoundControls from './ThemeSoundControls';
import { getOptimizedStorageUrl } from '@/lib/media';
import {
  ThemeMode,
  getStoredPreferences,
  saveStoredPreferences,
  playAudioClick,
} from '@/lib/theme';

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

const DROPDOWN_THEMES: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: 'light', label: 'Light mode', icon: Sun },
  { id: 'dark', label: 'Dark mode', icon: Moon },
  { id: 'system', label: 'Auto (System)', icon: Laptop },
];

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
  const [postAuthNext, setPostAuthNext] = useState<string | null>(null);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>('system');
  const [headerHidden, setHeaderHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const lastScrollYRef = useRef(0);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const y = window.scrollY || 0;
        setScrolled(y > 32);

        if (userMenuOpen || searchModalOpen || authOpen || accountModalOpen) {
          setHeaderHidden(false);
          lastScrollYRef.current = y;
          return;
        }

        const footer = document.getElementById('footer');
        const nearFooter = footer ? footer.getBoundingClientRect().top <= 120 : false;
        const delta = y - lastScrollYRef.current;

        if (y <= 40) {
          setHeaderHidden(false);
        } else if (nearFooter) {
          setHeaderHidden(true);
        } else if (delta > 8 && y > 96) {
          setHeaderHidden(true);
        } else if (delta < -6) {
          setHeaderHidden(false);
        }
        lastScrollYRef.current = y;
      });
    };

    lastScrollYRef.current = window.scrollY || 0;
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [userMenuOpen, searchModalOpen, authOpen, accountModalOpen]);

  useEffect(() => {
    const prefs = getStoredPreferences();
    setSoundEnabled(prefs.soundEffects);
    setThemeMode(prefs.theme);

    const onThemeChange = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.theme) setThemeMode(detail.theme);
    };

    const onPrefChange = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.theme) setThemeMode(detail.theme);
      if (typeof detail?.soundEffects === 'boolean') {
        setSoundEnabled(detail.soundEffects);
      }
    };

    window.addEventListener('dynamicqr-theme-change', onThemeChange);
    window.addEventListener('dynamicqr-preferences-change', onPrefChange);
    return () => {
      window.removeEventListener('dynamicqr-theme-change', onThemeChange);
      window.removeEventListener('dynamicqr-preferences-change', onPrefChange);
    };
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
    let cancelled = false;
    const avatarStorageKey = user?.id ? `dynamicqr_user_avatar_${user.id}` : null;

    if (user?.avatarUrl) {
      setAvatarUrl(user.avatarUrl);
      setAvatarError(false);
    } else if (avatarStorageKey) {
      try {
        const cached = typeof window !== 'undefined' ? localStorage.getItem(avatarStorageKey) : null;
        setAvatarUrl(cached || null);
        setAvatarError(false);
      } catch (e) {
        setAvatarUrl(null);
      }
    } else {
      setAvatarUrl(null);
      setAvatarError(false);
    }

    if (user?.id && avatarStorageKey) {
      getUserProfileAvatar()
        .then((serverUrl) => {
          if (cancelled) return;
          if (serverUrl) {
            setAvatarUrl(serverUrl);
            setAvatarError(false);
            try {
              localStorage.setItem(avatarStorageKey, serverUrl);
            } catch (e) {}
          } else {
            try {
              localStorage.removeItem(avatarStorageKey);
            } catch (e) {}
            if (!user?.avatarUrl) {
              setAvatarUrl(null);
              setAvatarError(false);
            }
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
    return () => {
      cancelled = true;
      window.removeEventListener('dynamicqr-avatar-change', handleAvatarChange);
    };
  }, [user?.id, user?.avatarUrl]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const authParam = (params.get('auth') || '').toLowerCase();
    const rawNext = params.get('next') || '';
    const safeNext =
      rawNext.startsWith('/') &&
      !rawNext.startsWith('//') &&
      !rawNext.includes('\\') &&
      !/[?&]auth=/i.test(rawNext)
        ? rawNext
        : null;
    if (user && safeNext && (authParam === 'signin' || authParam === 'login' || authParam === 'signup' || authParam === 'register')) {
      window.location.href = safeNext;
      return;
    }
    if (!user && (authParam === 'signin' || authParam === 'login')) {
      setPostAuthNext(safeNext);
      setAuthTab('login');
      setAuthOpen(true);
    } else if (!user && (authParam === 'signup' || authParam === 'register')) {
      setPostAuthNext(safeNext);
      setAuthTab('signup');
      setAuthOpen(true);
    }
  }, [user]);

  const openAuth = (tab: 'login' | 'signup') => {
    playAudioClick();
    setAuthTab(tab);
    setAuthOpen(true);
  };

  const handleSelectTheme = (nextTheme: ThemeMode) => {
    setThemeMode(nextTheme);
    saveStoredPreferences({ theme: nextTheme });
    playAudioClick(false);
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
      <header
        style={{
          transform: headerHidden
            ? 'translate3d(0, calc(-100% - var(--announcement-bar-height, 0px)), 0)'
            : 'translate3d(0, 0, 0)',
        }}
        className={`relative z-50 w-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] text-[#11140F] dark:text-white font-sans will-change-transform ${
          headerHidden ? 'pointer-events-none opacity-0' : 'opacity-100'
        } ${
          scrolled
            ? 'bg-[#F7F8F5]/85 dark:bg-[#080907]/85 backdrop-blur-md border-b border-[#11140F]/10 dark:border-white/10'
            : 'bg-transparent border-b-0'
        }`}
      >
        {/* System Broadcast Announcement */}
        {announcementBanner && (
          <div className="bg-gradient-to-r from-[#11140F] via-[#1B2B20] to-[#11140F] text-white px-4 py-1.5 text-[12px] font-medium text-center flex items-center justify-center gap-2 shrink-0">
            <span className="px-1.5 py-0.5 rounded bg-[#34D399]/20 border border-[#34D399]/30 text-[#34D399] text-[9.5px] font-mono uppercase tracking-wider font-bold">
              SYSTEM BROADCAST
            </span>
            <span className="truncate">{announcementBanner}</span>
          </div>
        )}

        <nav className="max-w-[1380px] mx-auto px-2.5 sm:px-6 md:px-8">
          <div className="h-16 sm:h-[68px] flex items-center justify-between gap-1 sm:gap-4">
            {/* Left: Clean Brand Logo Only */}
            <div className="flex items-center shrink-0">
              <a
                href="#workspace"
                onClick={(e) => {
                  if (onTabChange) {
                    e.preventDefault();
                    handleTabClick(user ? 'workspace' : 'overview');
                  }
                }}
                className="flex items-center gap-1.5 sm:gap-2.5 group cursor-pointer"
              >
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center bg-[#11140F] dark:bg-white/10 text-white group-hover:bg-[#007A52] dark:group-hover:bg-[#00E9A3]/20 transition-colors shadow-2xs shrink-0">
                  <QrMark className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="#FFFFFF" />
                </div>
                <span className="hidden xxs:inline font-bold tracking-tight text-[13.5px] min-[380px]:text-[14.5px] sm:text-[17.5px] text-[#11140F] dark:text-white whitespace-nowrap">
                  DynamicQR
                </span>
              </a>
            </div>

            {/* Center: Segmented View Switch (App / Overview) */}
            <div className="flex items-center p-0.5 sm:p-1 rounded-full border border-[#11140F]/10 dark:border-white/15 bg-[#EEF0EA]/80 dark:bg-white/[0.06] shrink-0">
              <button
                type="button"
                onClick={() => handleTabClick('workspace')}
                className={`min-h-[38px] px-2 min-[380px]:px-2.5 sm:px-4 py-1.5 rounded-full text-[11.5px] min-[380px]:text-[12px] sm:text-[13px] font-semibold flex items-center gap-1 sm:gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'workspace'
                    ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] shadow-xs'
                    : 'text-[#11140F]/65 dark:text-white/65 hover:text-[#11140F] dark:hover:text-white'
                }`}
                title="Switch to Workspace"
              >
                <LayoutGrid className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="hidden xs:inline">Workspace</span>
                <span className="xs:hidden">App</span>
                {user && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      activeTab === 'workspace' ? 'bg-[#00E9A3]' : 'bg-[#007A52] dark:bg-[#00E9A3]'
                    }`}
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleTabClick('overview')}
                className={`min-h-[38px] px-2 min-[380px]:px-2.5 sm:px-4 py-1.5 rounded-full text-[11.5px] min-[380px]:text-[12px] sm:text-[13px] font-semibold flex items-center gap-1 sm:gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'overview'
                    ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] shadow-xs'
                    : 'text-[#11140F]/65 dark:text-white/65 hover:text-[#11140F] dark:hover:text-white'
                }`}
                title="Switch to Product Overview"
              >
                <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span className="hidden sm:inline">Overview</span>
                <span className="sm:hidden">Tour</span>
              </button>
            </div>

            {/* Right: Wider Search Bar + Profile Dropdown (Theme & Sound live inside Account Dropdown) */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* For signed-out visitors: full segmented switcher on >= sm, single circular icon cycle on mobile */}
              {!user && (
                <>
                  <div className="hidden sm:flex">
                    <ThemeSoundControls showSound={false} />
                  </div>
                  <div className="flex sm:hidden">
                    <ThemeSoundControls compact showSound={false} />
                  </div>
                </>
              )}

              {/* Wider Quick Search Spotlight Pill */}
              <button
                type="button"
                onClick={() => {
                  playAudioClick();
                  setSearchModalOpen(true);
                }}
                className="flex items-center justify-center md:justify-between w-9 h-9 sm:w-11 sm:h-11 md:h-10 md:w-[210px] lg:w-[250px] md:px-3.5 rounded-full border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#11140F] hover:bg-[#F4F6F2] dark:hover:bg-[#171C14] text-[#11140F] dark:text-white transition-all cursor-pointer group shrink-0 shadow-sm"
                title="Quick Search & Command Palette (⌘K / Ctrl+K)"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Search className="w-[18px] h-[18px] md:w-4 md:h-4 text-[#007A52] dark:text-[#00E9A3] group-hover:scale-105 transition-transform shrink-0 stroke-[2.2]" />
                  <span className="hidden md:inline text-[12.5px] font-medium text-[#11140F]/55 dark:text-white/55 group-hover:text-[#11140F] dark:group-hover:text-white truncate">
                    Search platform...
                  </span>
                </span>
                <kbd className="hidden md:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-mono font-medium border border-[#11140F]/15 dark:border-white/15 bg-[#F4F6F2] dark:bg-white/10 text-[#11140F]/55 dark:text-white/60 shrink-0">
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
                    className="flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 w-11 h-11 sm:w-auto sm:h-10 p-0 sm:pl-1.5 sm:pr-3 rounded-full border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#11140F] hover:bg-[#F4F6F2] dark:hover:bg-[#171C14] text-[#11140F] dark:text-white transition-all cursor-pointer group shrink-0 shadow-sm"
                    aria-expanded={userMenuOpen}
                    aria-haspopup="true"
                    title={displayName}
                  >
                    <div className="w-8 h-8 sm:w-7 sm:h-7 rounded-full overflow-hidden bg-gradient-to-tr from-[#007A52] via-[#00A876] to-[#00E9A3] text-[#05120C] font-bold text-xs flex items-center justify-center ring-1 ring-[#11140F]/10 dark:ring-white/20 shrink-0">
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

                    <span className="hidden sm:inline text-[12.5px] font-semibold tracking-tight max-w-[115px] truncate">
                      {displayName}
                    </span>

                    <ChevronDown
                      className={`hidden sm:inline w-3.5 h-3.5 transition-transform duration-200 ${
                        userMenuOpen
                          ? 'rotate-180 text-[#007A52] dark:text-[#00E9A3]'
                          : 'text-[#11140F]/50 dark:text-white/50'
                      }`}
                    />
                  </button>

                  {/* Solid Opaque Account Dropdown: Theme Switcher + Settings + Circular Sound Toggle */}
                  {userMenuOpen && (
                    <div className="absolute right-0 top-full mt-2 w-[272px] rounded-2xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#10130E] text-[#11140F] dark:text-white shadow-[0_24px_60px_-10px_rgba(0,0,0,0.45)] p-2 z-[100]">
                      {/* Identity Header */}
                      <div className="relative rounded-xl overflow-hidden mb-1.5 bg-[#11140F] border border-white/10 p-3 text-white">
                        <div className="absolute inset-0 bg-gradient-to-br from-[#007A52]/45 via-[#11140F] to-[#080907] pointer-events-none" />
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

                      <div className="space-y-1.5">
                        {isAdmin && (
                          <Link
                            href="/admin"
                            onClick={() => setUserMenuOpen(false)}
                            className="w-full flex items-center gap-2.5 p-2 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F4F6F2] dark:bg-[#161B13] hover:bg-[#EAECE6] dark:hover:bg-[#1D2419] transition-all"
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
                          className="w-full flex items-center justify-between p-2 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F4F6F2] dark:bg-[#161B13] hover:bg-[#EAECE6] dark:hover:bg-[#1D2419] transition-all"
                        >
                          <span className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-[#007A52]/12 dark:bg-[#00E9A3]/15 flex items-center justify-center text-[#007A52] dark:text-[#00E9A3] shrink-0">
                              <CreditCard className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-[12.5px] font-semibold">Plan &amp; Billing</span>
                          </span>
                          <span className="text-[10px] font-mono uppercase text-[#007A52] dark:text-[#00E9A3] font-semibold">
                            {userTier}
                          </span>
                        </Link>

                        <Link
                          href="/settings"
                          onClick={() => setUserMenuOpen(false)}
                          className="w-full flex items-center gap-2.5 p-2 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F4F6F2] dark:bg-[#161B13] hover:bg-[#EAECE6] dark:hover:bg-[#1D2419] transition-all"
                        >
                          <div className="w-7 h-7 rounded-lg bg-[#007A52]/12 dark:bg-[#00E9A3]/15 flex items-center justify-center text-[#007A52] dark:text-[#00E9A3] shrink-0">
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                          </div>
                          <span className="text-[12.5px] font-semibold">Workspace Settings</span>
                        </Link>

                        {/* Appearance Theme Switcher Inside Account Dropdown */}
                        <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F4F6F2] dark:bg-[#161B13]">
                          <span className="text-[12px] font-semibold text-[#11140F]/75 dark:text-white/75 pl-0.5">
                            Theme
                          </span>
                          <div
                            role="group"
                            aria-label="Theme mode"
                            className="flex items-center p-0.5 rounded-full border border-[#11140F]/10 dark:border-white/15 bg-white dark:bg-[#0D100C] gap-0.5"
                          >
                            {DROPDOWN_THEMES.map((m) => {
                              const Icon = m.icon;
                              const active = themeMode === m.id;
                              return (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => handleSelectTheme(m.id)}
                                  title={m.label}
                                  aria-label={m.label}
                                  aria-pressed={active}
                                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                                    active
                                      ? 'bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#080907] shadow-xs'
                                      : 'text-[#11140F]/55 dark:text-white/55 hover:text-[#11140F] dark:hover:text-white'
                                  }`}
                                >
                                  <Icon className="w-3.5 h-3.5" />
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Settings + Circular Sound Toggle Side-by-Side */}
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setUserMenuOpen(false);
                              setAccountModalOpen(true);
                            }}
                            className="flex-1 flex items-center gap-2.5 p-2 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F4F6F2] dark:bg-[#161B13] hover:bg-[#EAECE6] dark:hover:bg-[#1D2419] transition-all cursor-pointer text-left"
                          >
                            <div className="w-7 h-7 rounded-lg bg-[#007A52]/12 dark:bg-[#00E9A3]/15 flex items-center justify-center text-[#007A52] dark:text-[#00E9A3] shrink-0">
                              <Settings className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-[12.5px] font-semibold">Settings</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleToggleSound}
                            title={soundEnabled ? 'UI Sound Effects: ON' : 'UI Sound Effects: OFF'}
                            aria-label={soundEnabled ? 'Disable UI sound effects' : 'Enable UI sound effects'}
                            aria-pressed={soundEnabled}
                            className={`w-11 h-11 rounded-full border flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                              soundEnabled
                                ? 'border-[#007A52]/45 dark:border-[#00E9A3]/50 bg-[#007A52]/12 dark:bg-[#00E9A3]/20 text-[#007A52] dark:text-[#00E9A3]'
                                : 'border-[#11140F]/10 dark:border-white/10 bg-[#F4F6F2] dark:bg-[#161B13] text-[#11140F]/55 dark:text-white/55 hover:text-[#11140F] dark:hover:text-white'
                            }`}
                          >
                            {soundEnabled ? (
                              <Volume2 className="w-4 h-4" />
                            ) : (
                              <VolumeX className="w-4 h-4" />
                            )}
                          </button>
                        </div>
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
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <button
                    onClick={() => openAuth('login')}
                    className="hidden sm:inline-flex min-h-[44px] sm:min-h-[40px] items-center rounded-full px-3.5 py-2 text-[12.5px] font-medium border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#11140F] text-[#11140F] dark:text-white hover:bg-[#EEF0EA] dark:hover:bg-[#1A1F17] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Log in
                  </button>
                  <button
                    onClick={() => openAuth('signup')}
                    className="min-h-[44px] sm:min-h-[40px] inline-flex items-center rounded-full px-3 xxs:px-3.5 sm:px-4 py-1.5 text-[12px] sm:text-[13px] font-semibold bg-[#34D399] text-[#080907] hover:bg-[#2EC48D] transition-colors shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span className="sm:hidden">Start</span>
                    <span className="hidden sm:inline">Get started</span>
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
        onClose={() => {
          setAuthOpen(false);
          setPostAuthNext(null);
        }}
        defaultTab={authTab}
        nextUrl={postAuthNext}
      />

      {accountModalOpen && user && (
        <AccountSettingsModal
          user={user}
          onClose={() => setAccountModalOpen(false)}
        />
      )}

      {user && <BillingGraceNoticeModal userId={user.id} />}
    </>
  );
}
