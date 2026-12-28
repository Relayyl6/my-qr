'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import {
  Store,
  Contact,
  Mail,
  Link2,
  Wifi,
  LayoutTemplate,
  ArrowRight,
  Plus,
} from 'lucide-react';
import { playAudioClick } from '@/lib/theme';
import { FluidReveal } from '@/components/motion/FluidReveal';

export type PlatformToolId = 'storefront' | 'vcard' | 'mailing' | 'shortener' | 'wifi' | 'pages';

interface PlatformTool {
  id: PlatformToolId;
  name: string;
  shortDesc: string;
  ctaLabel: string;
  href: string;
  icon: typeof Store;
  screenshot: string;
  screenshotAlt: string;
}

const PLATFORM_TOOLS: PlatformTool[] = [
  {
    id: 'storefront',
    name: 'Storefronts & Menus',
    shortDesc: 'Live catalogs, cart & wishlist drawer, WhatsApp checkout and order tracking.',
    ctaLabel: 'Explore storefronts',
    href: '/#workspace?section=menu',
    icon: Store,
    screenshot: '/images/tool-storefront.jpg',
    screenshotAlt: 'Live digital storefront powered by DynamicQR',
  },
  {
    id: 'vcard',
    name: 'vCards & Bio Hubs',
    shortDesc: 'One-tap contact save, WhatsApp & social dock, and spam-hardened lead forms.',
    ctaLabel: 'Explore vCards',
    href: '/#workspace?section=vcard',
    icon: Contact,
    screenshot: '/images/tool-vcard.jpg',
    screenshotAlt: 'Executive digital vCard powered by DynamicQR',
  },
  {
    id: 'mailing',
    name: 'Mailing Lists',
    shortDesc: 'Turn QR scans into double opt-in subscribers and send block-built broadcasts.',
    ctaLabel: 'Explore mailing lists',
    href: '/#workspace?section=mailing',
    icon: Mail,
    screenshot: '/images/tool-mailing.png',
    screenshotAlt: 'QR subscriber opt-in page powered by DynamicQR',
  },
  {
    id: 'shortener',
    name: 'Smart Short Links',
    shortDesc: 'Branded short links with UTM tagging, device OS routing and live metrics.',
    ctaLabel: 'Explore short links',
    href: '/#workspace?section=shortener',
    icon: Link2,
    screenshot: '/images/tool-shortener.png',
    screenshotAlt: 'Smart link shortener workspace view',
  },
  {
    id: 'wifi',
    name: 'Guest Wi-Fi QR',
    shortDesc: 'One-scan WPA2/WPA3 camera join cards and printable tabletop tent sheets.',
    ctaLabel: 'Explore Guest Wi-Fi',
    href: '/#workspace?section=wifi',
    icon: Wifi,
    screenshot: '/images/tool-wifi.png',
    screenshotAlt: 'Instant guest Wi-Fi QR access card',
  },
  {
    id: 'pages',
    name: 'Visual Page Builder',
    shortDesc: 'Prompt and visually refine hosted landing pages behind any dynamic QR code.',
    ctaLabel: 'Explore Page Builder',
    href: '/pages',
    icon: LayoutTemplate,
    screenshot: '/images/tool-visual-builder.jpg',
    screenshotAlt: 'Visual Page Builder editor with layers and live preview',
  },
];

interface PlatformToolsSectionProps {
  onOpenWorkspace: () => void;
}

/**
 * Workstream I:
 * - Desktop (>= lg): Hover + click expanding-panel gallery.
 * - Mobile (< lg): Sticky center-locked scroll stage where only one card is open at a time;
 *   scrolling down or back up advances/reverses the active card smoothly, and tapping any
 *   card immediately opens it and syncs the scroll runway.
 */
export default function PlatformToolsSection({ onOpenWorkspace }: PlatformToolsSectionProps) {
  const [activeId, setActiveId] = useState<PlatformToolId>('storefront');
  const activeIdRef = useRef<PlatformToolId>('storefront');
  const ignoreScrollUntilRef = useRef<number>(0);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mobileTrackRef = useRef<HTMLDivElement | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  // Scrub active mobile card directly from scroll progress through the sticky runway
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number | null = null;

    const syncFromScroll = () => {
      rafId = null;
      if (window.innerWidth >= 1024) return;
      if (Date.now() < ignoreScrollUntilRef.current) return;

      const track = mobileTrackRef.current;
      if (!track) return;

      const rect = track.getBoundingClientRect();
      const vh = window.innerHeight;
      const scrollable = Math.max(1, rect.height - vh);
      // Only actively scrub once the sticky stage has engaged
      if (rect.top > 0 || rect.bottom < vh) {
        if (rect.top > 0 && activeIdRef.current !== PLATFORM_TOOLS[0].id) {
          activeIdRef.current = PLATFORM_TOOLS[0].id;
          startTransition(() => setActiveId(PLATFORM_TOOLS[0].id));
        } else if (rect.bottom < vh && activeIdRef.current !== PLATFORM_TOOLS[PLATFORM_TOOLS.length - 1].id) {
          const lastId = PLATFORM_TOOLS[PLATFORM_TOOLS.length - 1].id;
          activeIdRef.current = lastId;
          startTransition(() => setActiveId(lastId));
        }
        return;
      }

      const progress = Math.min(0.9999, Math.max(0, -rect.top / scrollable));
      const nextIdx = Math.min(
        PLATFORM_TOOLS.length - 1,
        Math.max(0, Math.floor(progress * PLATFORM_TOOLS.length))
      );
      const nextId = PLATFORM_TOOLS[nextIdx].id;

      if (nextId !== activeIdRef.current) {
        activeIdRef.current = nextId;
        startTransition(() => setActiveId(nextId));
      }
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(syncFromScroll);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    };
  }, []);

  const hoverDesktopTool = (id: PlatformToolId) => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = setTimeout(() => {
      startTransition(() => setActiveId(id));
    }, 65);
  };

  const cancelHoverDesktopTool = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  };

  const selectTool = (id: PlatformToolId) => {
    playAudioClick();
    activeIdRef.current = id;
    startTransition(() => setActiveId(id));
  };

  const selectMobileTool = (id: PlatformToolId, idx: number, scrollTarget?: HTMLElement | null) => {
    playAudioClick();
    activeIdRef.current = id;
    ignoreScrollUntilRef.current = Date.now() + 650;
    startTransition(() => setActiveId(id));

    // Align scroll runway to the tapped card's slice so continued scrolling starts from here
    const track = mobileTrackRef.current;
    if (track && typeof window !== 'undefined' && window.innerWidth < 1024) {
      const rect = track.getBoundingClientRect();
      const trackTop = window.scrollY + rect.top;
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      const targetProgress = (idx + 0.5) / PLATFORM_TOOLS.length;
      const targetY = trackTop + targetProgress * scrollable;
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    } else if (scrollTarget) {
      window.requestAnimationFrame(() => {
        scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = (idx + 1) % PLATFORM_TOOLS.length;
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        selectMobileTool(PLATFORM_TOOLS[nextIdx].id, nextIdx);
      } else {
        selectTool(PLATFORM_TOOLS[nextIdx].id);
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIdx = (idx - 1 + PLATFORM_TOOLS.length) % PLATFORM_TOOLS.length;
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        selectMobileTool(PLATFORM_TOOLS[prevIdx].id, prevIdx);
      } else {
        selectTool(PLATFORM_TOOLS[prevIdx].id);
      }
    } else if (e.key === 'Home') {
      e.preventDefault();
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        selectMobileTool(PLATFORM_TOOLS[0].id, 0);
      } else {
        selectTool(PLATFORM_TOOLS[0].id);
      }
    } else if (e.key === 'End') {
      e.preventDefault();
      const last = PLATFORM_TOOLS.length - 1;
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        selectMobileTool(PLATFORM_TOOLS[last].id, last);
      } else {
        selectTool(PLATFORM_TOOLS[last].id);
      }
    }
  };

  const activeIdx = Math.max(0, PLATFORM_TOOLS.findIndex((t) => t.id === activeId));

  return (
    <section
      id="tools"
      className="py-8 lg:py-12 px-4 sm:px-6 md:px-10 max-w-[1380px] mx-auto font-sans"
    >
      {/* Desktop Header + Expanding-Panel Gallery (>= lg) */}
      <div className="hidden lg:block space-y-8">
        <FluidReveal preset="blurRise" threshold={0.15} className="max-w-3xl space-y-2.5">
          <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-[0.14em] text-brand">
            <span className="text-foreground/35">02</span>
            <span aria-hidden="true" className="text-foreground/25">/</span>
            <span>Complete Platform Suite</span>
          </div>
          <h2 className="text-[clamp(1.75rem,1.2rem+2.2vw,2.5rem)] font-bold tracking-tight leading-[1.08] text-foreground">
            Every workflow, built natively.{' '}
            <span className="text-foreground/45 font-semibold">
              Storefronts, vCards, menus, mail &amp; Wi-Fi.
            </span>
          </h2>
        </FluidReveal>

        <FluidReveal preset="curtainReveal" delayMs={100} threshold={0.12}>
        <div className="flex gap-3 h-[460px]" role="region" aria-label="Platform suite gallery">
          {PLATFORM_TOOLS.map((tool, idx) => {
            const Icon = tool.icon;
            const active = tool.id === activeId;
            return (
              <div
                key={tool.id}
                onMouseEnter={() => hoverDesktopTool(tool.id)}
                onMouseLeave={cancelHoverDesktopTool}
                className={`relative rounded-3xl overflow-hidden border border-border bg-surface-1 transition-[flex-grow] duration-300 ease-out ${
                  active ? 'flex-[5]' : 'flex-[0.9] hover:flex-[1.1]'
                }`}
              >
                <img
                  src={tool.screenshot}
                  alt={tool.screenshotAlt}
                  width={1200}
                  height={760}
                  loading="eager"
                  decoding="async"
                  className={`absolute inset-0 w-full h-full object-cover object-top transition-opacity duration-300 ${
                    active ? 'opacity-100' : 'opacity-25'
                  }`}
                />
                <div
                  className={`absolute inset-0 transition-opacity duration-300 ${
                    active
                      ? 'bg-gradient-to-t from-background via-background/90 via-[38%] to-transparent'
                      : 'bg-gradient-to-t from-background/95 via-background/60 to-background/25'
                  }`}
                />

                {active ? (
                  <div
                    id={`panel-${tool.id}`}
                    role="region"
                    aria-label={tool.name}
                    className="relative z-10 h-full p-7 flex flex-col justify-end gap-3"
                  >
                    <div className="space-y-3 max-w-md rounded-2xl bg-background/80 dark:bg-background/65 backdrop-blur-sm border border-border/70 p-4 shadow-xs">
                      <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-brand">
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tool.name}</span>
                      </div>
                      <p className="text-[14.5px] text-foreground leading-relaxed">
                        {tool.shortDesc}
                      </p>
                      <a
                        href={tool.href}
                        onClick={(e) => {
                          if (typeof window !== 'undefined' && tool.href.startsWith('/#workspace')) {
                            e.preventDefault();
                            window.location.hash = tool.href.slice(2);
                            onOpenWorkspace();
                          }
                        }}
                        className="self-start min-h-[40px] px-5 rounded-full bg-brand text-brand-foreground text-[13px] font-semibold inline-flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
                      >
                        <span>{tool.ctaLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-expanded={false}
                    aria-controls={`panel-${tool.id}`}
                    onClick={() => selectTool(tool.id)}
                    onKeyDown={(e) => handleKeyDown(e, idx)}
                    className="relative z-10 w-full h-full p-4 flex flex-col items-center justify-between text-foreground cursor-pointer"
                  >
                    <span className="w-9 h-9 rounded-full bg-surface-2/80 border border-border flex items-center justify-center">
                      <Plus className="w-4 h-4" />
                    </span>
                    <span
                      className="text-xs font-semibold tracking-tight whitespace-nowrap"
                      style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                    >
                      {tool.name}
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
        </FluidReveal>
      </div>

      {/* Mobile & Tablet Sticky Center-Locked Scroll Stage (< lg) */}
      <div
        ref={mobileTrackRef}
        className="lg:hidden relative"
        style={{ height: `${PLATFORM_TOOLS.length * 72}svh` }}
      >
        <div className="sticky top-0 h-[100svh] flex flex-col justify-center gap-3 py-3">
          <div className="flex items-end justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[10.5px] font-mono font-semibold uppercase tracking-wider text-brand">
                <span>Complete Platform Suite</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight leading-tight text-foreground">
                Every workflow, built natively.
              </h2>
            </div>
            <span className="shrink-0 px-2 py-0.5 rounded-full bg-surface-1 border border-border text-[10.5px] font-mono text-muted-foreground">
              {activeIdx + 1} / {PLATFORM_TOOLS.length}
            </span>
          </div>

          <div className="space-y-1.5">
            {PLATFORM_TOOLS.map((tool, idx) => {
              const Icon = tool.icon;
              const active = tool.id === activeId;
              return (
                <div
                  key={tool.id}
                  className={`rounded-2xl border bg-surface-1 overflow-hidden transition-colors duration-200 ${
                    active ? 'border-brand/45 shadow-md' : 'border-border'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={active}
                    aria-controls={`mobile-panel-${tool.id}`}
                    onClick={(e) => selectMobileTool(tool.id, idx, e.currentTarget.parentElement)}
                    onKeyDown={(e) => handleKeyDown(e, idx)}
                    className="w-full min-h-[48px] px-3 py-2 flex items-center justify-between gap-2.5 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={tool.screenshot}
                        alt=""
                        width={36}
                        height={36}
                        loading="eager"
                        decoding="async"
                        aria-hidden="true"
                        className="w-8 h-8 rounded-lg object-cover object-top shrink-0 border border-border"
                      />
                      <span className="text-xs sm:text-sm font-semibold text-foreground flex items-center gap-1.5 truncate">
                        <Icon className="w-3.5 h-3.5 text-brand shrink-0" />
                        <span className="truncate">{tool.name}</span>
                      </span>
                    </div>
                    <Plus
                      className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform duration-200 ${
                        active ? 'rotate-45 text-brand' : ''
                      }`}
                    />
                  </button>

                  <div
                    id={`mobile-panel-${tool.id}`}
                    role="region"
                    className={`grid transition-[grid-template-rows] duration-250 ease-out motion-reduce:transition-none ${
                      active ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="px-3 pb-3 space-y-2.5">
                        <img
                          src={tool.screenshot}
                          alt={tool.screenshotAlt}
                          width={960}
                          height={540}
                          loading="eager"
                          decoding="async"
                          className="w-full aspect-[16/9] max-h-[165px] object-cover object-top rounded-xl border border-border"
                        />
                        <p className="text-xs text-muted-foreground leading-relaxed">{tool.shortDesc}</p>
                        <a
                          href={tool.href}
                          onClick={(e) => {
                            if (typeof window !== 'undefined' && tool.href.startsWith('/#workspace')) {
                              e.preventDefault();
                              window.location.hash = tool.href.slice(2);
                              onOpenWorkspace();
                            }
                          }}
                          className="h-9 px-4 rounded-full bg-brand text-brand-foreground text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>{tool.ctaLabel}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
