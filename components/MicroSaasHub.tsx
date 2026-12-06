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
} from 'lucide-react';
import StyledQrCode from '@/components/StyledQrCode';
import QrShapeSelector from '@/components/QrShapeSelector';
import ScanAnalyticsModal from '@/components/ScanAnalyticsModal';
import { useQrShapePreference } from '@/lib/qr/qrShapePrefs';
import CustomerMailingListManager from '@/components/CustomerMailingListManager';
import { PlanTier, PLANS } from '@/lib/plans';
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
  const [loading, setLoading] = useState(false);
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
  const [showEditModal, setShowEditModal] = useState<'vcard' | 'shortener' | 'menu' | 'wifi' | null>(null);

  // Print modal states
  const [printVcard, setPrintVcard] = useState<MicroItem | null>(null);
  const [printLink, setPrintLink] = useState<MicroItem | null>(null);
  const [printMenu, setPrintMenu] = useState<MicroItem | null>(null);
  const [printWifi, setPrintWifi] = useState<MicroItem | null>(null);
  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState<{ id: string; title: string } | null>(null);
  const [leadsModalCard, setLeadsModalCard] = useState<MicroItem | null>(null);
  const [copiedLeadKey, setCopiedLeadKey] = useState<string | null>(null);
  const [quickQrItem, setQuickQrItem] = useState<MicroItem | null>(null);
  const [analyticsItem, setAnalyticsItem] = useState<MicroItem | null>(null);
  const [showQuickQrShapes, setShowQuickQrShapes] = useState(false);
  const [quickQrShape, setQuickQrShape] = useQrShapePreference(quickQrItem?.slug);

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

  const [editMenuForm, setEditMenuForm] = useState<{
    title: string;
    currency: string;
    displayMode?: 'cards' | 'list';
    bannerUrl?: string;
    logoUrl?: string;
    sections: {
      name: string;
      items: {
        id: string;
        title: string;
        description: string;
        price: string;
        isSoldOut: boolean;
        imageUrl?: string;
        badge?: string;
        metaText?: string;
        ctaLabel?: string;
        ctaUrl?: string;
        isVegetarian?: boolean;
        isGlutenFree?: boolean;
        isSpicy?: boolean;
      }[];
    }[];
  }>({
    title: '',
    currency: '$',
    displayMode: 'cards',
    bannerUrl: '',
    logoUrl: '',
    sections: [],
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

  const handleScrapeMeta = async () => {
    if (!shortenerForm.destinationUrl) return;
    setIsScrapingMeta(true);
    setMetaScrapeError(null);
    try {
      const res = await fetch('/api/short-links/scrape-meta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: shortenerForm.destinationUrl }),
      });
      const data = await res.json();
      if (data.success && data.metadata) {
        setShortenerForm((prev) => ({
          ...prev,
          title: prev.title || data.metadata.title || '',
          ogTitle: data.metadata.title || prev.ogTitle || '',
          ogDescription: data.metadata.description || prev.ogDescription || '',
          ogImage: data.metadata.image || prev.ogImage || '',
        }));
      } else {
        setMetaScrapeError(data.error || 'Failed to detect metadata.');
      }
    } catch (err: any) {
      setMetaScrapeError(err.message || 'Scraping failed.');
    } finally {
      setIsScrapingMeta(false);
    }
  };

  const [menuForm, setMenuForm] = useState({
    title: '',
    currency: '$',
    displayMode: 'cards' as 'cards' | 'list',
    slug: '',
    bannerUrl: '',
    logoUrl: '',
  });

  const [wifiForm, setWifiForm] = useState({
    ssid: '',
    password: '',
    authType: 'WPA',
    location: '',
    welcomeMessage: '',
    slug: '',
    bannerUrl: '',
    logoUrl: '',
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

  const handleResetScans = async (item: MicroItem) => {
    if (!window.confirm(`Reset scan/click counter for "${item.title}" to 0?`)) return;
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
      setSuccessMsg(`Scan counter for "${item.title}" reset to 0.`);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error resetting counter');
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
                  placeholder="Short Tagline (e.g. Instant PDF + Figma)"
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

  // Submit Handlers
  const handleCreateVCard = async (e: React.FormEvent) => {
    e.preventDefault();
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
          customLinks: cleanCustomLinks,
          showcaseEnabled: vcardForm.showcaseEnabled,
          showcaseTitle: vcardForm.showcaseTitle || 'Featured Showcase',
          showcaseItems: cleanShowcaseItems,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create digital vCard');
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
      });
      setSuccessMsg('Digital vCard created successfully!');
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
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/shortener', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(shortenerForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create short link');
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
      setSuccessMsg('Short link generated successfully!');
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
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/menu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(menuForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create digital menu');
      setShowMenuModal(false);
      setMenuForm({ title: '', currency: '$', displayMode: 'cards', slug: '', bannerUrl: '', logoUrl: '' });
      setSuccessMsg('Contactless restaurant menu created successfully!');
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
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/wifi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(wifiForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create Wi-Fi network QR');
      setShowWifiModal(false);
      setWifiForm({ ssid: '', password: '', authType: 'WPA', location: '', welcomeMessage: '', slug: '', bannerUrl: '', logoUrl: '' });
      setSuccessMsg('Wi-Fi access card created successfully!');
      setTimeout(() => setSuccessMsg(null), 3000);
      fetchItems();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setActionLoading(false);
    }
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

  // Menu Edit Handlers
  const handleOpenEditMenu = (item: MicroItem) => {
    setEditingItem(item);
    const spec = item.spec || {};
    setEditMenuForm({
      title: item.title || '',
      currency: spec.currency || '$',
      displayMode: spec.displayMode === 'list' ? 'list' : 'cards',
      bannerUrl: spec.bannerUrl || '',
      logoUrl: spec.logoUrl || '',
      sections: spec.sections ? JSON.parse(JSON.stringify(spec.sections)) : [],
    });
    setShowEditModal('menu');
  };

  const handleAddDish = (sectionIndex: number) => {
    const updated = [...editMenuForm.sections];
    updated[sectionIndex].items.push({
      id: Date.now().toString(),
      title: 'New Dish',
      description: 'Fresh ingredients',
      price: '15',
      isSoldOut: false,
      imageUrl: '',
    });
    setEditMenuForm({ ...editMenuForm, sections: updated });
  };

  const handleRemoveDish = (sectionIndex: number, itemIndex: number) => {
    const updated = [...editMenuForm.sections];
    updated[sectionIndex].items.splice(itemIndex, 1);
    setEditMenuForm({ ...editMenuForm, sections: updated });
  };

  const handleToggleSoldOut = (sectionIndex: number, itemIndex: number) => {
    const updated = [...editMenuForm.sections];
    updated[sectionIndex].items[itemIndex].isSoldOut = !updated[sectionIndex].items[itemIndex].isSoldOut;
    setEditMenuForm({ ...editMenuForm, sections: updated });
  };

  const handleAddSection = () => {
    setEditMenuForm({
      ...editMenuForm,
      sections: [
        ...editMenuForm.sections,
        {
          name: 'New Section',
          items: [],
        },
      ],
    });
  };

  const handleRemoveSection = (sectionIndex: number) => {
    const updated = [...editMenuForm.sections];
    updated.splice(sectionIndex, 1);
    setEditMenuForm({ ...editMenuForm, sections: updated });
  };

  const handleUpdateMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/microsaas/${editingItem.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editMenuForm.title,
          spec: {
            ...editingItem.spec,
            currency: editMenuForm.currency,
            displayMode: editMenuForm.displayMode || 'cards',
            bannerUrl: editMenuForm.bannerUrl,
            logoUrl: editMenuForm.logoUrl,
            sections: editMenuForm.sections,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update restaurant menu');
      setShowEditModal(null);
      setSuccessMsg('Restaurant menu updated successfully!');
      setTimeout(() => setSuccessMsg(null), 3000);
      fetchItems();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setActionLoading(false);
    }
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
    });
    setShowEditModal('wifi');
  };

  const handleUpdateWifi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setActionLoading(true);
    setErrorMsg(null);
    try {
      const wifiQrString = `WIFI:T:${editWifiForm.authType};S:${editWifiForm.ssid};P:${editWifiForm.password};H:${editWifiForm.isHidden ? 'true' : 'false'};;`;
      const res = await fetch(`/api/microsaas/${editingItem.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editWifiForm.ssid,
          spec: {
            ...editingItem.spec,
            ...editWifiForm,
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
            { id: 'menu', label: 'Menus', count: menus.length, icon: Utensils },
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
                  {vcards.length} / {entitlements.microsaas.vcard} used
                </span>
              </div>
              <p className="text-xs text-[#11140F]/60 dark:text-white/60 mt-1">
                Modern scannable networking card. Supports one-tap RFC 6350 phone contact save and contact exchange leads.
              </p>
            </div>
            {vcards.length < entitlements.microsaas.vcard ? (
              <button
                type="button"
                onClick={() => setShowVCardModal(true)}
                className="py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create vCard</span>
              </button>
            ) : (
              <Link
                href="/pricing"
                className="py-2 px-4 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Upgrade for More Cards</span>
              </Link>
            )}
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-[#11140F]/50 dark:text-white/50 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-[#2F6B4F] dark:text-emerald-400" />
              <span>Loading digital business cards...</span>
            </div>
          ) : vcards.length === 0 ? (
            <div className="py-12 text-center border-2 border-dashed border-[#11140F]/10 dark:border-white/10 rounded-2xl p-6 space-y-3">
              <Contact className="w-8 h-8 mx-auto text-[#11140F]/30 dark:text-white/30" />
              <div className="text-sm font-semibold text-[#11140F] dark:text-white">No Digital vCards Created Yet</div>
              <p className="text-xs text-[#11140F]/60 dark:text-white/60 max-w-sm mx-auto">
                Create your first digital business card. Share your contact info, social profiles, and allow people to exchange contacts with you.
              </p>
              <button
                type="button"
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
                    className="p-5 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#0E1017] hover:border-[#11140F]/20 dark:hover:border-white/20 transition-all space-y-4 shadow-xs flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          {spec.avatarUrl ? (
                            <img
                              src={getOptimizedStorageUrl(spec.avatarUrl)}
                              alt={card.title}
                              loading="lazy"
                              decoding="async"
                              className="w-10 h-10 rounded-full object-cover border-2 border-emerald-500/20 shadow-2xs shrink-0 bg-black/10"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-emerald-700 to-[#11140F] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                              {card.title.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <h4 className="text-sm font-bold text-[#11140F] dark:text-white truncate">{card.title}</h4>
                            <p className="text-xs text-[#2F6B4F] dark:text-emerald-400 font-medium truncate">
                              {spec.title || 'Professional'} {spec.company ? `• ${spec.company}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setAnalyticsItem(card)}
                            className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 cursor-pointer flex items-center gap-1"
                            title="View visits & device analytics for this vCard"
                          >
                            <BarChart3 className="w-2.5 h-2.5" />
                            <span>{card.scansCount === 1 ? '1 visit' : `${card.scansCount} visits`}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResetScans(card)}
                            className="p-1 rounded-md text-[#11140F]/40 dark:text-white/40 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer"
                            title="Reset visit counter to 0"
                          >
                            <RotateCcw className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1 text-xs text-[#11140F]/70 dark:text-white/70">
                        {spec.email && <div className="truncate">📧 {spec.email}</div>}
                        {spec.phone && <div className="truncate">📞 {spec.phone}</div>}
                        
                        {/* Exchanged Leads Button / Counter */}
                        {Array.isArray(spec.leads) && spec.leads.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => setLeadsModalCard(card)}
                            className="w-full mt-2 py-1.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100/80 text-emerald-800 text-xs font-semibold border border-emerald-200/80 transition-colors flex items-center justify-between cursor-pointer group"
                          >
                            <span className="flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5 text-emerald-600" />
                              <span>{spec.leads.length} Contact{spec.leads.length === 1 ? '' : 's'} Exchanged</span>
                            </span>
                            <span className="text-[10px] font-mono font-bold text-emerald-700 group-hover:translate-x-0.5 transition-transform">
                              View Leads →
                            </span>
                          </button>
                        ) : (
                          <div className="pt-1 flex items-center gap-1.5 text-[11px] text-[#11140F]/45 dark:text-white/40">
                            <Users className="w-3 h-3 text-[#11140F]/40 dark:text-white/40" />
                            <span>0 contacts exchanged yet</span>
                          </div>
                        )}

                        <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                          {entitlements.branded_footer ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/40 font-mono">
                              Free: DynamicQR Watermark
                            </span>
                          ) : (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40 font-mono">
                              ✓ White-Label Clean
                            </span>
                          )}
                          {entitlements.custom_domains > 0 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/40 font-mono">
                              Branded Domain
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[#11140F]/50 dark:text-white/50 font-mono text-[11px] pt-0.5">
                          URL: /c/{card.slug}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#11140F]/5 dark:border-white/10 space-y-2">
                      <div className="grid grid-cols-3 gap-1.5">
                        <a
                          href={`/c/${card.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1.5 rounded-lg bg-[#F7F8F5] dark:bg-white/10 hover:bg-[#EEF0EA] dark:hover:bg-white/20 text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 transition-colors border border-transparent dark:border-white/10"
                          title="Open Live Card"
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" />
                          <span>View</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(`/c/${card.slug}`, card.id)}
                          className="px-2 py-1.5 rounded-lg bg-[#F7F8F5] dark:bg-white/10 hover:bg-[#EEF0EA] dark:hover:bg-white/20 text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer border border-transparent dark:border-white/10"
                          title="Copy Link"
                        >
                          {copiedId === card.id ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                          <span>{copiedId === card.id ? 'Copied' : 'Share'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditVcard(card)}
                          className="px-2 py-1.5 rounded-lg bg-[#F7F8F5] dark:bg-white/10 hover:bg-[#EEF0EA] dark:hover:bg-white/20 text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer border border-transparent dark:border-white/10"
                          title="Edit vCard"
                        >
                          <Pencil className="w-3.5 h-3.5 shrink-0" />
                          <span>Edit</span>
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setAnalyticsItem(card)}
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/30 hover:bg-sky-100 dark:hover:bg-sky-950/50 text-sky-700 dark:text-sky-300 text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer border border-sky-200 dark:border-sky-500/30"
                          title="View Scan & Visit Analytics"
                        >
                          <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                          <span>Stats</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPrintVcard(card)}
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer border border-emerald-200 dark:border-emerald-500/30"
                          title="Print QR Card"
                        >
                          <Printer className="w-3.5 h-3.5 shrink-0" />
                          <span>Print</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmTarget({ id: card.id, title: card.title || 'Digital Card' })}
                          disabled={actionLoading}
                          className="p-2 text-red-500/75 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors cursor-pointer border border-transparent hover:border-red-500/20 shrink-0"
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
                  {shorteners.length} / {entitlements.microsaas.shortener} used
                </span>
                <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 flex items-center gap-1">
                  <BarChart3 className="w-3 h-3" />
                  {shorteners.reduce((sum, s) => sum + (s.scansCount || 0), 0)} total clicks
                </span>
              </div>
              <p className="text-xs text-[#11140F]/60 dark:text-white/60 mt-0.5">
                Bitly-style high-speed redirects. Supports UTM campaign auto-tagging and device OS routing (iOS vs Android).
              </p>
            </div>
            {shorteners.length < entitlements.microsaas.shortener ? (
              <button
                type="button"
                onClick={() => setShowShortenerModal(true)}
                className="py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Short Link</span>
              </button>
            ) : (
              <Link
                href="/pricing"
                className="py-2 px-4 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Upgrade for More Links</span>
              </Link>
            )}
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-[#11140F]/50 dark:text-white/50 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-[#2F6B4F] dark:text-emerald-400" />
              <span>Loading short links...</span>
            </div>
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
                  return (
                    <div
                      key={link.id}
                      className="p-4 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#0E1017] space-y-3 overflow-hidden shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-sm text-[#11140F] dark:text-white truncate">{link.title}</div>
                          <div className="font-mono text-xs text-[#2F6B4F] dark:text-emerald-400 font-semibold truncate">
                            /s/{link.slug}
                          </div>
                          <div className="font-mono text-[11px] text-[#11140F]/55 dark:text-white/55 truncate mt-0.5">
                            {spec.destinationUrl}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setAnalyticsItem(link)}
                            className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 flex items-center gap-1 cursor-pointer"
                          >
                            <BarChart3 className="w-2.5 h-2.5" />
                            <span>{link.scansCount} clicks</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResetScans(link)}
                            className="p-1 rounded-md text-[#11140F]/40 dark:text-white/40 hover:text-emerald-600 cursor-pointer"
                            title="Reset click count to 0"
                          >
                            <RotateCcw className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-[#11140F]/5 dark:border-white/10 space-y-1.5">
                        <div className="grid grid-cols-3 gap-1.5">
                          <a
                            href={`/s/${link.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-1.5 rounded-lg bg-[#F7F8F5] dark:bg-white/10 text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 border border-transparent dark:border-white/10"
                          >
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            <span>Open</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyLink(`/s/${link.slug}`, link.id)}
                            className="px-2 py-1.5 rounded-lg bg-[#F7F8F5] dark:bg-white/10 text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer border border-transparent dark:border-white/10"
                          >
                            {copiedId === link.id ? <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                            <span>{copiedId === link.id ? 'Copied' : 'Copy'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEditShortener(link)}
                            className="px-2 py-1.5 rounded-lg bg-[#F7F8F5] dark:bg-white/10 text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer border border-transparent dark:border-white/10"
                          >
                            <Pencil className="w-3.5 h-3.5 shrink-0" />
                            <span>Edit</span>
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setQuickQrItem(link)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#F7F8F5] dark:bg-white/10 text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer border border-transparent dark:border-white/10"
                          >
                            <QrCode className="w-3.5 h-3.5 shrink-0" />
                            <span>QR</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setAnalyticsItem(link)}
                            className="flex-1 px-2.5 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/30 text-sky-700 dark:text-sky-300 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer border border-sky-200 dark:border-sky-500/30"
                          >
                            <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                            <span>Stats</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPrintLink(link)}
                            className="flex-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer border border-emerald-200 dark:border-emerald-500/30"
                          >
                            <Printer className="w-3.5 h-3.5 shrink-0" />
                            <span>Print</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmTarget({ id: link.id, title: link.title || 'Short Link' })}
                            className="p-2 rounded-lg text-red-500/80 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer shrink-0"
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
                  <tr className="border-b border-[#11140F]/10 dark:border-white/10 text-[#11140F]/50 dark:text-white/40 uppercase tracking-wider font-mono">
                    <th className="pb-3 font-semibold">Title / Short Link</th>
                    <th className="pb-3 font-semibold">Destination URL</th>
                    <th className="pb-3 font-semibold">Features</th>
                    <th className="pb-3 font-semibold text-right">Clicks</th>
                    <th className="pb-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#11140F]/5 dark:divide-white/5">
                  {shorteners.map((link) => {
                    const spec = link.spec || {};
                    return (
                      <tr key={link.id} className="hover:bg-[#F7F8F5]/60 dark:hover:bg-white/[0.04] transition-colors">
                        <td className="py-3.5 font-medium text-[#11140F] dark:text-white">
                          <div className="font-bold text-sm">{link.title}</div>
                          <div className="font-mono text-xs text-[#2F6B4F] dark:text-emerald-400 font-semibold tracking-tight">/s/{link.slug}</div>
                        </td>
                        <td className="py-3.5 max-w-xs truncate text-[#11140F]/70 dark:text-white/70 font-mono text-[11px]">
                          {spec.destinationUrl}
                        </td>
                        <td className="py-3.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {spec.utmCampaign && (
                              <span className="text-[10px] bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 rounded font-mono border border-blue-500/20">
                                UTM
                              </span>
                            )}
                            {(spec.iosUrl || spec.androidUrl) && (
                              <span className="text-[10px] bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 px-1.5 py-0.5 rounded font-mono flex items-center gap-0.5 border border-purple-500/20">
                                <Smartphone className="w-2.5 h-2.5" /> OS Route
                              </span>
                            )}
                            {(spec.ogTitle || spec.ogImage) && (
                              <span className="text-[10px] bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded font-mono flex items-center gap-0.5 border border-emerald-500/20">
                                <Sparkles className="w-2.5 h-2.5" /> OG Meta
                              </span>
                            )}
                            {spec.password && (
                              <span className="text-[10px] bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 rounded font-mono flex items-center gap-0.5 border border-amber-500/20">
                                <Key className="w-2.5 h-2.5" /> PIN
                              </span>
                            )}
                            {spec.maxClicks && (
                              <span className="text-[10px] bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 px-1.5 py-0.5 rounded font-mono flex items-center gap-0.5 border border-indigo-500/20">
                                <Shield className="w-2.5 h-2.5" /> Max {spec.maxClicks}
                              </span>
                            )}
                            {spec.expiresAt && (
                              <span className="text-[10px] bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 px-1.5 py-0.5 rounded font-mono flex items-center gap-0.5 border border-rose-500/20">
                                <Clock className="w-2.5 h-2.5" /> Exp: {new Date(spec.expiresAt).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 text-right font-mono font-bold text-sm text-[#11140F] dark:text-white">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setAnalyticsItem(link)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md hover:bg-sky-50 dark:hover:bg-sky-950/40 text-[#11140F] dark:text-white hover:text-sky-700 dark:hover:text-sky-300 transition-colors cursor-pointer"
                              title="View detailed click & QR scan analytics"
                            >
                              <span>{link.scansCount}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleResetScans(link)}
                              className="p-1 rounded-md text-[#11140F]/40 dark:text-white/40 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-white/10 transition-colors cursor-pointer"
                              title="Reset click count to 0"
                            >
                              <RotateCcw className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setAnalyticsItem(link)}
                              className="p-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-700 dark:text-sky-300 transition-colors cursor-pointer border border-sky-200/70 dark:border-sky-500/20"
                              title="View Scan & Click Analytics"
                            >
                              <BarChart3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopyLink(`/s/${link.slug}`, link.id)}
                              className="p-1.5 rounded-lg bg-[#F7F8F5] dark:bg-white/10 hover:bg-[#EEF0EA] dark:hover:bg-white/20 text-[#11140F] dark:text-white transition-colors cursor-pointer border border-transparent dark:border-white/10"
                              title="Copy Short URL"
                            >
                              {copiedId === link.id ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                            <a
                              href={`/s/${link.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg bg-[#F7F8F5] dark:bg-white/10 hover:bg-[#EEF0EA] dark:hover:bg-white/20 text-[#11140F] dark:text-white transition-colors border border-transparent dark:border-white/10"
                              title="Test Redirect"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => setQuickQrItem(link)}
                              className="p-1.5 rounded-lg bg-[#F7F8F5] dark:bg-white/10 hover:bg-[#EEF0EA] dark:hover:bg-white/20 text-[#11140F] dark:text-white transition-colors cursor-pointer border border-transparent dark:border-white/10"
                              title="Quick QR Code & Download"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEditShortener(link)}
                              className="p-1.5 rounded-lg bg-[#F7F8F5] dark:bg-white/10 hover:bg-[#EEF0EA] dark:hover:bg-white/20 text-[#11140F] dark:text-white transition-colors cursor-pointer border border-transparent dark:border-white/10"
                              title="Edit Short Link"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPrintLink(link)}
                              className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer border border-transparent dark:border-emerald-500/20"
                              title="Print QR Sign"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmTarget({ id: link.id, title: link.title || 'Short Link' })}
                              className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                              title="Delete Link"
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
                <h3 className="text-sm font-bold text-[#11140F] dark:text-white">Contactless Restaurant Menus</h3>
                {entitlements.microsaas.menu > 0 ? (
                  <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-md bg-[#11140F]/5 dark:bg-white/10 text-[#11140F]/70 dark:text-white/70">
                    {menus.length} / {entitlements.microsaas.menu} used
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300">
                    Pro & Above
                  </span>
                )}
              </div>
              <p className="text-xs text-[#11140F]/60 dark:text-white/60 mt-0.5">
                Digital menus for table QR codes. Instant price updates, live 86&apos;d sold-out toggles, and dietary tags.
              </p>
            </div>

            {entitlements.microsaas.menu > 0 ? (
              menus.length < entitlements.microsaas.menu ? (
                <button
                  type="button"
                  onClick={() => setShowMenuModal(true)}
                  className="py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Menu</span>
                </button>
              ) : (
                <Link
                  href="/pricing"
                  className="py-2 px-4 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Upgrade for More Menus</span>
                </Link>
              )
            ) : (
              <Link
                href="/pricing"
                className="py-2 px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold hover:bg-[#24523C] transition-all flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Upgrade to Pro to Unlock</span>
              </Link>
            )}
          </div>

          {entitlements.microsaas.menu === 0 ? (
            <div className="py-10 text-center border border-amber-200 dark:border-amber-500/25 bg-amber-50/50 dark:bg-amber-500/10 rounded-2xl p-6 space-y-4">
              <Utensils className="w-10 h-10 mx-auto text-amber-600/70 dark:text-amber-400" />
              <div>
                <h4 className="text-base font-bold text-[#11140F] dark:text-white">Restaurant Menu Builder is a Pro Feature</h4>
                <p className="text-xs text-[#11140F]/70 dark:text-white/70 max-w-md mx-auto mt-1">
                  Restaurants, cafes, and bars print dynamic table QR codes that let diners browse categorized menus, search dishes, and filter by gluten-free, vegan, or spicy options.
                </p>
              </div>
              <Link
                href="/pricing"
                className="py-2.5 px-5 rounded-xl bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#09110D] text-xs font-bold hover:bg-[#2A2E25] dark:hover:bg-[#2EC28A] inline-flex items-center gap-2 shadow-sm transition-all"
              >
                <span>View Pro Plan Upgrade Options</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : loading ? (
            <div className="py-12 text-center text-xs text-[#11140F]/50 dark:text-white/50 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-[#2F6B4F] dark:text-emerald-400" />
              <span>Loading digital menus...</span>
            </div>
          ) : menus.length === 0 ? (
            <div className="py-12 text-center border-2 border-dashed border-[#11140F]/10 dark:border-white/10 rounded-2xl p-6 space-y-3">
              <Utensils className="w-8 h-8 mx-auto text-[#11140F]/30 dark:text-white/30" />
              <div className="text-sm font-semibold text-[#11140F] dark:text-white">No Digital Menus Created Yet</div>
              <p className="text-xs text-[#11140F]/60 dark:text-white/60 max-w-sm mx-auto">
                Create a contactless menu. Organize dishes by sections (Starters, Mains, Drinks) with real-time sold-out toggles.
              </p>
              <button
                type="button"
                onClick={() => setShowMenuModal(true)}
                className="py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Your First Menu</span>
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
                    className="p-5 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#0E1017] hover:border-[#11140F]/20 dark:hover:border-white/20 transition-all space-y-4 shadow-xs flex flex-col justify-between overflow-hidden"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <h4 className="text-sm font-bold text-[#11140F] dark:text-white truncate">{menu.title}</h4>
                          <p className="text-xs text-[#2F6B4F] dark:text-emerald-400 font-medium truncate">{sectionsCount} Menu Categories • Currency: {spec.currency || '$'}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setAnalyticsItem(menu)}
                            className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 cursor-pointer flex items-center gap-1"
                            title="View table scan & device analytics"
                          >
                            <BarChart3 className="w-2.5 h-2.5" />
                            <span>{menu.scansCount} table scans</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResetScans(menu)}
                            className="p-1 rounded-md text-[#11140F]/40 dark:text-white/40 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer"
                            title="Reset scan counter to 0"
                          >
                            <RotateCcw className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1 text-xs text-[#11140F]/70 dark:text-white/70">
                        <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-[#34D399]/10 text-emerald-700 dark:text-[#34D399] border border-emerald-200 dark:border-[#34D399]/25 font-mono">
                            ✓ Pro Contactless Menu
                          </span>
                          {entitlements.custom_domains > 0 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/25 font-mono">
                              Branded Domain
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[#11140F]/50 dark:text-white/50 font-mono text-[11px] pt-1">
                          URL: /m/{menu.slug}
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#11140F]/5 dark:border-white/10 space-y-2">
                      <div className="grid grid-cols-3 gap-1.5">
                        <a
                          href={`/m/${menu.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1.5 rounded-lg bg-[#F7F8F5] dark:bg-white/10 hover:bg-[#EEF0EA] dark:hover:bg-white/20 text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 transition-colors border border-transparent dark:border-white/10"
                          title="Open Live Menu"
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" />
                          <span>View</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(`/m/${menu.slug}`, menu.id)}
                          className="px-2 py-1.5 rounded-lg bg-[#F7F8F5] dark:bg-white/10 hover:bg-[#EEF0EA] dark:hover:bg-white/20 text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer border border-transparent dark:border-white/10"
                          title="Copy Link"
                        >
                          {copiedId === menu.id ? <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                          <span>{copiedId === menu.id ? 'Copied' : 'Share'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditMenu(menu)}
                          className="px-2 py-1.5 rounded-lg bg-[#F7F8F5] dark:bg-white/10 hover:bg-[#EEF0EA] dark:hover:bg-white/20 text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer border border-transparent dark:border-white/10"
                          title="Edit Menu & Dishes"
                        >
                          <Pencil className="w-3.5 h-3.5 shrink-0" />
                          <span>Edit</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setAnalyticsItem(menu)}
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/30 hover:bg-sky-100 dark:hover:bg-sky-950/50 text-sky-700 dark:text-sky-300 text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer border border-sky-200 dark:border-sky-500/30"
                          title="View Menu Scan Analytics"
                        >
                          <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                          <span>Stats</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPrintMenu(menu)}
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer border border-emerald-200 dark:border-emerald-500/30"
                          title="Print Table Tent QR"
                        >
                          <Printer className="w-3.5 h-3.5 shrink-0" />
                          <span>Print</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmTarget({ id: menu.id, title: menu.title || 'Restaurant Menu' })}
                          disabled={actionLoading}
                          className="p-2 rounded-lg text-red-500/80 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer border border-transparent hover:border-red-500/20 shrink-0"
                          title="Delete Menu"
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
                  {wifis.length} / {entitlements.microsaas.wifi} used
                </span>
              </div>
              <p className="text-xs text-[#11140F]/60 dark:text-white/60 mt-0.5">
                Camera auto-connect QR codes for cafes, hotels, and offices. Update network passwords without reprinting physical flyers.
              </p>
            </div>
            {wifis.length < entitlements.microsaas.wifi ? (
              <button
                type="button"
                onClick={() => setShowWifiModal(true)}
                className="py-2 px-4 rounded-xl bg-[#11140F] dark:bg-emerald-600 text-white text-xs font-semibold hover:bg-[#2A2E25] dark:hover:bg-emerald-500 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Wi-Fi QR</span>
              </button>
            ) : (
              <Link
                href="/pricing"
                className="py-2 px-4 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Upgrade for More Networks</span>
              </Link>
            )}
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-[#11140F]/50 dark:text-white/50 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-[#2F6B4F] dark:text-emerald-400" />
              <span>Loading Wi-Fi cards...</span>
            </div>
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
                    className="p-5 rounded-2xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#0E1017] hover:border-[#11140F]/20 dark:hover:border-white/20 transition-all space-y-4 shadow-xs flex flex-col justify-between overflow-hidden"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Wifi className="w-4 h-4 text-[#2F6B4F] dark:text-emerald-400 shrink-0" />
                            <h4 className="text-sm font-bold text-[#11140F] dark:text-white truncate">{spec.ssid || wifi.title}</h4>
                          </div>
                          {spec.location && (
                            <p className="text-xs text-[#11140F]/60 dark:text-white/60 mt-0.5 truncate">📍 {spec.location}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setAnalyticsItem(wifi)}
                            className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/30 hover:bg-blue-100 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30 cursor-pointer flex items-center gap-1"
                            title="View Wi-Fi scan analytics"
                          >
                            <BarChart3 className="w-2.5 h-2.5" />
                            <span>{wifi.scansCount || 0} scans</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResetScans(wifi)}
                            className="p-1 rounded-md text-[#11140F]/40 dark:text-white/40 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer"
                            title="Reset scan counter to 0"
                          >
                            <RotateCcw className="w-2.5 h-2.5" />
                          </button>
                          <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-500/30">
                            {spec.authType || 'WPA'}
                          </span>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-xl bg-[#F7F8F5] dark:bg-white/[0.04] border border-[#11140F]/5 dark:border-white/10 text-xs space-y-1">
                        <div className="text-[11px] text-[#11140F]/60 dark:text-white/60">Password:</div>
                        <div className="font-mono font-bold text-[#11140F] dark:text-white select-all">
                          {spec.password ? '••••••••••••' : '(No Password / Open)'}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 pt-0.5 flex-wrap">
                        {entitlements.branded_footer ? (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 font-mono">
                            Free: DynamicQR Watermark
                          </span>
                        ) : (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 font-mono">
                            ✓ White-Label Clean
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-[#11140F]/50 dark:text-white/50 font-mono pt-1">
                        URL: /w/{wifi.slug}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#11140F]/5 dark:border-white/10 space-y-2">
                      <div className="grid grid-cols-3 gap-1.5">
                        <a
                          href={`/w/${wifi.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1.5 rounded-lg bg-[#F7F8F5] dark:bg-white/10 hover:bg-[#EEF0EA] dark:hover:bg-white/20 text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 transition-colors border border-transparent dark:border-white/10"
                          title="Open Wi-Fi Page"
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" />
                          <span>View</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(`/w/${wifi.slug}`, wifi.id)}
                          className="px-2 py-1.5 rounded-lg bg-[#F7F8F5] dark:bg-white/10 hover:bg-[#EEF0EA] dark:hover:bg-white/20 text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer border border-transparent dark:border-white/10"
                          title="Copy Link"
                        >
                          {copiedId === wifi.id ? <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                          <span>{copiedId === wifi.id ? 'Copied' : 'Share'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEditWifi(wifi)}
                          className="px-2 py-1.5 rounded-lg bg-[#F7F8F5] dark:bg-white/10 hover:bg-[#EEF0EA] dark:hover:bg-white/20 text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer border border-transparent dark:border-white/10"
                          title="Edit Wi-Fi Network"
                        >
                          <Pencil className="w-3.5 h-3.5 shrink-0" />
                          <span>Edit</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setAnalyticsItem(wifi)}
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/30 hover:bg-sky-100 dark:hover:bg-sky-950/50 text-sky-700 dark:text-sky-300 text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer border border-sky-200 dark:border-sky-500/30"
                          title="View Wi-Fi Scan Analytics"
                        >
                          <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                          <span>Stats</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPrintWifi(wifi)}
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer border border-emerald-200 dark:border-emerald-500/30"
                          title="Print Wi-Fi QR Card"
                        >
                          <Printer className="w-3.5 h-3.5 shrink-0" />
                          <span>Print</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmTarget({ id: wifi.id, title: wifi.title || 'Wi-Fi Network' })}
                          disabled={actionLoading}
                          className="p-2 rounded-lg text-red-500/80 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer border border-transparent hover:border-red-500/20 shrink-0"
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

            <form onSubmit={handleCreateVCard} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">First Name *</label>
                  <input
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
                  rows={2}
                  value={vcardForm.bio}
                  onChange={(e) => setVcardForm({ ...vcardForm, bio: e.target.value })}
                  placeholder="Short introduction about yourself or your services..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500 resize-none"
                />
              </div>

              {/* Direct Messaging & Operability */}
              <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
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

              {/* Mini Linktree Links */}
              <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
                      Mini Linktree Links ({vcardForm.customLinks.length})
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

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Custom Slug (Optional)</label>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-mono text-[#11140F]/50 dark:text-white/50">/c/</span>
                  <input
                    type="text"
                    value={vcardForm.slug}
                    onChange={(e) => setVcardForm({ ...vcardForm, slug: e.target.value })}
                    placeholder="sarah-jenkins"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
              </div>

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

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#11140F]/10 dark:border-white/10 dark:border-white/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowVCardModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2.5 rounded-xl bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] text-xs font-bold hover:bg-[#2A2E25] dark:hover:bg-white/90 transition-all cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {actionLoading ? 'Creating...' : 'Create Digital vCard'}
                </button>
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

            <form onSubmit={handleCreateShortener} className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Destination URL *</label>
                  <button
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
                    type="text"
                    value={shortenerForm.title}
                    onChange={(e) => setShortenerForm({ ...shortenerForm, title: e.target.value })}
                    placeholder="e.g. Portfolio Promo Link"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Custom Slug</label>
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-mono text-[#11140F]/50 dark:text-white/50">/s/</span>
                    <input
                      type="text"
                      value={shortenerForm.slug}
                      onChange={(e) => setShortenerForm({ ...shortenerForm, slug: e.target.value })}
                      placeholder="custom-slug"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* OpenGraph & Social Preview (Bitly / Dub style) */}
              <div className="p-3.5 bg-[#F7F8F5] dark:bg-white/[0.03] rounded-2xl border border-[#11140F]/10 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Social Media Unfurl &amp; OG Metadata</span>
                  </span>
                  <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">Bitly/Dub Meta</span>
                </div>

                {/* Live Social Card Preview */}
                {(shortenerForm.ogTitle || shortenerForm.destinationUrl) && (
                  <div className="rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#151912] overflow-hidden text-xs shadow-2xs">
                    {shortenerForm.ogImage && (
                      <div className="h-28 w-full bg-cover bg-center border-b border-black/5 dark:border-white/5" style={{ backgroundImage: `url(${shortenerForm.ogImage})` }} />
                    )}
                    <div className="p-3 space-y-1">
                      <div className="font-mono text-[10px] text-[#11140F]/45 dark:text-white/45 truncate">
                        {shortenerForm.destinationUrl ? new URL(shortenerForm.destinationUrl.startsWith('http') ? shortenerForm.destinationUrl : `https://${shortenerForm.destinationUrl}`).hostname : 'yourdomain.com'}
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
                  <input
                    type="url"
                    value={shortenerForm.ogImage}
                    onChange={(e) => setShortenerForm({ ...shortenerForm, ogImage: e.target.value })}
                    placeholder="Custom OG Image URL (e.g. https://.../preview.jpg)"
                    className="w-full px-2.5 py-1.5 text-[11px] rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white font-mono text-[10.5px]"
                  />
                </div>
              </div>

              {/* Security, Limits & Expiration */}
              <div className="p-3.5 bg-[#F7F8F5] dark:bg-white/[0.03] rounded-2xl border border-[#11140F]/10 dark:border-white/10 space-y-2.5">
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
                <div className="grid grid-cols-3 gap-2">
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

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#11140F]/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowShortenerModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2.5 rounded-xl bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] text-xs font-bold hover:bg-[#2A2E25] dark:hover:bg-white/90 transition-all cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {actionLoading ? 'Creating...' : 'Create Short Link'}
                </button>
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
                <Utensils className="w-5 h-5 text-[#2F6B4F]" />
                <h3 className="text-base font-bold text-[#11140F] dark:text-white">Create Digital Restaurant Menu</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowMenuModal(false)}
                className="text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateMenu} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Restaurant / Menu Name *</label>
                <input
                  type="text"
                  required
                  value={menuForm.title}
                  onChange={(e) => setMenuForm({ ...menuForm, title: e.target.value })}
                  placeholder="e.g. Bistro Lumina - Evening Dinner"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Currency Symbol</label>
                  <select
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
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Custom Slug</label>
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-mono text-[#11140F]/50 dark:text-white/50">/m/</span>
                    <input
                      type="text"
                      value={menuForm.slug}
                      onChange={(e) => setMenuForm({ ...menuForm, slug: e.target.value })}
                      placeholder="bistro-lumina"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* Default Display Style Selector */}
              <div className="space-y-1">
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
                    📋 Classic Menu List
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-[#11140F]/70 dark:text-white/70 bg-[#F7F8F5] dark:bg-white/[0.03] p-3 rounded-xl border border-[#11140F]/10 dark:border-white/10">
                ✨ Includes pre-configured sample sections (Starters, Mains, Drinks) with vegetarian, gluten-free, and spicy badges. You can immediately preview or customize the live menu.
              </p>

              {/* Restaurant Branding Images */}
              <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 dark:border-white/10 dark:border-white/10 space-y-3">
                <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
                  Restaurant Visual Branding (Optional)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ImageUploadField
                    label="Restaurant Logo / Badge"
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

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#11140F]/10 dark:border-white/10 dark:border-white/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowMenuModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2.5 rounded-xl bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] text-xs font-bold hover:bg-[#2A2E25] dark:hover:bg-white/90 transition-all cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {actionLoading ? 'Creating...' : 'Create Digital Menu'}
                </button>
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

            <form onSubmit={handleCreateWifi} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Wi-Fi Network SSID *</label>
                <input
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
                  type="text"
                  value={wifiForm.location}
                  onChange={(e) => setWifiForm({ ...wifiForm, location: e.target.value })}
                  placeholder="e.g. Ground Floor Lounge & Cafe"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Custom Slug (Optional)</label>
                <div className="flex items-center gap-1">
                  <span className="text-xs font-mono text-[#11140F]/50 dark:text-white/50">/w/</span>
                  <input
                    type="text"
                    value={wifiForm.slug}
                    onChange={(e) => setWifiForm({ ...wifiForm, slug: e.target.value })}
                    placeholder="guest-lounge"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Wi-Fi Venue Branding Images */}
              <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 dark:border-white/10 dark:border-white/10 space-y-3">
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

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#11140F]/10 dark:border-white/10 dark:border-white/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setShowWifiModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#11140F]/70 dark:text-white/70 hover:text-[#11140F] dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2.5 rounded-xl bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] text-xs font-bold hover:bg-[#2A2E25] dark:hover:bg-white/90 transition-all cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {actionLoading ? 'Creating...' : 'Create Wi-Fi QR'}
                </button>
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

              {/* Mini Linktree Custom Links Builder */}
              <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-[#11140F] dark:text-white uppercase tracking-wider block">
                      Mini Linktree Links ({editVcardForm.customLinks.length})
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
                  <span>OpenGraph Social Preview (Bitly / Dub style)</span>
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
                <input
                  type="url"
                  value={editShortenerForm.ogImage}
                  onChange={(e) => setEditShortenerForm({ ...editShortenerForm, ogImage: e.target.value })}
                  placeholder="OG Image URL (https://...)"
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white font-mono text-[10.5px]"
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
                <div className="grid grid-cols-3 gap-2">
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

      {/* EDIT MODAL 3: RESTAURANT MENU */}
      {showEditModal === 'menu' && editingItem && (
        <div
          onClick={() => setShowEditModal(null)}
          className="fixed inset-0 z-50 bg-[#11140F]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#0E1017] rounded-3xl border border-[#11140F]/10 dark:border-white/10 shadow-2xl max-w-2xl w-full p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto text-[#11140F] dark:text-white"
          >
            <div className="flex items-center justify-between border-b border-[#11140F]/10 dark:border-white/10 pb-4">
              <div className="flex items-center gap-2">
                <Utensils className="w-5 h-5 text-[#2F6B4F]" />
                <h3 className="text-base font-bold text-[#11140F] dark:text-white">Edit Restaurant Menu & Dishes</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEditModal(null)}
                className="text-[#11140F]/50 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateMenu} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Menu Title *</label>
                  <input
                    type="text"
                    required
                    value={editMenuForm.title}
                    onChange={(e) => setEditMenuForm({ ...editMenuForm, title: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white focus:outline-hidden focus:border-[#2F6B4F] dark:focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#11140F] dark:text-white/90">Currency Symbol</label>
                  <select
                    value={editMenuForm.currency}
                    onChange={(e) => setEditMenuForm({ ...editMenuForm, currency: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#14161F] text-[#11140F] dark:text-white"
                  >
                    <option value="$">$ (USD / CAD / AUD)</option>
                    <option value="€">€ (EUR)</option>
                    <option value="£">£ (GBP)</option>
                    <option value="₦">₦ (NGN)</option>
                    <option value="¥">¥ (JPY / CNY)</option>
                  </select>
                </div>
              </div>

              {/* Display Mode Selector */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEditMenuForm({ ...editMenuForm, displayMode: 'cards' })}
                  className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    (editMenuForm.displayMode || 'cards') === 'cards'
                      ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] border-transparent'
                      : 'border-[#11140F]/15 dark:border-white/15 text-[#11140F]/70 dark:text-white/70'
                  }`}
                >
                  🖼️ Visual Showcase Cards
                </button>
                <button
                  type="button"
                  onClick={() => setEditMenuForm({ ...editMenuForm, displayMode: 'list' })}
                  className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    editMenuForm.displayMode === 'list'
                      ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] border-transparent'
                      : 'border-[#11140F]/15 dark:border-white/15 text-[#11140F]/70 dark:text-white/70'
                  }`}
                >
                  📋 Classic List View
                </button>
              </div>

              {/* Restaurant Branding Images */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <ImageUploadField
                  label="Restaurant Logo / Badge"
                  value={editMenuForm.logoUrl}
                  onChange={(url) => setEditMenuForm({ ...editMenuForm, logoUrl: url })}
                  variant="logo"
                />
                <ImageUploadField
                  label="Hero Cover Banner"
                  value={editMenuForm.bannerUrl}
                  onChange={(url) => setEditMenuForm({ ...editMenuForm, bannerUrl: url })}
                  variant="banner"
                />
              </div>

              {/* Sections & Items Management */}
              <div className="space-y-4 pt-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#11140F] dark:text-white uppercase tracking-wider">
                    Menu Sections & Dishes ({editMenuForm.sections.length} categories)
                  </label>
                  <button
                    type="button"
                    onClick={handleAddSection}
                    className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-[#F7F8F5] dark:bg-white/10 hover:bg-[#EEF0EA] dark:hover:bg-white/15 text-[#2F6B4F] dark:text-emerald-400 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Section</span>
                  </button>
                </div>

                {editMenuForm.sections.map((section, sIdx) => (
                  <div key={sIdx} className="p-3.5 rounded-2xl bg-[#F7F8F5] dark:bg-white/[0.03] border border-[#11140F]/8 dark:border-white/10 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={section.name}
                        onChange={(e) => {
                          const updated = [...editMenuForm.sections];
                          updated[sIdx].name = e.target.value;
                          setEditMenuForm({ ...editMenuForm, sections: updated });
                        }}
                        className="text-xs font-bold text-[#11140F] dark:text-white bg-white dark:bg-[#14161F] px-2.5 py-1.5 rounded-lg border border-[#11140F]/15 dark:border-white/15 w-full max-w-xs"
                        placeholder="Section Category Name"
                      />
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleAddDish(sIdx)}
                          className="px-2 py-1 text-[11px] font-semibold bg-white dark:bg-white/10 border border-[#11140F]/15 dark:border-white/15 rounded-md hover:bg-gray-50 dark:hover:bg-white/15 text-[#11140F] dark:text-white flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Dish</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveSection(sIdx)}
                          className="p-1 text-red-500 hover:bg-red-50 rounded-md cursor-pointer"
                          title="Remove Category"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {section.items.map((dish, dIdx) => (
                        <div
                          key={dish.id || dIdx}
                          className="p-3 bg-white dark:bg-[#14161F] rounded-xl border border-[#11140F]/8 dark:border-white/10 space-y-2.5"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <input
                                type="text"
                                value={dish.title}
                                onChange={(e) => {
                                  const updated = [...editMenuForm.sections];
                                  updated[sIdx].items[dIdx].title = e.target.value;
                                  setEditMenuForm({ ...editMenuForm, sections: updated });
                                }}
                                placeholder="Dish name"
                                className="text-xs font-semibold px-2 py-1 rounded border border-[#11140F]/10 dark:border-white/15 bg-white dark:bg-[#1a1d26] text-[#11140F] dark:text-white"
                              />
                              <input
                                type="text"
                                value={dish.price}
                                onChange={(e) => {
                                  const updated = [...editMenuForm.sections];
                                  updated[sIdx].items[dIdx].price = e.target.value;
                                  setEditMenuForm({ ...editMenuForm, sections: updated });
                                }}
                                placeholder="Price"
                                className="text-xs px-2 py-1 rounded border border-[#11140F]/10 dark:border-white/15 bg-white dark:bg-[#1a1d26] text-[#11140F] dark:text-white font-mono"
                              />
                              <input
                                type="text"
                                value={dish.description}
                                onChange={(e) => {
                                  const updated = [...editMenuForm.sections];
                                  updated[sIdx].items[dIdx].description = e.target.value;
                                  setEditMenuForm({ ...editMenuForm, sections: updated });
                                }}
                                placeholder="Description"
                                className="text-xs px-2 py-1 rounded border border-[#11140F]/10 dark:border-white/15 bg-white dark:bg-[#1a1d26] text-gray-600 dark:text-white/70"
                              />
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <label className="flex items-center gap-1 text-[11px] font-mono cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={dish.isSoldOut}
                                  onChange={() => handleToggleSoldOut(sIdx, dIdx)}
                                  className="rounded text-red-600 cursor-pointer"
                                />
                                <span className={dish.isSoldOut ? 'text-red-600 font-bold' : 'text-gray-500'}>
                                  {dish.isSoldOut ? 'Sold Out' : 'Available'}
                                </span>
                              </label>
                              <button
                                type="button"
                                onClick={() => handleRemoveDish(sIdx, dIdx)}
                                className="p-1 text-red-400 hover:text-red-700 cursor-pointer"
                                title="Delete Dish"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Optional Card Badge, Meta Note & Pop-Up Link */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                            <input
                              type="text"
                              value={dish.metaText || ''}
                              onChange={(e) => {
                                const updated = [...editMenuForm.sections];
                                updated[sIdx].items[dIdx].metaText = e.target.value;
                                setEditMenuForm({ ...editMenuForm, sections: updated });
                              }}
                              placeholder="Card Meta (e.g. Cooking Time: 30 mins)"
                              className="text-xs px-2 py-1 rounded border border-[#11140F]/10 dark:border-white/15 bg-white dark:bg-[#1a1d26] text-[#11140F] dark:text-white"
                            />
                            <input
                              type="text"
                              value={dish.badge || ''}
                              onChange={(e) => {
                                const updated = [...editMenuForm.sections];
                                updated[sIdx].items[dIdx].badge = e.target.value;
                                setEditMenuForm({ ...editMenuForm, sections: updated });
                              }}
                              placeholder="Corner Badge (e.g. 4.5 or Popular)"
                              className="text-xs px-2 py-1 rounded border border-[#11140F]/10 dark:border-white/15 bg-white dark:bg-[#1a1d26] text-[#11140F] dark:text-white"
                            />
                            <input
                              type="text"
                              value={dish.ctaLabel || ''}
                              onChange={(e) => {
                                const updated = [...editMenuForm.sections];
                                updated[sIdx].items[dIdx].ctaLabel = e.target.value;
                                setEditMenuForm({ ...editMenuForm, sections: updated });
                              }}
                              placeholder="Pop-Up Button Label (optional)"
                              className="text-xs px-2 py-1 rounded border border-[#11140F]/10 dark:border-white/15 bg-white dark:bg-[#1a1d26] text-[#11140F] dark:text-white"
                            />
                            <input
                              type="url"
                              value={dish.ctaUrl || ''}
                              onChange={(e) => {
                                const updated = [...editMenuForm.sections];
                                updated[sIdx].items[dIdx].ctaUrl = e.target.value;
                                setEditMenuForm({ ...editMenuForm, sections: updated });
                              }}
                              placeholder="Order / Action Link https://..."
                              className="text-xs px-2 py-1 rounded border border-[#11140F]/10 dark:border-white/15 bg-white dark:bg-[#1a1d26] text-[#11140F] dark:text-white font-mono"
                            />
                          </div>

                          {/* Dish Photo Uploader */}
                          <div className="pt-2 border-t border-gray-100 dark:border-white/10">
                            <ImageUploadField
                              label={`Item Photo (${dish.title || 'Item'})`}
                              value={dish.imageUrl || ''}
                              onChange={(url) => {
                                const updated = [...editMenuForm.sections];
                                updated[sIdx].items[dIdx].imageUrl = url;
                                setEditMenuForm({ ...editMenuForm, sections: updated });
                              }}
                              variant="dish"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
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
                  {actionLoading ? 'Saving...' : 'Update Restaurant Menu'}
                </button>
              </div>
            </form>
          </div>
        </div>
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
                  <div className="flex items-center justify-between pb-1">
                    <span className="text-xs font-semibold text-[#11140F] dark:text-white">
                      {leadsModalCard.spec.leads.length} Contact{leadsModalCard.spec.leads.length === 1 ? '' : 's'} Captured
                    </span>
                    <button
                      type="button"
                      onClick={() => exportLeadsCsv(leadsModalCard)}
                      className="px-3 py-1.5 rounded-xl bg-[#11140F] dark:bg-emerald-600 dark:hover:bg-emerald-500 hover:bg-[#2A2E25] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export CSV</span>
                    </button>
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
                            <button
                              type="button"
                              onClick={() => handleDownloadLeadVcf(lead, leadsModalCard.title)}
                              className="px-2.5 py-1 text-[11px] font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 rounded-lg flex items-center gap-1.5 cursor-pointer self-start sm:self-auto border border-purple-200 dark:border-purple-800/40"
                              title="Download contact card (.vcf) to import into phone contacts"
                            >
                              <Download className="w-3 h-3" />
                              <span>Save Contact (.vcf)</span>
                            </button>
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
                  /s/{quickQrItem.slug}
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
                value={`${APP_URL}/s/${quickQrItem.slug}`}
                size={200}
                level="H"
                includeMargin={true}
                shape={quickQrShape}
              />
            </div>

            <p className="text-[11px] text-[#11140F]/60 dark:text-white/60 truncate max-w-full px-2 font-mono">
              → {quickQrItem.spec?.destinationUrl || APP_URL}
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
                onClick={() => {
                  const svgEl = document.getElementById(`quick-qr-svg-${quickQrItem.id}`);
                  if (!svgEl) return;
                  const svgData = new XMLSerializer().serializeToString(svgEl);
                  const canvas = document.createElement('canvas');
                  canvas.width = 1000;
                  canvas.height = 1000;
                  const ctx = canvas.getContext('2d');
                  const img = new Image();
                  img.onload = () => {
                    if (ctx) {
                      ctx.fillStyle = '#ffffff';
                      ctx.fillRect(0, 0, 1000, 1000);
                      ctx.drawImage(img, 0, 0, 1000, 1000);
                      const pngUrl = canvas.toDataURL('image/png');
                      const dl = document.createElement('a');
                      dl.download = `qr-${quickQrItem.slug}.png`;
                      dl.href = pngUrl;
                      dl.click();
                    }
                  };
                  img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
                }}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PNG</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopyLink(`/s/${quickQrItem.slug}`, quickQrItem.id)}
                className="px-3 py-2 rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/20 text-[#11140F] dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                {copiedId === quickQrItem.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId === quickQrItem.id ? 'Copied' : 'Copy URL'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
