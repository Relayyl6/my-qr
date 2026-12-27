'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  LayoutGrid,
  QrCode,
  Link2,
  Sparkles,
  Globe,
  Mail,
  Contact,
  Store,
  Wifi,
  Settings,
  Shield,
  Activity,
  TrendingUp,
  Video,
  AtSign,
  Plus,
  Menu,
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Share2,
  BarChart3,
  Layers,
  CreditCard,
  Search,
  LogOut,
} from 'lucide-react';
import SearchCommandModal from '@/components/SearchCommandModal';
import { signOut } from '@/app/auth-actions';
import { getOptimizedStorageUrl } from '@/lib/media';
import { restoreSidebarScroll, writeSidebarScrollTop } from '@/lib/sidebarScroll';

interface SubpageUser {
  id: string;
  email: string;
  name: string | null;
  tier?: string;
  avatarUrl?: string | null;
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

export interface SidebarLinkItem {
  id: string;
  shortCode: string;
  label: string | null;
  published: boolean;
  isArchived?: boolean;
  scanCount: number;
}

/**
 * Shared persistent Workspace Sidebar frame for standalone routes
 * (/analytics, /pages, /integrations, /settings, /links/[id]) so navigation stays unified
 * with WorkspaceShell instead of dropping users onto isolated screens.
 */
export function WorkspaceSubpageLayout({
  user,
  isAdmin = false,
  activeLinksCount = 0,
  sidebarLinks = [],
  children,
}: {
  user: SubpageUser | null;
  isAdmin?: boolean;
  activeLinksCount?: number;
  sidebarLinks?: SidebarLinkItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname() || '';
  const [collapsed, setCollapsed] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [linksDropdownOpen, setLinksDropdownOpen] = useState(() => pathname.startsWith('/links/'));
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandInitialQuery, setCommandInitialQuery] = useState('');
  const sidebarNavRef = React.useRef<HTMLDivElement | null>(null);
  const sidebarScrollReadyRef = React.useRef(false);

  useEffect(() => {
    if (pathname.startsWith('/links/')) {
      setLinksDropdownOpen(true);
    }
  }, [pathname]);

  useEffect(() => {
    sidebarScrollReadyRef.current = false;
    restoreSidebarScroll(sidebarNavRef.current);
    const raf = window.requestAnimationFrame(() => {
      restoreSidebarScroll(sidebarNavRef.current);
      sidebarScrollReadyRef.current = true;
    });
    return () => window.cancelAnimationFrame(raf);
  }, [pathname]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('dynamicqr_sidebar_collapsed');
      if (saved !== null) setCollapsed(saved === 'true');
    } catch {}

    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandInitialQuery('');
        setCommandOpen((v) => !v);
        return;
      }
      if (e.key === '[' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        e.preventDefault();
        setCollapsed((prev) => {
          const next = !prev;
          try { localStorage.setItem('dynamicqr_sidebar_collapsed', String(next)); } catch {}
          return next;
        });
      }
    };
    const onOpenCmd = (e: Event) => {
      const detail = (e as CustomEvent<{ initialQuery?: string }>).detail;
      setCommandInitialQuery(detail?.initialQuery || '');
      setCommandOpen(true);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('dynamicqr-open-command', onOpenCmd);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('dynamicqr-open-command', onOpenCmd);
    };
  }, []);

  if (!user) {
    return <>{children}</>;
  }

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try { localStorage.setItem('dynamicqr_sidebar_collapsed', String(next)); } catch {}
      return next;
    });
  };

  const navGroups = [
    {
      label: 'WORKSPACE',
      items: [
        { href: '/#workspace?section=overview', label: 'Home', icon: Home, active: false },
        { href: '/#workspace?section=dashboard', label: 'Dashboard', icon: LayoutGrid, active: false },
        { href: '/#workspace?section=links', label: 'Links & QR', icon: QrCode, active: pathname.startsWith('/links'), badge: String(activeLinksCount) },
        { href: '/#workspace?section=analyst', label: 'Insights', icon: Sparkles, active: false },
        { href: '/#workspace?section=domains', label: 'Branded Domains', icon: Globe, active: false },
      ],
    },
    {
      label: 'TOOLS',
      items: [
        { href: '/#workspace?section=menu', label: 'Business Profiles', icon: Store, active: false },
        { href: '/#workspace?section=vcard', label: 'Digital vCards', icon: Contact, active: false },
        { href: '/#workspace?section=mailing', label: 'Mailing Lists', icon: Mail, active: false },
        { href: '/#workspace?section=shortener', label: 'Short Links', icon: Link2, active: false },
        { href: '/#workspace?section=wifi', label: 'Guest Wi-Fi', icon: Wifi, active: false },
        { href: '/#workspace?section=namelaunch', label: 'Domains & Email', icon: AtSign, active: false },
      ],
    },
  ];

  const saveSidebarScroll = () => {
    if (sidebarNavRef.current) {
      writeSidebarScrollTop(sidebarNavRef.current.scrollTop);
    }
  };

  const tierName = (user.tier || 'free').toUpperCase();
  const initial = (user.name || user.email || 'U').charAt(0).toUpperCase();

  const renderNavBody = (isMobile = false) => {
    const compact = collapsed && !isMobile;
    return (
      <>
        <div className={`border-b border-[#11140F]/10 dark:border-white/10 shrink-0 ${compact ? 'py-4 px-2 flex flex-col items-center gap-2.5' : 'p-4 lg:p-5 flex items-center justify-between gap-3'}`}>
          <Link href="/#workspace?section=overview" className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#11140F] dark:bg-white flex items-center justify-center text-white dark:text-[#11140F] shrink-0">
              <QrMark className="w-5 h-5" />
            </div>
            {!compact && (
              <div className="min-w-0">
                <span className="font-bold text-base tracking-tight text-[#11140F] dark:text-white block leading-tight truncate">
                  DynamicQR
                </span>
                <span className="text-[10.5px] font-mono text-[#11140F]/50 dark:text-white/50 block leading-tight truncate">
                  Sovereign Workspace
                </span>
              </div>
            )}
          </Link>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleCollapse}
              aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-1.5 rounded-lg bg-[#11140F]/5 dark:bg-white/5 hover:bg-[#11140F]/10 dark:hover:bg-white/10 text-[#11140F]/60 dark:text-white/60 cursor-pointer shrink-0"
            >
              {compact ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          )}
        </div>

        <div className={`shrink-0 ${compact ? 'p-2 flex flex-col items-center gap-2' : 'p-3'}`}>
          <Link
            href="/#workspace?section=links"
            onClick={saveSidebarScroll}
            className={`rounded-xl bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] font-bold hover:opacity-90 transition-all flex items-center justify-center shadow-xs ${compact ? 'w-10 h-10 p-0' : 'w-full min-h-[40px] py-2 px-3.5 text-xs gap-2'}`}
          >
            <Plus className="w-4 h-4 shrink-0 text-[#00E9A3] dark:text-[#007A52]" />
            {!compact && <span>Create</span>}
          </Link>
        </div>

        <div
          ref={
            isMobile
              ? undefined
              : (node) => {
                  sidebarNavRef.current = node;
                  if (node && !sidebarScrollReadyRef.current) {
                    restoreSidebarScroll(node);
                  }
                }
          }
          onScroll={
            isMobile
              ? undefined
              : (e) => {
                  if (!sidebarScrollReadyRef.current) return;
                  writeSidebarScrollTop(e.currentTarget.scrollTop);
                }
          }
          onClickCapture={isMobile ? undefined : saveSidebarScroll}
          className={`flex-1 overflow-y-auto space-y-4 scrollbar-thin scrollbar-thumb-white/10 ${compact ? 'px-2 py-2' : 'px-3 py-2'}`}
        >
          {navGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              {!compact && (
                <div className="px-3 py-1 text-[10px] font-mono uppercase tracking-wider font-bold text-[#11140F]/40 dark:text-white/40">
                  {group.label}
                </div>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const isLinksItem = item.label === 'Links & QR' && sidebarLinks.length > 0 && !compact;
                return (
                  <div key={item.label} className="space-y-0.5">
                    <div className="flex items-center gap-0.5">
                      <Link
                        href={item.href}
                        onClick={() => {
                          saveSidebarScroll();
                          setMobileOpen(false);
                        }}
                        title={item.label}
                        className={`rounded-xl text-[12.5px] font-medium transition-all ${
                          compact
                            ? 'w-10 h-10 flex items-center justify-center mx-auto'
                            : 'flex-1 min-w-0 flex items-center gap-2.5 px-3 py-2'
                        } ${
                          item.active
                            ? 'bg-[#11140F]/[0.075] dark:bg-white/[0.11] text-[#11140F] dark:text-white font-semibold ring-1 ring-inset ring-[#11140F]/[0.09] dark:ring-white/[0.12]'
                            : 'text-[#11140F]/70 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 hover:text-[#11140F] dark:hover:text-white'
                        }`}
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${item.active ? 'text-[#007A52] dark:text-[#00E9A3]' : 'opacity-75'}`} />
                        {!compact && <span className="truncate flex-1">{item.label}</span>}
                        {!compact && item.badge && (
                          <span
                            className={`text-[10.5px] font-mono px-1.5 py-0.5 rounded-full ${
                              item.active
                                ? 'bg-[#11140F]/10 dark:bg-white/15 text-[#11140F] dark:text-white'
                                : 'bg-[#11140F]/8 dark:bg-white/10'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </Link>
                      {isLinksItem && (
                        <button
                          type="button"
                          onClick={() => setLinksDropdownOpen((v) => !v)}
                          aria-expanded={linksDropdownOpen}
                          aria-label="Toggle individual QR links list"
                          className="h-8 w-7 rounded-lg flex items-center justify-center text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                        >
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${linksDropdownOpen ? 'rotate-180' : ''}`}
                          />
                        </button>
                      )}
                    </div>

                    {isLinksItem && linksDropdownOpen && (() => {
                      const activeSubLinks = sidebarLinks.filter((ln) => !ln.isArchived && ln.published !== false);
                      return (
                      <div className="ml-4 pl-2.5 border-l border-[#11140F]/12 dark:border-white/12 space-y-0.5 py-1 max-h-60 overflow-y-auto">
                        {activeSubLinks.slice(0, 12).map((ln) => {
                          const isCurrentLink = pathname === `/links/${ln.id}`;
                          return (
                            <Link
                              key={ln.id}
                              href={`/links/${ln.id}`}
                              onClick={() => {
                                saveSidebarScroll();
                                setMobileOpen(false);
                              }}
                              aria-current={isCurrentLink ? 'page' : undefined}
                              className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-[11.5px] transition-colors ${
                                isCurrentLink
                                  ? 'bg-[#11140F]/[0.075] dark:bg-white/[0.11] text-[#11140F] dark:text-white font-semibold ring-1 ring-inset ring-[#11140F]/[0.09] dark:ring-white/[0.12]'
                                  : 'text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/8'
                              }`}
                              title={ln.label || `/${ln.shortCode}`}
                            >
                              <span className="flex items-center gap-1.5 min-w-0">
                                <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-emerald-500" />
                                <span className="truncate font-mono">
                                  {ln.label || `/${ln.shortCode}`}
                                </span>
                              </span>
                              <span className="text-[10px] font-mono opacity-60 shrink-0">
                                {ln.scanCount ?? 0}
                              </span>
                            </Link>
                          );
                        })}
                        {activeSubLinks.length === 0 && (
                          <p className="px-2 py-1 text-[11px] text-[#11140F]/45 dark:text-white/45">
                            No active links yet
                          </p>
                        )}
                      </div>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
          ))}

          <div className="space-y-0.5 pt-2 border-t border-[#11140F]/10 dark:border-white/10">
            {!compact && (
              <div className="px-3 py-1 text-[10px] font-mono uppercase tracking-wider font-semibold text-[#11140F]/40 dark:text-white/40">
                PLATFORM
              </div>
            )}
            <Link
              href="/analytics"
              onClick={() => { saveSidebarScroll(); setMobileOpen(false); }}
              title="Analytics"
              className={`rounded-xl text-[12.5px] font-medium transition-all ${compact ? 'w-10 h-10 flex items-center justify-center mx-auto' : 'w-full flex items-center gap-2.5 px-3 py-2'} ${pathname.startsWith('/analytics') ? 'bg-[#11140F]/[0.075] dark:bg-white/[0.11] text-[#11140F] dark:text-white font-semibold ring-1 ring-inset ring-[#11140F]/[0.09] dark:ring-white/[0.12]' : 'text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5'}`}
            >
              <TrendingUp className={`w-4 h-4 shrink-0 ${pathname.startsWith('/analytics') ? 'text-[#007A52] dark:text-[#00E9A3]' : 'opacity-75'}`} />
              {!compact && <span>Analytics</span>}
            </Link>
            <Link
              href="/pages"
              onClick={() => { saveSidebarScroll(); setMobileOpen(false); }}
              title="Pages"
              className={`rounded-xl text-[12.5px] font-medium transition-all ${compact ? 'w-10 h-10 flex items-center justify-center mx-auto' : 'w-full flex items-center gap-2.5 px-3 py-2'} ${pathname.startsWith('/pages') ? 'bg-[#11140F]/[0.075] dark:bg-white/[0.11] text-[#11140F] dark:text-white font-semibold ring-1 ring-inset ring-[#11140F]/[0.09] dark:ring-white/[0.12]' : 'text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5'}`}
            >
              <Layers className={`w-4 h-4 shrink-0 ${pathname.startsWith('/pages') ? 'text-[#007A52] dark:text-[#00E9A3]' : 'opacity-75'}`} />
              {!compact && <span>Pages</span>}
            </Link>
            <Link
              href="/integrations"
              onClick={() => { saveSidebarScroll(); setMobileOpen(false); }}
              title="Integrations"
              className={`rounded-xl text-[12.5px] font-medium transition-all ${compact ? 'w-10 h-10 flex items-center justify-center mx-auto' : 'w-full flex items-center gap-2.5 px-3 py-2'} ${pathname.startsWith('/integrations') ? 'bg-[#11140F]/[0.075] dark:bg-white/[0.11] text-[#11140F] dark:text-white font-semibold ring-1 ring-inset ring-[#11140F]/[0.09] dark:ring-white/[0.12]' : 'text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5'}`}
            >
              <Compass className={`w-4 h-4 shrink-0 ${pathname.startsWith('/integrations') ? 'text-[#007A52] dark:text-[#00E9A3]' : 'opacity-75'}`} />
              {!compact && <span>Integrations</span>}
            </Link>
            <Link
              href="/settings"
              onClick={() => { saveSidebarScroll(); setMobileOpen(false); }}
              title="Settings"
              className={`rounded-xl text-[12.5px] font-medium transition-all ${compact ? 'w-10 h-10 flex items-center justify-center mx-auto' : 'w-full flex items-center gap-2.5 px-3 py-2'} ${pathname.startsWith('/settings') ? 'bg-[#11140F]/[0.075] dark:bg-white/[0.11] text-[#11140F] dark:text-white font-semibold ring-1 ring-inset ring-[#11140F]/[0.09] dark:ring-white/[0.12]' : 'text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5'}`}
            >
              <Settings className={`w-4 h-4 shrink-0 ${pathname.startsWith('/settings') ? 'text-[#007A52] dark:text-[#00E9A3]' : 'opacity-75'}`} />
              {!compact && <span>Settings</span>}
            </Link>
            <Link
              href="/#workspace?section=links&bulk=1"
              onClick={() => { saveSidebarScroll(); setMobileOpen(false); }}
              title="Bulk Import"
              className={`rounded-xl text-[12.5px] font-medium transition-all ${compact ? 'w-10 h-10 flex items-center justify-center mx-auto' : 'w-full flex items-center gap-2.5 px-3 py-2'} text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5`}
            >
              <Share2 className="w-4 h-4 shrink-0 opacity-75" />
              {!compact && <span>Bulk Import</span>}
            </Link>
            <Link
              href="/pricing"
              onClick={() => { saveSidebarScroll(); setMobileOpen(false); }}
              title="Pricing Plans"
              className={`rounded-xl text-[12.5px] font-medium transition-all ${compact ? 'w-10 h-10 flex items-center justify-center mx-auto' : 'w-full flex items-center gap-2.5 px-3 py-2'} text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5`}
            >
              <CreditCard className="w-4 h-4 shrink-0 opacity-75" />
              {!compact && <span>Pricing</span>}
            </Link>
            <Link
              href="/product-tour?from=workspace"
              onClick={() => { saveSidebarScroll(); setMobileOpen(false); }}
              title="Product Tour"
              className={`rounded-xl text-[12.5px] font-medium transition-all ${compact ? 'w-10 h-10 flex items-center justify-center mx-auto' : 'w-full flex items-center gap-2.5 px-3 py-2'} text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5`}
            >
              <Sparkles className="w-4 h-4 shrink-0 opacity-75" />
              {!compact && <span>Product Tour</span>}
            </Link>

            {isAdmin && (
              <>
                <Link href="/admin" onClick={() => { saveSidebarScroll(); setMobileOpen(false); }} title="Admin Console" className={`rounded-xl text-[12.5px] font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 ${compact ? 'w-10 h-10 flex items-center justify-center mx-auto' : 'w-full flex items-center gap-2.5 px-3 py-2'}`}>
                  <Shield className="w-4 h-4 shrink-0" />
                  {!compact && <span>Admin Console</span>}
                </Link>
                <Link href="/admin/wrapped" onClick={() => { saveSidebarScroll(); setMobileOpen(false); }} title="Wrapped Studio" className={`rounded-xl text-[12.5px] font-medium text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 ${compact ? 'w-10 h-10 flex items-center justify-center mx-auto' : 'w-full flex items-center gap-2.5 px-3 py-2'}`}>
                  <Sparkles className="w-4 h-4 shrink-0 opacity-75" />
                  {!compact && <span>Wrapped Studio</span>}
                </Link>
                <Link href="/admin/ai-usage" onClick={() => { saveSidebarScroll(); setMobileOpen(false); }} title="AI Telemetry" className={`rounded-xl text-[12.5px] font-medium text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 ${compact ? 'w-10 h-10 flex items-center justify-center mx-auto' : 'w-full flex items-center gap-2.5 px-3 py-2'}`}>
                  <Activity className="w-4 h-4 shrink-0 opacity-75" />
                  {!compact && <span>AI Telemetry</span>}
                </Link>
                <Link href="/admin/analytics" onClick={() => { saveSidebarScroll(); setMobileOpen(false); }} title="Analytics Hub" className={`rounded-xl text-[12.5px] font-medium text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 ${compact ? 'w-10 h-10 flex items-center justify-center mx-auto' : 'w-full flex items-center gap-2.5 px-3 py-2'}`}>
                  <BarChart3 className="w-4 h-4 shrink-0 opacity-75" />
                  {!compact && <span>Analytics Hub</span>}
                </Link>
                <Link href="/admin/sessions" onClick={() => { saveSidebarScroll(); setMobileOpen(false); }} title="Session Replay" className={`rounded-xl text-[12.5px] font-medium text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 ${compact ? 'w-10 h-10 flex items-center justify-center mx-auto' : 'w-full flex items-center gap-2.5 px-3 py-2'}`}>
                  <Video className="w-4 h-4 shrink-0 opacity-75" />
                  {!compact && <span>Session Replay</span>}
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="p-2 lg:p-3 border-t border-[#11140F]/10 dark:border-white/10 shrink-0">
          {!compact ? (
            <div className="flex items-center justify-between gap-2 p-2 rounded-2xl bg-black/[0.03] dark:bg-white/[0.03] border border-[#11140F]/8 dark:border-white/[0.08]">
              <Link href="/settings" className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-8 h-8 rounded-full overflow-hidden border-2 border-[#34D399] bg-[#121614] text-white flex items-center justify-center text-xs font-bold shrink-0">
                  {user.avatarUrl ? (
                    <img src={getOptimizedStorageUrl(user.avatarUrl)} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    initial
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{user.name || user.email.split('@')[0]}</p>
                  <p className="text-[10px] font-mono text-brand font-bold">{tierName}</p>
                </div>
              </Link>
              <form action={signOut}>
                <button type="submit" aria-label="Sign out" className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive cursor-pointer">
                  <LogOut className="w-4 h-4" />
                </button>
              </form>
            </div>
          ) : (
            <Link href="/settings" title={user.email} className="w-9 h-9 mx-auto rounded-full overflow-hidden border-2 border-[#34D399] bg-[#121614] text-white flex items-center justify-center text-xs font-bold">
              {user.avatarUrl ? (
                <img src={getOptimizedStorageUrl(user.avatarUrl)} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                initial
              )}
            </Link>
          )}
        </div>
      </>
    );
  };

  return (
    <div className="w-full min-h-screen bg-[#F4F5F1] dark:bg-[#080907] text-[#11140F] dark:text-[#EEF0EA] flex flex-col md:flex-row relative">
      {/* Mobile Header */}
      <div className="md:hidden sticky top-0 z-40 w-full bg-white/95 dark:bg-[#0D0F0C]/95 backdrop-blur-md border-b border-[#11140F]/10 dark:border-white/10 px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-[#11140F]/6 dark:bg-white/8 cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Link href="/#workspace?section=overview" className="font-bold text-base tracking-tight truncate">
            DynamicQR
          </Link>
        </div>
        <button
          type="button"
          onClick={() => {
            setCommandInitialQuery('');
            setCommandOpen(true);
          }}
          aria-label="Search commands"
          className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl bg-[#11140F]/6 dark:bg-white/8 cursor-pointer shrink-0"
        >
          <Search className="w-4 h-4" />
        </button>
      </div>

      {/* Desktop Sidebar */}
      <aside className={`hidden md:flex flex-col shrink-0 border-r border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#0D0F0C] transition-all duration-300 sticky top-0 h-screen z-30 ${collapsed ? 'w-[72px]' : 'w-64 lg:w-72'}`}>
        {renderNavBody(false)}
      </aside>

      {/* Mobile Drawer — animated slide-in & backdrop fade */}
      <div
        aria-hidden={!mobileOpen}
        className={`md:hidden fixed inset-0 z-50 flex transition-opacity duration-300 ease-out motion-reduce:transition-none ${
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div
          className="fixed inset-0 bg-black/55 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />
        <aside
          className={`relative z-10 w-72 max-w-[85vw] h-full bg-white dark:bg-[#0D0F0C] border-r border-border flex flex-col shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {renderNavBody(true)}
        </aside>
      </div>

      {/* Main Content */}
      <div className="flex-1 min-w-0">{children}</div>

      <SearchCommandModal
        isOpen={commandOpen}
        initialQuery={commandInitialQuery}
        onClose={() => setCommandOpen(false)}
        user={user}
        isAdmin={isAdmin}
      />
    </div>
  );
}
