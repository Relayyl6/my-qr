'use client';

import React, { useEffect, useRef, useState } from 'react';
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
} from 'lucide-react';

export interface NewToolOption {
  id: string;
  section: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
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

interface NewToolDropdownProps {
  activeSection: string;
  onCreateTool: (section: string) => void;
  className?: string;
}

export default function NewToolDropdown({
  activeSection,
  onCreateTool,
  className = '',
}: NewToolDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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
  const orderedTools = React.useMemo(() => {
    const active = ALL_NEW_TOOLS.find((t) => t.section === activeSection);
    const rest = ALL_NEW_TOOLS.filter((t) => t.section !== activeSection);
    return active ? [active, ...rest] : ALL_NEW_TOOLS;
  }, [activeSection]);

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#09110D] text-[12.5px] font-semibold hover:bg-[#24553E] dark:hover:bg-[#2EC28A] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
      >
        <Plus className="w-4 h-4 shrink-0" />
        <span>New</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-[256px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#11140F]/12 dark:border-white/15 bg-white dark:bg-[#141714] shadow-2xl py-1.5 z-50"
        >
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
