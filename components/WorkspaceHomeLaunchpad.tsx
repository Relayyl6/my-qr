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
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Store,
  Mail,
  Globe,
  SlidersHorizontal,
} from 'lucide-react';
import { APP_URL } from '@/lib/config';
import { enter } from '@/lib/motion';
import { FluidExpand, FluidSpringPop, FluidStaggerGroup } from '@/components/motion/FluidReveal';

type LaunchToolId = 'short_link' | 'qr_code' | 'page' | 'vcard' | 'wifi';
type PageKindOption =
  | 'landing'
  | 'link_in_bio'
  | 'business_profile'
  | 'digital_card'
  | 'storefront'
  | 'menu'
  | 'event';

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
    helper: 'Generates a dynamic QR code with your brand color and opens its studio to style & export.',
    icon: QrCode,
  },
  {
    id: 'page',
    label: 'Page',
    inputLabel: 'Title for new page',
    placeholder: 'Give your page a title, e.g. Studio Portfolio',
    cta: 'Create Page',
    helper: 'Creates a structured draft page and opens the live visual builder immediately.',
    icon: LayoutTemplate,
  },
  {
    id: 'vcard',
    label: 'vCard',
    inputLabel: 'Full name for digital vCard',
    placeholder: 'Enter a full name, e.g. Ada Lovelace',
    cta: 'Create vCard',
    helper: 'Creates a scannable RFC 6350 digital business card with one-tap contact save.',
    icon: Contact2,
  },
  {
    id: 'wifi',
    label: 'Wi-Fi',
    inputLabel: 'Wi-Fi network name (SSID)',
    placeholder: 'Enter a network name, e.g. Lobby-5G',
    cta: 'Create Wi-Fi QR',
    helper: 'Creates a real guest Wi-Fi QR portal so visitors connect without typing a password.',
    icon: Wifi,
  },
];

const PAGE_KIND_OPTIONS: ReadonlyArray<{ value: PageKindOption; label: string }> = [
  { value: 'landing', label: 'Landing Page' },
  { value: 'link_in_bio', label: 'Link in Bio' },
  { value: 'business_profile', label: 'Business Profile' },
  { value: 'digital_card', label: 'Digital Card' },
  { value: 'menu', label: 'Menu / Catalog' },
  { value: 'storefront', label: 'Storefront' },
  { value: 'event', label: 'Event Page' },
];

const QR_COLOR_SWATCHES: ReadonlyArray<{ name: string; hex: string }> = [
  { name: 'Classic Ink', hex: '#11140F' },
  { name: 'Emerald', hex: '#007A52' },
  { name: 'Royal Blue', hex: '#1D4ED8' },
  { name: 'Crimson', hex: '#BE123C' },
  { name: 'Indigo', hex: '#4338CA' },
  { name: 'Amber', hex: '#B45309' },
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

function slugifyClean(raw: string, fallback = 'item'): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50) || fallback;
}

function slugifyPageTitle(title: string): string {
  const base = slugifyClean(title, 'page');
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

function displayShortHost(): string {
  try {
    return new URL(APP_URL).host;
  } catch {
    return 'dynamicqr.io';
  }
}

interface WorkspaceHomeLaunchpadProps {
  user: {
    id: string;
    email: string;
    name: string | null;
    avatarUrl?: string | null;
    tier?: string;
  };
  onNavigateSection: (
    section: 'dashboard' | 'vcard' | 'wifi' | 'links' | 'shortener' | 'menu' | 'mailing' | 'domains'
  ) => void;
}

export function WorkspaceHomeLaunchpad({ user, onNavigateSection }: WorkspaceHomeLaunchpadProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const tabContentRef = useRef<HTMLDivElement | null>(null);
  const didMountRef = useRef(false);

  const [activeTool, setActiveTool] = useState<LaunchToolId>('short_link');
  const [inputVal, setInputVal] = useState('');
  const [showOptions, setShowOptions] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [showUpgradeLink, setShowUpgradeLink] = useState(false);
  const [createdCard, setCreatedCard] = useState<{
    kind: LaunchToolId;
    title: string;
    slug: string;
    published: boolean;
    liveUrl?: string;
    destinationUrl?: string;
    styleWarning?: boolean;
    manageHref?: string;
    manageSection?: 'vcard' | 'wifi';
    manageLabel: string;
  } | null>(null);
  const [redirectCountdown, setRedirectCountdown] = useState<number | null>(null);
  const redirectTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const cancelRedirectTimer = () => {
    if (redirectTimerRef.current) {
      clearInterval(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }
    setRedirectCountdown(null);
  };

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearInterval(redirectTimerRef.current);
    };
  }, []);

  // Short link fields
  const [linkAlias, setLinkAlias] = useState('');
  const [linkLabel, setLinkLabel] = useState('');

  // QR code fields
  const [qrTitle, setQrTitle] = useState('');
  const [qrColor, setQrColor] = useState('#11140F');

  // Page fields
  const [pageKind, setPageKind] = useState<PageKindOption>('landing');
  const [pageSlug, setPageSlug] = useState('');
  const [pageSubtitle, setPageSubtitle] = useState('');

  // vCard fields
  const [vcardRole, setVcardRole] = useState('');
  const [vcardCompany, setVcardCompany] = useState('');
  const [vcardPhone, setVcardPhone] = useState('');
  const [vcardEmail, setVcardEmail] = useState(user?.email || '');
  const [vcardPublish, setVcardPublish] = useState(false);

  // Wi-Fi fields
  const [wifiPassword, setWifiPassword] = useState('');
  const [wifiShowPassword, setWifiShowPassword] = useState(false);
  const [wifiAuthType, setWifiAuthType] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [wifiHidden, setWifiHidden] = useState(false);
  const [wifiPublish, setWifiPublish] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LAST_TOOL_KEY) as LaunchToolId | null;
      if (saved && LAUNCH_TOOLS.some((t) => t.id === saved)) {
        setActiveTool(saved);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (user?.email && !vcardEmail) setVcardEmail(user.email);
  }, [user?.email, vcardEmail]);

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const el = tabContentRef.current;
    if (!el) return;
    const handle = enter(el, 'fade');
    return () => handle.cancel();
  }, [activeTool]);

  const current = LAUNCH_TOOLS.find((t) => t.id === activeTool) || LAUNCH_TOOLS[0];
  const firstName = user?.name?.trim().split(/\s+/)[0] || user?.email?.split('@')[0] || '';
  const shortHost = displayShortHost();

  const navigateToCreated = (target: NonNullable<typeof createdCard>) => {
    cancelRedirectTimer();
    if (target.manageHref) {
      if (target.kind === 'page') {
        const pageId = target.slug;
        router.push(`/builder/${pageId}`);
      } else {
        const data = { id: target.slug };
        router.push(`/links/${data.id}`);
      }
      return;
    }
    if (target.manageSection === 'vcard') {
      onNavigateSection('vcard');
    } else if (target.manageSection === 'wifi') {
      onNavigateSection('wifi');
    }
  };

  const scheduleRedirect = (target: NonNullable<typeof createdCard>, seconds = 5) => {
    cancelRedirectTimer();
    setRedirectCountdown(seconds);
    let remaining = seconds;
    redirectTimerRef.current = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (redirectTimerRef.current) {
          clearInterval(redirectTimerRef.current);
          redirectTimerRef.current = null;
        }
        setRedirectCountdown(null);
        navigateToCreated(target);
      } else {
        setRedirectCountdown(remaining);
      }
    }, 1000);
  };

  const selectTool = (id: LaunchToolId) => {
    if (submitting) return;
    cancelRedirectTimer();
    setActiveTool(id);
    setErrorMsg(null);
    setNoticeMsg(null);
    setCreatedCard(null);
    cancelRedirectTimer();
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
    setNoticeMsg(null);
    setCreatedCard(null);
    cancelRedirectTimer();
    setShowUpgradeLink(false);
    const trimmed = inputVal.trim();

    if (activeTool === 'short_link' || activeTool === 'qr_code') {
      const normalized = normalizeLaunchUrl(trimmed);
      if (!normalized.ok) {
        setErrorMsg(normalized.error);
        inputRef.current?.focus();
        return;
      }

      const customBackHalf = activeTool === 'short_link' ? slugifyClean(linkAlias, '') : '';
      const resolvedTitle =
        activeTool === 'short_link'
          ? linkLabel.trim().slice(0, 80) || undefined
          : qrTitle.trim().slice(0, 80) || deriveTitleFromUrl(normalized.url);

      setSubmitting(true);
      try {
        const res = await fetch('/api/v1/links', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            destination: normalized.url,
            ...(resolvedTitle ? { title: resolvedTitle } : {}),
            ...(customBackHalf ? { back_half: customBackHalf } : {}),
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

        // Apply selected QR brand color before navigating to the dedicated link studio
        let styleWarning = false;
        if (activeTool === 'qr_code' && qrColor.toLowerCase() !== '#11140f') {
          const styleRes = await fetch(`/api/v1/links/${encodeURIComponent(data.id)}/qr-style`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fg: qrColor, bg: '#FFFFFF' }),
          }).catch(() => null);
          if (!styleRes || !styleRes.ok) {
            styleWarning = true;
          }
        }

        const shortCode = typeof data.code === 'string' ? data.code : '';
        const liveUrl =
          typeof data.short_url === 'string' && data.short_url
            ? data.short_url
            : shortCode
            ? `/${shortCode}`
            : undefined;
        const targetCard = {
          kind: activeTool,
          title: resolvedTitle || shortCode || 'Link',
          slug: String(data.id),
          published: true,
          liveUrl,
          destinationUrl: normalized.url,
          styleWarning,
          manageHref: `/links/${data.id}`,
          manageLabel: activeTool === 'qr_code' ? 'Open QR details →' : 'Open QR & link details →',
        };
        setSubmitting(false);
        setInputVal('');
        setLinkAlias('');
        setLinkLabel('');
        setQrTitle('');
        setCreatedCard(targetCard);
        setNoticeMsg(
          styleWarning
            ? `${activeTool === 'qr_code' ? 'QR code' : 'Short link'} created! (Custom color could not be saved — you can adjust it in the studio.)`
            : `${activeTool === 'qr_code' ? 'QR code' : 'Short link'} created and ready to share!`
        );
        router.refresh();
        scheduleRedirect(targetCard, 5);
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

      const desiredSlug = pageSlug.trim() ? slugifyClean(pageSlug, 'page') : slugifyPageTitle(trimmed);
      setSubmitting(true);
      try {
        const res = await fetch('/api/pages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: trimmed.slice(0, 120),
            slug: desiredSlug.length >= 3 ? desiredSlug : slugifyPageTitle(trimmed),
            kind: pageKind,
            ...(pageSubtitle.trim() ? { subtitle: pageSubtitle.trim().slice(0, 240) } : {}),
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
        const targetCard = {
          kind: 'page' as const,
          title: trimmed.slice(0, 120),
          slug: String(pageId),
          published: false,
          manageHref: `/builder/${pageId}`,
          manageLabel: 'Open builder →',
        };
        setSubmitting(false);
        setInputVal('');
        setPageSlug('');
        setPageSubtitle('');
        setCreatedCard(targetCard);
        setNoticeMsg(`Page "${trimmed.slice(0, 60)}" created as a draft!`);
        router.refresh();
        scheduleRedirect(targetCard, 5);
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
      const emailToUse = (vcardEmail || user?.email || '').trim();
      if (!emailToUse) {
        setErrorMsg('Enter a contact email address for this vCard.');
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
            title: vcardRole.trim(),
            company: vcardCompany.trim(),
            phone: vcardPhone.trim(),
            email: emailToUse,
            saveMode: vcardPublish ? 'publish' : 'draft',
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
        setInputVal('');
        const slug = data?.vcard?.slug || '';
        const targetCard = {
          kind: 'vcard' as const,
          title: data?.vcard?.title || trimmed,
          slug,
          published: Boolean(data?.vcard?.active),
          liveUrl: slug ? `/c/${slug}` : '/#workspace?section=vcard',
          manageSection: 'vcard' as const,
          manageLabel: 'Manage vCard →',
        };
        setCreatedCard(targetCard);
        setNoticeMsg(
          data?.vcard?.active
            ? `vCard "${trimmed}" published live!`
            : `vCard "${trimmed}" saved as a draft.`
        );
        router.refresh();
        scheduleRedirect(targetCard, 5);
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
      if (wifiAuthType !== 'nopass' && wifiPassword.length > 0 && wifiPassword.length < 4) {
        setErrorMsg('Enter a valid Wi-Fi password (or switch security to Open).');
        return;
      }

      setSubmitting(true);
      try {
        const res = await fetch('/api/wifi', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ssid: trimmed,
            password: wifiAuthType === 'nopass' ? '' : wifiPassword,
            authType: wifiAuthType,
            isHidden: wifiHidden,
            saveMode: wifiPublish ? 'publish' : 'draft',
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
        setInputVal('');
        setWifiPassword('');
        const slug = data?.wifi?.slug || '';
        const targetCard = {
          kind: 'wifi' as const,
          title: trimmed,
          slug,
          published: Boolean(data?.wifi?.active),
          liveUrl: slug ? `/w/${slug}` : '/#workspace?section=wifi',
          manageSection: 'wifi' as const,
          manageLabel: 'Manage Wi-Fi →',
        };
        setCreatedCard(targetCard);
        setNoticeMsg(
          data?.wifi?.active
            ? `Wi-Fi QR "${trimmed}" published live!`
            : `Wi-Fi QR "${trimmed}" saved as a draft.`
        );
        router.refresh();
        scheduleRedirect(targetCard, 5);
      } catch {
        setErrorMsg('Network error. Please check your connection and try again.');
        setSubmitting(false);
      }
    }
  };

  // Live preview hint showing exactly what will be produced
  const livePreviewText = (() => {
    const val = inputVal.trim();
    if (activeTool === 'short_link') {
      const slug = slugifyClean(linkAlias, 'auto-code');
      return `${shortHost}/${slug}`;
    }
    if (activeTool === 'qr_code') {
      const target = val ? deriveTitleFromUrl(/^https?:\/\//i.test(val) ? val : `https://${val}`) || val : 'your-destination.com';
      return `Dynamic QR → ${target}`;
    }
    if (activeTool === 'page') {
      const slug = pageSlug.trim() ? slugifyClean(pageSlug, 'page') : val ? slugifyClean(val, 'page') : 'your-page';
      return `${shortHost}/p/${slug} · ${PAGE_KIND_OPTIONS.find((k) => k.value === pageKind)?.label || pageKind}`;
    }
    if (activeTool === 'vcard') {
      const slug = val ? slugifyClean(val, 'your-name') : 'your-name';
      return `${shortHost}/c/${slug}`;
    }
    return `WIFI:T:${wifiAuthType};S:${val || 'NetworkName'};P:${wifiAuthType === 'nopass' ? '' : wifiPassword ? '••••' : ''};H:${wifiHidden ? 'true' : 'false'};;`;
  })();

  return (
    <div className="w-full flex-1 min-h-[calc(100dvh-9rem)] flex flex-col items-center justify-center px-2 sm:px-6 py-6 sm:py-14">
      <FluidStaggerGroup stepMs={60} className="w-full max-w-3xl flex flex-col items-center gap-4 sm:gap-7">
        {/* Warm, uncluttered headline */}
        <div data-fluid-item className="text-center space-y-1.5 sm:space-y-2 max-w-xl px-1">
          {firstName && (
            <p className="text-xs sm:text-[13px] font-medium text-muted-foreground tracking-wide">
              Welcome back, {firstName}
            </p>
          )}
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-foreground leading-[1.15]">
            What do you want to create?
          </h1>
        </div>

        {/* Elevated Quick-Create Launchpad Card */}
        <section
          data-fluid-item
          aria-label="Quick-Create Launchpad"
          className="w-full rounded-2xl sm:rounded-3xl bg-surface-1 border border-border p-3.5 sm:p-7 shadow-[0_12px_40px_rgba(17,20,15,0.06)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.45)] space-y-3.5 sm:space-y-5"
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
                  className={`min-h-[42px] px-3.5 sm:px-4 rounded-xl text-[13px] sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer disabled:opacity-60 ${
                    isActive
                      ? 'bg-[#007A52] dark:bg-[#00E9A3] text-white dark:text-[#05120C] shadow-xs'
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
          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
            <div ref={tabContentRef} className="space-y-3.5">
            <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3">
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
                className="flex-1 h-12 sm:h-14 px-4 sm:px-5 rounded-xl bg-surface-2 border border-border text-[15px] text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:border-[#007A52] dark:focus:border-[#00E9A3] disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={submitting}
                className="group h-12 sm:h-14 px-6 rounded-xl bg-[#00E9A3] hover:bg-[#34D59A] text-[#05120C] text-sm sm:text-[15px] font-semibold inline-flex items-center justify-center gap-2 shrink-0 shadow-[0_1px_0_rgba(255,255,255,0.4)_inset,0_10px_28px_-10px_rgba(0,233,163,0.65)] transition-all cursor-pointer disabled:opacity-70 whitespace-nowrap"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>Creating…</span>
                  </>
                ) : (
                  <>
                    <span>{current.cta}</span>
                    <ArrowRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </div>

            {/* Structured Mode-Specific Fields (optional — pressing Enter on main input still works instantly) */}
            <FluidExpand open={showOptions} className="!mt-0">
              <div className="mt-3 rounded-2xl bg-surface-2/60 border border-border/80 p-2.5 sm:p-4 space-y-3">
                {activeTool === 'short_link' && (
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-muted-foreground">Custom alias (optional)</span>
                      <div className="flex items-center h-9 rounded-xl bg-surface-1 border border-border px-2.5 focus-within:border-brand">
                        <span className="font-mono text-muted-foreground text-xs mr-1">/</span>
                        <input
                          type="text"
                          value={linkAlias}
                          disabled={submitting}
                          onChange={(e) => setLinkAlias(e.target.value)}
                          placeholder="summer-sale"
                          className="flex-1 bg-transparent text-xs font-mono outline-none min-w-0"
                        />
                      </div>
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-muted-foreground">Label (optional)</span>
                      <input
                        type="text"
                        value={linkLabel}
                        disabled={submitting}
                        onChange={(e) => setLinkLabel(e.target.value)}
                        placeholder="Instagram Bio Campaign"
                        className="w-full h-9 rounded-xl bg-surface-1 border border-border px-3 text-xs outline-none focus:border-brand"
                      />
                    </label>
                  </div>
                )}

                {activeTool === 'qr_code' && (
                  <div className="grid sm:grid-cols-[minmax(0,1fr)_auto] gap-3 items-end">
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-muted-foreground">QR label (optional)</span>
                      <input
                        type="text"
                        value={qrTitle}
                        disabled={submitting}
                        onChange={(e) => setQrTitle(e.target.value)}
                        placeholder="Storefront Poster QR"
                        className="w-full h-9 rounded-xl bg-surface-1 border border-border px-3 text-xs outline-none focus:border-brand"
                      />
                    </label>
                    <div className="space-y-1 text-xs">
                      <span className="font-medium text-muted-foreground block">Color</span>
                      <div className="flex flex-wrap items-center gap-1.5 min-h-[36px]">
                        {QR_COLOR_SWATCHES.map((swatch) => {
                          const active = qrColor.toLowerCase() === swatch.hex.toLowerCase();
                          return (
                            <button
                              key={swatch.hex}
                              type="button"
                              onClick={() => setQrColor(swatch.hex)}
                              title={swatch.name}
                              aria-label={`Set QR color ${swatch.name}`}
                              className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                                active ? 'scale-110 ring-2 ring-offset-2 ring-brand ring-offset-surface-2' : 'opacity-85 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: swatch.hex }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {activeTool === 'page' && (
                  <div className="grid sm:grid-cols-3 gap-2.5">
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-muted-foreground">Page type</span>
                      <select
                        value={pageKind}
                        disabled={submitting}
                        onChange={(e) => setPageKind(e.target.value as PageKindOption)}
                        className="w-full h-9 rounded-xl bg-surface-1 border border-border px-2.5 text-xs outline-none focus:border-brand"
                      >
                        {PAGE_KIND_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-muted-foreground">Custom slug (optional)</span>
                      <div className="flex items-center h-9 rounded-xl bg-surface-1 border border-border px-2.5 focus-within:border-brand">
                        <span className="font-mono text-muted-foreground text-[11px] mr-1">/p/</span>
                        <input
                          type="text"
                          value={pageSlug}
                          disabled={submitting}
                          onChange={(e) => setPageSlug(e.target.value)}
                          placeholder="studio"
                          className="flex-1 bg-transparent text-xs font-mono outline-none min-w-0"
                        />
                      </div>
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-muted-foreground">Tagline (optional)</span>
                      <input
                        type="text"
                        value={pageSubtitle}
                        disabled={submitting}
                        onChange={(e) => setPageSubtitle(e.target.value)}
                        placeholder="Design & product studio"
                        className="w-full h-9 rounded-xl bg-surface-1 border border-border px-3 text-xs outline-none focus:border-brand"
                      />
                    </label>
                  </div>
                )}

                {activeTool === 'vcard' && (
                  <div className="space-y-2.5">
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      <label className="space-y-1 text-xs">
                        <span className="font-medium text-muted-foreground">Role / Title</span>
                        <input
                          type="text"
                          value={vcardRole}
                          disabled={submitting}
                          onChange={(e) => setVcardRole(e.target.value)}
                          placeholder="Founder & Designer"
                          className="w-full h-9 rounded-xl bg-surface-1 border border-border px-3 text-xs outline-none focus:border-brand"
                        />
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="font-medium text-muted-foreground">Company</span>
                        <input
                          type="text"
                          value={vcardCompany}
                          disabled={submitting}
                          onChange={(e) => setVcardCompany(e.target.value)}
                          placeholder="Lagos Creative Lab"
                          className="w-full h-9 rounded-xl bg-surface-1 border border-border px-3 text-xs outline-none focus:border-brand"
                        />
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="font-medium text-muted-foreground">Phone</span>
                        <input
                          type="tel"
                          value={vcardPhone}
                          disabled={submitting}
                          onChange={(e) => setVcardPhone(e.target.value)}
                          placeholder="+234 800 000 0000"
                          className="w-full h-9 rounded-xl bg-surface-1 border border-border px-3 text-xs outline-none focus:border-brand"
                        />
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="font-medium text-muted-foreground">Email</span>
                        <input
                          type="email"
                          value={vcardEmail}
                          disabled={submitting}
                          onChange={(e) => setVcardEmail(e.target.value)}
                          placeholder="you@domain.com"
                          className="w-full h-9 rounded-xl bg-surface-1 border border-border px-3 text-xs outline-none focus:border-brand"
                        />
                      </label>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={vcardPublish}
                        onChange={(e) => setVcardPublish(e.target.checked)}
                        className="w-3.5 h-3.5 accent-[#007A52] dark:accent-[#00E9A3] rounded"
                      />
                      <span>Publish live immediately (otherwise saved as draft)</span>
                    </label>
                  </div>
                )}

                {activeTool === 'wifi' && (
                  <div className="space-y-2.5">
                    <div className="grid sm:grid-cols-[140px_minmax(0,1fr)] gap-2.5">
                      <label className="space-y-1 text-xs">
                        <span className="font-medium text-muted-foreground">Security</span>
                        <select
                          value={wifiAuthType}
                          disabled={submitting}
                          onChange={(e) => setWifiAuthType(e.target.value as 'WPA' | 'WEP' | 'nopass')}
                          className="w-full h-9 rounded-xl bg-surface-1 border border-border px-2.5 text-xs outline-none focus:border-brand"
                        >
                          <option value="WPA">WPA / WPA2</option>
                          <option value="WEP">WEP</option>
                          <option value="nopass">Open (none)</option>
                        </select>
                      </label>
                      {wifiAuthType !== 'nopass' && (
                        <label className="space-y-1 text-xs">
                          <span className="font-medium text-muted-foreground">Wi-Fi password</span>
                          <div className="flex items-center h-9 rounded-xl bg-surface-1 border border-border px-2.5 focus-within:border-brand">
                            <input
                              type={wifiShowPassword ? 'text' : 'password'}
                              value={wifiPassword}
                              disabled={submitting}
                              onChange={(e) => setWifiPassword(e.target.value)}
                              placeholder="Enter network password"
                              className="flex-1 bg-transparent text-xs outline-none min-w-0"
                            />
                            <button
                              type="button"
                              onClick={() => setWifiShowPassword((v) => !v)}
                              aria-label={wifiShowPassword ? 'Hide password' : 'Show password'}
                              className="text-muted-foreground hover:text-foreground cursor-pointer ml-1.5"
                            >
                              {wifiShowPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </label>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={wifiHidden}
                          onChange={(e) => setWifiHidden(e.target.checked)}
                          className="w-3.5 h-3.5 accent-[#007A52] dark:accent-[#00E9A3] rounded"
                        />
                        <span>Hidden network</span>
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={wifiPublish}
                          onChange={(e) => setWifiPublish(e.target.checked)}
                          className="w-3.5 h-3.5 accent-[#007A52] dark:accent-[#00E9A3] rounded"
                        />
                        <span>Publish live immediately</span>
                      </label>
                    </div>
                  </div>
                )}

                {/* Live output preview */}
                <div className="pt-2 border-t border-border/60 flex items-center justify-between gap-2 text-[11px] font-mono text-muted-foreground">
                  <span className="truncate">Preview: <strong className="text-foreground font-medium">{livePreviewText}</strong></span>
                  <span className="hidden sm:inline opacity-70 shrink-0">Press Enter to create</span>
                </div>
              </div>
            </FluidExpand>

            {errorMsg && (
              <FluidSpringPop>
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
              </FluidSpringPop>
            )}

            {noticeMsg && createdCard && (
              <FluidSpringPop>
                <div
                  role="status"
                  className="rounded-xl border border-brand/30 bg-brand/10 px-3.5 py-3 text-xs sm:text-[13px] text-foreground space-y-2.5 overflow-hidden"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-medium min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-brand shrink-0" />
                      <span className="truncate">{noticeMsg}</span>
                    </span>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {createdCard.published && createdCard.liveUrl && (
                        <a
                          href={createdCard.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand text-brand-foreground text-xs font-semibold hover:opacity-90"
                        >
                          <span>Open live</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => navigateToCreated(createdCard)}
                        className="px-2.5 py-1 rounded-lg bg-surface-1 border border-border text-xs font-semibold cursor-pointer hover:bg-surface-2"
                      >
                        {createdCard.manageLabel}
                      </button>
                      {redirectCountdown !== null && (
                        <button
                          type="button"
                          onClick={cancelRedirectTimer}
                          className="px-2 py-1 rounded-lg text-[11px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          Stay here
                        </button>
                      )}
                    </div>
                  </div>
                  {redirectCountdown !== null && (
                    <div className="space-y-1">
                      <p className="text-[11px] text-muted-foreground">
                        Opening management page in{' '}
                        <strong className="text-foreground font-mono">{redirectCountdown}s</strong>…
                      </p>
                      <div className="h-1 w-full rounded-full bg-brand/15 overflow-hidden">
                        <div
                          className="h-full bg-[#007A52] dark:bg-[#00E9A3] transition-[width] duration-1000 ease-linear"
                          style={{ width: `${Math.max(0, Math.min(100, ((5 - redirectCountdown) / 5) * 100))}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </FluidSpringPop>
            )}

            {!errorMsg && !noticeMsg && (
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-center sm:justify-between text-center sm:text-left gap-2 px-1">
                <p className="text-xs sm:text-[13px] text-muted-foreground leading-relaxed">
                  {current.helper}
                </p>
                <button
                  type="button"
                  onClick={() => setShowOptions((v) => !v)}
                  aria-expanded={showOptions}
                  className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-[#007A52] dark:hover:text-[#00E9A3] transition-colors cursor-pointer shrink-0"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span>{showOptions ? 'Hide options' : 'More options'}</span>
                </button>
              </div>
            )}
            </div>
          </form>
        </section>

        {/* Quiet tool shortcuts + analytics dashboard link */}
        <div
          data-fluid-item
          className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs sm:text-[13px] text-muted-foreground"
        >
          <button
            type="button"
            onClick={() => onNavigateSection('menu')}
            className="inline-flex items-center gap-1.5 font-medium hover:text-foreground transition-colors cursor-pointer"
          >
            <Store className="w-3.5 h-3.5 opacity-75" />
            <span>Business Profiles</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('mailing')}
            className="inline-flex items-center gap-1.5 font-medium hover:text-foreground transition-colors cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5 opacity-75" />
            <span>Mailing Lists</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('domains')}
            className="inline-flex items-center gap-1.5 font-medium hover:text-foreground transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 opacity-75" />
            <span>Domains</span>
          </button>
          <span className="hidden sm:inline opacity-30">·</span>
          <button
            type="button"
            onClick={() => onNavigateSection('dashboard')}
            className="inline-flex items-center gap-1.5 font-medium hover:text-foreground transition-colors cursor-pointer group"
          >
            <BarChart3 className="w-3.5 h-3.5 opacity-75 group-hover:text-[#2F6B4F] dark:group-hover:text-[#34D399] transition-colors" />
            <span>View analytics dashboard →</span>
          </button>
        </div>
      </FluidStaggerGroup>
    </div>
  );
}

export default WorkspaceHomeLaunchpad;
