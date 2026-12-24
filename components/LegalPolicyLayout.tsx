'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import Footer from './Footer';

export interface LegalSection {
  id: string;
  number: string;
  title: string;
  content: React.ReactNode;
}

export interface LegalPolicyLayoutProps {
  currentPath:
    | '/privacy'
    | '/terms'
    | '/refund'
    | '/acceptable-use'
    | '/security'
    | '/cookies';
  eyebrow?: string;
  lastUpdated: string;
  title: string;
  intro: React.ReactNode;
  sections: LegalSection[];
}

const LEGAL_NAV_ITEMS: Array<{
  href: LegalPolicyLayoutProps['currentPath'];
  label: string;
}> = [
  { href: '/privacy', label: 'Privacy Policy' },
  { href: '/terms', label: 'Terms of Service' },
  { href: '/refund', label: 'Billing & Refunds' },
  { href: '/acceptable-use', label: 'Acceptable Use' },
  { href: '/security', label: 'Security & SLA' },
  { href: '/cookies', label: 'Cookies & Subprocessors' },
];

export default function LegalPolicyLayout({
  currentPath,
  eyebrow = 'POLICIES',
  lastUpdated,
  title,
  intro,
  sections,
}: LegalPolicyLayoutProps) {
  const [activeId, setActiveId] = useState<string>(sections[0]?.id || '');
  const [mobileTocOpen, setMobileTocOpen] = useState(false);

  useEffect(() => {
    if (sections.length === 0) return;

    const elements = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0 && visible[0].target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      {
        rootMargin: '-18% 0px -65% 0px',
        threshold: [0, 0.25, 0.5],
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [sections]);

  const handleJump = (id: string) => {
    setActiveId(id);
    setMobileTocOpen(false);
    const el = document.getElementById(id);
    if (el) {
      const y = el.getBoundingClientRect().top + window.scrollY - 96;
      window.scrollTo({ top: y, behavior: 'smooth' });
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', `#${id}`);
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8F5] text-[#11140F] dark:bg-[#050505] dark:text-[#F4F4F0] transition-colors">
      {/* Minimal Sticky Top Navigation */}
      <nav className="sticky top-0 z-40 border-b border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5]/90 dark:bg-[#050505]/90 backdrop-blur-md">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <Link
              href="/"
              className="font-legal-display text-[19px] font-bold tracking-wider uppercase text-[#11140F] dark:text-white shrink-0"
            >
              DynamicQR
            </Link>

            <div className="hidden lg:flex items-center gap-4 text-[11.5px] font-mono uppercase tracking-[0.06em]">
              {LEGAL_NAV_ITEMS.map((item) => {
                const isActive = item.href === currentPath;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`transition-colors whitespace-nowrap ${
                      isActive
                        ? 'text-[#11140F] dark:text-white font-semibold underline underline-offset-4'
                        : 'text-[#11140F]/50 dark:text-white/45 hover:text-[#11140F] dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[12px] font-mono uppercase tracking-[0.06em] text-[#11140F]/65 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Back to Home</span>
            <span className="sm:hidden">Home</span>
          </Link>
        </div>
      </nav>

      {/* Main Editorial Container */}
      <main className="max-w-[1160px] mx-auto px-5 sm:px-8 pt-14 sm:pt-20 pb-24">
        {/* Hero Header */}
        <header className="space-y-6 pb-12 sm:pb-16 border-b border-[#11140F]/12 dark:border-white/12">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-[11px] uppercase tracking-[0.14em]">
            <span className="text-[#11140F] dark:text-white font-semibold">{eyebrow}</span>
            <span className="text-[#11140F]/50 dark:text-white/45">
              LAST UPDATED {lastUpdated.toUpperCase()}
            </span>
          </div>

          <h1 className="font-legal-display text-[48px] sm:text-[68px] md:text-[78px] font-bold uppercase tracking-[-0.01em] leading-[0.94] text-[#11140F] dark:text-white">
            {title}
          </h1>

          <div className="font-editorial text-[19px] sm:text-[22px] leading-[1.48] text-[#11140F]/85 dark:text-white/85 max-w-[680px] space-y-5">
            {intro}
          </div>
        </header>

        {/* Mobile Collapsible Contents Bar */}
        <div className="lg:hidden sticky top-16 z-30 -mx-5 sm:-mx-8 px-5 sm:px-8 py-3 bg-[#F7F8F5]/95 dark:bg-[#050505]/95 backdrop-blur-md border-b border-[#11140F]/10 dark:border-white/10">
          <button
            type="button"
            onClick={() => setMobileTocOpen((v) => !v)}
            className="w-full flex items-center justify-between text-left font-mono text-[11px] uppercase tracking-[0.12em] text-[#11140F]/80 dark:text-white/80 cursor-pointer"
          >
            <span>
              Contents &middot;{' '}
              <span className="text-[#11140F] dark:text-white font-semibold">
                {sections.find((s) => s.id === activeId)?.number || '01'}{' '}
                {sections.find((s) => s.id === activeId)?.title || ''}
              </span>
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${mobileTocOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {mobileTocOpen && (
            <div className="pt-3 pb-1 space-y-2 max-h-[60vh] overflow-y-auto">
              {sections.map((section) => {
                const isActive = section.id === activeId;
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => handleJump(section.id)}
                    className={`w-full text-left flex items-baseline gap-3 py-1 text-[14px] font-editorial cursor-pointer ${
                      isActive
                        ? 'text-[#11140F] dark:text-white font-semibold'
                        : 'text-[#11140F]/55 dark:text-white/50'
                    }`}
                  >
                    <span className="font-mono text-[10.5px] opacity-70">{section.number}</span>
                    <span>{section.title}</span>
                  </button>
                );
              })}

              <div className="pt-3 mt-2 border-t border-[#11140F]/10 dark:border-white/10 flex flex-wrap gap-2">
                {LEGAL_NAV_ITEMS.filter((i) => i.href !== currentPath).map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="px-2.5 py-1 rounded-full border border-[#11140F]/15 dark:border-white/15 font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#11140F]/70 dark:text-white/65"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Two-Column Sticky TOC + Editorial Sections */}
        <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-10 lg:gap-16 pt-10 sm:pt-14 items-start">
          {/* Left Sticky Table of Contents */}
          <aside className="hidden lg:block sticky top-24 self-start space-y-10 pr-2">
            <div className="space-y-4">
              <div className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#11140F]/45 dark:text-white/40">
                Contents
              </div>
              <nav aria-label="Page sections" className="space-y-2.5">
                {sections.map((section) => {
                  const isActive = section.id === activeId;
                  return (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => handleJump(section.id)}
                      className={`group w-full text-left flex items-baseline gap-3.5 transition-colors cursor-pointer ${
                        isActive
                          ? 'text-[#11140F] dark:text-white'
                          : 'text-[#11140F]/48 dark:text-white/42 hover:text-[#11140F]/85 dark:hover:text-white/80'
                      }`}
                    >
                      <span
                        className={`font-mono text-[10.5px] tabular-nums shrink-0 ${
                          isActive
                            ? 'text-[#2F6B4F] dark:text-[#34D399] font-semibold'
                            : 'text-[#11140F]/40 dark:text-white/35'
                        }`}
                      >
                        {section.number}
                      </span>
                      <span
                        className={`font-editorial text-[14.5px] leading-[1.35] ${
                          isActive ? 'font-semibold' : 'font-normal'
                        }`}
                      >
                        {section.title}
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="pt-6 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
              <div className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#11140F]/45 dark:text-white/40">
                More Policies
              </div>
              <ul className="space-y-2">
                {LEGAL_NAV_ITEMS.filter((item) => item.href !== currentPath).map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="font-editorial text-[13.5px] text-[#11140F]/60 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white transition-colors"
                    >
                      {item.label} →
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          {/* Right Editorial Prose Column */}
          <article className="min-w-0 divide-y divide-[#11140F]/12 dark:divide-white/12">
            {sections.map((section, idx) => (
              <section
                key={section.id}
                id={section.id}
                className={`scroll-mt-24 grid grid-cols-1 sm:grid-cols-[44px_1fr] gap-2 sm:gap-5 ${
                  idx === 0 ? 'pb-12 sm:pb-14' : 'py-12 sm:py-14'
                }`}
              >
                <div className="font-mono text-[11px] tabular-nums tracking-[0.12em] text-[#11140F]/45 dark:text-white/40 sm:pt-2.5">
                  {section.number}
                </div>

                <div className="space-y-5 min-w-0">
                  <h2 className="font-legal-display text-[28px] sm:text-[34px] font-bold uppercase tracking-[0.01em] leading-[1.06] text-[#11140F] dark:text-white">
                    {section.title}
                  </h2>

                  <div className="font-editorial text-[17.5px] sm:text-[18.5px] leading-[1.68] text-[#11140F]/82 dark:text-white/80 space-y-4 [&_strong]:font-semibold [&_strong]:text-[#11140F] dark:[&_strong]:text-white [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-2.5 [&_a]:underline [&_a]:underline-offset-4 [&_a]:decoration-[#11140F]/30 dark:[&_a]:decoration-white/30 hover:[&_a]:decoration-[#11140F] dark:hover:[&_a]:decoration-white">
                    {section.content}
                  </div>
                </div>
              </section>
            ))}
          </article>
        </div>
      </main>

      <Footer theme="dark" />
    </div>
  );
}
