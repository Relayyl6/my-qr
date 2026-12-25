'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Link2,
  QrCode,
  LayoutTemplate,
  Contact2,
  Wifi,
  ArrowRight,
  Loader2,
  AlertCircle,
  BarChart3,
} from 'lucide-react';

type LaunchToolId = 'short_link' | 'qr_code' | 'page' | 'vcard' | 'wifi';

const LAUNCH_TOOLS: ReadonlyArray<{
  id: LaunchToolId;
  label: string;
  inputLabel: string;
  placeholder: string;
  cta: string;
  helper: string;
  icon: typeof Link2;
}> = [
  {
    id: 'short_link',
    label: 'Short link',
    inputLabel: 'Destination URL for short link',
    placeholder: 'Paste a URL like example.com/campaign',
    cta: 'Create short link',
    helper: 'Creates a live trackable short URL and opens its routing, QR & analytics studio.',
    icon: Link2,
  },
  {
    id: 'qr_code',
    label: 'QR code',
    inputLabel: 'Destination URL for QR code',
    placeholder: 'Paste a URL like example.com/menu',
    cta: 'Create QR code',
    helper: 'Generates a dynamic QR code you can style, download, and retarget anytime.',
    icon: QrCode,
  },
  {
    id: 'page',
    label: 'Page',
    inputLabel: 'Title for new page',
    placeholder: 'Give your page a title, e.g. Studio Portfolio',
    cta: 'Create Page',
    helper: 'Creates a fresh draft page and opens the live visual builder.',
    icon: LayoutTemplate,
  },
  {
    id: 'vcard',
    label: 'vCard',
    inputLabel: 'Full name for digital vCard',
    placeholder: 'Enter a full name, e.g. Ada Lovelace',
    cta: 'Create vCard',
    helper: 'Creates a shareable digital contact card and opens your vCard manager.',
    icon: Contact2,
  },
  {
    id: 'wifi',
    label: 'Wi-Fi',
    inputLabel: 'Wi-Fi network name (SSID)',
    placeholder: 'Enter a network name, e.g. Lobby-5G',
    cta: 'Create Wi-Fi QR',
    helper: 'Creates a guest Wi-Fi QR portal and opens your Wi-Fi manager to add a password.',
    icon: Wifi,
  },
];

const LAST_TOOL_KEY = 'dqr_last_create_tool';

function normalizeLaunchUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048 || /[\r\n\0]/.test(trimmed)) {
    return { ok: false, error: 'Enter a valid URL like example.com or https://example.com.' };
  }

  // Reject explicit non-http(s) schemes (e.g. javascript:, data:, mailto:)
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return { ok: false, error: 'Only http:// and https:// links are supported.' };
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { ok: false, error: 'Only http:// and https:// links are supported.' };
    }
    if (!parsed.hostname || !parsed.hostname.includes('.') || /\s/.test(trimmed)) {
      return { ok: false, error: 'Enter a valid URL like example.com or https://example.com.' };
    }
    return { ok: true, url: parsed.toString() };
  } catch {
    return { ok: false, error: 'Enter a valid URL like example.com or https://example.com.' };
  }
}

function deriveTitleFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '').slice(0, 80);
  } catch {
    return '';
  }
}

function slugifyPageTitle(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  const safeBase = base.length >= 3 ? base : 'page';
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${safeBase}-${suffix}`;
}

function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: '', lastName: '' };
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  };
}

interface WorkspaceHomeLaunchpadProps {
  user: {
    id: string;
    email: string;
    name: string | null;
    avatarUrl?: string | null;
    tier?: string;
  };
  onNavigateSection: (section: 'dashboard' | 'vcard' | 'wifi' | 'links' | 'shortener') => void;
}

export function WorkspaceHomeLaunchpad({ user, onNavigateSection }: WorkspaceHomeLaunchpadProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [activeTool, setActiveTool] = useState<LaunchToolId>('short_link');
  const [inputVal, setInputVal] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showUpgradeLink, setShowUpgradeLink] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LAST_TOOL_KEY) as LaunchToolId | null;
      if (saved && LAUNCH_TOOLS.some((t) => t.id === saved)) {
        setActiveTool(saved);
      }
    } catch {}
  }, []);

  const current = LAUNCH_TOOLS.find((t) => t.id === activeTool) || LAUNCH_TOOLS[0];
  const firstName = (user?.name?.trim().split(/\s+/)[0]) || user?.email?.split('@')[0] || '';

  const selectTool = (id: LaunchToolId) => {
    if (submitting) return;
    setActiveTool(id);
    setErrorMsg(null);
    setShowUpgradeLink(false);
    setInputVal('');
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(LAST_TOOL_KEY, id);
      }
    } catch {}
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = LAUNCH_TOOLS.findIndex((t) => t.id === activeTool);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      selectTool(LAUNCH_TOOLS[(idx + 1) % LAUNCH_TOOLS.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      selectTool(LAUNCH_TOOLS[(idx - 1 + LAUNCH_TOOLS.length) % LAUNCH_TOOLS.length].id);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setErrorMsg(null);
    setShowUpgradeLink(false);
    const trimmed = inputVal.trim();

    if (activeTool === 'short_link' || activeTool === 'qr_code') {
      const normalized = normalizeLaunchUrl(trimmed);
      if (!normalized.ok) {
        setErrorMsg(normalized.error);
        inputRef.current?.focus();
        return;
      }

      setSubmitting(true);
      try {
        const res = await fetch('/api/v1/links', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            destination: normalized.url,
            ...(activeTool === 'qr_code' ? { title: deriveTitleFromUrl(normalized.url) } : {}),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.id) {
          if (res.status === 402 || data?.code === 'limit_reached') {
            setShowUpgradeLink(true);
          }
          setErrorMsg(
            data?.detail || data?.title || data?.error || 'Could not create link. Please try again.'
          );
          setSubmitting(false);
          return;
        }
        router.push(`/links/${data.id}`);
      } catch {
        setErrorMsg('Network error. Please check your connection and try again.');
        setSubmitting(false);
      }
      return;
    }

    if (activeTool === 'page') {
      if (!trimmed) {
        setErrorMsg('Enter a title for your new page.');
        inputRef.current?.focus();
        return;
      }

      setSubmitting(true);
      try {
        const res = await fetch('/api/pages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: trimmed.slice(0, 120),
            slug: slugifyPageTitle(trimmed),
            kind: 'landing',
            publishNow: false,
          }),
        });
        const data = await res.json().catch(() => ({}));
        const pageId = data?.page?.id;
        if (!res.ok || !pageId) {
          setErrorMsg(data?.error || 'Could not create page. Please try again.');
          setSubmitting(false);
          return;
        }
        router.push(`/builder/${pageId}`);
      } catch {
        setErrorMsg('Network error. Please check your connection and try again.');
        setSubmitting(false);
      }
      return;
    }

    if (activeTool === 'vcard') {
      if (!trimmed) {
        setErrorMsg('Enter a full name for your digital vCard.');
        inputRef.current?.focus();
        return;
      }
      const { firstName: fName, lastName: lName } = splitFullName(trimmed);
      if (!user?.email) {
        setErrorMsg('Your account email is missing. Update it in Settings to create a vCard.');
        return;
      }

      setSubmitting(true);
      try {
        const res = await fetch('/api/vcard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            firstName: fName,
            lastName: lName,
            email: user.email,
            saveMode: 'draft',
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.success) {
          if (res.status === 403) setShowUpgradeLink(true);
          setErrorMsg(data?.error || 'Could not create vCard. Please try again.');
          setSubmitting(false);
          return;
        }
        setSubmitting(false);
        router.refresh();
        onNavigateSection('vcard');
      } catch {
        setErrorMsg('Network error. Please check your connection and try again.');
        setSubmitting(false);
      }
      return;
    }

    if (activeTool === 'wifi') {
      if (!trimmed) {
        setErrorMsg('Enter your Wi-Fi network name (SSID).');
        inputRef.current?.focus();
        return;
      }

      setSubmitting(true);
      try {
        const res = await fetch('/api/wifi', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ssid: trimmed,
            authType: 'WPA',
            saveMode: 'draft',
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.success) {
          if (res.status === 403) setShowUpgradeLink(true);
          setErrorMsg(data?.error || 'Could not create Wi-Fi QR. Please try again.');
          setSubmitting(false);
          return;
        }
        setSubmitting(false);
        router.refresh();
        onNavigateSection('wifi');
      } catch {
        setErrorMsg('Network error. Please check your connection and try again.');
        setSubmitting(false);
      }
    }
  };

  return (
    <div className="w-full flex-1 min-h-[calc(100dvh-7rem)] flex flex-col items-center justify-center px-3 sm:px-6 py-10 sm:py-16">
      <div className="w-full max-w-3xl flex flex-col items-center gap-7 sm:gap-8">
        {/* Warm, uncluttered headline */}
        <div className="text-center space-y-2.5 max-w-xl">
          {firstName && (
            <p className="text-xs sm:text-[13px] font-medium text-muted-foreground tracking-wide">
              Welcome back, {firstName}
            </p>
          )}
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground leading-[1.15]">
            What do you want to create?
          </h1>
        </div>

        {/* Elevated Quick-Create Launchpad Card */}
        <section
          aria-label="Quick-Create Launchpad"
          className="w-full rounded-3xl bg-surface-1 border border-border p-5 sm:p-7 shadow-[0_12px_40px_rgba(17,20,15,0.06)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.45)] space-y-5"
        >
          {/* Mode Pill Tabs */}
          <div
            role="tablist"
            aria-label="Creation modes"
            onKeyDown={handleTabKeyDown}
            className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
          >
            {LAUNCH_TOOLS.map((tool) => {
              const Icon = tool.icon;
              const isActive = tool.id === activeTool;
              return (
                <button
                  key={tool.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  disabled={submitting}
                  onClick={() => selectTool(tool.id)}
                  className={`min-h-[44px] px-4 rounded-xl text-[13px] sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer disabled:opacity-60 ${
                    isActive
                      ? 'bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#080907] shadow-xs'
                      : 'bg-surface-2 text-muted-foreground hover:text-foreground hover:bg-surface-3'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tool.label}</span>
                </button>
              );
            })}
          </div>

          {/* Primary Input & Enter-to-Create Submit */}
          <form onSubmit={handleSubmit} className="space-y-3" noValidate>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                ref={inputRef}
                type="text"
                inputMode={activeTool === 'short_link' || activeTool === 'qr_code' ? 'url' : 'text'}
                autoComplete="off"
                autoCapitalize={activeTool === 'short_link' || activeTool === 'qr_code' ? 'none' : 'sentences'}
                spellCheck={activeTool === 'page' || activeTool === 'vcard'}
                value={inputVal}
                disabled={submitting}
                onChange={(e) => {
                  setInputVal(e.target.value);
                  if (errorMsg) {
                    setErrorMsg(null);
                    setShowUpgradeLink(false);
                  }
                }}
                placeholder={current.placeholder}
                aria-label={current.inputLabel}
                aria-invalid={errorMsg ? 'true' : undefined}
                className="flex-1 h-12 sm:h-14 px-4 sm:px-5 rounded-2xl bg-surface-2 border border-border text-[15px] text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:border-[#2F6B4F] dark:focus:border-[#34D399] disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={submitting}
                className="h-12 sm:h-14 px-6 rounded-2xl bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#080907] text-sm sm:text-[15px] font-semibold inline-flex items-center justify-center gap-2 shrink-0 hover:opacity-92 transition-opacity cursor-pointer disabled:opacity-70 whitespace-nowrap"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>Creating…</span>
                  </>
                ) : (
                  <>
                    <span>{current.cta}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </>
                )}
              </button>
            </div>

            {errorMsg ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs sm:text-[13px] font-medium text-rose-700 dark:text-rose-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <span>{errorMsg}</span>
                  {showUpgradeLink && (
                    <Link
                      href="/pricing"
                      className="ml-2 font-semibold underline underline-offset-2 hover:opacity-80"
                    >
                      View plans →
                    </Link>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs sm:text-[13px] text-muted-foreground px-1 leading-relaxed">
                {current.helper}
              </p>
            )}
          </form>
        </section>

        {/* Quiet secondary link to analytics dashboard */}
        <button
          type="button"
          onClick={() => onNavigateSection('dashboard')}
          className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer group"
        >
          <BarChart3 className="w-3.5 h-3.5 opacity-75 group-hover:text-[#2F6B4F] dark:group-hover:text-[#34D399] transition-colors" />
          <span>View analytics dashboard →</span>
        </button>
      </div>
    </div>
  );
}

export default WorkspaceHomeLaunchpad;
