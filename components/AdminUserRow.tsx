'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  adminUpdateUserTier,
  adminResetAiCredit,
  adminSetUserAiLimit,
  adminInspectUserAssets,
  adminExtendUserVisibility,
  adminToggleMicroSaasActive,
  adminSetPagePublicationState,
  adminDeactivateUserAccount,
  adminReactivateUserAccount,
  adminPurgeUserAccount,
} from '@/app/admin/actions';
import {
  Shield,
  RefreshCw,
  CheckCircle,
  Eye,
  DollarSign,
  X,
  ExternalLink,
  QrCode,
  Layers,
  Trash2,
  PowerOff,
  RotateCcw,
  CalendarPlus,
  Store,
  FileText,
  CreditCard,
  Pause,
  Play,
} from 'lucide-react';
import ConfirmModal from './ConfirmModal';
import { TIER_PRICING } from '@/lib/plans';

interface UserRecord {
  id: string;
  email: string;
  name: string | null;
  tier: string;
  createdAt: Date;
  stripeCustomerId: string | null;
  isDeactivated?: boolean;
  deactivatedAt?: Date | null;
  _count: {
    links: number;
  };
}

export default function AdminUserRow({ user, isSelf }: { user: UserRecord; isSelf: boolean }) {
  const router = useRouter();
  const [currentTier, setCurrentTier] = useState(user.tier);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [inspectModalOpen, setInspectModalOpen] = useState(false);
  const [inspectTab, setInspectTab] = useState<'extend' | 'links' | 'microsaas' | 'pages' | 'billing'>('links');
  const [inspectedAssets, setInspectedAssets] = useState<Awaited<ReturnType<typeof adminInspectUserAssets>> | null>(null);
  const [loadingInspect, setLoadingInspect] = useState(false);
  const [extendDays, setExtendDays] = useState<string>('30');
  const [extendTarget, setExtendTarget] = useState<'all' | 'microsaas' | 'pages' | 'grace' | 'ledger'>('all');
  const [extending, setExtending] = useState(false);
  const [extendFeedback, setExtendFeedback] = useState<string | null>(null);
  const [assetBusyId, setAssetBusyId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<{
    type: 'deactivate' | 'reactivate' | 'purge';
    title: string;
    description: string;
    confirmLabel: string;
    isDestructive: boolean;
  } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const handleTierChange = async (newTier: string) => {
    setLoading(true);
    setStatusMsg(null);
    try {
      await adminUpdateUserTier(user.id, newTier);
      setCurrentTier(newTier);
      setStatusMsg(`Set to ${newTier.toUpperCase()}`);
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err: any) {
      setStatusMsg('Failed to update');
    } finally {
      setLoading(false);
    }
  };

  const handleResetCredit = async () => {
    setLoading(true);
    setStatusMsg(null);
    try {
      await adminResetAiCredit(user.id);
      setStatusMsg('Credit reset to $0');
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err: any) {
      setStatusMsg('Failed to reset');
    } finally {
      setLoading(false);
    }
  };

  const handleSetAiLimit = async (limit: number) => {
    setLoading(true);
    setStatusMsg(null);
    try {
      await adminSetUserAiLimit(user.id, limit);
      setStatusMsg(`AI budget: $${limit}`);
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err: any) {
      setStatusMsg('Failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDeactivateUser = () => {
    setPendingAction({
      type: 'deactivate',
      title: `Deactivate Account: ${user.email}`,
      description: 'This decouples all QR links (setting userId to null), archives them, and preserves platform scan metrics.',
      confirmLabel: 'Deactivate Account',
      isDestructive: true,
    });
  };

  const handleReactivateUser = () => {
    setPendingAction({
      type: 'reactivate',
      title: `Reactivate Account: ${user.email}`,
      description: 'This will restore active status and re-attach all decoupled QR links (restoring userId and unarchiving them).',
      confirmLabel: 'Reactivate Account',
      isDestructive: false,
    });
  };

  const handlePurgeUser = () => {
    setPendingAction({
      type: 'purge',
      title: `Permanently Wipe Account: ${user.email}`,
      description: 'DANGER: This will completely delete ALL QR codes, ALL scan history, ALL rules, domains, and the user. Nothing will be retained as null. EVERY SINGLE THING will be wiped permanently.',
      confirmLabel: 'Permanently Wipe Everything',
      isDestructive: true,
    });
  };

  const executePendingAction = async () => {
    if (!pendingAction) return;
    setActionLoading(true);
    setStatusMsg(null);
    try {
      if (pendingAction.type === 'deactivate') {
        await adminDeactivateUserAccount(user.id);
        setStatusMsg('Account deactivated');
      } else if (pendingAction.type === 'reactivate') {
        await adminReactivateUserAccount(user.id);
        setStatusMsg('Account reactivated');
      } else if (pendingAction.type === 'purge') {
        await adminPurgeUserAccount(user.id);
        setStatusMsg('Account wiped completely');
      }
      setPendingAction(null);
      setActionLoading(false);
      router.refresh();
    } catch (err: any) {
      setStatusMsg(err.message || 'Action failed');
      setActionLoading(false);
      setPendingAction(null);
    }
  };

  const loadAssets = async (force = false) => {
    if (inspectedAssets && !force) return;
    setLoadingInspect(true);
    try {
      const assets = await adminInspectUserAssets(user.id);
      setInspectedAssets(assets);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingInspect(false);
    }
  };

  const handleOpenInspect = async (tab: 'extend' | 'links' | 'microsaas' | 'pages' | 'billing' = 'links') => {
    setInspectTab(tab);
    setExtendFeedback(null);
    setInspectModalOpen(true);
    await loadAssets(false);
  };

  const handleExtendVisibility = async () => {
    const parsed = Number(extendDays.trim());
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 365) {
      setExtendFeedback('Enter a whole number of days between 1 and 365.');
      return;
    }
    setExtending(true);
    setExtendFeedback(null);
    try {
      const res = await adminExtendUserVisibility(user.id, parsed, extendTarget);
      const parts: string[] = [];
      if (res.ledgerExtendedTo) parts.push(`ledger → ${new Date(res.ledgerExtendedTo).toLocaleDateString()}`);
      if (res.microSaasUpdated > 0) parts.push(`${res.microSaasUpdated} profile/vCard/asset(s)`);
      if (res.pagesUpdated > 0) parts.push(`${res.pagesUpdated} page(s)`);
      if (res.graceUpdated > 0) parts.push('active grace window');
      setExtendFeedback(`Extended +${res.days}d${parts.length ? `: ${parts.join(', ')}` : '.'}`);
      setStatusMsg(`+${res.days}d extended`);
      setTimeout(() => setStatusMsg(null), 4000);
      await loadAssets(true);
    } catch (err: any) {
      setExtendFeedback(err?.message || 'Failed to extend visibility.');
    } finally {
      setExtending(false);
    }
  };

  const handleToggleMicroSaas = async (itemId: string, nextActive: boolean) => {
    setAssetBusyId(itemId);
    try {
      await adminToggleMicroSaasActive(itemId, nextActive);
      await loadAssets(true);
    } catch (err: any) {
      setExtendFeedback(err?.message || 'Failed to update asset.');
    } finally {
      setAssetBusyId(null);
    }
  };

  const handleSetPageState = async (
    pageId: string,
    state: 'live_free' | 'live_extension' | 'paused_paywall' | 'live_paid' | 'archived'
  ) => {
    setAssetBusyId(pageId);
    try {
      await adminSetPagePublicationState(pageId, state);
      await loadAssets(true);
    } catch (err: any) {
      setExtendFeedback(err?.message || 'Failed to update page.');
    } finally {
      setAssetBusyId(null);
    }
  };

  return (
    <>
      <tr className="border-b border-[#11140F]/5 dark:border-white/10 hover:bg-[#F7F8F5]/50 dark:hover:bg-white/[0.04] transition-colors text-[13px]">
        <td className="py-3.5 px-4">
          <div className="font-medium text-[#11140F] dark:text-white flex items-center gap-1.5 flex-wrap">
            <span>{user.email}</span>
            {isSelf && (
              <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 text-[10.5px] font-mono font-semibold border border-emerald-200 dark:border-emerald-700/50">
                YOU (SUPER ADMIN)
              </span>
            )}
            {user.isDeactivated && (
              <span className="rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 px-2 py-0.5 text-[10.5px] font-mono font-semibold border border-amber-200 dark:border-amber-700/50">
                DEACTIVATED
              </span>
            )}
          </div>
          {user.name && <div className="text-[12px] text-[#11140F]/50 dark:text-white/50">{user.name}</div>}
        </td>

        <td className="py-3.5 px-4 font-mono text-[12px] text-[#11140F]/70 dark:text-white/70">
          {new Date(user.createdAt).toLocaleDateString()}
        </td>

        <td className="py-3.5 px-4">
          <select
            value={currentTier}
            disabled={loading || isSelf}
            onChange={(e) => handleTierChange(e.target.value)}
            className={`rounded-lg border px-2.5 py-1 text-[12px] font-semibold outline-none transition-all cursor-pointer ${
              currentTier === 'ultra'
                ? 'bg-purple-50 dark:bg-purple-950/50 border-purple-200 dark:border-purple-800 text-purple-800 dark:text-purple-300'
                : currentTier === 'plus'
                ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300'
                : currentTier === 'pro'
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                : currentTier === 'enterprise'
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 font-bold'
                : 'bg-gray-50 dark:bg-white/10 border-gray-200 dark:border-white/15 text-gray-700 dark:text-white/80'
            }`}
          >
            <option value="free" className="dark:bg-[#14161F] dark:text-white">FREE (5 links)</option>
            <option value="pro" className="dark:bg-[#14161F] dark:text-white">PRO (${TIER_PRICING.pro.monthlyUsd}/mo)</option>
            <option value="plus" className="dark:bg-[#14161F] dark:text-white">PLUS (${TIER_PRICING.plus.monthlyUsd}/mo)</option>
            <option value="ultra" className="dark:bg-[#14161F] dark:text-white">ULTRA (${TIER_PRICING.ultra.monthlyUsd}/mo)</option>
            <option value="enterprise" className="dark:bg-[#14161F] dark:text-white">ENTERPRISE (Sovereign Unlimited)</option>
          </select>
        </td>

        <td className="py-3.5 px-4">
          <button
            type="button"
            onClick={() => handleOpenInspect('links')}
            className="font-mono font-semibold text-[#11140F] dark:text-white hover:text-emerald-700 dark:hover:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
            title="Inspect links, profiles, vCards, and pages owned by this customer"
          >
            <QrCode className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{user._count.links} links</span>
          </button>
        </td>

        <td className="py-3.5 px-4 font-mono text-[11px] text-[#11140F]/50 dark:text-white/50">
          {user.stripeCustomerId ? (
            <span className="text-emerald-700 dark:text-emerald-400 font-medium">✓ Subscribed</span>
          ) : (
            <span>Manual / Admin</span>
          )}
        </td>

        <td className="py-3.5 px-4 text-right">
          <div className="flex items-center justify-end gap-1.5 flex-wrap">
            {statusMsg && (
              <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium animate-pulse mr-1">
                {statusMsg}
              </span>
            )}

            <button
              onClick={() => handleOpenInspect('extend')}
              className="rounded-lg border border-emerald-300 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-1 text-[11px] font-medium text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-all flex items-center gap-1 cursor-pointer"
              title="Extend visibility days for Business Profiles, vCards, Pages, trial ledger, and grace window"
            >
              <CalendarPlus className="w-3 h-3" />
              <span>+ Days</span>
            </button>

            <button
              onClick={() => handleOpenInspect('links')}
              className="rounded-lg border border-[#11140F]/15 dark:border-white/15 px-2 py-1 text-[11px] font-medium text-[#11140F]/70 dark:text-white/75 hover:text-[#11140F] dark:hover:text-white hover:bg-white dark:hover:bg-white/10 transition-all flex items-center gap-1 cursor-pointer"
              title="Manage customer's QR links, Business Profiles, vCards, Pages, and billing grace"
            >
              <Eye className="w-3 h-3 text-blue-600 dark:text-blue-400" />
              <span>Manage</span>
            </button>

            <button
              onClick={handleResetCredit}
              disabled={loading}
              title="Reset monthly AI compute usage to zero"
              className="rounded-lg border border-[#11140F]/15 dark:border-white/15 px-2 py-1 text-[11px] font-medium text-[#11140F]/70 dark:text-white/75 hover:text-[#11140F] dark:hover:text-white hover:bg-white dark:hover:bg-white/10 transition-all flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              <span>Reset AI</span>
            </button>

            <button
              onClick={() => handleSetAiLimit(50)}
              disabled={loading}
              title="Grant $50 monthly AI budget"
              className="rounded-lg border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/40 px-2 py-1 text-[11px] font-medium text-purple-800 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/50 transition-all flex items-center gap-0.5 cursor-pointer"
            >
              <DollarSign className="w-3 h-3" />
              <span>$50 Budget</span>
            </button>

            {!isSelf && (
              <div className="flex items-center gap-1">
                {user.isDeactivated ? (
                  <button
                    onClick={handleReactivateUser}
                    disabled={loading}
                    title="Reactivate Account: Restores active status and reconnects all QR destinations"
                    className="rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100 transition-all flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3 text-emerald-600" />
                    Reactivate
                  </button>
                ) : (
                  <button
                    onClick={handleDeactivateUser}
                    disabled={loading}
                    title="Deactivate Account: Sets userId to null, archives links, preserves platform metrics"
                    className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-100 transition-all flex items-center gap-1 cursor-pointer"
                  >
                    <PowerOff className="w-3 h-3 text-amber-600" />
                    Deactivate
                  </button>
                )}
                <button
                  onClick={handlePurgeUser}
                  disabled={loading}
                  title="Wipe Everything: Permanently deletes user, links, scans, and all data"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-100 hover:border-rose-300 transition-all flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3 text-rose-600" />
                  Wipe All
                </button>
              </div>
            )}
          </div>
        </td>
      </tr>

      {/* Inspect & Manage Customer Assets Modal */}
      {inspectModalOpen && (
        <tr>
          <td colSpan={6} className="p-0">
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white dark:bg-[#101211] rounded-2xl max-w-3xl w-full max-h-[88vh] shadow-2xl border border-[#11140F]/15 dark:border-white/12 flex flex-col p-5 space-y-4">
                <div className="flex items-center justify-between shrink-0 gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/10 dark:bg-[#34D399]/15 flex items-center justify-center shrink-0">
                      <Layers className="w-4 h-4 text-emerald-600 dark:text-[#34D399]" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-semibold text-[#11140F] dark:text-white truncate">
                        Customer Assets: <span className="font-mono text-emerald-700 dark:text-[#34D399]">{user.email}</span>
                      </h3>
                      <p className="text-[12px] text-[#11140F]/50 dark:text-white/55">
                        {inspectedAssets
                          ? `${inspectedAssets.links.length} QR links · ${inspectedAssets.microSaasItems.length} profiles/vCards · ${inspectedAssets.pages.length} pages`
                          : `${user._count.links} QR links · Loading all assets…`}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setInspectModalOpen(false)}
                    aria-label="Close inspector"
                    className="p-1.5 rounded-lg text-[#11140F]/40 dark:text-white/50 hover:text-[#11140F] dark:hover:text-white hover:bg-[#11140F]/5 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#11140F]/10 dark:border-white/10 shrink-0">
                  {[
                    { id: 'extend', label: 'Extend Days', icon: CalendarPlus },
                    { id: 'links', label: `QR Links (${inspectedAssets?.links.length ?? user._count.links})`, icon: QrCode },
                    { id: 'microsaas', label: `Profiles & vCards (${inspectedAssets?.microSaasItems.length ?? '…'})`, icon: Store },
                    { id: 'pages', label: `Pages (${inspectedAssets?.pages.length ?? '…'})`, icon: FileText },
                    { id: 'billing', label: 'Billing & Grace', icon: CreditCard },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = inspectTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setInspectTab(tab.id as any)}
                        className={`px-3 py-1.5 rounded-lg text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#09110D]'
                            : 'text-[#11140F]/65 dark:text-white/65 hover:bg-[#11140F]/5 dark:hover:bg-white/10'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="overflow-y-auto flex-1 space-y-2.5 min-h-[200px]">
                  {loadingInspect && (
                    <div className="py-12 flex flex-col items-center justify-center space-y-2 text-[#11140F]/50 dark:text-white/55">
                      <RefreshCw className="w-5 h-5 animate-spin text-emerald-600 dark:text-[#34D399]" />
                      <p className="text-[13px]">Loading customer assets from database…</p>
                    </div>
                  )}

                  {!loadingInspect && inspectTab === 'extend' && (
                    <div className="space-y-4 p-1">
                      <div className="rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#F7F8F5] dark:bg-white/[0.03] p-4 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                          <label className="space-y-1 flex-1">
                            <span className="text-[11px] font-mono uppercase tracking-wider text-[#11140F]/60 dark:text-white/60 block">
                              Days to extend (1–365)
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={365}
                              step={1}
                              value={extendDays}
                              onChange={(e) => setExtendDays(e.target.value)}
                              className="w-full rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#0B0D0C] px-3 py-2 text-[13px] font-mono text-[#11140F] dark:text-white outline-none focus:border-emerald-600"
                            />
                          </label>

                          <label className="space-y-1 flex-1">
                            <span className="text-[11px] font-mono uppercase tracking-wider text-[#11140F]/60 dark:text-white/60 block">
                              Apply to
                            </span>
                            <select
                              value={extendTarget}
                              onChange={(e) => setExtendTarget(e.target.value as any)}
                              className="w-full rounded-xl border border-[#11140F]/15 dark:border-white/15 bg-white dark:bg-[#0B0D0C] px-3 py-2 text-[13px] text-[#11140F] dark:text-white outline-none focus:border-emerald-600 cursor-pointer"
                            >
                              <option value="all">All resources (Profiles, vCards, Pages, Ledger &amp; Grace)</option>
                              <option value="microsaas">Profiles, vCards &amp; Micro-SaaS only</option>
                              <option value="pages">Pages only</option>
                              <option value="ledger">Free trial ledger only</option>
                              <option value="grace">Active payment/downgrade Grace Window only</option>
                            </select>
                          </label>

                          <button
                            type="button"
                            onClick={handleExtendVisibility}
                            disabled={extending}
                            className="rounded-xl bg-[#2F6B4F] dark:bg-[#34D399] text-white dark:text-[#09110D] px-4 py-2 text-[12.5px] font-semibold hover:opacity-90 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                          >
                            {extending ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CalendarPlus className="w-3.5 h-3.5" />}
                            <span>Extend</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[11px] text-[#11140F]/50 dark:text-white/50 mr-1">Quick presets:</span>
                          {[5, 14, 30, 90].map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => setExtendDays(String(d))}
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono cursor-pointer transition-colors ${
                                extendDays === String(d)
                                  ? 'border-emerald-600 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300 font-semibold'
                                  : 'border-[#11140F]/15 dark:border-white/15 text-[#11140F]/70 dark:text-white/70 hover:bg-white dark:hover:bg-white/10'
                              }`}
                            >
                              +{d}d
                            </button>
                          ))}
                        </div>

                        {extendFeedback && (
                          <div className="text-[12px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-2">
                            {extendFeedback}
                          </div>
                        )}
                      </div>

                      {inspectedAssets && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[12px]">
                          <div className="rounded-xl border border-[#11140F]/10 dark:border-white/10 p-3 space-y-1">
                            <div className="font-mono text-[10.5px] uppercase text-[#11140F]/50 dark:text-white/50">Free Trial Ledger</div>
                            {inspectedAssets.freePublishLedger ? (
                              <>
                                <div className="font-medium text-[#11140F] dark:text-white">
                                  Free ends: {new Date(inspectedAssets.freePublishLedger.freeEndsAt).toLocaleDateString()}
                                </div>
                                <div className="text-[#11140F]/65 dark:text-white/65">
                                  Extension: {inspectedAssets.freePublishLedger.extensionEndsAt
                                    ? `${new Date(inspectedAssets.freePublishLedger.extensionEndsAt).toLocaleDateString()} (${inspectedAssets.freePublishLedger.extensionSource || 'used'})`
                                    : 'Not used'}
                                </div>
                              </>
                            ) : (
                              <div className="text-[#11140F]/50 dark:text-white/50">No free trial ledger yet.</div>
                            )}
                          </div>

                          <div className="rounded-xl border border-[#11140F]/10 dark:border-white/10 p-3 space-y-1">
                            <div className="font-mono text-[10.5px] uppercase text-[#11140F]/50 dark:text-white/50">Active Grace Window</div>
                            {inspectedAssets.activeGraceWindow ? (
                              <>
                                <div className="font-medium text-amber-700 dark:text-amber-300">
                                  {inspectedAssets.activeGraceWindow.reason.replace('_', ' ')} ({inspectedAssets.activeGraceWindow.fromPlan} → {inspectedAssets.activeGraceWindow.toPlan})
                                </div>
                                <div className="text-[#11140F]/65 dark:text-white/65">
                                  Ends: {new Date(inspectedAssets.activeGraceWindow.graceEndsAt).toLocaleDateString()}
                                </div>
                              </>
                            ) : (
                              <div className="text-[#11140F]/50 dark:text-white/50">No active grace window.</div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {!loadingInspect && inspectTab === 'links' && inspectedAssets && (
                    inspectedAssets.links.length === 0 ? (
                      <div className="py-10 text-center text-[#11140F]/40 dark:text-white/45 text-[13px]">
                        This customer has not created any dynamic QR links yet.
                      </div>
                    ) : (
                      inspectedAssets.links.map((link) => (
                        <div
                          key={link.id}
                          className="rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#11140F]/[0.02] dark:bg-white/[0.03] p-3 flex items-center justify-between gap-3 text-[12.5px]"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-semibold text-emerald-800 dark:text-[#34D399]">
                                /id/{link.shortCode}
                              </span>
                              {link.label && (
                                <span className="text-[#11140F]/70 dark:text-white/70 truncate">
                                  ({link.label})
                                </span>
                              )}
                              {link.isArchived && (
                                <span className="px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px]">
                                  Archived
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-[11px] text-[#11140F]/50 dark:text-white/45 truncate block mt-0.5">
                              → {link.destinationUrl}
                            </span>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="font-semibold text-[#11140F] dark:text-white block">
                              {link.scanCount} scans
                            </span>
                            <span className="text-[10.5px] text-[#11140F]/40 dark:text-white/40 font-mono">
                              {link.lastScannedAt
                                ? `Last: ${new Date(link.lastScannedAt).toLocaleDateString()}`
                                : 'No scans yet'}
                            </span>
                          </div>
                        </div>
                      ))
                    )
                  )}

                  {!loadingInspect && inspectTab === 'microsaas' && inspectedAssets && (
                    inspectedAssets.microSaasItems.length === 0 ? (
                      <div className="py-10 text-center text-[#11140F]/40 dark:text-white/45 text-[13px]">
                        No Business Profiles, vCards, Wi-Fi codes, or other micro-SaaS assets yet.
                      </div>
                    ) : (
                      inspectedAssets.microSaasItems.map((item) => {
                        const expires = item.lifecycle?.extensionEndsAt || item.lifecycle?.freeEndsAt;
                        const publicPath =
                          item.type === 'menu' ? `/c/${item.slug}` : item.type === 'vcard' ? `/v/${item.slug}` : `/${item.slug}`;
                        return (
                          <div
                            key={item.id}
                            className="rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#11140F]/[0.02] dark:bg-white/[0.03] p-3 flex items-center justify-between gap-3 text-[12.5px]"
                          >
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-mono text-[10px] uppercase font-semibold">
                                  {item.type}
                                </span>
                                <span className="font-semibold text-[#11140F] dark:text-white truncate">{item.title || item.slug}</span>
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                                  item.active
                                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                }`}>
                                  {item.lifecycle?.state || item.publicationState}
                                </span>
                              </div>
                              <div className="text-[11px] font-mono text-[#11140F]/50 dark:text-white/50 flex items-center gap-2 flex-wrap">
                                <span>{publicPath}</span>
                                <span>· {item.scansCount} scans</span>
                                {expires && <span>· Expires {new Date(expires).toLocaleDateString()}</span>}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <a
                                href={publicPath}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 rounded-lg border border-[#11140F]/15 dark:border-white/15 text-[#11140F]/65 dark:text-white/65 hover:text-[#11140F] dark:hover:text-white"
                                title="Open public URL"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                              <button
                                type="button"
                                disabled={assetBusyId === item.id}
                                onClick={() => handleToggleMicroSaas(item.id, !item.active)}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                                  item.active
                                    ? 'border-amber-300 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                                    : 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                                }`}
                              >
                                {item.active ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                                <span>{item.active ? 'Pause' : 'Restore'}</span>
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )
                  )}

                  {!loadingInspect && inspectTab === 'pages' && inspectedAssets && (
                    inspectedAssets.pages.length === 0 ? (
                      <div className="py-10 text-center text-[#11140F]/40 dark:text-white/45 text-[13px]">
                        No visual builder Pages found for this customer.
                      </div>
                    ) : (
                      inspectedAssets.pages.map((p) => {
                        const expires = p.extensionEndsAt || p.freeEndsAt;
                        const isLive = p.publicationState === 'live_free' || p.publicationState === 'live_extension' || p.publicationState === 'live_paid';
                        return (
                          <div
                            key={p.id}
                            className="rounded-xl border border-[#11140F]/10 dark:border-white/10 bg-[#11140F]/[0.02] dark:bg-white/[0.03] p-3 flex items-center justify-between gap-3 text-[12.5px]"
                          >
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-700 dark:text-blue-300 font-mono text-[10px] uppercase font-semibold">
                                  {p.kind}
                                </span>
                                <span className="font-semibold text-[#11140F] dark:text-white truncate">{p.title}</span>
                                <span className="px-1.5 py-0.5 rounded bg-[#11140F]/5 dark:bg-white/10 text-[10px] font-mono text-[#11140F]/70 dark:text-white/70">
                                  {p.publicationState}
                                </span>
                              </div>
                              <div className="text-[11px] font-mono text-[#11140F]/50 dark:text-white/50">
                                /p/{p.slug} · {p.views30dCache} views (30d)
                                {expires ? ` · Expires ${new Date(expires).toLocaleDateString()}` : ''}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <a
                                href={`/p/${p.slug}`}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 rounded-lg border border-[#11140F]/15 dark:border-white/15 text-[#11140F]/65 dark:text-white/65 hover:text-[#11140F] dark:hover:text-white"
                                title="Open page"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                              <button
                                type="button"
                                disabled={assetBusyId === p.id}
                                onClick={() => handleSetPageState(p.id, isLive ? 'paused_paywall' : 'live_extension')}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                                  isLive
                                    ? 'border-amber-300 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                                    : 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                                }`}
                              >
                                {isLive ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                                <span>{isLive ? 'Pause' : 'Restore'}</span>
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )
                  )}

                  {!loadingInspect && inspectTab === 'billing' && inspectedAssets && (
                    <div className="space-y-3 p-1 text-[12.5px]">
                      <div className="rounded-xl border border-[#11140F]/10 dark:border-white/10 p-4 space-y-1.5">
                        <div className="font-mono text-[10.5px] uppercase text-[#11140F]/50 dark:text-white/50">Subscription</div>
                        {inspectedAssets.subscription ? (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                            <div>
                              <div className="text-[11px] text-[#11140F]/50 dark:text-white/50">Plan</div>
                              <div className="font-semibold uppercase text-[#11140F] dark:text-white">{inspectedAssets.subscription.planId}</div>
                            </div>
                            <div>
                              <div className="text-[11px] text-[#11140F]/50 dark:text-white/50">Interval</div>
                              <div className="font-semibold capitalize text-[#11140F] dark:text-white">{inspectedAssets.subscription.interval}</div>
                            </div>
                            <div>
                              <div className="text-[11px] text-[#11140F]/50 dark:text-white/50">Status</div>
                              <div className={`font-semibold capitalize ${inspectedAssets.subscription.status === 'past_due' ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-300'}`}>
                                {inspectedAssets.subscription.status}
                              </div>
                            </div>
                            <div>
                              <div className="text-[11px] text-[#11140F]/50 dark:text-white/50">Period End</div>
                              <div className="font-mono text-[#11140F] dark:text-white">
                                {inspectedAssets.subscription.currentPeriodEnd
                                  ? new Date(inspectedAssets.subscription.currentPeriodEnd).toLocaleDateString()
                                  : '—'}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="text-[#11140F]/50 dark:text-white/50">No subscription record (manual/free account).</div>
                        )}
                      </div>

                      <div className="rounded-xl border border-[#11140F]/10 dark:border-white/10 p-4 space-y-1.5">
                        <div className="font-mono text-[10.5px] uppercase text-[#11140F]/50 dark:text-white/50">Active Grace / Dunning Window</div>
                        {inspectedAssets.activeGraceWindow ? (
                          <div className="space-y-1">
                            <div className="font-medium text-amber-700 dark:text-amber-300">
                              Reason: {inspectedAssets.activeGraceWindow.reason} ({inspectedAssets.activeGraceWindow.fromPlan} → {inspectedAssets.activeGraceWindow.toPlan})
                            </div>
                            <div className="text-[12px] text-[#11140F]/70 dark:text-white/70 font-mono">
                              Grace ends: {new Date(inspectedAssets.activeGraceWindow.graceEndsAt).toLocaleString()}
                            </div>
                            <div className="text-[12px] text-[#11140F]/70 dark:text-white/70 font-mono">
                              Retention ends: {new Date(inspectedAssets.activeGraceWindow.retentionEndsAt).toLocaleDateString()}
                            </div>
                            <div className="text-[12px] text-[#11140F]/60 dark:text-white/60">
                              Notices sent: {Array.isArray(inspectedAssets.activeGraceWindow.noticesSent) ? inspectedAssets.activeGraceWindow.noticesSent.length : 0}
                            </div>
                          </div>
                        ) : (
                          <div className="text-[#11140F]/50 dark:text-white/50">No active payment-failure or downgrade grace window.</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="shrink-0 flex justify-end pt-2 border-t border-[#11140F]/10 dark:border-white/10">
                  <button
                    onClick={() => setInspectModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-[#11140F] dark:bg-[#34D399] text-white dark:text-[#09110D] text-[12px] font-semibold hover:bg-[#2A2E25] dark:hover:bg-[#2EC28A] cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </td>
        </tr>
      )}
      {pendingAction && (
        <tr>
          <td colSpan={6} className="p-0 border-0 m-0 h-0">
            <ConfirmModal
              isOpen={!!pendingAction}
              onClose={() => setPendingAction(null)}
              onConfirm={executePendingAction}
              title={pendingAction.title}
              description={pendingAction.description}
              confirmLabel={pendingAction.confirmLabel}
              isDestructive={pendingAction.isDestructive}
              loading={actionLoading}
            />
          </td>
        </tr>
      )}
    </>
  );
}
