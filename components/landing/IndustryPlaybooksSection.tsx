'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { Utensils, Package, Calendar, Building2, ArrowRight } from 'lucide-react';
import { playAudioClick } from '@/lib/theme';
import { RoutingSimulator } from '@/components/routing/RoutingSimulator';
import { FluidReveal } from '@/components/motion/FluidReveal';
import type { RoutingRule } from '@/lib/routing/resolveRule';

type IndustryTab = 'hospitality' | 'packaging' | 'events' | 'ooh';

interface PlaybookSpec {
  id: IndustryTab;
  label: string;
  icon: typeof Utensils;
  headline: string;
  summary: string;
  shortCode: string;
  fallback: string;
  rules: RoutingRule[];
  ctaLabel: string;
  ctaHref: string;
}

const PLAYBOOKS: PlaybookSpec[] = [
  {
    id: 'hospitality',
    label: 'Hospitality',
    icon: Utensils,
    headline: 'Swap lunch to dinner menus on one permanent table stand.',
    summary: 'Time-window rules update every table tent automatically with zero reprints.',
    shortCode: 'bistro-tables',
    fallback: 'https://bistro.example/all-day-menu',
    rules: [
      { id: 'lunch', label: 'Lunch Specials', match: { hours: [11, 15] }, destination: 'https://bistro.example/lunch-menu' },
      { id: 'happy', label: 'Happy Hour Bar', match: { hours: [15, 19] }, destination: 'https://bistro.example/cocktails' },
      { id: 'dinner', label: 'Evening Tasting', match: { hours: [19, 2] }, destination: 'https://bistro.example/dinner-menu' },
    ],
    ctaLabel: 'Build menu routing',
    ctaHref: '/#workspace',
  },
  {
    id: 'packaging',
    label: 'Packaging',
    icon: Package,
    headline: 'Keep sealed product boxes linked to live regional docs.',
    summary: 'Route scans by country and update safety guides after cartons leave the factory.',
    shortCode: 'batch-7412',
    fallback: 'https://brand.example/quickstart',
    rules: [
      { id: 'eu', label: 'EU / UK Safety PDF', match: { countries: ['GB', 'EU'] }, destination: 'https://brand.example/eu-compliance' },
      { id: 'us', label: 'US Warranty Portal', match: { countries: ['US'] }, destination: 'https://brand.example/us-warranty' },
    ],
    ctaLabel: 'Route product labels',
    ctaHref: '/#workspace',
  },
  {
    id: 'events',
    label: 'Events',
    icon: Calendar,
    headline: 'One attendee lanyard that adapts from doors open to slides.',
    summary: 'Switch badges between check-in, live schedule, and post-event feedback.',
    shortCode: 'summit-pass',
    fallback: 'https://summit.example/hub',
    rules: [
      { id: 'checkin', label: 'Door Check-In', match: { hours: [7, 10] }, destination: 'https://summit.example/check-in' },
      { id: 'stages', label: 'Stage Schedule', match: { hours: [10, 18] }, destination: 'https://summit.example/schedule' },
      { id: 'slides', label: 'Slides & Feedback', match: { hours: [18, 24] }, destination: 'https://summit.example/feedback' },
    ],
    ctaLabel: 'Configure event pass',
    ctaHref: '/#workspace',
  },
  {
    id: 'ooh',
    label: 'Billboards & OOH',
    icon: Building2,
    headline: 'Send iOS to App Store and Android to Play Store automatically.',
    summary: 'Detect scanner OS on arrival with one clean short code printed on every poster.',
    shortCode: 'ooh-metro',
    fallback: 'https://app.example/web-demo',
    rules: [
      { id: 'ios', label: 'iOS App Store', match: { device: 'ios' }, destination: 'https://apps.apple.com/example' },
      { id: 'android', label: 'Google Play', match: { device: 'android' }, destination: 'https://play.google.com/example' },
    ],
    ctaLabel: 'Create smart poster',
    ctaHref: '/#workspace',
  },
];

/**
 * Compact, honest Industry Playbooks section with real resolveRule() simulator (Workstream K).
 * Zero fabricated savings/lift percentages; <= 1.2 viewport height on 375x667.
 */
export default function IndustryPlaybooksSection() {
  const [activeId, setActiveId] = useState<IndustryTab>('hospitality');
  const [, startTransition] = useTransition();

  const current = PLAYBOOKS.find((p) => p.id === activeId) || PLAYBOOKS[0];

  const handleSelect = (id: IndustryTab) => {
    playAudioClick();
    startTransition(() => setActiveId(id));
  };

  return (
    <section
      id="industries"
      className="py-10 lg:py-14 px-4 sm:px-6 md:px-10 max-w-[1280px] mx-auto font-sans space-y-6"
    >
      <FluidReveal preset="blurRise" threshold={0.15} className="max-w-3xl space-y-2">
        <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-[0.14em] text-brand">
          <span className="text-foreground/35">04</span>
          <span aria-hidden="true" className="text-foreground/25">/</span>
          <span>Industry Playbooks</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight text-foreground">
          Built for real-world scans.{' '}
          <span className="text-foreground/45 font-semibold">
            Test live routing rules before you print.
          </span>
        </h2>
      </FluidReveal>

      {/* Icon + label only chips (snap-scrollable on mobile) */}
      <FluidReveal preset="blurRise" threshold={0.15}>
      <div
        role="tablist"
        aria-label="Industry playbooks"
        className="flex items-center gap-2 overflow-x-auto pb-1 snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {PLAYBOOKS.map((item) => {
          const Icon = item.icon;
          const active = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleSelect(item.id)}
              className={`min-h-[44px] shrink-0 snap-center px-4 rounded-full text-sm font-medium inline-flex items-center gap-2 border transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-surface-1 text-muted-foreground border-border hover:text-foreground'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
      </FluidReveal>

      {/* Zero-CLS fixed min-height stage */}
      <div className="rounded-3xl bg-surface-2 border border-border p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center min-h-[460px] sm:min-h-[400px] lg:min-h-[340px]">
        <FluidReveal preset="glideRight" delayMs={80} threshold={0.15} className="lg:col-span-5" innerClassName="space-y-4">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground leading-tight">
            {current.headline}
          </h2>
          <p className="text-sm sm:text-[15px] text-muted-foreground leading-relaxed">
            {current.summary}
          </p>
          <Link
            href={current.ctaHref}
            className="min-h-[44px] px-5 rounded-full bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-2 hover:opacity-90 transition-opacity"
          >
            <span>{current.ctaLabel}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </FluidReveal>

        <FluidReveal preset="springBloom" delayMs={160} threshold={0.15} className="lg:col-span-7">
          <RoutingSimulator
            shortCode={current.shortCode}
            rules={current.rules}
            fallbackDestination={current.fallback}
          />
        </FluidReveal>
      </div>
    </section>
  );
}
