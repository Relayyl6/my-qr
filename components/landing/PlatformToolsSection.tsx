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
  Sparkles,
} from 'lucide-react';
import { playAudioClick } from '@/lib/theme';

export type PlatformToolId = 'storefront' | 'vcard' | 'mailing' | 'shortener' | 'wifi' | 'pages';

interface PlatformTool {
  id: PlatformToolId;
  name: string;
  shortDesc: string;
  ctaLabel: string;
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
    icon: Store,
    screenshot: '/images/tool-storefront.jpg',
    screenshotAlt: 'Live digital storefront powered by DynamicQR',
  },
  {
    id: 'vcard',
    name: 'vCards & Bio Hubs',
    shortDesc: 'One-tap contact save, WhatsApp & social dock, and spam-hardened lead forms.',
    ctaLabel: 'Explore vCards',
    icon: Contact,
    screenshot: '/images/tool-vcard.jpg',
    screenshotAlt: 'Executive digital vCard powered by DynamicQR',
  },
  {
    id: 'mailing',
    name: 'Mailing Lists',
    shortDesc: 'Turn QR scans into double opt-in subscribers and send block-built broadcasts.',
    ctaLabel: 'Explore mailing lists',
    icon: Mail,
    screenshot: '/images/tool-mailing.png',
    screenshotAlt: 'QR subscriber opt-in page powered by DynamicQR',
  },
  {
    id: 'shortener',
    name: 'Smart Short Links',
    shortDesc: 'Branded short links with UTM tagging, device OS routing and live metrics.',
    ctaLabel: 'Explore short links',
    icon: Link2,
    screenshot: '/images/tool-shortener.png',
    screenshotAlt: 'Smart link shortener workspace view',
  },
  {
    id: 'wifi',
    name: 'Guest Wi-Fi QR',
    shortDesc: 'One-scan WPA2/WPA3 camera join cards and printable tabletop tent sheets.',
    ctaLabel: 'Explore Guest Wi-Fi',
    icon: Wifi,
    screenshot: '/images/tool-wifi.png',
    screenshotAlt: 'Instant guest Wi-Fi QR access card',
  },
  {
    id: 'pages',
    name: 'Visual Page Builder',
    shortDesc: 'Prompt and visually refine hosted landing pages behind any dynamic QR code.',
    ctaLabel: 'Explore Page Builder',
    icon: LayoutTemplate,
    screenshot: '/images/tool-visual-builder.jpg',
    screenshotAlt: 'Visual Page Builder editor with layers and live preview',
  },
];

interface PlatformToolsSectionProps {
  onOpenWorkspace: () => void;
}

/**
 * Workstream I: Expanding-Panel Gallery (Desktop) + `grid-template-rows` Accordion (Mobile).
 * Uses semantic tokens only, lazy imagery, Arrow/Home/End keyboard navigation, and zero competitor terms.
 */
export default function PlatformToolsSection({ onOpenWorkspace }: PlatformToolsSectionProps) {
  const [activeId, setActiveId] = useState<PlatformToolId>('storefront');
  const [mobileOpenIds, setMobileOpenIds] = useState<PlatformToolId[]>(['storefront']);
  const manuallyClosedRef = useRef<Set<PlatformToolId>>(new Set());
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mobileCardRefs = useRef<Record<PlatformToolId, HTMLDivElement | null>>({
    storefront: null,
    vcard: null,
    mailing: null,
    shortener: null,
    wifi: null,
    pages: null,
  });
  const [, startTransition] = useTransition();

  // Auto-unfold mobile tool cards smoothly as the user scrolls down through them,
  // while respecting any card the user manually closed or toggled.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const toOpen: PlatformToolId[] = [];
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = entry.target.getAttribute('data-tool-id') as PlatformToolId | null;
          if (!id || manuallyClosedRef.current.has(id)) continue;
          toOpen.push(id);
        }
        if (toOpen.length > 0) {
          startTransition(() => {
            setMobileOpenIds((prev) => {
              let changed = false;
              const next = [...prev];
              for (const id of toOpen) {
                if (!next.includes(id)) {
                  next.push(id);
                  changed = true;
                }
              }
              return changed ? next : prev;
            });
          });
        }
      },
      {
        rootMargin: '0px 0px -18% 0px',
        threshold: 0.25,
      }
    );

    for (const tool of PLATFORM_TOOLS) {
      const node = mobileCardRefs.current[tool.id];
      if (node) observer.observe(node);
    }

    return () => {
      observer.disconnect();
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
    startTransition(() => {
      setActiveId(id);
      manuallyClosedRef.current.delete(id);
      setMobileOpenIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    });
  };

  const toggleMobileTool = (id: PlatformToolId, scrollTarget?: HTMLElement | null) => {
    playAudioClick();
    startTransition(() => {
      setActiveId(id);
      setMobileOpenIds((prev) => {
        const isCurrentlyOpen = prev.includes(id);
        if (isCurrentlyOpen) {
          manuallyClosedRef.current.add(id);
          return prev.filter((item) => item !== id);
        }
        manuallyClosedRef.current.delete(id);
        return [...prev, id];
      });
    });
    if (scrollTarget && typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.requestAnimationFrame(() => {
        scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      selectTool(PLATFORM_TOOLS[(idx + 1) % PLATFORM_TOOLS.length].id);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      selectTool(PLATFORM_TOOLS[(idx - 1 + PLATFORM_TOOLS.length) % PLATFORM_TOOLS.length].id);
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectTool(PLATFORM_TOOLS[0].id);
    } else if (e.key === 'End') {
      e.preventDefault();
      selectTool(PLATFORM_TOOLS[PLATFORM_TOOLS.length - 1].id);
    }
  };

  return (
    <section
      id="tools"
      className="py-16 lg:py-24 px-4 sm:px-6 md:px-10 max-w-[1380px] mx-auto border-t border-border font-sans space-y-8"
    >
      <div className="max-w-2xl space-y-2.5">
        <div className="inline-flex items-center gap-2 text-[11.5px] font-mono font-semibold uppercase tracking-wider text-brand">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Complete Platform Suite</span>
        </div>
        <h2 className="text-[clamp(1.75rem,1.2rem+2.2vw,2.5rem)] font-bold tracking-tight leading-[1.08] text-foreground">
          Every physical-to-digital workflow, built natively.
        </h2>
      </div>

      {/* Desktop Expanding-Panel Gallery (>= lg) */}
      <div className="hidden lg:flex gap-3 h-[460px]" role="region" aria-label="Platform suite gallery">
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
                loading="lazy"
                className={`absolute inset-0 w-full h-full object-cover object-top transition-opacity duration-300 ${
                  active ? 'opacity-100' : 'opacity-25'
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-background/95 via-background/45 to-background/10" />

              {active ? (
                <div
                  id={`panel-${tool.id}`}
                  role="region"
                  aria-label={tool.name}
                  className="relative z-10 h-full p-7 flex flex-col justify-end gap-3"
                >
                  <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-brand">
                    <Icon className="w-4 h-4" />
                    <span>{tool.name}</span>
                  </div>
                  <p className="text-base text-foreground max-w-md leading-relaxed">
                    {tool.shortDesc}
                  </p>
                  <button
                    type="button"
                    onClick={onOpenWorkspace}
                    className="self-start min-h-[44px] px-5 rounded-full bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <span>{tool.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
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

      {/* Mobile & Tablet Scroll-Progressive Accordion (< lg) */}
      <div className="lg:hidden space-y-2.5">
        {PLATFORM_TOOLS.map((tool, idx) => {
          const Icon = tool.icon;
          const active = mobileOpenIds.includes(tool.id);
          return (
            <div
              key={tool.id}
              data-tool-id={tool.id}
              ref={(el) => {
                mobileCardRefs.current[tool.id] = el;
              }}
              className="rounded-2xl border border-border bg-surface-1 overflow-hidden"
            >
              <button
                type="button"
                aria-expanded={active}
                aria-controls={`mobile-panel-${tool.id}`}
                onClick={(e) => toggleMobileTool(tool.id, e.currentTarget.parentElement)}
                onKeyDown={(e) => handleKeyDown(e, idx)}
                className="w-full min-h-[60px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={tool.screenshot}
                    alt=""
                    width={44}
                    height={44}
                    loading="lazy"
                    aria-hidden="true"
                    className="w-11 h-11 rounded-xl object-cover object-top shrink-0 border border-border"
                  />
                  <div className="min-w-0">
                    <span className="text-sm font-semibold text-foreground flex items-center gap-1.5 truncate">
                      <Icon className="w-3.5 h-3.5 text-brand shrink-0" />
                      <span className="truncate">{tool.name}</span>
                    </span>
                  </div>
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
                className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${
                  active ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="px-3.5 pb-4 space-y-3">
                    <img
                      src={tool.screenshot}
                      alt={tool.screenshotAlt}
                      width={960}
                      height={540}
                      loading="lazy"
                      className="w-full aspect-video object-cover object-top rounded-xl border border-border"
                    />
                    <p className="text-sm text-muted-foreground leading-relaxed">{tool.shortDesc}</p>
                    <button
                      type="button"
                      onClick={onOpenWorkspace}
                      className="min-h-[44px] px-4 rounded-full bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>{tool.ctaLabel}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
