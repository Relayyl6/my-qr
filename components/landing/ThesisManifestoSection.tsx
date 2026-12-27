'use client';

import { FluidReveal } from '@/components/motion/FluidReveal';

const PLATFORM_PILLARS = [
  {
    value: '< 10 ms',
    label: 'Edge HTTP 307 redirects',
  },
  {
    value: '300 DPI',
    label: 'Print-safe PNG & vector SVG',
  },
  {
    value: 'Forever',
    label: 'Printed /id/ codes never expire',
  },
] as const;

/**
 * Calm editorial thesis band with soft emerald highlight marks and a hairline-separated
 * engineering pillar trio — anchors the narrative between live tool demos and social proof.
 */
export default function ThesisManifestoSection() {
  return (
    <section
      aria-label="DynamicQR architecture thesis"
      className="w-full bg-[#EDF3EE] dark:bg-[#0B120E] py-14 sm:py-20 px-4 sm:px-6 lg:px-10 transition-colors duration-200 font-sans"
    >
      <div className="max-w-[1160px] mx-auto space-y-12 sm:space-y-14">
        <FluidReveal preset="blurRise" threshold={0.18}>
          <p
            className="text-[clamp(1.65rem,1.1rem+2.5vw,2.75rem)] font-medium tracking-[-0.028em] leading-[1.2] text-[#11140F] dark:text-[#EEF0EA] max-w-[28ch]"
            style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
          >
            Campaigns change every week, yet the fundamentals never move:{' '}
            <mark className="bg-[#00E9A3]/35 dark:bg-[#00E9A3]/20 text-[#071A12] dark:text-[#7EF5CE] px-1.5 py-0.5 rounded-[5px] box-decoration-clone">
              one permanent code,
            </mark>{' '}
            <mark className="bg-[#00E9A3]/35 dark:bg-[#00E9A3]/20 text-[#071A12] dark:text-[#7EF5CE] px-1.5 py-0.5 rounded-[5px] box-decoration-clone">
              adaptive edge routing,
            </mark>{' '}
            and{' '}
            <mark className="bg-[#00E9A3]/35 dark:bg-[#00E9A3]/20 text-[#071A12] dark:text-[#7EF5CE] px-1.5 py-0.5 rounded-[5px] box-decoration-clone">
              live ownership
            </mark>{' '}
            of every scan.
          </p>
        </FluidReveal>

        <div className="grid grid-cols-3 border-t border-[#11140F]/10 dark:border-white/10 pt-6 sm:pt-10 gap-0">
          {PLATFORM_PILLARS.map((pillar, idx) => (
            <FluidReveal
              key={pillar.value}
              preset="fade"
              delayMs={idx * 90}
              threshold={0.15}
              className={
                idx > 0
                  ? 'border-l border-[#11140F]/10 dark:border-white/10 pl-3 sm:pl-8 pr-1 sm:pr-4'
                  : 'pr-2 sm:pr-8'
              }
            >
              <div className="space-y-1 sm:space-y-1.5">
                <div
                  className="text-lg min-[400px]:text-xl sm:text-4xl lg:text-[42px] font-bold tracking-[-0.03em] text-[#11140F] dark:text-white leading-none tabular-nums whitespace-nowrap"
                  style={{ fontFamily: 'var(--font-display), var(--font-inter), system-ui, sans-serif' }}
                >
                  {pillar.value}
                </div>
                <p className="text-[10.5px] sm:text-[13px] font-medium text-[#11140F]/60 dark:text-white/55 leading-snug">
                  {pillar.label}
                </p>
              </div>
            </FluidReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
