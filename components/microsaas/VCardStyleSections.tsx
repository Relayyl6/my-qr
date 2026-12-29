'use client';

import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import ImageUploadField from '@/components/ImageUploadField';
import type { ShowcaseItem } from '@/components/ShowcaseCardGrid';

const VCARD_THEMES = [
  { id: 'minimal_dark', label: 'Dark Mode', swatch: 'bg-[#090A09] border-white/20 text-white' },
  { id: 'executive_white', label: 'Light Mode', swatch: 'bg-[#FFFFFF] border-[#11140F]/20 text-[#11140F]' },
  { id: 'emerald_luxe', label: 'Emerald', swatch: 'bg-[#16291F] border-[#34D399]/40 text-white' },
  { id: 'oceanic_blue', label: 'Ocean', swatch: 'bg-[#0F1C2E] border-[#38BDF8]/40 text-white' },
  { id: 'sunset_glow', label: 'Sunset', swatch: 'bg-[#2D1B22] border-[#F43F5E]/40 text-white' },
];

export function VCardThemeSection({
  currentTheme,
  onSelect,
}: {
  currentTheme: string;
  onSelect: (themeId: string) => void;
}) {
  return (
    <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider">
          Card Appearance
        </span>
        <span className="text-[10.5px] font-mono text-[#11140F]/55 dark:text-white/50">
          Supports Light &amp; Dark
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {VCARD_THEMES.map((opt) => {
          const active = (currentTheme || 'minimal_dark') === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelect(opt.id)}
              className={`px-2.5 py-2 rounded-xl border text-[11.5px] font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                active
                  ? 'border-[#2F6B4F] dark:border-[#34D399] bg-[#2F6B4F]/10 dark:bg-[#34D399]/15 text-[#11140F] dark:text-white ring-1 ring-[#2F6B4F]/30 dark:ring-[#34D399]/40'
                  : 'border-[#11140F]/12 dark:border-white/12 bg-white dark:bg-[#14161F] text-[#11140F]/75 dark:text-white/75 hover:border-[#11140F]/25'
              }`}
            >
              <span className={`w-3.5 h-3.5 rounded-full border shrink-0 ${opt.swatch}`} />
              <span className="truncate">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function VCardShowcaseSection({
  formState,
  onUpdate,
}: {
  formState: {
    showcaseEnabled: boolean;
    showcaseTitle: string;
    showcaseItems: ShowcaseItem[];
  };
  onUpdate: (
    patch: Partial<{ showcaseEnabled: boolean; showcaseTitle: string; showcaseItems: ShowcaseItem[] }>
  ) => void;
}) {
  return (
    <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
            Optional Showcase Pop Cards ({formState.showcaseItems.length})
          </span>
          <span className="text-[10px] text-[#11140F]/55 dark:text-white/50 block">
            Highlight products, digital kits, services, or featured links as pop-up cards.
          </span>
        </div>
        <label className="relative inline-flex items-center cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={formState.showcaseEnabled}
            onChange={(e) => onUpdate({ showcaseEnabled: e.target.checked })}
            className="sr-only peer"
          />
          <div className="w-9 h-5 bg-black/15 dark:bg-white/15 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#34D399]" />
        </label>
      </div>

      {formState.showcaseEnabled && (
        <div className="space-y-3 p-3 rounded-2xl bg-[#F7F8F5] dark:bg-white/[0.02] border border-[#11140F]/10 dark:border-white/10">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <input
              type="text"
              value={formState.showcaseTitle}
              onChange={(e) => onUpdate({ showcaseTitle: e.target.value })}
              placeholder="Section Heading (e.g. Featured Store, Offerings)"
              className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
            />
            <button
              type="button"
              onClick={() =>
                onUpdate({
                  showcaseItems: [
                    ...formState.showcaseItems,
                    {
                      id: Date.now().toString(),
                      title: '',
                      subtitle: '',
                      price: '',
                      badge: '',
                      imageUrl: '',
                      description: '',
                      actionLabel: 'View Details',
                      actionUrl: '',
                    },
                  ],
                })
              }
              className="py-1.5 px-3 rounded-lg bg-emerald-600/10 dark:bg-emerald-400/10 text-emerald-700 dark:text-emerald-300 border border-emerald-600/20 text-xs font-semibold hover:bg-emerald-600/20 transition-all flex items-center justify-center gap-1 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Card</span>
            </button>
          </div>

          {formState.showcaseItems.map((item, idx) => (
            <div
              key={item.id || idx}
              className="p-3 rounded-xl bg-white dark:bg-[#14161F] border border-[#11140F]/10 dark:border-white/10 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-mono font-bold text-[#11140F]/50 dark:text-white/50">
                  Showcase Card {idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = [...formState.showcaseItems];
                    next.splice(idx, 1);
                    onUpdate({ showcaseItems: next });
                  }}
                  className="text-[#11140F]/40 dark:text-white/40 hover:text-red-500 p-1 cursor-pointer"
                  title="Remove Card"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={item.title}
                  onChange={(e) => {
                    const next = [...formState.showcaseItems];
                    next[idx] = { ...next[idx], title: e.target.value };
                    onUpdate({ showcaseItems: next });
                  }}
                  placeholder="Card Title (e.g. Brand Strategy Kit)"
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#1a1d26] text-[#11140F] dark:text-white font-semibold"
                />
                <input
                  type="text"
                  value={item.price || ''}
                  onChange={(e) => {
                    const next = [...formState.showcaseItems];
                    next[idx] = { ...next[idx], price: e.target.value };
                    onUpdate({ showcaseItems: next });
                  }}
                  placeholder="Price / Label (e.g. $49, Free, Inquiry)"
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#1a1d26] text-[#11140F] dark:text-white font-mono"
                />
                <input
                  type="text"
                  value={item.subtitle || ''}
                  onChange={(e) => {
                    const next = [...formState.showcaseItems];
                    next[idx] = { ...next[idx], subtitle: e.target.value };
                    onUpdate({ showcaseItems: next });
                  }}
                  placeholder="Short Tagline (e.g. Instant PDF + Vector SVG)"
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#1a1d26] text-[#11140F] dark:text-white"
                />
                <input
                  type="text"
                  value={item.badge || ''}
                  onChange={(e) => {
                    const next = [...formState.showcaseItems];
                    next[idx] = { ...next[idx], badge: e.target.value };
                    onUpdate({ showcaseItems: next });
                  }}
                  placeholder="Top Badge (e.g. 4.9 or NEW)"
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#1a1d26] text-[#11140F] dark:text-white"
                />
              </div>

              <input
                type="text"
                value={item.description || ''}
                onChange={(e) => {
                  const next = [...formState.showcaseItems];
                  next[idx] = { ...next[idx], description: e.target.value };
                  onUpdate({ showcaseItems: next });
                }}
                placeholder="Pop-up card full description..."
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#1a1d26] text-[#11140F] dark:text-white"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={item.actionLabel || ''}
                  onChange={(e) => {
                    const next = [...formState.showcaseItems];
                    next[idx] = { ...next[idx], actionLabel: e.target.value };
                    onUpdate({ showcaseItems: next });
                  }}
                  placeholder="Pop-Up Button (e.g. Buy Now / Open Link)"
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#1a1d26] text-[#11140F] dark:text-white"
                />
                <input
                  type="url"
                  value={item.actionUrl || ''}
                  onChange={(e) => {
                    const next = [...formState.showcaseItems];
                    next[idx] = { ...next[idx], actionUrl: e.target.value };
                    onUpdate({ showcaseItems: next });
                  }}
                  placeholder="Destination URL (https://...)"
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#1a1d26] text-[#11140F] dark:text-white font-mono"
                />
              </div>

              <ImageUploadField
                label={`Card Cover Image (${item.title || `Item ${idx + 1}`})`}
                value={item.imageUrl || ''}
                onChange={(url) => {
                  const next = [...formState.showcaseItems];
                  next[idx] = { ...next[idx], imageUrl: url };
                  onUpdate({ showcaseItems: next });
                }}
                variant="dish"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
