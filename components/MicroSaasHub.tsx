'use client';

import React, { useState, useEffect } from 'react';
import {
  Mail,
  Contact,
  Link2,
  Utensils,
  Wifi,
  Check,
  AlertCircle,
} from 'lucide-react';
import ShareQrModal from '@/components/ShareQrModal';
import ScanAnalyticsModal from '@/components/ScanAnalyticsModal';
import CatalogFrontEditorModal, { type CatalogStatePayload } from '@/components/CatalogFrontEditorModal';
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
} from '@/lib/plans';
import {
  loadPendingDraft,
  clearPendingDraft,
  clearActiveDraftReturnTarget,
} from '@/lib/drafts';
import { FeatureUpgradeModal } from '@/components/PublishDraftBar';
import PrintTemplateModal from '@/components/PrintTemplateModal';
import ConfirmModal from '@/components/ConfirmModal';
import { APP_URL } from '@/lib/config';
import type { ShowcaseItem } from '@/components/ShowcaseCardGrid';
import type {
  MicroItem,
  MicroSaasHubProps,
  MicroSaasTab,
  ShareModalTarget,
} from './microsaas/types';
import VCardSection from './microsaas/VCardSection';
import ShortenerSection from './microsaas/ShortenerSection';
import MenuSection from './microsaas/MenuSection';
import WifiSection from './microsaas/WifiSection';
import { VCardCreateModal, VCardEditModal } from './microsaas/VCardModals';
import { ShortenerCreateModal, ShortenerEditModal } from './microsaas/ShortenerModals';
import MenuCreateModal from './microsaas/MenuCreateModal';
import { WifiCreateModal, WifiEditModal } from './microsaas/WifiModals';
import LeadsModal from './microsaas/LeadsModal';
import QuickQrModal from './microsaas/QuickQrModal';

export default function MicroSaasHub({
  userTier,
  isAdmin = false,
  hideHeader = false,
  externalActiveTab,
  onTabChange,
}: MicroSaasHubProps) {
  const [activeTab, setActiveTab] = useState<MicroSaasTab>(
    externalActiveTab || 'mailing'
  );

  useEffect(() => {
    if (externalActiveTab && externalActiveTab !== activeTab) {
      setActiveTab(externalActiveTab);
    }
  }, [externalActiveTab]);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleTabChange = (tab: MicroSaasTab) => {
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
  const [shareTarget, setShareTarget] = useState<ShareModalTarget | null>(null);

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
      const rawExp = wifiForm.expiresAt.trim();
      const expiresAtIso =
        rawExp && Number.isFinite(Date.parse(rawExp)) ? new Date(rawExp).toISOString() : null;
      const res = await fetch('/api/wifi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...wifiForm,
          expiresAt: expiresAtIso,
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
      expiresAt: (() => {
        if (!spec.expiresAt) return '';
        const d = new Date(spec.expiresAt);
        if (Number.isNaN(d.getTime())) return '';
        const pad = (n: number) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      })(),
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
        <VCardSection
          vcards={vcards}
          loading={loading}
          entitlements={entitlements}
          actionLoading={actionLoading}
          publishingItemId={publishingItemId}
          extendingItemId={extendingItemId}
          onCreate={() => setShowVCardModal(true)}
          onEdit={handleOpenEditVcard}
          onAnalytics={setAnalyticsItem}
          onLeads={setLeadsModalCard}
          onShare={openShareModal}
          onPublish={publishExistingItem}
          onExtend={extendExistingItem}
          onPrint={setPrintVcard}
          onDelete={setDeleteConfirmTarget}
        />
      )}

      {/* TAB 3: LINK SHORTENER */}
      {activeTab === 'shortener' && (
        <ShortenerSection
          shorteners={shorteners}
          loading={loading}
          entitlements={entitlements}
          copiedId={copiedId}
          publishingItemId={publishingItemId}
          onCreate={() => setShowShortenerModal(true)}
          onEdit={handleOpenEditShortener}
          onAnalytics={setAnalyticsItem}
          onQuickQr={setQuickQrItem}
          onShare={openShareModal}
          onCopyLink={handleCopyLink}
          onPublish={publishExistingItem}
          onPrint={setPrintLink}
          onDelete={setDeleteConfirmTarget}
        />
      )}

      {/* TAB 4: BUSINESS PROFILES / MENUS */}
      {activeTab === 'menu' && (
        <MenuSection
          menus={menus}
          loading={loading}
          entitlements={entitlements}
          actionLoading={actionLoading}
          publishingItemId={publishingItemId}
          extendingItemId={extendingItemId}
          onCreate={() => setShowMenuModal(true)}
          onEdit={handleOpenEditMenu}
          onAnalytics={setAnalyticsItem}
          onShare={openShareModal}
          onPublish={publishExistingItem}
          onExtend={extendExistingItem}
          onPrint={setPrintMenu}
          onDelete={setDeleteConfirmTarget}
        />
      )}

      {/* TAB 5: DYNAMIC WI-FI */}
      {activeTab === 'wifi' && (
        <WifiSection
          wifis={wifis}
          loading={loading}
          entitlements={entitlements}
          actionLoading={actionLoading}
          publishingItemId={publishingItemId}
          onCreate={() => setShowWifiModal(true)}
          onEdit={handleOpenEditWifi}
          onAnalytics={setAnalyticsItem}
          onShare={openShareModal}
          onPublish={publishExistingItem}
          onPrint={setPrintWifi}
          onDelete={setDeleteConfirmTarget}
        />
      )}

      <VCardCreateModal
        open={showVCardModal}
        onClose={() => setShowVCardModal(false)}
        formRef={vcardFormRef}
        form={vcardForm}
        setForm={setVcardForm}
        onSubmit={handleCreateVCard}
        onSubmitMode={submitCreateVCard}
        errorMsg={errorMsg}
        actionLoading={actionLoading}
        userTier={userTier as PlanTier}
        isAdmin={isAdmin}
        activeCount={vcards.filter((v) => v.active).length}
      />

      <ShortenerCreateModal
        open={showShortenerModal}
        onClose={() => setShowShortenerModal(false)}
        formRef={shortenerFormRef}
        form={shortenerForm}
        setForm={setShortenerForm}
        onSubmit={handleCreateShortener}
        onSubmitMode={submitCreateShortener}
        onScrapeMeta={handleScrapeMeta}
        isScrapingMeta={isScrapingMeta}
        metaScrapeError={metaScrapeError}
        ogPreviewFailed={ogPreviewFailed}
        setOgPreviewFailed={setOgPreviewFailed}
        errorMsg={errorMsg}
        actionLoading={actionLoading}
        userTier={userTier as PlanTier}
        isAdmin={isAdmin}
        activeCount={shorteners.filter((s) => s.active).length}
      />

      <MenuCreateModal
        open={showMenuModal}
        onClose={() => setShowMenuModal(false)}
        formRef={menuFormRef}
        form={menuForm}
        setForm={setMenuForm}
        starterDraft={starterDraft}
        setStarterDraft={setStarterDraft}
        onSubmit={handleCreateMenu}
        onSubmitMode={submitCreateMenu}
        errorMsg={errorMsg}
        actionLoading={actionLoading}
        userTier={userTier as PlanTier}
        isAdmin={isAdmin}
        activeCount={menus.filter((m) => m.active).length}
      />

      <WifiCreateModal
        open={showWifiModal}
        onClose={() => setShowWifiModal(false)}
        formRef={wifiFormRef}
        form={wifiForm}
        setForm={setWifiForm}
        onSubmit={handleCreateWifi}
        onSubmitMode={submitCreateWifi}
        errorMsg={errorMsg}
        actionLoading={actionLoading}
        userTier={userTier as PlanTier}
        isAdmin={isAdmin}
        activeCount={wifis.filter((w) => w.active).length}
      />

      <VCardEditModal
        open={showEditModal === 'vcard'}
        editingItem={editingItem}
        onClose={() => setShowEditModal(null)}
        form={editVcardForm}
        setForm={setEditVcardForm}
        onSubmit={handleUpdateVcard}
        actionLoading={actionLoading}
      />

      <ShortenerEditModal
        open={showEditModal === 'shortener'}
        editingItem={editingItem}
        onClose={() => setShowEditModal(null)}
        form={editShortenerForm}
        setForm={setEditShortenerForm}
        onSubmit={handleUpdateShortener}
        actionLoading={actionLoading}
      />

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

      <WifiEditModal
        open={showEditModal === 'wifi'}
        editingItem={editingItem}
        onClose={() => setShowEditModal(null)}
        form={editWifiForm}
        setForm={setEditWifiForm}
        onSubmit={handleUpdateWifi}
        actionLoading={actionLoading}
      />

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

      <LeadsModal
        card={leadsModalCard}
        onClose={() => setLeadsModalCard(null)}
        copiedLeadKey={copiedLeadKey}
        deletingLeadKey={deletingLeadKey}
        onClearAll={handleClearAllLeads}
        onExportCsv={exportLeadsCsv}
        onDownloadVcf={handleDownloadLeadVcf}
        onDeleteLead={handleDeleteLead}
        onCopyField={handleCopyLeadField}
      />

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

      <QuickQrModal
        item={quickQrItem}
        onClose={() => setQuickQrItem(null)}
        showShapes={showQuickQrShapes}
        onToggleShapes={() => setShowQuickQrShapes((prev) => !prev)}
        qrShape={quickQrShape}
        onChangeShape={setQuickQrShape}
        copiedId={copiedId}
        onCopyLink={handleCopyLink}
        onShare={openShareModal}
        onError={setErrorMsg}
      />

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
