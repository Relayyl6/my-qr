'use client';

import { useState, useEffect } from 'react';
import HeaderNav from './HeaderNav';
import Footer from './Footer';
import AnnouncementBar from './AnnouncementBar';
import { ChevronRight } from 'lucide-react';
import { getStoredPreferences } from '@/lib/theme';

interface HomeTabsProps {
  user: {
    id: string;
    email: string;
    name: string | null;
    tier?: string;
    avatarUrl?: string | null;
  } | null;
  isAdmin?: boolean;
  overviewContent: React.ReactNode;
  workspaceContent: React.ReactNode;
  announcementBanner?: string | null;
  promoBanner?: any;
}

export default function HomeTabs({
  user,
  isAdmin = false,
  overviewContent,
  workspaceContent,
  announcementBanner,
  promoBanner,
}: HomeTabsProps) {
  // Respect user preference for default landing tab (Workspace vs Tour overview)
  const [activeTab, setActiveTab] = useState<'workspace' | 'overview'>(user ? 'workspace' : 'overview');

  useEffect(() => {
    const prefs = getStoredPreferences();
    const handleHash = () => {
      const hash = window.location.hash.toLowerCase();
      const search = (typeof window !== 'undefined' ? window.location.search : '').toLowerCase();
      if (
        hash === '#workspace' ||
        hash.startsWith('#workspace?') ||
        hash.startsWith('#workspace/') ||
        search.includes('section=') ||
        search.includes('tab=')
      ) {
        setActiveTab((prev) => {
          if (prev !== 'workspace' && typeof window !== 'undefined') {
            window.scrollTo({ top: 0, behavior: 'instant' });
          }
          return 'workspace';
        });
      } else if (
        hash === '#overview' ||
        hash === '#how-it-works' ||
        hash === '#features' ||
        hash === '#top'
      ) {
        setActiveTab('overview');
      } else {
        // No hash in URL: Apply user's defaultLanding preference
        if (!user) {
          // Unauthenticated visitors always see the Product Tour
          setActiveTab('overview');
        } else {
          const preferred = prefs.defaultLanding === 'overview' ? 'overview' : 'workspace';
          setActiveTab(preferred);
          if (preferred === 'workspace' && typeof window !== 'undefined' && !window.location.hash) {
            window.history.replaceState(null, '', '#workspace');
          }
        }
      }
    };

    handleHash();
    window.addEventListener('hashchange', handleHash);

    const handlePrefChange = (e: any) => {
      if (e.detail?.defaultLanding && !window.location.hash) {
        setActiveTab(e.detail.defaultLanding);
      }
    };
    window.addEventListener('dynamicqr-preferences-change', handlePrefChange);

    const handleOpenWorkspaceEvent = () => {
      setActiveTab('workspace');
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '#workspace');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('dynamicqr-open-workspace', handleOpenWorkspaceEvent);

    return () => {
      window.removeEventListener('hashchange', handleHash);
      window.removeEventListener('dynamicqr-preferences-change', handlePrefChange);
      window.removeEventListener('dynamicqr-open-workspace', handleOpenWorkspaceEvent);
    };
  }, [user]);

  return (
    <div className="w-full min-h-screen flex flex-col">
      {/* Platform Announcement / Promo Bar: Renders atop both Workspace and Marketing tabs when active in Admin Console */}
      <AnnouncementBar initialBanner={promoBanner} />

      {/* Transparent Floating Sticky Top Header: Shown on overview AND when unauthenticated visitor views Workspace Sandbox */}
      {(activeTab !== 'workspace' || !user) && (
        <div
          style={{
            top: 'var(--announcement-bar-height, 0px)',
          }}
          className="fixed inset-x-0 z-50 w-full bg-transparent"
        >
          {/* Unified Top Navigation Bar */}
          <HeaderNav
            user={user}
            isAdmin={isAdmin}
            activeTab={activeTab}
            onTabChange={(tab) => {
              setActiveTab(tab);
              if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            announcementBanner={announcementBanner}
          />
        </div>
      )}

      {/* Tab 1: Dedicated Workspace View (Full-height dashboard with sidebar, NO marketing footer) */}
      {activeTab === 'workspace' && (
        <section
          id="workspace-tab"
          className={`flex-1 bg-[#F7F8F5] dark:bg-[#080907] flex flex-col justify-between transition-colors duration-200 ${
            !user ? 'pt-16 sm:pt-20' : ''
          }`}
        >
          <div className="w-full flex-1">
            {workspaceContent}
          </div>
          {!user && <Footer theme="dark" />}
        </section>
      )}

      {/* Tab 2: Marketing Overview & Tour */}
      {activeTab === 'overview' && (
        <div id="overview" className="flex-1 bg-[#F7F8F5] dark:bg-[#080907] text-[#11140F] dark:text-[#EEF0EA] flex flex-col transition-colors duration-200">
          {overviewContent}
          <Footer theme="dark" />
        </div>
      )}
    </div>
  );
}
