'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  ChevronDown,
  Link2,
  Briefcase,
  Contact,
  Scissors,
  Wifi,
  Mail,
  Layers,
  Globe,
  Sparkles,
  ArrowRight,
  X,
  LayoutTemplate,
} from 'lucide-react';

export interface NewToolOption {
  id: string;
  section: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

export interface NewToolSuggestion {
  id: string;
  section: string;
  prompt: string;
  shortPrompt: string;
  ctaLabel: string;
}

const ALL_NEW_TOOLS: NewToolOption[] = [
  {
    id: 'links',
    section: 'links',
    label: 'QR Link',
    description: 'Dynamic URL & routing code',
    icon: Link2,
  },
  {
    id: 'menu',
    section: 'menu',
    label: 'Business Profile',
    description: 'Catalog, storefront or menu',
    icon: Briefcase,
  },
  {
    id: 'vcard',
    section: 'vcard',
    label: 'Digital vCard',
    description: 'Shareable contact card',
    icon: Contact,
  },
  {
    id: 'shortener',
    section: 'shortener',
    label: 'Smart Short Link',
    description: 'Short URL with UTM & passcodes',
    icon: Scissors,
  },
  {
    id: 'wifi',
    section: 'wifi',
    label: 'Wi-Fi QR',
    description: 'Instant guest network scan',
    icon: Wifi,
  },
  {
    id: 'mailing',
    section: 'mailing',
    label: 'Mailing List',
    description: 'Subscriber & broadcast campaign',
    icon: Mail,
  },
  {
    id: 'pages',
    section: 'pages',
    label: 'Landing Page',
    description: 'Pick from 50 mobile templates',
    icon: LayoutTemplate,
  },
  {
    id: 'bulk',
    section: 'bulk',
    label: 'Bulk Import',
    description: 'Generate multiple QR links',
    icon: Layers,
  },
  {
    id: 'domains',
    section: 'domains',
    label: 'Custom Domain',
    description: 'Connect branded domain host',
    icon: Globe,
  },
];

export const NEW_TOOL_SUGGESTIONS: NewToolSuggestion[] = [
  {
    id: 'suggest-menu',
    section: 'menu',
    prompt: 'Wanna create a business profile?',
    shortPrompt: 'Wanna create a business profile?',
    ctaLabel: 'Business Profile',
  },
  {
    id: 'suggest-vcard',
    section: 'vcard',
    prompt: 'You seem like the perfect fit for a virtual business card',
    shortPrompt: 'Perfect fit for a virtual business card',
    ctaLabel: 'Digital vCard',
  },
  {
    id: 'suggest-shortener',
    section: 'shortener',
    prompt: 'Got a long link? Turn it into a smart short link',
    shortPrompt: 'Spin up a smart short link?',
    ctaLabel: 'Short Link',
  },
  {
    id: 'suggest-pages',
    section: 'pages',
    prompt: 'Launch a mobile page from 50 templates in seconds',
    shortPrompt: 'Launch a page from 50 templates',
    ctaLabel: 'Create Page',
  },
  {
    id: 'suggest-wifi',
    section: 'wifi',
    prompt: 'Set up a one-scan guest Wi-Fi QR for visitors?',
    shortPrompt: 'Create a one-scan guest Wi-Fi QR?',
    ctaLabel: 'Wi-Fi QR',
  },
  {
    id: 'suggest-mailing',
    section: 'mailing',
    prompt: 'Ready to grow a mailing list straight from your flyers?',
    shortPrompt: 'Grow a mailing list from flyers?',
    ctaLabel: 'Mailing List',
  },
  {
    id: 'suggest-links',
    section: 'links',
    prompt: 'Need a dynamic QR you can redirect anytime?',
    shortPrompt: 'Need an editable dynamic QR?',
    ctaLabel: 'QR Link',
  },
];

const DISMISS_STORAGE_KEY = 'dqr_new_suggestions_dismissed';

interface NewToolDropdownProps {
  activeSection: string;
  onCreateTool: (section: string) => void;
  className?: string;
}

export function NewToolSuggestionStrip({
  activeSection,
  onCreateTool,
}: {
  activeSection: string;
  onCreateTool: (section: string) => void;
}) {
  const [idx, setIdx] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(DISMISS_STORAGE_KEY) === '1') {
        setDismissed(true);
      }
    } catch {}
  }, []);

  const suggestions = useMemo(() => {
    const filtered = NEW_TOOL_SUGGESTIONS.filter((s) => s.section !== activeSection);
    return filtered.length > 0 ? filtered : NEW_TOOL_SUGGESTIONS;
  }, [activeSection]);

  useEffect(() => {
    setIdx(0);
  }, [activeSection]);

  useEffect(() => {
    if (dismissed || suggestions.length <= 1) return;
    const timer = window.setInterval(() => {
      setIdx((prev) => (prev + 1) % suggestions.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [dismissed, suggestions.length]);

  if (dismissed || suggestions.length === 0) return null;
  const active = suggestions[idx % suggestions.length];

  return (
    <div
      key={active.id}
      className="md:hidden flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[#2F6B4F]/25 dark:border-[#34D399]/30 bg-[#2F6B4F]/[0.07] dark:bg-[#34D399]/[0.10] text-[#11140F] dark:text-[#EEF0EA] animate-in fade-in duration-300"
    >
      <button
        type="button"
        onClick={() => onCreateTool(active.section)}
        className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
      >
        <Sparkles className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#34D399] shrink-0 animate-pulse motion-reduce:animate-none" />
        <span className="text-[12px] font-medium truncate">{active.shortPrompt}</span>
        <ArrowRight className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#34D399] shrink-0 ml-auto" />
      </button>
      <button
        type="button"
        onClick={() => {
          setDismissed(true);
          try {
            sessionStorage.setItem(DISMISS_STORAGE_KEY, '1');
          } catch {}
        }}
        aria-label="Dismiss suggestion"
        className="p-1 rounded-full text-[#11140F]/45 dark:text-white/45 hover:text-[#11140F] dark:hover:text-white shrink-0 cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export default function NewToolDropdown({
  activeSection,
  onCreateTool,
  className = '',
}: NewToolDropdownProps) {
  const [open, setOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [suggestionIdx, setSuggestionIdx] = useState(0);
  const [hintDismissed, setHintDismissed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(DISMISS_STORAGE_KEY) === '1') {
        setHintDismissed(true);
      }
    } catch {}
  }, []);

  const suggestions = useMemo(() => {
    const filtered = NEW_TOOL_SUGGESTIONS.filter((s) => s.section !== activeSection);
    return filtered.length > 0 ? filtered : NEW_TOOL_SUGGESTIONS;
  }, [activeSection]);

  useEffect(() => {
    setSuggestionIdx(0);
  }, [activeSection]);

  useEffect(() => {
    if (open || paused || hintDismissed || suggestions.length <= 1) return;
    const timer = window.setInterval(() => {
      setSuggestionIdx((prev) => (prev + 1) % suggestions.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [open, paused, hintDismissed, suggestions.length]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  // Put the active tool first in the dropdown list
  const orderedTools = useMemo(() => {
    const active = ALL_NEW_TOOLS.find((t) => t.section === activeSection);
    const rest = ALL_NEW_TOOLS.filter((t) => t.section !== activeSection);
    return active ? [active, ...rest] : ALL_NEW_TOOLS;
  }, [activeSection]);

  const activeSuggestion = suggestions[suggestionIdx % suggestions.length] || NEW_TOOL_SUGGESTIONS[0];

  const handleDismissHint = (e: React.MouseEvent) => {
    e.stopPropagation();
    setHintDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_STORAGE_KEY, '1');
    } catch {}
  };

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`relative inline-flex items-center gap-2 max-w-full ${className}`}
    >
      {/* Conversational rotating suggestion bubble (tablet & desktop) */}
      {!hintDismissed && activeSuggestion && (
        <div
          key={activeSuggestion.id}
          className="hidden md:inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 min-h-[38px] max-w-[330px] lg:max-w-[390px] rounded-full border border-[#2F6B4F]/25 dark:border-[#34D399]/30 bg-[#2F6B4F]/[0.07] dark:bg-[#34D399]/[0.10] text-[#11140F] dark:text-[#EEF0EA] shadow-2xs animate-in fade-in duration-300"
        >
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onCreateTool(activeSuggestion.section);
            }}
            className="inline-flex items-center gap-1.5 min-w-0 text-left cursor-pointer group"
            title={activeSuggestion.prompt}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#34D399] shrink-0 animate-pulse motion-reduce:animate-none" />
            <span className="text-[12px] font-medium truncate group-hover:text-[#2F6B4F] dark:group-hover:text-[#34D399] transition-colors">
              {activeSuggestion.prompt}
            </span>
            <ArrowRight className="w-3 h-3 text-[#2F6B4F] dark:text-[#34D399] shrink-0 transition-transform group-hover:translate-x-0.5" />
          </button>
          <button
            type="button"
            onClick={handleDismissHint}
            aria-label="Dismiss suggestion"
            className="p-1 rounded-full text-[#11140F]/45 dark:text-white/45 hover:text-[#11140F] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Pulsating + New button */}
      <div className="relative inline-flex shrink-0">
        {!open && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -inset-1 rounded-2xl bg-[#2F6B4F]/30 dark:bg-[#34D399]/35 animate-ping motion-reduce:animate-none"
            style={{ animationDuration: '2.4s' }}
          />
        )}
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-haspopup="menu"
          className="relative inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#09110D] text-[12.5px] font-semibold hover:bg-[#24553E] dark:hover:bg-[#2EC28A] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-md shadow-[#2F6B4F]/25 dark:shadow-[#34D399]/20 ring-2 ring-[#2F6B4F]/25 dark:ring-[#34D399]/30"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>New</span>
          <ChevronDown
            className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-[276px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#11140F]/12 dark:border-white/15 bg-white dark:bg-[#141714] shadow-2xl py-1.5 z-50"
        >
          {/* Highlighted conversational suggestion inside dropdown (especially helpful on mobile) */}
          {activeSuggestion && (
            <div className="px-2 pt-1 pb-2 border-b border-[#11140F]/8 dark:border-white/10">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onCreateTool(activeSuggestion.section);
                }}
                className="w-full flex items-start gap-2.5 p-2.5 rounded-xl bg-[#2F6B4F]/[0.08] dark:bg-[#34D399]/[0.12] hover:bg-[#2F6B4F]/[0.14] dark:hover:bg-[#34D399]/[0.18] text-left transition-colors cursor-pointer"
              >
                <span className="w-7 h-7 rounded-lg bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#09110D] flex items-center justify-center shrink-0 mt-0.5">
                  <Sparkles className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-mono uppercase tracking-wider font-bold text-[#2F6B4F] dark:text-[#34D399]">
                    Suggested for you
                  </div>
                  <div className="text-[12px] font-semibold text-[#11140F] dark:text-white leading-snug mt-0.5">
                    {activeSuggestion.prompt}
                  </div>
                </div>
              </button>
            </div>
          )}

          <div className="px-3 py-1.5 text-[10.5px] font-mono uppercase tracking-wider text-[#11140F]/45 dark:text-white/45">
            Create New
          </div>
          <div className="max-h-[340px] overflow-y-auto px-1.5 space-y-0.5">
            {orderedTools.map((tool, index) => {
              const Icon = tool.icon;
              const isCurrent = tool.section === activeSection;
              return (
                <button
                  key={tool.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onCreateTool(tool.section);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 min-h-[44px] rounded-xl text-left transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[#2F6B4F]/10 dark:bg-[#34D399]/15 text-[#2F6B4F] dark:text-[#34D399]'
                      : 'text-[#11140F] dark:text-white hover:bg-[#11140F]/[0.04] dark:hover:bg-white/[0.06]'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isCurrent
                        ? 'bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#09110D]'
                        : 'bg-[#11140F]/[0.05] dark:bg-white/[0.07] text-[#11140F]/70 dark:text-white/75'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[12.5px] font-semibold truncate">{tool.label}</span>
                      {index === 0 && isCurrent && (
                        <span className="text-[9.5px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#2F6B4F]/15 dark:bg-[#34D399]/20 text-[#2F6B4F] dark:text-[#34D399] shrink-0">
                          Here
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#11140F]/55 dark:text-white/55 truncate">
                      {tool.description}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
