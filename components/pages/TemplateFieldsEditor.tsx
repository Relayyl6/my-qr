'use client';

import React, { useState } from 'react';
import { Plus, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { getTemplatePreview } from '@/lib/pages/templatePreviews';
import {
  getTemplateFieldConfig,
  type PageContactIcon,
  type PageContactRow,
  type PageContentItem,
  type PageCustomContent,
  type PageStatItem,
} from '@/lib/pages/templateContent';

export function TemplateFieldsEditor({
  templateId,
  value,
  onChange,
  compact = false,
}: {
  templateId?: string | null;
  value: PageCustomContent;
  onChange: (next: PageCustomContent) => void;
  compact?: boolean;
}) {
  const spec = getTemplatePreview(templateId || 'tpl_clean_links');
  const cfg = getTemplateFieldConfig(spec);
  const [socialsOpen, setSocialsOpen] = useState(
    Boolean(
      value.socials?.instagram ||
        value.socials?.whatsapp ||
        value.socials?.email ||
        value.socials?.website
    )
  );

  const contactRows = value.contactRows ?? [];
  const stats = value.stats ?? [];
  const items = value.items ?? [];
  const socials = value.socials ?? {};

  const updateContactRow = (idx: number, patch: Partial<PageContactRow>) => {
    const next = contactRows.map((row, i) => (i === idx ? { ...row, ...patch } : row));
    onChange({ ...value, contactRows: next });
  };

  const addContactRow = () => {
    onChange({
      ...value,
      contactRows: [...contactRows, { icon: 'phone', value: '' }],
    });
  };

  const removeContactRow = (idx: number) => {
    onChange({
      ...value,
      contactRows: contactRows.filter((_, i) => i !== idx),
    });
  };

  const updateStat = (idx: number, patch: Partial<PageStatItem>) => {
    const next = stats.map((st, i) => (i === idx ? { ...st, ...patch } : st));
    onChange({ ...value, stats: next });
  };

  const addStat = () => {
    onChange({
      ...value,
      stats: [...stats, { value: '', label: '' }],
    });
  };

  const removeStat = (idx: number) => {
    onChange({
      ...value,
      stats: stats.filter((_, i) => i !== idx),
    });
  };

  const updateItem = (idx: number, patch: Partial<PageContentItem>) => {
    const next = items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
    onChange({ ...value, items: next });
  };

  const addItem = () => {
    onChange({
      ...value,
      items: [
        ...items,
        {
          label: '',
          meta: cfg.isColorSwatchMeta ? '#1F6F50' : '',
          price: '',
          url: '',
        },
      ],
    });
  };

  const removeItem = (idx: number) => {
    onChange({
      ...value,
      items: items.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="space-y-3 pt-2 border-t border-border">
      {/* Identity Extras: Monogram & Badge/Spotlight heading */}
      <div className={`grid gap-2.5 ${cfg.showBadgeText ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2'}`}>
        <label className="block space-y-1 text-xs">
          <span className="font-medium">Emblem / Initials</span>
          <input
            maxLength={3}
            value={value.monogram ?? ''}
            onChange={(e) => onChange({ ...value, monogram: e.target.value.toUpperCase() })}
            placeholder={spec.monogram}
            className="w-full h-9 px-2.5 rounded-lg bg-surface-2 border border-border text-xs font-mono uppercase"
          />
        </label>

        {cfg.showBadgeText && (
          <label className="block space-y-1 text-xs sm:col-span-2">
            <span className="font-medium">{cfg.badgeLabel}</span>
            <input
              maxLength={48}
              value={value.badgeText ?? ''}
              onChange={(e) => onChange({ ...value, badgeText: e.target.value })}
              placeholder={cfg.badgePlaceholder}
              className="w-full h-9 px-2.5 rounded-lg bg-surface-2 border border-border text-xs"
            />
          </label>
        )}
      </div>

      {/* Secondary Action Button */}
      {cfg.showSecondaryCta && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="block space-y-1 text-xs">
            <span className="font-medium">Secondary button text</span>
            <input
              maxLength={80}
              value={value.secondaryCtaLabel ?? ''}
              onChange={(e) => onChange({ ...value, secondaryCtaLabel: e.target.value })}
              placeholder={spec.secondaryCta || 'Optional second action'}
              className="w-full h-9 px-2.5 rounded-lg bg-surface-2 border border-border text-xs"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium">Secondary button URL</span>
            <input
              type="url"
              value={value.secondaryCtaUrl ?? ''}
              onChange={(e) => onChange({ ...value, secondaryCtaUrl: e.target.value })}
              placeholder="https://…"
              className="w-full h-9 px-2.5 rounded-lg bg-surface-2 border border-border text-xs font-mono"
            />
          </label>
        </div>
      )}

      {/* Stats / Countdown Counters */}
      {cfg.showStats && (
        <div className="space-y-2 rounded-lg bg-surface-2/60 border border-border p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">{cfg.statsSectionTitle}</span>
            {stats.length < 4 && (
              <button
                type="button"
                onClick={addStat}
                className="h-7 px-2 rounded-md bg-surface-1 hover:bg-surface-3 border border-border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add</span>
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {stats.map((st, idx) => (
              <div key={idx} className="rounded-lg bg-surface-1 border border-border p-2 space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <input
                    value={st.value}
                    onChange={(e) => updateStat(idx, { value: e.target.value })}
                    placeholder="240K"
                    aria-label={`Metric ${idx + 1} value`}
                    className="w-full h-7 px-2 rounded bg-surface-2 border border-border text-xs font-mono font-bold"
                  />
                  {stats.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeStat(idx)}
                      aria-label={`Remove metric ${idx + 1}`}
                      className="p-1 text-muted-foreground hover:text-destructive cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <input
                  value={st.label}
                  onChange={(e) => updateStat(idx, { label: e.target.value })}
                  placeholder="Label"
                  aria-label={`Metric ${idx + 1} label`}
                  className="w-full h-7 px-2 rounded bg-surface-2 border border-border text-[11px]"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Contact Details Rows (Digital Cards, Real Estate, Clinic, Lounge, Grill) */}
      {cfg.showContactRows && (
        <div className="space-y-2 rounded-lg bg-surface-2/60 border border-border p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">Contact &amp; location details</span>
            {contactRows.length < 6 && (
              <button
                type="button"
                onClick={addContactRow}
                className="h-7 px-2 rounded-md bg-surface-1 hover:bg-surface-3 border border-border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add row</span>
              </button>
            )}
          </div>
          {contactRows.length === 0 ? (
            <p className="text-[11px] text-muted-foreground">Add phone, email, address, hours, or website.</p>
          ) : (
            <div className="space-y-1.5">
              {contactRows.map((row, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <select
                    value={row.icon}
                    onChange={(e) => updateContactRow(idx, { icon: e.target.value as PageContactIcon })}
                    aria-label={`Contact row ${idx + 1} type`}
                    className="h-8 rounded-lg bg-surface-1 border border-border px-2 text-[11px] shrink-0"
                  >
                    <option value="phone">Phone</option>
                    <option value="mail">Email</option>
                    <option value="pin">Location</option>
                    <option value="globe">Website</option>
                    <option value="clock">Hours</option>
                  </select>
                  <input
                    value={row.value}
                    onChange={(e) => updateContactRow(idx, { value: e.target.value })}
                    placeholder={
                      row.icon === 'phone'
                        ? '+234 800 000 0000'
                        : row.icon === 'mail'
                          ? 'hello@brand.com'
                          : row.icon === 'pin'
                            ? 'Victoria Island, Lagos'
                            : row.icon === 'clock'
                              ? 'Mon–Sat · 9 AM – 6 PM'
                              : 'yourbrand.com'
                    }
                    className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-surface-1 border border-border text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => removeContactRow(idx)}
                    aria-label={`Remove contact row ${idx + 1}`}
                    className="w-8 h-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 inline-flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Template Items (Menu items / Products / Links / Tracks / Gallery / Directory) */}
      {(cfg.showItems || items.length > 0) && (
        <div className="space-y-2 rounded-lg bg-surface-2/60 border border-border p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">
              {cfg.itemsSectionTitle} ({items.length})
            </span>
            {items.length < 12 && (
              <button
                type="button"
                onClick={addItem}
                className="h-7 px-2 rounded-md bg-surface-1 hover:bg-surface-3 border border-border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add item</span>
              </button>
            )}
          </div>

          <div className={`space-y-2 ${compact ? 'max-h-56 overflow-y-auto pr-1' : ''}`}>
            {items.map((it, idx) => (
              <div key={idx} className="rounded-lg bg-surface-1 border border-border p-2.5 space-y-2">
                <div className="flex items-center gap-1.5">
                  <input
                    value={it.label}
                    onChange={(e) => updateItem(idx, { label: e.target.value })}
                    placeholder={cfg.itemLabelPlaceholder}
                    className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-surface-2 border border-border text-xs font-medium"
                  />
                  {cfg.showItemPrice && (
                    <input
                      value={it.price || ''}
                      onChange={(e) => updateItem(idx, { price: e.target.value })}
                      placeholder={cfg.itemPricePlaceholder || 'Price'}
                      className="w-24 h-8 px-2 rounded-lg bg-surface-2 border border-border text-xs font-mono shrink-0"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    aria-label={`Remove item ${idx + 1}`}
                    className="w-8 h-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 inline-flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <div className="flex items-center gap-1.5">
                    {cfg.isColorSwatchMeta && (
                      <input
                        type="color"
                        value={it.meta?.startsWith('#') && it.meta.length === 7 ? it.meta : '#0F766E'}
                        onChange={(e) => updateItem(idx, { meta: e.target.value })}
                        aria-label={`Tile ${idx + 1} colour`}
                        className="w-7 h-7 rounded border border-border bg-transparent cursor-pointer shrink-0"
                      />
                    )}
                    <input
                      value={it.meta || ''}
                      onChange={(e) => updateItem(idx, { meta: e.target.value })}
                      placeholder={cfg.itemMetaPlaceholder}
                      className="flex-1 min-w-0 h-7 px-2 rounded-md bg-surface-2 border border-border text-[11px]"
                    />
                  </div>
                  {cfg.showItemUrl && (
                    <input
                      type="url"
                      value={it.url || ''}
                      onChange={(e) => updateItem(idx, { url: e.target.value })}
                      placeholder="Item link URL (optional)"
                      className="w-full h-7 px-2 rounded-md bg-surface-2 border border-border text-[11px] font-mono"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Optional Social & Messaging Links */}
      <div className="rounded-lg bg-surface-2/60 border border-border overflow-hidden">
        <button
          type="button"
          onClick={() => setSocialsOpen((v) => !v)}
          className="w-full px-3 py-2 flex items-center justify-between text-xs font-semibold cursor-pointer hover:bg-surface-2"
        >
          <span>Social &amp; direct links (optional)</span>
          {socialsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        {socialsOpen && (
          <div className="px-3 pb-3 pt-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="block space-y-1 text-[11px]">
              <span className="text-muted-foreground">Instagram handle or URL</span>
              <input
                value={socials.instagram || ''}
                onChange={(e) => onChange({ ...value, socials: { ...socials, instagram: e.target.value } })}
                placeholder="@yourbrand"
                className="w-full h-8 px-2.5 rounded-lg bg-surface-1 border border-border text-xs"
              />
            </label>
            <label className="block space-y-1 text-[11px]">
              <span className="text-muted-foreground">WhatsApp number</span>
              <input
                value={socials.whatsapp || ''}
                onChange={(e) => onChange({ ...value, socials: { ...socials, whatsapp: e.target.value } })}
                placeholder="+2348012345678"
                className="w-full h-8 px-2.5 rounded-lg bg-surface-1 border border-border text-xs font-mono"
              />
            </label>
            <label className="block space-y-1 text-[11px]">
              <span className="text-muted-foreground">Email address</span>
              <input
                type="email"
                value={socials.email || ''}
                onChange={(e) => onChange({ ...value, socials: { ...socials, email: e.target.value } })}
                placeholder="hello@brand.com"
                className="w-full h-8 px-2.5 rounded-lg bg-surface-1 border border-border text-xs"
              />
            </label>
            <label className="block space-y-1 text-[11px]">
              <span className="text-muted-foreground">Website URL</span>
              <input
                type="url"
                value={socials.website || ''}
                onChange={(e) => onChange({ ...value, socials: { ...socials, website: e.target.value } })}
                placeholder="https://yourbrand.com"
                className="w-full h-8 px-2.5 rounded-lg bg-surface-1 border border-border text-xs font-mono"
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
