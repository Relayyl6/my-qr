'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { sanitizeDisplayLocation } from '@/lib/geo/verifyGeo';
import {
  Sparkles,
  Search,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  BarChart3,
  Send,
  SlidersHorizontal,
  Info,
  Maximize2,
  ChevronDown,
  Bell,
  ArrowUpRight,
  QrCode,
  Contact,
  Store,
  Wifi,
  Link2,
  Mail,
  Activity,
  Globe,
  Database,
  ShieldCheck,
  CheckCircle2,
  RotateCcw,
  Lock,
} from 'lucide-react';
import { getOptimizedStorageUrl } from '@/lib/media';
import { FluidReveal } from '@/components/motion/FluidReveal';
import TierBlurPreview, { hasRequiredTier } from '@/components/TierBlurPreview';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

interface WorkspaceOverviewTabProps {
  user: {
    id: string;
    email: string;
    name: string | null;
    avatarUrl?: string | null;
    tier?: string;
  };
  isAdmin?: boolean;
  activeLinksCount: number;
  monthlyScansCount: number;
  links: any[];
  microSaasItems?: any[];
  mailLists?: any[];
  recentScans?: any[];
  customerContacts?: any[];
  onNavigateSection: (section: any) => void;
  onOpenUpgradeModal?: () => void;
}

// Relative date helper
function formatRelativeDate(d: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHour / 24);

  if (diffMin < 2) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;

  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function WorkspaceOverviewTab({
  user,
  isAdmin = false,
  activeLinksCount,
  monthlyScansCount,
  links = [],
  microSaasItems = [],
  mailLists = [],
  recentScans = [],
  customerContacts = [],
  onNavigateSection,
  onOpenUpgradeModal,
}: WorkspaceOverviewTabProps) {
  const userTier = (user?.tier || 'free').toLowerCase();
  const isPaid = userTier !== 'free' || isAdmin;
  const isUltra = userTier === 'ultra' || isAdmin;

  // Real micro-service partitioning
  const vcards = useMemo(() => microSaasItems.filter((i) => i.type === 'vcard'), [microSaasItems]);
  const menus = useMemo(() => microSaasItems.filter((i) => i.type === 'menu'), [microSaasItems]);
  const wifis = useMemo(() => microSaasItems.filter((i) => i.type === 'wifi'), [microSaasItems]);
  const shorteners = useMemo(() => microSaasItems.filter((i) => i.type === 'shortener'), [microSaasItems]);

  const totalSubscribers = useMemo(() => {
    const listTotal = mailLists.reduce((sum, list) => sum + (list._count?.contacts || 0), 0);
    return listTotal || customerContacts.length;
  }, [customerContacts, mailLists]);

  const totalAssetsCount = useMemo(() => {
    return (links?.length || 0) + (microSaasItems?.length || 0) + (mailLists?.length || 0);
  }, [links, microSaasItems, mailLists]);

  // 1. CALCULATE TOTAL REAL PLATFORM SCANS (Zero manipulation)
  const totalScansVolume = useMemo(() => {
    const linkScans = links.reduce((acc, l) => acc + (l.scanCount || 0), 0);
    const microScans = microSaasItems.reduce((acc, m) => acc + (m.scansCount || 0), 0);
    return linkScans + microScans;
  }, [links, microSaasItems]);

  // Top dynamic link by scan volume
  const topLink = useMemo(() => {
    if (!links || links.length === 0) return null;
    return [...links].sort((a, b) => (b.scanCount || 0) - (a.scanCount || 0))[0];
  }, [links]);

  // Normalized real telemetry events from ALL Micro-SaaS items (vCards, Shorteners, Business Profiles, Wi-Fi)
  const normalizedMicroEvents = useMemo(() => {
    const out: Array<{
      id: string;
      date: Date;
      title: string;
      subType: string;
      device: string;
      city: string | null;
      country: string | null;
    }> = [];

    microSaasItems.forEach((m: any) => {
      const spec = m.spec && typeof m.spec === 'object' ? m.spec : {};
      const evs: any[] = Array.isArray(spec.scanEvents) ? spec.scanEvents : [];
      evs.forEach((ev: any, idx: number) => {
        if (!ev?.scannedAt) return;
        const dt = new Date(ev.scannedAt);
        if (isNaN(dt.getTime())) return;
        out.push({
          id: `ms-${m.id}-${idx}-${ev.scannedAt}`,
          date: dt,
          title: m.title || m.slug,
          subType: m.type,
          device: ev.device || 'desktop',
          city: ev.city || null,
          country: ev.country || null,
        });
      });
    });

    return out;
  }, [microSaasItems]);

  // 2. ACCURATE MONTHLY SCAN AGGREGATION FROM DATABASE ACROSS ALL PRODUCTS (Zero double-counting)
  const monthlyBuckets = useMemo(() => {
    const monthKeys = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    const tallies: Record<string, number> = {};
    monthKeys.forEach((m) => { tallies[m] = 0; });

    // 1. Tally logged QR link scan events from recentScans
    const loggedByLink: Record<string, number> = {};
    recentScans.forEach((scan: any) => {
      if (!scan.scannedAt) return;
      const d = new Date(scan.scannedAt);
      const mName = d.toLocaleString('en-US', { month: 'short' });
      if (tallies[mName] !== undefined) {
        tallies[mName] += 1;
      }
      if (scan.qrLinkId) {
        loggedByLink[scan.qrLinkId] = (loggedByLink[scan.qrLinkId] || 0) + 1;
      }
    });

    // 2. Add unlogged QR link scan counts to creation/update month without duplicating logged events
    links.forEach((l: any) => {
      const ref = l.lastScannedAt || l.createdAt;
      if (!ref) return;
      const d = new Date(ref);
      const mName = d.toLocaleString('en-US', { month: 'short' });
      const logged = loggedByLink[l.id] || 0;
      const unlogged = Math.max(0, (l.scanCount || 0) - logged);
      if (tallies[mName] !== undefined && unlogged > 0) {
        tallies[mName] += unlogged;
      }
    });

    // 3. Tally actual Micro-SaaS scanEvents by exact scannedAt month + attribute any legacy remainder cleanly
    normalizedMicroEvents.forEach((ev) => {
      const mName = ev.date.toLocaleString('en-US', { month: 'short' });
      if (tallies[mName] !== undefined) {
        tallies[mName] += 1;
      }
    });
    microSaasItems.forEach((m: any) => {
      const spec = m.spec && typeof m.spec === 'object' ? m.spec : {};
      const logged = Array.isArray(spec.scanEvents) ? spec.scanEvents.length : 0;
      const unlogged = Math.max(0, (m.scansCount || 0) - logged);
      if (unlogged <= 0) return;
      const d = m.updatedAt ? new Date(m.updatedAt) : m.createdAt ? new Date(m.createdAt) : new Date();
      const mName = d.toLocaleString('en-US', { month: 'short' });
      if (tallies[mName] !== undefined) {
        tallies[mName] += unlogged;
      }
    });

    return monthKeys.map((month) => {
      const val = tallies[month] || 0;
      return {
        month,
        value: val,
        scans: val.toLocaleString(),
        display: val >= 1000 ? `${(val / 1000).toFixed(1)}k` : `${val}`,
      };
    });
  }, [recentScans, links, microSaasItems, normalizedMicroEvents]);

  // Filter tabs & interactive state (default to the highest unblurred horizon for user's tier)
  const [timeFilter, setTimeFilter] = useState<'weekly' | 'monthly' | 'yearly' | 'range'>(() => {
    if (isAdmin) return 'yearly';
    const t = (user?.tier || 'free').toLowerCase();
    if (t === 'plus' || t === 'ultra') return 'yearly';
    if (t === 'pro') return 'monthly';
    return 'weekly';
  });
  const requiredTierForTimeFilter = (tab: 'weekly' | 'monthly' | 'yearly' | 'range'): 'free' | 'pro' | 'plus' => {
    if (tab === 'weekly') return 'free';
    if (tab === 'monthly') return 'pro';
    return 'plus';
  };
  const activeTimeFilterLocked =
    timeFilter !== 'weekly' && !hasRequiredTier(userTier, timeFilter === 'monthly' ? 'pro' : 'plus', isAdmin);
  const [chartType, setChartType] = useState<'area' | 'bar'>('area');
  const [chartMounted, setChartMounted] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setChartMounted(true);
    const root = document.documentElement;
    const syncTheme = () => setIsDark(root.classList.contains('dark') || root.classList.contains('saas-dark'));
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const brandStroke = isDark ? '#00E9A3' : '#007A52';
  const brandAccent = isDark ? '#34D59A' : '#00A876';
  const gridStroke = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(17,20,15,0.08)';
  const axisTickColor = isDark ? 'rgba(255,255,255,0.45)' : 'rgba(17,20,15,0.48)';
  const mutedBarFill = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(17,20,15,0.12)';

  // Adaptive bar distribution based on active time filter (Weekly, Monthly, Yearly, Range) across QR Links + Micro-SaaS
  const displayedBars = useMemo(() => {
    if (timeFilter === 'weekly') {
      const dayKeys = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const dayTallies: Record<string, number> = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0 };
      const nowMs = Date.now();
      const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

      const addWeeklyDate = (d: Date) => {
        const ageMs = nowMs - d.getTime();
        if (ageMs >= 0 && ageMs < sevenDaysMs) {
          const dName = d.toLocaleString('en-US', { weekday: 'short' });
          if (dayTallies[dName] !== undefined) dayTallies[dName] += 1;
        }
      };

      recentScans.forEach((scan: any) => {
        if (scan.scannedAt) addWeeklyDate(new Date(scan.scannedAt));
      });
      normalizedMicroEvents.forEach((ev) => addWeeklyDate(ev.date));

      return dayKeys.map((day) => ({
        month: day,
        value: dayTallies[day] || 0,
        scans: (dayTallies[day] || 0).toLocaleString(),
        display: `${dayTallies[day] || 0}`,
      }));
    }

    if (timeFilter === 'monthly') {
      const today = new Date();
      const currentMonth = today.getMonth();
      const currentYear = today.getFullYear();
      const weekTallies = [0, 0, 0, 0];

      const addMonthlyDate = (d: Date) => {
        if (d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
          const day = d.getDate();
          const wIdx = Math.min(3, Math.floor((day - 1) / 7));
          weekTallies[wIdx] += 1;
        }
      };

      recentScans.forEach((scan: any) => {
        if (scan.scannedAt) addMonthlyDate(new Date(scan.scannedAt));
      });
      normalizedMicroEvents.forEach((ev) => addMonthlyDate(ev.date));

      return ['W1 (1-7)', 'W2 (8-14)', 'W3 (15-21)', 'W4 (22-30)'].map((w, idx) => ({
        month: w,
        value: weekTallies[idx] || 0,
        scans: (weekTallies[idx] || 0).toLocaleString(),
        display: `${weekTallies[idx] || 0}`,
      }));
    }

    if (timeFilter === 'range') {
      const qTallies: Record<string, number> = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
      monthlyBuckets.forEach((b) => {
        if (['Jan', 'Feb', 'Mar'].includes(b.month)) qTallies.Q1 += b.value;
        if (['Apr', 'May', 'Jun'].includes(b.month)) qTallies.Q2 += b.value;
        if (['Jul', 'Aug', 'Sep'].includes(b.month)) qTallies.Q3 += b.value;
        if (['Oct', 'Nov', 'Dec'].includes(b.month)) qTallies.Q4 += b.value;
      });
      return ['Q1', 'Q2', 'Q3', 'Q4'].map((q) => ({
        month: q,
        value: qTallies[q] || 0,
        scans: (qTallies[q] || 0).toLocaleString(),
        display: `${qTallies[q] || 0}`,
      }));
    }

    // Default 'yearly' (12 months)
    return monthlyBuckets;
  }, [timeFilter, monthlyBuckets, recentScans, normalizedMicroEvents]);

  // Dynamic Y-Axis scale: scales tightly to actual peak volume so bars stand TALL
  const peakMonthlyScans = useMemo(() => {
    const maxVal = Math.max(...displayedBars.map((b) => b.value), 4);
    if (maxVal <= 10) return 10;
    if (maxVal <= 20) return 20;
    if (maxVal <= 30) return 30;
    if (maxVal <= 40) return 40;
    if (maxVal <= 50) return 50;
    if (maxVal <= 60) return 60;
    if (maxVal <= 80) return 80;
    if (maxVal <= 100) return 100;
    if (maxVal <= 150) return 150;
    if (maxVal <= 200) return 200;
    return Math.ceil(maxVal / 50) * 50;
  }, [displayedBars]);

  // Compute real period-over-period scan growth percentage from displayedBars
  const scanGrowth = useMemo(() => {
    const nonZeroIndices = displayedBars
      .map((b, i) => (b.value > 0 ? i : -1))
      .filter((i) => i !== -1);

    if (nonZeroIndices.length === 0) {
      return { percentText: '0.0%', isPositive: true, isNeutral: true };
    }

    const latestIdx = nonZeroIndices[nonZeroIndices.length - 1];
    const currentVal = displayedBars[latestIdx]?.value || 0;
    const prevVal = latestIdx > 0 ? displayedBars[latestIdx - 1]?.value || 0 : 0;

    if (prevVal === 0) {
      return { percentText: '+100%', isPositive: true, isNeutral: false };
    }

    const rawPct = ((currentVal - prevVal) / prevVal) * 100;
    const formatted = `${rawPct >= 0 ? '+' : ''}${rawPct.toFixed(1)}%`;
    return {
      percentText: formatted,
      isPositive: rawPct >= 0,
      isNeutral: false,
    };
  }, [displayedBars]);

  const ySteps = useMemo(() => [
    peakMonthlyScans,
    Math.round(peakMonthlyScans * 0.75),
    Math.round(peakMonthlyScans * 0.5),
    Math.round(peakMonthlyScans * 0.25),
    0,
  ], [peakMonthlyScans]);

  // Default active month index: November ('Nov' = index 4) or peak month
  const peakMonthIndex = useMemo(() => {
    let bestIdx = 0;
    let bestVal = -1;
    displayedBars.forEach((b, idx) => {
      if (b.value > bestVal) {
        bestVal = b.value;
        bestIdx = idx;
      }
    });
    return bestIdx;
  }, [displayedBars]);

  // Filter tabs & interactive state
  const [selectedBarIndex, setSelectedBarIndex] = useState<number>(peakMonthIndex);
  useEffect(() => {
    setSelectedBarIndex(peakMonthIndex);
  }, [timeFilter, peakMonthIndex]);
  const [searchQuery, setSearchQuery] = useState('');
  const [userAvatar, setUserAvatar] = useState<string | null>(user?.avatarUrl || null);

  useEffect(() => {
    const avatarStorageKey = user?.id ? `dynamicqr_user_avatar_${user.id}` : null;
    if (user?.avatarUrl) {
      setUserAvatar(user.avatarUrl);
    } else if (avatarStorageKey) {
      try {
        const cached = localStorage.getItem(avatarStorageKey);
        setUserAvatar(cached || null);
      } catch (e) {
        setUserAvatar(null);
      }
    } else {
      setUserAvatar(null);
    }

    const handleAvatarChange = (e: any) => {
      if (e.detail?.avatarUrl !== undefined) {
        setUserAvatar(e.detail.avatarUrl || null);
      }
    };
    window.addEventListener('dynamicqr-avatar-change', handleAvatarChange);
    return () => window.removeEventListener('dynamicqr-avatar-change', handleAvatarChange);
  }, [user?.id, user?.avatarUrl]);

  // 3. REAL SERVICE DISTRIBUTION DONUT (Calculated directly from DB)
  const distributionData = useMemo(() => {
    const vcardScans = vcards.reduce((sum, item) => sum + (item.scansCount || 0), 0);
    const shortenerScans = shorteners.reduce((sum, item) => sum + (item.scansCount || 0), 0);
    const menuScans = menus.reduce((sum, item) => sum + (item.scansCount || 0), 0);
    const wifiScans = wifis.reduce((sum, item) => sum + (item.scansCount || 0), 0);
    const qrLinkScans = links.reduce((sum, l) => sum + (l.scanCount || 0), 0);

    const items = [
      { name: 'Dynamic QR Links', count: qrLinkScans || links.length, rawCount: links.length, scans: qrLinkScans, color: '#3B82F6', code: 'links', icon: QrCode },
      { name: 'Branded Shorteners', count: shortenerScans || shorteners.length, rawCount: shorteners.length, scans: shortenerScans, color: '#F5B938', code: 'shortener', icon: Link2 },
      { name: 'vCard Contacts', count: vcardScans || vcards.length, rawCount: vcards.length, scans: vcardScans, color: '#14B8A6', code: 'vcard', icon: Contact },
      { name: 'VIP Mailing Lists', count: totalSubscribers || mailLists.length, rawCount: mailLists.length, scans: totalSubscribers, color: isDark ? '#00E9A3' : '#007A52', code: 'mailing', icon: Mail },
      { name: 'Business Profiles', count: menuScans || menus.length, rawCount: menus.length, scans: menuScans, color: '#A259FF', code: 'menu', icon: Store },
      { name: 'Guest Wi-Fi', count: wifiScans || wifis.length, rawCount: wifis.length, scans: wifiScans, color: '#FF7849', code: 'wifi', icon: Wifi },
    ];

    const grandTotal = items.reduce((sum, i) => sum + i.count, 0) || 1;
    return items.map((i) => ({
      ...i,
      percentage: i.count > 0 ? Math.max(1, Math.round((i.count / grandTotal) * 100)) : 0,
    }));
  }, [links, vcards, shorteners, menus, wifis, mailLists, totalSubscribers, isDark]);

  const topService = useMemo(() => {
    return [...distributionData].sort((a, b) => b.percentage - a.percentage)[0] || distributionData[0];
  }, [distributionData]);

  const pieData = useMemo(() => {
    return distributionData.filter((item) => item.count > 0);
  }, [distributionData]);

  // Top performing routes across QR links & Micro-SaaS items (strictly real DB counts)
  const topRoutesData = useMemo(() => {
    const combined: Array<{
      id: string;
      name: string;
      fullName: string;
      type: string;
      section: string;
      scans: number;
    }> = [];

    links.forEach((l: any) => {
      const scans = Number(l.scanCount || 0);
      if (scans > 0) {
        const full = l.label || l.shortCode || 'QR Link';
        combined.push({
          id: `link-${l.id}`,
          name: full.length > 18 ? `${full.slice(0, 17)}…` : full,
          fullName: full,
          type: 'Dynamic QR',
          section: 'links',
          scans,
        });
      }
    });

    microSaasItems.forEach((m: any) => {
      const scans = Number(m.scansCount || 0);
      if (scans > 0) {
        const full = m.title || m.slug || m.type;
        const typeLabel =
          m.type === 'vcard'
            ? 'vCard'
            : m.type === 'menu'
            ? 'Business Profile'
            : m.type === 'shortener'
            ? 'Shortener'
            : 'Wi-Fi';
        combined.push({
          id: `ms-${m.id}`,
          name: full.length > 18 ? `${full.slice(0, 17)}…` : full,
          fullName: full,
          type: typeLabel,
          section: m.type,
          scans,
        });
      }
    });

    return combined.sort((a, b) => b.scans - a.scans).slice(0, 6);
  }, [links, microSaasItems]);

  // Real device breakdown computed from recentScans + normalizedMicroEvents
  const deviceMixData = useMemo(() => {
    const buckets: Record<string, number> = {
      iOS: 0,
      Android: 0,
      Desktop: 0,
      Other: 0,
    };

    const tallyDevice = (raw: string | null | undefined) => {
      const val = (raw || '').toLowerCase();
      if (val.includes('ios') || val.includes('iphone') || val.includes('ipad')) buckets.iOS += 1;
      else if (val.includes('android')) buckets.Android += 1;
      else if (val.includes('desk') || val.includes('win') || val.includes('mac') || val.includes('linux')) buckets.Desktop += 1;
      else buckets.Other += 1;
    };

    recentScans.forEach((s: any) => tallyDevice(s.device));
    normalizedMicroEvents.forEach((ev) => tallyDevice(ev.device));

    const totalEvents = Object.values(buckets).reduce((a, b) => a + b, 0);
    if (totalEvents === 0) return [];

    return [
      { device: 'iOS', count: buckets.iOS, share: Math.round((buckets.iOS / totalEvents) * 100), fill: isDark ? '#00E9A3' : '#007A52' },
      { device: 'Android', count: buckets.Android, share: Math.round((buckets.Android / totalEvents) * 100), fill: isDark ? '#34D59A' : '#00A876' },
      { device: 'Desktop', count: buckets.Desktop, share: Math.round((buckets.Desktop / totalEvents) * 100), fill: '#3B82F6' },
      { device: 'Other', count: buckets.Other, share: Math.round((buckets.Other / totalEvents) * 100), fill: '#14B8A6' },
    ].filter((d) => d.count > 0);
  }, [recentScans, normalizedMicroEvents, isDark]);

  const totalDeviceEvents = useMemo(
    () => deviceMixData.reduce((sum, d) => sum + d.count, 0),
    [deviceMixData]
  );

  const displayedTotal = useMemo(
    () => displayedBars.reduce((sum, b) => sum + b.value, 0) || 1,
    [displayedBars]
  );

  const topTwoServicesPct = useMemo(() => {
    return distributionData
      .slice(0, 2)
      .reduce((sum, item) => sum + item.percentage, 0);
  }, [distributionData]);

  // Real operational health score from active endpoints
  const healthScore = useMemo(() => {
    const total = links.length + microSaasItems.length;
    if (total === 0) return 100;
    const activeCount =
      links.filter((l) => l.isArchived !== true).length +
      microSaasItems.filter((m) => m.active !== false).length;
    return Math.min(100, Math.round((activeCount / total) * 100));
  }, [links, microSaasItems]);

  // 4. COMBINED REAL LIVE ACTIVITY & SUBSCRIBER STREAM
  const realActivityStream = useMemo(() => {
    const events: Array<{
      id: string;
      date: Date;
      time: string;
      subtext: string;
      status: string;
      statusColor: string;
      title: string;
      meta: string;
      tooltip?: string;
    }> = [];

    // Real Subscriber Contacts from DB
    customerContacts.forEach((contact: any) => {
      const d = contact.createdAt ? new Date(contact.createdAt) : new Date();
      const contactName = contact.firstName
        ? (contact.lastName ? `${contact.firstName} ${contact.lastName}` : contact.firstName)
        : contact.email.split('@')[0];
      const fullDetail = contact.firstName ? `${contact.firstName} (${contact.email})` : contact.email;
      events.push({
        id: `contact-${contact.id}`,
        date: d,
        time: formatRelativeDate(d),
        subtext: 'VIP Lead',
        status: contact.status === 'active' ? 'Active' : 'Captured',
        statusColor: '#10B981',
        title: contactName,
        tooltip: `${fullDetail} • ${contact.list?.name || 'VIP Mailing List'}`,
        meta: contact.list?.name || 'VIP Lead',
      });
    });

    // Real Scans from DB (QR Links + Micro-SaaS vCards, Profiles, Shorteners, Wi-Fi)
    recentScans.forEach((scan: any) => {
      const d = scan.scannedAt ? new Date(scan.scannedAt) : new Date();
      const dev = (scan.device || 'ios').toLowerCase();
      const devBadge = dev.includes('android') ? 'Android' : dev.includes('desk') ? 'Desktop' : 'iOS';
      const devColor = devBadge === 'Android' ? '#2EC4B6' : devBadge === 'Desktop' ? '#F5B938' : '#4E82EE';
      const sanitized = sanitizeDisplayLocation(scan.city, scan.region, scan.country);
      const loc = sanitized.city && sanitized.country ? `${sanitized.city}, ${sanitized.country}` : sanitized.country || sanitized.city || 'Edge Route';
      const linkTitle = scan.qrLink?.label || scan.qrLink?.shortCode || (scan.targetUrl ? 'Direct Redirect' : 'Dynamic Route');

      events.push({
        id: `scan-${scan.id}`,
        date: d,
        time: formatRelativeDate(d),
        subtext: `${devBadge} Redirect`,
        status: 'Routed',
        statusColor: devColor,
        title: linkTitle,
        meta: loc,
      });
    });

    normalizedMicroEvents.forEach((ev) => {
      const dev = (ev.device || 'desktop').toLowerCase();
      const devBadge = dev.includes('android') ? 'Android' : dev.includes('ios') ? 'iOS' : dev.includes('mobile') ? 'Mobile' : 'Desktop';
      const devColor = ev.subType === 'vcard' ? '#2EC4B6' : ev.subType === 'menu' ? '#A259FF' : ev.subType === 'shortener' ? '#F5B938' : '#FF7849';
      const typeLabel = ev.subType === 'vcard' ? 'vCard Visit' : ev.subType === 'menu' ? 'Profile Scan' : ev.subType === 'shortener' ? 'Link Click' : 'Wi-Fi Scan';
      const sanitized = sanitizeDisplayLocation(ev.city, null, ev.country);
      const loc = sanitized.city && sanitized.country ? `${sanitized.city}, ${sanitized.country}` : sanitized.country || sanitized.city || 'Direct Visit';

      events.push({
        id: ev.id,
        date: ev.date,
        time: formatRelativeDate(ev.date),
        subtext: `${devBadge} • ${typeLabel}`,
        status: 'Scanned',
        statusColor: devColor,
        title: ev.title,
        meta: loc,
      });
    });

    // If database was fresh with no scans or contacts, add actual links created
    if (events.length === 0) {
      links.forEach((l: any) => {
        const d = l.createdAt ? new Date(l.createdAt) : new Date();
        events.push({
          id: `link-${l.id}`,
          date: d,
          time: formatRelativeDate(d),
          subtext: 'QR Route',
          status: 'Deployed',
          statusColor: '#4E82EE',
          title: l.label || l.shortCode,
          meta: `${l.scanCount || 0} Scans`,
        });
      });
    }

    events.sort((a, b) => b.date.getTime() - a.date.getTime());
    return events;
  }, [recentScans, normalizedMicroEvents, customerContacts, links]);

  // Operational search filter across real activity stream
  const filteredFeed = useMemo(() => {
    if (!searchQuery.trim()) return realActivityStream.slice(0, 3);
    const q = searchQuery.toLowerCase();
    return realActivityStream.filter(
      (item) => item.title.toLowerCase().includes(q) || item.meta.toLowerCase().includes(q) || item.subtext.toLowerCase().includes(q)
    ).slice(0, 3);
  }, [realActivityStream, searchQuery]);

  // 5. FULLY OPERATIONAL REAL CALENDAR DATA
  const [calendarMonthOffset, setCalendarMonthOffset] = useState<number>(0); // 0 = Current month, -1 = Prev, +1 = Next
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<{ year: number; month: number; day: number }>(() => {
    const today = new Date();
    return { year: today.getFullYear(), month: today.getMonth(), day: today.getDate() };
  });

  const calendarViewDate = useMemo(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth() + calendarMonthOffset, 1);
  }, [calendarMonthOffset]);

  const calendarMonthLabel = useMemo(() => {
    return calendarViewDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  }, [calendarViewDate]);

  // Calendar Day Grid Computation (Monday-based)
  const calendarGrid = useMemo(() => {
    const year = calendarViewDate.getFullYear();
    const month = calendarViewDate.getMonth();

    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);
    const totalDays = lastDayOfMonth.getDate();

    // Monday-based day of week: Mon=0, Tue=1, ... Sun=6
    const startDayOfWeek = (firstDayOfMonth.getDay() + 6) % 7;

    // Previous month trailing days
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    const leadingDays: Array<{ day: number; isCurrentMonth: boolean; dateStr: string }> = [];
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const dNum = prevMonthLastDay - i;
      leadingDays.push({
        day: dNum,
        isCurrentMonth: false,
        dateStr: `${year}-${month === 0 ? 12 : month}-${dNum}`,
      });
    }

    // Current month active days
    const monthDays: Array<{ day: number; isCurrentMonth: boolean; dateStr: string; year: number; month: number }> = [];
    for (let i = 1; i <= totalDays; i++) {
      monthDays.push({
        day: i,
        isCurrentMonth: true,
        dateStr: `${year}-${month + 1}-${i}`,
        year,
        month,
      });
    }

    // Next month trailing days to complete full grid row (35 or 42 cells)
    const filledCount = leadingDays.length + monthDays.length;
    const totalCells = filledCount > 35 ? 42 : 35;
    const trailingDays: Array<{ day: number; isCurrentMonth: boolean; dateStr: string }> = [];
    for (let i = 1; i <= totalCells - filledCount; i++) {
      trailingDays.push({
        day: i,
        isCurrentMonth: false,
        dateStr: `${year}-${month + 2}-${i}`,
      });
    }

    return { leadingDays, monthDays, trailingDays };
  }, [calendarViewDate]);

  // Scans by day in the currently viewed month across QR Links + Micro-SaaS items
  const currentMonthDayScans = useMemo(() => {
    const map: Record<number, { count: number; links: Record<string, number> }> = {};
    const year = calendarViewDate.getFullYear();
    const month = calendarViewDate.getMonth();

    const recordDay = (d: Date, label: string) => {
      if (d.getFullYear() === year && d.getMonth() === month) {
        const day = d.getDate();
        if (!map[day]) map[day] = { count: 0, links: {} };
        map[day].count += 1;
        map[day].links[label] = (map[day].links[label] || 0) + 1;
      }
    };

    recentScans.forEach((scan: any) => {
      if (!scan.scannedAt) return;
      recordDay(new Date(scan.scannedAt), scan.qrLink?.label || scan.qrLink?.shortCode || 'Route');
    });

    normalizedMicroEvents.forEach((ev) => {
      recordDay(ev.date, ev.title);
    });

    return map;
  }, [recentScans, normalizedMicroEvents, calendarViewDate]);

  // Selected Day Details for Bottom Card
  const selectedDayTelemetry = useMemo(() => {
    const { year, month, day } = selectedCalendarDate;
    const dayData = (year === calendarViewDate.getFullYear() && month === calendarViewDate.getMonth())
      ? currentMonthDayScans[day]
      : null;

    const count = dayData ? dayData.count : 0;
    const topRoutes = dayData
      ? Object.entries(dayData.links)
          .sort((a, b) => b[1] - a[1])
          .map(([name, c]) => `${name} (${c})`)
          .slice(0, 2)
          .join(' • ')
      : '';

    const dateFormatted = new Date(year, month, day).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });

    return {
      count,
      topRoutes,
      dateFormatted,
      day,
    };
  }, [selectedCalendarDate, calendarViewDate, currentMonthDayScans]);

  // 6. Structured Workspace Synthesis (no conversational chat sidebar on overview per AC/AE)
  // Dynamic AI Synthesis constructed strictly from present database records
  const dynamicAiSynthesis = useMemo(() => {
    const parts: string[] = [];
    if (links.length > 0) {
      parts.push(`${links.length} dynamic QR link${links.length === 1 ? '' : 's'}`);
    }
    if (vcards.length > 0) {
      const cardTitle = vcards[0]?.title || vcards[0]?.slug;
      parts.push(`${vcards.length} vCard${cardTitle ? ` ('${cardTitle}')` : ''}`);
    }
    if (shorteners.length > 0) {
      const shortTitle = shorteners[0]?.title || shorteners[0]?.slug;
      parts.push(`${shorteners.length} branded shortener${shortTitle ? ` ('${shortTitle}')` : ''}`);
    }
    if (menus.length > 0) {
      parts.push(`${menus.length} digital menu${menus.length === 1 ? '' : 's'}`);
    }
    if (wifis.length > 0) {
      parts.push(`${wifis.length} Wi-Fi portal${wifis.length === 1 ? '' : 's'}`);
    }

    let base = parts.length > 0
      ? `Your network is active with ${parts.join(', ')}.`
      : 'Your DynamicQR workspace is live and ready to route traffic.';

    if (totalSubscribers > 0) {
      const listName = mailLists[0]?.name ? ` in '${mailLists[0].name}'` : '';
      base += ` You have captured ${totalSubscribers} VIP subscriber${totalSubscribers === 1 ? '' : 's'}${listName}.`;
    }

    if (topLink && (topLink.scanCount || 0) > 0) {
      const routeName = topLink.label || topLink.shortCode || 'primary route';
      base += ` Top route is '${routeName}' with ${topLink.scanCount} scans.`;
    }

    return base;
  }, [links, vcards, shorteners, menus, wifis, mailLists, totalSubscribers, topLink]);

  const displayName = user?.name || user?.email?.split('@')[0] || 'User';
  const displayEmail = user?.email || '';
  const userInitial = displayName.charAt(0).toUpperCase();

  const selectedMonthBar = displayedBars[selectedBarIndex] || displayedBars[peakMonthIndex];
  const draftLinksCount = links.filter((l: any) => l && l.published === false).length;

  return (
    <div className="w-full flex flex-col gap-6 sm:gap-7 text-[#11140F] dark:text-white font-sans max-w-[1680px] mx-auto bg-[#F7F8F5] dark:bg-[#080907] px-1 sm:px-2 pt-2 pb-10 transition-colors duration-200">
      
      {/* 1. TOP HEADER ISLAND: DASHBOARD TITLE + OPERATIONAL SEARCH + USER PROFILE */}
      <FluidReveal preset="slideDown" className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 shrink-0 px-1 pt-1">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#11140F] dark:text-white truncate">
            Dashboard
          </h1>
          <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full bg-[#11140F]/5 dark:bg-white/5 border border-[#11140F]/10 dark:border-white/10 text-[10px] font-mono text-[#11140F]/60 dark:text-white/50">
            {links.length} Active Routes • {totalSubscribers} Subscribers
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Operational Pill Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#11140F]/45 dark:text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search links, leads..."
              className="w-32 sm:w-56 pl-8 pr-3 py-1.5 text-xs rounded-full bg-white dark:bg-[#11140F] border border-[#11140F]/12 dark:border-white/10 text-[#11140F] dark:text-white placeholder:text-[#11140F]/40 dark:placeholder:text-white/40 focus:outline-none focus:border-[#007A52] dark:focus:border-[#00E9A3] transition-all shadow-2xs"
            />
          </div>

          {/* User Profile Capsule */}
          <button
            type="button"
            onClick={() => onOpenUpgradeModal && onOpenUpgradeModal()}
            className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-white dark:bg-[#11140F] border border-[#11140F]/12 dark:border-white/10 hover:border-[#007A52]/40 dark:hover:border-[#00E9A3]/30 transition-all cursor-pointer text-left shadow-2xs"
            title="Profile & Sovereign Tier"
          >
            <div className="w-6 h-6 rounded-full overflow-hidden bg-gradient-to-tr from-[#007A52] to-[#00E9A3] text-[#05120C] flex items-center justify-center text-[11px] font-bold shrink-0">
              {userAvatar ? (
                <img
                  src={getOptimizedStorageUrl(userAvatar)}
                  alt="Avatar"
                  className="w-full h-full object-cover"
                />
              ) : (
                userInitial
              )}
            </div>
            <div className="hidden sm:block leading-none pr-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[11.5px] font-semibold text-[#11140F] dark:text-white block leading-tight truncate max-w-[110px]">
                  {displayName}
                </span>
                <span className="text-[8.5px] font-mono uppercase px-1 py-0.5 rounded bg-[#007A52]/10 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] font-bold border border-[#007A52]/20 dark:border-[#00E9A3]/30">
                  {userTier}
                </span>
              </div>
              <span className="text-[9.5px] text-[#11140F]/50 dark:text-white/40 font-mono block leading-tight truncate max-w-[120px]">
                {displayEmail}
              </span>
            </div>
            <ChevronDown className="w-3 h-3 text-[#11140F]/45 dark:text-white/40 shrink-0" />
          </button>

          {/* Notification Bell */}
          <button
            type="button"
            onClick={() => onNavigateSection('mailing')}
            className="w-8 h-8 rounded-full bg-white dark:bg-[#11140F] border border-[#11140F]/12 dark:border-white/10 hover:border-[#007A52]/40 dark:hover:border-[#00E9A3]/30 flex items-center justify-center text-[#11140F]/65 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white transition-all relative cursor-pointer shrink-0"
            title="Captured Leads & Updates"
          >
            <Bell className="w-3.5 h-3.5" />
            <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#00E9A3] ring-2 ring-white dark:ring-[#11140F]" />
          </button>
        </div>
      </FluidReveal>

      {/* Workstream AC: Needs Attention Strip (hidden when 0 issues) */}
      {draftLinksCount > 0 && (
        <div className="rounded-2xl border border-warning/30 bg-warning/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-foreground">
            You have <strong>{draftLinksCount}</strong> unpublished draft link{draftLinksCount === 1 ? '' : 's'} waiting to go live.
          </span>
          <button
            type="button"
            onClick={() => onNavigateSection('links')}
            className="font-semibold text-brand hover:underline cursor-pointer"
          >
            Review drafts →
          </button>
        </div>
      )}

      {/* 1.5. BREATHABLE KPI SNAPSHOT STRIP (2x2 on mobile, 4-col on desktop) */}
      <FluidReveal preset="fade" delayMs={40}>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-5">
          <div className="min-w-0 rounded-2xl bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12] px-3.5 py-3 sm:px-5 sm:py-4 flex flex-col gap-0.5 sm:gap-1 shadow-xs">
            <span className="text-[10px] sm:text-[10.5px] font-mono uppercase tracking-wider text-[#11140F]/50 dark:text-white/45">
              Total Scans
            </span>
            <div className="flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
              <span className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums text-[#11140F] dark:text-white">
                {totalScansVolume.toLocaleString()}
              </span>
              <span
                className={`text-[10px] sm:text-[10.5px] font-mono font-semibold ${
                  scanGrowth.isNeutral
                    ? 'text-[#11140F]/50 dark:text-white/45'
                    : scanGrowth.isPositive
                    ? 'text-[#007A52] dark:text-[#00E9A3]'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {scanGrowth.percentText}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateSection('links')}
            className="min-w-0 text-left rounded-2xl bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12] hover:border-[#007A52]/40 dark:hover:border-[#00E9A3]/35 px-3.5 py-3 sm:px-5 sm:py-4 flex flex-col gap-0.5 sm:gap-1 shadow-xs transition-colors cursor-pointer"
          >
            <span className="text-[10px] sm:text-[10.5px] font-mono uppercase tracking-wider text-[#11140F]/50 dark:text-white/45">
              Active Fleet
            </span>
            <div className="flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
              <span className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums text-[#11140F] dark:text-white">
                {totalAssetsCount.toLocaleString()}
              </span>
              <span className="text-[10.5px] sm:text-[11px] text-[#11140F]/50 dark:text-white/45">
                {links.length} QR · {microSaasItems.length} tools
              </span>
            </div>
          </button>

          <div className="min-w-0 rounded-2xl bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12] px-3.5 py-3 sm:px-5 sm:py-4 flex flex-col gap-0.5 sm:gap-1 shadow-xs">
            <span className="text-[10px] sm:text-[10.5px] font-mono uppercase tracking-wider text-[#11140F]/50 dark:text-white/45">
              Routing Health
            </span>
            <div className="flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
              <span className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums text-[#007A52] dark:text-[#00E9A3]">
                {healthScore}%
              </span>
              <span className="text-[10.5px] sm:text-[11px] text-[#11140F]/50 dark:text-white/45">
                endpoints live
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateSection('mailing')}
            className="min-w-0 text-left rounded-2xl bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12] hover:border-[#007A52]/40 dark:hover:border-[#00E9A3]/35 px-3.5 py-3 sm:px-5 sm:py-4 flex flex-col gap-0.5 sm:gap-1 shadow-xs transition-colors cursor-pointer"
          >
            <span className="text-[10px] sm:text-[10.5px] font-mono uppercase tracking-wider text-[#11140F]/50 dark:text-white/45">
              VIP Leads
            </span>
            <div className="flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
              <span className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums text-[#11140F] dark:text-white">
                {totalSubscribers.toLocaleString()}
              </span>
              <span className="text-[10.5px] sm:text-[11px] text-[#11140F]/50 dark:text-white/45">
                {mailLists.length} {mailLists.length === 1 ? 'list' : 'lists'}
              </span>
            </div>
          </button>
        </div>
      </FluidReveal>

      {/* 2. UPPER BENTO ROW: SCAN VELOCITY (8 COLS) + CALENDAR WIDGET (4 COLS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
        
        {/* CARD A: REAL SCAN VELOCITY & MONTHLY AGGREGATION (8 COLS) */}
        <FluidReveal preset="clipUp" delayMs={60} className="lg:col-span-8 flex flex-col min-w-0">
        <div className="flex-1 rounded-2xl bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12] p-5 sm:p-6 flex flex-col justify-between shadow-xs dark:shadow-[0_14px_36px_rgba(0,0,0,0.45)] min-h-[340px] relative transition-colors">
          
          {/* Header Row */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 shrink-0">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#11140F]/75 dark:text-white/75 tracking-tight">
                  Scan Velocity &amp; Traffic
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#007A52] dark:text-[#00E9A3]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#007A52] dark:bg-[#00E9A3] animate-pulse" />
                  Live
                </span>
              </div>

              <div className="flex items-baseline gap-2.5 flex-wrap">
                <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[#11140F] dark:text-white tabular-nums">
                  {totalScansVolume.toLocaleString()}
                </span>
                <span className="text-xs font-medium text-[#11140F]/55 dark:text-white/50 whitespace-nowrap">
                  total scans
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                    scanGrowth.isNeutral
                      ? 'bg-[#11140F]/8 dark:bg-white/10 text-[#11140F]/60 dark:text-white/60'
                      : scanGrowth.isPositive
                      ? 'bg-[#00E9A3]/20 text-[#006644] dark:text-[#00E9A3]'
                      : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  }`}
                  title="Period-over-period scan growth"
                >
                  {scanGrowth.percentText}
                </span>
                <span className="text-[11px] text-[#11140F]/50 dark:text-white/45 hidden xl:inline whitespace-nowrap">
                  across {links.length} links &amp; {microSaasItems.length} active tools
                </span>
              </div>
            </div>

            {/* Single-row Chart Type + Time Filter Controls (never clips Range!) */}
            <div className="flex items-center gap-1.5 self-start shrink-0 max-w-full overflow-x-auto pb-0.5 sm:pb-0">
              <div className="flex items-center p-0.5 rounded-lg bg-[#F4F6F2] dark:bg-white/[0.04] border border-[#11140F]/10 dark:border-white/[0.08] text-[11px] shrink-0">
                <button
                  type="button"
                  onClick={() => setChartType('area')}
                  className={`px-2 py-1 rounded-md font-medium transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                    chartType === 'area'
                      ? 'bg-[#007A52] dark:bg-[#00E9A3] text-white dark:text-[#05120C] font-semibold'
                      : 'text-[#11140F]/60 dark:text-white/55 hover:text-[#11140F] dark:hover:text-white'
                  }`}
                  title="Area chart"
                  aria-label="Area chart"
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Area</span>
                </button>
                <button
                  type="button"
                  onClick={() => setChartType('bar')}
                  className={`px-2 py-1 rounded-md font-medium transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                    chartType === 'bar'
                      ? 'bg-[#007A52] dark:bg-[#00E9A3] text-white dark:text-[#05120C] font-semibold'
                      : 'text-[#11140F]/60 dark:text-white/55 hover:text-[#11140F] dark:hover:text-white'
                  }`}
                  title="Bar chart"
                  aria-label="Bar chart"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Bar</span>
                </button>
              </div>

              <div className="flex items-center p-0.5 rounded-lg bg-[#F4F6F2] dark:bg-white/[0.04] border border-[#11140F]/10 dark:border-white/[0.08] text-[11px] shrink-0">
                {(['weekly', 'monthly', 'yearly', 'range'] as const).map((tab) => {
                  const needed = requiredTierForTimeFilter(tab);
                  const isLocked = needed !== 'free' && !hasRequiredTier(userTier, needed, isAdmin);
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setTimeFilter(tab)}
                      className={`px-2 py-1 rounded-md font-medium capitalize transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
                        timeFilter === tab
                          ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#080907] font-semibold shadow-2xs'
                          : 'text-[#11140F]/60 dark:text-white/55 hover:text-[#11140F] dark:hover:text-white'
                      }`}
                    >
                      <span>{tab}</span>
                      {isLocked && <Lock className="w-2.5 h-2.5 opacity-60" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Interactive Recharts Velocity Visualization (blurs higher-tier time ranges) */}
          <div className="pt-5 pb-1 flex-1 min-h-[210px] w-full min-w-0">
            <TierBlurPreview
              userTier={userTier}
              isAdmin={isAdmin}
              requiredTier={timeFilter === 'monthly' ? 'pro' : 'plus'}
              title={timeFilter === 'monthly' ? '30-day scan velocity' : 'Full-year & quarterly trends'}
              description={
                timeFilter === 'monthly'
                  ? 'Free includes 7-day tracking. Upgrade to Pro to unlock 30-day velocity.'
                  : 'Upgrade to Plus to unlock 90-day, quarterly, and yearly scan history.'
              }
              onUpgrade={onOpenUpgradeModal}
              compact
              className={`rounded-xl ${activeTimeFilterLocked ? '' : 'contents'}`}
            >
            {chartMounted ? (
              <ResponsiveContainer width="100%" height={240}>
                {chartType === 'area' ? (
                  <AreaChart
                    data={displayedBars}
                    margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
                    onClick={(state: any) => {
                      if (typeof state?.activeTooltipIndex === 'number') {
                        setSelectedBarIndex(state.activeTooltipIndex);
                      }
                    }}
                  >
                    <defs>
                      <linearGradient id="dqrEmeraldArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={brandStroke} stopOpacity={isDark ? 0.34 : 0.24} />
                        <stop offset="95%" stopColor={brandStroke} stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: axisTickColor, fontSize: 10, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
                      dy={6}
                    />
                    <YAxis
                      allowDecimals={false}
                      domain={[0, peakMonthlyScans]}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: axisTickColor, fontSize: 10, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
                    />
                    <Tooltip
                      cursor={{ stroke: brandStroke, strokeWidth: 1, strokeDasharray: '4 4', strokeOpacity: 0.6 }}
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        const val = Number(payload[0]?.value || 0);
                        const pct = Math.round((val / displayedTotal) * 100);
                        return (
                          <div className="rounded-xl border border-[#11140F]/12 dark:border-[#00E9A3]/30 bg-white/95 dark:bg-[#0A120E]/95 px-3 py-2 shadow-lg backdrop-blur-md">
                            <div className="text-[10px] font-mono uppercase tracking-wider text-[#11140F]/55 dark:text-white/55">
                              {label}
                            </div>
                            <div className="mt-0.5 flex items-baseline gap-2">
                              <span className="text-sm font-bold font-mono text-[#11140F] dark:text-white tabular-nums">
                                {val.toLocaleString()} {val === 1 ? 'scan' : 'scans'}
                              </span>
                              {val > 0 && (
                                <span className="text-[10px] font-mono font-semibold text-[#007A52] dark:text-[#00E9A3]">
                                  {pct}%
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke={brandStroke}
                      strokeWidth={2.25}
                      fillOpacity={1}
                      fill="url(#dqrEmeraldArea)"
                      activeDot={{
                        r: 5,
                        fill: brandStroke,
                        stroke: isDark ? '#05120C' : '#FFFFFF',
                        strokeWidth: 2,
                      }}
                    />
                  </AreaChart>
                ) : (
                  <BarChart
                    data={displayedBars}
                    margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
                    onClick={(state: any) => {
                      if (typeof state?.activeTooltipIndex === 'number') {
                        setSelectedBarIndex(state.activeTooltipIndex);
                      }
                    }}
                  >
                    <defs>
                      <linearGradient id="dqrEmeraldBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={isDark ? '#00E9A3' : '#00A876'} />
                        <stop offset="100%" stopColor={isDark ? '#007A52' : '#007A52'} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: axisTickColor, fontSize: 10, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
                      dy={6}
                    />
                    <YAxis
                      allowDecimals={false}
                      domain={[0, peakMonthlyScans]}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: axisTickColor, fontSize: 10, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
                    />
                    <Tooltip
                      cursor={{ fill: isDark ? 'rgba(0,233,163,0.06)' : 'rgba(0,122,82,0.06)' }}
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        const val = Number(payload[0]?.value || 0);
                        const pct = Math.round((val / displayedTotal) * 100);
                        return (
                          <div className="rounded-xl border border-[#11140F]/12 dark:border-[#00E9A3]/30 bg-white/95 dark:bg-[#0A120E]/95 px-3 py-2 shadow-lg backdrop-blur-md">
                            <div className="text-[10px] font-mono uppercase tracking-wider text-[#11140F]/55 dark:text-white/55">
                              {label}
                            </div>
                            <div className="mt-0.5 flex items-baseline gap-2">
                              <span className="text-sm font-bold font-mono text-[#11140F] dark:text-white tabular-nums">
                                {val.toLocaleString()} {val === 1 ? 'scan' : 'scans'}
                              </span>
                              {val > 0 && (
                                <span className="text-[10px] font-mono font-semibold text-[#007A52] dark:text-[#00E9A3]">
                                  {pct}%
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="value" radius={[6, 6, 2, 2]} maxBarSize={36}>
                      {displayedBars.map((entry, idx) => (
                        <Cell
                          key={entry.month}
                          fill={idx === selectedBarIndex ? 'url(#dqrEmeraldBar)' : mutedBarFill}
                          className="cursor-pointer transition-opacity hover:opacity-90"
                        />
                      ))}
                    </Bar>
                  </BarChart>
                )}
              </ResponsiveContainer>
            ) : (
              <div className="h-[240px] w-full rounded-xl bg-[#F4F6F2]/60 dark:bg-white/[0.02] animate-pulse" />
            )}
            </TierBlurPreview>
          </div>

        </div>
        </FluidReveal>

        {/* CARD B: FULLY OPERATIONAL REAL CALENDAR WIDGET (4 COLS) */}
        <FluidReveal preset="slideLeft" delayMs={130} className="lg:col-span-4 flex flex-col min-w-0">
        <div className="flex-1 rounded-2xl bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12] p-5 sm:p-6 flex flex-col justify-between shadow-xs dark:shadow-[0_14px_36px_rgba(0,0,0,0.45)] min-h-[340px] relative overflow-hidden transition-colors">
          
          {/* Calendar Month Header */}
          <div className="flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => setCalendarMonthOffset((prev) => prev - 1)}
              className="p-1 rounded-lg hover:bg-[#11140F]/5 dark:hover:bg-white/5 text-[#11140F]/50 dark:text-white/45 hover:text-[#11140F] dark:hover:text-white transition-colors cursor-pointer"
              title="Previous Month"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <h3 className="text-xs font-bold text-[#11140F] dark:text-white tracking-wide">
              {calendarMonthLabel}
            </h3>
            <button
              type="button"
              onClick={() => setCalendarMonthOffset((prev) => prev + 1)}
              className="p-1 rounded-lg hover:bg-[#11140F]/5 dark:hover:bg-white/5 text-[#11140F]/50 dark:text-white/45 hover:text-[#11140F] dark:hover:text-white transition-colors cursor-pointer"
              title="Next Month"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Calendar Day Grid */}
          <div className="space-y-0.5 py-0.5">
            <div className="grid grid-cols-7 gap-0.5 sm:gap-1 text-center text-[9px] font-mono text-[#11140F]/45 dark:text-white/40 uppercase font-semibold">
              <span>M</span>
              <span>T</span>
              <span>W</span>
              <span>T</span>
              <span>F</span>
              <span>S</span>
              <span>S</span>
            </div>

            <div className="grid grid-cols-7 gap-0.5 sm:gap-1 text-center text-[10px] font-mono">
              {calendarGrid.leadingDays.map((d) => (
                <div
                  key={d.dateStr}
                  className="h-5 sm:h-6 rounded-md text-[#11140F]/25 dark:text-white/25 bg-[#F4F6F2]/70 dark:bg-white/[0.02] flex items-center justify-center text-[9.5px]"
                >
                  {d.day}
                </div>
              ))}

              {calendarGrid.monthDays.map((d) => {
                const isSelected =
                  selectedCalendarDate.year === d.year &&
                  selectedCalendarDate.month === d.month &&
                  selectedCalendarDate.day === d.day;
                const hasScans = (currentMonthDayScans[d.day]?.count || 0) > 0;

                if (isSelected) {
                  return (
                    <div
                      key={d.dateStr}
                      className="h-5 sm:h-6 rounded-lg bg-[#007A52] dark:bg-[#00E9A3] text-white dark:text-[#05120C] flex flex-col items-center justify-center font-bold text-[10px] shadow-sm cursor-pointer transition-all scale-105"
                    >
                      <span>{d.day}</span>
                      <span className="w-1 h-1 bg-white dark:bg-[#05120C] rounded-full mt-0.5" />
                    </div>
                  );
                }

                return (
                  <div
                    key={d.dateStr}
                    onClick={() =>
                      setSelectedCalendarDate({
                        year: d.year,
                        month: d.month,
                        day: d.day,
                      })
                    }
                    className="h-5 sm:h-6 rounded-md text-[#11140F]/75 dark:text-white/75 hover:bg-[#11140F]/8 dark:hover:bg-white/10 hover:text-[#11140F] dark:hover:text-white flex flex-col items-center justify-center cursor-pointer transition-all text-[10px] relative group"
                  >
                    <span>{d.day}</span>
                    {hasScans && (
                      <span className="w-1 h-1 bg-[#007A52] dark:bg-[#00E9A3] rounded-full mt-0.5" />
                    )}
                  </div>
                );
              })}

              {calendarGrid.trailingDays.map((d) => (
                <div
                  key={d.dateStr}
                  className="h-5 sm:h-6 rounded-md text-[#11140F]/25 dark:text-white/25 bg-[#F4F6F2]/70 dark:bg-white/[0.02] flex items-center justify-center text-[9.5px]"
                >
                  {d.day}
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Inset Stat Box */}
          <div className="p-2 sm:p-2.5 rounded-xl bg-[#F4F6F2] dark:bg-[#161B13] border border-[#11140F]/8 dark:border-white/[0.07] flex items-center justify-between shrink-0 mt-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#007A52]/10 dark:bg-[#00E9A3]/15 border border-[#007A52]/20 dark:border-[#00E9A3]/25 flex items-center justify-center text-[#007A52] dark:text-[#00E9A3] shrink-0">
                <BarChart3 className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <span className="text-[9px] font-mono text-[#11140F]/50 dark:text-white/45 uppercase block leading-none truncate">
                  {selectedDayTelemetry.dateFormatted.toUpperCase()} VELOCITY
                </span>
                <span className="text-base sm:text-lg font-black text-[#11140F] dark:text-white tracking-tight font-mono block leading-tight mt-0.5">
                  {selectedDayTelemetry.count} {selectedDayTelemetry.count === 1 ? 'Scan' : 'Scans'}
                </span>
                {selectedDayTelemetry.topRoutes && (
                  <span className="text-[9.5px] text-[#11140F]/55 dark:text-white/50 block truncate font-mono">
                    {selectedDayTelemetry.topRoutes}
                  </span>
                )}
              </div>
            </div>
            <span className="text-[10.5px] font-mono text-[#007A52] dark:text-[#00E9A3] font-bold shrink-0">
              ▲ {selectedDayTelemetry.count > 0 ? '+100%' : '0%'}
            </span>
          </div>

        </div>
        </FluidReveal>

      </div>

      {/* 3. LOWER BENTO ROW: INSIGHTS (1/3) + ECOSYSTEM DONUT (1/3) + LIVE ACTIVITY (1/3) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 items-stretch">
        
        {/* CARD 1: WORKSPACE INSIGHTS (Structured synthesis — blurred teaser for Free) */}
        <FluidReveal preset="blurIn" delayMs={40} className="flex flex-col min-w-0">
        <TierBlurPreview
          userTier={userTier}
          isAdmin={isAdmin}
          requiredTier="pro"
          title="AI Campaign Analyst"
          description="Automatic network synthesis, routing health tips, and growth recommendations."
          onUpgrade={onOpenUpgradeModal}
          className="flex-1 rounded-2xl border border-[#11140F]/12 dark:border-white/[0.12]"
        >
        <div className="h-full flex-1 rounded-2xl bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12] p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-xs dark:shadow-[0_14px_36px_rgba(0,0,0,0.45)] min-h-[270px] relative overflow-hidden transition-colors">
          <div className="flex items-center justify-between shrink-0 pb-2 border-b border-[#11140F]/8 dark:border-white/[0.06]">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-[#007A52]/10 dark:bg-[#00E9A3]/15 border border-[#007A52]/20 dark:border-[#00E9A3]/25 flex items-center justify-center text-[#007A52] dark:text-[#00E9A3]">
                <Sparkles className="w-3.5 h-3.5" />
              </div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-xs font-bold text-[#11140F] dark:text-white tracking-tight">
                  Workspace Insights
                </h3>
                <span className="w-1.5 h-1.5 rounded-full bg-[#00E9A3]" title="Live from workspace data" />
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigateSection('analyst')}
              className="p-1.5 rounded-md text-[#11140F]/55 dark:text-white/55 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
              title="Open AI Campaign Analyst"
              aria-label="Open AI Campaign Analyst"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 space-y-3 py-1">
            <p className="text-[12px] text-[#11140F]/80 dark:text-white/75 leading-relaxed font-normal">
              {dynamicAiSynthesis}
            </p>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-[#F4F6F2] dark:bg-white/[0.04] border border-[#11140F]/8 dark:border-white/[0.07] px-2.5 py-2">
                <span className="block text-[9.5px] font-mono uppercase tracking-wider text-[#11140F]/50 dark:text-white/45">
                  Routing Health
                </span>
                <span className="text-sm font-bold text-[#11140F] dark:text-white tabular-nums">
                  {healthScore}%
                </span>
              </div>
              <div className="rounded-xl bg-[#F4F6F2] dark:bg-white/[0.04] border border-[#11140F]/8 dark:border-white/[0.07] px-2.5 py-2">
                <span className="block text-[9.5px] font-mono uppercase tracking-wider text-[#11140F]/50 dark:text-white/45">
                  VIP Leads
                </span>
                <span className="text-sm font-bold text-[#11140F] dark:text-white tabular-nums">
                  {totalSubscribers}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 pt-1">
            <button
              type="button"
              onClick={() => onNavigateSection('analyst')}
              className="min-h-[36px] px-3 rounded-xl bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] text-[11px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              Open Campaign Analyst
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('links')}
              className="min-h-[36px] px-3 rounded-xl bg-[#F4F6F2] dark:bg-white/[0.06] border border-[#11140F]/10 dark:border-white/10 text-[#11140F] dark:text-white text-[11px] font-medium hover:bg-[#EAECE6] dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              Review Links
            </button>
          </div>
        </div>
        </TierBlurPreview>
        </FluidReveal>

        {/* CARD 2: ECOSYSTEM SERVICE DISTRIBUTION */}
        <FluidReveal preset="scaleIn" delayMs={100} className="flex flex-col min-w-0">
        <div className="flex-1 rounded-2xl bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12] p-5 sm:p-6 flex flex-col justify-between gap-3 shadow-xs dark:shadow-[0_14px_36px_rgba(0,0,0,0.45)] min-h-[270px] relative overflow-hidden transition-colors">
          
          <div className="flex items-center justify-between shrink-0 pb-1.5 border-b border-[#11140F]/8 dark:border-white/[0.06]">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold text-[#11140F] dark:text-white tracking-tight">
                Service Distribution
              </h3>
              <span className="text-[9.5px] font-mono text-[#11140F]/45 dark:text-white/40">
                (Ecosystem)
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-[#F4F6F2] dark:bg-[#161B13] border border-[#11140F]/8 dark:border-white/[0.08] text-[9.5px] text-[#11140F]/65 dark:text-white/60">
              Last 30 Days ▾
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 py-1 flex-1 min-h-0">
            <div className="relative w-32 h-32 sm:w-36 sm:h-36 shrink-0 flex items-center justify-center my-0.5 sm:my-0">
              {chartMounted && pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius="64%"
                      outerRadius="88%"
                      paddingAngle={pieData.length > 1 ? 3 : 0}
                      strokeWidth={0}
                      cornerRadius={4}
                    >
                      {pieData.map((entry) => (
                        <Cell
                          key={entry.code}
                          fill={entry.color}
                          className="cursor-pointer outline-none"
                          onClick={() => onNavigateSection(entry.code)}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0]?.payload;
                        if (!item) return null;
                        return (
                          <div className="rounded-xl border border-[#11140F]/12 dark:border-[#00E9A3]/30 bg-white/95 dark:bg-[#0A120E]/95 px-2.5 py-1.5 shadow-lg backdrop-blur-md">
                            <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-[#11140F] dark:text-white whitespace-nowrap">
                              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: item.color }} />
                              <span>{item.name}</span>
                            </div>
                            <div className="text-[10px] font-mono text-[#11140F]/65 dark:text-white/65 mt-0.5">
                              {item.percentage}% · {item.rawCount} {item.rawCount === 1 ? 'asset' : 'assets'} · {item.scans} scans
                            </div>
                          </div>
                        );
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="w-28 h-28 rounded-full border-[11px] border-[#11140F]/10 dark:border-white/10" />
              )}

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-sm sm:text-base font-extrabold text-[#11140F] dark:text-white tracking-tight leading-none font-mono tabular-nums">
                  {totalAssetsCount}
                </span>
                <span className="text-[7.5px] font-mono text-[#11140F]/50 dark:text-white/40 uppercase mt-0.5">
                  TOTAL ASSETS
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-1 gap-1 text-[10px] w-full sm:flex-1 sm:min-w-0 pr-1">
              {distributionData.map((d) => (
                <button
                  key={d.name}
                  type="button"
                  onClick={() => onNavigateSection(d.code)}
                  className="flex items-center justify-between gap-1.5 w-full text-left hover:bg-[#F4F6F2] dark:hover:bg-white/5 px-2 py-1 rounded-lg transition-colors cursor-pointer group"
                  title={`Navigate to ${d.name} (${d.rawCount} assets, ${d.scans} scans)`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                    <span className="text-[#11140F]/75 dark:text-white/75 group-hover:text-[#11140F] dark:group-hover:text-white truncate text-[10px]">
                      {d.name}
                    </span>
                  </div>
                  <span className="font-mono text-[#11140F]/50 dark:text-white/45 group-hover:text-[#11140F] dark:group-hover:text-white text-[9.5px] shrink-0">
                    {d.percentage}%
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-1.5 border-t border-[#11140F]/8 dark:border-white/[0.06] flex items-start gap-1 text-[9px] text-[#11140F]/55 dark:text-white/45 leading-snug shrink-0">
            <Info className="w-3 h-3 shrink-0 mt-0.5" />
            <span>
              {distributionData[0]?.name || 'Dynamic QR Links'} and {distributionData[1]?.name || 'Branded Shorteners'} drive {topTwoServicesPct}% of all {totalScansVolume} scans recorded across your endpoints.
            </span>
          </div>

        </div>
        </FluidReveal>

        {/* CARD 3: REAL LIVE TELEMETRY & SUBSCRIBER STREAM */}
        <FluidReveal preset="slideRight" delayMs={160} className="flex flex-col min-w-0">
        <div className="flex-1 rounded-2xl bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12] p-5 sm:p-6 flex flex-col justify-between gap-3 shadow-xs dark:shadow-[0_14px_36px_rgba(0,0,0,0.45)] min-h-[270px] relative overflow-hidden transition-colors">
          
          <div className="flex items-center justify-between shrink-0 pb-1.5 border-b border-[#11140F]/8 dark:border-white/[0.06]">
            <button
              type="button"
              onClick={() => onNavigateSection('analyst')}
              className="flex items-center gap-1.5 text-xs font-bold text-[#11140F] dark:text-white hover:text-[#007A52] dark:hover:text-[#00E9A3] tracking-tight transition-colors cursor-pointer text-left"
              title="Open full Telemetry Hub & Campaign Analytics"
            >
              <span>Live Routing Telemetry &amp; Leads</span>
              <ArrowUpRight className="w-3.5 h-3.5 opacity-60" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateSection('analyst')}
              className="px-2 py-0.5 rounded-md bg-[#F4F6F2] dark:bg-white/5 hover:bg-[#00E9A3]/20 text-[#11140F]/70 dark:text-white/60 hover:text-[#007A52] dark:hover:text-[#00E9A3] flex items-center gap-1 transition-colors cursor-pointer text-[10px] font-mono"
              title="Launch full telemetry hub"
            >
              <span>Open Hub</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 py-1.5 shrink-0">
            <span className="text-[11px] text-[#11140F]/70 dark:text-white/70 font-medium">
              Routing Health Score
            </span>
            <div className="flex items-center gap-2 flex-1 max-w-[140px]">
              <div className="w-full h-1.5 rounded-full bg-[#11140F]/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#007A52] dark:bg-[#00E9A3] rounded-full transition-all duration-500"
                  style={{ width: `${healthScore}%` }}
                />
              </div>
              <span className="text-xs font-bold text-[#007A52] dark:text-[#00E9A3] font-mono shrink-0">
                {healthScore}%
              </span>
            </div>
          </div>

          <div className="space-y-1.5 py-1">
            {filteredFeed.map((row) => (
              <div
                key={row.id}
                className="p-2 sm:p-2.5 rounded-xl bg-[#F4F6F2] dark:bg-[#161B13] border border-[#11140F]/6 dark:border-white/[0.06] hover:bg-[#EAECE6] dark:hover:bg-[#1C2318] transition-colors min-w-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold tracking-tight border shrink-0"
                      style={{
                        backgroundColor: `${row.statusColor}18`,
                        borderColor: `${row.statusColor}35`,
                        color: row.statusColor,
                      }}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: row.statusColor }}
                      />
                      <span>{row.status}</span>
                    </span>
                    <span className="text-[11.5px] text-[#11140F] dark:text-white/90 font-medium truncate block" title={row.tooltip || row.title}>
                      {row.title}
                    </span>
                  </div>

                  <span className="text-[10px] text-[#11140F]/50 dark:text-white/45 shrink-0 font-mono whitespace-nowrap">
                    {row.time}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 mt-1 text-[10px] text-[#11140F]/55 dark:text-white/45 pl-0.5">
                  <span className="truncate">{row.subtext}</span>
                  <span className="font-mono truncate text-right max-w-[150px]" title={row.meta}>
                    {row.meta}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-1.5 border-t border-[#11140F]/8 dark:border-white/[0.06] flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => onNavigateSection('analyst')}
              className="text-[10.5px] text-[#007A52] dark:text-[#00E9A3] hover:underline font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>View all telemetry logs &amp; leads</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>

            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#007A52]/10 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] font-bold border border-[#007A52]/20 dark:border-[#00E9A3]/30">
              {userTier.toUpperCase()} TELEMETRY
            </span>
          </div>

        </div>
        </FluidReveal>

      </div>

      {/* 3.5. PERFORMANCE ANALYTICS ROW: TOP ROUTES & DEVICE MIX (RECHARTS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
        {/* TOP PERFORMING ROUTES */}
        <FluidReveal preset="tiltIn" delayMs={70} className="lg:col-span-7 flex flex-col min-w-0">
        <div className="flex-1 rounded-2xl bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12] p-5 sm:p-6 flex flex-col justify-between shadow-xs dark:shadow-[0_14px_36px_rgba(0,0,0,0.45)] min-h-[280px] transition-colors">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#11140F]/8 dark:border-white/[0.06]">
            <div>
              <h3 className="text-xs font-bold text-[#11140F] dark:text-white tracking-tight">
                Top Performing Routes
              </h3>
              <p className="text-[10.5px] text-[#11140F]/50 dark:text-white/45">
                Ranked by real scan &amp; click volume across links and tools
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSection('links')}
              className="text-[10.5px] font-mono text-[#007A52] dark:text-[#00E9A3] hover:underline flex items-center gap-1 cursor-pointer shrink-0"
            >
              <span>All routes</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          <div className="pt-3 flex-1 min-h-[185px] w-full min-w-0">
            {topRoutesData.length === 0 ? (
              <div className="h-[185px] flex flex-col items-center justify-center text-center gap-2 rounded-xl border border-dashed border-[#11140F]/12 dark:border-white/10 bg-[#F4F6F2]/50 dark:bg-white/[0.02] px-4">
                <BarChart3 className="w-5 h-5 text-[#11140F]/35 dark:text-white/30" />
                <p className="text-xs text-[#11140F]/60 dark:text-white/55">
                  No scans recorded yet. Share a link or QR code to populate route rankings.
                </p>
              </div>
            ) : chartMounted ? (
              <ResponsiveContainer width="100%" height={185}>
                <BarChart
                  data={topRoutesData}
                  layout="vertical"
                  margin={{ top: 4, right: 18, left: 6, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="dqrRouteBar" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor={isDark ? '#007A52' : '#007A52'} />
                      <stop offset="100%" stopColor={isDark ? '#00E9A3' : '#00A876'} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: axisTickColor, fontSize: 10, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={84}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: isDark ? 'rgba(255,255,255,0.75)' : 'rgba(17,20,15,0.75)', fontSize: 10 }}
                  />
                  <Tooltip
                    cursor={{ fill: isDark ? 'rgba(0,233,163,0.06)' : 'rgba(0,122,82,0.05)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0]?.payload;
                      if (!row) return null;
                      return (
                        <div className="rounded-xl border border-[#11140F]/12 dark:border-[#00E9A3]/30 bg-white/95 dark:bg-[#0A120E]/95 px-3 py-2 shadow-lg backdrop-blur-md">
                          <div className="text-[11px] font-semibold text-[#11140F] dark:text-white">
                            {row.fullName}
                          </div>
                          <div className="text-[10px] font-mono text-[#11140F]/55 dark:text-white/55 mt-0.5">
                            {row.type} · <span className="font-bold text-[#007A52] dark:text-[#00E9A3]">{row.scans.toLocaleString()} scans</span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="scans"
                    fill="url(#dqrRouteBar)"
                    radius={[0, 6, 6, 0]}
                    barSize={18}
                    className="cursor-pointer"
                    onClick={(entry: any) => {
                      if (entry?.section) onNavigateSection(entry.section);
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[185px] w-full rounded-xl bg-[#F4F6F2]/60 dark:bg-white/[0.02] animate-pulse" />
            )}
          </div>
        </div>
        </FluidReveal>

        {/* DEVICE & PLATFORM MIX (Pro+ telemetry blur teaser on Free) */}
        <FluidReveal preset="pop" delayMs={140} className="lg:col-span-5 flex flex-col min-w-0">
        <TierBlurPreview
          userTier={userTier}
          isAdmin={isAdmin}
          requiredTier="pro"
          title="Device & Platform Telemetry"
          description="Break down every scan across iOS, Android, and desktop devices in real time."
          onUpgrade={onOpenUpgradeModal}
          className="flex-1 rounded-2xl border border-[#11140F]/12 dark:border-white/[0.12]"
        >
        <div className="h-full flex-1 rounded-2xl bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12] p-5 sm:p-6 flex flex-col justify-between shadow-xs dark:shadow-[0_14px_36px_rgba(0,0,0,0.45)] min-h-[280px] transition-colors">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#11140F]/8 dark:border-white/[0.06]">
            <div>
              <h3 className="text-xs font-bold text-[#11140F] dark:text-white tracking-tight">
                Device Breakdown
              </h3>
              <p className="text-[10.5px] text-[#11140F]/50 dark:text-white/45">
                {totalDeviceEvents.toLocaleString()} logged scan events by platform
              </p>
            </div>
            <span className="text-[9.5px] font-mono px-2 py-0.5 rounded-full bg-[#007A52]/10 dark:bg-[#00E9A3]/15 text-[#007A52] dark:text-[#00E9A3] font-semibold">
              Telemetry
            </span>
          </div>

          <div className="pt-3 flex-1 min-h-[185px] w-full min-w-0">
            {deviceMixData.length === 0 ? (
              <div className="h-[185px] flex flex-col items-center justify-center text-center gap-2 rounded-xl border border-dashed border-[#11140F]/12 dark:border-white/10 bg-[#F4F6F2]/50 dark:bg-white/[0.02] px-4">
                <Activity className="w-5 h-5 text-[#11140F]/35 dark:text-white/30" />
                <p className="text-xs text-[#11140F]/60 dark:text-white/55">
                  Platform breakdown appears once visitors scan your links or micro-sites.
                </p>
              </div>
            ) : chartMounted ? (
              <ResponsiveContainer width="100%" height={185}>
                <BarChart data={deviceMixData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="device"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: axisTickColor, fontSize: 10.5, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: axisTickColor, fontSize: 10, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
                  />
                  <Tooltip
                    cursor={{ fill: isDark ? 'rgba(0,233,163,0.06)' : 'rgba(0,122,82,0.05)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0]?.payload;
                      if (!row) return null;
                      return (
                        <div className="rounded-xl border border-[#11140F]/12 dark:border-[#00E9A3]/30 bg-white/95 dark:bg-[#0A120E]/95 px-3 py-2 shadow-lg backdrop-blur-md">
                          <div className="text-[11px] font-semibold text-[#11140F] dark:text-white">
                            {row.device}
                          </div>
                          <div className="text-[10px] font-mono text-[#11140F]/60 dark:text-white/60 mt-0.5">
                            {row.count.toLocaleString()} events · <span className="font-bold text-[#007A52] dark:text-[#00E9A3]">{row.share}%</span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 2, 2]} maxBarSize={44}>
                    {deviceMixData.map((entry) => (
                      <Cell key={entry.device} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[185px] w-full rounded-xl bg-[#F4F6F2]/60 dark:bg-white/[0.02] animate-pulse" />
            )}
          </div>
        </div>
        </TierBlurPreview>
        </FluidReveal>
      </div>

      {/* 4. FLEET QUICK-ACCESS STRIP */}
      <FluidReveal preset="fade" delayMs={90}>
      <div className="hidden xl:flex items-center justify-between gap-2 px-5 py-3 rounded-2xl bg-white dark:bg-[#0D110E] border border-[#11140F]/12 dark:border-white/[0.12] text-[10.5px] text-[#11140F]/65 dark:text-white/55 shrink-0 shadow-xs">
        <div className="flex items-center gap-4">
          <span className="font-mono text-[#11140F]/45 dark:text-white/35 uppercase tracking-wider font-semibold">Active Fleet:</span>
          <button type="button" onClick={() => onNavigateSection('vcard')} className="hover:text-[#007A52] dark:hover:text-[#00E9A3] flex items-center gap-1 cursor-pointer">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00E9A3]" />
            <span>vCards ({vcards.length})</span>
          </button>
          <button type="button" onClick={() => onNavigateSection('links')} className="hover:text-[#007A52] dark:hover:text-[#00E9A3] flex items-center gap-1 cursor-pointer">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            <span>Dynamic QR ({links.length})</span>
          </button>
          <button type="button" onClick={() => onNavigateSection('shortener')} className="hover:text-[#007A52] dark:hover:text-[#00E9A3] flex items-center gap-1 cursor-pointer">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            <span>Shorteners ({shorteners.length})</span>
          </button>
          <button type="button" onClick={() => onNavigateSection('mailing')} className="hover:text-[#007A52] dark:hover:text-[#00E9A3] flex items-center gap-1 cursor-pointer">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
            <span>VIP Leads ({totalSubscribers})</span>
          </button>
          <button type="button" onClick={() => onNavigateSection('menu')} className="hover:text-[#007A52] dark:hover:text-[#00E9A3] flex items-center gap-1 cursor-pointer">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
            <span>Menus ({menus.length})</span>
          </button>
          <button type="button" onClick={() => onNavigateSection('wifi')} className="hover:text-[#007A52] dark:hover:text-[#00E9A3] flex items-center gap-1 cursor-pointer">
            <span className="w-1.5 h-1.5 rounded-full bg-[#007A52] dark:bg-[#34D59A]" />
            <span>Wi-Fi ({wifis.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-3 font-mono text-[9.5px]">
          <span className="flex items-center gap-1 text-[#007A52] dark:text-[#00E9A3]">
            <Database className="w-3 h-3" />
            <span>Neon S3 Edge: 0ms</span>
          </span>
          <span className="text-[#11140F]/20 dark:text-white/20">|</span>
          <span className="text-[#11140F] dark:text-white font-bold uppercase">Tier: {userTier}</span>
        </div>
      </div>
      </FluidReveal>

    </div>
  );
}
