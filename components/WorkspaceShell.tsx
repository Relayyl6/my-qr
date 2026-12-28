'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
  Layers,
  Settings,
  Shield,
  Activity,
  CreditCard,
  LogOut,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Menu,
  X,
  Gauge,
  Compass,
  Plus,
  Eye,
  CheckCircle2,
  Share2,
  TrendingUp,
  Video,
  AtSign,
  Megaphone,
} from 'lucide-react';
import BulkImportWizard from './BulkImportWizard';
import AccountSettingsModal from './AccountSettingsModal';
import SearchCommandModal from './SearchCommandModal';
import Dialog from './ui/dialog';
import MicroSaasHub from './MicroSaasHub';
import WorkspaceOverviewTab from './WorkspaceOverviewTab';
import WorkspaceHomeLaunchpad from './WorkspaceHomeLaunchpad';
import NameLaunchService from './NameLaunchService';
import NewToolDropdown, { NewToolSuggestionStrip } from './NewToolDropdown';
import { HowItWorksButton } from './ToolWalkthroughOverlay';
import type { TourToolId } from '@/lib/tours/definitions';
import { getOptimizedStorageUrl } from '@/lib/media';
import { signOut } from '@/app/auth-actions';
import { getStoredPreferences } from '@/lib/theme';
import { getActiveDraftReturnTarget } from '@/lib/drafts';
import { restoreSidebarScroll, writeSidebarScrollTop } from '@/lib/sidebarScroll';
import { buildAnonHeaders, clearStoredAnonDevice } from '@/lib/anon/deviceStore';

export type WorkspaceSection =
  | 'all'
  | 'overview'
  | 'dashboard'
  | 'links'
  | 'analyst'
  | 'domains'
  | 'mailing'
  | 'vcard'
  | 'shortener'
  | 'menu'
  | 'wifi'
  | 'namelaunch';

const VALID_SECTIONS: WorkspaceSection[] = [
  'all',
  'overview',
  'dashboard',
  'links',
  'analyst',
  'domains',
  'mailing',
  'vcard',
  'shortener',
  'menu',
  'wifi',
  'namelaunch',
];

function QrMark({ className = 'w-5 h-5', fill = '#11140F' }: { className?: string; fill?: string }) {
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

interface WorkspaceShellProps {
  user: {
    id: string;
    email: string;
    name: string | null;
    tier?: string;
    avatarUrl?: string | null;
  } | null;
  isAdmin?: boolean;
  planUsageMeter: React.ReactNode;
  campaignAnalyst: React.ReactNode;
  brandedDomainsManager: React.ReactNode;
  linkCreationAndList: React.ReactNode;
  activeLinksCount: number;
  monthlyScansCount?: number;
  links?: any[];
  microSaasItems?: any[];
  mailLists?: any[];
  recentScans?: any[];
  customerContacts?: any[];
  announcementBanner?: string | null;
}

export default function WorkspaceShell({
  user,
  isAdmin = false,
  planUsageMeter,
  campaignAnalyst,
  brandedDomainsManager,
  linkCreationAndList,
  activeLinksCount,
  monthlyScansCount = 0,
  links = [],
  microSaasItems = [],
  mailLists = [],
  recentScans = [],
  customerContacts = [],
  announcementBanner,
}: WorkspaceShellProps) {
  const router = useRouter();
  const lastFocusRefreshRef = useRef<number>(0);

  useEffect(() => {
    const refreshWorkspace = () => {
      const now = Date.now();
      if (now - lastFocusRefreshRef.current < 3000) return;
      lastFocusRefreshRef.current = now;
      router.refresh();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshWorkspace();
    };
    window.addEventListener('focus', refreshWorkspace);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', refreshWorkspace);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [router]);

  const [activeSection, setActiveSection] = useState<WorkspaceSection>('overview');
  const [hasResolvedSection, setHasResolvedSection] = useState(false);
  const [linksDropdownOpen, setLinksDropdownOpen] = useState(false);
  const [microSaasTab, setMicroSaasTab] = useState<'mailing' | 'vcard' | 'shortener' | 'menu' | 'wifi'>('mailing');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandInitialQuery, setCommandInitialQuery] = useState('');
  const [density, setDensity] = useState<'comfortable' | 'compact'>('comfortable');
  const [broadcastDismissed, setBroadcastDismissed] = useState(false);
  const [deviceClaimLinks, setDeviceClaimLinks] = useState<
    Array<{ id: string; shortCode: string; destinationUrl: string; label: string | null }>
  >([]);
  const [claimingDeviceLinks, setClaimingDeviceLinks] = useState(false);
  const [claimBanner, setClaimBanner] = useState<string | null>(null);
  const [deviceClaimError, setDeviceClaimError] = useState<string | null>(null);
  const sidebarNavRef = React.useRef<HTMLDivElement | null>(null);
  const sidebarScrollReadyRef = React.useRef(false);

  // Show post-claim confirmation banner after redirect/reload
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const pendingBanner = sessionStorage.getItem('dqr_just_claimed_banner');
      if (pendingBanner) {
        sessionStorage.removeItem('dqr_just_claimed_banner');
        setClaimBanner(pendingBanner);
        window.setTimeout(() => setClaimBanner(null), 5000);
      }
    } catch {}
  }, []);

  // Persist anonymous links created on this device (via cookie OR localStorage token) into signed-in account
  useEffect(() => {
    if (!user?.id || typeof window === 'undefined') return;
    let cancelled = false;
    fetch('/api/anon/claim', { cache: 'no-store', headers: buildAnonHeaders() })
      .then((res) => (res.ok ? res.json() : { count: 0, links: [] }))
      .then((data) => {
        if (!cancelled && Array.isArray(data.links) && data.links.length > 0) {
          setDeviceClaimLinks(data.links);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const handleResolveDeviceClaim = async (keep: boolean) => {
    setClaimingDeviceLinks(true);
    setDeviceClaimError(null);
    try {
      const res = await fetch('/api/anon/claim', {
        method: keep ? 'POST' : 'DELETE',
        headers: buildAnonHeaders(),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setDeviceClaimError(
          data.error ||
            (keep
              ? 'Could not save your quick links right now. Please try again or discard them.'
              : 'Could not discard your quick links right now. Please try again.')
        );
        return;
      }

      if (keep && data.remainingUnclaimed > 0) {
        setDeviceClaimError(
          data.claimedCount > 0
            ? `Saved ${data.claimedCount} link${data.claimedCount === 1 ? '' : 's'}, but ${data.remainingUnclaimed} could not be claimed due to your plan limit.`
            : data.error || 'Could not save your quick links due to your plan limit.'
        );
        if (data.claimedCount > 0) {
          setDeviceClaimLinks((prev) => prev.slice(data.claimedCount));
        }
        return;
      }

      clearStoredAnonDevice();
      setDeviceClaimLinks([]);

      if (keep && data.claimedCount > 0) {
        const message = `Saved ${data.claimedCount} quick link${data.claimedCount === 1 ? '' : 's'} to your Short Links.`;
        setClaimBanner(message);
        try {
          localStorage.setItem(storageSectionKey, 'shortener');
          localStorage.setItem(storageTabKey, 'shortener');
          sessionStorage.setItem('dqr_just_claimed_banner', message);
        } catch {}
        handleSelectSection('shortener');
        router.refresh();
      }
    } catch {
      setDeviceClaimError('Network error while saving your quick links. Please try again.');
    } finally {
      setClaimingDeviceLinks(false);
    }
  };

  useEffect(() => {
    const el = sidebarNavRef.current;
    restoreSidebarScroll(el);
    const raf = window.requestAnimationFrame(() => {
      restoreSidebarScroll(sidebarNavRef.current);
      sidebarScrollReadyRef.current = true;
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const storageSectionKey = user?.id ? `dynamicqr_workspace_section_${user.id}` : 'dynamicqr_workspace_section';
  const storageTabKey = user?.id ? `dynamicqr_microsaas_tab_${user.id}` : 'dynamicqr_microsaas_tab';

  // Restore remembered section & subtab on mount/refresh
  useEffect(() => {
    if (typeof window === 'undefined') return;

    try {
      const prefs = getStoredPreferences();
      if (prefs.analyticsDensity) {
        setDensity(prefs.analyticsDensity);
      }
    } catch (e) {}

    const handlePrefChange = (e: any) => {
      if (e.detail?.analyticsDensity) {
        setDensity(e.detail.analyticsDensity);
      }
    };
    window.addEventListener('dynamicqr-preferences-change', handlePrefChange);

    try {
      const savedCollapsed = localStorage.getItem('dynamicqr_sidebar_collapsed');
      if (savedCollapsed !== null) {
        setSidebarCollapsed(savedCollapsed === 'true');
      }
    } catch (e) {}

    let targetSection: WorkspaceSection | null = null;
    let targetMicroTab: 'mailing' | 'vcard' | 'shortener' | 'menu' | 'wifi' | null = null;

    // 0. Fresh login/signup always lands on Home ('overview') first
    try {
      if (sessionStorage.getItem('dqr_fresh_login') === '1') {
        sessionStorage.removeItem('dqr_fresh_login');
        targetSection = 'overview';
        localStorage.setItem(storageSectionKey, 'overview');
      }
    } catch (e) {}

    // 0b. Check post-claim redirect target (e.g. just claimed an anonymous short link)
    if (!targetSection) {
      try {
        const postClaimSec = sessionStorage.getItem('dqr_post_claim_section') as WorkspaceSection | null;
        if (postClaimSec && VALID_SECTIONS.includes(postClaimSec)) {
          sessionStorage.removeItem('dqr_post_claim_section');
          targetSection = postClaimSec;
        }
      } catch (e) {}
    }

    // 1. Read hash FIRST (single source of truth), then legacy ?section= query fallback
    const hash = window.location.hash;
    if (!targetSection) {
      if (hash.includes('section=')) {
        const match = hash.match(/section=([a-z0-9_-]+)/i);
        if (match?.[1] === 'pages') {
          router.push('/pages');
          return;
        }
        if (match && VALID_SECTIONS.includes(match[1] as WorkspaceSection)) {
          targetSection = match[1] as WorkspaceSection;
        }
      } else if (hash.startsWith('#workspace/')) {
        const sub = hash.replace('#workspace/', '').toLowerCase() as WorkspaceSection;
        if (VALID_SECTIONS.includes(sub)) {
          targetSection = sub;
        }
      }
    }

    try {
      const searchParams = new URLSearchParams(window.location.search);
      const searchSec = (searchParams.get('section') || searchParams.get('tab')) as WorkspaceSection | null;
      if (!targetSection && searchSec && VALID_SECTIONS.includes(searchSec)) {
        targetSection = searchSec;
      }
      if (searchParams.get('bulk') === '1' || hash.includes('bulk=1')) {
        setShowBulkModal(true);
      }
    } catch (e) {}

    // 2. Check active draft return target, then remembered section (save where user stopped)
    if (!targetSection) {
      const draftReturn = getActiveDraftReturnTarget();
      if (draftReturn?.section && VALID_SECTIONS.includes(draftReturn.section as WorkspaceSection)) {
        targetSection = draftReturn.section as WorkspaceSection;
      }
    }

    if (!targetSection) {
      try {
        const saved = localStorage.getItem(storageSectionKey) as WorkspaceSection | null;
        if (saved && VALID_SECTIONS.includes(saved)) {
          targetSection = saved;
        }
      } catch (e) {}
    }

    if (!targetSection) {
      targetSection = 'overview';
    }

    // 3. Restore remembered MicroSaaS subtab
    try {
      const savedTab = localStorage.getItem(storageTabKey) as 'mailing' | 'vcard' | 'shortener' | 'menu' | 'wifi' | null;
      if (savedTab && ['mailing', 'vcard', 'shortener', 'menu', 'wifi'].includes(savedTab)) {
        targetMicroTab = savedTab;
      }
    } catch (e) {}

    if (targetSection) {
      // Workstream AC: Redirect legacy 'all' ("All Tools") cleanly to Home ('overview')
      const normalizedSection: WorkspaceSection = targetSection === 'all' ? 'overview' : targetSection;
      setActiveSection(normalizedSection);
      if (['mailing', 'vcard', 'shortener', 'menu', 'wifi'].includes(normalizedSection)) {
        setMicroSaasTab(normalizedSection as any);
      } else if (targetMicroTab) {
        setMicroSaasTab(targetMicroTab);
      }
    } else if (targetMicroTab) {
      setMicroSaasTab(targetMicroTab);
    }
    setHasResolvedSection(true);

    const handleNavigateEvent = (e: any) => {
      if (e.detail?.section && VALID_SECTIONS.includes(e.detail.section)) {
        handleSelectSection(e.detail.section === 'all' ? 'overview' : e.detail.section);
      }
    };
    const handleHashChange = () => {
      const h = window.location.hash;
      const match = h.match(/section=([a-z0-9_-]+)/i);
      if (match?.[1] === 'pages') {
        router.push('/pages');
        return;
      }
      if (match && VALID_SECTIONS.includes(match[1] as WorkspaceSection)) {
        handleSelectSection(match[1] === 'all' ? 'overview' : (match[1] as WorkspaceSection));
      }
      if (h.includes('bulk=1')) {
        setShowBulkModal(true);
      }
    };
    const handleOpenCommand = (e: Event) => {
      const detail = (e as CustomEvent<{ initialQuery?: string }>).detail;
      setCommandInitialQuery(detail?.initialQuery || '');
      setCommandOpen(true);
    };
    const handleSidebarKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandInitialQuery('');
        setCommandOpen((prev) => !prev);
        return;
      }
      if (e.key !== '[' || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (document.activeElement as HTMLElement)?.isContentEditable) return;
      e.preventDefault();
      handleToggleSidebar();
    };
    window.addEventListener('dynamicqr-navigate-section', handleNavigateEvent);
    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('dynamicqr-open-command', handleOpenCommand);
    window.addEventListener('keydown', handleSidebarKey);

    return () => {
      window.removeEventListener('dynamicqr-preferences-change', handlePrefChange);
      window.removeEventListener('dynamicqr-navigate-section', handleNavigateEvent);
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('dynamicqr-open-command', handleOpenCommand);
      window.removeEventListener('keydown', handleSidebarKey);
    };
  }, [storageSectionKey, storageTabKey]);

  const handleSelectSection = (rawSection: WorkspaceSection) => {
    const section: WorkspaceSection = rawSection === 'all' ? 'overview' : rawSection;
    setActiveSection(section);
    if (['mailing', 'vcard', 'shortener', 'menu', 'wifi'].includes(section)) {
      setMicroSaasTab(section as any);
      try {
        localStorage.setItem(storageTabKey, section);
      } catch (e) {}
    }
    try {
      localStorage.setItem(storageSectionKey, section);
      if (typeof window !== 'undefined') {
        // Clear any stale ?section= / ?tab= query param so it never overrides future hash navigation
        const params = new URLSearchParams(window.location.search);
        params.delete('section');
        params.delete('tab');
        const qs = params.toString();
        window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}#workspace?section=${section}`);
      }
    } catch (e) {}
    setMobileDrawerOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCreateNewClick = () => {
    setActiveSection('links');
    try {
      localStorage.setItem(storageSectionKey, 'links');
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '#workspace?section=links');
      }
    } catch (e) {}
    setMobileDrawerOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCreateToolFromHeader = (section: string) => {
    setMobileDrawerOpen(false);
    if (section === 'bulk') {
      setShowBulkModal(true);
      return;
    }
    if (section === 'pages') {
      router.push('/pages/new');
      return;
    }
    if (VALID_SECTIONS.includes(section as WorkspaceSection)) {
      handleSelectSection(section as WorkspaceSection);
    }
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        window.dispatchEvent(new CustomEvent('dqr:create-tool', { detail: { section } }));
      }, 60);
    }
  };

  const handleToggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('dynamicqr_sidebar_collapsed', String(next));
      } catch (e) {}
      return next;
    });
  };

  const isMicroSaasSection = ['mailing', 'vcard', 'shortener', 'menu', 'wifi'].includes(activeSection);
  const userName = user?.name || user?.email?.split('@')[0] || 'Creator';
  const userInitial = (user?.name || user?.email || 'U').charAt(0).toUpperCase();
  const tierName = (user?.tier || 'free').toUpperCase();

  const [userAvatar, setUserAvatar] = useState<string | null>(user?.avatarUrl || null);

  useEffect(() => {
    const avatarStorageKey = user?.id ? `dynamicqr_user_avatar_${user.id}` : null;
    if (user?.avatarUrl) {
      setUserAvatar(user.avatarUrl);
    } else if (avatarStorageKey) {
      try {
        const cached = localStorage.getItem(avatarStorageKey);
        setUserAvatar(cached || null);
      } catch (e) {
        setUserAvatar(null);
      }
    } else {
      setUserAvatar(null);
    }

    const handleAvatarChange = (e: any) => {
      if (e.detail?.avatarUrl !== undefined) {
        setUserAvatar(e.detail.avatarUrl || null);
      }
    };
    window.addEventListener('dynamicqr-avatar-change', handleAvatarChange);
    return () => window.removeEventListener('dynamicqr-avatar-change', handleAvatarChange);
  }, [user?.id, user?.avatarUrl]);

  const navSections = [
    {
      group: 'WORKSPACE',
      items: [
        {
          id: 'overview' as WorkspaceSection,
          label: 'Home',
          icon: Home,
        },
        {
          id: 'dashboard' as WorkspaceSection,
          label: 'Dashboard',
          icon: LayoutGrid,
        },
        {
          id: 'links' as WorkspaceSection,
          label: 'Links & QR',
          icon: QrCode,
          badge: `${activeLinksCount}`,
          badgeColor: 'bg-[#11140F]/8 dark:bg-white/10 text-[#11140F]/70 dark:text-white/70',
        },
        {
          id: 'analyst' as WorkspaceSection,
          label: 'Insights',
          icon: Sparkles,
        },
        {
          id: 'domains' as WorkspaceSection,
          label: 'Branded Domains',
          icon: Globe,
        },
      ],
    },
    {
      group: 'TOOLS',
      items: [
        {
          id: 'menu' as WorkspaceSection,
          label: 'Business Profiles',
          icon: Store,
        },
        {
          id: 'vcard' as WorkspaceSection,
          label: 'Digital vCards',
          icon: Contact,
        },
        {
          id: 'mailing' as WorkspaceSection,
          label: 'Mailing Lists',
          icon: Mail,
        },
        {
          id: 'shortener' as WorkspaceSection,
          label: 'Short Links',
          icon: Link2,
        },
        {
          id: 'wifi' as WorkspaceSection,
          label: 'Guest Wi-Fi',
          icon: Wifi,
        },
        {
          id: 'namelaunch' as WorkspaceSection,
          label: 'Domains & Email',
          icon: AtSign,
        },
      ],
    },
  ];

  const sectionHeaderMeta: Record<string, { breadcrumb: string; title: string; subtitle: string }> = {
    all: {
      breadcrumb: 'All Tools',
      title: `Welcome, ${userName}`,
      subtitle: 'Manage dynamic QR links, scan intelligence, custom domains, and workspace tools.',
    },
    dashboard: {
      breadcrumb: 'Dashboard',
      title: 'Dashboard',
      subtitle: 'Real-time scan velocity, service distribution, calendar telemetry, and recent leads.',
    },
    links: {
      breadcrumb: 'Dynamic QR Links',
      title: 'Dynamic QR Links',
      subtitle: 'Create, customize, and route trackable QR codes with instant destination control.',
    },
    analyst: {
      breadcrumb: 'Campaign Analyst',
      title: 'Campaign Analyst',
      subtitle: 'Scan performance diagnostics, audience trends, and optimization recommendations.',
    },
    domains: {
      breadcrumb: 'Branded Domains',
      title: 'Branded Domains',
      subtitle: 'Connect your own domain to serve shortlinks and print assets under your brand.',
    },
    mailing: {
      breadcrumb: 'Mailing Lists & Print',
      title: 'Mailing Lists & Print',
      subtitle: 'Collect subscriber leads via QR opt-in and generate print-ready campaign layouts.',
    },
    vcard: {
      breadcrumb: 'Digital vCards',
      title: 'Digital vCards',
      subtitle: 'Interactive mobile business cards with instant one-tap contact saving.',
    },
    shortener: {
      breadcrumb: 'Smart Link Shortener',
      title: 'Smart Link Shortener',
      subtitle: 'Short URLs with intelligent device, schedule, and location-aware routing.',
    },
    menu: {
      breadcrumb: 'Business Profiles',
      title: 'Business Profiles',
      subtitle: 'Customizable storefronts, lookbooks, catalogs, and digital menus with live front-view editing and QR tracking.',
    },
    wifi: {
      breadcrumb: 'Guest Wi-Fi',
      title: 'Guest Wi-Fi',
      subtitle: 'Instant one-scan Wi-Fi access portals for offices, venues, and hospitality.',
    },
    namelaunch: {
      breadcrumb: 'Domains & Email',
      title: 'Domains & Business Email',
      subtitle: 'Register custom domains with managed DNS and branded business email forwarding.',
    },
  };

  const activeMeta = sectionHeaderMeta[activeSection] || sectionHeaderMeta.all;

  return (
    <div className="w-full min-h-screen bg-[#F4F5F1] dark:bg-[#080907] text-[#11140F] dark:text-[#EEF0EA] flex flex-col md:flex-row relative transition-colors duration-200">
      {/* 1. MOBILE TOP HEADER (Phones & Tablets only) */}
      <div
        style={{
          top: 'var(--announcement-bar-height, 0px)',
        }}
        className="md:hidden sticky z-40 w-full bg-white/95 dark:bg-[#0D0F0C]/95 backdrop-blur-md border-b border-[#11140F]/10 dark:border-white/10 px-3 py-2.5 flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl bg-[#11140F]/6 dark:bg-white/8 text-[#11140F] dark:text-white hover:bg-[#11140F]/10 cursor-pointer shrink-0"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => handleSelectSection('overview')}
            className="flex items-center gap-2 cursor-pointer text-left min-w-0"
          >
            <div className="w-7 h-7 rounded-lg bg-[#11140F] dark:bg-white flex items-center justify-center text-white dark:text-[#11140F] shrink-0">
              <QrMark className="w-3.5 h-3.5" fill="currentColor" />
            </div>
            <span className="font-bold text-[15.5px] tracking-tight text-[#11140F] dark:text-white truncate">DynamicQR</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isAdmin && (
            <Link
              href="/admin"
              className="min-h-[34px] px-2 py-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-semibold flex items-center gap-1 shadow-2xs hover:bg-emerald-500/20 transition-colors"
              title="Admin Console"
            >
              <Shield className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="text-[10.5px] font-mono uppercase font-bold hidden sm:inline">Admin</span>
            </Link>
          )}
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold border border-emerald-500/20">
            {tierName}
          </span>
          {user && (
            <button
              type="button"
              onClick={() => setShowAccountModal(true)}
              className="w-8 h-8 rounded-full overflow-hidden bg-gradient-to-tr from-emerald-600 to-[#11140F] text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-xs ring-1 ring-[#11140F]/10 dark:ring-white/10 cursor-pointer"
              title="Account Settings"
            >
              {userAvatar ? (
                <img
                  src={getOptimizedStorageUrl(userAvatar)}
                  alt="Profile"
                  loading="eager"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              ) : (
                userInitial
              )}
            </button>
          )}
        </div>
      </div>

      {/* 2. DESKTOP SIDEBAR (Principal Source of Navigation — Insp. from Healthy App) */}
      <aside
        style={{
          top: 'var(--announcement-bar-height, 0px)',
          height: 'calc(100vh - var(--announcement-bar-height, 0px))',
        }}
        className={`hidden md:flex flex-col shrink-0 border-r border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#0D0F0C] transition-all duration-300 sticky z-30 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64 lg:w-72'
        }`}
      >
        {/* Brand Header */}
        <div
          className={`border-b border-[#11140F]/10 dark:border-white/10 shrink-0 transition-all ${
            sidebarCollapsed
              ? 'py-4 px-2 flex flex-col items-center gap-2.5'
              : 'p-4 lg:p-5 flex items-center justify-between gap-3'
          }`}
        >
          {sidebarCollapsed ? (
            <>
              <button
                type="button"
                onClick={() => handleSelectSection('overview')}
                className="w-10 h-10 rounded-xl bg-[#11140F] dark:bg-white flex items-center justify-center text-white dark:text-[#11140F] shadow-sm hover:scale-105 transition-transform cursor-pointer"
                title="DynamicQR Home"
              >
                <QrMark className="w-5 h-5" fill="currentColor" />
              </button>
              <button
                type="button"
                onClick={handleToggleSidebar}
                className="w-7 h-7 rounded-lg bg-[#11140F]/5 dark:bg-white/5 hover:bg-[#11140F]/10 dark:hover:bg-white/10 text-[#11140F]/60 dark:text-white/60 flex items-center justify-center transition-colors cursor-pointer"
                title="Expand sidebar"
                aria-label="Expand sidebar"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleSelectSection('overview')}
                className="flex items-center gap-2.5 min-w-0 group cursor-pointer text-left"
              >
                <div className="w-9 h-9 rounded-xl bg-[#11140F] dark:bg-white flex items-center justify-center text-white dark:text-[#11140F] shadow-sm group-hover:scale-105 transition-transform shrink-0">
                  <QrMark className="w-5 h-5" fill="currentColor" />
                </div>
                <div className="min-w-0">
                  <span className="font-bold text-base tracking-tight text-[#11140F] dark:text-white block leading-tight truncate">
                    DynamicQR
                  </span>
                  <span className="text-[10.5px] font-mono text-[#11140F]/50 dark:text-white/50 block leading-tight truncate">
                    Sovereign Workspace
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={handleToggleSidebar}
                className="p-1.5 rounded-lg bg-[#11140F]/5 dark:bg-white/5 hover:bg-[#11140F]/10 dark:hover:bg-white/10 text-[#11140F]/60 dark:text-white/60 transition-colors cursor-pointer shrink-0"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </>
          )}
        </div>

        {/* Primary Action Button (+ Create) */}
        <div className={`shrink-0 ${sidebarCollapsed ? 'p-2 flex flex-col items-center gap-2' : 'p-3'}`}>
          <button
            type="button"
            onClick={handleCreateNewClick}
            className={`rounded-xl bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] font-bold hover:bg-[#2A2E25] dark:hover:bg-white/90 transition-all flex items-center justify-center shadow-xs cursor-pointer ${
              sidebarCollapsed
                ? 'w-10 h-10 p-0'
                : 'w-full min-h-[40px] py-2 px-3.5 text-xs gap-2'
            }`}
            title="Create"
          >
            <Plus className="w-4 h-4 shrink-0 text-[#00E9A3] dark:text-[#007A52]" />
            {!sidebarCollapsed && <span>Create</span>}
          </button>
        </div>

        {/* Scrollable Navigation List */}
        <div
          ref={(node) => {
            sidebarNavRef.current = node;
            if (node && !sidebarScrollReadyRef.current) {
              restoreSidebarScroll(node);
            }
          }}
          onScroll={(e) => {
            if (!sidebarScrollReadyRef.current) return;
            writeSidebarScrollTop(e.currentTarget.scrollTop);
          }}
          onClickCapture={() => {
            if (sidebarNavRef.current) writeSidebarScrollTop(sidebarNavRef.current.scrollTop);
          }}
          className={`flex-1 overflow-y-auto space-y-4 scrollbar-thin scrollbar-thumb-white/10 ${
            sidebarCollapsed ? 'px-2 py-2' : 'px-3 py-2'
          }`}
        >
          {navSections.map((group, idx) => (
            <div key={idx} className="space-y-1">
              {!sidebarCollapsed ? (
                <div className="px-3 py-1 text-[10px] font-mono uppercase tracking-wider font-bold text-[#11140F]/40 dark:text-white/40">
                  {group.group}
                </div>
              ) : (
                idx > 0 && <div className="w-7 h-px bg-[#11140F]/10 dark:bg-white/10 mx-auto my-2" />
              )}
              {group.items.map((item: { id: WorkspaceSection; label: string; icon: any; badge?: string; badgeColor?: string }) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                const isLinksItem = item.id === 'links' && links.length > 0 && !sidebarCollapsed;
                return (
                  <div key={item.id} className="space-y-0.5">
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => handleSelectSection(item.id)}
                        className={`relative rounded-xl text-[12.5px] font-medium transition-all cursor-pointer ${
                          sidebarCollapsed
                            ? `w-10 h-10 flex items-center justify-center mx-auto ${
                                isActive
                                  ? 'bg-[#11140F]/[0.075] dark:bg-white/[0.11] text-[#11140F] dark:text-white ring-1 ring-inset ring-[#11140F]/[0.09] dark:ring-white/[0.12]'
                                  : 'text-[#11140F]/70 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 hover:text-[#11140F] dark:hover:text-white'
                              }`
                            : `flex-1 min-w-0 flex items-center gap-2.5 px-3 py-2 ${
                                isActive
                                  ? 'bg-[#11140F]/[0.075] dark:bg-white/[0.11] text-[#11140F] dark:text-white font-semibold ring-1 ring-inset ring-[#11140F]/[0.09] dark:ring-white/[0.12]'
                                  : 'text-[#11140F]/70 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 hover:text-[#11140F] dark:hover:text-white'
                              }`
                        }`}
                        title={item.label}
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#007A52] dark:text-[#00E9A3]' : 'opacity-75'}`} />
                        {!sidebarCollapsed && (
                          <span className="truncate flex-1 text-left">{item.label}</span>
                        )}
                        {!sidebarCollapsed && item.badge && (
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded-md font-mono font-medium shrink-0 ${
                              isActive
                                ? 'bg-[#11140F]/10 dark:bg-white/15 text-[#11140F] dark:text-white'
                                : item.badgeColor
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                        {sidebarCollapsed && item.badge && (
                          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        )}
                      </button>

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
                      const activeDropdownLinks = links.filter((ln: any) => !ln.isArchived && ln.published !== false);
                      return (
                      <div className="ml-4 pl-2.5 border-l border-[#11140F]/12 dark:border-white/12 space-y-0.5 py-1 max-h-60 overflow-y-auto">
                        {activeDropdownLinks.slice(0, 12).map((ln: any) => (
                          <Link
                            key={ln.id}
                            href={`/links/${ln.id}`}
                            className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-[11.5px] text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/8 transition-colors"
                            title={ln.destinationUrl || ln.shortCode}
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-emerald-500" />
                              <span className="truncate font-mono">
                                {ln.label || `/${ln.shortCode}`}
                              </span>
                            </span>
                            <span className="text-[10px] font-mono opacity-55 shrink-0">
                              {ln.scanCount ?? 0}
                            </span>
                          </Link>
                        ))}
                        {activeDropdownLinks.length === 0 && (
                          <p className="px-2 py-1 text-[11px] text-[#11140F]/45 dark:text-white/45">
                            No active links yet
                          </p>
                        )}
                        {activeDropdownLinks.length > 12 && (
                          <button
                            type="button"
                            onClick={() => handleSelectSection('links')}
                            className="w-full text-left px-2 py-1 text-[10.5px] font-semibold text-[#007A52] dark:text-[#00E9A3] hover:underline cursor-pointer"
                          >
                            View all {activeDropdownLinks.length} links →
                          </button>
                        )}
                      </div>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
          ))}

          {/* Platform Navigation & Utilities (AA3: Analytics, Pages, Integrations, Settings) */}
          <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-0.5">
            {!sidebarCollapsed && (
              <div className="px-3 py-1 text-[10px] font-mono uppercase tracking-wider font-semibold text-[#11140F]/40 dark:text-white/40">
                PLATFORM
              </div>
            )}

            <Link
              href="/analytics"
              className={`rounded-xl text-[12.5px] font-medium transition-all ${
                sidebarCollapsed
                  ? 'w-10 h-10 flex items-center justify-center mx-auto text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 hover:text-[#11140F] dark:hover:text-white'
                  : 'w-full flex items-center gap-2.5 px-3 py-2 text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 hover:text-[#11140F] dark:hover:text-white'
              }`}
              title="Analytics"
            >
              <TrendingUp className="w-4 h-4 shrink-0 opacity-75" />
              {!sidebarCollapsed && <span className="truncate flex-1 text-left">Analytics</span>}
            </Link>

            <Link
              href="/pages"
              className={`rounded-xl text-[12.5px] font-medium transition-all ${
                sidebarCollapsed
                  ? 'w-10 h-10 flex items-center justify-center mx-auto text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 hover:text-[#11140F] dark:hover:text-white'
                  : 'w-full flex items-center gap-2.5 px-3 py-2 text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 hover:text-[#11140F] dark:hover:text-white'
              }`}
              title="Pages & Templates"
            >
              <Layers className="w-4 h-4 shrink-0 opacity-75" />
              {!sidebarCollapsed && <span className="truncate flex-1 text-left">Pages</span>}
            </Link>

            <Link
              href="/integrations"
              className={`rounded-xl text-[12.5px] font-medium transition-all ${
                sidebarCollapsed
                  ? 'w-10 h-10 flex items-center justify-center mx-auto text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 hover:text-[#11140F] dark:hover:text-white'
                  : 'w-full flex items-center gap-2.5 px-3 py-2 text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 hover:text-[#11140F] dark:hover:text-white'
              }`}
              title="Integrations & MCP"
            >
              <Compass className="w-4 h-4 shrink-0 opacity-75" />
              {!sidebarCollapsed && <span className="truncate flex-1 text-left">Integrations</span>}
            </Link>

            <Link
              href="/settings"
              className={`rounded-xl text-[12.5px] font-medium transition-all ${
                sidebarCollapsed
                  ? 'w-10 h-10 flex items-center justify-center mx-auto text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 hover:text-[#11140F] dark:hover:text-white'
                  : 'w-full flex items-center gap-2.5 px-3 py-2 text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 hover:text-[#11140F] dark:hover:text-white'
              }`}
              title="Workspace Settings"
            >
              <Settings className="w-4 h-4 shrink-0 opacity-75" />
              {!sidebarCollapsed && <span className="truncate flex-1 text-left">Settings</span>}
            </Link>

            <button
              type="button"
              onClick={() => setShowBulkModal(true)}
              className={`rounded-xl text-[12.5px] font-medium transition-all cursor-pointer ${
                sidebarCollapsed
                  ? 'w-10 h-10 flex items-center justify-center mx-auto text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 hover:text-[#11140F] dark:hover:text-white'
                  : 'w-full flex items-center gap-2.5 px-3 py-2 text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 hover:text-[#11140F] dark:hover:text-white'
              }`}
              title="Bulk Import"
            >
              <Share2 className="w-4 h-4 shrink-0 opacity-75" />
              {!sidebarCollapsed && <span className="truncate flex-1 text-left">Bulk Import</span>}
            </button>

            <Link
              href="/pricing"
              className={`rounded-xl text-[12.5px] font-medium transition-all ${
                sidebarCollapsed
                  ? 'w-10 h-10 flex items-center justify-center mx-auto text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 hover:text-[#11140F] dark:hover:text-white'
                  : 'w-full flex items-center gap-2.5 px-3 py-2 text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 hover:text-[#11140F] dark:hover:text-white'
              }`}
              title="Pricing Plans"
            >
              <CreditCard className="w-4 h-4 shrink-0 opacity-75" />
              {!sidebarCollapsed && <span className="truncate flex-1 text-left">Pricing</span>}
            </Link>

            <Link
              href="/product-tour?from=workspace"
              className={`rounded-xl text-[12.5px] font-medium transition-all ${
                sidebarCollapsed
                  ? 'w-10 h-10 flex items-center justify-center mx-auto text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 hover:text-[#11140F] dark:hover:text-white'
                  : 'w-full flex items-center gap-2.5 px-3 py-2 text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5 hover:text-[#11140F] dark:hover:text-white'
              }`}
              title="Product Tour"
            >
              <Sparkles className="w-4 h-4 shrink-0 opacity-75" />
              {!sidebarCollapsed && <span className="truncate flex-1 text-left">Product Tour</span>}
            </Link>

            {isAdmin && (
              <>
                <Link
                  href="/admin"
                  className={`rounded-xl text-[12.5px] font-medium transition-all ${
                    sidebarCollapsed
                      ? 'w-10 h-10 flex items-center justify-center mx-auto text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10'
                      : 'w-full flex items-center gap-2.5 px-3 py-2 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10'
                  }`}
                  title="Admin Console"
                >
                  <Shield className="w-4 h-4 shrink-0 opacity-85" />
                  {!sidebarCollapsed && <span className="truncate flex-1 text-left">Admin Console</span>}
                </Link>

                <Link
                  href="/admin/wrapped"
                  className={`rounded-xl text-[12.5px] font-medium transition-all ${
                    sidebarCollapsed
                      ? 'w-10 h-10 flex items-center justify-center mx-auto text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5'
                      : 'w-full flex items-center gap-2.5 px-3 py-2 text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5'
                  }`}
                  title="Wrapped Studio"
                >
                  <Sparkles className="w-4 h-4 shrink-0 opacity-75" />
                  {!sidebarCollapsed && <span className="truncate flex-1 text-left">Wrapped Studio</span>}
                </Link>

                <Link
                  href="/admin/ai-usage"
                  className={`rounded-xl text-[12.5px] font-medium transition-all ${
                    sidebarCollapsed
                      ? 'w-10 h-10 flex items-center justify-center mx-auto text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5'
                      : 'w-full flex items-center gap-2.5 px-3 py-2 text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5'
                  }`}
                  title="AI Telemetry"
                >
                  <Activity className="w-4 h-4 shrink-0 opacity-75" />
                  {!sidebarCollapsed && <span className="truncate flex-1 text-left">AI Telemetry</span>}
                </Link>

                <Link
                  href="/admin/analytics"
                  className={`rounded-xl text-[12.5px] font-medium transition-all ${
                    sidebarCollapsed
                      ? 'w-10 h-10 flex items-center justify-center mx-auto text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5'
                      : 'w-full flex items-center gap-2.5 px-3 py-2 text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5'
                  }`}
                  title="Analytics Hub"
                >
                  <TrendingUp className="w-4 h-4 shrink-0 opacity-75" />
                  {!sidebarCollapsed && <span className="truncate flex-1 text-left">Analytics Hub</span>}
                </Link>

                <Link
                  href="/admin/sessions"
                  className={`rounded-xl text-[12.5px] font-medium transition-all ${
                    sidebarCollapsed
                      ? 'w-10 h-10 flex items-center justify-center mx-auto text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5'
                      : 'w-full flex items-center gap-2.5 px-3 py-2 text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/5'
                  }`}
                  title="Session Replay"
                >
                  <Video className="w-4 h-4 shrink-0 opacity-75" />
                  {!sidebarCollapsed && <span className="truncate flex-1 text-left">Session Replay</span>}
                </Link>
              </>
            )}
          </div>
        </div>

        {/* User Profile Card (Bottom of Sidebar) */}
        {user && (
          <div className="p-2 lg:p-3 border-t border-[#11140F]/10 dark:border-white/10 shrink-0">
            {!sidebarCollapsed ? (
              <div className="flex items-center justify-between gap-2 p-2 rounded-2xl bg-black/[0.03] dark:bg-white/[0.03] border border-[#11140F]/8 dark:border-white/[0.08] hover:border-[#34D399]/35 transition-all">
                {/* Entire Identity Area Clickable for Settings */}
                <button
                  type="button"
                  onClick={() => setShowAccountModal(true)}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer group"
                  title="Account Settings"
                >
                  <div className="w-8 h-8 rounded-full overflow-hidden border-2 border-[#34D399] bg-[#121614] text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm">
                    {userAvatar ? (
                      <img
                        src={getOptimizedStorageUrl(userAvatar)}
                        alt="Profile"
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      userInitial
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-[#11140F] dark:text-white truncate group-hover:text-[#34D399] transition-colors">
                        {userName}
                      </span>
                      <span className="text-[9px] font-mono font-bold uppercase text-[#007A52] dark:text-[#00E9A3]">
                        {tierName}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#11140F]/50 dark:text-white/45 truncate block font-mono">
                      {user.email}
                    </span>
                  </div>
                </button>

                {/* Subtle Logout Action */}
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="p-1.5 rounded-lg text-[#11140F]/45 dark:text-white/45 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
                  title="Log Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 py-1">
                <button
                  type="button"
                  onClick={() => setShowAccountModal(true)}
                  className="w-9 h-9 rounded-full overflow-hidden bg-gradient-to-tr from-emerald-600 to-[#11140F] text-white flex items-center justify-center text-xs font-bold hover:ring-2 hover:ring-emerald-500/50 transition-all cursor-pointer shadow-xs"
                  title={`Signed in as ${userName} (${user.email}) - Account Settings`}
                >
                  {userAvatar ? (
                    <img
                      src={getOptimizedStorageUrl(userAvatar)}
                      alt="Profile"
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    userInitial
                  )}
                </button>
                <div className="flex flex-col items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowAccountModal(true)}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                    title="Account & Privacy Settings"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => signOut()}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                    title="Log Out"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </aside>

      {/* 3. MOBILE SIDEBAR DRAWER (Full mobile navigation — animated open & close) */}
      <div
        aria-hidden={!mobileDrawerOpen}
        className={`fixed inset-0 z-50 md:hidden flex transition-opacity duration-300 ease-out motion-reduce:transition-none ${
          mobileDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div
          className="fixed inset-0 bg-black/55 backdrop-blur-sm"
          onClick={() => setMobileDrawerOpen(false)}
        />
        <div
          className={`relative z-10 w-80 max-w-[88vw] bg-[#F4F5F1] dark:bg-[#0D0F0C] h-full shadow-2xl p-4 sm:p-5 flex flex-col justify-between border-r border-[#11140F]/10 dark:border-white/10 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            mobileDrawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
            <div className="space-y-4 flex-1 overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-[#11140F]/10 dark:border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#11140F] dark:bg-white flex items-center justify-center text-white dark:text-[#11140F]">
                    <QrMark className="w-4 h-4" fill="currentColor" />
                  </div>
                  <span className="text-base font-bold text-[#11140F] dark:text-white">Workspace Services</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-[#11140F]/65 dark:text-white/65 hover:text-[#11140F] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5"
                  aria-label="Close navigation menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Action Buttons in Mobile */}
              <button
                type="button"
                onClick={handleCreateNewClick}
                className="w-full min-h-[46px] py-3 px-4 rounded-xl bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] text-[14px] font-bold flex items-center justify-center gap-2 shadow-xs"
              >
                <Plus className="w-4 h-4 text-[#00E9A3] dark:text-[#007A52]" />
                <span>Create</span>
              </button>

              {navSections.map((group, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="text-[11px] font-mono uppercase tracking-wider font-bold text-[#11140F]/45 dark:text-white/45 px-2.5 pt-1">
                    {group.group}
                  </div>
                  {group.items.map((item: { id: WorkspaceSection; label: string; icon: any; badge?: string }) => {
                    const Icon = item.icon;
                    const isActive = activeSection === item.id;
                    const isLinksItem = item.id === 'links' && links.length > 0;
                    return (
                      <div key={item.id} className="space-y-1">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleSelectSection(item.id)}
                            className={`flex-1 min-w-0 min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14px] font-medium transition-all ${
                              isActive
                                ? 'bg-[#11140F]/[0.075] dark:bg-white/[0.11] text-[#11140F] dark:text-white font-semibold ring-1 ring-inset ring-[#11140F]/[0.09] dark:ring-white/[0.12]'
                                : 'text-[#11140F]/75 dark:text-white/75 hover:bg-black/5 dark:hover:bg-white/5'
                            }`}
                          >
                            <Icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-[#007A52] dark:text-[#00E9A3]' : 'opacity-85'}`} />
                            <span className="truncate flex-1 text-left">{item.label}</span>
                            {item.badge && (
                              <span className="text-[11px] px-2 py-0.5 rounded-md font-mono font-medium opacity-75">
                                {item.badge}
                              </span>
                            )}
                          </button>
                          {isLinksItem && (
                            <button
                              type="button"
                              onClick={() => setLinksDropdownOpen((v) => !v)}
                              aria-label="Toggle individual QR links list"
                              className="min-h-[44px] min-w-[40px] rounded-xl flex items-center justify-center text-[#11140F]/60 dark:text-white/60 hover:bg-black/5 dark:hover:bg-white/5"
                            >
                              <ChevronDown
                                className={`w-4 h-4 transition-transform ${linksDropdownOpen ? 'rotate-180' : ''}`}
                              />
                            </button>
                          )}
                        </div>
                        {isLinksItem && linksDropdownOpen && (() => {
                          const activeMobileLinks = links.filter((ln: any) => !ln.isArchived && ln.published !== false);
                          return (
                          <div className="ml-4 pl-3 border-l border-[#11140F]/12 dark:border-white/12 space-y-0.5 py-1">
                            {activeMobileLinks.slice(0, 10).map((ln: any) => (
                              <Link
                                key={ln.id}
                                href={`/links/${ln.id}`}
                                onClick={() => setMobileDrawerOpen(false)}
                                className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[13px] text-[#11140F]/75 dark:text-white/75 hover:bg-black/5 dark:hover:bg-white/5"
                              >
                                <span className="flex items-center gap-1.5 min-w-0">
                                  <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-emerald-500" />
                                  <span className="truncate font-mono">
                                    {ln.label || `/${ln.shortCode}`}
                                  </span>
                                </span>
                                <span className="text-[11px] font-mono opacity-55 shrink-0">
                                  {ln.scanCount ?? 0}
                                </span>
                              </Link>
                            ))}
                            {activeMobileLinks.length === 0 && (
                              <p className="px-2.5 py-1.5 text-[12px] text-[#11140F]/45 dark:text-white/45">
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

              <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-1">
                <div className="text-[11px] font-mono uppercase tracking-wider font-bold text-[#11140F]/45 dark:text-white/45 px-2.5">
                  PLATFORM
                </div>
                <Link
                  href="/analytics"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14px] text-[#11140F]/75 dark:text-white/75 hover:bg-black/5 dark:hover:bg-white/5 transition-all"
                >
                  <TrendingUp className="w-[18px] h-[18px] shrink-0 opacity-80" />
                  <span>Analytics</span>
                </Link>
                <Link
                  href="/pages"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14px] text-[#11140F]/75 dark:text-white/75 hover:bg-black/5 dark:hover:bg-white/5 transition-all"
                >
                  <Layers className="w-[18px] h-[18px] shrink-0 opacity-80" />
                  <span>Pages</span>
                </Link>
                <Link
                  href="/integrations"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14px] text-[#11140F]/75 dark:text-white/75 hover:bg-black/5 dark:hover:bg-white/5 transition-all"
                >
                  <Compass className="w-[18px] h-[18px] shrink-0 opacity-80" />
                  <span>Integrations</span>
                </Link>
                <Link
                  href="/settings"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14px] text-[#11140F]/75 dark:text-white/75 hover:bg-black/5 dark:hover:bg-white/5 transition-all"
                >
                  <Settings className="w-[18px] h-[18px] shrink-0 opacity-80" />
                  <span>Settings</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    setShowBulkModal(true);
                  }}
                  className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14px] text-[#11140F]/75 dark:text-white/75 hover:bg-black/5 dark:hover:bg-white/5 transition-all text-left cursor-pointer"
                >
                  <Share2 className="w-[18px] h-[18px] shrink-0 opacity-80" />
                  <span>Bulk Import</span>
                </button>
                <Link
                  href="/pricing"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14px] text-[#11140F]/75 dark:text-white/75 hover:bg-black/5 dark:hover:bg-white/5 transition-all"
                >
                  <CreditCard className="w-[18px] h-[18px] shrink-0 opacity-80" />
                  <span>Pricing</span>
                </Link>
                <Link
                  href="/product-tour?from=workspace"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14px] text-[#11140F]/75 dark:text-white/75 hover:bg-black/5 dark:hover:bg-white/5 transition-all"
                >
                  <Sparkles className="w-[18px] h-[18px] shrink-0 opacity-80" />
                  <span>Product Tour</span>
                </Link>

                {isAdmin && (
                  <>
                    <Link
                      href="/admin"
                      onClick={() => setMobileDrawerOpen(false)}
                      className="w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[14px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 transition-all"
                    >
                      <div className="flex items-center gap-3">
                        <Shield className="w-[18px] h-[18px] text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="truncate">Admin Console</span>
                      </div>
                    </Link>

                    <Link
                      href="/admin/wrapped"
                      onClick={() => setMobileDrawerOpen(false)}
                      className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14px] text-[#11140F]/75 dark:text-white/75 hover:bg-black/5 dark:hover:bg-white/5 transition-all"
                    >
                      <Sparkles className="w-[18px] h-[18px] shrink-0 opacity-80" />
                      <span className="truncate">Wrapped Studio</span>
                    </Link>

                    <Link
                      href="/admin/ai-usage"
                      onClick={() => setMobileDrawerOpen(false)}
                      className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14px] text-[#11140F]/75 dark:text-white/75 hover:bg-black/5 dark:hover:bg-white/5 transition-all"
                    >
                      <Activity className="w-[18px] h-[18px] shrink-0 opacity-80" />
                      <span className="truncate">AI Telemetry</span>
                    </Link>

                    <Link
                      href="/admin/analytics"
                      onClick={() => setMobileDrawerOpen(false)}
                      className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14px] text-[#11140F]/75 dark:text-white/75 hover:bg-black/5 dark:hover:bg-white/5 transition-all"
                    >
                      <TrendingUp className="w-[18px] h-[18px] shrink-0 opacity-80" />
                      <span className="truncate">Analytics Hub</span>
                    </Link>

                    <Link
                      href="/admin/sessions"
                      onClick={() => setMobileDrawerOpen(false)}
                      className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[14px] text-[#11140F]/75 dark:text-white/75 hover:bg-black/5 dark:hover:bg-white/5 transition-all"
                    >
                      <Video className="w-[18px] h-[18px] shrink-0 opacity-80" />
                      <span className="truncate">Session Replay</span>
                    </Link>
                  </>
                )}
              </div>
            </div>

            {user && (
              <div className="pt-3 border-t border-[#11140F]/10 dark:border-white/10 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    setShowAccountModal(true);
                  }}
                  className="flex items-center gap-2.5 min-w-0 cursor-pointer text-left"
                >
                  <div className="w-9 h-9 rounded-full overflow-hidden bg-gradient-to-tr from-emerald-600 to-[#11140F] text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-xs">
                    {userAvatar ? (
                      <img
                        src={getOptimizedStorageUrl(userAvatar)}
                        alt="Profile"
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      userInitial
                    )}
                  </div>
                  <div className="text-[13.5px] font-bold text-[#11140F] dark:text-white truncate">
                    {userName}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="min-h-[40px] px-2.5 text-[13px] font-semibold text-red-500 flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Log out</span>
                </button>
              </div>
            )}
          </div>
        <div className="flex-1 relative z-10" onClick={() => setMobileDrawerOpen(false)} />
      </div>

      {/* 4. MAIN WORKSPACE CONTENT AREA */}
      <main
        className={`flex-1 min-w-0 transition-all duration-150 ${
          activeSection === 'overview'
            ? 'p-2.5 sm:p-6 lg:p-8 flex flex-col bg-[#F7F8F5] dark:bg-[#080907] text-[#11140F] dark:text-white'
            : activeSection === 'dashboard'
            ? 'p-2.5 sm:p-4 lg:p-6 space-y-3.5 sm:space-y-4 bg-[#F7F8F5] dark:bg-[#080907] text-[#11140F] dark:text-white'
            : density === 'compact'
            ? 'p-2.5 sm:p-4 lg:p-6 space-y-3.5 sm:space-y-4'
            : 'p-2.5 sm:p-6 lg:p-8 space-y-4 sm:space-y-6'
        }`}
      >
        {/* Platform-Wide Broadcast Banner (Available to everyone regardless of tier) */}
        {announcementBanner && !broadcastDismissed && (
          <div className="rounded-2xl bg-blue-600/10 dark:bg-blue-500/15 border border-blue-500/25 p-3.5 sm:p-4 text-blue-900 dark:text-blue-200 flex items-center justify-between gap-3 shadow-xs animate-in fade-in">
            <div className="flex items-center gap-2.5 min-w-0">
              <Megaphone className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <div className="text-[12.5px] sm:text-[13px] font-medium leading-relaxed truncate sm:whitespace-normal">
                {announcementBanner}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBroadcastDismissed(true)}
              className="p-1 rounded-lg hover:bg-blue-500/20 text-blue-700 dark:text-blue-300 transition-colors shrink-0 cursor-pointer"
              title="Dismiss announcement"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {/* Compact Single-Band App Bar (Workstream AA: content starts <= 120px) */}
        {activeSection !== 'overview' && activeSection !== 'dashboard' && (
          <div className="space-y-2 pb-3 border-b border-border">
            <div className="flex flex-wrap items-center justify-between gap-2 min-h-[40px]">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => handleSelectSection('overview')}
                  className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0"
                >
                  Home
                </button>
                <span className="text-muted-foreground/50">/</span>
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-foreground truncate">
                  {activeMeta.title}
                </h1>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <HowItWorksButton toolId={activeSection as TourToolId} />
                <div data-tour="new-tool-btn">
                  <NewToolDropdown
                    activeSection={activeSection}
                    onCreateTool={handleCreateToolFromHeader}
                  />
                </div>
              </div>
            </div>
            <NewToolSuggestionStrip
              activeSection={activeSection}
              onCreateTool={handleCreateToolFromHeader}
            />
          </div>
        )}

        {/* SECTION RENDER LOGIC */}
        {/* VIEW 1: COMPLETE ALL-IN-ONE VIEW (Default) */}
        {activeSection === 'all' && (
          <div className="space-y-8">
            {planUsageMeter}
            {campaignAnalyst}
            {brandedDomainsManager}
            <MicroSaasHub
              userTier={user?.tier || 'free'}
              isAdmin={isAdmin}
              externalActiveTab={microSaasTab}
              onTabChange={(t) => {
                setMicroSaasTab(t);
                try {
                  localStorage.setItem(storageTabKey, t);
                } catch (e) {}
              }}
            />
            <NameLaunchService user={user} isAdmin={isAdmin} />
            {linkCreationAndList}
          </div>
        )}

        {/* VIEW 2: HOME QUICK-CREATE LAUNCHPAD (Default landing after sign-in) */}
        {activeSection === 'overview' && (
          <div className="w-full flex-1 flex flex-col min-h-0">
            <WorkspaceHomeLaunchpad
              user={user!}
              onNavigateSection={handleSelectSection}
            />
          </div>
        )}

        {/* VIEW 2B: ANALYTICS & TELEMETRY DASHBOARD */}
        {activeSection === 'dashboard' && (
          <div className="w-full h-full flex flex-col min-h-0 overflow-y-auto lg:overflow-visible">
            <WorkspaceOverviewTab
              user={user!}
              isAdmin={isAdmin}
              activeLinksCount={activeLinksCount}
              monthlyScansCount={monthlyScansCount}
              links={links}
              microSaasItems={microSaasItems}
              mailLists={mailLists}
              recentScans={recentScans}
              customerContacts={customerContacts}
              onNavigateSection={handleSelectSection}
              onOpenUpgradeModal={() => setShowAccountModal(true)}
            />
          </div>
        )}

        {/* VIEW 3: DYNAMIC QR LINKS FOCUSED */}
        {activeSection === 'links' && (
          <div className="space-y-6">
            {linkCreationAndList}
          </div>
        )}

        {/* VIEW 4: AI ANALYST FOCUSED */}
        {activeSection === 'analyst' && (
          <div className="space-y-6">
            {campaignAnalyst}
          </div>
        )}

        {/* VIEW 5: CUSTOM DOMAINS FOCUSED */}
        {activeSection === 'domains' && (
          <div className="space-y-6">
            {brandedDomainsManager}
          </div>
        )}

        {/* VIEW 6-10: INDIVIDUAL MICRO-SAAS TOOLS FOCUSED */}
        {isMicroSaasSection && (
          <div className="space-y-6">
            <MicroSaasHub
              userTier={user?.tier || 'free'}
              isAdmin={isAdmin}
              hideHeader={true}
              externalActiveTab={microSaasTab}
              onTabChange={(t) => {
                setMicroSaasTab(t);
                setActiveSection(t as any);
                try {
                  localStorage.setItem(storageTabKey, t);
                  localStorage.setItem(storageSectionKey, t);
                  if (typeof window !== 'undefined') {
                    window.history.replaceState(null, '', `#workspace?section=${t}`);
                  }
                } catch (e) {}
              }}
            />
          </div>
        )}

        {/* VIEW 11: DOMAINS & BUSINESS EMAIL */}
        {activeSection === 'namelaunch' && (
          <div className="space-y-6">
            <NameLaunchService user={user} isAdmin={isAdmin} />
          </div>
        )}
      </main>

      {/* MODALS */}
      <Dialog
        open={showBulkModal}
        onClose={() => setShowBulkModal(false)}
        bare
        hideCloseButton
        size="lg"
        className="bg-transparent border-0 shadow-none"
      >
        <BulkImportWizard
          userTier={user?.tier || 'free'}
          isAdmin={isAdmin}
          onImportComplete={() => {
            router.refresh();
          }}
          onClose={() => setShowBulkModal(false)}
        />
      </Dialog>

      {showAccountModal && user && (
        <AccountSettingsModal
          user={user}
          onClose={() => setShowAccountModal(false)}
        />
      )}

      {claimBanner && (
        <div role="status" className="fixed bottom-4 left-3 right-3 sm:left-auto sm:right-4 z-50 rounded-xl bg-brand text-brand-foreground px-4 py-2.5 text-xs font-semibold shadow-xl">
          {claimBanner}
        </div>
      )}

      <Dialog
        open={deviceClaimLinks.length > 0}
        onClose={() => setDeviceClaimLinks([])}
        title={`Keep ${deviceClaimLinks.length} quick link${deviceClaimLinks.length === 1 ? '' : 's'} from this device?`}
        description="You created these links before signing in. Move them into your account to keep them permanently, edit destinations, and track analytics."
        size="sm"
      >
        <div className="space-y-3">
          <div className="rounded-xl border border-border bg-surface-2 divide-y divide-border max-h-48 overflow-y-auto">
            {deviceClaimLinks.map((l) => (
              <div key={l.id} className="px-3 py-2 text-xs">
                <p className="font-mono font-semibold text-foreground truncate">/{l.shortCode}</p>
                <p className="text-muted-foreground truncate">{l.destinationUrl}</p>
              </div>
            ))}
          </div>
          {deviceClaimError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400 font-medium">
              {deviceClaimError}{' '}
              <Link href="/pricing" className="underline font-semibold ml-1">
                View plans
              </Link>
            </div>
          )}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={claimingDeviceLinks}
              onClick={() => handleResolveDeviceClaim(false)}
              className="h-9 px-3.5 rounded-lg border border-border bg-surface-2 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer disabled:opacity-50"
            >
              Discard
            </button>
            <button
              type="button"
              disabled={claimingDeviceLinks}
              onClick={() => handleResolveDeviceClaim(true)}
              className="h-9 px-4 rounded-lg bg-brand text-brand-foreground text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              {claimingDeviceLinks ? 'Saving…' : 'Keep in my account'}
            </button>
          </div>
        </div>
      </Dialog>

      <SearchCommandModal
        isOpen={commandOpen}
        initialQuery={commandInitialQuery}
        onClose={() => setCommandOpen(false)}
        onOpenAccountSettings={() => setShowAccountModal(true)}
        user={user}
        isAdmin={isAdmin}
      />
    </div>
  );
}
