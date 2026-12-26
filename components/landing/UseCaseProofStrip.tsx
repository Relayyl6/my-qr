'use client';

import Link from 'next/link';
import {
  UtensilsCrossed,
  Package,
  Ticket,
  ContactRound,
  Printer,
  Wifi,
  Code2,
} from 'lucide-react';
import { FluidReveal } from '@/components/motion/FluidReveal';

const VERTICALS = [
  { label: 'Menus & Cafés', icon: UtensilsCrossed, href: '#industries' },
  { label: 'Retail Packaging', icon: Package, href: '#industries' },
  { label: 'Events & Passes', icon: Ticket, href: '#industries' },
  { label: 'Business vCards', icon: ContactRound, href: '/pages' },
  { label: 'Print Studios', icon: Printer, href: '#studio' },
  { label: 'Guest Wi-Fi', icon: Wifi, href: '#tools' },
  { label: 'API & Webhooks', icon: Code2, href: '/docs' },
] as const;

/**
 * Quiet monochrome single-row proof & use-case anchor band immediately beneath
 * the Five Studios showcase — gives visitors an instant scannable map of real
 * production workloads without invented third-party logos.
 */
export default function UseCaseProofStrip() {
  return (
    <section
      aria-label="Production workloads powered by DynamicQR"
      className="w-full bg-[#EFF2EC] dark:bg-[#0B0F0C] py-7 sm:py-8 px-4 sm:px-6 lg:px-10 transition-colors duration-200"
    >
      <div className="max-w-[1280px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-4 lg:gap-8">
        <FluidReveal preset="fade" threshold={0.2}>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-[#11140F]/50 dark:text-white/45 whitespace-nowrap shrink-0">
            Built for
          </span>
        </FluidReveal>

        <div className="flex items-center gap-x-6 sm:gap-x-8 gap-y-3 overflow-x-auto lg:overflow-visible lg:flex-wrap lg:justify-end pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {VERTICALS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <FluidReveal key={item.label} preset="fade" delayMs={idx * 40} threshold={0.1}>
                <Link
                  href={item.href}
                  className="inline-flex items-center gap-2 text-[13px] font-medium text-[#11140F]/60 dark:text-white/55 hover:text-[#11140F] dark:hover:text-white transition-colors whitespace-nowrap shrink-0 group"
                >
                  <Icon className="w-3.5 h-3.5 text-[#11140F]/45 dark:text-white/40 group-hover:text-[#007A52] dark:group-hover:text-[#00E9A3] transition-colors shrink-0" />
                  <span>{item.label}</span>
                </Link>
              </FluidReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
