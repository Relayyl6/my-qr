'use client';

import React, { useState } from 'react';
import {
  Shield,
  ShieldCheck,
  Lock,
  Unlock,
  Share2,
  Mail,
  Server,
  Key,
  Copy,
  Check,
  Plus,
  Trash2,
  RefreshCw,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Download,
  Send,
  Inbox,
  MessageSquare,
  Phone,
} from 'lucide-react';
import {
  updateDomainFleetSettings,
  setDomainWebForwarding,
  addDomainEmailAlias,
  removeDomainEmailAlias,
  requestDomainEppCode,
  updateDomainCustomNameservers,
  toggleDomainCatchAll,
  activateDomainDeliverabilityShield,
  toggleDomainBioPage,
  saveDomainBioConfig,
  deleteDomainContact,
  renewCustomDomainOrder,
} from '@/app/domains-actions';
import { canPerformDomainAction, mapLegacyOrderStatus } from '@/lib/domains/stateMachine';

interface DomainOrderData {
  id: string;
  domainName: string;
  desiredAlias: string;
  userEmail: string;
  status: string;
  whoisPrivacy?: boolean;
  transferLocked?: boolean;
  autoRenew?: boolean;
  eppCode?: string | null;
  customNameservers?: string[];
  urlRedirectUrl?: string | null;
  urlRedirectType?: string | null;
  emailAliases?: any;
  nameservers?: string[];
  catchAllEnabled?: boolean;
  catchAllEmail?: string | null;
  spamShieldActive?: boolean;
  bioPageEnabled?: boolean;
  bioConfig?: any;
  registrationYears?: number;
  expiresAt?: string | Date | null;
  createdAt?: string | Date;
}

export default function DomainFleetOperabilities({
  order,
  onOrderUpdated,
  userTier = 'free',
  isAdmin = false,
}: {
  order: DomainOrderData;
  onOrderUpdated: (updated: DomainOrderData) => void;
  userTier?: string;
  isAdmin?: boolean;
}) {
  const isUltra = userTier.toLowerCase() === 'ultra' || isAdmin;
  const isPlusOrUltra = ['plus', 'ultra'].includes(userTier.toLowerCase()) || isAdmin;
  const domainStatus = mapLegacyOrderStatus(order.status);
  const isDomainActive = domainStatus === 'active';
  const canRenewDomain = canPerformDomainAction({ status: domainStatus }, 'renew_domain').allowed;
  const [eppReauthConfirmed, setEppReauthConfirmed] = useState(false);
  const eppCheck = canPerformDomainAction(
    {
      status: domainStatus,
      registeredAt: order.createdAt ? String(order.createdAt) : null,
      reauthenticated: eppReauthConfirmed,
    },
    'reveal_epp_code'
  );
  const [activeTab, setActiveTab] = useState<'security' | 'redirect' | 'emails' | 'nameservers' | 'bio' | 'inbox'>('security');
  const [saving, setSaving] = useState(false);
  const [copiedEpp, setCopiedEpp] = useState(false);
  const [eppCode, setEppCode] = useState<string | null>(order.eppCode || null);
  const [alert, setAlert] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Security Toggles (Workstream E: explicit booleans, autoRenew defaults false until consent)
  const [whoisPrivacy, setWhoisPrivacy] = useState(order.whoisPrivacy !== false);
  const [transferLocked, setTransferLocked] = useState(order.transferLocked !== false);
  const [autoRenew, setAutoRenew] = useState(Boolean(order.autoRenew));

  // Web Forwarding State
  const [redirectUrl, setRedirectUrl] = useState(order.urlRedirectUrl || '');
  const [redirectType, setRedirectType] = useState<'301' | '302' | 'cloaked'>(
    (order.urlRedirectType as any) || '301'
  );

  // Email Aliases State
  const [newAlias, setNewAlias] = useState('');
  const [newForwardEmail, setNewForwardEmail] = useState(order.userEmail || '');
  const [aliases, setAliases] = useState<Array<{ alias: string; forwardTo: string; enabled: boolean }>>(
    Array.isArray(order.emailAliases) ? order.emailAliases : []
  );

  // Catch-All & Spam Shield State (explicit booleans, default false)
  const [catchAllEnabled, setCatchAllEnabled] = useState(Boolean(order.catchAllEnabled));
  const [catchAllEmail, setCatchAllEmail] = useState(order.catchAllEmail || order.userEmail || '');
  const [spamShieldActive, setSpamShieldActive] = useState(Boolean(order.spamShieldActive));
  const [updatingCatchAll, setUpdatingCatchAll] = useState(false);
  const [updatingShield, setUpdatingShield] = useState(false);

  // Instant Bio Page State
  const initialBio = (order.bioConfig as any) || {};
  const [bioPageEnabled, setBioPageEnabled] = useState(order.bioPageEnabled !== false);
  const [bioTitle, setBioTitle] = useState(initialBio.title || order.domainName);
  const [bioDesc, setBioDesc] = useState(initialBio.bio || '');
  const [bioWhatsapp, setBioWhatsapp] = useState(initialBio.whatsapp || '');
  const [bioPhone, setBioPhone] = useState(initialBio.phone || '');
  const [bioInstagram, setBioInstagram] = useState(initialBio.instagram || '');
  const [savingBio, setSavingBio] = useState(false);
  const [bioMobileTab, setBioMobileTab] = useState<'edit' | 'preview'>('edit');
  const [bioStatusMode, setBioStatusMode] = useState<'coming_soon' | 'live' | 'paused'>(
    bioPageEnabled ? (isDomainActive ? 'live' : 'coming_soon') : 'paused'
  );
  const [inquiries, setInquiries] = useState<any[]>(
    Array.isArray(initialBio.inquiries) ? initialBio.inquiries : []
  );

  // Domain Renewal & Grace Period State
  const [renewYears, setRenewYears] = useState<1 | 2 | 3>(1);
  const [renewing, setRenewing] = useState(false);

  const handleRenewDomain = async () => {
    setRenewing(true);
    setAlert(null);
    try {
      const res = await renewCustomDomainOrder(order.id, renewYears);
      if (res.success && res.authorizationUrl) {
        window.location.href = res.authorizationUrl;
      } else {
        setAlert({ type: 'error', text: res.message || 'Failed to initiate domain renewal.' });
      }
    } catch (err: any) {
      setAlert({ type: 'error', text: err.message || 'Renewal error.' });
    } finally {
      setRenewing(false);
    }
  };

  // Nameservers State
  const [nsMode, setNsMode] = useState<'cloudflare' | 'custom'>(
    order.customNameservers && order.customNameservers.length > 0 ? 'custom' : 'cloudflare'
  );
  const [customNs1, setCustomNs1] = useState(order.customNameservers?.[0] || '');
  const [customNs2, setCustomNs2] = useState(order.customNameservers?.[1] || '');

  // Catch-All Handler
  const handleToggleCatchAll = async (enabled: boolean) => {
    if (!isUltra) {
      setAlert({
        type: 'error',
        text: 'Wildcard Catch-All email routing (*@domain) requires an Ultra subscription. Upgrade to unlock.',
      });
      return;
    }
    setUpdatingCatchAll(true);
    setAlert(null);
    try {
      const res = await toggleDomainCatchAll(order.id, enabled, catchAllEmail);
      if (res.success && res.order) {
        setCatchAllEnabled(enabled);
        onOrderUpdated(res.order as any);
        setAlert({ type: 'success', text: res.message });
      } else {
        setAlert({ type: 'error', text: res.message || 'Failed to update catch-all.' });
      }
    } catch (err: any) {
      setAlert({ type: 'error', text: err.message || 'Catch-all error.' });
    } finally {
      setUpdatingCatchAll(false);
    }
  };

  // Deliverability Shield Handler
  const handleRefreshSpamShield = async () => {
    if (!isUltra) {
      setAlert({
        type: 'error',
        text: 'Automated DMARC, SPF & DKIM Email Deliverability Shield requires an Ultra subscription. Upgrade to unlock.',
      });
      return;
    }
    setUpdatingShield(true);
    setAlert(null);
    try {
      const res = await activateDomainDeliverabilityShield(order.id);
      if (res.success && res.order) {
        setSpamShieldActive(true);
        onOrderUpdated(res.order as any);
        setAlert({ type: 'success', text: res.message });
      } else {
        setAlert({ type: 'error', text: res.message || 'Failed to activate shield.' });
      }
    } catch (err: any) {
      setAlert({ type: 'error', text: err.message || 'Spam shield error.' });
    } finally {
      setUpdatingShield(false);
    }
  };

  // Save Bio Page Handler
  const handleSaveBio = async () => {
    if (!isPlusOrUltra) {
      setAlert({
        type: 'error',
        text: 'Instant Coming Soon & Bio showcases require a Plus or Ultra plan. Upgrade to unlock.',
      });
      return;
    }
    setSavingBio(true);
    setAlert(null);
    try {
      const res = await saveDomainBioConfig(order.id, {
        title: bioTitle,
        bio: bioDesc,
        whatsapp: bioWhatsapp,
        phone: bioPhone,
        instagram: bioInstagram,
      });
      if (res.success && res.order) {
        onOrderUpdated(res.order as any);
        setAlert({ type: 'success', text: res.message });
      } else {
        setAlert({ type: 'error', text: res.message || 'Failed to update bio.' });
      }
    } catch (err: any) {
      setAlert({ type: 'error', text: err.message || 'Bio update error.' });
    } finally {
      setSavingBio(false);
    }
  };

  // Toggle Bio Page on/off
  const handleToggleBioPage = async (enabled: boolean) => {
    if (!isPlusOrUltra) {
      setAlert({
        type: 'error',
        text: 'Instant Coming Soon & Bio showcases require a Plus or Ultra plan. Upgrade to unlock.',
      });
      return;
    }
    setSavingBio(true);
    setAlert(null);
    try {
      const res = await toggleDomainBioPage(order.id, enabled);
      if (res.success && res.order) {
        setBioPageEnabled(enabled);
        onOrderUpdated(res.order as any);
        setAlert({ type: 'success', text: res.message });
      } else {
        setAlert({ type: 'error', text: res.message || 'Failed to toggle bio.' });
      }
    } catch (err: any) {
      setAlert({ type: 'error', text: err.message || 'Error toggling bio.' });
    } finally {
      setSavingBio(false);
    }
  };

  // 1. Save Security Settings (WhoisGuard, Transfer Lock, AutoRenew)
  const handleSaveSecurity = async () => {
    setSaving(true);
    setAlert(null);
    try {
      const res = await updateDomainFleetSettings(order.id, {
        whoisPrivacy,
        transferLocked,
        autoRenew,
      });
      if (res.success && res.order) {
        onOrderUpdated(res.order as any);
        setAlert({ type: 'success', text: 'Domain security & privacy settings updated.' });
      } else {
        setAlert({ type: 'error', text: res.message || 'Failed to update settings.' });
      }
    } catch (e: any) {
      setAlert({ type: 'error', text: e.message || 'Error updating settings.' });
    } finally {
      setSaving(false);
    }
  };

  // 2. Request EPP Authorization Code
  const handleGetEpp = async () => {
    if (!eppCheck.allowed) {
      setAlert({ type: 'error', text: eppCheck.reason || 'EPP code is currently unavailable.' });
      return;
    }
    setSaving(true);
    setAlert(null);
    try {
      const res = await requestDomainEppCode(order.id);
      if (res.success && res.eppCode) {
        setEppCode(res.eppCode);
        setAlert({ type: 'success', text: 'EPP Authorization code generated.' });
      } else {
        setAlert({ type: 'error', text: res.message || 'Failed to generate EPP code.' });
      }
    } catch (e: any) {
      setAlert({ type: 'error', text: e.message || 'Error generating EPP code.' });
    } finally {
      setSaving(false);
    }
  };

  const handleCopyEpp = () => {
    if (!eppCode) return;
    navigator.clipboard.writeText(eppCode);
    setCopiedEpp(true);
    setTimeout(() => setCopiedEpp(false), 2000);
  };

  // 3. Save Web Forwarding
  const handleSaveForwarding = async () => {
    setSaving(true);
    setAlert(null);
    try {
      const res = await setDomainWebForwarding(order.id, redirectUrl, redirectType);
      if (res.success && res.order) {
        onOrderUpdated(res.order as any);
        setAlert({ type: 'success', text: res.message });
      } else {
        setAlert({ type: 'error', text: res.message || 'Failed to save web forwarding.' });
      }
    } catch (e: any) {
      setAlert({ type: 'error', text: e.message || 'Error saving web forwarding.' });
    } finally {
      setSaving(false);
    }
  };

  // 4. Add Email Alias
  const handleAddAlias = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAlias.trim() || !newForwardEmail.trim()) return;
    setSaving(true);
    setAlert(null);
    try {
      const res = await addDomainEmailAlias(order.id, newAlias, newForwardEmail);
      if (res.success && res.order) {
        onOrderUpdated(res.order as any);
        setAliases(Array.isArray(res.order.emailAliases) ? (res.order.emailAliases as any) : []);
        setNewAlias('');
        setAlert({ type: 'success', text: res.message });
      } else {
        setAlert({ type: 'error', text: res.message || 'Failed to add alias.' });
      }
    } catch (e: any) {
      setAlert({ type: 'error', text: e.message || 'Error adding alias.' });
    } finally {
      setSaving(false);
    }
  };

  // 5. Delete Email Alias
  const handleDeleteAlias = async (aliasName: string) => {
    setSaving(true);
    setAlert(null);
    try {
      const res = await removeDomainEmailAlias(order.id, aliasName);
      if (res.success && res.order) {
        onOrderUpdated(res.order as any);
        setAliases(Array.isArray(res.order.emailAliases) ? (res.order.emailAliases as any) : []);
        setAlert({ type: 'success', text: `Alias ${aliasName} removed.` });
      } else {
        setAlert({ type: 'error', text: res.message || 'Failed to remove alias.' });
      }
    } catch (e: any) {
      setAlert({ type: 'error', text: e.message || 'Error removing alias.' });
    } finally {
      setSaving(false);
    }
  };

  // 6. Save Nameservers
  const handleSaveNameservers = async () => {
    setSaving(true);
    setAlert(null);
    const nsList = nsMode === 'custom' ? [customNs1, customNs2].filter(Boolean) : [];
    try {
      const res = await updateDomainCustomNameservers(order.id, nsList);
      if (res.success && res.order) {
        onOrderUpdated(res.order as any);
        setAlert({ type: 'success', text: res.message });
      } else {
        setAlert({ type: 'error', text: res.message || 'Failed to save nameservers.' });
      }
    } catch (e: any) {
      setAlert({ type: 'error', text: e.message || 'Error saving nameservers.' });
    } finally {
      setSaving(false);
    }
  };

  // 7. Delete Customer Bio Inquiry
  const handleDeleteInquiry = async (inquiryId: string) => {
    setSaving(true);
    setAlert(null);
    try {
      const res = await deleteDomainContact(inquiryId);
      if (res.success) {
        setInquiries((prev) => prev.filter((inq) => inq.id !== inquiryId));
        setAlert({ type: 'success', text: 'Inquiry deleted successfully.' });
      } else {
        setAlert({ type: 'error', text: res.message || 'Failed to delete inquiry.' });
      }
    } catch (e: any) {
      setAlert({ type: 'error', text: e.message || 'Error deleting inquiry.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-3 pt-4 border-t border-[#11140F]/10 dark:border-white/10 space-y-4 text-xs">
      {/* Sub-tabs header */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#11140F]/5 dark:border-white/5">
        {[
          { id: 'security', label: 'WHOIS & Transfer Lock', icon: ShieldCheck },
          { id: 'emails', label: 'Email, Catch-All & Spam Shield', icon: Mail },
          { id: 'bio', label: 'Instant Bio & vCard', icon: Sparkles },
          { id: 'inbox', label: `Lead Inquiries (${inquiries.length})`, icon: Inbox, badge: inquiries.length },
          { id: 'redirect', label: 'Web / URL Forwarding', icon: Share2 },
          { id: 'nameservers', label: 'Custom Nameservers', icon: Server },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id as any);
                setAlert(null);
              }}
              className={`px-3 py-1.5 rounded-xl font-medium flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] font-semibold shadow-2xs'
                  : 'text-[#11140F]/60 dark:text-white/60 hover:text-[#11140F] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {tab.id === 'inbox' && inquiries.length > 0 && (
                <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-mono font-bold ${
                  isActive
                    ? 'bg-emerald-500 text-white'
                    : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                }`}>
                  {inquiries.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {alert && (
        <div
          className={`p-2.5 rounded-xl text-xs font-medium flex items-center gap-2 ${
            alert.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/20'
              : 'bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-500/20'
          }`}
        >
          {alert.type === 'success' ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
          )}
          <span>{alert.text}</span>
        </div>
      )}

      {/* TAB 1: SECURITY, WHOIS PRIVACY & EPP CODE */}
      {activeTab === 'security' && (() => {
        const expiryDate = order.expiresAt ? new Date(order.expiresAt) : null;
        const now = new Date();
        const isExpired = expiryDate ? expiryDate.getTime() < now.getTime() : false;
        const daysDiff = expiryDate ? Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : null;
        const gracePeriodEnd = expiryDate ? new Date(expiryDate.getTime() + 30 * 24 * 60 * 60 * 1000) : null;
        const isInGracePeriod = isExpired && gracePeriodEnd ? now.getTime() <= gracePeriodEnd.getTime() : false;

        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* WhoisGuard Toggle */}
            <div className="p-3.5 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5]/60 dark:bg-white/[0.02] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-emerald-600" />
                  WHOIS Privacy Guard
                </span>
                <input
                  type="checkbox"
                  checked={whoisPrivacy}
                  onChange={(e) => setWhoisPrivacy(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600 cursor-pointer"
                />
              </div>
              <p className="text-[11px] text-[#11140F]/60 dark:text-white/60">
                {whoisPrivacy
                  ? 'Active: Registrant name, address, and phone are masked.'
                  : 'Disabled: Contact details visible in public WHOIS.'}
              </p>
            </div>

            {/* Transfer Lock Toggle */}
            <div className="p-3.5 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5]/60 dark:bg-white/[0.02] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold flex items-center gap-1.5">
                  {transferLocked ? (
                    <Lock className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Unlock className="w-3.5 h-3.5 text-amber-600" />
                  )}
                  Domain Transfer Lock
                </span>
                <input
                  type="checkbox"
                  checked={transferLocked}
                  onChange={(e) => setTransferLocked(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600 cursor-pointer"
                />
              </div>
              <p className="text-[11px] text-[#11140F]/60 dark:text-white/60">
                {transferLocked
                  ? 'Locked: Prevents unauthorized transfer away from your registrar.'
                  : 'Unlocked: Domain can be transferred to another registrar.'}
              </p>
            </div>

            {/* Auto-Renew Toggle */}
            <div className="p-3.5 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5]/60 dark:bg-white/[0.02] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold">Auto-Renew Protection</span>
                <input
                  type="checkbox"
                  checked={autoRenew}
                  onChange={(e) => setAutoRenew(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600 cursor-pointer"
                />
              </div>
              <p className="text-[11px] text-[#11140F]/60 dark:text-white/60">
                {autoRenew
                  ? 'Enabled: Domain will automatically prompt or renew annually before expiration.'
                  : 'Disabled: Domain will expire at end of current term.'}
              </p>
              {order.expiresAt && (
                <div className="pt-2 border-t border-[#11140F]/8 dark:border-white/8 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 flex items-center justify-between">
                  <span>Term: {order.registrationYears || 1} Year{(order.registrationYears || 1) > 1 ? 's' : ''}</span>
                  <span>Renews: {new Date(order.expiresAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveSecurity}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-all disabled:opacity-50 cursor-pointer flex items-center gap-1.5 self-start"
            >
              <span>{saving ? 'Saving...' : 'Save Security Toggles'}</span>
            </button>

            {/* EPP Code Card */}
            <div className="flex items-center gap-2">
              {eppCode ? (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F7F8F5] dark:bg-white/5 border border-[#11140F]/10 dark:border-white/10 font-mono text-[11px]">
                  <span>EPP Code: <strong>{eppCode}</strong></span>
                  <button
                    type="button"
                    onClick={handleCopyEpp}
                    className="p-1 text-emerald-600 hover:text-emerald-700 cursor-pointer"
                    title="Copy code"
                  >
                    {copiedEpp ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleGetEpp}
                  className="px-3 py-1.5 rounded-xl border border-[#11140F]/15 dark:border-white/15 text-[#11140F]/80 dark:text-white/80 hover:bg-black/5 dark:hover:bg-white/5 transition-all flex items-center gap-1.5 cursor-pointer font-medium"
                >
                  <Key className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Get Transfer EPP Code</span>
                </button>
              )}
            </div>
          </div>

          {/* Domain Lifecycle, Auto-Renewal & 30-Day ICANN Grace Period Panel */}
          <div className="p-4 rounded-xl border border-[#11140F]/15 dark:border-white/10 bg-white dark:bg-[#161B13] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#11140F]/10 dark:border-white/10 pb-3">
              <div>
                <span className="font-bold text-[13px] text-[#11140F] dark:text-white block">
                  Domain Lifecycle &amp; Registry Renewal
                </span>
                <span className="text-[11px] text-[#11140F]/60 dark:text-white/60">
                  Managed Registry Renewal • Automatic billing protection
                </span>
              </div>

              {isInGracePeriod ? (
                <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 font-bold text-[11px] flex items-center gap-1.5 self-start sm:self-auto">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>In 30-Day ICANN Grace Period</span>
                </span>
              ) : isExpired ? (
                <span className="px-2.5 py-1 rounded-full bg-red-500/15 border border-red-500/30 text-red-600 dark:text-red-400 font-bold text-[11px] flex items-center gap-1.5 self-start sm:self-auto">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Expired</span>
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-bold text-[11px] flex items-center gap-1.5 self-start sm:self-auto">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Active • {daysDiff !== null ? `${daysDiff} days left` : 'Protected'}</span>
                </span>
              )}
            </div>

            {/* Grace Period Alert */}
            {isInGracePeriod && (
              <div className="p-3 rounded-lg border border-amber-400/40 bg-amber-50/90 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200 text-[11.5px] space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>30-Day ICANN Grace Period Protection Active</span>
                </div>
                <p className="leading-relaxed">
                  This domain reached its expiration date on <strong>{expiryDate?.toLocaleDateString()}</strong>. It is currently in the standard 30-day ICANN grace period (ends <strong>{gracePeriodEnd?.toLocaleDateString()}</strong>). Your DNS routing, email aliases, and bio showcase remain fully configured and preserved. Renew now via Paystack to maintain active registry status without interruption.
                </p>
              </div>
            )}

            {/* Automated Renewal Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
              <div className="p-3 rounded-lg bg-[#F7F8F5] dark:bg-white/[0.03] border border-[#11140F]/10 dark:border-white/10 space-y-1">
                <span className="font-semibold text-[#11140F] dark:text-white block">
                  Automated Registry Renewal
                </span>
                <p className="text-[#11140F]/70 dark:text-white/70">
                  {autoRenew
                    ? 'Active: System automatically dispatches upstream registry renewal request before expiration and bills your saved Paystack profile.'
                    : 'Inactive: Domain will enter standard 30-day ICANN grace period upon term expiration.'}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[#F7F8F5] dark:bg-white/[0.03] border border-[#11140F]/10 dark:border-white/10 space-y-1">
                <span className="font-semibold text-[#11140F] dark:text-white block">
                  Current Expiration Date
                </span>
                <p className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                  {expiryDate
                    ? expiryDate.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
                    : 'Pending registration completion'}
                </p>
              </div>
            </div>

            {/* Manual Renewal Form */}
            <div className="pt-2 border-t border-[#11140F]/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label className="text-[11.5px] font-semibold text-[#11140F]/70 dark:text-white/70">
                  Extend Registration:
                </label>
                <select
                  value={renewYears}
                  onChange={(e) => setRenewYears(Number(e.target.value) as 1 | 2 | 3)}
                  className="bg-[#F7F8F5] dark:bg-white/10 border border-[#11140F]/15 dark:border-white/15 rounded-lg px-2.5 py-1.5 text-[11.5px] text-[#11140F] dark:text-white font-medium outline-hidden"
                >
                  <option value={1}>+1 Year</option>
                  <option value={2}>+2 Years (5% bundle off)</option>
                  <option value={3}>+3 Years (10% bundle off)</option>
                </select>
              </div>

              <button
                type="button"
                disabled={renewing || !canRenewDomain}
                onClick={handleRenewDomain}
                title={canRenewDomain ? 'Renew domain registration' : `Unavailable while status is ${domainStatus}`}
                className="px-4 py-2 rounded-xl bg-brand hover:opacity-95 text-brand-foreground font-semibold text-xs transition-opacity flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${renewing ? 'animate-spin' : ''}`} />
                <span>{renewing ? 'Redirecting to Paystack...' : 'Renew Domain via Paystack'}</span>
              </button>
            </div>
          </div>
        </div>
      );
    })()}

      {/* TAB 2: WEB & URL FORWARDING */}
      {activeTab === 'redirect' && (
        <div className="space-y-4">
          <p className="text-[11.5px] text-[#11140F]/70 dark:text-white/70 leading-relaxed">
            Forward visitors typing <strong>{order.domainName}</strong> or <strong>www.{order.domainName}</strong> directly to any external website, portfolio, WhatsApp chat, Instagram profile, or Shopify storefront.
          </p>

          <div className="space-y-3">
            <div className="space-y-1">
              <label className="font-bold text-[#11140F] dark:text-white block">
                Destination Redirect URL
              </label>
              <div className="flex items-center rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#151912] overflow-hidden focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20">
                <span className="px-3 py-2 text-xs text-[#11140F]/40 dark:text-white/40 font-mono bg-[#11140F]/[0.02] dark:bg-white/[0.04] border-r border-[#11140F]/10 dark:border-white/10 select-none">
                  https://
                </span>
                <input
                  type="url"
                  placeholder="instagram.com/mybrand or myshopify.com"
                  value={redirectUrl}
                  onChange={(e) => setRedirectUrl(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-transparent outline-none font-mono text-[#11140F] dark:text-white"
                />
              </div>
            </div>

            <div className="flex items-center gap-4 flex-wrap">
              <span className="font-semibold text-[#11140F]/70 dark:text-white/70">Redirect Type:</span>
              {[
                { type: '301', label: '301 Permanent (SEO Best Practice)' },
                { type: '302', label: '302 Temporary' },
                { type: 'cloaked', label: 'Cloaked / Masked (Keeps URL in bar)' },
              ].map((m) => (
                <label key={m.type} className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name={`redirectType_${order.id}`}
                    value={m.type}
                    checked={redirectType === m.type}
                    onChange={() => setRedirectType(m.type as any)}
                    className="accent-emerald-600"
                  />
                  <span>{m.label}</span>
                </label>
              ))}
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleSaveForwarding}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-all disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
            >
              <span>{saving ? 'Saving...' : 'Save Web Forwarding'}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: MULTI-ALIAS EMAIL ROUTING, CATCH-ALL & SPAM SHIELD */}
      {activeTab === 'emails' && (
        <div className="space-y-4">
          {/* Deliverability & Spam Shield Banner */}
          <div className="p-3.5 rounded-xl border border-emerald-500/25 bg-emerald-500/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-[#34D399] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[12.5px] text-[#11140F] dark:text-white">
                    Deliverability &amp; Anti-Spam Shield
                  </span>
                  {isUltra ? (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-[#34D399] text-[10px] font-bold">
                      100% Protected (Ultra)
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-700 dark:text-purple-300 text-[10px] font-bold border border-purple-500/30">
                      Ultra Exclusive
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#11140F]/60 dark:text-white/60 leading-relaxed mt-0.5">
                  Managed SPF and DMARC quarantine policies are automatically active. Outbound replies avoid spam filters.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={updatingShield}
              onClick={handleRefreshSpamShield}
              className="px-3 py-1.5 rounded-xl border border-emerald-500/30 hover:bg-emerald-500/10 text-emerald-700 dark:text-[#34D399] font-semibold text-[11px] transition-all cursor-pointer flex items-center gap-1.5 self-start sm:self-center shrink-0"
            >
              <RefreshCw className={`w-3 h-3 ${updatingShield ? 'animate-spin' : ''}`} />
              <span>{updatingShield ? 'Verifying...' : 'Refresh Deliverability Shield'}</span>
            </button>
          </div>

          {/* Catch-All Email Routing Card */}
          <div className="p-3.5 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5]/60 dark:bg-white/[0.02] space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-bold text-[12px] flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Catch-All Email Routing (*@{order.domainName})</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/15 text-purple-700 dark:text-purple-300 font-bold border border-purple-500/30">
                    Ultra Tier
                  </span>
                </span>
                <p className="text-[11px] text-[#11140F]/60 dark:text-white/60 mt-0.5">
                  Automatically delivers mistyped or random prefixes (e.g. support@, sales@, info@) to your primary inbox.
                </p>
              </div>
              <input
                type="checkbox"
                checked={isUltra ? catchAllEnabled : false}
                disabled={!isUltra || updatingCatchAll}
                onChange={(e) => handleToggleCatchAll(e.target.checked)}
                className="w-4 h-4 accent-purple-600 cursor-pointer disabled:opacity-50"
              />
            </div>

            {catchAllEnabled && (
              <div className="pt-1 flex items-center gap-2">
                <span className="text-[11px] text-[#11140F]/60 dark:text-white/60">Forward all mistyped mail to:</span>
                <input
                  type="email"
                  value={catchAllEmail}
                  onChange={(e) => setCatchAllEmail(e.target.value)}
                  className="px-2.5 py-1 text-xs font-mono rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#151912] flex-1 max-w-xs"
                />
                <button
                  type="button"
                  disabled={updatingCatchAll}
                  onClick={() => handleToggleCatchAll(true)}
                  className="px-2.5 py-1 rounded-lg bg-black/5 dark:bg-white/10 hover:bg-black/10 font-semibold text-[11px] cursor-pointer"
                >
                  Save
                </button>
              </div>
            )}
          </div>

          <p className="text-[11.5px] text-[#11140F]/70 dark:text-white/70 leading-relaxed">
            Specific custom business email aliases forwarding into your inbox:
          </p>

          {/* Existing Aliases List */}
          <div className="space-y-2">
            <div className="p-3 rounded-xl bg-[#F7F8F5]/80 dark:bg-white/[0.03] border border-[#11140F]/10 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-emerald-600" />
                <span className="font-mono font-bold">{order.desiredAlias}@{order.domainName}</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                  Primary Handle
                </span>
              </div>
              <span className="font-mono text-[#11140F]/60 dark:text-white/60">&rarr; {order.userEmail}</span>
            </div>

            {aliases.map((a) => (
              <div
                key={a.alias}
                className="p-3 rounded-xl bg-white dark:bg-[#151912] border border-[#11140F]/10 dark:border-white/10 flex items-center justify-between"
              >
                <div className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-[#11140F]/50 dark:text-white/50" />
                  <span className="font-mono font-semibold">{a.alias}@{order.domainName}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[#11140F]/60 dark:text-white/60">&rarr; {a.forwardTo}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteAlias(a.alias)}
                    className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                    title="Remove alias"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Add New Alias Form */}
          <form onSubmit={handleAddAlias} className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex items-center rounded-xl border border-[#11140F]/15 dark:border-white/15 overflow-hidden bg-white dark:bg-[#151912] flex-1">
              <input
                type="text"
                placeholder="support, sales, billing"
                value={newAlias}
                onChange={(e) => setNewAlias(e.target.value)}
                required
                className="w-32 px-3 py-2 bg-transparent outline-none font-mono text-xs"
              />
              <span className="px-2.5 py-2 bg-black/5 dark:bg-white/5 text-[#11140F]/60 dark:text-white/60 font-mono border-l border-[#11140F]/10 dark:border-white/10 select-none">
                @{order.domainName}
              </span>
              <input
                type="email"
                placeholder="forward-to@gmail.com"
                value={newForwardEmail}
                onChange={(e) => setNewForwardEmail(e.target.value)}
                required
                className="flex-1 px-3 py-2 bg-transparent outline-none font-mono text-xs border-l border-[#11140F]/10 dark:border-white/10"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#11140F] dark:bg-white text-white dark:text-[#11140F] font-bold text-xs hover:bg-[#2A2E25] dark:hover:bg-white/90 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Alias</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB: INSTANT 1-CLICK BIO & DIGITAL VCARD PAGE */}
      {activeTab === 'bio' && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl border border-emerald-500/25 bg-emerald-500/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-[#34D399] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-[12.5px] text-[#11140F] dark:text-white">
                    Instant Coming Soon &amp; Bio vCard Page
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-surface-2 text-muted-foreground text-[10px] font-mono font-bold border border-border">
                    Plus &amp; Ultra
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-brand/15 text-brand text-[10px] font-bold capitalize">
                    {!bioPageEnabled
                      ? 'Paused'
                      : isDomainActive && bioStatusMode === 'live'
                      ? 'Live'
                      : 'Coming soon'}
                  </span>
                </div>
                <p className="text-[11px] text-[#11140F]/60 dark:text-white/60 leading-relaxed mt-0.5">
                  Hosts an instant digital business card with lead capture on <strong>https://{order.domainName}</strong>.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* 3-State Status Switch (replaces unlabeled checkbox) */}
              <div
                role="radiogroup"
                aria-label="Bio page status"
                className="inline-flex rounded-xl bg-surface-2 border border-border p-0.5 text-[11px] font-semibold"
              >
                {(
                  [
                    { id: 'coming_soon', label: 'Coming soon', disabled: false },
                    { id: 'live', label: 'Live', disabled: !isDomainActive },
                    { id: 'paused', label: 'Paused', disabled: false },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={bioStatusMode === opt.id}
                    disabled={opt.disabled}
                    title={opt.disabled ? 'Available once domain DNS & SSL provisioning completes' : undefined}
                    onClick={() => {
                      setBioStatusMode(opt.id);
                      handleToggleBioPage(opt.id !== 'paused');
                    }}
                    className={`min-h-[34px] px-2.5 rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      bioStatusMode === opt.id
                        ? 'bg-brand text-brand-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <a
                href={`/bio/${order.domainName}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-surface-2 hover:bg-surface-3 text-foreground border border-border font-semibold text-[11px] transition-colors inline-flex items-center gap-1"
              >
                <span>Open in new tab</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {!isDomainActive && (
            <p className="text-[11px] text-muted-foreground">
              &ldquo;Live&rdquo; mode unlocks automatically once DNS and SSL finish provisioning. Until then, your page stays ready in Coming soon mode.
            </p>
          )}

          {/* Mobile Edit / Preview segmented toggle */}
          <div className="lg:hidden grid grid-cols-2 gap-1 p-1 rounded-xl bg-surface-2 border border-border">
            <button
              type="button"
              onClick={() => setBioMobileTab('edit')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold cursor-pointer ${
                bioMobileTab === 'edit' ? 'bg-brand text-brand-foreground' : 'text-muted-foreground'
              }`}
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => setBioMobileTab('preview')}
              className={`min-h-[40px] rounded-lg text-xs font-semibold cursor-pointer ${
                bioMobileTab === 'preview' ? 'bg-brand text-brand-foreground' : 'text-muted-foreground'
              }`}
            >
              Live Preview
            </button>
          </div>

          {/* Split-View Editor + Live Phone Preview (Desktop split, Mobile tabbed) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className={`${bioMobileTab === 'edit' ? 'block' : 'hidden lg:block'} lg:col-span-7 p-4 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5]/60 dark:bg-white/[0.02] space-y-3`}>
            <h4 className="font-bold text-xs uppercase tracking-wider text-[#11140F]/70 dark:text-white/70">
              Customize Bio &amp; Digital Card
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#11140F]/60 dark:text-white/60">Brand / Name:</label>
                <input
                  type="text"
                  value={bioTitle}
                  onChange={(e) => setBioTitle(e.target.value)}
                  placeholder={order.domainName}
                  className="w-full px-3 py-1.5 rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#151912]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#11140F]/60 dark:text-white/60">WhatsApp Number:</label>
                <input
                  type="text"
                  value={bioWhatsapp}
                  onChange={(e) => setBioWhatsapp(e.target.value)}
                  placeholder="e.g. +2348012345678"
                  className="w-full px-3 py-1.5 rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#151912]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#11140F]/60 dark:text-white/60">Phone Contact:</label>
                <input
                  type="text"
                  value={bioPhone}
                  onChange={(e) => setBioPhone(e.target.value)}
                  placeholder="e.g. +2348000000000"
                  className="w-full px-3 py-1.5 rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#151912]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[#11140F]/60 dark:text-white/60">Instagram Handle:</label>
                <input
                  type="text"
                  value={bioInstagram}
                  onChange={(e) => setBioInstagram(e.target.value)}
                  placeholder="@yourhandle"
                  className="w-full px-3 py-1.5 rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#151912]"
                />
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <label className="text-[11px] font-semibold text-[#11140F]/60 dark:text-white/60">Tagline / Launch Note:</label>
              <textarea
                rows={2}
                value={bioDesc}
                onChange={(e) => setBioDesc(e.target.value)}
                placeholder="Our official website is currently in development. Reach out or save our contact card below."
                className="w-full px-3 py-2 rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#151912] resize-none"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                disabled={savingBio}
                onClick={handleSaveBio}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-all disabled:opacity-50 cursor-pointer"
              >
                <span>{savingBio ? 'Saving...' : 'Save Bio Settings'}</span>
              </button>

              <a
                href={`/api/domains/vcard?domain=${encodeURIComponent(order.domainName)}&orderId=${order.id}`}
                className="px-3 py-1.5 rounded-xl border border-[#11140F]/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5 font-semibold text-[11px] transition-all flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" />
                <span>Test vCard Download (.vcf)</span>
              </a>
            </div>
          </div>

          {/* Right Pane: Live Split-View Phone Preview (reflects unsaved draft edits live) */}
          <div className={`${bioMobileTab === 'preview' ? 'block' : 'hidden lg:block'} lg:col-span-5`}>
            <div className="rounded-[2rem] border-2 border-border bg-surface-1 p-5 shadow-md space-y-4 max-w-[320px] mx-auto">
              <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground">
                <span className="truncate">{order.domainName}</span>
                <span className="px-2 py-0.5 rounded-full bg-surface-2 border border-border capitalize">
                  {bioStatusMode.replace('_', ' ')}
                </span>
              </div>
              {bioStatusMode === 'coming_soon' && (
                <div className="rounded-xl bg-brand/10 border border-brand/25 px-3 py-1.5 text-[11px] font-medium text-brand text-center">
                  Full website coming soon
                </div>
              )}
              <div className="text-center space-y-2 pt-1">
                <div className="w-12 h-12 rounded-2xl bg-brand/15 text-brand font-bold text-base flex items-center justify-center mx-auto">
                  {(bioTitle || order.domainName).slice(0, 2).toUpperCase()}
                </div>
                <h5 className="text-base font-bold text-foreground truncate">
                  {bioTitle || order.domainName}
                </h5>
                <p className="text-[11.5px] text-muted-foreground leading-relaxed line-clamp-3">
                  {bioDesc || 'Save our digital contact card or send a direct message below.'}
                </p>
              </div>
              <div className="space-y-2">
                <div className="w-full min-h-[38px] rounded-xl bg-brand text-brand-foreground text-xs font-semibold flex items-center justify-center">
                  Save Contact (.vcf)
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  {bioWhatsapp && (
                    <div className="rounded-xl bg-surface-2 border border-border py-2 text-center font-medium truncate px-2">
                      WhatsApp
                    </div>
                  )}
                  {bioPhone && (
                    <div className="rounded-xl bg-surface-2 border border-border py-2 text-center font-medium truncate px-2">
                      Call
                    </div>
                  )}
                  {bioInstagram && (
                    <div className="col-span-2 rounded-xl bg-surface-2 border border-border py-2 text-center font-medium truncate px-2">
                      {bioInstagram.startsWith('@') ? bioInstagram : `@${bioInstagram}`}
                    </div>
                  )}
                </div>
              </div>
              <p className="text-[10px] text-muted-foreground text-center pt-1 border-t border-border">
                Messages go to {bioTitle || order.domainName}.
              </p>
            </div>
          </div>
          </div>
        </div>
      )}

      {/* TAB: LEAD INQUIRIES & INBOX */}
      {activeTab === 'inbox' && (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-bold text-xs uppercase tracking-wider text-[#11140F] dark:text-white flex items-center gap-1.5">
                <Inbox className="w-4 h-4 text-emerald-600" />
                <span>Captured Lead Inquiries</span>
                <span className="px-1.5 py-0.2 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-mono text-[10px] font-bold">
                  {inquiries.length} received
                </span>
              </h4>
              <p className="text-[11px] text-[#11140F]/60 dark:text-white/60">
                Visitors who submitted the contact form on your brand hub ({order.domainName}).
              </p>
            </div>
          </div>

          {inquiries.length === 0 ? (
            <div className="p-8 text-center rounded-2xl border border-dashed border-[#11140F]/15 dark:border-white/15 bg-[#F7F8F5]/40 dark:bg-white/[0.01] space-y-2">
              <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 flex items-center justify-center mx-auto">
                <MessageSquare className="w-5 h-5" />
              </div>
              <p className="font-semibold text-xs text-[#11140F] dark:text-white">
                No inquiries submitted yet
              </p>
              <p className="text-[11px] text-[#11140F]/50 dark:text-white/50 max-w-sm mx-auto">
                When visitors open your brand portal at <strong>https://{order.domainName}</strong> and send an inquiry, their contact details and messages will show up here in real time.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {inquiries.map((inq: any) => (
                <div
                  key={inq.id}
                  className="p-3.5 rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-white dark:bg-[#151912] shadow-2xs space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-[#11140F] dark:text-white">
                          {inq.name || 'Anonymous Visitor'}
                        </span>
                        <span className="text-[10px] text-[#11140F]/45 dark:text-white/45 font-mono">
                          {inq.createdAt ? new Date(inq.createdAt).toLocaleString() : 'Recent'}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-[#11140F]/65 dark:text-white/65">
                        <a href={`mailto:${inq.email}`} className="hover:underline flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                          <Mail className="w-3 h-3" />
                          <span>{inq.email}</span>
                        </a>
                        {inq.phone && (
                          <span className="flex items-center gap-1 font-mono text-[10.5px]">
                            <Phone className="w-3 h-3 text-[#11140F]/40 dark:text-white/40" />
                            <span>{inq.phone}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={`mailto:${inq.email}?subject=${encodeURIComponent(`Re: Inquiry regarding ${order.domainName}`)}`}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-semibold transition-colors flex items-center gap-1"
                      >
                        <Send className="w-3 h-3" />
                        <span>Reply Email</span>
                      </a>
                      {inq.phone && (
                        <a
                          href={`https://wa.me/${inq.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Hello ${inq.name}, thanks for reaching out via ${order.domainName}!`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10.5px] font-semibold transition-colors"
                        >
                          WhatsApp
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteInquiry(inq.id)}
                        className="p-1 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                        title="Delete inquiry"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {inq.message && (
                    <div className="p-2.5 rounded-lg bg-[#F7F8F5] dark:bg-black/40 text-[11px] text-[#11140F]/80 dark:text-white/80 leading-relaxed font-sans border border-[#11140F]/5 dark:border-white/5">
                      "{inq.message}"
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: CUSTOM NAMESERVERS */}
      {activeTab === 'nameservers' && (
        <div className="space-y-4">
          <p className="text-[11.5px] text-[#11140F]/70 dark:text-white/70 leading-relaxed">
            By default, your domain runs on <strong>DynamicQR Managed Edge DNS</strong> with automated SSL and instant routing. If you host externally, you can delegate custom nameservers here.
          </p>

          <div className="space-y-2">
            <label className="flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="radio"
                name={`nsMode_${order.id}`}
                checked={nsMode === 'cloudflare'}
                onChange={() => setNsMode('cloudflare')}
                className="accent-emerald-600"
              />
              <span>DynamicQR Managed Edge DNS (Recommended · Automated SSL, Email Forwarding &amp; DDoS Protection)</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="radio"
                name={`nsMode_${order.id}`}
                checked={nsMode === 'custom'}
                onChange={() => setNsMode('custom')}
                className="accent-emerald-600"
              />
              <span>Custom External Nameservers (AWS, cPanel, DigitalOcean, Google Cloud)</span>
            </label>
          </div>

          {nsMode === 'custom' && (
            <div className="space-y-2 pl-5 pt-1">
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-[#11140F]/60 dark:text-white/60">Nameserver 1:</span>
                <input
                  type="text"
                  placeholder="ns1.externalhost.com"
                  value={customNs1}
                  onChange={(e) => setCustomNs1(e.target.value)}
                  className="w-full max-w-md px-3 py-1.5 rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#151912] font-mono text-xs outline-none"
                />
              </div>
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-[#11140F]/60 dark:text-white/60">Nameserver 2:</span>
                <input
                  type="text"
                  placeholder="ns2.externalhost.com"
                  value={customNs2}
                  onChange={(e) => setCustomNs2(e.target.value)}
                  className="w-full max-w-md px-3 py-1.5 rounded-lg border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#151912] font-mono text-xs outline-none"
                />
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveNameservers}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-all disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
          >
            <span>{saving ? 'Saving...' : 'Update Nameservers'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
