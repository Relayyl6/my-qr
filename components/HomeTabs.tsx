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
        setActiveTab('workspace');
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'instant' });
        }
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
          setActiveTab('workspace');
          if (typeof window !== 'undefined' && !window.location.hash) {
            window.location.hash = '#workspace';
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

    return () => {
      window.removeEventListener('hashchange', handleHash);
      window.removeEventListener('dynamicqr-preferences-change', handlePrefChange);
    };
  }, [user]);

  return (
    <div className="w-full min-h-screen flex flex-col">
      {/* Platform Announcement / Promo Bar: Renders atop both Workspace and Marketing tabs when active in Admin Console */}
      <AnnouncementBar initialBanner={promoBanner} />

      {/* Sticky Top Header: ONLY shown on marketing/tour overview, NOT in dedicated workspace */}
      {activeTab !== 'workspace' && (
        <div
          style={{
            top: 'var(--announcement-bar-height, 0px)',
          }}
          className="sticky inset-x-0 z-40 w-full"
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
        <section id="workspace-tab" className="flex-1 bg-[#EEF0EA] dark:bg-[#0C0E0A] flex flex-col justify-between transition-colors duration-200">
          <div className="w-full flex-1">
            {workspaceContent}
          </div>
        </section>
      )}

      {/* Tab 2: Marketing Overview & Tour */}
      {activeTab === 'overview' && (
        <div id="overview" className="flex-1 bg-[#09090B] flex flex-col">
          {overviewContent}

          {/* Bottom Banner prompting user to enter Workspace */}
          <div className="bg-[#09090B] text-white py-12 px-4 sm:px-6 border-t border-white/[0.08]">
            <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-6 text-center sm:text-left">
              <div>
                <h3 className="text-lg sm:text-xl font-semibold tracking-tight text-white">
                  Ready to manage your dynamic codes?
                </h3>
                <p className="text-zinc-400 text-[14px] mt-1">
                  Access your active QR links, campaign analytics, and custom branded domains.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('workspace');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  window.history.replaceState(null, '', '#workspace');
                }}
                className="px-5 py-2.5 rounded-lg bg-white text-zinc-950 font-semibold text-[13.5px] hover:bg-zinc-200 transition-colors flex items-center gap-2 shrink-0 shadow-sm cursor-pointer"
              >
                <span>Go to Workspace</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <Footer theme="dark" />
        </div>
      )}
    </div>
  );
}
