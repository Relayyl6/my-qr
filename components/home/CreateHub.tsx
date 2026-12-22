'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Link2, QrCode, LayoutTemplate, Contact2, Wifi, ArrowRight } from 'lucide-react';

type CreateToolId = 'short_link' | 'qr_code' | 'page' | 'vcard' | 'wifi';

const CREATE_TOOLS: ReadonlyArray<{
  id: CreateToolId;
  label: string;
  placeholder: string;
  cta: string;
  href: string;
  icon: typeof Link2;
}> = [
  {
    id: 'short_link',
    label: 'Short link',
    placeholder: 'https://example.com/campaign',
    cta: 'Create short link',
    href: '/#workspace?section=links',
    icon: Link2,
  },
  {
    id: 'qr_code',
    label: 'QR code',
    placeholder: 'https://example.com/menu',
    cta: 'Generate QR code',
    href: '/#workspace?section=links',
    icon: QrCode,
  },
  {
    id: 'page',
    label: 'Page',
    placeholder: 'Pick from 50 templates (storefront, menu, bio, card)…',
    cta: 'Browse templates',
    href: '/pages/new',
    icon: LayoutTemplate,
  },
  {
    id: 'vcard',
    label: 'vCard',
    placeholder: 'Launch a shareable digital contact card…',
    cta: 'Create vCard',
    href: '/#workspace?section=vcard',
    icon: Contact2,
  },
  {
    id: 'wifi',
    label: 'Wi-Fi',
    placeholder: 'Instant guest Wi-Fi QR card…',
    cta: 'Create Wi-Fi QR',
    href: '/#workspace?section=wifi',
    icon: Wifi,
  },
];

const LAST_TOOL_KEY = 'dqr_last_create_tool';

/**
 * Workstream W1 / AC: Unified 5-Tool CreateHub with keyboard ArrowLeft/ArrowRight
 * segmented switcher, 44px mobile targets, and persistent last-tool memory.
 */
export function CreateHub({ onQuickCreateUrl }: { onQuickCreateUrl?: (url: string, tool: CreateToolId) => void }) {
  const router = useRouter();
  const [activeTool, setActiveTool] = useState<CreateToolId>(() => {
    if (typeof window === 'undefined') return 'short_link';
    const saved = window.localStorage.getItem(LAST_TOOL_KEY) as CreateToolId | null;
    return CREATE_TOOLS.some((t) => t.id === saved) ? (saved as CreateToolId) : 'short_link';
  });
  const [inputVal, setInputVal] = useState('');

  const current = CREATE_TOOLS.find((t) => t.id === activeTool) || CREATE_TOOLS[0];

  const selectTool = (id: CreateToolId) => {
    setActiveTool(id);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LAST_TOOL_KEY, id);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = CREATE_TOOLS.findIndex((t) => t.id === activeTool);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      selectTool(CREATE_TOOLS[(idx + 1) % CREATE_TOOLS.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      selectTool(CREATE_TOOLS[(idx - 1 + CREATE_TOOLS.length) % CREATE_TOOLS.length].id);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((activeTool === 'short_link' || activeTool === 'qr_code') && onQuickCreateUrl && inputVal.trim()) {
      onQuickCreateUrl(inputVal.trim(), activeTool);
      return;
    }
    router.push(current.href);
  };

  return (
    <section
      aria-label="Create Hub"
      className="rounded-3xl bg-surface-1 border border-border p-4 sm:p-6 space-y-4 shadow-elevation-1"
    >
      <div
        role="tablist"
        aria-label="Creation tools"
        onKeyDown={handleKeyDown}
        className="flex items-center gap-1.5 overflow-x-auto pb-1"
      >
        {CREATE_TOOLS.map((tool) => {
          const Icon = tool.icon;
          const active = tool.id === activeTool;
          return (
            <button
              key={tool.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => selectTool(tool.id)}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-brand text-brand-foreground'
                  : 'bg-surface-2 text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tool.label}</span>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          placeholder={current.placeholder}
          aria-label={current.label}
          className="flex-1 min-h-[48px] px-4 rounded-xl bg-surface-2 border border-border text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-brand"
        />
        <button
          type="submit"
          className="min-h-[48px] px-5 rounded-xl bg-brand text-brand-foreground text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
        >
          <span>{current.cta}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>
    </section>
  );
}

export default CreateHub;
