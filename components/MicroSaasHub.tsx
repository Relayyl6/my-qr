'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Mail,
  Contact,
  Link2,
  Utensils,
  Wifi,
  Plus,
  ExternalLink,
  Copy,
  Check,
  Trash2,
  Sparkles,
  Lock,
  ChevronRight,
  Eye,
  Smartphone,
  AlertCircle,
  RefreshCw,
  QrCode,
  Globe,
  Share2,
  Pencil,
  Printer,
  Users,
  FileSpreadsheet,
  Download,
  Key,
  Clock,
  Calendar,
  Image as ImageIcon,
  Loader2,
  Shield,
  RotateCcw,
  MessageSquare,
  Phone,
  Shapes,
  BarChart3,
  Gem,
  ShoppingBag,
  MapPin,
  Send,
} from 'lucide-react';
import StyledQrCode from '@/components/StyledQrCode';
import ShareQrModal from '@/components/ShareQrModal';
import QrShapeSelector from '@/components/QrShapeSelector';
import ScanAnalyticsModal from '@/components/ScanAnalyticsModal';
import CatalogFrontEditorModal, { type CatalogStatePayload } from '@/components/CatalogFrontEditorModal';
import SlugAvailabilityField from '@/components/SlugAvailabilityField';
import {
  MenuToolSkeleton,
  ShortenerToolSkeleton,
  VCardToolSkeleton,
  WifiToolSkeleton,
} from '@/components/WorkspaceSkeletons';
import {
  CATALOG_MODE_PRESETS,
  CATALOG_THEMES,
  type CatalogMode,
} from '@/lib/catalog/presets';
import { useQrShapePreference } from '@/lib/qr/qrShapePrefs';
import CustomerMailingListManager from '@/components/CustomerMailingListManager';
import {
  PlanTier,
  PLANS,
  evaluatePublishRequirements,
  type GatedFeatureKey,
} from '@/lib/plans';
import {
  savePendingDraft,
  loadPendingDraft,
  clearPendingDraft,
  clearActiveDraftReturnTarget,
} from '@/lib/drafts';
import { downloadProtectedQr } from '@/lib/qr/downloadProtectedQr';
import {
  PublishDraftBar,
  PremiumTag,
  FeatureUpgradeModal,
} from '@/components/PublishDraftBar';
import PrintTemplateModal from '@/components/PrintTemplateModal';
import ConfirmModal from '@/components/ConfirmModal';
import ImageUploadField from '@/components/ImageUploadField';
import type { ShowcaseItem } from '@/components/ShowcaseCardGrid';
import { APP_URL } from '@/lib/config';
import { getOptimizedStorageUrl } from '@/lib/media';

interface MicroSaasHubProps {
  userTier: string;
  isAdmin?: boolean;
  hideHeader?: boolean;
  externalActiveTab?: 'mailing' | 'vcard' | 'shortener' | 'menu' | 'wifi';
  onTabChange?: (tab: 'mailing' | 'vcard' | 'shortener' | 'menu' | 'wifi') => void;
}

interface MicroItem {
  id: string;
  type: string;
  slug: string;
  title: string;
  spec: any;
  scansCount: number;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

export default function MicroSaasHub({
  userTier,
  isAdmin = false,
  hideHeader = false,
  externalActiveTab,
  onTabChange,
}: MicroSaasHubProps) {
  const [activeTab, setActiveTab] = useState<'mailing' | 'vcard' | 'shortener' | 'menu' | 'wifi'>(
    externalActiveTab || 'mailing'
  );

  useEffect(() => {
    if (externalActiveTab && externalActiveTab !== activeTab) {
      setActiveTab(externalActiveTab);
    }
  }, [externalActiveTab]);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleTabChange = (tab: 'mailing' | 'vcard' | 'shortener' | 'menu' | 'wifi') => {
    setActiveTab(tab);
    onTabChange?.(tab);
  };

  // Data states
  const [vcards, setVcards] = useState<MicroItem[]>([]);
  const [shorteners, setShorteners] = useState<MicroItem[]>([]);
  const [menus, setMenus] = useState<MicroItem[]>([]);
  const [wifis, setWifis] = useState<MicroItem[]>([]);
  const [loading, setLoading] = useState(() => (externalActiveTab || 'vcard') !== 'mailing');
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Creation modal / drawer states
  const [showVCardModal, setShowVCardModal] = useState(false);
  const [showShortenerModal, setShowShortenerModal] = useState(false);
  const [showMenuModal, setShowMenuModal] = useState(false);
  const [showWifiModal, setShowWifiModal] = useState(false);

  // Edit modal / drawer states
  const [editingItem, setEditingItem] = useState<MicroItem | null>(null);
  const [showEditModal, setShowEditModal] = useState<'vcard' | 'shortener' | 'wifi' | null>(null);
  const [catalogEditorItem, setCatalogEditorItem] = useState<MicroItem | null>(null);

  // Print modal states
  const [printVcard, setPrintVcard] = useState<MicroItem | null>(null);
  const [printLink, setPrintLink] = useState<MicroItem | null>(null);
  const [printMenu, setPrintMenu] = useState<MicroItem | null>(null);
  const [printWifi, setPrintWifi] = useState<MicroItem | null>(null);
  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState<{ id: string; title: string } | null>(null);
  const [resetScansTarget, setResetScansTarget] = useState<MicroItem | null>(null);
  const [resettingScans, setResettingScans] = useState(false);
  const [leadsModalCard, setLeadsModalCard] = useState<MicroItem | null>(null);
  const [copiedLeadKey, setCopiedLeadKey] = useState<string | null>(null);
  const [deletingLeadKey, setDeletingLeadKey] = useState<string | null>(null);
  const [quickQrItem, setQuickQrItem] = useState<MicroItem | null>(null);
  const [shareTarget, setShareTarget] = useState<{
    url: string;
    title: string;
    subtitle?: string;
    kindLabel: string;
    shortCode: string;
    isDraft?: boolean;
  } | null>(null);

  const openShareModal = (pathOrUrl: string, item: { title?: string | null; slug: string; active?: boolean }, kindLabel: string, subtitle?: string) => {
    const fullUrl =
      pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')
        ? pathOrUrl
        : `${typeof window !== 'undefined' ? window.location.origin : ''}${pathOrUrl}`;
    setShareTarget({
      url: fullUrl,
      title: item.title || `/${item.slug}`,
      subtitle,
      kindLabel,
      shortCode: item.slug,
      isDraft: item.active === false,
    });
  };
  const [analyticsItem, setAnalyticsItem] = useState<MicroItem | null>(null);
  const [showQuickQrShapes, setShowQuickQrShapes] = useState(false);
  const [quickQrShape, setQuickQrShape] = useQrShapePreference(quickQrItem?.slug);
  const [publishingItemId, setPublishingItemId] = useState<string | null>(null);
  const [extendingItemId, setExtendingItemId] = useState<string | null>(null);
  const [cardUpgradePrompt, setCardUpgradePrompt] = useState<{
    item: MicroItem;
    neededTotal: number;
  } | null>(null);

  const vcardFormRef = React.useRef<HTMLFormElement>(null);
  const shortenerFormRef = React.useRef<HTMLFormElement>(null);
  const menuFormRef = React.useRef<HTMLFormElement>(null);
  const wifiFormRef = React.useRef<HTMLFormElement>(null);

  // Edit form states
  const [editVcardForm, setEditVcardForm] = useState({
    firstName: '',
    lastName: '',
    title: '',
    company: '',
    phone: '',
    email: '',
    website: '',
    bio: '',
    whatsapp: '',
    telegram: '',
    address: '',
    instagram: '',
    linkedin: '',
    twitter: '',
    github: '',
    youtube: '',
    customLinks: [] as Array<{ id: string; title: string; url: string }>,
    showcaseEnabled: false,
    showcaseTitle: 'Featured Showcase',
    showcaseItems: [] as ShowcaseItem[],
    theme: 'minimal_dark',
    avatarUrl: '',
    logoUrl: '',
    bannerUrl: '',
  });

  const [editShortenerForm, setEditShortenerForm] = useState({
    title: '',
    destinationUrl: '',
    utmSource: '',
    utmMedium: '',
    utmCampaign: '',
    iosUrl: '',
    androidUrl: '',
    ogTitle: '',
    ogDescription: '',
    ogImage: '',
    password: '',
    maxClicks: '',
    expiresAt: '',
  });

  const [editWifiForm, setEditWifiForm] = useState({
    ssid: '',
    password: '',
    authType: 'WPA',
    isHidden: false,
    location: '',
    welcomeMessage: '',
    bannerUrl: '',
    logoUrl: '',
    sovereignMode: false,
    revoked: false,
    accessCode: '',
    expiresAt: '',
    maxConnections: '',
  });

  // Form states
  const [vcardForm, setVcardForm] = useState({
    firstName: '',
    lastName: '',
    title: '',
    company: '',
    phone: '',
    email: '',
    website: '',
    bio: '',
    slug: '',
    whatsapp: '',
    telegram: '',
    address: '',
    instagram: '',
    linkedin: '',
    twitter: '',
    github: '',
    youtube: '',
    customLinks: [] as Array<{ id: string; title: string; url: string }>,
    showcaseEnabled: false,
    showcaseTitle: 'Featured Showcase',
    showcaseItems: [] as ShowcaseItem[],
    theme: 'minimal_dark',
    avatarUrl: '',
    logoUrl: '',
    bannerUrl: '',
  });

  const [shortenerForm, setShortenerForm] = useState({
    title: '',
    destinationUrl: '',
    slug: '',
    utmSource: '',
    utmMedium: '',
    utmCampaign: '',
    iosUrl: '',
    androidUrl: '',
    ogTitle: '',
    ogDescription: '',
    ogImage: '',
    password: '',
    maxClicks: '',
    expiresAt: '',
  });

  const [isScrapingMeta, setIsScrapingMeta] = useState(false);
  const [metaScrapeError, setMetaScrapeError] = useState<string | null>(null);
  const [ogPreviewFailed, setOgPreviewFailed] = useState(false);

  useEffect(() => {
    setOgPreviewFailed(false);
  }, [shortenerForm.ogImage]);

  const handleScrapeMeta = async () => {
    if (!shortenerForm.destinationUrl) return;
    setIsScrapingMeta(true);
    setMetaScrapeError(null);
    setOgPreviewFailed(false);
    try {
      const res = await fetch('/api/short-links/scrape-meta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: shortenerForm.destinationUrl }),
      });
      const data = await res.json().catch(() => ({}));
      const meta = data.metadata || (data.ogTitle ? {
        title: data.ogTitle,
        description: data.ogDescription,
        image: data.ogImage,
      } : null);
      if (res.ok && data.success && meta) {
        setShortenerForm((prev) => ({
          ...prev,
          title: prev.title || meta.title || '',
          ogTitle: meta.title || prev.ogTitle || '',
          ogDescription: meta.description || prev.ogDescription || '',
          ogImage: meta.image || '',
        }));
      } else {
        setMetaScrapeError(data.error || 'Could not detect metadata for this URL.');
      }
    } catch {
      setMetaScrapeError('Could not reach metadata detector. Please enter fields manually.');
    } finally {
      setIsScrapingMeta(false);
    }
  };

  const [menuForm, setMenuForm] = useState({
    title: '',
    catalogMode: 'restaurant' as CatalogMode,
    subtitle: '',
    currency: '$',
    displayMode: 'cards' as 'cards' | 'list',
    slug: '',
    whatsappNumber: '',
    bannerUrl: '',
    logoUrl: '',
    starterItems: [] as Array<{ id: string; category: string; title: string; price: string }>,
  });
  const [starterDraft, setStarterDraft] = useState({ category: '', title: '', price: '' });

  const [wifiForm, setWifiForm] = useState({
    ssid: '',
    password: '',
    authType: 'WPA',
    location: '',
    welcomeMessage: '',
    slug: '',
    bannerUrl: '',
    logoUrl: '',
    sovereignMode: false,
    accessCode: '',
    expiresAt: '',
    maxConnections: '',
  });

  const exportLeadsCsv = (card: MicroItem) => {
    const leads = Array.isArray(card.spec?.leads) ? card.spec.leads : [];
    const headers = ['Full Name', 'Email', 'Phone', 'Exchanged At'];
    const rows = leads.map((l: any) => [
      `"${(l.fullName || '').replace(/"/g, '""')}"`,
      `"${(l.email || '').replace(/"/g, '""')}"`,
      `"${(l.phone || '').replace(/"/g, '""')}"`,
      `"${new Date(l.createdAt || Date.now()).toLocaleString()}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r: any) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${card.slug || 'vcard'}-exchanged-leads.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadLeadVcf = (lead: any, cardTitle: string) => {
    const fullName = lead.name || lead.fullName || 'Exchanged Contact';
    const email = lead.email || '';
    const phone = lead.phone || '';
    const nameParts = fullName.trim().split(/\s+/);
    const lastName = nameParts.length > 1 ? nameParts[nameParts.length - 1] : '';
    const firstName = nameParts.length > 1 ? nameParts.slice(0, -1).join(' ') : nameParts[0] || '';

    const lines = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${fullName}`,
      `N:${lastName};${firstName};;;`,
      email ? `EMAIL;TYPE=INTERNET:${email}` : '',
      phone ? `TEL;TYPE=CELL:${phone}` : '',
      `NOTE:Exchanged via DynamicQR Digital Card (${cardTitle})`,
      'END:VCARD',
    ].filter(Boolean).join('\r\n');

    const blob = new Blob([lines], { type: 'text/vcard;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fullName.replace(/[^a-zA-Z0-9_-]/g, '_')}.vcf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyLeadField = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedLeadKey(key);
    setTimeout(() => setCopiedLeadKey(null), 2000);
  };

  const handleResetScans = (item: MicroItem) => {
    setResetScansTarget(item);
  };

  const executeResetScans = async () => {
    if (!resetScansTarget) return;
    const item = resetScansTarget;
    setResettingScans(true);
    try {
      const res = await fetch(`/api/microsaas/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scansCount: 0 }),
      });
      if (!res.ok) throw new Error('Failed to reset counter');
      const clearCounter = (x: MicroItem): MicroItem =>
        x.id === item.id
          ? { ...x, scansCount: 0, spec: { ...(x.spec || {}), scanEvents: [] } }
          : x;
      setVcards((prev) => prev.map(clearCounter));
      setShorteners((prev) => prev.map(clearCounter));
      setMenus((prev) => prev.map(clearCounter));
      setWifis((prev) => prev.map(clearCounter));
      setResetScansTarget(null);
      setSuccessMsg(`Scan counter for "${item.title}" reset to 0.`);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      setResetScansTarget(null);
      setErrorMsg(err.message || 'Error resetting counter');
    } finally {
      setResettingScans(false);
    }
  };

  const normalizedTier = (userTier || 'free').toLowerCase() as PlanTier;
  const entitlements = PLANS[normalizedTier] || PLANS.free;

  // Fetch items based on active tab
  const fetchItems = async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setErrorMsg(null);
    }
    try {
      if (activeTab === 'vcard') {
        const res = await fetch('/api/vcard', { cache: 'no-store' });
        const data = await res.json();
        if (data.vcards) setVcards(data.vcards);
      } else if (activeTab === 'shortener') {
        const res = await fetch('/api/shortener', { cache: 'no-store' });
        const data = await res.json();
        if (data.shorteners) setShorteners(data.shorteners);
      } else if (activeTab === 'menu') {
        const res = await fetch('/api/menu', { cache: 'no-store' });
        const data = await res.json();
        if (data.menus) setMenus(data.menus);
      } else if (activeTab === 'wifi') {
        const res = await fetch('/api/wifi', { cache: 'no-store' });
        const data = await res.json();
        if (data.wifis) setWifis(data.wifis);
      }
    } catch (err: any) {
      console.error('Failed to load items', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'mailing') return;
    fetchItems();

    const onRefreshOnReturn = () => {
      if (document.visibilityState === 'visible') {
        fetchItems(true);
      }
    };
    const onWindowFocus = () => fetchItems(true);

    window.addEventListener('focus', onWindowFocus);
    document.addEventListener('visibilitychange', onRefreshOnReturn);
    return () => {
      window.removeEventListener('focus', onWindowFocus);
      document.removeEventListener('visibilitychange', onRefreshOnReturn);
    };
  }, [activeTab]);

  const handleCopyLink = (url: string, id: string) => {
    const fullUrl = `${window.location.origin}${url}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDeleteItem = async (id: string) => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/microsaas/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete item');
      setSuccessMsg('Item deleted successfully.');
      setTimeout(() => setSuccessMsg(null), 3000);
      fetchItems();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setActionLoading(false);
      setDeleteConfirmTarget(null);
    }
  };

  const handleDeleteLead = async (card: MicroItem, lead: any, index: number) => {
    const key = `del-${index}`;
    setDeletingLeadKey(key);
    try {
      const res = await fetch(`/api/vcard/${encodeURIComponent(card.slug)}/exchange`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: lead?.email || '', index }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete lead');
      const nextLeads = Array.isArray(data.leads) ? data.leads : [];
      setVcards((prev) =>
        prev.map((c) => (c.id === card.id ? { ...c, spec: { ...c.spec, leads: nextLeads } } : c))
      );
      setLeadsModalCard((prev) =>
        prev && prev.id === card.id ? { ...prev, spec: { ...prev.spec, leads: nextLeads } } : prev
      );
      setSuccessMsg('Lead removed.');
      setTimeout(() => setSuccessMsg(null), 2500);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setDeletingLeadKey(null);
    }
  };

  const handleClearAllLeads = async (card: MicroItem) => {
    setDeletingLeadKey('del-all');
    try {
      const res = await fetch(`/api/vcard/${encodeURIComponent(card.slug)}/exchange`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clearAll: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to clear leads');
      setVcards((prev) =>
        prev.map((c) => (c.id === card.id ? { ...c, spec: { ...c.spec, leads: [] } } : c))
      );
      setLeadsModalCard((prev) =>
        prev && prev.id === card.id ? { ...prev, spec: { ...prev.spec, leads: [] } } : prev
      );
      setSuccessMsg('All leads cleared.');
      setTimeout(() => setSuccessMsg(null), 2500);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setDeletingLeadKey(null);
    }
  };

  const renderVCardThemeSection = (
    currentTheme: string,
    onSelect: (themeId: string) => void
  ) => (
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
        {[
          { id: 'minimal_dark', label: 'Dark Mode', swatch: 'bg-[#090A09] border-white/20 text-white' },
          { id: 'executive_white', label: 'Light Mode', swatch: 'bg-[#FFFFFF] border-[#11140F]/20 text-[#11140F]' },
          { id: 'emerald_luxe', label: 'Emerald', swatch: 'bg-[#16291F] border-[#34D399]/40 text-white' },
          { id: 'oceanic_blue', label: 'Ocean', swatch: 'bg-[#0F1C2E] border-[#38BDF8]/40 text-white' },
          { id: 'sunset_glow', label: 'Sunset', swatch: 'bg-[#2D1B22] border-[#F43F5E]/40 text-white' },
        ].map((opt) => {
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

  const renderVCardShowcaseSection = (
    formState: {
      showcaseEnabled: boolean;
      showcaseTitle: string;
      showcaseItems: ShowcaseItem[];
    },
    onUpdate: (patch: Partial<{ showcaseEnabled: boolean; showcaseTitle: string; showcaseItems: ShowcaseItem[] }>) => void
  ) => (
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

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onCreateTool = (e: any) => {
      const sec = e?.detail?.section;
      if (sec === 'vcard') {
        handleTabChange('vcard');
        setShowVCardModal(true);
      } else if (sec === 'shortener') {
        handleTabChange('shortener');
        setShowShortenerModal(true);
      } else if (sec === 'menu') {
        handleTabChange('menu');
        setShowMenuModal(true);
      } else if (sec === 'wifi') {
        handleTabChange('wifi');
        setShowWifiModal(true);
      }
    };
    window.addEventListener('dqr:create-tool', onCreateTool);
    return () => window.removeEventListener('dqr:create-tool', onCreateTool);
  }, []);

  // Hydrate pending drafts saved before login or checkout
  useEffect(() => {
    const vDraft = loadPendingDraft<typeof vcardForm>('vcard');
    if (vDraft?.payload) setVcardForm((p) => ({ ...p, ...vDraft.payload }));
    const sDraft = loadPendingDraft<typeof shortenerForm>('shortener');
    if (sDraft?.payload) setShortenerForm((p) => ({ ...p, ...sDraft.payload }));
    const mDraft = loadPendingDraft<typeof menuForm>('menu');
    if (mDraft?.payload) setMenuForm((p) => ({ ...p, ...mDraft.payload }));
    const wDraft = loadPendingDraft<typeof wifiForm>('wifi');
    if (wDraft?.payload) setWifiForm((p) => ({ ...p, ...wDraft.payload }));
  }, []);

  const extendExistingItem = async (item: MicroItem) => {
    setExtendingItemId(item.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/microsaas/${item.id}/extend-trial`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not extend this item.');
      }
      setSuccessMsg(`Extended "${item.title || 'Item'}" by 5 days.`);
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchItems();
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not extend this item.');
    } finally {
      setExtendingItemId(null);
    }
  };

  const publishExistingItem = async (item: MicroItem) => {
    setPublishingItemId(item.id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/microsaas/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ saveMode: 'publish' }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 403) {
          const list =
            item.type === 'menu'
              ? menus
              : item.type === 'vcard'
              ? vcards
              : item.type === 'shortener'
              ? shorteners
              : wifis;
          const activeCount = list.filter((x) => x.active && x.id !== item.id).length;
          setCardUpgradePrompt({ item, neededTotal: activeCount + 1 });
          return;
        }
        throw new Error(data.error || 'Failed to publish item');
      }
      setSuccessMsg(`${item.title || 'Item'} is now published and active.`);
      setTimeout(() => setSuccessMsg(null), 3000);
      fetchItems();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to publish item');
    } finally {
      setPublishingItemId(null);
    }
  };

  // Submit Handlers
  const submitCreateVCard = async (saveMode: 'draft' | 'publish') => {
    if (vcardFormRef.current && !vcardFormRef.current.reportValidity()) return;
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const cleanCustomLinks = vcardForm.customLinks.filter(
        (l) => l.title.trim() && l.url.trim()
      );
      const cleanShowcaseItems = vcardForm.showcaseItems.filter((it) => it.title.trim());
      const res = await fetch('/api/vcard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...vcardForm,
          saveMode,
          customLinks: cleanCustomLinks,
          showcaseEnabled: vcardForm.showcaseEnabled,
          showcaseTitle: vcardForm.showcaseTitle || 'Featured Showcase',
          showcaseItems: cleanShowcaseItems,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create digital vCard');
      clearPendingDraft('vcard');
      clearActiveDraftReturnTarget();
      setShowVCardModal(false);
      setVcardForm({
        firstName: '',
        lastName: '',
        title: '',
        company: '',
        phone: '',
        email: '',
        website: '',
        bio: '',
        slug: '',
        whatsapp: '',
        telegram: '',
        address: '',
        instagram: '',
        linkedin: '',
        twitter: '',
        github: '',
        youtube: '',
        customLinks: [],
        showcaseEnabled: false,
        showcaseTitle: 'Featured Showcase',
        showcaseItems: [],
        avatarUrl: '',
        logoUrl: '',
        bannerUrl: '',
        theme: 'minimal_dark',
      });
      setSuccessMsg(
        saveMode === 'publish'
          ? 'Digital vCard published!'
          : 'Digital vCard saved as draft.'
      );
      setTimeout(() => setSuccessMsg(null), 3000);
      fetchItems();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateVCard = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitCreateVCard('draft');
  };

  const submitCreateShortener = async (saveMode: 'draft' | 'publish') => {
    if (shortenerFormRef.current && !shortenerFormRef.current.reportValidity()) return;
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/shortener', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...shortenerForm, saveMode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create short link');
      clearPendingDraft('shortener');
      clearActiveDraftReturnTarget();
      setShowShortenerModal(false);
      setShortenerForm({
        title: '',
        destinationUrl: '',
        slug: '',
        utmSource: '',
        utmMedium: '',
        utmCampaign: '',
        iosUrl: '',
        androidUrl: '',
        ogTitle: '',
        ogDescription: '',
        ogImage: '',
        password: '',
        maxClicks: '',
        expiresAt: '',
      });
      setSuccessMsg(
        saveMode === 'publish'
          ? 'Short link published!'
          : 'Short link saved as draft.'
      );
      setTimeout(() => setSuccessMsg(null), 3000);
      fetchItems();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateShortener = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitCreateShortener('draft');
  };

  const submitCreateMenu = async (saveMode: 'draft' | 'publish') => {
    if (menuFormRef.current && !menuFormRef.current.reportValidity()) return;
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const groupedSections: Array<{ name: string; items: any[] }> = [];
      for (const sItem of menuForm.starterItems) {
        const cleanTitle = sItem.title.trim();
        if (!cleanTitle) continue;
        const catName =
          sItem.category.trim() ||
          CATALOG_MODE_PRESETS[menuForm.catalogMode].categoryNoun + ' 1';
        let group = groupedSections.find((g) => g.name.toLowerCase() === catName.toLowerCase());
        if (!group) {
          group = { name: catName, items: [] };
          groupedSections.push(group);
        }
        group.items.push({
          id: sItem.id,
          title: cleanTitle,
          description: '',
          price: sItem.price.trim(),
          isSoldOut: false,
        });
      }
      const res = await fetch('/api/menu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...menuForm,
          sections: groupedSections,
          saveMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create business profile');
      clearPendingDraft('menu');
      clearActiveDraftReturnTarget();
      setShowMenuModal(false);
      setMenuForm({
        title: '',
        catalogMode: 'restaurant',
        subtitle: '',
        currency: '$',
        displayMode: 'cards',
        slug: '',
        whatsappNumber: '',
        bannerUrl: '',
        logoUrl: '',
        starterItems: [],
      });
      setStarterDraft({ category: '', title: '', price: '' });
      setSuccessMsg(
        saveMode === 'publish'
          ? 'Business profile published!'
          : 'Business profile saved as draft.'
      );
      setTimeout(() => setSuccessMsg(null), 3000);
      fetchItems();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitCreateMenu('draft');
  };

  const submitCreateWifi = async (saveMode: 'draft' | 'publish') => {
    if (wifiFormRef.current && !wifiFormRef.current.reportValidity()) return;
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/wifi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...wifiForm,
          maxConnections: wifiForm.maxConnections ? Number(wifiForm.maxConnections) : null,
          saveMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create Wi-Fi network QR');
      clearPendingDraft('wifi');
      clearActiveDraftReturnTarget();
      setShowWifiModal(false);
      setWifiForm({
        ssid: '',
        password: '',
        authType: 'WPA',
        location: '',
        welcomeMessage: '',
        slug: '',
        bannerUrl: '',
        logoUrl: '',
        sovereignMode: false,
        accessCode: '',
        expiresAt: '',
        maxConnections: '',
      });
      setSuccessMsg(
        saveMode === 'publish'
          ? 'Wi-Fi access card published!'
          : 'Wi-Fi access card saved as draft.'
      );
      setTimeout(() => setSuccessMsg(null), 3000);
      fetchItems();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateWifi = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitCreateWifi('draft');
  };

  // --- EDIT HANDLERS (FULL CRUD) ---

  // vCard Edit Handlers
  const handleOpenEditVcard = (item: MicroItem) => {
    setEditingItem(item);
    const spec = item.spec || {};
    setEditVcardForm({
      firstName: spec.firstName || '',
      lastName: spec.lastName || '',
      title: spec.title || '',
      company: spec.company || '',
      phone: spec.phone || '',
      email: spec.email || '',
      website: spec.website || '',
      bio: spec.bio || '',
      whatsapp: spec.whatsapp || '',
      telegram: spec.telegram || '',
      address: spec.address || '',
      instagram: spec.instagram || '',
      linkedin: spec.linkedin || '',
      twitter: spec.twitter || '',
      github: spec.github || '',
      youtube: spec.youtube || '',
      customLinks: Array.isArray(spec.customLinks) ? spec.customLinks : [],
      showcaseEnabled: Boolean(spec.showcaseEnabled),
      showcaseTitle: spec.showcaseTitle || 'Featured Showcase',
      showcaseItems: Array.isArray(spec.showcaseItems) ? spec.showcaseItems : [],
      theme: spec.theme || 'minimal_dark',
      avatarUrl: spec.avatarUrl || '',
      logoUrl: spec.logoUrl || '',
      bannerUrl: spec.bannerUrl || '',
    });
    setShowEditModal('vcard');
  };

  const handleUpdateVcard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const cleanCustomLinks = editVcardForm.customLinks.filter(
        (l) => l.title.trim() && l.url.trim()
      );
      const cleanShowcaseItems = (editVcardForm.showcaseItems || []).filter((it) => it.title.trim());
      const res = await fetch(`/api/microsaas/${editingItem.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `${editVcardForm.firstName} ${editVcardForm.lastName}`.trim(),
          spec: {
            ...editingItem.spec,
            ...editVcardForm,
            customLinks: cleanCustomLinks,
            showcaseEnabled: Boolean(editVcardForm.showcaseEnabled),
            showcaseTitle: editVcardForm.showcaseTitle || 'Featured Showcase',
            showcaseItems: cleanShowcaseItems,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update vCard');
      setShowEditModal(null);
      setSuccessMsg('Digital vCard updated successfully!');
      setTimeout(() => setSuccessMsg(null), 3000);
      fetchItems();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Shortener Edit Handlers
  const handleOpenEditShortener = (item: MicroItem) => {
    setEditingItem(item);
    const spec = item.spec || {};
    setEditShortenerForm({
      title: item.title || '',
      destinationUrl: spec.destinationUrl || '',
      utmSource: spec.utmSource || '',
      utmMedium: spec.utmMedium || '',
      utmCampaign: spec.utmCampaign || '',
      iosUrl: spec.iosUrl || '',
      androidUrl: spec.androidUrl || '',
      ogTitle: spec.ogTitle || '',
      ogDescription: spec.ogDescription || '',
      ogImage: spec.ogImage || '',
      password: spec.password || '',
      maxClicks: spec.maxClicks ? String(spec.maxClicks) : '',
      expiresAt: spec.expiresAt ? new Date(spec.expiresAt).toISOString().slice(0, 16) : '',
    });
    setShowEditModal('shortener');
  };

  const handleUpdateShortener = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/microsaas/${editingItem.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editShortenerForm.title,
          spec: {
            ...editingItem.spec,
            ...editShortenerForm,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update short link');
      setShowEditModal(null);
      setSuccessMsg('Short link updated successfully!');
      setTimeout(() => setSuccessMsg(null), 3000);
      fetchItems();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Menu / Catalog Edit Handler (reuses shared front-view CatalogFrontEditorModal)
  const toCatalogStatePayload = (item: MicroItem): CatalogStatePayload => {
    const spec = item.spec || {};
    const mode: CatalogMode =
      spec.catalogMode && spec.catalogMode in CATALOG_MODE_PRESETS
        ? spec.catalogMode
        : 'restaurant';
    const preset = CATALOG_MODE_PRESETS[mode];
    const themePreset =
      spec.themePreset && spec.themePreset in CATALOG_THEMES
        ? spec.themePreset
        : preset.defaultTheme;
    const fs = spec.featuredShowcase || {};
    return {
      title: item.title || '',
      currency: spec.currency || '$',
      catalogMode: mode,
      themePreset,
      accentColor: spec.accentColor || CATALOG_THEMES[themePreset as keyof typeof CATALOG_THEMES].accent,
      subtitle: typeof spec.subtitle === 'string' ? spec.subtitle : preset.defaultSubtitle,
      tagline: typeof spec.tagline === 'string' ? spec.tagline : '',
      logoUrl: spec.logoUrl || '',
      bannerUrl: spec.bannerUrl || '',
      headerCtaLabel: spec.headerCtaLabel || '',
      headerCtaUrl: spec.headerCtaUrl || '',
      showSearch: spec.showSearch !== false,
      searchPlaceholder: spec.searchPlaceholder || preset.defaultSearchPlaceholder,
      filterMode: spec.filterMode || preset.defaultFilterMode,
      customFilterTags: Array.isArray(spec.customFilterTags) ? spec.customFilterTags : [],
      displayMode: spec.displayMode === 'list' ? 'list' : 'cards',
      showViewToggle: spec.showViewToggle !== false,
      footerLabel: spec.footerLabel || preset.defaultFooterLabel,
      enableWishlist: spec.enableWishlist !== false,
      enableCart: spec.enableCart !== false,
      whatsappNumber: typeof spec.whatsappNumber === 'string' ? spec.whatsappNumber : '',
      orderEmailEnabled: Boolean(spec.orderEmailEnabled),
      orderNotificationEmail: typeof spec.orderNotificationEmail === 'string' ? spec.orderNotificationEmail : '',
      featuredShowcase: {
        enabled: Boolean(fs.enabled),
        imageUrl: fs.imageUrl || '',
        galleryUrls: Array.isArray(fs.galleryUrls) ? fs.galleryUrls : [],
        badge: fs.badge || '',
        title: fs.title || '',
        subtitle: fs.subtitle || '',
        description: fs.description || '',
        price: fs.price || '',
        ctaLabel: fs.ctaLabel || '',
        ctaUrl: fs.ctaUrl || '',
      },
      sections: Array.isArray(spec.sections) ? JSON.parse(JSON.stringify(spec.sections)) : [],
    };
  };

  const handleOpenEditMenu = (item: MicroItem) => {
    setCatalogEditorItem(item);
  };

  // Wi-Fi Edit Handlers
  const handleOpenEditWifi = (item: MicroItem) => {
    setEditingItem(item);
    const spec = item.spec || {};
    setEditWifiForm({
      ssid: spec.ssid || '',
      password: spec.password || '',
      authType: spec.authType || 'WPA',
      isHidden: Boolean(spec.isHidden),
      location: spec.location || '',
      welcomeMessage: spec.welcomeMessage || '',
      bannerUrl: spec.bannerUrl || '',
      logoUrl: spec.logoUrl || '',
      sovereignMode: Boolean(spec.sovereignMode),
      revoked: Boolean(spec.revoked),
      accessCode: spec.accessCode || '',
      expiresAt: spec.expiresAt ? String(spec.expiresAt).slice(0, 16) : '',
      maxConnections: spec.maxConnections ? String(spec.maxConnections) : '',
    });
    setShowEditModal('wifi');
  };

  const handleUpdateWifi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const escWifi = (v: string) => v.replace(/[\r\n\0]/g, '').replace(/([\\;,:"])/g, '\\$1');
      const wifiQrString =
        editWifiForm.authType === 'nopass'
          ? `WIFI:T:nopass;S:${escWifi(editWifiForm.ssid)};P:;H:${editWifiForm.isHidden ? 'true' : 'false'};;`
          : `WIFI:T:${editWifiForm.authType};S:${escWifi(editWifiForm.ssid)};P:${escWifi(editWifiForm.password)};H:${editWifiForm.isHidden ? 'true' : 'false'};;`;
      const rawExp = editWifiForm.expiresAt.trim();
      const expiresAtIso = rawExp && Number.isFinite(Date.parse(rawExp)) ? new Date(rawExp).toISOString() : null;
      const maxConnNum = Number(editWifiForm.maxConnections);
      const maxConnections = Number.isFinite(maxConnNum) && maxConnNum > 0 ? Math.floor(maxConnNum) : null;
      const res = await fetch(`/api/microsaas/${editingItem.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editWifiForm.ssid,
          spec: {
            ...editingItem.spec,
            ...editWifiForm,
            accessCode: editWifiForm.accessCode.trim() || null,
            expiresAt: expiresAtIso,
            maxConnections,
            wifiQrString,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update Wi-Fi card');
      setShowEditModal(null);
      setSuccessMsg('Wi-Fi access card updated successfully!');
      setTimeout(() => setSuccessMsg(null), 3000);
      fetchItems();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className={hideHeader ? 'w-full space-y-6 text-[#11140F] dark:text-white transition-colors' : 'w-full rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#11140F] p-4 sm:p-7 shadow-xs space-y-6 text-[#11140F] dark:text-white transition-colors'}>
      {/* Header & Tabs (Shown in All-Tools view; omitted in focused sidebar views where WorkspaceShell renders the page header) */}
      {!hideHeader && (
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#11140F]/10 dark:border-white/10 pb-5">
        <div>
          <h2 className="text-lg font-semibold text-[#11140F] dark:text-white tracking-tight">
            Business Apps &amp; Services
          </h2>
          <p className="text-xs sm:text-[13px] text-[#11140F]/55 dark:text-white/55 mt-0.5">
            Mailing lists, digital vCards, smart shortlinks, contactless menus, and guest Wi-Fi portals.
          </p>
        </div>

        {/* Responsive Tab Switcher */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 max-w-full no-scrollbar">
          {[
            { id: 'mailing', label: 'Mailing Lists', count: undefined, icon: Mail },
            { id: 'vcard', label: 'vCards', count: vcards.length, icon: Contact },
            { id: 'shortener', label: 'Shortener', count: shorteners.length, icon: Link2 },
            { id: 'menu', label: 'Menus & Catalogs', count: menus.length, icon: Utensils },
            { id: 'wifi', label: 'Wi-Fi', count: wifis.length, icon: Wifi },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F]'
                    : 'text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5 opacity-80" />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span className="text-[10px] font-mono opacity-70">
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      )}

      {/* Global Alerts */}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* TAB 1: MAILING LISTS */}
      {activeTab === 'mailing' && (
        <div>
          <CustomerMailingListManager userTier={userTier} isAdmin={isAdmin} />
        </div>
      )}

      {/* TAB 2: DIGITAL VCARD */}
      {activeTab === 'vcard' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F7F8F5] dark:bg-[#0E1017] p-4 rounded-xl border border-[#11140F]/5 dark:border-white/10">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-[#11140F] dark:text-white">Digital Business Cards (vCard 3.0)</h3>
                <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-md bg-[#11140F]/5 dark:bg-white/10 text-[#11140F]/70 dark:text-white/70">
                  {vcards.filter((v) => v.active).length} / {entitlements.microsaas.vcard === null ? 'Unlimited' : entitlements.microsaas.vcard} published
                </span>
              </div>
              <p className="text-xs text-[#11140F]/60 dark:text-white/60 mt-1">
                Modern scannable networking card. Supports one-tap RFC 6350 phone contact save and contact exchange leads.
              </p>
            </div>
            <button
              type="button"
              data-tour="vcard-create-btn"
              onClick={() => setShowVCardModal(true)}
              className="min-h-[44px] py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 transition-all inline-flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs whitespace-nowrap self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create vCard</span>
            </button>
          </div>

          {loading ? (
            <VCardToolSkeleton />
          ) : vcards.length === 0 ? (
            <div className="py-12 text-center border-2 border-dashed border-[#11140F]/10 dark:border-white/10 rounded-2xl p-6 space-y-3">
              <Contact className="w-8 h-8 mx-auto text-[#11140F]/30 dark:text-white/30" />
              <div className="text-sm font-semibold text-[#11140F] dark:text-white">No Digital vCards Created Yet</div>
              <p className="text-xs text-[#11140F]/60 dark:text-white/60 max-w-sm mx-auto">
                Create your first digital business card. Share your contact info, social profiles, and allow people to exchange contacts with you.
              </p>
              <button
                type="button"
                data-tour="vcard-create-btn"
                onClick={() => setShowVCardModal(true)}
                className="py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Your First vCard</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {vcards.map((card) => {
                const spec = card.spec || {};
                return (
                  <div
                    key={card.id}
                    className={`p-5 rounded-2xl transition-all flex flex-col justify-between gap-4 shadow-xs ${
                      !card.active
                        ? 'border-2 border-dashed border-amber-400/75 dark:border-amber-400/45 bg-amber-50/40 dark:bg-amber-950/15'
                        : 'border border-[#11140F]/12 dark:border-white/12 bg-white dark:bg-[#11140F] hover:border-[#007A52]/35 dark:hover:border-[#00E9A3]/35'
                    }`}
                  >
                    <div className="space-y-3.5">
                      {/* Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {spec.avatarUrl ? (
                            <img
                              src={getOptimizedStorageUrl(spec.avatarUrl)}
                              alt={card.title}
                              loading="lazy"
                              decoding="async"
                              className="w-11 h-11 rounded-full object-cover ring-2 ring-[#34D399]/25 shrink-0 bg-black/10"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#2F6B4F] to-[#11140F] text-white flex items-center justify-center font-bold text-sm shrink-0">
                              {card.title.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <h4 className="text-[14.5px] font-bold text-[#11140F] dark:text-white truncate">{card.title}</h4>
                              {card.active ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-[#007A52]/12 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] border border-[#007A52]/25 dark:border-[#00E9A3]/30 shrink-0">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#007A52] dark:bg-[#00E9A3]" />
                                  Live
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-bold px-2 py-0.5 rounded-full bg-amber-500/18 text-amber-800 dark:text-amber-300 border border-amber-500/40 shrink-0">
                                  <span className="w-1.5 h-1.5 rounded-full border border-amber-600 dark:border-amber-300" />
                                  Draft
                                </span>
                              )}
                            </div>
                            <p className="text-[12px] text-[#2F6B4F] dark:text-[#34D399] font-medium truncate">
                              {spec.title || 'Professional'}{spec.company ? ` · ${spec.company}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setAnalyticsItem(card)}
                            className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#EAECE6] dark:hover:bg-white/10 text-[#11140F]/80 dark:text-white/80 border border-[#11140F]/10 dark:border-white/10 cursor-pointer inline-flex items-center gap-1"
                            title="View visits & device analytics"
                          >
                            <BarChart3 className="w-3 h-3 text-[#2F6B4F] dark:text-[#34D399]" />
                            <span>{card.scansCount === 1 ? '1 visit' : `${card.scansCount} visits`}</span>
                          </button>
                        </div>
                      </div>

                      {/* Clean Contact & Route Rows */}
                      <div className="space-y-1.5 text-[12px] text-[#11140F]/70 dark:text-white/70">
                        {spec.email && (
                          <div className="flex items-center gap-2 min-w-0">
                            <Mail className="w-3.5 h-3.5 text-[#11140F]/40 dark:text-white/40 shrink-0" />
                            <span className="truncate">{spec.email}</span>
                          </div>
                        )}
                        {spec.phone && (
                          <div className="flex items-center gap-2 min-w-0">
                            <Phone className="w-3.5 h-3.5 text-[#11140F]/40 dark:text-white/40 shrink-0" />
                            <span className="truncate">{spec.phone}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] font-mono text-[#11140F]/50 dark:text-white/50">
                          <span className="truncate">/c/{card.slug}</span>
                          <span className="shrink-0">
                            {entitlements.branded_footer ? 'Watermarked' : 'White-Label Clean'}
                            {entitlements.custom_domains === null || entitlements.custom_domains > 0 ? ' · Custom Domain' : ''}
                          </span>
                        </div>
                      </div>

                      {/* Leads Strip */}
                      {Array.isArray(spec.leads) && spec.leads.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setLeadsModalCard(card)}
                          className="w-full py-2 px-3 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.04] hover:bg-[#EAECE6] dark:hover:bg-white/[0.08] text-[#11140F] dark:text-white text-xs font-semibold border border-[#11140F]/10 dark:border-white/10 transition-colors flex items-center justify-between cursor-pointer group"
                        >
                          <span className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-[#34D399]" />
                            <span>{spec.leads.length} Contact{spec.leads.length === 1 ? '' : 's'} Exchanged</span>
                          </span>
                          <span className="text-[11px] font-mono text-[#2F6B4F] dark:text-[#34D399] group-hover:translate-x-0.5 transition-transform">
                            Manage Leads →
                          </span>
                        </button>
                      ) : (
                        <div className="py-1.5 px-3 rounded-xl border border-dashed border-[#11140F]/10 dark:border-white/10 flex items-center gap-2 text-[11px] text-[#11140F]/45 dark:text-white/45">
                          <Users className="w-3.5 h-3.5 shrink-0" />
                          <span>No contacts exchanged yet</span>
                        </div>
                      )}
                    </div>

                    {/* Unified Clean Footer Actions */}
                    <div className="pt-3 border-t border-[#11140F]/8 dark:border-white/10 space-y-2">
                      <div className="grid grid-cols-3 gap-1.5">
                        <a
                          href={`/c/${card.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-[#11140F]/8 dark:border-white/10"
                          title={card.active ? 'Open Live Card' : 'Preview Draft Card'}
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" />
                          <span>{card.active ? 'View' : 'View draft'}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            openShareModal(
                              `/c/${card.slug}${
                                card.updatedAt ? `?v=${new Date(card.updatedAt).getTime()}` : ''
                              }`,
                              card,
                              'Digital Card',
                              card.spec?.role || card.spec?.company || 'Digital contact card'
                            )
                          }
                          className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/8 dark:border-white/10"
                          title="Share card & QR"
                        >
                          <Share2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Share</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditVcard(card)}
                          className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/8 dark:border-white/10"
                          title="Edit vCard"
                        >
                          <Pencil className="w-3.5 h-3.5 shrink-0" />
                          <span>Edit</span>
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {!card.active && (() => {
                          const lc = spec.lifecycle;
                          const isExpired = lc?.state === 'paused_paywall' || lc?.state === 'archived';
                          const canExtend = lc?.state === 'paused_paywall' && !lc?.extensionUsed;
                          if (isExpired) {
                            return (
                              <>
                                <a
                                  href="/pricing?plan=pro"
                                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#09110D] text-xs font-semibold inline-flex items-center whitespace-nowrap"
                                >
                                  Upgrade to Pro
                                </a>
                                {canExtend && (
                                  <button
                                    type="button"
                                    disabled={extendingItemId === card.id}
                                    onClick={() => extendExistingItem(card)}
                                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] border border-[#11140F]/12 dark:border-white/15 text-[#11140F] dark:text-white text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
                                  >
                                    {extendingItemId === card.id ? 'Extending…' : 'Extend by 5 days'}
                                  </button>
                                )}
                              </>
                            );
                          }
                          return (
                            <button
                              type="button"
                              disabled={publishingItemId === card.id}
                              onClick={() => publishExistingItem(card)}
                              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#09110D] text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              {publishingItemId === card.id ? 'Publishing…' : 'Publish'}
                            </button>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={() => setAnalyticsItem(card)}
                          className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/12 dark:border-white/12"
                          title="View Scan & Visit Analytics"
                        >
                          <BarChart3 className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                          <span>Stats</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPrintVcard(card)}
                          className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/12 dark:border-white/12"
                          title="Print QR Card"
                        >
                          <Printer className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                          <span>Print</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmTarget({ id: card.id, title: card.title || 'Digital Card' })}
                          disabled={actionLoading}
                          className="min-w-[36px] min-h-[36px] p-2 text-[#11140F]/45 dark:text-white/45 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition-colors cursor-pointer border border-[#11140F]/10 dark:border-white/10 hover:border-red-500/25 shrink-0 flex items-center justify-center"
                          title="Delete Card"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LINK SHORTENER */}
      {activeTab === 'shortener' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F7F8F5] dark:bg-[#0E1017] p-4 rounded-xl border border-[#11140F]/5 dark:border-white/10">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-[#11140F] dark:text-white">Branded Link Shortener (307 Engine)</h3>
                <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-md bg-[#11140F]/5 dark:bg-white/10 text-[#11140F]/70 dark:text-white/70">
                  {shorteners.filter((s) => s.active).length} / {entitlements.microsaas.shortener === null ? 'Unlimited' : entitlements.microsaas.shortener} published
                </span>
                <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 flex items-center gap-1">
                  <BarChart3 className="w-3 h-3" />
                  {shorteners.reduce((sum, s) => sum + (s.scansCount || 0), 0)} total clicks
                </span>
              </div>
              <p className="text-xs text-[#11140F]/60 dark:text-white/60 mt-0.5">
                High-speed short links with UTM campaign auto-tagging and device OS routing (iOS vs Android).
              </p>
            </div>
            <button
              type="button"
              data-tour="shortener-create-btn"
              onClick={() => setShowShortenerModal(true)}
              className="min-h-[44px] py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 transition-all inline-flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs whitespace-nowrap self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Short Link</span>
            </button>
          </div>

          {loading ? (
            <ShortenerToolSkeleton />
          ) : shorteners.length === 0 ? (
            <div className="py-12 text-center border-2 border-dashed border-[#11140F]/10 dark:border-white/10 rounded-2xl p-6 space-y-3">
              <Link2 className="w-8 h-8 mx-auto text-[#11140F]/30 dark:text-white/30" />
              <div className="text-sm font-semibold text-[#11140F] dark:text-white">No Short Links Created Yet</div>
              <p className="text-xs text-[#11140F]/60 dark:text-white/60 max-w-sm mx-auto">
                Shorten long URLs with custom vanity slugs, UTM analytics tags, and smart device OS routing.
              </p>
              <button
                type="button"
                onClick={() => setShowShortenerModal(true)}
                className="py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Short Link</span>
              </button>
            </div>
          ) : (
            <>
              {/* Mobile Cards View */}
              <div className="grid grid-cols-1 gap-3 md:hidden">
                {shorteners.map((link) => {
                  const spec = link.spec || {};
                  const shortPath = spec.rootShortCode ? `/${spec.rootShortCode}` : `/s/${link.slug}`;
                  return (
                    <div
                      key={link.id}
                      className={`p-4 rounded-2xl space-y-3 overflow-hidden shadow-xs ${
                        !link.active
                          ? 'border-2 border-dashed border-amber-400/75 dark:border-amber-400/45 bg-amber-50/40 dark:bg-amber-950/15'
                          : 'border border-[#11140F]/12 dark:border-white/12 bg-white dark:bg-[#11140F]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-bold text-sm text-[#11140F] dark:text-white truncate">{link.title}</span>
                            {link.active ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-[#007A52]/12 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] border border-[#007A52]/25 dark:border-[#00E9A3]/30 shrink-0">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#007A52] dark:bg-[#00E9A3]" />
                                Live
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-bold px-2 py-0.5 rounded-full bg-amber-500/18 text-amber-800 dark:text-amber-300 border border-amber-500/40 shrink-0">
                                <span className="w-1.5 h-1.5 rounded-full border border-amber-600 dark:border-amber-300" />
                                Draft
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-xs text-[#2F6B4F] dark:text-[#34D399] font-semibold truncate">
                            {shortPath}
                          </div>
                          <div className="font-mono text-[11px] text-[#11140F]/50 dark:text-white/50 truncate mt-0.5">
                            {spec.destinationUrl}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setAnalyticsItem(link)}
                            className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full bg-[#F4F6F2] dark:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 border border-[#11140F]/10 dark:border-white/10 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <BarChart3 className="w-3 h-3 text-[#2F6B4F] dark:text-[#34D399]" />
                            <span>{link.scansCount} clicks</span>
                          </button>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#11140F]/8 dark:border-white/10 space-y-2">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          <a
                            href={shortPath}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[36px] px-2 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 border border-[#11140F]/8 dark:border-white/10"
                          >
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            <span>Open</span>
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              openShareModal(shortPath, link, 'Short Link', link.spec?.destinationUrl || undefined)
                            }
                            className="min-h-[36px] px-2 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer border border-[#11140F]/8 dark:border-white/10"
                            title="Share link & QR"
                          >
                            <Share2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Share</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyLink(shortPath, link.id)}
                            className="min-h-[36px] px-2 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer border border-[#11140F]/8 dark:border-white/10"
                          >
                            {copiedId === link.id ? <Check className="w-3.5 h-3.5 text-[#34D399] shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                            <span>{copiedId === link.id ? 'Copied' : 'Copy'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEditShortener(link)}
                            className="min-h-[36px] px-2 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer border border-[#11140F]/8 dark:border-white/10"
                          >
                            <Pencil className="w-3.5 h-3.5 shrink-0" />
                            <span>Edit</span>
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {!link.active && (
                            <>
                              <button
                                type="button"
                                disabled={publishingItemId === link.id}
                                onClick={() => publishExistingItem(link)}
                                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#09110D] text-xs font-semibold cursor-pointer whitespace-nowrap"
                              >
                                {publishingItemId === link.id ? 'Publishing…' : 'Publish'}
                              </button>
                              <a
                                href={shortPath}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1 border border-[#11140F]/12 dark:border-white/12 whitespace-nowrap"
                                title="Preview Draft Redirect"
                              >
                                <Eye className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                                <span>Draft</span>
                              </a>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setQuickQrItem(link)}
                            className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer border border-[#11140F]/12 dark:border-white/12"
                          >
                            <QrCode className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                            <span>QR</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setAnalyticsItem(link)}
                            className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer border border-[#11140F]/12 dark:border-white/12"
                          >
                            <BarChart3 className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                            <span>Stats</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPrintLink(link)}
                            className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer border border-[#11140F]/12 dark:border-white/12"
                          >
                            <Printer className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                            <span>Print</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmTarget({ id: link.id, title: link.title || 'Short Link' })}
                            className="min-w-[36px] min-h-[36px] p-2 rounded-xl text-[#11140F]/45 dark:text-white/45 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 border border-[#11140F]/10 dark:border-white/10 hover:border-red-500/25 cursor-pointer shrink-0 flex items-center justify-center"
                            title="Delete Link"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#11140F]/10 dark:border-white/10 text-[#11140F]/45 dark:text-white/40 text-[10.5px] uppercase tracking-wider font-mono">
                    <th className="pb-2.5 pr-4 font-medium">Link</th>
                    <th className="pb-2.5 pr-4 font-medium">Destination</th>
                    <th className="pb-2.5 pr-4 font-medium">Config</th>
                    <th className="pb-2.5 pr-6 font-medium text-right">Clicks</th>
                    <th className="pb-2.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#11140F]/[0.06] dark:divide-white/[0.06]">
                  {shorteners.map((link) => {
                    const spec = link.spec || {};
                    const shortPath = spec.rootShortCode ? `/${spec.rootShortCode}` : `/s/${link.slug}`;
                    const metaTags: Array<{ label: string; warn?: boolean }> = [];
                    if (spec.utmCampaign) metaTags.push({ label: 'UTM' });
                    if (spec.iosUrl || spec.androidUrl) metaTags.push({ label: 'OS Route' });
                    if (spec.ogTitle || spec.ogImage) metaTags.push({ label: 'OG' });
                    if (spec.password) metaTags.push({ label: 'PIN' });
                    if (spec.maxClicks) metaTags.push({ label: `Cap ${spec.maxClicks}` });
                    if (spec.expiresAt) {
                      metaTags.push({
                        label: `Exp ${new Date(spec.expiresAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`,
                        warn: true,
                      });
                    }
                    const iconBtn =
                      'w-7 h-7 rounded-md inline-flex items-center justify-center text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/[0.06] dark:hover:bg-white/[0.08] transition-colors cursor-pointer';
                    return (
                      <tr
                        key={link.id}
                        className={`transition-colors ${
                          !link.active
                            ? 'bg-[#11140F]/[0.02] dark:bg-white/[0.02] hover:bg-[#11140F]/[0.035] dark:hover:bg-white/[0.04] border-l-2 border-l-[#11140F]/30 dark:border-l-white/30'
                            : 'hover:bg-[#11140F]/[0.02] dark:hover:bg-white/[0.03]'
                        }`}
                      >
                        <td className={`py-3.5 pr-4 max-w-[280px] ${!link.active ? 'pl-3' : ''}`}>
                          <div className="font-semibold text-[13.5px] leading-snug text-[#11140F] dark:text-white truncate">
                            {link.title}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="font-mono text-[11.5px] text-[#007A52] dark:text-[#00E9A3] font-medium">
                              {shortPath}
                            </span>
                            {link.active ? (
                              <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#11140F]/50 dark:text-white/50">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#007A52] dark:bg-[#00E9A3]" />
                                Live
                              </span>
                            ) : (
                              <span className="px-1.5 py-px rounded text-[10px] font-medium bg-amber-50 dark:bg-amber-500/12 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-500/25">
                                Draft
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 max-w-[220px] truncate text-[#11140F]/55 dark:text-white/55 font-mono text-[11px]">
                          {spec.destinationUrl}
                        </td>
                        <td className="py-3.5 pr-4">
                          {metaTags.length === 0 ? (
                            <span className="text-[11px] text-[#11140F]/30 dark:text-white/30">—</span>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1">
                              {metaTags.map((tag) => (
                                <span
                                  key={tag.label}
                                  className={`px-1.5 py-0.5 rounded text-[10.5px] font-medium whitespace-nowrap ${
                                    tag.warn
                                      ? 'bg-rose-500/[0.08] text-rose-700 dark:text-rose-300'
                                      : 'bg-[#11140F]/[0.045] dark:bg-white/[0.06] text-[#11140F]/65 dark:text-white/60'
                                  }`}
                                >
                                  {tag.label}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 pr-6 text-right font-mono font-semibold text-[13px] tabular-nums text-[#11140F] dark:text-white">
                          <button
                            type="button"
                            onClick={() => setAnalyticsItem(link)}
                            className="px-1.5 py-0.5 rounded hover:bg-[#11140F]/[0.06] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
                            title="View click analytics"
                          >
                            {link.scansCount}
                          </button>
                        </td>
                        <td className="py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-0.5">
                            {!link.active && (
                              <button
                                type="button"
                                disabled={publishingItemId === link.id}
                                onClick={() => publishExistingItem(link)}
                                className="h-7 px-2.5 mr-1.5 rounded-md bg-[#11140F] hover:bg-[#11140F]/85 dark:bg-[#00E9A3] dark:hover:bg-[#34D59A] text-white dark:text-[#05120C] text-[11px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
                                title="Publish this short link live"
                              >
                                <Send className="w-3 h-3" />
                                <span>{publishingItemId === link.id ? 'Publishing…' : 'Publish'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setAnalyticsItem(link)}
                              className={iconBtn}
                              title="Analytics"
                            >
                              <BarChart3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                openShareModal(shortPath, link, 'Short Link', link.spec?.destinationUrl || undefined)
                              }
                              className={iconBtn}
                              title="Share link & QR"
                              aria-label="Share link and QR"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopyLink(shortPath, link.id)}
                              className={iconBtn}
                              title="Copy short URL"
                            >
                              {copiedId === link.id ? (
                                <Check className="w-3.5 h-3.5 text-[#007A52] dark:text-[#00E9A3]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <a
                              href={shortPath}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={iconBtn}
                              title={link.active ? 'Open live link' : 'Preview draft'}
                            >
                              {link.active ? <ExternalLink className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </a>
                            <button
                              type="button"
                              onClick={() => setQuickQrItem(link)}
                              className={iconBtn}
                              title="QR code"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEditShortener(link)}
                              className={iconBtn}
                              title="Edit"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPrintLink(link)}
                              className={iconBtn}
                              title="Print sign"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmTarget({ id: link.id, title: link.title || 'Short Link' })}
                              className="w-7 h-7 rounded-md inline-flex items-center justify-center text-[#11140F]/40 dark:text-white/40 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      )}

      {/* TAB 4: RESTAURANT MENU */}
      {activeTab === 'menu' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F7F8F5] dark:bg-[#0E1017] p-4 rounded-xl border border-[#11140F]/5 dark:border-white/10">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-[#11140F] dark:text-white">Customizable Business Profiles</h3>
                {entitlements.microsaas.menu === null || entitlements.microsaas.menu > 0 ? (
                  <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-md bg-surface-2 text-muted-foreground">
                    {menus.filter((m) => m.active).length} / {entitlements.microsaas.menu === null ? 'Unlimited' : entitlements.microsaas.menu} published
                  </span>
                ) : (
                  <PremiumTag tier="pro" label="Business Profile" />
                )}
              </div>
              <p className="text-xs text-[#11140F]/60 dark:text-white/60 mt-0.5">
                Build customizable storefronts, jewelry lookbooks, product catalogs, or digital menus with live front-view editing.
              </p>
            </div>

            <button
              type="button"
              data-tour="menu-create-btn"
              onClick={() => setShowMenuModal(true)}
              className="min-h-[44px] py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 transition-all inline-flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs whitespace-nowrap self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Business Profile</span>
            </button>
          </div>

          {loading ? (
            <MenuToolSkeleton />
          ) : menus.length === 0 ? (
            <div className="py-12 text-center border-2 border-dashed border-[#11140F]/10 dark:border-white/10 rounded-2xl p-6 space-y-3">
              <Sparkles className="w-8 h-8 mx-auto text-[#11140F]/30 dark:text-white/30" />
              <div className="text-sm font-semibold text-[#11140F] dark:text-white">No Business Profiles Created Yet</div>
              <p className="text-xs text-[#11140F]/60 dark:text-white/60 max-w-sm mx-auto">
                Create a customizable storefront profile, jewelry lookbook, product catalog, or digital menu with live front-view editing.
              </p>
              <button
                type="button"
                onClick={() => setShowMenuModal(true)}
                className="py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Your First Business Profile</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {menus.map((menu) => {
                const spec = menu.spec || {};
                const sectionsCount = Array.isArray(spec.sections) ? spec.sections.length : 0;
                return (
                  <div
                    key={menu.id}
                    className={`p-5 rounded-2xl transition-all flex flex-col justify-between gap-4 shadow-xs overflow-hidden ${
                      !menu.active
                        ? 'border-2 border-dashed border-amber-400/75 dark:border-amber-400/45 bg-amber-50/40 dark:bg-amber-950/15'
                        : 'border border-[#11140F]/12 dark:border-white/12 bg-white dark:bg-[#11140F] hover:border-[#007A52]/35 dark:hover:border-[#00E9A3]/35'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                            <h4 className="text-[14.5px] font-bold text-[#11140F] dark:text-white truncate">{menu.title}</h4>
                            {menu.active ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-[#007A52]/12 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] border border-[#007A52]/25 dark:border-[#00E9A3]/30 shrink-0">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#007A52] dark:bg-[#00E9A3]" />
                                Live
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-bold px-2 py-0.5 rounded-full bg-amber-500/18 text-amber-800 dark:text-amber-300 border border-amber-500/40 shrink-0">
                                <span className="w-1.5 h-1.5 rounded-full border border-amber-600 dark:border-amber-300" />
                                {spec.lifecycle?.state === 'paused_paywall'
                                  ? 'Expired'
                                  : spec.lifecycle?.state === 'archived'
                                  ? 'Taken down'
                                  : 'Draft'}
                              </span>
                            )}
                            {menu.active && spec.lifecycle?.freeEndsAt && !spec.lifecycle?.extensionUsed && (() => {
                              const daysLeft = Math.max(0, Math.ceil((Date.parse(spec.lifecycle.freeEndsAt) - Date.now()) / 86_400_000));
                              if (daysLeft > 10) return null;
                              return (
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
                                  {daysLeft}d left
                                </span>
                              );
                            })()}
                          </div>
                          <p className="text-[12px] text-[#2F6B4F] dark:text-[#34D399] font-medium truncate">
                            {sectionsCount} {spec.catalogMode && spec.catalogMode !== 'restaurant' ? 'Collections' : 'Categories'} · {spec.currency || '$'}
                          </p>
                          {spec.subtitle && (
                            <p className="text-[11px] text-[#11140F]/55 dark:text-white/55 truncate mt-0.5">
                              {spec.subtitle}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setAnalyticsItem(menu)}
                            className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#EAECE6] dark:hover:bg-white/10 text-[#11140F]/80 dark:text-white/80 border border-[#11140F]/10 dark:border-white/10 cursor-pointer inline-flex items-center gap-1"
                            title="View scan & device analytics"
                          >
                            <BarChart3 className="w-3 h-3 text-[#2F6B4F] dark:text-[#34D399]" />
                            <span>{menu.scansCount === 1 ? '1 scan' : `${menu.scansCount} scans`}</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#11140F]/50 dark:text-white/50">
                        <span className="truncate">/m/{menu.slug}</span>
                        <span className="truncate shrink-0">
                          {spec.catalogMode === 'jewelry' ? 'Lookbook' : spec.catalogMode === 'retail' ? 'Catalog' : spec.catalogMode === 'custom' ? 'Showcase' : 'Menu'}
                          {` · ${spec.displayMode === 'list' ? 'List' : 'Cards'}`}
                          {spec.featuredShowcase?.enabled ? ' · Spotlight' : ''}
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#11140F]/8 dark:border-white/10 space-y-2">
                      <div className="grid grid-cols-3 gap-1.5">
                        <a
                          href={`/m/${menu.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-[#11140F]/8 dark:border-white/10"
                          title={menu.active ? 'Open Live Page' : 'Preview Draft Page'}
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" />
                          <span>{menu.active ? 'View' : 'View draft'}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            openShareModal(
                              `/m/${menu.slug}`,
                              menu,
                              'Business Profile',
                              menu.spec?.subtitle || 'Menu & business catalog'
                            )
                          }
                          className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/8 dark:border-white/10"
                          title="Share page & QR"
                        >
                          <Share2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Share</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditMenu(menu)}
                          className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/8 dark:border-white/10"
                          title="Edit Catalog & Collections"
                        >
                          <Pencil className="w-3.5 h-3.5 shrink-0" />
                          <span>Edit</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {!menu.active && (() => {
                          const lc = spec.lifecycle;
                          const isExpired = lc?.state === 'paused_paywall' || lc?.state === 'archived';
                          const canExtend = lc?.state === 'paused_paywall' && !lc?.extensionUsed;
                          if (isExpired) {
                            return (
                              <>
                                <a
                                  href="/pricing?plan=pro"
                                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#09110D] text-xs font-semibold inline-flex items-center whitespace-nowrap"
                                >
                                  Upgrade to Pro
                                </a>
                                {canExtend && (
                                  <button
                                    type="button"
                                    disabled={extendingItemId === menu.id}
                                    onClick={() => extendExistingItem(menu)}
                                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] border border-[#11140F]/12 dark:border-white/15 text-[#11140F] dark:text-white text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
                                  >
                                    {extendingItemId === menu.id ? 'Extending…' : 'Extend by 5 days'}
                                  </button>
                                )}
                              </>
                            );
                          }
                          return (
                            <button
                              type="button"
                              disabled={publishingItemId === menu.id}
                              onClick={() => publishExistingItem(menu)}
                              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#09110D] text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              {publishingItemId === menu.id ? 'Publishing…' : 'Publish'}
                            </button>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={() => setAnalyticsItem(menu)}
                          className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/12 dark:border-white/12"
                          title="View Scan Analytics"
                        >
                          <BarChart3 className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                          <span>Stats</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPrintMenu(menu)}
                          className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/12 dark:border-white/12"
                          title="Print Stand / Table Tent QR"
                        >
                          <Printer className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                          <span>Print</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmTarget({ id: menu.id, title: menu.title || 'Business Profile' })}
                          disabled={actionLoading}
                          className="min-w-[36px] min-h-[36px] p-2 rounded-xl text-[#11140F]/45 dark:text-white/45 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer border border-[#11140F]/10 dark:border-white/10 hover:border-red-500/25 shrink-0 flex items-center justify-center"
                          title="Delete Profile"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: DYNAMIC WI-FI */}
      {activeTab === 'wifi' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F7F8F5] dark:bg-[#0E1017] p-4 rounded-xl border border-[#11140F]/5 dark:border-white/10">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-[#11140F] dark:text-white">Dynamic Guest Wi-Fi Sharing</h3>
                <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-md bg-[#11140F]/5 dark:bg-white/10 text-[#11140F]/70 dark:text-white/70">
                  {wifis.filter((w) => w.active).length} / {entitlements.microsaas.wifi === null ? 'Unlimited' : entitlements.microsaas.wifi} published
                </span>
              </div>
              <p className="text-xs text-[#11140F]/60 dark:text-white/60 mt-0.5">
                Camera auto-connect QR codes for cafes, hotels, and offices. Update network passwords without reprinting physical flyers.
              </p>
            </div>
            <button
              type="button"
              data-tour="wifi-create-btn"
              onClick={() => setShowWifiModal(true)}
              className="min-h-[44px] py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 transition-all inline-flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs whitespace-nowrap self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Wi-Fi QR</span>
            </button>
          </div>

          {loading ? (
            <WifiToolSkeleton />
          ) : wifis.length === 0 ? (
            <div className="py-12 text-center border-2 border-dashed border-[#11140F]/10 dark:border-white/10 rounded-2xl p-6 space-y-3">
              <Wifi className="w-8 h-8 mx-auto text-[#11140F]/30 dark:text-white/30" />
              <div className="text-sm font-semibold text-[#11140F] dark:text-white">No Wi-Fi Cards Created Yet</div>
              <p className="text-xs text-[#11140F]/60 dark:text-white/60 max-w-sm mx-auto">
                Generate an instant-join QR code for guests and customers. Phones connect directly with one tap from the Camera app.
              </p>
              <button
                type="button"
                onClick={() => setShowWifiModal(true)}
                className="py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Wi-Fi QR</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {wifis.map((wifi) => {
                const spec = wifi.spec || {};
                return (
                  <div
                    key={wifi.id}
                    className={`p-5 rounded-2xl transition-all flex flex-col justify-between gap-4 shadow-xs overflow-hidden ${
                      !wifi.active
                        ? 'border-2 border-dashed border-amber-400/75 dark:border-amber-400/45 bg-amber-50/40 dark:bg-amber-950/15'
                        : 'border border-[#11140F]/12 dark:border-white/12 bg-white dark:bg-[#11140F] hover:border-[#007A52]/35 dark:hover:border-[#00E9A3]/35'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-8 h-8 rounded-xl bg-[#34D399]/12 text-[#2F6B4F] dark:text-[#34D399] flex items-center justify-center shrink-0">
                              <Wifi className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <h4 className="text-[14.5px] font-bold text-[#11140F] dark:text-white truncate">{spec.ssid || wifi.title}</h4>
                                {wifi.active ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-[#007A52]/12 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] border border-[#007A52]/25 dark:border-[#00E9A3]/30 shrink-0">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#007A52] dark:bg-[#00E9A3]" />
                                    Live
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-bold px-2 py-0.5 rounded-full bg-amber-500/18 text-amber-800 dark:text-amber-300 border border-amber-500/40 shrink-0">
                                    <span className="w-1.5 h-1.5 rounded-full border border-amber-600 dark:border-amber-300" />
                                    Draft
                                  </span>
                                )}
                              </div>
                              {spec.location ? (
                                <p className="text-xs text-[#11140F]/55 dark:text-white/55 truncate flex items-center gap-1">
                                  <MapPin className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{spec.location}</span>
                                </p>
                              ) : (
                                <p className="text-xs text-[#2F6B4F] dark:text-[#34D399] font-mono">
                                  {spec.authType || 'WPA'} Network
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setAnalyticsItem(wifi)}
                            className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full bg-[#F4F6F2] dark:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 border border-[#11140F]/10 dark:border-white/10 cursor-pointer inline-flex items-center gap-1"
                            title="View Wi-Fi scan analytics"
                          >
                            <BarChart3 className="w-3 h-3 text-[#2F6B4F] dark:text-[#34D399]" />
                            <span>{wifi.scansCount || 0} scans</span>
                          </button>
                        </div>
                      </div>

                      <div className="px-3 py-2 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.04] border border-[#11140F]/8 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                        <span className="flex items-center gap-1.5 text-[#11140F]/60 dark:text-white/60">
                          <Key className="w-3.5 h-3.5 shrink-0" />
                          <span className="font-mono font-semibold text-[#11140F] dark:text-white select-all">
                            {spec.password ? '••••••••••••' : 'Open Network'}
                          </span>
                        </span>
                        <span className="text-[10px] font-mono text-[#11140F]/50 dark:text-white/50">
                          {spec.authType || 'WPA'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#11140F]/50 dark:text-white/50">
                        <span className="truncate">/w/{wifi.slug}</span>
                        <span className="shrink-0">{entitlements.branded_footer ? 'Watermarked' : 'White-Label Clean'}</span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#11140F]/8 dark:border-white/10 space-y-2">
                      <div className="grid grid-cols-3 gap-1.5">
                        <a
                          href={`/w/${wifi.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-[#11140F]/8 dark:border-white/10"
                          title={wifi.active ? 'Open Wi-Fi Page' : 'Preview Draft Wi-Fi Page'}
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" />
                          <span>{wifi.active ? 'View' : 'View draft'}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            openShareModal(
                              `/w/${wifi.slug}`,
                              wifi,
                              'Wi-Fi QR',
                              wifi.spec?.ssid ? `Network: ${wifi.spec.ssid}` : 'Guest Wi-Fi access'
                            )
                          }
                          className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/8 dark:border-white/10"
                          title="Share Wi-Fi QR"
                        >
                          <Share2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Share</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditWifi(wifi)}
                          className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] hover:bg-[#E8EBE3] dark:hover:bg-white/[0.12] text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/8 dark:border-white/10"
                          title="Edit Wi-Fi Network"
                        >
                          <Pencil className="w-3.5 h-3.5 shrink-0" />
                          <span>Edit</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {!wifi.active && (
                          <button
                            type="button"
                            disabled={publishingItemId === wifi.id}
                            onClick={() => publishExistingItem(wifi)}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#09110D] text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            {publishingItemId === wifi.id ? 'Publishing…' : 'Publish'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setAnalyticsItem(wifi)}
                          className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/12 dark:border-white/12"
                          title="View Wi-Fi Scan Analytics"
                        >
                          <BarChart3 className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                          <span>Stats</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPrintWifi(wifi)}
                          className="flex-1 min-h-[36px] px-2.5 py-1.5 rounded-xl bg-transparent hover:bg-[#F4F6F2] dark:hover:bg-white/[0.06] text-[#11140F]/80 dark:text-white/80 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[#11140F]/12 dark:border-white/12"
                          title="Print Wi-Fi QR Card"
                        >
                          <Printer className="w-3.5 h-3.5 shrink-0 text-[#2F6B4F] dark:text-[#34D399]" />
                          <span>Print</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmTarget({ id: wifi.id, title: wifi.title || 'Wi-Fi Network' })}
                          disabled={actionLoading}
                          className="min-w-[36px] min-h-[36px] p-2 rounded-xl text-[#11140F]/45 dark:text-white/45 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer border border-[#11140F]/10 dark:border-white/10 hover:border-red-500/25 shrink-0 flex items-center justify-center"
                          title="Delete Network"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VCARD CREATION MODAL */}
      {showVCardModal && (
        <div
          onClick={() => setShowVCardModal(false)}
          className="fixed inset-0 z-50 bg-[#11140F]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#0E1017] rounded-3xl border border-[#11140F]/10 dark:border-white/10 shadow-2xl max-w-xl w-full p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto text-[#11140F] dark:text-white"
          >
            <div className="flex items-center justify-between border-b border-[#11140F]/10 dark:border-white/10 pb-4">
              <div className="flex items-center gap-2">
                <Contact className="w-5 h-5 text-[#2F6B4F]" />
                <h3 className="text-base font-bold text-[#11140F] dark:text-white">Create Digital Business Card (vCard)</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowVCardModal(false)}
                className="text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form ref={vcardFormRef} onSubmit={handleCreateVCard} className="space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">First Name *</label>
                  <input
                    data-tour="vcard-first-name"
                    type="text"
                    required
                    value={vcardForm.firstName}
                    onChange={(e) => setVcardForm({ ...vcardForm, firstName: e.target.value })}
                    placeholder="e.g. Sarah"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Last Name</label>
                  <input
                    data-tour="vcard-last-name"
                    type="text"
                    value={vcardForm.lastName}
                    onChange={(e) => setVcardForm({ ...vcardForm, lastName: e.target.value })}
                    placeholder="e.g. Jenkins"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Job Title</label>
                  <input
                    data-tour="vcard-title"
                    type="text"
                    value={vcardForm.title}
                    onChange={(e) => setVcardForm({ ...vcardForm, title: e.target.value })}
                    placeholder="e.g. Creative Director"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Company</label>
                  <input
                    data-tour="vcard-company"
                    type="text"
                    value={vcardForm.company}
                    onChange={(e) => setVcardForm({ ...vcardForm, company: e.target.value })}
                    placeholder="e.g. Studio Acme"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Email *</label>
                  <input
                    data-tour="vcard-email"
                    type="email"
                    required
                    value={vcardForm.email}
                    onChange={(e) => setVcardForm({ ...vcardForm, email: e.target.value })}
                    placeholder="e.g. sarah@acme.com"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Phone Number</label>
                  <input
                    data-tour="vcard-phone"
                    type="tel"
                    value={vcardForm.phone}
                    onChange={(e) => setVcardForm({ ...vcardForm, phone: e.target.value })}
                    placeholder="e.g. +1 555-0192"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Website or Portfolio</label>
                <input
                  data-tour="vcard-website"
                  type="url"
                  value={vcardForm.website}
                  onChange={(e) => setVcardForm({ ...vcardForm, website: e.target.value })}
                  placeholder="https://example.com"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Bio / Pitch</label>
                <textarea
                  data-tour="vcard-bio"
                  rows={2}
                  value={vcardForm.bio}
                  onChange={(e) => setVcardForm({ ...vcardForm, bio: e.target.value })}
                  placeholder="Short introduction about yourself or your services..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500 resize-none"
                />
              </div>

              {/* Direct Messaging & Operability */}
              <div data-tour="vcard-socials" className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
                <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
                  Action Tiles & Messaging (Operability)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">WhatsApp Number</label>
                      {vcardForm.phone && vcardForm.whatsapp !== vcardForm.phone && (
                        <button
                          type="button"
                          onClick={() => setVcardForm({ ...vcardForm, whatsapp: vcardForm.phone })}
                          className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono hover:underline cursor-pointer"
                        >
                          Use Phone
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={vcardForm.whatsapp}
                      onChange={(e) => setVcardForm({ ...vcardForm, whatsapp: e.target.value })}
                      placeholder="+234..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Instagram Handle</label>
                    <input
                      type="text"
                      value={vcardForm.instagram}
                      onChange={(e) => setVcardForm({ ...vcardForm, instagram: e.target.value })}
                      placeholder="@yourusername"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Telegram Username</label>
                    <input
                      type="text"
                      value={vcardForm.telegram}
                      onChange={(e) => setVcardForm({ ...vcardForm, telegram: e.target.value })}
                      placeholder="@yourusername"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Office Address / Location</label>
                    <input
                      type="text"
                      value={vcardForm.address}
                      onChange={(e) => setVcardForm({ ...vcardForm, address: e.target.value })}
                      placeholder="e.g. Lagos, Nigeria"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* Bio Hub Links */}
              <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
                      Bio Links ({vcardForm.customLinks.length})
                    </span>
                    <span className="text-[10px] text-[#11140F]/50 dark:text-white/50 block">
                      Custom link buttons on your card profile.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setVcardForm({
                        ...vcardForm,
                        customLinks: [
                          ...vcardForm.customLinks,
                          { id: Date.now().toString(), title: '', url: '' },
                        ],
                      })
                    }
                    className="py-1 px-2.5 rounded-lg bg-emerald-600/10 dark:bg-emerald-400/10 text-emerald-700 dark:text-emerald-300 border border-emerald-600/20 text-xs font-semibold hover:bg-emerald-600/20 transition-all flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Link</span>
                  </button>
                </div>

                {vcardForm.customLinks.length > 0 && (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {vcardForm.customLinks.map((link, idx) => (
                      <div
                        key={link.id || idx}
                        className="p-2.5 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.02] flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={link.title}
                          onChange={(e) => {
                            const next = [...vcardForm.customLinks];
                            next[idx] = { ...next[idx], title: e.target.value };
                            setVcardForm({ ...vcardForm, customLinks: next });
                          }}
                          placeholder="Title (e.g. Portfolio)"
                          className="w-1/2 px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                        />
                        <input
                          type="url"
                          value={link.url}
                          onChange={(e) => {
                            const next = [...vcardForm.customLinks];
                            next[idx] = { ...next[idx], url: e.target.value };
                            setVcardForm({ ...vcardForm, customLinks: next });
                          }}
                          placeholder="https://..."
                          className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...vcardForm.customLinks];
                            next.splice(idx, 1);
                            setVcardForm({ ...vcardForm, customLinks: next });
                          }}
                          className="text-[#11140F]/40 dark:text-white/40 hover:text-red-500 p-1 cursor-pointer"
                          title="Remove Link"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Optional General-Purpose Showcase Pop Cards */}
              {renderVCardShowcaseSection(vcardForm, (patch) =>
                setVcardForm((prev) => ({ ...prev, ...patch }))
              )}

              {renderVCardThemeSection(vcardForm.theme, (themeId) =>
                setVcardForm((prev) => ({ ...prev, theme: themeId }))
              )}

              <SlugAvailabilityField
                type="vcard"
                label="Custom Slug (Optional)"
                value={vcardForm.slug}
                onChange={(slug) => setVcardForm({ ...vcardForm, slug })}
                placeholder="sarah-jenkins"
              />

              {/* Media & Image Uploads */}
              <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 dark:border-white/10 dark:border-white/10 space-y-3">
                <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
                  Media & Visual Branding (Optional)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ImageUploadField
                    label="Profile Photo / Headshot"
                    value={vcardForm.avatarUrl}
                    onChange={(url) => setVcardForm({ ...vcardForm, avatarUrl: url })}
                    variant="avatar"
                  />
                  <ImageUploadField
                    label="Company / Brand Logo"
                    value={vcardForm.logoUrl}
                    onChange={(url) => setVcardForm({ ...vcardForm, logoUrl: url })}
                    variant="logo"
                  />
                </div>
                <ImageUploadField
                  label="Cover Header Banner"
                  value={vcardForm.bannerUrl}
                  onChange={(url) => setVcardForm({ ...vcardForm, bannerUrl: url })}
                  variant="banner"
                />
              </div>

              <div className="pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#11140F]/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowVCardModal(false)}
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <div data-tour="vcard-publish">
                <PublishDraftBar
                  evaluation={evaluatePublishRequirements({
                    userTier,
                    isAdmin,
                    quotas: [
                      {
                        key: 'vcard_slots',
                        neededTotal: vcards.filter((v) => v.active).length + 1,
                        selector: (e) => e.microsaas.vcard,
                      },
                    ],
                  })}
                  onSaveDraft={() => submitCreateVCard('draft')}
                  onPublish={() => submitCreateVCard('publish')}
                  onBeforeUpgrade={() =>
                    savePendingDraft({ tool: 'vcard', section: 'vcard', payload: vcardForm })
                  }
                  isSavingDraft={actionLoading}
                  isPublishing={actionLoading}
                  returnTo="/#workspace?section=vcard"
                />
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SHORTENER CREATION MODAL */}
      {showShortenerModal && (
        <div
          onClick={() => setShowShortenerModal(false)}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#101211] rounded-3xl border border-[#11140F]/10 dark:border-white/12 shadow-2xl max-w-xl w-full p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200 text-[#11140F] dark:text-white max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[#11140F]/10 dark:border-white/10 pb-4">
              <div className="flex items-center gap-2">
                <Link2 className="w-5 h-5 text-[#2F6B4F]" />
                <h3 className="text-base font-bold text-[#11140F] dark:text-white">Create Branded Short Link</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowShortenerModal(false)}
                className="text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form ref={shortenerFormRef} onSubmit={handleCreateShortener} className="space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Destination URL *</label>
                  <button
                    data-tour="shortener-autodetect"
                    type="button"
                    onClick={handleScrapeMeta}
                    disabled={isScrapingMeta || !shortenerForm.destinationUrl}
                    className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    {isScrapingMeta ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Detecting Meta...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3 h-3" />
                        <span>Auto-Detect Meta</span>
                      </>
                    )}
                  </button>
                </div>
                <input
                  data-tour="shortener-url"
                  type="url"
                  required
                  value={shortenerForm.destinationUrl}
                  onChange={(e) => setShortenerForm({ ...shortenerForm, destinationUrl: e.target.value })}
                  placeholder="https://yourwebsite.com/long-page-url-to-shorten"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
                {metaScrapeError && (
                  <p className="text-[10.5px] text-red-600 dark:text-red-400">{metaScrapeError}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Title / Memo</label>
                  <input
                    data-tour="shortener-title"
                    type="text"
                    value={shortenerForm.title}
                    onChange={(e) => setShortenerForm({ ...shortenerForm, title: e.target.value })}
                    placeholder="e.g. Portfolio Promo Link"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
                <div data-tour="shortener-slug">
                <SlugAvailabilityField
                  type="shortener"
                  label="Custom Slug"
                  value={shortenerForm.slug}
                  onChange={(slug) => setShortenerForm({ ...shortenerForm, slug })}
                  placeholder="custom-slug"
                />
                </div>
              </div>

              {/* OpenGraph & Social Preview */}
              <div data-tour="shortener-og" className="p-3.5 bg-[#F7F8F5] dark:bg-white/[0.03] rounded-2xl border border-[#11140F]/10 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Social Media Unfurl &amp; OG Metadata</span>
                  </span>
                  <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">Social Meta</span>
                </div>

                {/* Live Social Card Preview */}
                {(shortenerForm.ogTitle || shortenerForm.destinationUrl || shortenerForm.ogImage) && (
                  <div className="rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#151912] overflow-hidden text-xs shadow-2xs">
                    {shortenerForm.ogImage && !ogPreviewFailed ? (
                      <div className="relative h-36 w-full overflow-hidden border-b border-black/5 dark:border-white/5 bg-[#F2F4F0] dark:bg-black/30">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={shortenerForm.ogImage}
                          alt={shortenerForm.ogTitle || 'Social preview image'}
                          referrerPolicy="no-referrer"
                          onLoad={() => setOgPreviewFailed(false)}
                          onError={() => setOgPreviewFailed(true)}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : shortenerForm.ogImage && ogPreviewFailed ? (
                      <div className="px-3 py-2.5 border-b border-black/5 dark:border-white/5 bg-amber-50/70 dark:bg-amber-950/30 text-[10.5px] text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
                        <span>Could not load that image URL — upload a preview image or paste a direct PNG/JPG URL below.</span>
                      </div>
                    ) : null}
                    <div className="p-3 space-y-1">
                      <div className="font-mono text-[10px] text-[#11140F]/45 dark:text-white/45 truncate">
                        {(() => {
                          if (!shortenerForm.destinationUrl) return 'yourdomain.com';
                          try {
                            const raw = shortenerForm.destinationUrl.trim();
                            return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).hostname;
                          } catch {
                            return shortenerForm.destinationUrl;
                          }
                        })()}
                      </div>
                      <div className="font-bold text-xs text-[#11140F] dark:text-white truncate">
                        {shortenerForm.ogTitle || shortenerForm.title || 'Dynamic Link Preview'}
                      </div>
                      <div className="text-[11px] text-[#11140F]/65 dark:text-white/65 line-clamp-2">
                        {shortenerForm.ogDescription || 'High-speed smart link redirect with device routing and social preview tags.'}
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <input
                    type="text"
                    value={shortenerForm.ogTitle}
                    onChange={(e) => setShortenerForm({ ...shortenerForm, ogTitle: e.target.value })}
                    placeholder="Custom OG Card Title (e.g. My Portfolio & Services)"
                    className="w-full px-2.5 py-1.5 text-[11px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                  />
                  <textarea
                    rows={2}
                    value={shortenerForm.ogDescription}
                    onChange={(e) => setShortenerForm({ ...shortenerForm, ogDescription: e.target.value })}
                    placeholder="Custom Social Description (summary for WhatsApp / Twitter / LinkedIn)"
                    className="w-full px-2.5 py-1.5 text-[11px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white resize-none"
                  />
                  <ImageUploadField
                    label="OG Preview Image (Auto-detected, Upload, or URL)"
                    value={shortenerForm.ogImage}
                    onChange={(url) => {
                      setOgPreviewFailed(false);
                      setShortenerForm({ ...shortenerForm, ogImage: url });
                    }}
                    variant="banner"
                    placeholder="https://.../opengraph-image.png"
                  />
                </div>
              </div>

              {/* Security, Limits & Expiration */}
              <div data-tour="shortener-security" className="p-3.5 bg-[#F7F8F5] dark:bg-white/[0.03] rounded-2xl border border-[#11140F]/10 dark:border-white/10 space-y-2.5">
                <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
                  Security, Passcode &amp; Limits (Optional)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10.5px] font-semibold text-[#11140F]/70 dark:text-white/70 flex items-center gap-1">
                      <Key className="w-3 h-3 text-amber-600" />
                      <span>Passcode Gate</span>
                    </label>
                    <input
                      type="text"
                      value={shortenerForm.password}
                      onChange={(e) => setShortenerForm({ ...shortenerForm, password: e.target.value })}
                      placeholder="PIN / Secret"
                      className="w-full px-2.5 py-1.5 text-[11px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10.5px] font-semibold text-[#11140F]/70 dark:text-white/70 flex items-center gap-1">
                      <Shield className="w-3 h-3 text-indigo-600" />
                      <span>Max Click Limit</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={shortenerForm.maxClicks}
                      onChange={(e) => setShortenerForm({ ...shortenerForm, maxClicks: e.target.value })}
                      placeholder="e.g. 500"
                      className="w-full px-2.5 py-1.5 text-[11px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10.5px] font-semibold text-[#11140F]/70 dark:text-white/70 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-rose-600" />
                      <span>Expiration Date</span>
                    </label>
                    <input
                      type="datetime-local"
                      value={shortenerForm.expiresAt}
                      onChange={(e) => setShortenerForm({ ...shortenerForm, expiresAt: e.target.value })}
                      className="w-full px-2 py-1.5 text-[10.5px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* UTM Builder */}
              <div className="p-3 bg-[#F7F8F5] dark:bg-white/[0.03] rounded-xl border border-[#11140F]/10 dark:border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
                    UTM Analytics Parameters (Optional)
                  </span>
                  <div className="flex items-center gap-1 flex-wrap">
                    {[
                      { label: '𝕏 Twitter', s: 'twitter', m: 'social', c: 'share' },
                      { label: 'LinkedIn', s: 'linkedin', m: 'social', c: 'post' },
                      { label: 'Instagram', s: 'instagram', m: 'social', c: 'bio' },
                      { label: 'Facebook', s: 'facebook', m: 'social', c: 'feed' },
                      { label: 'Google Ads', s: 'google', m: 'cpc', c: 'ad' },
                      { label: 'Newsletter', s: 'newsletter', m: 'email', c: 'blast' },
                    ].map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => setShortenerForm(prev => ({
                          ...prev,
                          utmSource: p.s,
                          utmMedium: p.m,
                          utmCampaign: p.c,
                        }))}
                        className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-white dark:bg-white/10 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-[#11140F]/70 dark:text-white/70 hover:text-emerald-700 dark:hover:text-emerald-300 border border-[#11140F]/10 dark:border-white/10 transition-colors cursor-pointer"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={shortenerForm.utmSource}
                    onChange={(e) => setShortenerForm({ ...shortenerForm, utmSource: e.target.value })}
                    placeholder="utm_source"
                    className="px-2.5 py-1.5 text-[11px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                  />
                  <input
                    type="text"
                    value={shortenerForm.utmMedium}
                    onChange={(e) => setShortenerForm({ ...shortenerForm, utmMedium: e.target.value })}
                    placeholder="utm_medium"
                    className="px-2.5 py-1.5 text-[11px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                  />
                  <input
                    type="text"
                    value={shortenerForm.utmCampaign}
                    onChange={(e) => setShortenerForm({ ...shortenerForm, utmCampaign: e.target.value })}
                    placeholder="utm_campaign"
                    className="px-2.5 py-1.5 text-[11px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                  />
                </div>
              </div>

              {/* Mobile OS Routing */}
              <div className="p-3 bg-[#F7F8F5] dark:bg-white/[0.03] rounded-xl border border-[#11140F]/10 dark:border-white/10 space-y-2.5">
                <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
                  Device OS Conditional Routing (Optional)
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="url"
                    value={shortenerForm.iosUrl}
                    onChange={(e) => setShortenerForm({ ...shortenerForm, iosUrl: e.target.value })}
                    placeholder="Apple App Store URL (iOS)"
                    className="px-2.5 py-1.5 text-[11px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                  />
                  <input
                    type="url"
                    value={shortenerForm.androidUrl}
                    onChange={(e) => setShortenerForm({ ...shortenerForm, androidUrl: e.target.value })}
                    placeholder="Google Play URL (Android)"
                    className="px-2.5 py-1.5 text-[11px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                  />
                </div>
              </div>

              <div className="pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#11140F]/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowShortenerModal(false)}
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <div data-tour="shortener-publish">
                <PublishDraftBar
                  evaluation={evaluatePublishRequirements({
                    userTier,
                    isAdmin,
                    quotas: [
                      {
                        key: 'shortener_slots',
                        neededTotal: shorteners.filter((s) => s.active).length + 1,
                        selector: (e) => e.microsaas.shortener,
                      },
                    ],
                  })}
                  onSaveDraft={() => submitCreateShortener('draft')}
                  onPublish={() => submitCreateShortener('publish')}
                  onBeforeUpgrade={() =>
                    savePendingDraft({ tool: 'shortener', section: 'shortener', payload: shortenerForm })
                  }
                  isSavingDraft={actionLoading}
                  isPublishing={actionLoading}
                  returnTo="/#workspace?section=shortener"
                />
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MENU CREATION MODAL */}
      {showMenuModal && (
        <div
          onClick={() => setShowMenuModal(false)}
          className="fixed inset-0 z-50 bg-[#11140F]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#0E1017] rounded-3xl border border-[#11140F]/10 dark:border-white/10 shadow-2xl max-w-xl w-full p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto text-[#11140F] dark:text-white"
          >
            <div className="flex items-center justify-between border-b border-[#11140F]/10 dark:border-white/10 pb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#2F6B4F]" />
                <h3 className="text-base font-bold text-[#11140F] dark:text-white">Create Business Profile</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowMenuModal(false)}
                className="text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form ref={menuFormRef} onSubmit={handleCreateMenu} className="space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
              {/* Industry / Business Type Preset */}
              <div data-tour="menu-preset" className="space-y-1.5">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Profile Type / Industry Preset</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'restaurant', label: 'Restaurant', icon: Utensils },
                      { id: 'jewelry', label: 'Jewelry', icon: Gem },
                      { id: 'retail', label: 'Product Shop', icon: ShoppingBag },
                      { id: 'custom', label: 'Custom', icon: Sparkles },
                    ] as const
                  ).map((presetOpt) => {
                    const Icon = presetOpt.icon;
                    const active = menuForm.catalogMode === presetOpt.id;
                    return (
                      <button
                        key={presetOpt.id}
                        data-tour={`menu-preset-${presetOpt.id}`}
                        type="button"
                        onClick={() =>
                          setMenuForm({
                            ...menuForm,
                            catalogMode: presetOpt.id,
                            subtitle: CATALOG_MODE_PRESETS[presetOpt.id].defaultSubtitle,
                          })
                        }
                        className={`p-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                          active
                            ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] border-transparent shadow-xs'
                            : 'border-[#11140F]/15 dark:border-white/15 text-[#11140F]/75 dark:text-white/75 hover:bg-gray-50 dark:hover:bg-white/5'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{presetOpt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Business / Brand Name *</label>
                  <input
                    data-tour="menu-title"
                    type="text"
                    required
                    value={menuForm.title}
                    onChange={(e) => setMenuForm({ ...menuForm, title: e.target.value })}
                    placeholder={
                      menuForm.catalogMode === 'jewelry'
                        ? 'e.g. Aurelia Fine Jewelry'
                        : menuForm.catalogMode === 'retail'
                        ? 'e.g. Atelier Studio Shop'
                        : 'e.g. Bistro Lumina - Evening Dinner'
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Header Subtitle</label>
                  <input
                    data-tour="menu-subtitle"
                    type="text"
                    value={menuForm.subtitle}
                    onChange={(e) => setMenuForm({ ...menuForm, subtitle: e.target.value })}
                    placeholder={CATALOG_MODE_PRESETS[menuForm.catalogMode].defaultSubtitle}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Currency Symbol</label>
                  <select
                    data-tour="menu-currency"
                    value={menuForm.currency}
                    onChange={(e) => setMenuForm({ ...menuForm, currency: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  >
                    <option value="$">$ (USD)</option>
                    <option value="€">€ (EUR)</option>
                    <option value="£">£ (GBP)</option>
                    <option value="¥">¥ (JPY)</option>
                    <option value="₦">₦ (NGN)</option>
                    <option value="C$">C$ (CAD)</option>
                    <option value="A$">A$ (AUD)</option>
                  </select>
                </div>
                <div data-tour="menu-slug">
                <SlugAvailabilityField
                  type="menu"
                  label="Custom Slug"
                  value={menuForm.slug}
                  onChange={(slug) => setMenuForm({ ...menuForm, slug })}
                  placeholder="bistro-lumina"
                />
                </div>
              </div>

              {/* Default Display Style Selector */}
              <div data-tour="menu-display" className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Default Display Style</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMenuForm({ ...menuForm, displayMode: 'cards' })}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      menuForm.displayMode === 'cards'
                        ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] border-transparent'
                        : 'border-[#11140F]/15 dark:border-white/15 text-[#11140F]/70 dark:text-white/70'
                    }`}
                  >
                    🖼️ Visual Cards + Pop-Up
                  </button>
                  <button
                    type="button"
                    onClick={() => setMenuForm({ ...menuForm, displayMode: 'list' })}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      menuForm.displayMode === 'list'
                        ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] border-transparent'
                        : 'border-[#11140F]/15 dark:border-white/15 text-[#11140F]/70 dark:text-white/70'
                    }`}
                  >
                    📋 Compact List View
                  </button>
                </div>
              </div>

              <div className="text-[11px] text-[#11140F]/75 dark:text-white/75 bg-[#F7F8F5] dark:bg-white/[0.03] p-3 rounded-xl border border-[#11140F]/10 dark:border-white/10 space-y-1">
                <div className="font-semibold text-[#11140F] dark:text-white">
                  Preset: {CATALOG_MODE_PRESETS[menuForm.catalogMode].label} · Theme: {CATALOG_THEMES[CATALOG_MODE_PRESETS[menuForm.catalogMode].defaultTheme].label}
                </div>
                <p>
                  Includes {CATALOG_MODE_PRESETS[menuForm.catalogMode].defaultTags.slice(0, 4).join(', ')} filters and tailored {CATALOG_MODE_PRESETS[menuForm.catalogMode].itemNoun.toLowerCase()} starter layout. Default view: <strong>{menuForm.displayMode === 'list' ? 'Compact List View' : 'Visual Cards + Pop-Up'}</strong>.
                </p>
              </div>

              {/* Quick Starter Items Builder & WhatsApp Ordering */}
              <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider">
                    Starter {CATALOG_MODE_PRESETS[menuForm.catalogMode].itemNoun}s (Optional)
                  </span>
                  <span className="text-[10px] font-mono text-[#11140F]/45 dark:text-white/45">
                    Leave empty for sample {CATALOG_MODE_PRESETS[menuForm.catalogMode].itemNoun.toLowerCase()}s
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_84px_auto] gap-2">
                  <input
                    type="text"
                    value={starterDraft.category}
                    onChange={(e) => setStarterDraft({ ...starterDraft, category: e.target.value })}
                    placeholder={
                      menuForm.catalogMode === 'jewelry'
                        ? 'Collection (e.g. Rings)'
                        : menuForm.catalogMode === 'retail'
                        ? 'Collection (e.g. New Drop)'
                        : menuForm.catalogMode === 'custom'
                        ? 'Section (e.g. Services)'
                        : 'Category (e.g. Mains)'
                    }
                    className="px-2.5 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                  />
                  <input
                    type="text"
                    value={starterDraft.title}
                    onChange={(e) => setStarterDraft({ ...starterDraft, title: e.target.value })}
                    placeholder={
                      menuForm.catalogMode === 'jewelry'
                        ? 'e.g. 18K Gold Signet Ring'
                        : menuForm.catalogMode === 'retail'
                        ? 'e.g. Linen Tote Bag'
                        : menuForm.catalogMode === 'custom'
                        ? 'e.g. Brand Strategy Call'
                        : 'e.g. Truffle Pasta'
                    }
                    className="px-2.5 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                  />
                  <input
                    type="text"
                    value={starterDraft.price}
                    onChange={(e) => setStarterDraft({ ...starterDraft, price: e.target.value })}
                    placeholder="Price"
                    className="px-2.5 py-2 text-xs font-mono rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!starterDraft.title.trim()) return;
                      setMenuForm((prev) => ({
                        ...prev,
                        starterItems: [
                          ...prev.starterItems,
                          {
                            id: `item_${Date.now()}_${prev.starterItems.length}`,
                            category: starterDraft.category.trim(),
                            title: starterDraft.title.trim(),
                            price: starterDraft.price.trim(),
                          },
                        ],
                      }));
                      setStarterDraft({ ...starterDraft, title: '', price: '' });
                    }}
                    className="px-3 py-2 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    + Add
                  </button>
                </div>

                {menuForm.starterItems.length > 0 && (
                  <div className="space-y-1 max-h-28 overflow-y-auto">
                    {menuForm.starterItems.map((si) => (
                      <div
                        key={si.id}
                        className="flex items-center justify-between gap-2 text-[11.5px] px-2.5 py-1.5 rounded-lg bg-[#F7F8F5] dark:bg-white/[0.04] border border-[#11140F]/10 dark:border-white/10"
                      >
                        <div className="truncate">
                          <span className="font-mono text-[10px] opacity-55 mr-1.5">
                            {si.category || CATALOG_MODE_PRESETS[menuForm.catalogMode].categoryNoun}
                          </span>
                          <span className="font-semibold text-[#11140F] dark:text-white">{si.title}</span>
                          {si.price && (
                            <span className="ml-1.5 font-mono text-emerald-700 dark:text-emerald-400">
                              {menuForm.currency}{si.price}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setMenuForm((prev) => ({
                              ...prev,
                              starterItems: prev.starterItems.filter((x) => x.id !== si.id),
                            }))
                          }
                          className="text-red-500 hover:opacity-80 cursor-pointer shrink-0"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">
                    WhatsApp Order / Inquiry Number (Optional)
                  </label>
                  <input
                    type="tel"
                    value={menuForm.whatsappNumber}
                    onChange={(e) => setMenuForm({ ...menuForm, whatsappNumber: e.target.value })}
                    placeholder="e.g. +2348012345678"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white font-mono"
                  />
                </div>
              </div>

              {/* Profile Branding Images */}
              <div data-tour="menu-branding" className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
                <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
                  Profile Visual Branding (Optional)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ImageUploadField
                    label="Brand Logo / Badge"
                    value={menuForm.logoUrl}
                    onChange={(url) => setMenuForm({ ...menuForm, logoUrl: url })}
                    variant="logo"
                  />
                  <ImageUploadField
                    label="Hero Cover Banner"
                    value={menuForm.bannerUrl}
                    onChange={(url) => setMenuForm({ ...menuForm, bannerUrl: url })}
                    variant="banner"
                  />
                </div>
              </div>

              <div className="pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#11140F]/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowMenuModal(false)}
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <div data-tour="menu-publish">
                <PublishDraftBar
                  evaluation={evaluatePublishRequirements({
                    userTier,
                    isAdmin,
                    quotas: [
                      {
                        key: 'business_profile_menu',
                        neededTotal: menus.filter((m) => m.active).length + 1,
                        selector: (e) => e.microsaas.menu,
                      },
                    ],
                  })}
                  onSaveDraft={() => submitCreateMenu('draft')}
                  onPublish={() => submitCreateMenu('publish')}
                  onBeforeUpgrade={() =>
                    savePendingDraft({ tool: 'menu', section: 'menu', payload: menuForm })
                  }
                  isSavingDraft={actionLoading}
                  isPublishing={actionLoading}
                  returnTo="/#workspace?section=menu"
                />
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* WIFI CREATION MODAL */}
      {showWifiModal && (
        <div
          onClick={() => setShowWifiModal(false)}
          className="fixed inset-0 z-50 bg-[#11140F]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#0E1017] rounded-3xl border border-[#11140F]/10 dark:border-white/10 shadow-2xl max-w-xl w-full p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto text-[#11140F] dark:text-white"
          >
            <div className="flex items-center justify-between border-b border-[#11140F]/10 dark:border-white/10 pb-4">
              <div className="flex items-center gap-2">
                <Wifi className="w-5 h-5 text-[#2F6B4F]" />
                <h3 className="text-base font-bold text-[#11140F] dark:text-white">Create Dynamic Wi-Fi QR Card</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowWifiModal(false)}
                className="text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form ref={wifiFormRef} onSubmit={handleCreateWifi} className="space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Wi-Fi Network SSID *</label>
                <input
                  data-tour="wifi-ssid"
                  type="text"
                  required
                  value={wifiForm.ssid}
                  onChange={(e) => setWifiForm({ ...wifiForm, ssid: e.target.value })}
                  placeholder="e.g. Acme_Guest_WiFi"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Network Password</label>
                  <input
                    data-tour="wifi-password"
                    type="text"
                    value={wifiForm.password}
                    onChange={(e) => setWifiForm({ ...wifiForm, password: e.target.value })}
                    placeholder="Leave empty for open"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Security Encryption</label>
                  <select
                    data-tour="wifi-auth"
                    value={wifiForm.authType}
                    onChange={(e) => setWifiForm({ ...wifiForm, authType: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  >
                    <option value="WPA">WPA / WPA2 / WPA3</option>
                    <option value="WEP">WEP</option>
                    <option value="nopass">None (Open)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Location / Area (Optional)</label>
                <input
                  data-tour="wifi-location"
                  type="text"
                  value={wifiForm.location}
                  onChange={(e) => setWifiForm({ ...wifiForm, location: e.target.value })}
                  placeholder="e.g. Ground Floor Lounge & Cafe"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>

              <div data-tour="wifi-slug">
              <SlugAvailabilityField
                type="wifi"
                label="Custom Slug (Optional)"
                value={wifiForm.slug}
                onChange={(slug) => setWifiForm({ ...wifiForm, slug })}
                placeholder="guest-lounge"
              />
              </div>

              {/* Sovereign / Revocable Access Controls */}
              <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
                <label className="flex items-start justify-between gap-3 cursor-pointer rounded-xl border border-[#2F6B4F]/25 dark:border-emerald-500/30 bg-[#2F6B4F]/6 dark:bg-emerald-950/25 p-3">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-[#11140F] dark:text-white flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-emerald-400" />
                      Sovereign / Revocable Mode
                    </span>
                    <p className="text-[11px] text-[#11140F]/65 dark:text-white/60 leading-snug">
                      Never embeds your password inside the initial HTML or printed QR. Every scan checks live status, access code, expiry &amp; scan cap before revealing credentials or iOS profile.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={wifiForm.sovereignMode}
                    onChange={(e) => setWifiForm({ ...wifiForm, sovereignMode: e.target.checked })}
                    className="mt-1 h-4 w-4 accent-[#2F6B4F] shrink-0"
                  />
                </label>

                {wifiForm.sovereignMode && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Guest Access Code</label>
                      <input
                        type="text"
                        value={wifiForm.accessCode}
                        onChange={(e) => setWifiForm({ ...wifiForm, accessCode: e.target.value })}
                        placeholder="Optional PIN"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Expires At</label>
                      <input
                        type="datetime-local"
                        value={wifiForm.expiresAt}
                        onChange={(e) => setWifiForm({ ...wifiForm, expiresAt: e.target.value })}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Max Scans</label>
                      <input
                        type="number"
                        min={1}
                        value={wifiForm.maxConnections}
                        onChange={(e) => setWifiForm({ ...wifiForm, maxConnections: e.target.value })}
                        placeholder="Unlimited"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Wi-Fi Venue Branding Images */}
              <div data-tour="wifi-branding" className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
                <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
                  Venue Visual Branding (Optional)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ImageUploadField
                    label="Venue Logo / Badge"
                    value={wifiForm.logoUrl}
                    onChange={(url) => setWifiForm({ ...wifiForm, logoUrl: url })}
                    variant="logo"
                  />
                  <ImageUploadField
                    label="Welcome Cover Banner"
                    value={wifiForm.bannerUrl}
                    onChange={(url) => setWifiForm({ ...wifiForm, bannerUrl: url })}
                    variant="banner"
                  />
                </div>
              </div>

              <div className="pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#11140F]/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowWifiModal(false)}
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <div data-tour="wifi-publish">
                <PublishDraftBar
                  evaluation={evaluatePublishRequirements({
                    userTier,
                    isAdmin,
                    quotas: [
                      {
                        key: 'wifi_slots',
                        neededTotal: wifis.filter((w) => w.active).length + 1,
                        selector: (e) => e.microsaas.wifi,
                      },
                    ],
                  })}
                  onSaveDraft={() => submitCreateWifi('draft')}
                  onPublish={() => submitCreateWifi('publish')}
                  onBeforeUpgrade={() =>
                    savePendingDraft({ tool: 'wifi', section: 'wifi', payload: wifiForm })
                  }
                  isSavingDraft={actionLoading}
                  isPublishing={actionLoading}
                  returnTo="/#workspace?section=wifi"
                />
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT MODAL 1: DIGITAL VCARD */}
      {showEditModal === 'vcard' && editingItem && (
        <div
          onClick={() => setShowEditModal(null)}
          className="fixed inset-0 z-50 bg-[#11140F]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#0E1017] rounded-3xl border border-[#11140F]/10 dark:border-white/10 shadow-2xl max-w-xl w-full p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto text-[#11140F] dark:text-white"
          >
            <div className="flex items-center justify-between border-b border-[#11140F]/10 dark:border-white/10 pb-4">
              <div className="flex items-center gap-2">
                <Contact className="w-5 h-5 text-[#2F6B4F]" />
                <h3 className="text-base font-bold text-[#11140F] dark:text-white">Edit Digital vCard</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEditModal(null)}
                className="text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateVcard} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">First Name *</label>
                  <input
                    type="text"
                    required
                    value={editVcardForm.firstName}
                    onChange={(e) => setEditVcardForm({ ...editVcardForm, firstName: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Last Name</label>
                  <input
                    type="text"
                    value={editVcardForm.lastName}
                    onChange={(e) => setEditVcardForm({ ...editVcardForm, lastName: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Job Title</label>
                  <input
                    type="text"
                    value={editVcardForm.title}
                    onChange={(e) => setEditVcardForm({ ...editVcardForm, title: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Company</label>
                  <input
                    type="text"
                    value={editVcardForm.company}
                    onChange={(e) => setEditVcardForm({ ...editVcardForm, company: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Email *</label>
                  <input
                    data-tour="vcard-email"
                    type="email"
                    required
                    value={editVcardForm.email}
                    onChange={(e) => setEditVcardForm({ ...editVcardForm, email: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Phone Number</label>
                  <input
                    type="tel"
                    value={editVcardForm.phone}
                    onChange={(e) => setEditVcardForm({ ...editVcardForm, phone: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Website or Portfolio</label>
                <input
                  type="url"
                  value={editVcardForm.website}
                  onChange={(e) => setEditVcardForm({ ...editVcardForm, website: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Bio / Pitch</label>
                <textarea
                  rows={2}
                  value={editVcardForm.bio}
                  onChange={(e) => setEditVcardForm({ ...editVcardForm, bio: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500 resize-none"
                />
              </div>

              {/* Direct Messaging & Quick Action Tiles (Operability) */}
              <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
                <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
                  Direct Action Tiles & Messaging
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">WhatsApp Number / Link</label>
                      {editVcardForm.phone && editVcardForm.whatsapp !== editVcardForm.phone && (
                        <button
                          type="button"
                          onClick={() => setEditVcardForm({ ...editVcardForm, whatsapp: editVcardForm.phone })}
                          className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono hover:underline cursor-pointer"
                        >
                          Use Phone
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={editVcardForm.whatsapp}
                      onChange={(e) => setEditVcardForm({ ...editVcardForm, whatsapp: e.target.value })}
                      placeholder="+234 906 498 2841"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Instagram Handle / Link</label>
                    <input
                      type="text"
                      value={editVcardForm.instagram}
                      onChange={(e) => setEditVcardForm({ ...editVcardForm, instagram: e.target.value })}
                      placeholder="@yourusername or instagram.com/..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Telegram Username / Link</label>
                    <input
                      type="text"
                      value={editVcardForm.telegram}
                      onChange={(e) => setEditVcardForm({ ...editVcardForm, telegram: e.target.value })}
                      placeholder="@yourusername"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Office Address / Location (Directions)</label>
                    <input
                      type="text"
                      value={editVcardForm.address}
                      onChange={(e) => setEditVcardForm({ ...editVcardForm, address: e.target.value })}
                      placeholder="e.g. Lagos, Nigeria"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">LinkedIn URL</label>
                    <input
                      type="text"
                      value={editVcardForm.linkedin}
                      onChange={(e) => setEditVcardForm({ ...editVcardForm, linkedin: e.target.value })}
                      placeholder="linkedin.com/in/..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Twitter / X Handle</label>
                    <input
                      type="text"
                      value={editVcardForm.twitter}
                      onChange={(e) => setEditVcardForm({ ...editVcardForm, twitter: e.target.value })}
                      placeholder="@handle"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">GitHub Username</label>
                    <input
                      type="text"
                      value={editVcardForm.github}
                      onChange={(e) => setEditVcardForm({ ...editVcardForm, github: e.target.value })}
                      placeholder="username"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* Bio Links Builder */}
              <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
                      Bio Links ({editVcardForm.customLinks.length})
                    </span>
                    <span className="text-[10px] text-[#11140F]/50 dark:text-white/50 block">
                      Interactive link buttons displayed on your vCard profile.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setEditVcardForm({
                        ...editVcardForm,
                        customLinks: [
                          ...editVcardForm.customLinks,
                          { id: Date.now().toString(), title: '', url: '' },
                        ],
                      })
                    }
                    className="py-1 px-2.5 rounded-lg bg-emerald-600/10 dark:bg-emerald-400/10 text-emerald-700 dark:text-emerald-300 border border-emerald-600/20 text-xs font-semibold hover:bg-emerald-600/20 transition-all flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Link</span>
                  </button>
                </div>

                {editVcardForm.customLinks.length > 0 && (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {editVcardForm.customLinks.map((link, idx) => (
                      <div
                        key={link.id || idx}
                        className="p-2.5 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.02] flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={link.title}
                          onChange={(e) => {
                            const next = [...editVcardForm.customLinks];
                            next[idx] = { ...next[idx], title: e.target.value };
                            setEditVcardForm({ ...editVcardForm, customLinks: next });
                          }}
                          placeholder="Title (e.g. Portfolio)"
                          className="w-1/2 px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                        />
                        <input
                          type="url"
                          value={link.url}
                          onChange={(e) => {
                            const next = [...editVcardForm.customLinks];
                            next[idx] = { ...next[idx], url: e.target.value };
                            setEditVcardForm({ ...editVcardForm, customLinks: next });
                          }}
                          placeholder="https://..."
                          className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...editVcardForm.customLinks];
                            next.splice(idx, 1);
                            setEditVcardForm({ ...editVcardForm, customLinks: next });
                          }}
                          className="text-[#11140F]/40 dark:text-white/40 hover:text-red-500 p-1 cursor-pointer"
                          title="Remove Link"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Optional General-Purpose Showcase Pop Cards */}
              {renderVCardShowcaseSection(editVcardForm, (patch) =>
                setEditVcardForm((prev) => ({ ...prev, ...patch }))
              )}

              {renderVCardThemeSection(editVcardForm.theme, (themeId) =>
                setEditVcardForm((prev) => ({ ...prev, theme: themeId }))
              )}

              {/* Media & Image Uploads */}
              <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 dark:border-white/10 dark:border-white/10 space-y-3">
                <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
                  Media & Visual Branding
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ImageUploadField
                    label="Profile Photo / Headshot"
                    value={editVcardForm.avatarUrl}
                    onChange={(url) => setEditVcardForm({ ...editVcardForm, avatarUrl: url })}
                    variant="avatar"
                  />
                  <ImageUploadField
                    label="Company / Brand Logo"
                    value={editVcardForm.logoUrl}
                    onChange={(url) => setEditVcardForm({ ...editVcardForm, logoUrl: url })}
                    variant="logo"
                  />
                </div>
                <ImageUploadField
                  label="Cover Header Banner"
                  value={editVcardForm.bannerUrl}
                  onChange={(url) => setEditVcardForm({ ...editVcardForm, bannerUrl: url })}
                  variant="banner"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#11140F]/10 dark:border-white/10 dark:border-white/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowEditModal(null)}
                  className="px-4 py-2 text-xs font-semibold text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2.5 rounded-xl bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] text-xs font-bold hover:bg-[#2A2E25] dark:hover:bg-white/90 transition-all cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {actionLoading ? 'Saving...' : 'Update vCard'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT MODAL 2: LINK SHORTENER */}
      {showEditModal === 'shortener' && editingItem && (
        <div
          onClick={() => setShowEditModal(null)}
          className="fixed inset-0 z-50 bg-[#11140F]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#0E1017] rounded-3xl border border-[#11140F]/10 dark:border-white/10 shadow-2xl max-w-xl w-full p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto text-[#11140F] dark:text-white"
          >
            <div className="flex items-center justify-between border-b border-[#11140F]/10 dark:border-white/10 pb-4">
              <div className="flex items-center gap-2">
                <Link2 className="w-5 h-5 text-[#2F6B4F]" />
                <h3 className="text-base font-bold text-[#11140F] dark:text-white">Edit Short Link</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEditModal(null)}
                className="text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateShortener} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Link Title *</label>
                <input
                  type="text"
                  required
                  value={editShortenerForm.title}
                  onChange={(e) => setEditShortenerForm({ ...editShortenerForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Destination URL *</label>
                <input
                  type="url"
                  required
                  value={editShortenerForm.destinationUrl}
                  onChange={(e) => setEditShortenerForm({ ...editShortenerForm, destinationUrl: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>

              {/* OpenGraph & Social Preview for Edit */}
              <div className="p-3 bg-[#F7F8F5] dark:bg-white/[0.03] rounded-xl space-y-2 border border-[#11140F]/8 dark:border-white/10">
                <span className="text-[11px] font-semibold text-[#11140F] dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  <span>OpenGraph Social Preview</span>
                </span>
                <input
                  type="text"
                  value={editShortenerForm.ogTitle}
                  onChange={(e) => setEditShortenerForm({ ...editShortenerForm, ogTitle: e.target.value })}
                  placeholder="Custom OG Card Title"
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                />
                <textarea
                  rows={2}
                  value={editShortenerForm.ogDescription}
                  onChange={(e) => setEditShortenerForm({ ...editShortenerForm, ogDescription: e.target.value })}
                  placeholder="Custom Social Description for unfurl previews"
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white resize-none"
                />
                <ImageUploadField
                  label="OG Preview Image"
                  value={editShortenerForm.ogImage}
                  onChange={(url) => setEditShortenerForm({ ...editShortenerForm, ogImage: url })}
                  variant="banner"
                  placeholder="https://.../opengraph-image.png"
                />
              </div>

              {/* Security & Expiration for Edit */}
              <div className="p-3 bg-[#F7F8F5] dark:bg-white/[0.03] rounded-xl space-y-2 border border-[#11140F]/8 dark:border-white/10">
                <span className="text-[11px] font-semibold text-[#11140F] dark:text-white block">Security &amp; Expiration</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#11140F]/60 dark:text-white/60">Passcode PIN</label>
                    <input
                      type="text"
                      value={editShortenerForm.password}
                      onChange={(e) => setEditShortenerForm({ ...editShortenerForm, password: e.target.value })}
                      placeholder="Optional Secret"
                      className="w-full px-2 py-1 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#11140F]/60 dark:text-white/60">Max Clicks</label>
                    <input
                      type="number"
                      min="1"
                      value={editShortenerForm.maxClicks}
                      onChange={(e) => setEditShortenerForm({ ...editShortenerForm, maxClicks: e.target.value })}
                      placeholder="e.g. 1000"
                      className="w-full px-2 py-1 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#11140F]/60 dark:text-white/60">Expires At</label>
                    <input
                      type="datetime-local"
                      value={editShortenerForm.expiresAt}
                      onChange={(e) => setEditShortenerForm({ ...editShortenerForm, expiresAt: e.target.value })}
                      className="w-full px-2 py-1 text-[10px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">iOS App Store Fallback</label>
                  <input
                    type="url"
                    value={editShortenerForm.iosUrl}
                    onChange={(e) => setEditShortenerForm({ ...editShortenerForm, iosUrl: e.target.value })}
                    placeholder="https://apps.apple.com/..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Android Play Store Fallback</label>
                  <input
                    type="url"
                    value={editShortenerForm.androidUrl}
                    onChange={(e) => setEditShortenerForm({ ...editShortenerForm, androidUrl: e.target.value })}
                    placeholder="https://play.google.com/..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="p-3 bg-[#F7F8F5] dark:bg-white/[0.03] rounded-xl space-y-2 border border-[#11140F]/8 dark:border-white/10">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-semibold text-[#11140F] dark:text-white block">Marketing UTM Parameters</span>
                  <div className="flex items-center gap-1 flex-wrap">
                    {[
                      { label: '𝕏 Twitter', s: 'twitter', m: 'social', c: 'share' },
                      { label: 'LinkedIn', s: 'linkedin', m: 'social', c: 'post' },
                      { label: 'Instagram', s: 'instagram', m: 'social', c: 'bio' },
                      { label: 'Facebook', s: 'facebook', m: 'social', c: 'feed' },
                      { label: 'Google Ads', s: 'google', m: 'cpc', c: 'ad' },
                      { label: 'Newsletter', s: 'newsletter', m: 'email', c: 'blast' },
                    ].map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => setEditShortenerForm(prev => ({
                          ...prev,
                          utmSource: p.s,
                          utmMedium: p.m,
                          utmCampaign: p.c,
                        }))}
                        className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-white dark:bg-white/10 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-[#11140F]/70 dark:text-white/70 hover:text-emerald-700 dark:hover:text-emerald-300 border border-[#11140F]/10 dark:border-white/10 transition-colors cursor-pointer"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={editShortenerForm.utmSource}
                    onChange={(e) => setEditShortenerForm({ ...editShortenerForm, utmSource: e.target.value })}
                    placeholder="utm_source"
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white placeholder-[#11140F]/30 dark:placeholder-white/30"
                  />
                  <input
                    type="text"
                    value={editShortenerForm.utmMedium}
                    onChange={(e) => setEditShortenerForm({ ...editShortenerForm, utmMedium: e.target.value })}
                    placeholder="utm_medium"
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white placeholder-[#11140F]/30 dark:placeholder-white/30"
                  />
                  <input
                    type="text"
                    value={editShortenerForm.utmCampaign}
                    onChange={(e) => setEditShortenerForm({ ...editShortenerForm, utmCampaign: e.target.value })}
                    placeholder="utm_campaign"
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white placeholder-[#11140F]/30 dark:placeholder-white/30"
                  />
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#11140F]/10 dark:border-white/10 dark:border-white/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowEditModal(null)}
                  className="px-4 py-2 text-xs font-semibold text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2.5 rounded-xl bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] text-xs font-bold hover:bg-[#2A2E25] dark:hover:bg-white/90 transition-all cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {actionLoading ? 'Saving...' : 'Update Short Link'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UNIFIED CATALOG / MENU EDITOR MODAL */}
      {catalogEditorItem && (
        <CatalogFrontEditorModal
          isOpen={Boolean(catalogEditorItem)}
          itemId={catalogEditorItem.id}
          initialTab="brand"
          state={toCatalogStatePayload(catalogEditorItem)}
          rawSpec={catalogEditorItem.spec}
          onSaved={(_nextState, savedSpec) => {
            setMenus((prev) =>
              prev.map((m) =>
                m.id === catalogEditorItem.id
                  ? { ...m, title: _nextState.title, spec: savedSpec }
                  : m
              )
            );
            setSuccessMsg('Catalog / Menu updated successfully!');
            setTimeout(() => setSuccessMsg(null), 3000);
            fetchItems(true);
          }}
          onClose={() => setCatalogEditorItem(null)}
        />
      )}

      {/* EDIT MODAL 4: DYNAMIC WI-FI */}
      {showEditModal === 'wifi' && editingItem && (
        <div
          onClick={() => setShowEditModal(null)}
          className="fixed inset-0 z-50 bg-[#11140F]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#0E1017] rounded-3xl border border-[#11140F]/10 dark:border-white/10 shadow-2xl max-w-md w-full p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto text-[#11140F] dark:text-white"
          >
            <div className="flex items-center justify-between border-b border-[#11140F]/10 dark:border-white/10 pb-4">
              <div className="flex items-center gap-2">
                <Wifi className="w-5 h-5 text-[#2F6B4F]" />
                <h3 className="text-base font-bold text-[#11140F] dark:text-white">Edit Wi-Fi Access Card</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEditModal(null)}
                className="text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateWifi} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Wi-Fi Network SSID *</label>
                <input
                  type="text"
                  required
                  value={editWifiForm.ssid}
                  onChange={(e) => setEditWifiForm({ ...editWifiForm, ssid: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Network Password</label>
                  <input
                    type="text"
                    value={editWifiForm.password}
                    onChange={(e) => setEditWifiForm({ ...editWifiForm, password: e.target.value })}
                    placeholder="Leave empty for open"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Security Encryption</label>
                  <select
                    value={editWifiForm.authType}
                    onChange={(e) => setEditWifiForm({ ...editWifiForm, authType: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  >
                    <option value="WPA">WPA / WPA2 / WPA3</option>
                    <option value="WEP">WEP</option>
                    <option value="nopass">None (Open)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Location / Area (Optional)</label>
                <input
                  type="text"
                  value={editWifiForm.location}
                  onChange={(e) => setEditWifiForm({ ...editWifiForm, location: e.target.value })}
                  placeholder="e.g. Ground Floor Lounge & Cafe"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Welcome Message</label>
                <input
                  type="text"
                  value={editWifiForm.welcomeMessage}
                  onChange={(e) => setEditWifiForm({ ...editWifiForm, welcomeMessage: e.target.value })}
                  placeholder="Welcome message displayed on mobile"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>

              {/* Sovereign / Revocable Access Controls */}
              <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <label className="flex-1 flex items-center justify-between gap-3 cursor-pointer rounded-xl border border-[#2F6B4F]/25 dark:border-emerald-500/30 bg-[#2F6B4F]/6 dark:bg-emerald-950/25 p-3">
                    <span className="text-xs font-bold text-[#11140F] dark:text-white flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-emerald-400" />
                      Sovereign / Revocable Mode
                    </span>
                    <input
                      type="checkbox"
                      checked={editWifiForm.sovereignMode}
                      onChange={(e) => setEditWifiForm({ ...editWifiForm, sovereignMode: e.target.checked })}
                      className="h-4 w-4 accent-[#2F6B4F] shrink-0"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setEditWifiForm({ ...editWifiForm, revoked: !editWifiForm.revoked })}
                    className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer shrink-0 ${
                      editWifiForm.revoked
                        ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-500'
                        : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30 hover:bg-rose-500/20'
                    }`}
                  >
                    {editWifiForm.revoked ? 'Restore Access' : 'Revoke Access Now'}
                  </button>
                </div>

                {editWifiForm.sovereignMode && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Guest Access Code</label>
                        <input
                          type="text"
                          value={editWifiForm.accessCode}
                          onChange={(e) => setEditWifiForm({ ...editWifiForm, accessCode: e.target.value })}
                          placeholder="Optional PIN"
                          className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Expires At</label>
                        <input
                          type="datetime-local"
                          value={editWifiForm.expiresAt}
                          onChange={(e) => setEditWifiForm({ ...editWifiForm, expiresAt: e.target.value })}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[#11140F]/80 dark:text-white/80">Max Scans</label>
                        <input
                          type="number"
                          min={1}
                          value={editWifiForm.maxConnections}
                          onChange={(e) => setEditWifiForm({ ...editWifiForm, maxConnections: e.target.value })}
                          placeholder="Unlimited"
                          className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                        />
                      </div>
                    </div>
                    <p className="text-[10.5px] text-[#11140F]/55 dark:text-white/55">
                      Revoking or deleting blocks every new scan and profile download immediately. To kick devices that already cached a shared WPA2 password, rotate the password on your router too.
                    </p>
                  </div>
                )}
              </div>

              {/* Wi-Fi Venue Branding Images */}
              <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 dark:border-white/10 dark:border-white/10 space-y-3">
                <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
                  Venue Visual Branding
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ImageUploadField
                    label="Venue Logo / Badge"
                    value={editWifiForm.logoUrl}
                    onChange={(url) => setEditWifiForm({ ...editWifiForm, logoUrl: url })}
                    variant="logo"
                  />
                  <ImageUploadField
                    label="Welcome Cover Banner"
                    value={editWifiForm.bannerUrl}
                    onChange={(url) => setEditWifiForm({ ...editWifiForm, bannerUrl: url })}
                    variant="banner"
                  />
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#11140F]/10 dark:border-white/10 dark:border-white/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowEditModal(null)}
                  className="px-4 py-2 text-xs font-semibold text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2.5 rounded-xl bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] text-xs font-bold hover:bg-[#2A2E25] dark:hover:bg-white/90 transition-all cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {actionLoading ? 'Saving...' : 'Update Wi-Fi QR'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Print Modals for all Micro-SaaS tabs */}
      {printVcard && (
        <PrintTemplateModal
          isOpen={!!printVcard}
          onClose={() => setPrintVcard(null)}
          microSaasId={printVcard.id}
          published={printVcard.active}
          shortCode={printVcard.slug}
          label={printVcard.title}
          url={`${typeof window !== 'undefined' ? window.location.origin : APP_URL}/c/${printVcard.slug}`}
          userTier={normalizedTier}
          isAdmin={isAdmin}
          defaultHeadline={printVcard.title}
          defaultHeaderTag="SCAN MY CONTACT CARD"
          defaultSubline="Tap to save my contact details instantly"
          defaultFooterNote="Powered by Dynamic QR"
          defaultTemplate="card-badge"
          featureBannerText="Print on physical business cards or badge holders. When scanned, contacts are instantly saved to the customer's phone with zero friction."
        />
      )}

      {printLink && (
        <PrintTemplateModal
          isOpen={!!printLink}
          onClose={() => setPrintLink(null)}
          microSaasId={printLink.id}
          published={printLink.active}
          shortCode={printLink.slug}
          label={printLink.title}
          url={`${typeof window !== 'undefined' ? window.location.origin : APP_URL}/s/${printLink.slug}`}
          userTier={normalizedTier}
          isAdmin={isAdmin}
          defaultHeadline={printLink.title}
          defaultHeaderTag="SCAN TO OPEN"
          defaultSubline="Instant smart redirect — iOS & Android aware"
          defaultFooterNote="Powered by Dynamic QR"
          defaultTemplate="table-tent"
          featureBannerText="Print on marketing materials, packaging, or displays. This smart link automatically routes iOS to App Store and Android to Play Store."
        />
      )}

      {printMenu && (
        <PrintTemplateModal
          isOpen={!!printMenu}
          onClose={() => setPrintMenu(null)}
          microSaasId={printMenu.id}
          published={printMenu.active}
          shortCode={printMenu.slug}
          label={printMenu.title}
          url={`${typeof window !== 'undefined' ? window.location.origin : APP_URL}/m/${printMenu.slug}`}
          userTier={normalizedTier}
          isAdmin={isAdmin}
          defaultHeadline={printMenu.title}
          defaultHeaderTag="SCAN FOR MENU"
          defaultSubline="View our full menu on your phone"
          defaultFooterNote="Powered by Dynamic QR"
          defaultTemplate="table-tent"
          featureBannerText="Place on dining tables, counters, or at the door. Customers scan to view your live-updated menu without ever reprinting."
        />
      )}

      {printWifi && (
        <PrintTemplateModal
          isOpen={!!printWifi}
          onClose={() => setPrintWifi(null)}
          microSaasId={printWifi.id}
          published={printWifi.active}
          shortCode={printWifi.slug}
          label={printWifi.spec?.ssid || printWifi.title}
          url={`${typeof window !== 'undefined' ? window.location.origin : APP_URL}/w/${printWifi.slug}`}
          userTier={normalizedTier}
          isAdmin={isAdmin}
          defaultHeadline="Connect to Guest Wi-Fi"
          defaultHeaderTag="FREE WI-FI"
          defaultSubline={printWifi.spec?.ssid || 'Guest Network'}
          defaultFooterNote="Powered by Dynamic QR"
          defaultTemplate="card-badge"
          featureBannerText="Print on tabletop tent cards or at the entrance. Guests scan once and are instantly connected — no password required."
        />
      )}

      {/* Centered Mobile-Responsive Delete Confirm Modal */}
      <ConfirmModal
        isOpen={!!deleteConfirmTarget}
        onClose={() => setDeleteConfirmTarget(null)}
        onConfirm={() => {
          if (deleteConfirmTarget) {
            handleDeleteItem(deleteConfirmTarget.id);
          }
        }}
        title={`Delete "${deleteConfirmTarget?.title || 'Micro-App'}"?`}
        description="Are you sure you want to delete this micro-app? This action cannot be undone."
        confirmLabel="Delete Micro-App"
        cancelLabel="Cancel"
        isDestructive={true}
        loading={actionLoading}
      />

      <ConfirmModal
        isOpen={!!resetScansTarget}
        onClose={() => setResetScansTarget(null)}
        onConfirm={executeResetScans}
        title={`Reset scans for "${resetScansTarget?.title || 'this item'}"?`}
        description="This clears the scan/click counter back to 0 and resets its recent event log."
        confirmLabel="Reset Counter"
        cancelLabel="Cancel"
        isDestructive={true}
        loading={resettingScans}
      />

      {/* VCARD EXCHANGED LEADS MODAL */}
      {leadsModalCard && (
        <div
          onClick={() => setLeadsModalCard(null)}
          className="fixed inset-0 z-50 bg-[#11140F]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#0E1017] rounded-3xl border border-[#11140F]/10 dark:border-white/10 shadow-2xl max-w-xl w-full p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200 max-h-[85vh] flex flex-col text-[#11140F] dark:text-white"
          >
            <div className="flex items-center justify-between border-b border-[#11140F]/10 dark:border-white/10 pb-4 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-[#34D399]/10 text-emerald-800 dark:text-[#34D399] border border-emerald-200 dark:border-[#34D399]/25 flex items-center justify-center">
                  <Users className="w-5 h-5 text-emerald-600 dark:text-[#34D399]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#11140F] dark:text-white">
                    Exchanged Contacts & Leads
                  </h3>
                  <p className="text-xs text-[#11140F]/60 dark:text-white/55">
                    Contacts captured via &ldquo;{leadsModalCard.title}&rdquo; (/c/{leadsModalCard.slug})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLeadsModalCard(null)}
                className="text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white text-sm font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3">
              {Array.isArray(leadsModalCard.spec?.leads) && leadsModalCard.spec.leads.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 pb-1">
                    <span className="text-xs font-semibold text-[#11140F] dark:text-white">
                      {leadsModalCard.spec.leads.length} Contact{leadsModalCard.spec.leads.length === 1 ? '' : 's'} Captured
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={deletingLeadKey !== null}
                        onClick={() => handleClearAllLeads(leadsModalCard)}
                        className="px-3 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/50 text-red-600 dark:text-red-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer border border-red-200/70 dark:border-red-800/40 disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{deletingLeadKey === 'del-all' ? 'Clearing…' : 'Clear All'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => exportLeadsCsv(leadsModalCard)}
                        className="px-3 py-1.5 rounded-xl bg-[#11140F] dark:bg-emerald-600 dark:hover:bg-emerald-500 hover:bg-[#2A2E25] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export CSV</span>
                      </button>
                    </div>
                  </div>

                  <div className="divide-y divide-gray-100 dark:divide-white/10 border border-gray-200 dark:border-white/10 rounded-2xl overflow-hidden">
                    {leadsModalCard.spec.leads.map((lead: any, idx: number) => {
                      const leadName = lead.name || lead.fullName || (lead.firstName ? `${lead.firstName} ${lead.lastName || ''}`.trim() : '') || 'Anonymous';
                      const leadDate = lead.exchangedAt || lead.createdAt || Date.now();
                      const rawPhone = lead.phone || '';
                      const cleanPhone = rawPhone.replace(/[^0-9+]/g, '');
                      const waPhone = cleanPhone.replace(/^\+/, '');
                      return (
                        <div
                          key={idx}
                          className="p-3.5 bg-white dark:bg-[#14161F] hover:bg-gray-50/80 dark:hover:bg-white/[0.04] transition-colors flex flex-col gap-2.5"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                            <div className="text-xs font-bold text-[#11140F] dark:text-white flex items-center gap-2">
                              <span>{leadName}</span>
                              <span className="text-[10px] font-mono text-gray-400 dark:text-white/40 font-normal">
                                {new Date(leadDate).toLocaleDateString(undefined, {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 self-start sm:self-auto">
                              <button
                                type="button"
                                onClick={() => handleDownloadLeadVcf(lead, leadsModalCard.title)}
                                className="px-2.5 py-1 text-[11px] font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 rounded-lg flex items-center gap-1.5 cursor-pointer border border-purple-200 dark:border-purple-800/40"
                                title="Download contact card (.vcf) to import into phone contacts"
                              >
                                <Download className="w-3 h-3" />
                                <span>Save Contact (.vcf)</span>
                              </button>
                              <button
                                type="button"
                                disabled={deletingLeadKey !== null}
                                onClick={() => handleDeleteLead(leadsModalCard, lead, idx)}
                                className="p-1.5 text-red-500/80 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors cursor-pointer border border-red-200/60 dark:border-red-800/40 disabled:opacity-50"
                                title="Delete Lead"
                                aria-label={`Delete lead ${leadName}`}
                              >
                                {deletingLeadKey === `del-${idx}` ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>

                          <div className="text-xs text-gray-600 dark:text-white/70 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 flex-wrap">
                            <div className="flex items-center gap-1.5 bg-gray-50 dark:bg-white/[0.04] px-2 py-1 rounded-lg border border-gray-100 dark:border-white/5">
                              <span>📧 {lead.email}</span>
                              <button
                                type="button"
                                onClick={() => handleCopyLeadField(lead.email, `email-${idx}`)}
                                className="p-0.5 text-gray-400 hover:text-gray-700 dark:hover:text-white rounded transition-colors cursor-pointer"
                                title="Copy email address"
                              >
                                {copiedLeadKey === `email-${idx}` ? (
                                  <Check className="w-3 h-3 text-emerald-500" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                            {lead.phone && (
                              <div className="flex items-center gap-1.5 bg-gray-50 dark:bg-white/[0.04] px-2 py-1 rounded-lg border border-gray-100 dark:border-white/5">
                                <span>📞 {lead.phone}</span>
                                <button
                                  type="button"
                                  onClick={() => handleCopyLeadField(lead.phone, `phone-${idx}`)}
                                  className="p-0.5 text-gray-400 hover:text-gray-700 dark:hover:text-white rounded transition-colors cursor-pointer"
                                  title="Copy phone number"
                                >
                                  {copiedLeadKey === `phone-${idx}` ? (
                                    <Check className="w-3 h-3 text-emerald-500" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Quick Message Actions */}
                          <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-gray-100 dark:border-white/5">
                            <a
                              href={`mailto:${lead.email}?subject=Connecting%20via%20${encodeURIComponent(leadsModalCard.title)}`}
                              className="px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 rounded-lg flex items-center gap-1.5 transition-colors border border-emerald-200 dark:border-emerald-800/40"
                            >
                              <Mail className="w-3 h-3" />
                              <span>Send Email</span>
                            </a>
                            {lead.phone && (
                              <>
                                <a
                                  href={`https://wa.me/${waPhone}?text=${encodeURIComponent(`Hi ${leadName}, nice connecting with you via DynamicQR!`)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-100/80 dark:bg-emerald-900/40 hover:bg-emerald-200 dark:hover:bg-emerald-800/60 rounded-lg flex items-center gap-1.5 transition-colors border border-emerald-300 dark:border-emerald-700/50"
                                >
                                  <MessageSquare className="w-3 h-3" />
                                  <span>WhatsApp</span>
                                </a>
                                <a
                                  href={`tel:${cleanPhone}`}
                                  className="px-2.5 py-1 text-[11px] font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 rounded-lg flex items-center gap-1.5 transition-colors border border-blue-200 dark:border-blue-800/40"
                                >
                                  <Phone className="w-3 h-3" />
                                  <span>Call / SMS</span>
                                </a>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => handleCopyLeadField(`Name: ${leadName}\nEmail: ${lead.email}${lead.phone ? `\nPhone: ${lead.phone}` : ''}`, `all-${idx}`)}
                              className="px-2.5 py-1 text-[11px] font-semibold text-gray-700 dark:text-white/80 bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              {copiedLeadKey === `all-${idx}` ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-500" />
                                  <span>Copied Full Info</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy All</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center border-2 border-dashed border-[#11140F]/10 dark:border-white/12 rounded-2xl p-6 space-y-2">
                  <Users className="w-8 h-8 mx-auto text-[#11140F]/30 dark:text-white/30" />
                  <div className="text-xs font-semibold text-[#11140F] dark:text-white">No Contacts Exchanged Yet</div>
                  <p className="text-xs text-[#11140F]/60 dark:text-white/55 max-w-sm mx-auto">
                    When someone views your digital vCard and taps &ldquo;Exchange Contact Info&rdquo;, their contact details are saved here and instant emails are automatically sent to both of you.
                  </p>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#11140F]/10 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] text-[#11140F]/50 dark:text-white/50">
                Connected via two-way instant notification
              </span>
              <button
                type="button"
                onClick={() => setLeadsModalCard(null)}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 text-[#11140F] dark:text-white/85 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UNIFIED SCAN & CLICK ANALYTICS MODAL */}
      <ScanAnalyticsModal
        isOpen={Boolean(analyticsItem)}
        kind="microsaas"
        itemId={analyticsItem?.id || ''}
        initialTitle={analyticsItem?.title}
        onClose={() => {
          setAnalyticsItem(null);
          fetchItems(true);
        }}
      />

      {/* QUICK QR CODE PREVIEW & DOWNLOAD MODAL */}
      {quickQrItem && (
        <div
          onClick={() => setQuickQrItem(null)}
          className="fixed inset-0 z-50 bg-[#11140F]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`bg-white dark:bg-[#0E1017] rounded-3xl border border-[#11140F]/10 dark:border-white/10 shadow-2xl w-full p-6 text-center space-y-4 text-[#11140F] dark:text-white my-auto max-h-[90vh] overflow-y-auto transition-all ${
              showQuickQrShapes ? 'max-w-lg' : 'max-w-sm'
            }`}
          >
            <div className="flex items-center justify-between border-b border-[#11140F]/10 dark:border-white/10 pb-3">
              <div className="text-left">
                <h3 className="text-sm font-bold text-[#11140F] dark:text-white truncate max-w-[220px]">
                  {quickQrItem.title}
                </h3>
                <p className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                  {quickQrItem.spec?.rootShortCode ? `/${quickQrItem.spec.rootShortCode}` : `/s/${quickQrItem.slug}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuickQrItem(null)}
                className="text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white text-sm font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="bg-white p-4 rounded-2xl shadow-inner border border-gray-100 flex items-center justify-center mx-auto w-fit">
              <StyledQrCode
                id={`quick-qr-svg-${quickQrItem.id}`}
                value={`${APP_URL}${quickQrItem.spec?.rootShortCode ? `/${quickQrItem.spec.rootShortCode}` : `/s/${quickQrItem.slug}`}`}
                isPreviewProtected={!quickQrItem.active}
                size={200}
                level="H"
                includeMargin={true}
                shape={quickQrShape}
              />
            </div>

            <p className="text-[11px] text-[#11140F]/60 dark:text-white/60 truncate max-w-full px-2 font-mono">
              {quickQrItem.active
                ? `→ ${quickQrItem.spec?.destinationUrl || APP_URL}`
                : 'Publish this draft to activate its live scan destination'}
            </p>

            {/* Toggle QR Shape Customizer */}
            <div className="rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-[#11140F]/[0.02] dark:bg-white/[0.03] p-3 text-left space-y-3">
              <button
                type="button"
                onClick={() => setShowQuickQrShapes((prev) => !prev)}
                className="w-full flex items-center justify-between text-xs font-semibold cursor-pointer"
              >
                <span className="flex items-center gap-1.5 text-[#11140F] dark:text-white">
                  <Shapes className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" />
                  Body &amp; Eye Shapes
                </span>
                <span className="text-emerald-600 dark:text-emerald-400 text-[11px]">
                  {showQuickQrShapes ? 'Hide' : 'Customize'}
                </span>
              </button>
              {showQuickQrShapes && (
                <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10">
                  <QrShapeSelector value={quickQrShape} onChange={setQuickQrShape} compact />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={async () => {
                  const res = await downloadProtectedQr({
                    microSaasId: quickQrItem.id,
                    format: 'png',
                    filename: `qr-${quickQrItem.slug}.png`,
                    shape: quickQrShape,
                    size: 1000,
                    margin: 2,
                    level: 'H',
                  });
                  if (!res.ok) {
                    setErrorMsg(res.error || 'Publish this draft before exporting PNG.');
                    setQuickQrItem(null);
                  }
                }}
                className="col-span-2 min-h-[44px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PNG</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const qPath =
                    quickQrItem.type === 'vcard'
                      ? `/c/${quickQrItem.slug}`
                      : quickQrItem.type === 'menu'
                      ? `/m/${quickQrItem.slug}`
                      : quickQrItem.type === 'wifi'
                      ? `/w/${quickQrItem.slug}`
                      : quickQrItem.spec?.rootShortCode
                      ? `/${quickQrItem.spec.rootShortCode}`
                      : `/s/${quickQrItem.slug}`;
                  openShareModal(
                    qPath,
                    quickQrItem,
                    quickQrItem.type === 'menu'
                      ? 'Business Profile'
                      : quickQrItem.type === 'wifi'
                      ? 'Wi-Fi QR'
                      : quickQrItem.type === 'vcard'
                      ? 'Digital Card'
                      : 'Short Link',
                    quickQrItem.spec?.destinationUrl || quickQrItem.spec?.ssid || undefined
                  );
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-[#007A52]/10 dark:bg-[#00E9A3]/15 hover:bg-[#007A52]/18 dark:hover:bg-[#00E9A3]/25 text-[#007A52] dark:text-[#00E9A3] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopyLink(quickQrItem.spec?.rootShortCode ? `/${quickQrItem.spec.rootShortCode}` : `/s/${quickQrItem.slug}`, quickQrItem.id)}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/20 text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                {copiedId === quickQrItem.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId === quickQrItem.id ? 'Copied' : 'Copy URL'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ShareQrModal
        open={Boolean(shareTarget)}
        onClose={() => setShareTarget(null)}
        url={shareTarget?.url || ''}
        title={shareTarget?.title || ''}
        subtitle={shareTarget?.subtitle}
        kindLabel={shareTarget?.kindLabel}
        shortCode={shareTarget?.shortCode}
        isDraft={Boolean(shareTarget?.isDraft)}
      />

      <FeatureUpgradeModal
        open={Boolean(cardUpgradePrompt)}
        onClose={() => setCardUpgradePrompt(null)}
        evaluation={evaluatePublishRequirements({
          userTier,
          isAdmin,
          quotas: cardUpgradePrompt
            ? [
                {
                  key:
                    cardUpgradePrompt.item.type === 'menu'
                      ? 'business_profile_menu'
                      : cardUpgradePrompt.item.type === 'vcard'
                      ? 'vcard_slots'
                      : cardUpgradePrompt.item.type === 'shortener'
                      ? 'shortener_slots'
                      : 'wifi_slots',
                  neededTotal: cardUpgradePrompt.neededTotal,
                  selector: (e) =>
                    cardUpgradePrompt.item.type === 'menu'
                      ? e.microsaas.menu
                      : cardUpgradePrompt.item.type === 'vcard'
                      ? e.microsaas.vcard
                      : cardUpgradePrompt.item.type === 'shortener'
                      ? e.microsaas.shortener
                      : e.microsaas.wifi,
                },
              ]
            : [],
        })}
        returnTo={`/#workspace?section=${cardUpgradePrompt?.item.type || activeTab}`}
      />
    </div>
  );
}
