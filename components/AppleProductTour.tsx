'use client';

import HeroSection from './landing/HeroSection';
import RoutingEngineSection from './landing/RoutingEngineSection';
import PlatformToolsSection from './landing/PlatformToolsSection';
import StudioAndAnalyticsSection from './landing/StudioAndAnalyticsSection';
import IndustryPlaybooksSection from './landing/IndustryPlaybooksSection';
import TestimonialsSection from './landing/TestimonialsSection';
import ComparisonSection from './landing/ComparisonSection';
import ClosingCtaSection from './landing/ClosingCtaSection';
import { FluidReveal } from './motion/FluidReveal';

export type MicroSaasTab = 'mailing' | 'vcard' | 'shortener' | 'menu' | 'wifi';

interface Props {
  onOpenWorkspace?: () => void;
}

export default function AppleProductTour({ onOpenWorkspace }: Props) {
  const handleOpenWorkspace = () => {
    if (onOpenWorkspace) {
      onOpenWorkspace();
    } else if (typeof window !== 'undefined') {
      if (window.location.pathname !== '/') {
        window.location.href = '/#workspace';
        return;
      }
      window.location.hash = '#workspace';
      window.dispatchEvent(new CustomEvent('dynamicqr-open-workspace'));
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="w-full bg-[#F7F8F5] dark:bg-[#080907] text-[#11140F] dark:text-[#EEF0EA] overflow-x-clip transition-colors duration-200 font-sans selection:bg-[#34D399] selection:text-[#080907]">
      <HeroSection onOpenWorkspace={handleOpenWorkspace} />
      <FluidReveal preset="fade">
        <RoutingEngineSection />
      </FluidReveal>
      <FluidReveal preset="fade">
        <PlatformToolsSection onOpenWorkspace={handleOpenWorkspace} />
      </FluidReveal>
      <FluidReveal preset="slideUp">
        <StudioAndAnalyticsSection />
      </FluidReveal>
      <FluidReveal preset="slideUp">
        <IndustryPlaybooksSection />
      </FluidReveal>
      <FluidReveal preset="fade">
        <TestimonialsSection />
      </FluidReveal>
      <FluidReveal preset="slideUp">
        <ComparisonSection />
      </FluidReveal>
      <FluidReveal preset="pop">
        <ClosingCtaSection onOpenWorkspace={handleOpenWorkspace} />
      </FluidReveal>
    </div>
  );
}
