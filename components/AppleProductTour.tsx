'use client';

import { useEffect } from 'react';
import HeroSection from './landing/HeroSection';
import { warmLandingImages } from '@/lib/preloadAssets';
import GrowthTreeShowcase from './landing/GrowthTreeShowcase';
import UseCaseProofStrip from './landing/UseCaseProofStrip';
import LockscreenChangelogStack from './landing/LockscreenChangelogStack';
import RoutingEngineSection from './landing/RoutingEngineSection';
import PlatformToolsSection from './landing/PlatformToolsSection';
import StudioAndAnalyticsSection from './landing/StudioAndAnalyticsSection';
import IndustryPlaybooksSection from './landing/IndustryPlaybooksSection';
import ThesisManifestoSection from './landing/ThesisManifestoSection';
import TestimonialsSection from './landing/TestimonialsSection';
import ComparisonSection from './landing/ComparisonSection';
import FreeTierValueSection from './landing/FreeTierValueSection';
import ClosingCtaSection from './landing/ClosingCtaSection';

export type MicroSaasTab = 'mailing' | 'vcard' | 'shortener' | 'menu' | 'wifi';

interface Props {
  onOpenWorkspace?: () => void;
}

export default function AppleProductTour({ onOpenWorkspace }: Props) {
  useEffect(() => {
    warmLandingImages();
  }, []);

  const handleOpenWorkspace = () => {
    if (onOpenWorkspace) {
      onOpenWorkspace();
    } else if (typeof window !== 'undefined') {
      if (window.location.pathname !== '/') {
        window.location.href = '/#workspace';
        return;
      }
      window.history.replaceState(null, '', '#workspace');
      window.dispatchEvent(new CustomEvent('dynamicqr-open-workspace'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="w-full bg-[#F7F8F5] dark:bg-[#080907] text-[#11140F] dark:text-[#EEF0EA] overflow-x-clip transition-colors duration-200 font-sans selection:bg-[#34D399] selection:text-[#080907]">
      <HeroSection onOpenWorkspace={handleOpenWorkspace} />
      <GrowthTreeShowcase onOpenWorkspace={handleOpenWorkspace} />
      <UseCaseProofStrip />
      <RoutingEngineSection />
      <div className="w-full bg-white dark:bg-[#0C100D] transition-colors duration-200">
        <PlatformToolsSection onOpenWorkspace={handleOpenWorkspace} />
      </div>
      <StudioAndAnalyticsSection />
      <div className="w-full bg-white dark:bg-[#0C100D] transition-colors duration-200">
        <IndustryPlaybooksSection />
      </div>
      <ThesisManifestoSection />
      <TestimonialsSection />
      <div className="w-full bg-white dark:bg-[#0C100D] transition-colors duration-200">
        <ComparisonSection />
      </div>
      <FreeTierValueSection onOpenWorkspace={handleOpenWorkspace} />
      <LockscreenChangelogStack />
      <ClosingCtaSection onOpenWorkspace={handleOpenWorkspace} />
    </div>
  );
}
